/**
 * Douyin public-data fetcher.
 *
 * Backed by the Evil0ctal/Douyin_TikTok_Download_API hosted demo
 * (https://api.douyin.wtf) by default. This is the "channel C" path
 * from PROJECT_BRIEF.md §4: 灰色但符合公开数据.
 *
 * Override the base URL via DOUYIN_API_BASE if you self-host the same
 * project (recommended for stability — the public demo is rate-limited
 * and frequently anti-bot-blocked).
 *
 * Two-step contract:
 *   1) URL → sec_user_id   (GET /api/douyin/web/get_sec_user_id)
 *   2) sec_user_id → profile (GET /api/douyin/web/handler_user_profile)
 */

const BASE = process.env.DOUYIN_API_BASE ?? "https://api.douyin.wtf";

export type DouyinProfile = {
  sec_user_id: string;
  nickname: string;
  short_id: string | null;
  unique_id: string | null;
  signature: string | null;
  follower_count: number;
  following_count: number;
  aweme_count: number;
  total_favorited: number;
  enterprise_verify_reason: string | null;
  avatar_thumb_url: string | null;
};

export class DouyinFetchError extends Error {
  constructor(public stage: string, public detail: string) {
    super(`[douyin:${stage}] ${detail}`);
  }
}

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new DouyinFetchError("http", `${res.status} ${res.statusText} for ${url}`);
  }
  return (await res.json()) as T;
}

export async function urlToSecUserId(profileUrl: string): Promise<string> {
  type R = { code: number; data: string };
  const url = `${BASE}/api/douyin/web/get_sec_user_id?url=${encodeURIComponent(profileUrl)}`;
  const r = await getJSON<R>(url);
  if (r.code !== 200 || !r.data) {
    throw new DouyinFetchError("url-to-sec_uid", JSON.stringify(r).slice(0, 200));
  }
  return r.data;
}

export async function fetchProfile(sec_user_id: string): Promise<DouyinProfile> {
  type R = {
    code: number;
    data: {
      status_msg?: string;
      user?: Record<string, unknown>;
    };
  };
  const url = `${BASE}/api/douyin/web/handler_user_profile?sec_user_id=${encodeURIComponent(sec_user_id)}`;
  const r = await getJSON<R>(url);
  const u = r.data?.user;
  if (!u || Object.keys(u).length === 0) {
    throw new DouyinFetchError(
      "profile",
      r.data?.status_msg ?? "empty user object",
    );
  }
  const avatar = u.avatar_thumb as { url_list?: string[] } | undefined;
  return {
    sec_user_id,
    nickname: String(u.nickname ?? ""),
    short_id: (u.short_id as string | null) ?? null,
    unique_id: (u.unique_id as string | null) ?? null,
    signature: (u.signature as string | null) ?? null,
    follower_count: Number(u.follower_count ?? 0),
    following_count: Number(u.following_count ?? 0),
    aweme_count: Number(u.aweme_count ?? 0),
    total_favorited: Number(u.total_favorited ?? 0),
    enterprise_verify_reason:
      (u.enterprise_verify_reason as string | null) || null,
    avatar_thumb_url: avatar?.url_list?.[0] ?? null,
  };
}

/**
 * Convenience: accept either a full Douyin profile URL or a raw sec_user_id.
 */
export async function fetchByUrlOrSecUid(
  input: string,
): Promise<DouyinProfile> {
  const isUrl = /^https?:\/\//.test(input);
  const secUid = isUrl ? await urlToSecUserId(input) : input;
  return fetchProfile(secUid);
}
