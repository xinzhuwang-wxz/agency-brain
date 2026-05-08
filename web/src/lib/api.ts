/**
 * Centralized API client. All fetches go through this module so the
 * Vite dev proxy + future error handling stay in one place (per
 * coherent-fullstack §3 "Centralized API Layer").
 */

export type Source = "real" | "public_kol" | "synthetic";
export type Tier = "red" | "yellow" | "green";

export type CreatorRow = {
  id: string;
  handle: string;
  douyin_uid: string;
  douyin_url: string | null;
  category: string | null;
  tier: Tier | null;
  followers: number | null;
  avg_engagement_rate: number | null;
  source: Source;
  notes: string | null;
  score: number | null;
};

export type LeaderboardItem = {
  creator_id: string;
  handle: string;
  category: string | null;
  followers: number | null;
  source: Source;
  tier: Tier;
  score: number;
  delta_7d: number | null;
};

export type Leaderboard = {
  red: LeaderboardItem[];
  yellow: LeaderboardItem[];
  green: LeaderboardItem[];
  totals: Partial<Record<Tier, number>>;
};

export type RiskFeatureSnapshot = {
  followers_trend_pct: number;
  engagement_trend_pct: number;
  ad_density: number;
  post_frequency: number;
  engagement_level: number;
};

export type RiskScoreDetail = {
  id: string;
  score: number;
  tier: Tier;
  feature_snapshot: RiskFeatureSnapshot;
  reasons: { text: string; feature?: string; weight?: number }[];
  actions: { text: string; priority?: "low" | "medium" | "high" }[];
  model: string | null;
  computed_at: string;
};

export type CreatorDetail = {
  creator: {
    id: string;
    handle: string;
    douyin_uid: string;
    douyin_url: string | null;
    category: string | null;
    notes: string | null;
    tier: Tier | null;
    followers: number | null;
    avg_engagement_rate: number | null;
    source: Source;
    created_at: string;
  };
  latest_score: RiskScoreDetail | null;
};

export type MetricRow = {
  captured_at: string;
  followers: number;
  posts_30d: number;
  ad_posts_30d: number | null;
  engagement_rate: number;
};

// ---------------------------------------------------------------------------
// Auth token storage
// ---------------------------------------------------------------------------

const TOKEN_KEY = "agency-brain.token";
const REFRESH_KEY = "agency-brain.refresh";
const SESSION_KEY = "agency-brain.session";

export type SessionInfo = {
  user: { id: string; name: string | null; email: string; email_verified?: boolean };
  org: { id: string; name: string; slug?: string };
};

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function getRefreshToken(): string | null {
  try { return localStorage.getItem(REFRESH_KEY); } catch { return null; }
}
export function setToken(t: string) {
  try { localStorage.setItem(TOKEN_KEY, t); } catch {}
}
export function setRefreshToken(t: string) {
  try { localStorage.setItem(REFRESH_KEY, t); } catch {}
}
export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(SESSION_KEY);
  } catch {}
}
export function getCachedSession(): SessionInfo | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionInfo) : null;
  } catch { return null; }
}
export function setCachedSession(s: SessionInfo | null) {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
}

