#!/usr/bin/env tsx
/**
 * M1 seeder — populates one demo org with 200 creators
 * (5 real + 50 public_kol + 145 synthetic) plus one creator_metrics row each.
 *
 * Idempotent: deletes prior demo data for the seed org before re-inserting.
 */
import { Client } from "pg";
import { HERO_CREATORS, buildPublicKols, buildSynthetic, type SeedCreator } from "./seed-data.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:dev@localhost:5433/agency_brain";

const SEED_ORG_NAME = "璀璨星河 MCN (Demo)";
const SEED_ORG_SLUG = "demo-mcn";
const SEED_USER_EMAIL = "demo@agency-brain.local";

async function main() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  await client.query("BEGIN");
  try {
    // 1. Demo user (no real password — placeholder hash flagged)
    const userRes = await client.query<{ id: string }>(
      `INSERT INTO users (email, name, password_hash, email_verified)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [SEED_USER_EMAIL, "Demo Owner", "$argon2id$placeholder$seed-no-login"],
    );
    const userId = userRes.rows[0]!.id;

    // 2. Demo org + membership
    const orgRes = await client.query<{ id: string }>(
      `INSERT INTO organizations (name, slug)
       VALUES ($1, $2)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [SEED_ORG_NAME, SEED_ORG_SLUG],
    );
    const orgId = orgRes.rows[0]!.id;

    await client.query(
      `INSERT INTO memberships (org_id, user_id, role)
       VALUES ($1, $2, 'owner')
       ON CONFLICT (org_id, user_id) DO NOTHING`,
      [orgId, userId],
    );

    // 3. Wipe prior creators for this org (idempotency)
    await client.query(
      `DELETE FROM creators WHERE org_id = $1`,
      [orgId],
    );

    // 4. Build full creator list
    const heros: SeedCreator[] = HERO_CREATORS;
    const publics = buildPublicKols();
    const synth = buildSynthetic(200 - heros.length - publics.length);

    type Tagged = SeedCreator & { source: "real" | "public_kol" | "synthetic" };
    const tagged: Tagged[] = [
      ...heros.map((c) => ({ ...c, source: "real" as const })),
      ...publics.map((c) => ({ ...c, source: "public_kol" as const })),
      ...synth.map((c) => ({ ...c, source: "synthetic" as const })),
    ];

    // 5. Insert creators + metrics
    const now = new Date();
    for (const c of tagged) {
      const ins = await client.query<{ id: string }>(
        `INSERT INTO creators (
            org_id, handle, douyin_uid, category, notes,
            followers, avg_engagement_rate, status, source
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,'active',$8)
         RETURNING id`,
        [
          orgId,
          c.handle,
          c.douyin_uid,
          c.category,
          c.notes ?? null,
          c.followers,
          c.engagement_rate,
          c.source,
        ],
      );
      const creatorId = ins.rows[0]!.id;
      await client.query(
        `INSERT INTO creator_metrics (
            creator_id, captured_at, followers, posts_30d, ad_posts_30d, engagement_rate
         ) VALUES ($1,$2,$3,$4,$5,$6)`,
        [creatorId, now, c.followers, c.posts_30d, c.ad_posts_30d, c.engagement_rate],
      );
    }

    await client.query("COMMIT");

    const counts = await client.query<{ source: string; n: string }>(
      `SELECT source::text AS source, count(*)::text AS n
         FROM creators
         WHERE org_id = $1
         GROUP BY source
         ORDER BY source`,
      [orgId],
    );
    const total = await client.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM creators WHERE org_id = $1`,
      [orgId],
    );
    console.log(`\nDemo org: ${SEED_ORG_NAME} (id=${orgId})`);
    console.log(`Demo user: ${SEED_USER_EMAIL} (id=${userId})\n`);
    console.log("Creators by source:");
    for (const r of counts.rows) console.log(`  ${r.source.padEnd(12)} ${r.n}`);
    console.log(`  ${"TOTAL".padEnd(12)} ${total.rows[0]!.n}`);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("seed failed:", err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
