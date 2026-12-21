// SPDX-License-Identifier: Apache-2.0
import { resolveRedisUrl } from "@aphrody/shenron-config/services";

type RateLimitOptions = {
  windowMs: number;
  limit: number;
  namespace?: string;
  backend?: () => Promise<RedisClient>;
};
export type RateLimitDecision = {
  limited: boolean;
  retryAfter: number;
  remaining: number;
  backend: "redis" | "memory" | "unavailable";
};
interface RedisClient {
  onclose: ((error: Error) => void) | null;
  send(command: string, args: string[]): Promise<unknown>;
}
interface ConnectingRedisClient extends RedisClient {
  connect(): Promise<void>;
}
let client: RedisClient | null = null;
let loading: Promise<RedisClient> | null = null;

/**
 * Bounded per-isolate fixed-window counter used on Cloudflare Workers, where TCP Redis/Valkey
 * is unavailable (`src/workers/bun.ts` throws `unavailable on Cloudflare Workers`).
 */
const MAX_MEMORY_BUCKETS = 8_192;
const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function consumeInMemory(
  bucketKey: string,
  windowMs: number,
  limit: number,
  cost: number,
  now = Date.now(),
): RateLimitDecision {
  const step = Math.max(1, Math.floor(cost));
  const existing = memoryBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
      for (const [k, entry] of memoryBuckets) {
        if (entry.resetAt <= now) memoryBuckets.delete(k);
        if (memoryBuckets.size < MAX_MEMORY_BUCKETS) break;
      }
      if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
        const oldest = memoryBuckets.keys().next().value;
        if (oldest) memoryBuckets.delete(oldest);
      }
    }
    const resetAt = now + windowMs;
    memoryBuckets.set(bucketKey, { count: step, resetAt });
    return {
      limited: step > limit,
      retryAfter: Math.max(1, Math.ceil(windowMs / 1000)),
      remaining: Math.max(0, limit - step),
      backend: "memory",
    };
  }
  existing.count += step;
  const remainingMs = Math.max(1, existing.resetAt - now);
  return {
    limited: existing.count > limit,
    retryAfter: Math.max(1, Math.ceil(remainingMs / 1000)),
    remaining: Math.max(0, limit - existing.count),
    backend: "memory",
  };
}

function isWorkersNoRedisError(error: unknown): boolean {
  return (
    error instanceof Error && /unavailable on Cloudflare Workers/i.test(error.message)
  );
}

async function redis(): Promise<RedisClient> {
  if (client) return client;
  if (loading) return loading;
  loading = (async () => {
    const { RedisClient } = (await import("bun")) as unknown as {
      RedisClient: new (url: string, options: Record<string, unknown>) => ConnectingRedisClient;
    };
    const value = new RedisClient(resolveRedisUrl(process.env), {
      autoReconnect: true,
      maxRetries: 2,
      enableOfflineQueue: false,
    });
    // oxlint-disable-next-line unicorn/prefer-add-event-listener -- single handler assignment is intended
    value.onclose = () => {
      if (client === value) client = null;
    };
    await value.connect();
    client = value;
    return value;
  })().finally(() => {
    loading = null;
  });
  return loading;
}

const ATOMIC_WINDOW = `local count = redis.call('INCRBY', KEYS[1], ARGV[1])
if count == tonumber(ARGV[1]) then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
local ttl = redis.call('PTTL', KEYS[1])
return { count, ttl }`;

/**
 * Atomic Redis rate limiter on Bun hosts, with automatic bounded per-isolate memory fallback
 * when running on Cloudflare Workers (where TCP Redis is unavailable).
 */
export function createMemoryRateLimiter({
  windowMs,
  limit,
  namespace = "write",
  backend = redis,
}: RateLimitOptions) {
  if (windowMs <= 0 || limit <= 0) throw new RangeError("Configuration de rate-limit invalide");
  const isDefaultBackend = backend === redis;
  return {
    async consume(key: string, cost = 1): Promise<RateLimitDecision> {
      const bucketKey = `shenron:rate-limit:${namespace}:${key}`;
      try {
        const result = (await (
          await backend()
        ).send("EVAL", [
          ATOMIC_WINDOW,
          "1",
          bucketKey,
          String(Math.max(1, Math.floor(cost))),
          String(windowMs),
        ])) as [number | string, number | string];
        const count = Number(result[0]);
        return {
          limited: count > limit,
          retryAfter: Math.max(1, Math.ceil(Math.max(1, Number(result[1])) / 1000)),
          remaining: Math.max(0, limit - count),
          backend: "redis",
        };
      } catch (error) {
        client = null;
        // On Cloudflare Workers (no TCP Redis), enforce a real bounded per-isolate window
        // instead of failing closed with 429 on every public write/telemetry/search request.
        if (isWorkersNoRedisError(error) && (isDefaultBackend || error instanceof Error)) {
          return consumeInMemory(bucketKey, windowMs, limit, cost);
        }
        console.error("[rate-limit] Redis indisponible, écriture refusée", error);
        return {
          limited: true,
          retryAfter: Math.ceil(windowMs / 1000),
          remaining: 0,
          backend: "unavailable",
        };
      }
    },
  };
}
