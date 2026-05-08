#!/usr/bin/env tsx
/**
 * Real public-KOL importer using TikHub.
 *
 * Strategy:
 *   1. Hit /douyin/search/fetch_user_search across N category keywords,
 *      filtering for mid-tier creators (10w_100w fans by default — feasible
 *      for an MCN to actually rep). Pagination until we have N×K candidates.
 *   2. (Optional) Hit /douyin/web/fetch_batch_user_profile_v2 in chunks of
 *      50 sec_uids to refresh details. Search response usually already
 *      contains the fields we need; this is a pure enrichment step.
 *   3. Upsert into creators with source='public_kol' for the demo org.
 *
 * Usage:
 *   npm run db:import-tikhub --workspace=server
 *
 * Env required: TIKHUB_API_KEY (in .env, gitignored).
 */
import { config as dotenvConfig } from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenvConfig({ path: join(__dirname, "..", "..", ".env") });

import { Client } from "pg";
import {
  tikhubConfigured,
  searchUsers,
  getAccountInfo,
  type UserSearchResult,
} from "../src/tikhub.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:dev@localhost:5433/agency_brain";
const ORG_SLUG = process.env.SEED_ORG_SLUG ?? "demo-mcn";

// 10 broad categories × ~6 hits each ≥ 50 unique users.
const CATEGORIES: { keyword: string; category: string }[] = [
  { keyword: "美妆", category: "美妆" },
  { keyword: "美食", category: "美食" },
  { keyword: "穿搭", category: "时尚" },
  { keyword: "数码评测", category: "数码" },
  { keyword: "vlog", category: "vlog" },
  { keyword: "健身", category: "健身" },
  { keyword: "母婴", category: "母婴" },
  { keyword: "旅行", category: "旅行" },
  { keyword: "三农", category: "三农" },
  { keyword: "剧情", category: "剧情" },
];

const TARGET_TOTAL = 50;
const PER_CATEGORY = 6;
const FANS_FILTER = "10w_100w"; // 10万–100万

function categoryFor(keyword: string): string {
  return CATEGORIES.find((c) => c.keyword === keyword)?.category ?? "其他";
}

function pickBest(seen: Map<string, UserSearchResult & { category: string }>) {
  // Prefer users with more posts (active), then larger follower count.
  return [...seen.values()]
    .sort(
      (a, b) =>
        (b.aweme_count ?? 0) - (a.aweme_count ?? 0) ||
        (b.follower_count ?? 0) - (a.follower_count ?? 0),
    )
    .slice(0, TARGET_TOTAL);
}

async function main() {
  if (!tikhubConfigured()) {
    console.error("TIKHUB_API_KEY not set in env. Aborting.");
    process.exit(2);
  }

  const before = await getAccountInfo();
  console.log(
    `tikhub balance: $${before.balance.toFixed(4)}, free_credit: $${before.free_credit.toFixed(4)}\n`,
  );

  const seen = new Map<string, UserSearchResult & { category: string }>();
  let calls = 0;
  for (const { keyword, category } of CATEGORIES) {
    if (seen.size >= TARGET_TOTAL * 1.5) break;
    try {
      const r = await searchUsers({
        keyword,
        douyin_user_fans: FANS_FILTER,
      });
      calls++;
      let added = 0;
      for (const u of r.users.slice(0, PER_CATEGORY)) {
        if (!u.sec_uid || seen.has(u.sec_uid)) continue;
        seen.set(u.sec_uid, { ...u, category });
        added++;
      }
      console.log(
        `[${keyword.padEnd(8)}] +${added} unique  (search returned ${r.users.length})`,
      );
    } catch (err) {
      console.log(`[${keyword.padEnd(8)}] FAILED: ${err instanceof Error ? err.message.slice(0, 100) : err}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  const final = pickBest(seen);
  console.log(`\nCandidates: ${seen.size}, picking top ${final.length}\n`);

  // Upsert to DB
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  const orgRow = await client.query<{ id: string }>(
    "SELECT id FROM organizations WHERE slug = $1",
    [ORG_SLUG],
  );
  if (orgRow.rows.length === 0) {
    console.error(`org not found: slug=${ORG_SLUG} — run db:seed first`);
    process.exit(2);
  }
  const orgId = orgRow.rows[0]!.id;

  // Replace existing public_kol rows for this org with the real fetch.
  await client.query(
    `DELETE FROM creators WHERE org_id = $1 AND source = 'public_kol'`,
    [orgId],
  );

  let ok = 0;
  for (const u of final) {
    const followers = u.follower_count ?? 0;
    const eng =
      u.aweme_count && followers
        ? Math.min(0.15, (u.total_favorited ?? 0) / Math.max(1, u.aweme_count) / followers)
        : 0;
    try {
      const ins = await client.query<{ id: string }>(
        `INSERT INTO creators (
            org_id, handle, douyin_uid, douyin_url, category, notes,
            followers, avg_engagement_rate, status, source
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active','public_kol')
         RETURNING id`,
        [
          orgId,
          u.nickname || `@${u.short_id ?? u.sec_uid.slice(0, 12)}`,
          u.sec_uid,
          `https://www.douyin.com/user/${u.sec_uid}`,
          u.category,
          (u.signature ?? "").slice(0, 280),
          followers,
          eng,
        ],
      );
      const cid = ins.rows[0]!.id;
      await client.query(
        `INSERT INTO creator_metrics (
            creator_id, captured_at, followers, posts_30d, ad_posts_30d, engagement_rate
         ) VALUES ($1, now(), $2, $3, 0, $4)`,
        [cid, followers, u.aweme_count ?? 0, eng],
      );
      ok++;
    } catch (err) {
      console.log(`✗ ${u.nickname.slice(0, 20)}: ${err instanceof Error ? err.message.slice(0, 80) : err}`);
    }
  }

  await client.end();
  const after = await getAccountInfo();
  console.log(`\n${ok} real public KOLs imported.`);
  console.log(
    `tikhub balance: $${after.balance.toFixed(4)} (-$${(before.balance - after.balance).toFixed(4)}), ` +
      `free_credit: $${after.free_credit.toFixed(4)} (-$${(before.free_credit - after.free_credit).toFixed(4)})`,
  );
  console.log(`API calls used (search): ${calls}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
