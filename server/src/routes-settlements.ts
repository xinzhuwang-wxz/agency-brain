/**
 * Commission settlement endpoints (M5 module 5).
 *
 *   GET /api/settlements                 list rows for the latest month + summary
 *   GET /api/settlements/anomalies       all anomaly rows across all months, ranked
 */
import { Hono } from "hono";
import { query, queryOne } from "./db.js";

export const settlementsApi = new Hono();

settlementsApi.get("/settlements", async (c) => {
  const orgId = c.var.orgId;
  const monthQ = c.req.query("month");

  const month = monthQ
    ?? (
      await queryOne<{ month: string }>(
        `SELECT TO_CHAR(MAX(month), 'YYYY-MM-DD') AS month FROM settlements WHERE org_id = $1`,
        [orgId],
      )
    )?.month
    ?? null;

  if (!month) {
    return c.json({ month: null, items: [], months: [], summary: { total: 0, anomalies: 0, total_amount: 0 } });
  }

  const items = await query<{
    id: string;
    creator_id: string;
    handle: string;
    category: string | null;
    tier: string | null;
    month: string;
    amount_yuan: number;
    anomaly_score: number | null;
    anomaly_explanation: string | null;
  }>(
    `SELECT s.id, s.creator_id, c.handle, c.category, c.tier::text AS tier,
            TO_CHAR(s.month, 'YYYY-MM-DD') AS month,
            s.amount_yuan, s.anomaly_score, s.anomaly_explanation
       FROM settlements s
       JOIN creators c ON c.id = s.creator_id
       WHERE s.org_id = $1 AND s.month = $2::date
       ORDER BY (s.anomaly_score IS NOT NULL) DESC,
                s.anomaly_score DESC NULLS LAST,
                s.amount_yuan DESC`,
    [orgId, month],
  );

  const months = await query<{ month: string }>(
    `SELECT TO_CHAR(month, 'YYYY-MM-DD') AS month
       FROM settlements WHERE org_id = $1
       GROUP BY month ORDER BY month DESC`,
    [orgId],
  );

  const totalAmount = items.reduce((s, r) => s + r.amount_yuan, 0);
  const anomalies = items.filter((r) => r.anomaly_score != null).length;

  return c.json({
    month,
    items,
    months: months.map((m) => m.month),
    summary: {
      total: items.length,
      anomalies,
      total_amount: totalAmount,
    },
  });
});

settlementsApi.get("/settlements/anomalies", async (c) => {
  const orgId = c.var.orgId;
  const items = await query(
    `SELECT s.id, s.creator_id, c.handle, c.category, c.tier::text AS tier,
            TO_CHAR(s.month, 'YYYY-MM-DD') AS month,
            s.amount_yuan, s.anomaly_score, s.anomaly_explanation
       FROM settlements s
       JOIN creators c ON c.id = s.creator_id
       WHERE s.org_id = $1 AND s.anomaly_score IS NOT NULL
       ORDER BY s.anomaly_score DESC, s.month DESC`,
    [orgId],
  );
  return c.json({ items });
});
