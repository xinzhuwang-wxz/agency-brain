/**
 * Creator risk-score engine.
 *
 * Two layers per PROJECT_BRIEF.md §5.1:
 *   1. Rule-based feature extraction over creator_metrics.
 *   2. Reason / action narrative — LLM via Doubao when configured,
 *      template fallback otherwise.
 *
 * Score formula is a weighted sum of feature contributions. Each
 * contribution is a simple piecewise-linear ramp. The output is in
 * [0, 1] and the tier is fixed: green<0.33≤yellow<0.66≤red.
 */

import { Pool } from "pg";
import { completePro, isConfigured as doubaoConfigured } from "./doubao.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type RiskTier = "green" | "yellow" | "red";

export type RiskFeatureSnapshot = {
  followers_trend_pct: number; // % change in followers over window
  engagement_trend_pct: number; // % change in engagement_rate over window
  ad_density: number; // latest ad_posts_30d / posts_30d
  post_frequency: number; // posts_30d / 30 (per day)
  engagement_level: number; // latest engagement_rate (absolute)
};

export type RiskReason = {
  text: string;
  feature?: keyof RiskFeatureSnapshot;
  weight?: number;
};

export type RiskAction = {
  text: string;
  priority?: "low" | "medium" | "high";
};

export type RiskScoreResult = {
  score: number;
  tier: RiskTier;
  feature_snapshot: RiskFeatureSnapshot;
  reasons: RiskReason[];
  actions: RiskAction[];
  model: string;
};

// ---------------------------------------------------------------------------
// Feature extraction
// ---------------------------------------------------------------------------

type MetricRow = {
  captured_at: Date;
  followers: number;
  posts_30d: number;
  ad_posts_30d: number | null;
  engagement_rate: number;
};

export async function loadMetrics(
  db: Pool,
  creatorId: string,
  windowDays: number,
): Promise<MetricRow[]> {
  const r = await db.query<MetricRow>(
    `SELECT captured_at, followers, posts_30d, ad_posts_30d, engagement_rate
       FROM creator_metrics
       WHERE creator_id = $1
       ORDER BY captured_at ASC`,
    [creatorId],
  );
  // Slice to last N days if more present.
  return r.rows.slice(-windowDays);
}

export function computeFeatures(metrics: MetricRow[]): RiskFeatureSnapshot {
  if (metrics.length === 0) {
    return {
      followers_trend_pct: 0,
      engagement_trend_pct: 0,
      ad_density: 0,
      post_frequency: 0,
      engagement_level: 0,
    };
  }
  const latest = metrics[metrics.length - 1]!;
  const earliest = metrics[0]!;

  const followers_trend_pct =
    earliest.followers > 0
      ? ((latest.followers - earliest.followers) / earliest.followers) * 100
      : 0;

  const engagement_trend_pct =
    earliest.engagement_rate > 0
      ? ((latest.engagement_rate - earliest.engagement_rate) /
          earliest.engagement_rate) *
        100
      : 0;

  const ad_density =
    latest.posts_30d > 0
      ? (latest.ad_posts_30d ?? 0) / latest.posts_30d
      : 0;

  const post_frequency = latest.posts_30d / 30;

  return {
    followers_trend_pct,
    engagement_trend_pct,
    ad_density,
    post_frequency,
    engagement_level: latest.engagement_rate,
  };
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

/** Piecewise-linear ramp: returns 0 below `from`, 1 above `to`, lerp between. */
function ramp(value: number, from: number, to: number): number {
  if (from === to) return value >= from ? 1 : 0;
  if (value <= Math.min(from, to)) return from < to ? 0 : 1;
  if (value >= Math.max(from, to)) return from < to ? 1 : 0;
  const t = (value - from) / (to - from);
  return Math.max(0, Math.min(1, t));
}

/**
 * Each feature contributes up to its weight to total risk.
 * Score is normalized to [0,1] by dividing by total weight.
 */
const WEIGHTS = {
  engagement_decline: 0.30, // most important — predicts churn
  follower_decline: 0.20,
  ad_overload: 0.25,
  dormant: 0.10,
  weak_engagement: 0.15,
} as const;

const WEIGHT_TOTAL = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);

