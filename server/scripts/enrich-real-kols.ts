#!/usr/bin/env tsx
/**
 * Backfill engagement details for real public_kol creators.
 *
 * Search response only carries nickname + follower_count + sec_uid,
 * so engagement_rate and aweme_count are missing. handler_user_profile
 * accepts free_credit ($0.001/call) so 50 creators ≈ $0.05.
 *
 * Updates: creators.avg_engagement_rate, creators.notes (signature),
 * and a fresh creator_metrics row with aweme_count → posts_30d proxy
 * + computed engagement_rate.
 */
import { config as dotenvConfig } from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenvConfig({ path: join(__dirname, "..", "..", ".env") });

import { Client } from "pg";
import { getProfile, getAccountInfo, tikhubConfigured } from "../src/tikhub.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:dev@localhost:5433/agency_brain";
const ORG_SLUG = process.env.SEED_ORG_SLUG ?? "demo-mcn";

async function main() {
  if (!tikhubConfigured()) {
    console.error("TIKHUB_API_KEY not set"); process.exit(2);
  }
  const before = await getAccountInfo();
  console.log(`tikhub balance: $${before.balance}, free_credit: $${before.free_credit}\n`);

  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  const orgRow = await client.query<{ id: string }>(
    "SELECT id FROM organizations WHERE slug = $1",
    [ORG_SLUG],
  );
  if (orgRow.rows.length === 0) { console.error("org missing"); process.exit(2); }
  const orgId = orgRow.rows[0]!.id;

  type Row = { id: string; douyin_uid: string; handle: string };
  const targets = await client.query<Row>(
    `SELECT id, douyin_uid, handle FROM creators
       WHERE org_id = $1 AND source = 'public_kol'
       ORDER BY followers DESC`,
    [orgId],
  );

  let ok = 0, fail = 0;
  for (const c of targets.rows) {
    try {
      const p = await getProfile(c.douyin_uid);
      if (!p) { console.log(`✗ ${c.handle}: profile empty`); fail++; continue; }
      const followers = p.follower_count ?? 0;
      const aweme = p.aweme_count ?? 0;
      const tot = p.total_favorited ?? 0;
      const eng = aweme > 0 && followers > 0
        ? Math.min(0.15, tot / Math.max(1, aweme) / followers)
        : 0;

      await client.query(
        `UPDATE creators SET
           avg_engagement_rate = $1,
           notes = $2,
           updated_at = now()
         WHERE id = $3`,
        [eng, (p.signature ?? "").slice(0, 280), c.id],
      );
      // overwrite the seed metric row with real numbers
      await client.query(`DELETE FROM creator_metrics WHERE creator_id = $1`, [c.id]);
      await client.query(
        `INSERT INTO creator_metrics (
            creator_id, captured_at, followers, posts_30d, ad_posts_30d, engagement_rate,
            avg_likes, avg_comments
         ) VALUES ($1, now(), $2, $3, 0, $4, $5, $6)`,
        [c.id, followers, Math.min(aweme, 60), eng, Math.floor(tot / Math.max(1, aweme)), 0],
      );
      console.log(`✓ ${c.handle.padEnd(22)}  ${followers.toLocaleString().padStart(11)} fans · ${aweme} posts · er=${(eng*100).toFixed(2)}%`);
      ok++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`✗ ${c.handle}: ${msg.slice(0, 80)}`);
      fail++;
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  await client.end();
  const after = await getAccountInfo();
  console.log(`\n${ok} enriched, ${fail} failed (of ${targets.rows.length})`);
  console.log(`balance: $${after.balance.toFixed(4)} (-$${(before.balance - after.balance).toFixed(4)}), free_credit: $${after.free_credit.toFixed(4)} (-$${(before.free_credit - after.free_credit).toFixed(4)})`);
}

main().catch((e) => { console.error(e); process.exit(1); });
