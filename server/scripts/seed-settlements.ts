#!/usr/bin/env tsx
/**
 * Seed 3 months of commission settlements for the demo org's top 40
 * creators (by followers). Most rows are smooth random walks; a handful
 * are intentional anomalies the dashboard should surface.
 *
 * Idempotent: deletes prior settlements for the org before reinserting.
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

// Months in chronological order — 3 most recent.
const MONTHS = ["2026-03-01", "2026-04-01", "2026-05-01"];

// Anomaly injection: keyed by 0-based creator index in the followers-sorted list.
// value = { monthIdx, multiplier }. e.g. { 2, 4.0 } = month 3 amount 4× baseline.
const ANOMALIES: Record<number, { monthIdx: number; multiplier: number; reason: string }[]> = {
  0: [{ monthIdx: 2, multiplier: 4.2, reason: "5 月单月飙升 320%（vs 历史均值），需核实是否有大额商单未报备" }],
  1: [{ monthIdx: 2, multiplier: 0.18, reason: "5 月骤降 82%，请确认是否有合同争议或停播" }],
  3: [{ monthIdx: 1, multiplier: 3.1, reason: "4 月异常 +210%，疑似双月计入或重复结算" }],
  6: [{ monthIdx: 2, multiplier: 0.32, reason: "5 月分成下滑 68%，需结合 risk score 一起看" }],
  10: [{ monthIdx: 2, multiplier: 5.6, reason: "5 月放量 +460%，疑似单笔大型品牌投放" }],
  17: [{ monthIdx: 0, multiplier: 0.10, reason: "3 月仅有 10% 历史水平，建议排查掉单/平台扣量" }],
};

function seededRand(a: number, b: number): number {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = (x ^ (x >>> 13)) * 1274126177;
  x = x ^ (x >>> 16);
  return ((x >>> 0) % 1_000_000) / 1_000_000;
}

async function main() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  const orgRow = await client.query<{ id: string }>(
    "SELECT id FROM organizations WHERE slug = $1",
    [ORG_SLUG],
  );
  if (orgRow.rows.length === 0) {
    console.error("org missing — run db:seed first"); process.exit(2);
  }
  const orgId = orgRow.rows[0]!.id;

  type Creator = { id: string; followers: number | null; avg_engagement_rate: number | null };
  const creators = (
    await client.query<Creator>(
      `SELECT id, followers, avg_engagement_rate
         FROM creators
         WHERE org_id = $1
         ORDER BY followers DESC NULLS LAST
         LIMIT 40`,
      [orgId],
    )
  ).rows;

  await client.query(`DELETE FROM settlements WHERE org_id = $1`, [orgId]);

  let injected = 0;
  for (let i = 0; i < creators.length; i++) {
    const c = creators[i]!;
    // Baseline: rough commission scaled by follower size and engagement
    const followers = c.followers ?? 100_000;
    const er = c.avg_engagement_rate ?? 0.04;
    const baseline = Math.max(2_000, Math.round(followers * er * 0.18));

    const anomalies = ANOMALIES[i] ?? [];

    for (let m = 0; m < MONTHS.length; m++) {
      const noise = 0.85 + seededRand(i, m * 13) * 0.30; // ±15%
      let amount = Math.round(baseline * noise);
      let anomalyScore: number | null = null;
      let anomalyExplanation: string | null = null;

      const inject = anomalies.find((a) => a.monthIdx === m);
      if (inject) {
        amount = Math.round(baseline * inject.multiplier);
        anomalyScore = Math.abs(Math.log(Math.max(0.05, inject.multiplier))) * 1.4;
        anomalyExplanation = inject.reason;
        injected++;
      }

      await client.query(
        `INSERT INTO settlements (org_id, creator_id, month, amount_yuan, anomaly_score, anomaly_explanation)
           VALUES ($1, $2, $3, $4, $5, $6)`,
        [orgId, c.id, MONTHS[m], amount, anomalyScore, anomalyExplanation],
      );
    }
  }

  await client.end();
  console.log(`${creators.length} creators × ${MONTHS.length} months = ${creators.length * MONTHS.length} settlement rows`);
  console.log(`anomalies injected: ${injected}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