function contributionsOf(f: RiskFeatureSnapshot) {
  // Each value is in [0,1] before being multiplied by its weight.
  return {
    engagement_decline: ramp(f.engagement_trend_pct, -5, -25), // -5% safe, -25% maxed
    follower_decline: ramp(f.followers_trend_pct, -2, -10),
    ad_overload: ramp(f.ad_density, 0.30, 0.55),
    dormant: ramp(f.post_frequency, 0.50, 0.10), // <0.5 posts/day = building risk
    weak_engagement: ramp(f.engagement_level, 0.030, 0.005), // <3% = building risk
  };
}

export function scoreFromFeatures(f: RiskFeatureSnapshot): {
  score: number;
  contributions: ReturnType<typeof contributionsOf>;
} {
  const c = contributionsOf(f);
  const weighted =
    c.engagement_decline * WEIGHTS.engagement_decline +
    c.follower_decline * WEIGHTS.follower_decline +
    c.ad_overload * WEIGHTS.ad_overload +
    c.dormant * WEIGHTS.dormant +
    c.weak_engagement * WEIGHTS.weak_engagement;
  return { score: weighted / WEIGHT_TOTAL, contributions: c };
}

export function tierOf(score: number): RiskTier {
  if (score < 0.33) return "green";
  if (score < 0.66) return "yellow";
  return "red";
}

// ---------------------------------------------------------------------------
// Narrative — template fallback
// ---------------------------------------------------------------------------

function templateReasons(
  f: RiskFeatureSnapshot,
  c: ReturnType<typeof contributionsOf>,
): RiskReason[] {
  const out: RiskReason[] = [];

  if (c.engagement_decline > 0) {
    out.push({
      text: `互动率连续下滑 ${Math.abs(f.engagement_trend_pct).toFixed(1)}%（30 天窗口）`,
      feature: "engagement_trend_pct",
      weight: c.engagement_decline,
    });
  }
  if (c.follower_decline > 0) {
    out.push({
      text: `粉丝净流失 ${Math.abs(f.followers_trend_pct).toFixed(1)}%`,
      feature: "followers_trend_pct",
      weight: c.follower_decline,
    });
  }
  if (c.ad_overload > 0) {
    out.push({
      text: `近 30 天广告占比 ${(f.ad_density * 100).toFixed(0)}%（行业警戒线 30%）`,
      feature: "ad_density",
      weight: c.ad_overload,
    });
  }
  if (c.dormant > 0) {
    out.push({
      text: `发布频次仅 ${f.post_frequency.toFixed(2)} 条/天，活跃度偏低`,
      feature: "post_frequency",
      weight: c.dormant,
    });
  }
  if (c.weak_engagement > 0) {
    out.push({
      text: `当前互动率 ${(f.engagement_level * 100).toFixed(2)}%，绝对水平较弱`,
      feature: "engagement_level",
      weight: c.weak_engagement,
    });
  }

  // Positive note if no risk reasons triggered
  if (out.length === 0) {
    out.push({
      text: "各项指标在健康区间，建议保持现有内容节奏",
    });
  }
  return out;
}

