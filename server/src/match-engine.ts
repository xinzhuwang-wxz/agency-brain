/**
 * Brand-creator matching engine.
 *
 * Pipeline (PROJECT_BRIEF.md §5.2):
 *   1. Brief → BriefExtraction (Doubao or rule fallback) — caller's job.
 *   2. Build feature vectors for brief + each creator (deterministic,
 *      ~32 dim one-hot/banded; replace with Doubao-embedding-large in
 *      M5+ once we have credentials).
 *   3. Cosine similarity → top 100 candidates.
 *   4. Rerank with weighted breakdown (audience_fit / style_fit /
 *      history_fit) per brief.
 *   5. GMV estimate: followers × engagement × category coeff × budget
 *      coeff → low / high range.
 *   6. Rationale: rule-based template citing the matched fields.
 *
 * Throughout, the `category` axis is the strongest signal — Douyin
 * creators are deeply tied to a vertical, and brand briefs almost
 * always specify one. The other axes are tiebreakers / re-rankers.
 */

import type { BriefExtraction } from "./brief-extract.js";

export type CreatorRow = {
  id: string;
  handle: string;
  douyin_uid: string;
  category: string | null;
  followers: number | null;
  avg_engagement_rate: number | null;
  source: "real" | "public_kol" | "synthetic";
  tier: "red" | "yellow" | "green" | null;
  notes: string | null;
};

export const CATEGORIES = [
  "美妆", "时尚", "美食", "数码", "vlog",
  "健身", "教育", "母婴", "旅行", "三农",
  "剧情", "汽车", "其他",
];

const STYLE_KEYS = [
  "国风", "极简", "测评", "vlog", "教程",
  "种草", "测试", "户外", "情感",
];

const FOLLOWER_BANDS = [
  { name: "0-50w", to: 500_000 },
  { name: "50w-200w", to: 2_000_000 },
  { name: "200w-1000w", to: 10_000_000 },
  { name: "1000w+", to: Infinity },
];

const BUDGET_TO_BAND_INDEX: Record<NonNullable<BriefExtraction["budget_band"]>, number> = {
  low: 0,
  mid: 1,
  high: 2,
  premium: 3,
};

const CATEGORY_GMV_COEFF: Record<string, number> = {
  美妆: 1.2,
  时尚: 1.0,
  美食: 0.9,
  数码: 1.1,
  vlog: 0.7,
  健身: 0.8,
  教育: 0.7,
  母婴: 1.0,
  旅行: 0.7,
  三农: 0.8,
  剧情: 0.6,
  汽车: 1.4,
  其他: 0.7,
};

const BUDGET_GMV_COEFF: Record<NonNullable<BriefExtraction["budget_band"]>, number> = {
  low: 0.6,
  mid: 1.0,
  high: 1.4,
  premium: 1.8,
};

// ---------------------------------------------------------------------------
// Feature vectors
// ---------------------------------------------------------------------------

function followerBandIndex(followers: number | null): number {
  const n = followers ?? 0;
  for (let i = 0; i < FOLLOWER_BANDS.length; i++) {
    if (n < FOLLOWER_BANDS[i]!.to) return i;
  }
  return FOLLOWER_BANDS.length - 1;
}

function vec(dim: number): number[] {
  return new Array<number>(dim).fill(0);
}

const DIM = CATEGORIES.length + FOLLOWER_BANDS.length + STYLE_KEYS.length;

export function creatorVector(c: CreatorRow): number[] {
  const v = vec(DIM);
  // Category one-hot
  const catIdx = CATEGORIES.indexOf(c.category ?? "其他");
  if (catIdx >= 0) v[catIdx] = 1;
  // Follower band one-hot
  const fbi = followerBandIndex(c.followers);
  v[CATEGORIES.length + fbi] = 1;
  // Style: detect from notes/category keywords (cheap heuristic)
  const text = `${c.handle} ${c.notes ?? ""} ${c.category ?? ""}`.toLowerCase();
  STYLE_KEYS.forEach((k, i) => {
    const re = new RegExp(k, "i");
    if (re.test(text)) v[CATEGORIES.length + FOLLOWER_BANDS.length + i] = 1;
  });
  return v;
}

