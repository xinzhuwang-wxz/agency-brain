/**
 * Brand + campaign + match endpoints for the M3 brand-view dashboard.
 */
import { Hono } from "hono";
import { z } from "zod";
import { query, queryOne } from "./db.js";
import { extractBrief } from "./brief-extract.js";
import { rankCandidates, type CreatorRow } from "./match-engine.js";

export const campaignsApi = new Hono();

// --------------------------------------------------------------------- brands
campaignsApi.get("/brands", async (c) => {
  const orgId = c.var.orgId;
  const items = await query(
    `SELECT id, name, industry, target_audience, budget_band::text AS budget_band, notes, created_at
       FROM brands WHERE org_id = $1 ORDER BY created_at ASC`,
    [orgId],
  );
  return c.json({ items });
});

// ------------------------------------------------------------------ campaigns

const CreateCampaignBody = z.object({
  brand_id: z.string().uuid(),
  title: z.string().max(120).nullable().optional(),
  brief_text: z.string().min(1).max(20_000),
});

campaignsApi.post("/campaigns", async (c) => {
  const orgId = c.var.orgId;
  const parsed = CreateCampaignBody.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "invalid_input", details: parsed.error.flatten() }, 422);
  }
  const { brand_id, title, brief_text } = parsed.data;

  const brand = await queryOne(
    `SELECT id FROM brands WHERE id = $1 AND org_id = $2`,
    [brand_id, orgId],
  );
  if (!brand) return c.json({ error: "brand_not_found" }, 404);

  const extracted = await extractBrief(brief_text);

  const row = await queryOne<{ id: string }>(
    `INSERT INTO campaigns (org_id, brand_id, title, brief_text, extracted, status)
     VALUES ($1,$2,$3,$4,$5,'draft')
     RETURNING id`,
    [orgId, brand_id, title ?? null, brief_text, JSON.stringify(extracted)],
  );
  return c.json({ id: row!.id, extracted }, 201);
});

campaignsApi.get("/campaigns", async (c) => {
  const orgId = c.var.orgId;
  const items = await query(
    `SELECT c.id, c.brand_id, b.name AS brand_name, c.title,
            c.status::text AS status, c.created_at,
            (SELECT generated_at FROM campaign_matches
               WHERE campaign_id = c.id
               ORDER BY generated_at DESC LIMIT 1) AS last_matched_at
       FROM campaigns c
       JOIN brands b ON b.id = c.brand_id
       WHERE c.org_id = $1
       ORDER BY c.created_at DESC
       LIMIT 50`,
    [orgId],
  );
  return c.json({ items });
});

campaignsApi.get("/campaigns/:id", async (c) => {
  const orgId = c.var.orgId;
  const id = c.req.param("id");
  const camp = await queryOne(
    `SELECT c.*, b.name AS brand_name, b.industry AS brand_industry
       FROM campaigns c JOIN brands b ON b.id = c.brand_id
       WHERE c.id = $1 AND c.org_id = $2`,
    [id, orgId],
  );
  if (!camp) return c.json({ error: "not_found" }, 404);
  const lastMatch = await queryOne(
    `SELECT id, generated_at, candidates
       FROM campaign_matches WHERE campaign_id = $1
       ORDER BY generated_at DESC LIMIT 1`,
    [id],
  );
  return c.json({ campaign: camp, latest_match: lastMatch });
});

// ---------------------------------------------------------------------- match

const MatchBody = z.object({
  top_k: z.number().int().min(1).max(100).optional(),
  refresh: z.boolean().optional(),
});

campaignsApi.post("/campaigns/:id/match", async (c) => {
  const orgId = c.var.orgId;
  const id = c.req.param("id");
  const body = MatchBody.safeParse(await c.req.json().catch(() => ({})));
  const topK = body.success ? body.data.top_k ?? 20 : 20;
  const refresh = body.success ? body.data.refresh ?? false : false;

  const camp = await queryOne<{ id: string; brief_text: string; extracted: unknown }>(
    `SELECT id, brief_text, extracted
       FROM campaigns WHERE id = $1 AND org_id = $2`,
    [id, orgId],
  );
  if (!camp) return c.json({ error: "not_found" }, 404);

  if (!refresh) {
    const cached = await queryOne<{ generated_at: string; candidates: unknown }>(
      `SELECT generated_at, candidates FROM campaign_matches
         WHERE campaign_id = $1
         ORDER BY generated_at DESC LIMIT 1`,
      [id],
    );
    if (cached) {
      return c.json({
        campaign_id: id,
        generated_at: cached.generated_at,
        candidates: cached.candidates,
        cached: true,
      });
    }
  }

  // Re-extract if missing (shouldn't normally happen)
  let brief = camp.extracted as Awaited<ReturnType<typeof extractBrief>> | null;
  if (!brief || typeof brief !== "object") {
    brief = await extractBrief(camp.brief_text);
  }

  // Pull pool
  const pool = await query<CreatorRow>(
    `SELECT id, handle, douyin_uid, category, followers, avg_engagement_rate,
            source::text AS source, tier::text AS tier, notes
       FROM creators WHERE org_id = $1 AND status = 'active'`,
    [orgId],
  );

  const candidates = rankCandidates(brief, pool, { topK });

  // Hydrate per-creator display fields for the client
  const idToCreator = new Map(pool.map((p) => [p.id, p]));
  const enriched = candidates.map((cand) => {
    const c = idToCreator.get(cand.creator_id)!;
    return {
      ...cand,
      handle: c.handle,
      category: c.category,
      followers: c.followers,
      tier: c.tier,
      source: c.source,
      avg_engagement_rate: c.avg_engagement_rate,
    };
  });

  await query(
    `INSERT INTO campaign_matches (campaign_id, candidates) VALUES ($1, $2)`,
    [id, JSON.stringify(enriched)],
  );
  await query(
    `UPDATE campaigns SET status = 'matched', updated_at = now() WHERE id = $1`,
    [id],
  );

  return c.json({
    campaign_id: id,
    generated_at: new Date().toISOString(),
    extracted: brief,
    candidates: enriched,
    cached: false,
  });
});