function templateActions(
  f: RiskFeatureSnapshot,
  c: ReturnType<typeof contributionsOf>,
  tier: RiskTier,
): RiskAction[] {
  const out: RiskAction[] = [];

  if (c.engagement_decline > 0.3) {
    out.push({
      text: "1 周内安排 1v1 谈话，确认创作者是否有挖角或个人状态变化",
      priority: "high",
    });
  }
  if (c.ad_overload > 0.3) {
    out.push({
      text: "暂停新增广告位，让出 2-3 周纯内容空间恢复粉丝信任",
      priority: tier === "red" ? "high" : "medium",
    });
  }
  if (c.dormant > 0.3) {
    out.push({
      text: "运营介入排期：保底每周 3 条产出，配 1 个流量扶持位",
      priority: "medium",
    });
  }
  if (c.weak_engagement > 0.3 && c.engagement_decline < 0.2) {
    out.push({
      text: "重做内容选题与封面 A/B 测试，找出基础互动率天花板",
      priority: "medium",
    });
  }

  if (tier === "green" && out.length === 0) {
    out.push({
      text: "维持现有节奏；下月可尝试 1-2 个高价品牌单做财报亮点",
      priority: "low",
    });
  }
  if (out.length === 0) {
    out.push({ text: "保持观察，本周不动作", priority: "low" });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Narrative — Doubao layer
// ---------------------------------------------------------------------------

const LLM_SYSTEM = `你是中国 MCN 机构的 AI 风险分析师。给定一个创作者的特征快照，输出 JSON：
{
  "reasons": ["...", "..."],   // 3-5 条具体的中文风险解释，必须基于给定特征数值，可指出与行业基线的差距
  "actions": ["...", "..."]    // 2-4 条具体的中文行动建议，给运营总监看的，要可执行
}
- 风险方向：互动率下滑、粉丝流失、广告过载、发布稀疏、绝对互动率弱
- 不要重复特征数字，要用人话解释意味着什么
- reasons 要含归因（比如"可能正在被同类号挤压"），actions 要含可执行（"本周内安排 1v1"）
- 输出严格 JSON，不要 markdown`;

async function llmNarrative(
  handle: string,
  category: string | null,
  source: string,
  features: RiskFeatureSnapshot,
  contributions: ReturnType<typeof contributionsOf>,
  tier: RiskTier,
): Promise<{ reasons: RiskReason[]; actions: RiskAction[]; modelTag: string } | null> {
  if (!doubaoConfigured()) return null;
  try {
    const userMsg = `创作者: ${handle}（品类: ${category ?? "未知"}，来源: ${source}）
特征:
- 互动率趋势: ${features.engagement_trend_pct.toFixed(1)}%
- 粉丝趋势: ${features.followers_trend_pct.toFixed(1)}%
- 广告占比: ${(features.ad_density * 100).toFixed(0)}%
- 发布频次: ${features.post_frequency.toFixed(2)} 条/天
- 当前互动率: ${(features.engagement_level * 100).toFixed(2)}%
触发权重:
- engagement_decline=${contributions.engagement_decline.toFixed(2)}
- follower_decline=${contributions.follower_decline.toFixed(2)}
- ad_overload=${contributions.ad_overload.toFixed(2)}
- dormant=${contributions.dormant.toFixed(2)}
- weak_engagement=${contributions.weak_engagement.toFixed(2)}
当前 tier: ${tier}`;
    const raw = await completePro({
      system: LLM_SYSTEM,
      user: userMsg,
      json: true,
      temperature: 0.4,
    });
    const parsed = JSON.parse(raw) as {
      reasons?: string[];
      actions?: string[];
    };
    return {
      reasons: (parsed.reasons ?? []).map((t) => ({ text: t })),
      actions: (parsed.actions ?? []).map((t) => ({
        text: t,
        priority:
          tier === "red" ? "high" : tier === "yellow" ? "medium" : "low",
      })),
      modelTag: process.env.OPENAI_MODEL ?? "doubao-seed-2.0-pro",
    };
  } catch (err) {
    console.warn(
      `[risk-score] doubao narrative failed for ${handle}: ${err instanceof Error ? err.message : err}`,
    );
    return null;
  }
}

// ---------------------------------------------------------------------------
// Top-level orchestration
// ---------------------------------------------------------------------------

export async function computeRiskScore(
  db: Pool,
  creator: { id: string; handle: string; category: string | null; source: string },
  opts: { windowDays?: 30 | 90; useLLM?: boolean } = {},
): Promise<RiskScoreResult> {
  const windowDays = opts.windowDays ?? 30;
  const metrics = await loadMetrics(db, creator.id, windowDays);
  const features = computeFeatures(metrics);
  const { score, contributions } = scoreFromFeatures(features);
  const tier = tierOf(score);

  let reasons: RiskReason[];
  let actions: RiskAction[];
  let model = "rule-only";

  const wantLLM = opts.useLLM !== false; // default on
  const llm = wantLLM
    ? await llmNarrative(creator.handle, creator.category, creator.source, features, contributions, tier)
    : null;

  if (llm) {
    reasons = llm.reasons;
    actions = llm.actions;
    model = llm.modelTag;
  } else {
    reasons = templateReasons(features, contributions);
    actions = templateActions(features, contributions, tier);
    if (wantLLM && !doubaoConfigured()) model = "rule-only:no-llm-key";
  }

  return {
    score,
    tier,
    feature_snapshot: features,
    reasons,
    actions,
    model,
  };
}
