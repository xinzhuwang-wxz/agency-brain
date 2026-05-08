/**
 * Creator + risk-score endpoints. orgId comes from the authContext
 * middleware (real user → their org; no auth → demo-mcn fallback).
 */
import { Hono } from "hono";
import { db, query, queryOne } from "./db.js";
import { computeRiskScore } from "./risk-score.js";

export const creatorsApi = new Hono();

// GET /api/creators
creatorsApi.get("/creators", async (c) => {
  const orgId = c.var.orgId;
  const tier = c.req.query("tier");
  const limit = Math.min(200, Number(c.req.query("limit") ?? 50));

  const tierClause = tier && ["red", "yellow", "green"].includes(tier)
    ? `AND c.tier = $2::risk_tier`
    : "";
  const params: (string | number)[] = [orgId];
  if (tierClause) params.push(tier!);
  params.push(limit);

  const items = await query<{
    id: string;
    handle: string;
    douyin_uid: string;
    douyin_url: string | null;
    category: string | null;
    tier: string | null;
    followers: number | null;
    avg_engagement_rate: number | null;
    source: string;
    notes: string | null;
    score: number | null;
  }>(
    `SELECT c.id, c.handle, c.douyin_uid, c.douyin_url, c.category,
            c.tier::text AS tier, c.followers, c.avg_engagement_rate,
            c.source::text AS source, c.notes,
            (SELECT score FROM risk_scores WHERE creator_id = c.id
               ORDER BY computed_at DESC LIMIT 1) AS score
       FROM creators c
       WHERE c.org_id = $1 ${tierClause}
       ORDER BY c.followers DESC NULLS LAST
       LIMIT $${params.length}`,
    params,
  );

  return c.json({ items, total: items.length });
});

// GET /api/creators/:id
creatorsApi.get("/creators/:id", async (c) => {
  const orgId = c.var.orgId;
  const id = c.req.param("id");

  const creator = await queryOne<{
    id: string;
    handle: string;
    douyin_uid: string;
    douyin_url: string | null;
    category: string | null;
    notes: string | null;
    tier: string | null;
    followers: number | null;
    avg_engagement_rate: number | null;
    source: string;
    created_at: string;
  }>(
    `SELECT id, handle, douyin_uid, douyin_url, category, notes,
            tier::text AS tier, followers, avg_engagement_rate,
            source::text AS source, created_at
       FROM creators
       WHERE id = $1 AND org_id = $2`,
    [id, orgId],
  );
  if (!creator) return c.json({ error: "not_found" }, 404);

  const score = await queryOne<{
    id: string;
    score: number;
    tier: string;
    feature_snapshot: unknown;
    reasons: unknown;
    actions: unknown;
    model: string | null;
    computed_at: string;
  }>(
    `SELECT id, score, tier::text AS tier,
            feature_snapshot, reasons, actions, model, computed_at
       FROM risk_scores
       WHERE creator_id = $1
       ORDER BY computed_at DESC
       LIMIT 1`,
    [id],
  );

  return c.json({ creator, latest_score: score });
});

// GET /api/creators/:id/metrics
creatorsApi.get("/creators/:id/metrics", async (c) => {
  const orgId = c.var.orgId;
  const id = c.req.param("id");

  // Confirm ownership
  const own = await queryOne(
    `SELECT 1 FROM creators WHERE id = $1 AND org_id = $2`,
    [id, orgId],
  );
  if (!own) return c.json({ error: "not_found" }, 404);

  const rows = await query<{
    captured_at: string;
    followers: number;
    posts_30d: number;
    ad_posts_30d: number | null;
    engagement_rate: number;
  }>(
    `SELECT captured_at, followers, posts_30d, ad_posts_30d, engagement_rate
       FROM creator_metrics
       WHERE creator_id = $1
       ORDER BY captured_at ASC`,
    [id],
  );
  return c.json({ items: rows });
});

// GET /api/risk-scores/leaderboard
creatorsApi.get("/risk-scores/leaderboard", async (c) => {
  const orgId = c.var.orgId;
  const redLimit = Number(c.req.query("red") ?? 3);
  const yellowLimit = Number(c.req.query("yellow") ?? 5);
  const greenLimit = Number(c.req.query("green") ?? 5);

  type Item = {
    creator_id: string;
    handle: string;
    category: string | null;
    followers: number | null;
    source: string;
    tier: string;
    score: number;
    delta_7d: number | null;
  };

  // For green tier, "this month's growth top N" — sort by followers_delta_7d desc
  // (proxy: synthetic series gives a stable per-creator value).
  const fetchTier = (tier: "red" | "yellow" | "green", limit: number) => {
    const orderBy =
      tier === "green"
        ? "delta_7d DESC NULLS LAST"
        : "rs.score DESC";
    return query<Item>(
      `SELECT rs.creator_id, c.handle, c.category, c.followers,
              c.source::text AS source,
              rs.tier::text AS tier, rs.score,
              (SELECT followers_delta_7d FROM creator_metrics
                 WHERE creator_id = c.id
                 ORDER BY captured_at DESC LIMIT 1) AS delta_7d
         FROM risk_scores rs
         JOIN creators c ON c.id = rs.creator_id
         WHERE c.org_id = $1 AND rs.tier = $2::risk_tier
           AND rs.id IN (
             SELECT DISTINCT ON (creator_id) id FROM risk_scores
               ORDER BY creator_id, computed_at DESC
           )
         ORDER BY ${orderBy}
         LIMIT $3`,
      [orgId, tier, limit],
    );
  };

  const [red, yellow, green, totals] = await Promise.all([
    fetchTier("red", redLimit),
    fetchTier("yellow", yellowLimit),
    fetchTier("green", greenLimit),
    query<{ tier: string; n: string }>(
      `SELECT tier::text AS tier, COUNT(*)::text AS n
         FROM creators WHERE org_id = $1 AND tier IS NOT NULL
         GROUP BY tier`,
      [orgId],
    ),
  ]);

  return c.json({
    red, yellow, green,
    totals: Object.fromEntries(totals.map((t) => [t.tier, Number(t.n)])),
  });
});

// POST /api/creators/:id/risk-score/compute  — on-demand recompute (optional LLM)
creatorsApi.post("/creators/:id/risk-score/compute", async (c) => {
  const orgId = c.var.orgId;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const useLLM = body.useLLM === true;

  const creator = await queryOne<{
    id: string; handle: string; category: string | null; source: string;
  }>(
    `SELECT id, handle, category, source::text AS source
       FROM creators WHERE id = $1 AND org_id = $2`,
    [id, orgId],
  );
  if (!creator) return c.json({ error: "not_found" }, 404);

  const r = await computeRiskScore(db, creator, { windowDays: 30, useLLM });

  await query(
    `INSERT INTO risk_scores (
       creator_id, window_days, score, tier,
       feature_snapshot, reasons, actions, model
     ) VALUES ($1, 30, $2, $3, $4, $5, $6, $7)`,
    [
      creator.id,
      r.score,
      r.tier,
      JSON.stringify(r.feature_snapshot),
      JSON.stringify(r.reasons),
      JSON.stringify(r.actions),
      r.model,
    ],
  );
  await query(`UPDATE creators SET tier = $1 WHERE id = $2`, [r.tier, creator.id]);

  return c.json(r);
});
