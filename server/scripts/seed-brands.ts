#!/usr/bin/env tsx
/**
 * Seed 5 plausible Chinese brands into the demo org.
 *
 * Industries chosen so the matching engine has diverse signal across
 * the 200-creator pool: 美妆, 数码, 食品饮料, 母婴, 汽车.
 *
 * Idempotent — uses ON CONFLICT (org_id, name).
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

const BRANDS: {
  name: string;
  industry: string;
  target_audience: string;
  budget_band: "low" | "mid" | "high" | "premium";
  notes: string;
}[] = [
  {
    name: "玖月香水（Demo）",
    industry: "美妆",
    target_audience: "18-30 岁一二线城市女性，对国风+小众香有兴趣",
    budget_band: "mid",
    notes: "新锐国风香氛品牌，主打线下快闪 + 抖音直播联动",
  },
  {
    name: "晨光数码（Demo）",
    industry: "数码",
    target_audience: "20-35 岁男性，3C 极客 + 摄影爱好者",
    budget_band: "high",
    notes: "国产相机配件，需要测评类创作者，偏爱专业流",
  },
  {
    name: "好麦多燕麦（Demo）",
    industry: "食品饮料",
    target_audience: "22-35 岁白领女性，注重健康与早餐场景",
    budget_band: "mid",
    notes: "健康早餐燕麦品牌，偏好生活类 vlog 与美食教程",
  },
  {
    name: "贝贝佳母婴（Demo）",
    industry: "母婴",
    target_audience: "25-38 岁宝妈，主战场二三线城市",
    budget_band: "low",
    notes: "婴幼儿辅食品牌，需要实拍试吃 + 育儿场景",
  },
  {
    name: "极行者汽车（Demo）",
    industry: "汽车",
    target_audience: "30-45 岁男性，城市新中产，关注新能源",
    budget_band: "premium",
    notes: "国产新能源轿车，需测评 + 户外自驾场景",
  },
];

async function main() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  const orgRow = await client.query<{ id: string }>(
    "SELECT id FROM organizations WHERE slug = $1",
    [ORG_SLUG],
  );
  if (orgRow.rows.length === 0) {
    console.error("org missing — run db:seed first");
    process.exit(2);
  }
  const orgId = orgRow.rows[0]!.id;

  let added = 0;
  for (const b of BRANDS) {
    await client.query(
      `INSERT INTO brands (org_id, name, industry, target_audience, budget_band, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (org_id, name) DO UPDATE SET
         industry = EXCLUDED.industry,
         target_audience = EXCLUDED.target_audience,
         budget_band = EXCLUDED.budget_band,
         notes = EXCLUDED.notes,
         updated_at = now()`,
      [orgId, b.name, b.industry, b.target_audience, b.budget_band, b.notes],
    );
    added++;
  }

  const total = await client.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM brands WHERE org_id = $1`,
    [orgId],
  );
  await client.end();

  console.log(`${added} brands upserted, total in org: ${total.rows[0]!.n}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
