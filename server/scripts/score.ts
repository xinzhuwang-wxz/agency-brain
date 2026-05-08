#!/usr/bin/env tsx
/**
 * Batch-compute risk scores for every creator in the demo org.
 *
 * Uses rule-based reasoning only (`useLLM: false`) — invoking Doubao
 * for 200 creators would cost ~$2 per run and is wasted on the static
 * dashboard view. Per-creator detail requests can opt into LLM at
 * runtime in the API layer.
 *
 * Idempotent: deletes prior risk_scores for the org before reinserting.
 */
import { config as dotenvConfig } from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenvConfig({ path: join(__dirname, "..", "..", ".env") });

import { Pool } from "pg";
import { computeRiskScore, type RiskTier } from "../src/risk-score.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:dev@localhost:5433/agency_brain";
const ORG_SLUG = process.env.SEED_ORG_SLUG ?? "demo-mcn";

async function main() {
  const pool = new Pool({ connectionString: DATABASE_URL });

  const orgRow = await pool.query<{ id: string }>(
    "SELECT id FROM organizations WHERE slug = $1",
    [ORG_SLUG],
  );
  if (orgRow.rows.length === 0) {
    console.error("org missing"); process.exit(2);
  }
  const orgId = orgRow.rows[0]!.id;

  type Creator = {
    id: string;
    handle: string;
    category: string | null;
    source: string;
  };
  const creators = (
    await pool.query<Creator>(
      `SELECT id, handle, category, source::text AS source
         FROM creators
         WHERE org_id = $1`,
      [orgId],
    )
  ).rows;
  console.log(`scoring ${creators.length} creators (rule-based)...\n`);

  // Wipe prior scores for this org's creators
  await pool.query(
    `DELETE FROM risk_scores WHERE creator_id IN (
       SELECT id FROM creators WHERE org_id = $1
     )`,
    [orgId],
  );

  const tierCounts: Record<RiskTier, number> = { red: 0, yellow: 0, green: 0 };
  for (const c of creators) {
    const r = await computeRiskScore(pool, c, { windowDays: 30, useLLM: false });
    tierCounts[r.tier]++;

    await pool.query(
      `INSERT INTO risk_scores (
         creator_id, window_days, score, tier,
         feature_snapshot, reasons, actions, model
       ) VALUES ($1, 30, $2, $3, $4, $5, $6, $7)`,
      [
        c.id,
        r.score,
        r.tier,
        JSON.stringify(r.feature_snapshot),
        JSON.stringify(r.reasons),
        JSON.stringify(r.actions),
        r.model,
      ],
    );
    await pool.query(`UPDATE creators SET tier = $1 WHERE id = $2`, [
      r.tier,
      c.id,
    ]);
  }

  await pool.end();
  console.log(`tier distribution:`);
  console.log(`  red    ${tierCounts.red}`);
  console.log(`  yellow ${tierCounts.yellow}`);
  console.log(`  green  ${tierCounts.green}`);
  console.log(`  total  ${creators.length}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
