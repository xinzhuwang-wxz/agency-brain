#!/usr/bin/env tsx
/**
 * Import real public Douyin creators into the demo org.
 *
 * Usage:
 *   echo 'https://www.douyin.com/user/MS4wLjAB...' | npm run db:import-douyin --workspace=server
 *   npm run db:import-douyin --workspace=server -- urls.txt
 *
 * Each line: a Douyin profile URL OR a raw sec_user_id.
 * Lines starting with # are ignored.
 *
 * Imported rows are tagged source='public_kol' so the dashboard can
 * distinguish them from synthetic rows. If a creator with the same
 * douyin_uid already exists in the org, it is updated.
 */
import { Client } from "pg";
import { readFileSync } from "node:fs";
import { fetchByUrlOrSecUid, DouyinFetchError } from "../src/douyin.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:dev@localhost:5433/agency_brain";

const ORG_SLUG = process.env.SEED_ORG_SLUG ?? "demo-mcn";

function readInputs(): string[] {
  const arg = process.argv[2];
  const raw = arg ? readFileSync(arg, "utf8") : readFileSync(0, "utf8");
  return raw
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith("#"));
}

function categoryHeuristic(signature: string | null): string | null {
  if (!signature) return null;
  const s = signature.toLowerCase();
  if (/(美妆|彩妆|护肤|口红|腮红)/.test(signature)) return "美妆";
  if (/(美食|厨房|烘焙|做饭|下厨|食谱)/.test(signature)) return "美食";
  if (/(数码|3c|测评|装机|评测|科技)/i.test(signature)) return "数码";
  if (/(穿搭|时尚|潮流|搭配)/.test(signature)) return "时尚";
  if (/(健身|瑜伽|跑步|运动|减脂)/.test(signature)) return "健身";
  if (/(旅行|旅游|穷游|户外)/.test(signature)) return "旅行";
  if (/(母婴|育儿|宝宝|孕妈)/.test(signature)) return "母婴";
  if (/(教育|考研|学习|英语)/.test(signature)) return "教育";
  if (/(三农|农村|果园|乡村)/.test(signature)) return "三农";
  if (/(剧情|搞笑|段子)/.test(signature)) return "剧情";
  if (/(汽车|改装|车评)/.test(signature)) return "汽车";
  if (/(vlog|日常|生活)/i.test(s)) return "vlog";
  return null;
}

async function main() {
  const inputs = readInputs();
  if (inputs.length === 0) {
    console.error("no inputs (provide a file or pipe URLs/sec_uids on stdin)");
    process.exit(2);
  }

  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  const orgRow = await client.query<{ id: string }>(
    "SELECT id FROM organizations WHERE slug = $1",
    [ORG_SLUG],
  );
  if (orgRow.rows.length === 0) {
    console.error(`org not found: slug=${ORG_SLUG} (run db:seed first)`);
    process.exit(2);
  }
  const orgId = orgRow.rows[0]!.id;

  let ok = 0;
  let failed = 0;
  for (const input of inputs) {
    try {
      const p = await fetchByUrlOrSecUid(input);
      const category = categoryHeuristic(p.signature);
      const engagement_rate =
        p.aweme_count > 0 && p.follower_count > 0
          ? Math.min(0.15, p.total_favorited / Math.max(1, p.aweme_count) / Math.max(1, p.follower_count))
          : 0;

      await client.query(
        `INSERT INTO creators (
            org_id, handle, douyin_uid, douyin_url, category, notes,
            followers, avg_engagement_rate, status, source
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active','public_kol')
         ON CONFLICT (org_id, douyin_uid) DO UPDATE SET
           handle              = EXCLUDED.handle,
           douyin_url          = EXCLUDED.douyin_url,
           category            = COALESCE(EXCLUDED.category, creators.category),
           followers           = EXCLUDED.followers,
           avg_engagement_rate = EXCLUDED.avg_engagement_rate,
           updated_at          = now()`,
        [
          orgId,
          p.nickname || `@${p.short_id ?? p.sec_user_id.slice(0, 12)}`,
          p.sec_user_id,
          `https://www.douyin.com/user/${p.sec_user_id}`,
          category,
          (p.signature ?? "").slice(0, 280),
          p.follower_count,
          engagement_rate,
        ],
      );
      console.log(
        `✓ ${p.nickname.padEnd(20)}  ${p.follower_count.toLocaleString().padStart(12)} fans  ${category ?? "?"}`,
      );
      ok++;
    } catch (err) {
      const msg = err instanceof DouyinFetchError ? err.message : String(err);
      console.log(`✗ ${input.slice(0, 60)}  →  ${msg.slice(0, 80)}`);
      failed++;
    }
    // be polite — public demo is rate-limited
    await new Promise((r) => setTimeout(r, 500));
  }

  await client.end();
  console.log(`\n${ok} imported, ${failed} failed (of ${inputs.length})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
