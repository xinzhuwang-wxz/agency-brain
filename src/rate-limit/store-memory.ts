// rate-limit-pack reference: in-memory bucket store. Dev / test only.
// Process-local — multi-instance deployments would over-permit. The redis
// store is mandatory in production; falling back here at runtime when REDIS_URL
// is set but unreachable is a CONFIGURATION BUG, not a feature.

import type { LimiterStore } from './limiter';

interface Bucket {
  count: number;
  resetAt: number; // ms epoch
}

export class MemoryStore implements LimiterStore {
  private readonly buckets = new Map<string, Bucket>();

  async incr(key: string, windowSeconds: number) {
    const now = Date.now();
    const cur = this.buckets.get(key);
    if (!cur || cur.resetAt <= now) {
      const fresh = { count: 1, resetAt: now + windowSeconds * 1000 };
      this.buckets.set(key, fresh);
      return { count: 1, ttl: windowSeconds };
    }
    cur.count += 1;
    return {
      count: cur.count,
      ttl: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)),
    };
  }

  async ping() {
    /* always alive */
  }
}
