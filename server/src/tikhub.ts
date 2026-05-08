/**
 * TikHub.io API client.
 *
 * Auth:  Authorization: Bearer <TIKHUB_API_KEY>
 * Base:  TIKHUB_API_BASE  (default https://api.tikhub.dev)
 *
 * Free credit covers single-resource fetches like handler_user_profile.
 * Search / batch / xingtu endpoints require paid balance ($0.001-$0.02 each).
 */

const getKey = () => process.env.TIKHUB_API_KEY ?? "";
const getBase = () => process.env.TIKHUB_API_BASE ?? "https://api.tikhub.dev";

export const tikhubConfigured = () => getKey().length > 0;

export class TikHubError extends Error {
  constructor(
    public status: number,
    public payload: unknown,
    public endpoint: string,
  ) {
    super(`TikHub ${status} on ${endpoint}: ${JSON.stringify(payload).slice(0, 200)}`);
  }
}

async function request<T>(
  method: "GET" | "POST",
  path: string,
  options: { query?: Record<string, string | number>; body?: unknown } = {},
): Promise<T> {
  const key = getKey();
  if (!key) throw new Error("TIKHUB_API_KEY not set");
  const url = new URL(getBase() + path);
  if (options.query) {
    for (const [k, v] of Object.entries(options.query)) {
      url.searchParams.set(k, String(v));
    }
  }
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) throw new TikHubError(res.status, json, path);
  return json as T;
}

// ---------------------------------------------------------------------------
// User search (paid)
// ---------------------------------------------------------------------------

export type UserSearchResult = {
  sec_uid: string;
  uid?: string;
  short_id?: string;
  unique_id?: string;
  nickname: string;
  signature?: string;
  follower_count?: number;
  aweme_count?: number;
  total_favorited?: number;
  custom_verify?: string;
  enterprise_verify_reason?: string;
  avatar_thumb_url?: string | null;
};

export async function searchUsers(opts: {
  keyword: string;
  cursor?: number;
  search_id?: string;
  /** "0_1k" | "1k_5k" | "5k_10k" | "1w_10w" | "10w_100w" | "100w_" | "" */
  douyin_user_fans?: string;
  douyin_user_type?: string;
}): Promise<{ users: UserSearchResult[]; cursor: number; search_id: string; has_more: boolean }> {
  // Search response wraps each result in a card; the actual user_info is
  // serialized as a JSON string inside item.dynamic_patch.raw_data.
  type SearchItem = {
    dynamic_patch?: { raw_data?: string };
    user_list?: Array<{ user_info?: Record<string, unknown> }>;
    user_info?: Record<string, unknown>;
  };
  type Resp = {
    code: number;
    data: {
      user_list?: SearchItem[];
      has_more?: boolean | number;
      cursor?: number;
      search_id?: string;
    };
  };

  const r = await request<Resp>("POST", "/api/v1/douyin/search/fetch_user_search", {
    body: {
      keyword: opts.keyword,
      cursor: opts.cursor ?? 0,
      search_id: opts.search_id ?? "",
      douyin_user_fans: opts.douyin_user_fans ?? "",
      douyin_user_type: opts.douyin_user_type ?? "",
    },
  });

  const items = r.data?.user_list ?? [];
  const users: UserSearchResult[] = [];

  for (const item of items) {
    let info: Record<string, unknown> | undefined;

    // Path 1: dynamic_patch.raw_data (current Douyin search shape)
    const raw = item.dynamic_patch?.raw_data;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { user_info?: Record<string, unknown> };
        info = parsed.user_info;
      } catch {
        // ignore
      }
    }

    // Path 2: nested user_list[0].user_info (older shape)
    if (!info && item.user_list?.[0]?.user_info) info = item.user_list[0].user_info;

    // Path 3: direct user_info (some endpoints)
    if (!info && item.user_info) info = item.user_info;

    if (!info) continue;
    const u = info;
    const av = u.avatar_thumb as { url_list?: string[] } | undefined;
    users.push({
      sec_uid: String(u.sec_uid ?? ""),
      uid: u.uid as string | undefined,
      short_id: u.short_id as string | undefined,
      unique_id: u.unique_id as string | undefined,
      nickname: String(u.nickname ?? ""),
      signature: u.signature as string | undefined,
      follower_count: u.follower_count as number | undefined,
      aweme_count: u.aweme_count as number | undefined,
      total_favorited: u.total_favorited as number | undefined,
      custom_verify: u.custom_verify as string | undefined,
      enterprise_verify_reason: u.enterprise_verify_reason as string | undefined,
      avatar_thumb_url: av?.url_list?.[0] ?? null,
    });
  }

  return {
    users,
    cursor: r.data?.cursor ?? 0,
    search_id: r.data?.search_id ?? "",
    has_more: !!r.data?.has_more,
  };
}

