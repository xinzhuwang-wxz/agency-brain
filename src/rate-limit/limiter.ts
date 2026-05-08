// rate-limit-pack reference: token-bucket limiter with Redis + in-memory backends.
// The math is the same; the storage is pluggable.

export interface LimiterStore {
  /**
   * Increment the bucket for `key` by 1. Returns the current count and the
   * remaining TTL in seconds. Implementations must be atomic.
   */
  incr(key: string, windowSeconds: number): Promise<{ count: number; ttl: number }>;
  /** Health probe — used by /readyz from the observability pack. */
  ping(): Promise<void>;
}

export interface RateLimitPolicy {
  /** Window in seconds. */
  window: number;
  /** Max requests per window. */
  limit: number;
  /** How to derive the bucket key. */
  key: (input: { ip: string | null; userId: string | null; route: string }) => string;
}

export interface LimiterDecision {
  allowed: boolean;
  remaining: number;
  resetSeconds: number;
}

export class Limiter {
  constructor(private readonly store: LimiterStore) {}

  async check(policy: RateLimitPolicy, input: { ip: string | null; userId: string | null; route: string }): Promise<LimiterDecision> {
    const k = policy.key(input);
    const { count, ttl } = await this.store.incr(k, policy.window);
    const remaining = Math.max(0, policy.limit - count);
    const resetSeconds = ttl > 0 ? ttl : policy.window;
    return { allowed: count <= policy.limit, remaining, resetSeconds };
  }
}

// ---- Hono middleware --------------------------------------------------------

import type { MiddlewareHandler } from 'hono';

export function rateLimit(limiter: Limiter, policy: RateLimitPolicy): MiddlewareHandler<{
  Variables: { user?: { id: string } };
}> {
  return async (c, next) => {
    const ip = clientIp(c.req.raw);
    const userId = c.get('user')?.id ?? null;
    const route = c.req.routePath ?? c.req.path;
    const decision = await limiter.check(policy, { ip, userId, route });

    c.header('X-RateLimit-Limit', String(policy.limit));
    c.header('X-RateLimit-Remaining', String(decision.remaining));
    c.header('X-RateLimit-Reset', String(decision.resetSeconds));

    if (!decision.allowed) {
      c.header('Retry-After', String(decision.resetSeconds));
      return c.json({ error: 'rate_limited', retryAfterSeconds: decision.resetSeconds }, 429);
    }
    await next();
  };
}

function clientIp(req: Request): string | null {
  // Uses the LEFTMOST entry, which only makes sense if your load balancer
  // strips the incoming X-Forwarded-For. See CLAUDE.md.snippet.
  const xff = req.headers.get('x-forwarded-for');
  if (!xff) return null;
  return xff.split(',')[0].trim() || null;
}

// ---- Common policy builders -------------------------------------------------

export const perIpPerWindow = (limit: number, window: number): RateLimitPolicy => ({
  window,
  limit,
  key: ({ ip, route }) => `rl:ip:${ip ?? 'unknown'}:${route}`,
});

export const perUserPerWindow = (limit: number, window: number): RateLimitPolicy => ({
  window,
  limit,
  key: ({ userId, route }) => `rl:user:${userId ?? 'anon'}:${route}`,
});