export function briefVector(b: BriefExtraction): number[] {
  const v = vec(DIM);
  // Category one-hot
  const catIdx = CATEGORIES.indexOf(b.category ?? "其他");
  if (catIdx >= 0) v[catIdx] = 1;
  // Follower band: derive from budget — high budget → larger creators OK
  const bandIdx = b.budget_band ? BUDGET_TO_BAND_INDEX[b.budget_band] : 1;
  v[CATEGORIES.length + bandIdx] = 1;
  // Adjacent bands also activated softly (avoid hard miss for slight mismatches)
  if (bandIdx > 0) v[CATEGORIES.length + bandIdx - 1] = 0.5;
  if (bandIdx < FOLLOWER_BANDS.length - 1)
    v[CATEGORIES.length + bandIdx + 1] = 0.5;
  // Style keywords
  for (const k of b.style_keywords ?? []) {
    const idx = STYLE_KEYS.findIndex((s) => s === k || k.includes(s));
    if (idx >= 0) v[CATEGORIES.length + FOLLOWER_BANDS.length + idx] = 1;
  }
  return v;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// ---------------------------------------------------------------------------
// Reranking + scoring
// ---------------------------------------------------------------------------

function audienceFit(c: CreatorRow, b: BriefExtraction): number {
  let s = 0;
  // Category match dominates audience fit
  if (b.category && c.category) {
    if (b.category === c.category) s += 0.7;
    else if (related(b.category, c.category)) s += 0.3;
  }
  // Audience text overlap (very rough)
  if (b.target_audience && c.notes) {
    const overlap = wordOverlap(b.target_audience, c.notes);
    s += Math.min(0.3, overlap * 0.6);
  }
  return Math.min(1, s);
}

function styleFit(c: CreatorRow, b: BriefExtraction): number {
  if (!b.style_keywords?.length) return 0.5; // neutral when brief is silent
  const text = `${c.handle} ${c.notes ?? ""}`.toLowerCase();
  const hits = b.style_keywords.filter((k) => text.includes(k.toLowerCase())).length;
  return Math.min(1, hits / b.style_keywords.length);
}

function historyFit(c: CreatorRow): number {
  // Engagement rate scaled (cap at 8% = excellent)
  const er = Math.min(0.08, c.avg_engagement_rate ?? 0) / 0.08;
  // Tier penalty
  const tierBonus = c.tier === "green" ? 1 : c.tier === "yellow" ? 0.5 : c.tier === "red" ? 0.1 : 0.7;
  return Math.min(1, er * 0.6 + tierBonus * 0.4);
}

function related(a: string, b: string): boolean {
  // Adjacent verticals that often co-rank in MCN matching.
  const groups: string[][] = [
    ["美妆", "时尚"],
    ["美食", "母婴"],
    ["数码", "汽车"],
    ["vlog", "旅行", "剧情"],
    ["健身", "vlog"],
    ["教育", "母婴"],
    ["三农", "美食"],
  ];
  return groups.some((g) => g.includes(a) && g.includes(b));
}

function wordOverlap(a: string, b: string): number {
  const words = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[，。、！？：；()（）"'""''\s]+/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 2),
    );
  const A = words(a);
  const B = words(b);
  if (A.size === 0 || B.size === 0) return 0;
  let hit = 0;
  for (const w of A) if (B.has(w)) hit++;
  return hit / Math.max(A.size, B.size);
}

// ---------------------------------------------------------------------------
// Top-level
// ---------------------------------------------------------------------------

export type MatchCandidate = {
  creator_id: string;
  rank: number;
  score: number;
  score_breakdown: {
    audience_fit: number;
    style_fit: number;
    history_fit: number;
    cosine_recall: number;
  };
  gmv_estimate_range: { low: number; high: number };
  rationale: string;
};

export type MatchOptions = { topK?: number; recallSize?: number };

export function rankCandidates(
  brief: BriefExtraction,
  pool: CreatorRow[],
  opts: MatchOptions = {},
): MatchCandidate[] {
  const recallSize = Math.min(opts.recallSize ?? 100, pool.length);
  const topK = opts.topK ?? 20;

  const bv = briefVector(brief);

  // Stage 1 — cosine recall
  const withCos = pool.map((c) => ({
    creator: c,
    cos: cosine(creatorVector(c), bv),
  }));
  withCos.sort((a, b) => b.cos - a.cos);
  const recalled = withCos.slice(0, recallSize);

  // Stage 2 — rerank
  const reranked = recalled.map((x) => {
    const audience = audienceFit(x.creator, brief);
    const style = styleFit(x.creator, brief);
    const history = historyFit(x.creator);
    const score = audience * 0.4 + style * 0.3 + history * 0.3;
    return { ...x, score, audience, style, history };
  });
  reranked.sort((a, b) => b.score - a.score);
  const top = reranked.slice(0, topK);

  // Stage 3 — GMV + rationale
  return top.map((x, i): MatchCandidate => {
    const c = x.creator;
    const cat = c.category ?? "其他";
    const budgetCoeff = brief.budget_band ? BUDGET_GMV_COEFF[brief.budget_band] : 1;
    const catCoeff = CATEGORY_GMV_COEFF[cat] ?? 0.7;
    const er = c.avg_engagement_rate ?? 0.03;
    const f = c.followers ?? 0;
    const baseGmv = f * er * catCoeff * budgetCoeff * 1.2; // arbitrary calibration
    const low = Math.round(baseGmv * 0.6);
    const high = Math.round(baseGmv * 1.6);

    return {
      creator_id: c.id,
      rank: i + 1,
      score: x.score,
      score_breakdown: {
        audience_fit: x.audience,
        style_fit: x.style,
        history_fit: x.history,
        cosine_recall: x.cos,
      },
      gmv_estimate_range: { low, high },
      rationale: buildRationale(c, brief, x),
    };
  });
}

function buildRationale(
  c: CreatorRow,
  b: BriefExtraction,
  x: { audience: number; style: number; history: number; cos: number },
): string {
  const parts: string[] = [];
  if (b.category && c.category === b.category) {
    parts.push(`品类完全对齐（${b.category}）`);
  } else if (b.category && c.category && related(b.category, c.category)) {
    parts.push(`相邻品类（${c.category} ↔ ${b.category}）`);
  } else if (c.category) {
    parts.push(`品类：${c.category}`);
  }
  if (c.followers != null && b.budget_band) {
    const fbi = followerBandIndex(c.followers);
    const tgt = BUDGET_TO_BAND_INDEX[b.budget_band];
    if (fbi === tgt) parts.push("粉丝档位与预算匹配");
    else if (Math.abs(fbi - tgt) === 1) parts.push("粉丝档位接近预算目标");
  }
  if (b.style_keywords?.length && x.style >= 0.5) {
    parts.push(`风格匹配 ${(x.style * 100).toFixed(0)}%`);
  }
  if (c.tier === "green") parts.push("近 30 天指标健康");
  else if (c.tier === "red") parts.push("⚠️ 当前为红榜，建议谨慎");
  if (parts.length === 0) parts.push("综合特征匹配中等");
  return parts.join("；");
}