function authHeaders(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

/**
 * Try silently refreshing the access token using the stored refresh
 * token. Returns true if a fresh access token is now available.
 */
async function tryRefresh(): Promise<boolean> {
  const refresh = getRefreshToken();
  if (!refresh) return false;
  try {
    const res = await fetch("/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { access_token?: string; refresh_token?: string };
    if (!data.access_token) return false;
    setToken(data.access_token);
    if (data.refresh_token) setRefreshToken(data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

async function get<T>(path: string): Promise<T> {
  const make = () =>
    fetch(path, { headers: { Accept: "application/json", ...authHeaders() } });
  let res = await make();
  if (res.status === 401 && (await tryRefresh())) {
    res = await make();
  }
  if (res.status === 401) clearToken();
  if (!res.ok) {
    let detail = "";
    try { detail = JSON.stringify(await res.json()).slice(0, 200); } catch {}
    throw new Error(`GET ${path} failed (${res.status}) ${detail}`);
  }
  return res.json() as Promise<T>;
}

export type Brand = {
  id: string;
  name: string;
  industry: string | null;
  target_audience: string | null;
  budget_band: "low" | "mid" | "high" | "premium" | null;
  notes: string | null;
  created_at: string;
};

export type BriefExtraction = {
  category: string | null;
  target_audience: string | null;
  style_keywords: string[];
  budget_band: "low" | "mid" | "high" | "premium" | null;
  deliverables: string[];
  source: "llm" | "rule";
};

export type CampaignSummary = {
  id: string;
  brand_id: string;
  brand_name: string;
  title: string | null;
  status: "draft" | "matched" | "archived";
  created_at: string;
  last_matched_at: string | null;
};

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
  handle: string;
  category: string | null;
  followers: number | null;
  tier: Tier | null;
  source: Source;
  avg_engagement_rate: number | null;
};

export type MatchResult = {
  campaign_id: string;
  generated_at: string;
  extracted?: BriefExtraction;
  candidates: MatchCandidate[];
  cached: boolean;
};

async function post<T>(path: string, body: unknown): Promise<T> {
  const make = () =>
    fetch(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(body),
    });
  let res = await make();
  if (res.status === 401 && (await tryRefresh())) {
    res = await make();
  }
  if (res.status === 401) clearToken();
  if (!res.ok) {
    let detail = "";
    try { detail = JSON.stringify(await res.json()).slice(0, 200); } catch {}
    throw new Error(`POST ${path} failed (${res.status}) ${detail}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  leaderboard: (limits?: { red?: number; yellow?: number; green?: number }) => {
    const q = new URLSearchParams();
    if (limits?.red != null) q.set("red", String(limits.red));
    if (limits?.yellow != null) q.set("yellow", String(limits.yellow));
    if (limits?.green != null) q.set("green", String(limits.green));
    const s = q.toString();
    return get<Leaderboard>(`/api/risk-scores/leaderboard${s ? `?${s}` : ""}`);
  },
  listCreators: (params?: { tier?: Tier; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.tier) q.set("tier", params.tier);
    if (params?.limit) q.set("limit", String(params.limit));
    const s = q.toString();
    return get<{ items: CreatorRow[]; total: number }>(
      `/api/creators${s ? `?${s}` : ""}`,
    );
  },
  getCreator: (id: string) => get<CreatorDetail>(`/api/creators/${id}`),
  getMetrics: (id: string) =>
    get<{ items: MetricRow[] }>(`/api/creators/${id}/metrics`),

  listBrands: () => get<{ items: Brand[] }>(`/api/brands`),

  listCampaigns: () =>
    get<{ items: CampaignSummary[] }>(`/api/campaigns`),
  getCampaign: (id: string) =>
    get<{
      campaign: {
        id: string;
        brand_id: string;
        brand_name: string;
        brand_industry: string | null;
        title: string | null;
        brief_text: string;
        extracted: BriefExtraction | null;
        status: "draft" | "matched" | "archived";
        created_at: string;
      };
      latest_match: { id: string; generated_at: string; candidates: MatchCandidate[] } | null;
    }>(`/api/campaigns/${id}`),

  createCampaign: (body: { brand_id: string; title?: string | null; brief_text: string }) =>
    post<{ id: string; extracted: BriefExtraction }>(`/api/campaigns`, body),

  matchCampaign: (id: string, opts?: { top_k?: number; refresh?: boolean }) =>
    post<MatchResult>(`/api/campaigns/${id}/match`, opts ?? {}),

  listContracts: () =>
    get<{
      items: {
        id: string;
        title: string | null;
        page_count: number | null;
        status: "uploaded" | "scanning" | "scanned" | "failed";
        file_size_bytes: number | null;
        created_at: string;
        scanned_at: string | null;
        overall_risk: "low" | "medium" | "high" | null;
        clause_count: number | null;
      }[];
    }>(`/api/contract-docs`),

  getContract: (id: string) =>
    get<{
      doc: {
        id: string;
        title: string | null;
        page_count: number | null;
        status: "uploaded" | "scanning" | "scanned" | "failed";
        file_size_bytes: number | null;
        created_at: string;
        scanned_at: string | null;
        extracted_text: string | null;
      };
      latest_scan: {
        id: string;
        scanned_at: string;
        model: string;
        overall_risk: "low" | "medium" | "high";
        clauses: RiskClause[];
      } | null;
    }>(`/api/contract-docs/${id}`),

  uploadContract: async (file: File, title?: string): Promise<{
    id: string;
    title: string;
    page_count: number;
    file_size_bytes: number;
    preview: string;
  }> => {
    const fd = new FormData();
    fd.append("file", file);
    if (title) fd.append("title", title);
    const res = await fetch(`/api/contract-docs/upload`, {
      method: "POST",
      body: fd,
      headers: { ...authHeaders() },
    });
    if (res.status === 401) clearToken();
    if (!res.ok) {
      let detail = "";
      try { detail = JSON.stringify(await res.json()).slice(0, 200); } catch {}
      throw new Error(`upload failed (${res.status}) ${detail}`);
    }
    return res.json();
  },

  // ------------------------------------------------------------------- auth
  register: async (body: {
    name: string; email: string; password: string; org_name: string;
  }): Promise<{ access_token: string; refresh_token: string } & SessionInfo> => {
    const res = await fetch(`/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error ?? `register failed (${res.status})`);
    setToken(data.access_token);
    if (data.refresh_token) setRefreshToken(data.refresh_token);
    setCachedSession({ user: data.user, org: data.org });
    return data;
  },
  login: async (body: { email: string; password: string }) => {
    const res = await fetch(`/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error ?? `login failed (${res.status})`);
    setToken(data.access_token);
    if (data.refresh_token) setRefreshToken(data.refresh_token);
    setCachedSession({ user: data.user, org: data.org });
    return data as { access_token: string; refresh_token: string } & SessionInfo;
  },
  me: () => get<SessionInfo>(`/auth/me`),
  logout: async () => {
    const refresh = getRefreshToken();
    if (refresh) {
      try {
        await fetch(`/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refresh }),
        });
      } catch {}
    }
    clearToken();
  },
  forgotPassword: (email: string) =>
    post<{ ok: boolean; note: string }>(`/auth/forgot-password`, { email }),
  resetPassword: (token: string, password: string) =>
    post<{ ok: boolean }>(`/auth/reset-password`, { token, password }),
  requestVerify: () =>
    post<{ ok: boolean; already_verified?: boolean }>(`/auth/request-verify`, {}),
  verifyEmail: async (token: string): Promise<{ ok: boolean; verified: boolean }> => {
    const res = await fetch(
      `/auth/verify-email?token=${encodeURIComponent(token)}`,
      { headers: { Accept: "application/json" } },
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error ?? `verify failed (${res.status})`);
    return data;
  },

  // ------------------------------------------------------------- settlements
  listSettlements: (month?: string) => {
    const q = month ? `?month=${encodeURIComponent(month)}` : "";
    return get<{
      month: string | null;
      months: string[];
      summary: { total: number; anomalies: number; total_amount: number };
      items: SettlementRow[];
    }>(`/api/settlements${q}`);
  },
  listAnomalies: () =>
    get<{ items: SettlementRow[] }>(`/api/settlements/anomalies`),
};

