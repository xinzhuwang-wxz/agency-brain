// rate-limit-pack reference: Redis-backed bucket store.
// One Lua script keeps INCR + EXPIRE atomic so concurrent calls cannot race
// past the limit by setting expiry twice.

import { createClient, type RedisClientType } from 'redis';
import type { LimiterStore } from './limiter';

const INCR_LUA = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('TTL', KEYS[1])
return { count, ttl }
`;

export class RedisStore implements LimiterStore {
  private constructor(private readonly client: RedisClientType) {}

  static async connect(url: string): Promise<RedisStore> {
    const client: RedisClientType = createClient({ url });
    await client.connect();
    return new RedisStore(client);
  }

  async incr(key: string, windowSeconds: number) {
    const result = (await this.client.eval(INCR_LUA, {
      keys: [key],
      arguments: [String(windowSeconds)],
    })) as [number, number];
    return { count: result[0], ttl: result[1] };
  }

  async ping() {
    await this.client.ping();
  }
}
