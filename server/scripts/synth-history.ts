#!/usr/bin/env tsx
/**
 * Backfill 30-day creator_metrics history for every creator in demo-mcn.
 *
 * Real-world Douyin metrics are not exposed daily by TikHub at this
 * price point, so we synthesize a plausible time series:
 *
 *   - Each creator gets a deterministic "trajectory" derived from id:
 *       0..0.10 → severe decline (red candidate)
 *       0.10..0.30 → mild decline / volatility (yellow candidate)
 *       0.30..0.85 → stable
 *       0.85..1.00 → strong growth (green candidate)
 *   - Today's row equals what's already in DB (from real fetch or seed).
 *   - The 29 prior rows are generated working backward from today,
 *     applying noisy multiplicative drift derived from the trajectory.
 *
 * The result is enough signal for the M2 risk-score engine to compute
 * realistic delta_pct / engagement_trend / volatility features.
 *
 * Idempotent: deletes existing creator_metrics for each creator before
 * inserting the new 30-day series.
 */
import { config as dotenvConfig } from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenvConfig({ path: join(__dirname, "..", "..", ".env") });

import { Client } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:dev@localhost:5433/agency_brain";
const ORG_SLUG = process.env.SEED_ORG_SLUG ?? "demo-mcn";
const DAYS = 30;

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = ((h << 5) - h + id.charCodeAt(i)) | 0;
  // Stable [0,1) from signed int.
  return ((h >>> 0) % 1_000_000) / 1_000_000;
}

function trajectoryFor(traj: number) {
  if (traj < 0.10) return { followersDailyDrift: -0.012, engagementDailyDrift: -0.018, noise: 0.006, label: "decline" };
  if (traj < 0.30) return { followersDailyDrift: -0.003, engagementDailyDrift: -0.005, noise: 0.012, label: "wobble" };
  if (traj < 0.85) return { followersDailyDrift:  0.001, engagementDailyDrift:  0.000, noise: 0.005, label: "stable" };
  return                   { followersDailyDrift:  0.008, engagementDailyDrift:  0.004, noise: 0.004, label: "growth" };
}

function noiseAt(seed: number, dayIdx: number): number {
  // Deterministic [-1, 1] noise stream per (creator, day).
  let x = (Math.floor(seed * 1_000_000) * 1_103_515_245 + dayIdx * 12_345) | 0;
  x = (x ^ (x >>> 15)) * 2_654_435_761;
  x = x ^ (x >>> 13);
  return ((x >>> 0) / 0xffffffff) * 2 - 1;
}

async function main() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  const orgRow = await client.query<{ id: string }>(
    "SELECT id FROM organizations WHERE slug = $1",
    [ORG_SLUG],
  );
  if (orgRow.rows.length === 0) { console.error("org missing"); process.exit(2); }
  const orgId = orgRow.rows[0]!.id;

  type Creator = {
    id: string;
    followers: number | null;
    avg_engagement_rate: number | null;
    source: string;
    handle: string;
  };
  const creators = (
    await client.query<Creator>(
      `SELECT id, followers, avg_engagement_rate, source::text AS source, handle
         FROM creators WHERE org_id = $1`,
      [orgId],
    )
  ).rows;

  console.log(`Synthesizing ${DAYS}-day history for ${creators.length} creators...`);

  const labelCount: Record<string, number> = {};
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  await client.query("BEGIN");
  try {
    await client.query(
      `DELETE FROM creator_metrics WHERE creator_id IN (
         SELECT id FROM creators WHERE org_id = $1
       )`,
      [orgId],
    );

    for (const c of creators) {
      const traj = hashId(c.id);
      const t = trajectoryFor(traj);
      labelCount[t.label] = (labelCount[t.label] ?? 0) + 1;

      // Anchor today's snapshot to current creator row.
      const followersToday = Math.max(1000, c.followers ?? 100_000);
      const erToday = Math.max(0.005, c.avg_engagement_rate ?? 0.04);

      // Walk backward day by day.
      const series: {
        date: Date;
        followers: number;
        er: number;
        posts30: number;
        adPosts: number;
      }[] = [];

      let f = followersToday;
      let er = erToday;
      for (let d = 0; d < DAYS; d++) {
        const day = new Date(today.getTime() - d * 86_400_000);
        const noise = noiseAt(traj, d);
        // Posts in last 30 days at this date — slightly random around 8-25.
        const posts30 = Math.max(3, Math.round(8 + (1 - traj) * 20 + noise * 6));
        // Decline creators tend to over-ad as a panic move; growth ones stay light.
        const adRate = 0.05 + 0.55 * (1 - traj);
        const adPosts = Math.max(0, Math.round(posts30 * adRate));
        series.push({ date: day, followers: Math.round(f), er, posts30, adPosts });

        // Step backwards: undo one day of drift + noise.
        const driftF = t.followersDailyDrift + noise * t.noise;
        const driftE = t.engagementDailyDrift + noise * t.noise;
        f = f / (1 + driftF);
        er = Math.max(0.003, er / (1 + driftE));
      }

      // Persist (oldest first → today)
      for (let i = series.length - 1; i >= 0; i--) {
        const row = series[i]!;
        const followersDelta7d =
          i + 7 < series.length ? row.followers - series[i + 7]!.followers : null;
        await client.query(
          `INSERT INTO creator_metrics (
             creator_id, captured_at, followers, followers_delta_7d,
             posts_30d, ad_posts_30d, engagement_rate
           ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            c.id,
            row.date,
            row.followers,
            followersDelta7d,
            row.posts30,
            row.adPosts,
            row.er,
          ],
        );
      }
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("synth-history failed:", err);
    process.exit(1);
  }

  const total = await client.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM creator_metrics WHERE creator_id IN (
       SELECT id FROM creators WHERE org_id = $1
     )`,
    [orgId],
  );
  await client.end();

  console.log(`\ntrajectory split:`);
  for (const [k, n] of Object.entries(labelCount)) {
    console.log(`  ${k.padEnd(8)} ${n}`);
  }
  console.log(`\nrows in creator_metrics: ${total.rows[0]!.n} (expected ${creators.length * DAYS})`);
}

main().catch((e) => { console.error(e); process.exit(1); });