export type SettlementRow = {
  id: string;
  creator_id: string;
  handle: string;
  category: string | null;
  tier: Tier | null;
  month: string;
  amount_yuan: number;
  anomaly_score: number | null;
  anomaly_explanation: string | null;
};

export type RiskClause = {
  id: string;
  category: string;
  category_label: string;
  risk_level: "low" | "medium" | "high";
  snippet: string;
  page?: number;
  explanation: string;
  suggestion?: string;
};

export function riskClass(level: "low" | "medium" | "high"): string {
  switch (level) {
    case "high": return "bg-red-500 text-white";
    case "medium": return "bg-amber-500 text-white";
    case "low": return "bg-emerald-500 text-white";
  }
}

export function tierClass(tier: Tier): string {
  switch (tier) {
    case "red":
      return "bg-red-500 text-white";
    case "yellow":
      return "bg-amber-500 text-white";
    case "green":
      return "bg-emerald-500 text-white";
  }
}

export function tierLabel(tier: Tier): string {
  return { red: "红", yellow: "黄", green: "绿" }[tier];
}

export function sourceBadge(source: Source): string {
  return { real: "Hero", public_kol: "公开", synthetic: "Demo" }[source];
}

export function formatFollowers(n: number | null | undefined): string {
  if (!n) return "-";
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}万`;
  return n.toLocaleString();
}
