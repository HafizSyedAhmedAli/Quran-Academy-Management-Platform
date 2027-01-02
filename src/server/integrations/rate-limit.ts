import { createHash } from 'node:crypto';
import { createRateLimiter } from '@/server/domain/rate-limit';

/**
 * Failed-attempt limiter. Counts are shared through Upstash Redis when it is configured, which
 * serverless hosting needs. Otherwise, or if Upstash cannot be reached, they are kept in memory.
 */
export function createSharedRateLimiter(opts: { max: number; windowMs: number }) {
  const memory = createRateLimiter(opts);
  const redisKey = (key: string) => `ratelimit:${createHash('sha256').update(key).digest('hex')}`;

  async function redis(commands: string[][]): Promise<{ result: unknown }[] | null> {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    try {
      const res = await fetch(`${url}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) throw new Error(`Upstash answered ${res.status}`);
      return (await res.json()) as { result: unknown }[];
    } catch (e) {
      console.error('[rate-limit] Upstash unavailable', e);
      return null;
    }
  }

  return {
    async isBlocked(key: string) {
      const reply = await redis([['GET', redisKey(key)]]);
      return reply ? Number(reply[0].result ?? 0) >= opts.max : memory.isBlocked(key);
    },
    async recordFailure(key: string) {
      memory.recordFailure(key);
      const ttl = String(Math.ceil(opts.windowMs / 1000));
      // SET NX starts the window once; INCR keeps the expiry that is already there.
      await redis([
        ['SET', redisKey(key), '0', 'EX', ttl, 'NX'],
        ['INCR', redisKey(key)],
      ]);
    },
    async reset(key: string) {
      memory.reset(key);
      await redis([['DEL', redisKey(key)]]);
    },
  };
}