// ---------------------------------------------------------------------------
// Batch profile (paid; up to 50 sec_uids per call)
// ---------------------------------------------------------------------------

export async function batchProfile(secUids: string[]): Promise<UserSearchResult[]> {
  if (secUids.length === 0) return [];
  if (secUids.length > 50) throw new Error("max 50 sec_uids per batch");

  type Resp = {
    code: number;
    data?: {
      // Shape varies — be permissive.
      users?: Record<string, {
        sec_uid?: string; uid?: string; short_id?: string; unique_id?: string;
        nickname?: string; signature?: string; follower_count?: number;
        aweme_count?: number; total_favorited?: number;
        custom_verify?: string; enterprise_verify_reason?: string;
        avatar_thumb?: { url_list?: string[] };
      } | null>;
    };
  };

  const r = await request<Resp>("GET", "/api/v1/douyin/web/fetch_batch_user_profile_v2", {
    query: { sec_user_ids: secUids.join(",") },
  });
  const usersMap = r.data?.users ?? {};
  const out: UserSearchResult[] = [];
  for (const [sec, x] of Object.entries(usersMap)) {
    if (!x) continue;
    out.push({
      sec_uid: x.sec_uid ?? sec,
      uid: x.uid,
      short_id: x.short_id,
      unique_id: x.unique_id,
      nickname: x.nickname ?? "",
      signature: x.signature,
      follower_count: x.follower_count,
      aweme_count: x.aweme_count,
      total_favorited: x.total_favorited,
      custom_verify: x.custom_verify,
      enterprise_verify_reason: x.enterprise_verify_reason,
      avatar_thumb_url: x.avatar_thumb?.url_list?.[0] ?? null,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Single profile (free credit OK)
// ---------------------------------------------------------------------------

export async function getProfile(secUid: string): Promise<UserSearchResult | null> {
  type Resp = {
    code: number;
    data: {
      status_msg?: string;
      user?: {
        sec_uid?: string; uid?: string; short_id?: string; unique_id?: string;
        nickname?: string; signature?: string; follower_count?: number;
        aweme_count?: number; total_favorited?: number;
        custom_verify?: string; enterprise_verify_reason?: string;
        avatar_thumb?: { url_list?: string[] };
      };
    };
  };
  const r = await request<Resp>("GET", "/api/v1/douyin/web/handler_user_profile", {
    query: { sec_user_id: secUid },
  });
  const u = r.data?.user;
  if (!u || Object.keys(u).length === 0) return null;
  return {
    sec_uid: u.sec_uid ?? secUid,
    uid: u.uid,
    short_id: u.short_id,
    unique_id: u.unique_id,
    nickname: u.nickname ?? "",
    signature: u.signature,
    follower_count: u.follower_count,
    aweme_count: u.aweme_count,
    total_favorited: u.total_favorited,
    custom_verify: u.custom_verify,
    enterprise_verify_reason: u.enterprise_verify_reason,
    avatar_thumb_url: u.avatar_thumb?.url_list?.[0] ?? null,
  };
}

// ---------------------------------------------------------------------------
// Account info / quota
// ---------------------------------------------------------------------------

export async function getAccountInfo(): Promise<{
  balance: number;
  free_credit: number;
  account_disabled: boolean;
}> {
  type Resp = {
    user_data?: {
      balance?: number;
      free_credit?: number;
      account_disabled?: boolean;
    };
  };
  const r = await request<Resp>("GET", "/api/v1/tikhub/user/get_user_info");
  const u = r.user_data ?? {};
  return {
    balance: Number(u.balance ?? 0),
    free_credit: Number(u.free_credit ?? 0),
    account_disabled: !!u.account_disabled,
  };
}
