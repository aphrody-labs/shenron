// SPDX-License-Identifier: Apache-2.0
/**
 * Native Bun.RedisClient facade for `apps/bot` following `redis-core` conventions:
 *
 * - Lowercase, colon-separated keys under `shenron:bot:*`
 * - Data structures matched to access patterns:
 *     - Hash       `shenron:bot:settings:{guildId}`        (per-field guild settings)
 *     - Sorted Set `shenron:bot:leaderboard:{metric}`      (O(log N) XP/Zeni rankings)
 *     - Sorted Set `shenron:bot:scache:{persona}:v4:index` (bounded semantic cache index)
 *     - String     `shenron:bot:cache:{entity}:{id}`       (TTL-bounded read-through cache)
 * - Fail-open & lazy: opens zero sockets when `REDIS_URL` is unset (tests / cold boot)
 *   and degrades transparently on transient Redis disconnects.
 */

export const BOT_REDIS_KEYS = {
  guildSettings: (guildId: string) => `shenron:bot:settings:${guildId}`,
  leaderboard: (metric: "xp" | "zeni") => `shenron:bot:leaderboard:${metric}`,
  xpThresholds: () => "shenron:bot:cache:xp:thresholds",
  raceLevelRoles: () => "shenron:bot:cache:xp:race-roles",
  scacheEntry: (persona: string, digest: string) =>
    `shenron:bot:scache:${persona}:v4:entry:${digest}`,
  scacheIndex: (persona: string) => `shenron:bot:scache:${persona}:v4:index`,
  scacheStats: (persona: string) => `shenron:bot:scache:${persona}:v4:stats`,
} as const;

export const BOT_REDIS_TTL = {
  settingsSec: 300,
  cacheSec: 300,
  leaderboardSec: 600,
  scacheSec: 12 * 60 * 60,
} as const;

export interface BotRedisClient {
  connected: boolean;
  connect(): Promise<void>;
  close(): void;
  send(command: string, args: string[]): Promise<unknown>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  hgetall(key: string): Promise<Record<string, string>>;
  hset(key: string, ...args: string[]): Promise<number>;
  hdel(key: string, ...fields: string[]): Promise<number>;
  hincrby(key: string, field: string, increment: number): Promise<number>;
  zadd(key: string, score: number, member: string): Promise<number>;
  zrange(key: string, start: number, stop: number): Promise<string[]>;
  zcard(key: string): Promise<number>;
  zrem(key: string, ...members: string[]): Promise<number>;
  onclose: ((err: Error) => void) | null;
}

let sharedClient: BotRedisClient | null = null;
let connecting: Promise<BotRedisClient | null> | null = null;
let backoffUntil = 0;

function resolveRedisUrl(explicit?: string): string {
  return (explicit ?? process.env.REDIS_URL ?? process.env.VALKEY_URL ?? "").trim();
}

export async function getBotRedis(explicitUrl?: string): Promise<BotRedisClient | null> {
  const url = resolveRedisUrl(explicitUrl);
  if (!url) return null;
  if (sharedClient?.connected) return sharedClient;
  if (Date.now() < backoffUntil) return null;
  if (connecting) return connecting;

  connecting = (async () => {
    try {
      const { RedisClient } = (await import("bun")) as unknown as {
        RedisClient: new (url: string, options?: Record<string, unknown>) => BotRedisClient;
      };
      const client = new RedisClient(url, {
        autoReconnect: true,
        maxRetries: 5,
        enableOfflineQueue: false,
        connectionTimeout: 1_500,
      });
      // oxlint-disable-next-line unicorn/prefer-add-event-listener -- Bun.RedisClient exposes onclose
      client.onclose = () => {
        if (sharedClient === client) sharedClient = null;
        backoffUntil = Date.now() + 5_000;
      };
      await client.connect();
      sharedClient = client;
      backoffUntil = 0;
      return client;
    } catch {
      backoffUntil = Date.now() + 5_000;
      return null;
    } finally {
      connecting = null;
    }
  })();

  return connecting;
}

export function closeBotRedis(): void {
  if (sharedClient) {
    try {
      sharedClient.close();
    } catch {
      // ignore close errors during shutdown
    }
    sharedClient = null;
  }
  connecting = null;
  backoffUntil = 0;
}

export async function pingBotRedis(
  explicitUrl?: string,
): Promise<{ configured: boolean; connected: boolean; backend: "redis-8" | "memory" }> {
  const url = resolveRedisUrl(explicitUrl);
  if (!url) return { configured: false, connected: false, backend: "memory" };
  const client = await getBotRedis(url);
  if (!client) return { configured: true, connected: false, backend: "memory" };
  try {
    const pong = await client.send("PING", []);
    const ok = String(pong).toUpperCase() === "PONG";
    return { configured: true, connected: ok, backend: ok ? "redis-8" : "memory" };
  } catch {
    return { configured: true, connected: false, backend: "memory" };
  }
}

/** Fail-open helper: updates a Hash field and refreshes its TTL. */
export async function redisHashSet(
  key: string,
  entries: Record<string, string>,
  ttlSeconds = BOT_REDIS_TTL.settingsSec,
): Promise<void> {
  const pairs = Object.entries(entries);
  if (pairs.length === 0) return;
  const client = await getBotRedis();
  if (!client) return;
  try {
    const flat: string[] = [];
    for (const [k, v] of pairs) flat.push(k, v);
    await client.send("HSET", [key, ...flat]);
    await client.expire(key, ttlSeconds);
  } catch {
    // fail-open
  }
}

/** Fail-open helper: reads an entire Hash (returns null on miss or Redis outage). */
export async function redisHashGetAll(key: string): Promise<Record<string, string> | null> {
  const client = await getBotRedis();
  if (!client) return null;
  try {
    const raw = (await client.send("HGETALL", [key])) as unknown;
    if (!raw) return null;
    if (Array.isArray(raw)) {
      if (raw.length === 0) return null;
      const out: Record<string, string> = {};
      for (let i = 0; i + 1 < raw.length; i += 2) {
        out[String(raw[i])] = String(raw[i + 1]);
      }
      return out;
    }
    if (typeof raw === "object") {
      const entries = Object.entries(raw as Record<string, unknown>);
      if (entries.length === 0) return null;
      const out: Record<string, string> = {};
      for (const [k, v] of entries) out[k] = String(v);
      return out;
    }
    return null;
  } catch {
    return null;
  }
}

/** Fail-open helper: updates a leaderboard Sorted Set score with TTL. */
export async function redisLeaderboardSet(
  metric: "xp" | "zeni",
  userId: string,
  score: number,
): Promise<void> {
  if (!userId || !Number.isFinite(score)) return;
  const client = await getBotRedis();
  if (!client) return;
  try {
    const key = BOT_REDIS_KEYS.leaderboard(metric);
    await client.send("ZADD", [key, String(Math.max(0, Math.floor(score))), userId]);
    await client.expire(key, BOT_REDIS_TTL.leaderboardSec);
  } catch {
    // fail-open
  }
}

/** Fail-open helper: deletes one or more cache keys. */
export async function redisDel(...keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const client = await getBotRedis();
  if (!client) return;
  try {
    await client.send("DEL", keys);
  } catch {
    // fail-open
  }
}
