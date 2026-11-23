// SPDX-License-Identifier: Apache-2.0
/**
 * Resilient Redis 8 client (`Bun.RedisClient` when `REDIS_URL` is configured) with
 * exponential backoff reconnection and transparent fallback to an in-process bounded
 * LRU/TTL {@link MemoryCache} (10 000 entries) when `REDIS_URL` is absent or unreachable.
 * Runtime class: `pure` (uses `globalThis.Bun.RedisClient` lazily when running under Bun).
 */

interface BunRedisClientInstance {
  readonly connected: boolean;
  send(command: string, args: string[]): Promise<unknown>;
  close(): void;
}

type BunRedisClientCtor = new (
  url?: string,
  options?: { autoReconnect?: boolean; connectionTimeout?: number; idleTimeout?: number },
) => BunRedisClientInstance;

export interface RedisLike {
  send(command: string, args: string[]): Promise<unknown>;
  close(): void;
  readonly connected: boolean;
}

export interface ResilientRedis extends RedisLike {
  readonly name: string;
  readonly mode: "redis" | "memory";
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<"OK">;
  del(...keys: string[]): Promise<number>;
  keys(pattern?: string): Promise<string[]>;
  ping(): Promise<string>;
  quit(): Promise<string>;
}

export type ResilientRedisEvent = {
  kind: "connect" | "error" | "recreate" | "fallback";
  attempt: number;
};

export interface MemoryCacheOptions {
  /** Maximum distinct keys kept in memory before LRU eviction (default: 10 000). */
  maxEntries?: number;
  /** Optional default TTL applied to writes without an explicit expiry, in ms. */
  defaultTtlMs?: number;
  /** Clock function (injectable for tests). */
  now?: () => number;
}

export interface ResilientRedisOptions {
  /** Redis connection URL (e.g. `redis://127.0.0.1:6379`). Uses `Bun.RedisClient` when set. */
  url?: string;
  name: string;
  /** Optional custom client factory (tests or explicit adapters). */
  createClient?: (url: string) => RedisLike;
  /**
   * Transparently fall back to the bounded in-process {@link MemoryCache} when a
   * URL-backed `Bun.RedisClient` is unavailable or in its reconnect backoff window.
   * Defaults to `true` when using `url` without a custom `createClient`, and `false`
   * when a custom `createClient` is supplied.
   */
  fallbackToMemory?: boolean;
  /** Maximum entries when using {@link MemoryCache}. */
  maxEntries?: number;
  /** Optional default TTL (ms) when using {@link MemoryCache}. */
  defaultTtlMs?: number;
  /** Delay before each successive recreation; the last value repeats. */
  backoffMs?: readonly number[];
  onEvent?: (event: ResilientRedisEvent) => void;
  /** Clock (tests). */
  now?: () => number;
}

export const DEFAULT_REDIS_BACKOFF_MS: readonly number[] = [250, 1000, 5000, 15000];
export const DEFAULT_MEMORY_CACHE_MAX_ENTRIES = 10_000;

export class RedisUnavailableError extends Error {
  readonly code = "REDIS_UNAVAILABLE" as const;
  constructor(
    readonly redisName: string,
    readonly retryInMs: number,
    cause?: unknown,
  ) {
    super(
      `Redis "${redisName}" indisponible : client mort, nouvelle tentative dans ${retryInMs} ms.`,
      cause === undefined ? undefined : { cause },
    );
    this.name = "RedisUnavailableError";
  }
}

type CacheValue =
  | { kind: "string"; value: string }
  | { kind: "hash"; value: Map<string, string> }
  | { kind: "set"; value: Set<string> }
  | { kind: "list"; value: string[] }
  | { kind: "zset"; value: Map<string, number> };

interface CacheEntry {
  data: CacheValue;
  expiresAt: number | null;
}

function globToRegExp(pattern: string): RegExp {
  let out = "^";
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i]!;
    if (c === "\\") {
      const next = pattern[i + 1];
      if (next !== undefined) {
        out += next.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        i++;
      }
    } else if (c === "*") {
      out += ".*";
    } else if (c === "?") {
      out += ".";
    } else if (c === "[") {
      const end = pattern.indexOf("]", i + 1);
      if (end === -1) {
        out += "\\[";
      } else {
        out += pattern.slice(i, end + 1);
        i = end;
      }
    } else {
      out += c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  }
  out += "$";
  return new RegExp(out);
}

function normalizeSliceBounds(
  length: number,
  rawStart: number,
  rawStop: number,
): [number, number] | null {
  if (length === 0) return null;
  let start = rawStart < 0 ? length + rawStart : rawStart;
  let stop = rawStop < 0 ? length + rawStop : rawStop;
  if (start < 0) start = 0;
  if (stop >= length) stop = length - 1;
  if (start > stop || start >= length || stop < 0) return null;
  return [start, stop];
}

/**
 * Bounded in-process LRU/TTL cache supporting string, hash, set, list and sorted-set
 * commands via `send()` plus typed helper methods (`get`, `set`, `del`, `keys`, `ping`, `quit`).
 */
export class MemoryCache implements RedisLike {
  readonly #entries = new Map<string, CacheEntry>();
  readonly #maxEntries: number;
  readonly #defaultTtlMs: number | null;
  readonly #now: () => number;
  #closed = false;

  constructor(options: MemoryCacheOptions = {}) {
    this.#maxEntries = Math.max(
      1,
      Math.trunc(options.maxEntries ?? DEFAULT_MEMORY_CACHE_MAX_ENTRIES),
    );
    this.#defaultTtlMs =
      options.defaultTtlMs !== undefined && options.defaultTtlMs > 0 ? options.defaultTtlMs : null;
    this.#now = options.now ?? Date.now;
  }

  get connected(): boolean {
    return !this.#closed;
  }

  get size(): number {
    this.#purgeExpired();
    return this.#entries.size;
  }

  #assertOpen(): void {
    if (this.#closed) throw new Error("MemoryCache fermé.");
  }

  #isExpired(entry: CacheEntry, now: number): boolean {
    return entry.expiresAt !== null && entry.expiresAt <= now;
  }

  #purgeExpired(): void {
    const now = this.#now();
    for (const [key, entry] of this.#entries) {
      if (this.#isExpired(entry, now)) this.#entries.delete(key);
    }
  }

  #getEntry(key: string): CacheEntry | null {
    const entry = this.#entries.get(key);
    if (!entry) return null;
    if (this.#isExpired(entry, this.#now())) {
      this.#entries.delete(key);
      return null;
    }
    // Refresh LRU recency.
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    return entry;
  }

  #setEntry(key: string, data: CacheValue, expiresAt: number | null): void {
    if (this.#entries.has(key)) {
      this.#entries.delete(key);
    } else if (this.#entries.size >= this.#maxEntries) {
      this.#purgeExpired();
      while (this.#entries.size >= this.#maxEntries) {
        const oldest = this.#entries.keys().next().value;
        if (oldest === undefined) break;
        this.#entries.delete(oldest);
      }
    }
    this.#entries.set(key, { data, expiresAt });
  }

  #defaultExpiry(): number | null {
    return this.#defaultTtlMs === null ? null : this.#now() + this.#defaultTtlMs;
  }

  async get(key: string): Promise<string | null> {
    this.#assertOpen();
    const entry = this.#getEntry(key);
    if (!entry) return null;
    if (entry.data.kind !== "string") {
      throw new Error(`WRONGTYPE Operation against a key holding ${entry.data.kind}`);
    }
    return entry.data.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<"OK"> {
    this.#assertOpen();
    if (ttlSeconds !== undefined && ttlSeconds <= 0) {
      this.#entries.delete(key);
      return "OK";
    }
    const expiresAt =
      ttlSeconds !== undefined ? this.#now() + ttlSeconds * 1000 : this.#defaultExpiry();
    this.#setEntry(key, { kind: "string", value }, expiresAt);
    return "OK";
  }

  async del(...keys: string[]): Promise<number> {
    this.#assertOpen();
    let removed = 0;
    for (const key of keys) {
      if (this.#entries.delete(key)) removed++;
    }
    return removed;
  }

  async keys(pattern = "*"): Promise<string[]> {
    this.#assertOpen();
    this.#purgeExpired();
    if (pattern === "*") return [...this.#entries.keys()];
    const matcher = globToRegExp(pattern);
    const out: string[] = [];
    for (const key of this.#entries.keys()) {
      if (matcher.test(key)) out.push(key);
    }
    return out;
  }

  async expire(key: string, seconds: number): Promise<number> {
    this.#assertOpen();
    const entry = this.#getEntry(key);
    if (!entry) return 0;
    if (seconds <= 0) {
      this.#entries.delete(key);
      return 1;
    }
    entry.expiresAt = this.#now() + seconds * 1000;
    return 1;
  }

  async ttl(key: string): Promise<number> {
    this.#assertOpen();
    const entry = this.#getEntry(key);
    if (!entry) return -2;
    if (entry.expiresAt === null) return -1;
    return Math.max(0, Math.ceil((entry.expiresAt - this.#now()) / 1000));
  }

  async ping(): Promise<"PONG"> {
    this.#assertOpen();
    return "PONG";
  }

  async quit(): Promise<"OK"> {
    this.close();
    return "OK";
  }

  close(): void {
    this.#closed = true;
    this.#entries.clear();
  }

  async send(command: string, args: string[] = []): Promise<unknown> {
    this.#assertOpen();
    const cmd = command.toUpperCase();

    switch (cmd) {
      case "PING":
        return args[0] ?? "PONG";
      case "QUIT":
        return this.quit();
      case "FLUSHDB":
      case "FLUSHALL":
        this.#entries.clear();
        return "OK";
      case "GET":
        return this.get(args[0] ?? "");
      case "SET":
        return this.#cmdSet(args);
      case "DEL":
        return this.del(...args);
      case "EXISTS": {
        let count = 0;
        for (const key of args) if (this.#getEntry(key)) count++;
        return count;
      }
      case "EXPIRE":
        return this.expire(args[0] ?? "", Number(args[1] ?? 0));
      case "PEXPIRE": {
        const entry = this.#getEntry(args[0] ?? "");
        if (!entry) return 0;
        const ms = Number(args[1] ?? 0);
        if (ms <= 0) {
          this.#entries.delete(args[0] ?? "");
          return 1;
        }
        entry.expiresAt = this.#now() + ms;
        return 1;
      }
      case "TTL":
        return this.ttl(args[0] ?? "");
      case "PTTL": {
        const entry = this.#getEntry(args[0] ?? "");
        if (!entry) return -2;
        if (entry.expiresAt === null) return -1;
        return Math.max(0, entry.expiresAt - this.#now());
      }
      case "KEYS":
        return this.keys(args[0] ?? "*");
      case "INCR":
        return this.#cmdIncrBy(args[0] ?? "", 1);
      case "DECR":
        return this.#cmdIncrBy(args[0] ?? "", -1);
      case "INCRBY":
        return this.#cmdIncrBy(args[0] ?? "", Number(args[1] ?? 0));
      case "DECRBY":
        return this.#cmdIncrBy(args[0] ?? "", -Number(args[1] ?? 0));
      case "HSET":
        return this.#cmdHset(args);
      case "HGET":
        return this.#cmdHget(args[0] ?? "", args[1] ?? "");
      case "HGETALL":
        return this.#cmdHgetAll(args[0] ?? "");
      case "HINCRBY":
        return this.#cmdHincrBy(args[0] ?? "", args[1] ?? "", Number(args[2] ?? 0));
      case "HDEL":
        return this.#cmdHdel(args[0] ?? "", args.slice(1));
      case "HEXISTS": {
        const hash = this.#readHash(args[0] ?? "");
        return hash?.has(args[1] ?? "") ? 1 : 0;
      }
      case "HLEN":
        return this.#readHash(args[0] ?? "")?.size ?? 0;
      case "SADD":
        return this.#cmdSadd(args[0] ?? "", args.slice(1));
      case "SREM":
        return this.#cmdSrem(args[0] ?? "", args.slice(1));
      case "SMEMBERS": {
        const set = this.#readSet(args[0] ?? "");
        return set ? [...set] : [];
      }
      case "SISMEMBER":
        return this.#readSet(args[0] ?? "")?.has(args[1] ?? "") ? 1 : 0;
      case "SCARD":
        return this.#readSet(args[0] ?? "")?.size ?? 0;
      case "RPUSH":
        return this.#cmdPush(args[0] ?? "", args.slice(1), "right");
      case "LPUSH":
        return this.#cmdPush(args[0] ?? "", args.slice(1), "left");
      case "LRANGE":
        return this.#cmdLrange(args[0] ?? "", Number(args[1] ?? 0), Number(args[2] ?? -1));
      case "LTRIM":
        return this.#cmdLtrim(args[0] ?? "", Number(args[1] ?? 0), Number(args[2] ?? -1));
      case "LLEN":
        return this.#readList(args[0] ?? "")?.length ?? 0;
      case "ZADD":
        return this.#cmdZadd(args[0] ?? "", args.slice(1));
      case "ZRANGE":
        return this.#cmdZrange(args[0] ?? "", Number(args[1] ?? 0), Number(args[2] ?? -1));
      case "ZCARD":
        return this.#readZset(args[0] ?? "")?.size ?? 0;
      case "ZREM":
        return this.#cmdZrem(args[0] ?? "", args.slice(1));
      case "ZSCORE": {
        const score = this.#readZset(args[0] ?? "")?.get(args[1] ?? "");
        return score === undefined ? null : String(score);
      }
      case "PUBLISH":
        return 0;
      default:
        throw new Error(`Unsupported in-process cache command: ${cmd}`);
    }
  }

  #cmdSet(args: string[]): "OK" | null {
    const [key = "", value = "", ...rest] = args;
    let ttlMs: number | null = this.#defaultTtlMs;
    let onlyIfAbsent = false;
    let onlyIfPresent = false;
    for (let i = 0; i < rest.length; i++) {
      const flag = rest[i]?.toUpperCase();
      if (flag === "EX") {
        ttlMs = Number(rest[++i] ?? 0) * 1000;
      } else if (flag === "PX") {
        ttlMs = Number(rest[++i] ?? 0);
      } else if (flag === "NX") {
        onlyIfAbsent = true;
      } else if (flag === "XX") {
        onlyIfPresent = true;
      }
    }
    const existing = this.#getEntry(key);
    if (onlyIfAbsent && existing) return null;
    if (onlyIfPresent && !existing) return null;
    if (ttlMs !== null && ttlMs <= 0) {
      this.#entries.delete(key);
      return "OK";
    }
    this.#setEntry(key, { kind: "string", value }, ttlMs === null ? null : this.#now() + ttlMs);
    return "OK";
  }

  #cmdIncrBy(key: string, delta: number): number {
    const entry = this.#getEntry(key);
    let current = 0;
    let expiresAt = this.#defaultExpiry();
    if (entry) {
      if (entry.data.kind !== "string") {
        throw new Error(`WRONGTYPE Operation against a key holding ${entry.data.kind}`);
      }
      current = Number(entry.data.value);
      if (!Number.isFinite(current)) throw new Error("ERR value is not an integer");
      expiresAt = entry.expiresAt;
    }
    const next = current + delta;
    this.#setEntry(key, { kind: "string", value: String(next) }, expiresAt);
    return next;
  }

  #readHash(key: string): Map<string, string> | null {
    const entry = this.#getEntry(key);
    if (!entry) return null;
    if (entry.data.kind !== "hash") {
      throw new Error(`WRONGTYPE Operation against a key holding ${entry.data.kind}`);
    }
    return entry.data.value;
  }

  #ensureHash(key: string): Map<string, string> {
    const existing = this.#readHash(key);
    if (existing) return existing;
    const map = new Map<string, string>();
    this.#setEntry(key, { kind: "hash", value: map }, this.#defaultExpiry());
    return map;
  }

  #cmdHset(args: string[]): number {
    const [key = "", ...pairs] = args;
    const hash = this.#ensureHash(key);
    let added = 0;
    for (let i = 0; i + 1 < pairs.length; i += 2) {
      const field = pairs[i]!;
      const value = pairs[i + 1]!;
      if (!hash.has(field)) added++;
      hash.set(field, value);
    }
    return added;
  }

  #cmdHget(key: string, field: string): string | null {
    return this.#readHash(key)?.get(field) ?? null;
  }

  #cmdHgetAll(key: string): Record<string, string> {
    const hash = this.#readHash(key);
    return hash ? Object.fromEntries(hash) : {};
  }

  #cmdHincrBy(key: string, field: string, increment: number): number {
    const hash = this.#ensureHash(key);
    const current = Number(hash.get(field) ?? "0");
    const next = current + increment;
    hash.set(field, String(next));
    return next;
  }

  #cmdHdel(key: string, fields: string[]): number {
    const hash = this.#readHash(key);
    if (!hash) return 0;
    let removed = 0;
    for (const field of fields) if (hash.delete(field)) removed++;
    if (hash.size === 0) this.#entries.delete(key);
    return removed;
  }

  #readSet(key: string): Set<string> | null {
    const entry = this.#getEntry(key);
    if (!entry) return null;
    if (entry.data.kind !== "set") {
      throw new Error(`WRONGTYPE Operation against a key holding ${entry.data.kind}`);
    }
    return entry.data.value;
  }

  #cmdSadd(key: string, members: string[]): number {
    let set = this.#readSet(key);
    if (!set) {
      set = new Set<string>();
      this.#setEntry(key, { kind: "set", value: set }, this.#defaultExpiry());
    }
    let added = 0;
    for (const m of members) {
      if (!set.has(m)) {
        set.add(m);
        added++;
      }
    }
    return added;
  }

  #cmdSrem(key: string, members: string[]): number {
    const set = this.#readSet(key);
    if (!set) return 0;
    let removed = 0;
    for (const m of members) if (set.delete(m)) removed++;
    if (set.size === 0) this.#entries.delete(key);
    return removed;
  }

  #readList(key: string): string[] | null {
    const entry = this.#getEntry(key);
    if (!entry) return null;
    if (entry.data.kind !== "list") {
      throw new Error(`WRONGTYPE Operation against a key holding ${entry.data.kind}`);
    }
    return entry.data.value;
  }

  #cmdPush(key: string, values: string[], side: "left" | "right"): number {
    let list = this.#readList(key);
    if (!list) {
      list = [];
      this.#setEntry(key, { kind: "list", value: list }, this.#defaultExpiry());
    }
    if (side === "right") list.push(...values);
    else for (const v of values) list.unshift(v);
    return list.length;
  }

  #cmdLrange(key: string, start: number, stop: number): string[] {
    const list = this.#readList(key);
    if (!list) return [];
    const bounds = normalizeSliceBounds(list.length, start, stop);
    if (!bounds) return [];
    return list.slice(bounds[0], bounds[1] + 1);
  }

  #cmdLtrim(key: string, start: number, stop: number): "OK" {
    const entry = this.#getEntry(key);
    if (!entry) return "OK";
    if (entry.data.kind !== "list") {
      throw new Error(`WRONGTYPE Operation against a key holding ${entry.data.kind}`);
    }
    const bounds = normalizeSliceBounds(entry.data.value.length, start, stop);
    if (!bounds) {
      this.#entries.delete(key);
      return "OK";
    }
    entry.data.value = entry.data.value.slice(bounds[0], bounds[1] + 1);
    return "OK";
  }

  #readZset(key: string): Map<string, number> | null {
    const entry = this.#getEntry(key);
    if (!entry) return null;
    if (entry.data.kind !== "zset") {
      throw new Error(`WRONGTYPE Operation against a key holding ${entry.data.kind}`);
    }
    return entry.data.value;
  }

  #cmdZadd(key: string, args: string[]): number {
    let zset = this.#readZset(key);
    if (!zset) {
      zset = new Map<string, number>();
      this.#setEntry(key, { kind: "zset", value: zset }, this.#defaultExpiry());
    }
    let added = 0;
    for (let i = 0; i + 1 < args.length; i += 2) {
      const score = Number(args[i]);
      const member = args[i + 1]!;
      if (!zset.has(member)) added++;
      zset.set(member, score);
    }
    return added;
  }

  #cmdZrange(key: string, start: number, stop: number): string[] {
    const zset = this.#readZset(key);
    if (!zset || zset.size === 0) return [];
    const ordered = [...zset.entries()]
      .toSorted((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      .map(([member]) => member);
    const bounds = normalizeSliceBounds(ordered.length, start, stop);
    if (!bounds) return [];
    return ordered.slice(bounds[0], bounds[1] + 1);
  }

  #cmdZrem(key: string, members: string[]): number {
    const zset = this.#readZset(key);
    if (!zset) return 0;
    let removed = 0;
    for (const member of members) if (zset.delete(member)) removed++;
    if (zset.size === 0) this.#entries.delete(key);
    return removed;
  }
}

export function createMemoryCache(options?: MemoryCacheOptions): MemoryCache {
  return new MemoryCache(options);
}

/**
 * Create a native `Bun.RedisClient` adapter conforming to {@link RedisLike}.
 * Connects lazily on first command and disables Bun's internal infinite retry loop
 * so {@link createResilientRedis} controls exponential backoff and MemoryCache fallback.
 */
export function createBunRedisClient(url: string): RedisLike {
  const Ctor = (globalThis as { Bun?: { RedisClient?: BunRedisClientCtor } }).Bun?.RedisClient;
  if (!Ctor) {
    throw new Error("Bun.RedisClient est indisponible hors du runtime Bun.");
  }
  const raw = new Ctor(url, {
    autoReconnect: false,
    connectionTimeout: 3_000,
    idleTimeout: 30_000,
  });
  let closed = false;
  return {
    get connected(): boolean {
      return !closed && Boolean(raw.connected);
    },
    async send(command: string, args: string[] = []): Promise<unknown> {
      if (closed) throw new Error("Bun.RedisClient fermé.");
      return raw.send(command, args);
    },
    close(): void {
      if (closed) return;
      closed = true;
      try {
        raw.close();
      } catch {
        // already closed
      }
    },
  };
}

/**
 * Creates a resilient cache handle.
 * - With `createClient`: uses the provided factory with exponential backoff.
 * - With `url` (e.g. `REDIS_URL`): connects via native {@link createBunRedisClient}
 *   (`Bun.RedisClient`) and falls back transparently to a bounded LRU/TTL
 *   {@link MemoryCache} whenever Redis is unreachable (unless `fallbackToMemory: false`).
 * - Without `url`: uses an in-process bounded LRU/TTL {@link MemoryCache} (zero network).
 */
export function createResilientRedis(options: ResilientRedisOptions): ResilientRedis {
  const backoff = options.backoffMs?.length ? options.backoffMs : DEFAULT_REDIS_BACKOFF_MS;
  const now = options.now ?? Date.now;
  const trimmedUrl = options.url?.trim() || "";
  const useNetworkRedis = Boolean(options.createClient || trimmedUrl);
  const fallbackToMemory =
    options.fallbackToMemory ?? (!options.createClient && Boolean(trimmedUrl));
  const fallbackCache = fallbackToMemory
    ? new MemoryCache({
        maxEntries: options.maxEntries,
        defaultTtlMs: options.defaultTtlMs,
        now,
      })
    : null;

  const emit = (event: ResilientRedisEvent) => {
    try {
      options.onEvent?.(event);
    } catch {
      // observers never break the data path
    }
  };

  let client: RedisLike | null = null;
  let pending: Promise<RedisLike> | null = null;
  let created = 0;
  let deaths = 0;
  let deadUntil = 0;
  let lastCause: unknown;
  let closed = false;
  let activeMode: "redis" | "memory" = useNetworkRedis ? "redis" : "memory";

  const build = (): Promise<RedisLike> => {
    if (client) return Promise.resolve(client);
    if (pending) return pending;
    const attempt = created;
    pending = (async () => {
      const c = options.createClient
        ? options.createClient(trimmedUrl)
        : trimmedUrl
          ? createBunRedisClient(trimmedUrl)
          : new MemoryCache({
              maxEntries: options.maxEntries,
              defaultTtlMs: options.defaultTtlMs,
              now,
            });
      created++;
      client = c;
      activeMode = useNetworkRedis ? "redis" : "memory";
      emit({ kind: attempt === 0 ? "connect" : "recreate", attempt });
      return c;
    })().finally(() => {
      pending = null;
    });
    return pending;
  };

  const markDead = (c: RedisLike, cause: unknown) => {
    if (client !== c) return;
    client = null;
    lastCause = cause;
    const delay = backoff[Math.min(deaths, backoff.length - 1)] ?? 0;
    deaths++;
    deadUntil = now() + delay;
    try {
      c.close();
    } catch {
      // already closed
    }
  };

  const send = async (command: string, args: string[] = []): Promise<unknown> => {
    if (closed) throw new Error(`Redis "${options.name}" fermé.`);
    if (!client && now() < deadUntil) {
      if (fallbackCache) {
        activeMode = "memory";
        emit({ kind: "fallback", attempt: created });
        return fallbackCache.send(command, args);
      }
      throw new RedisUnavailableError(options.name, deadUntil - now(), lastCause);
    }
    const c = await build();
    try {
      const result = await c.send(command, args);
      deaths = 0;
      activeMode = useNetworkRedis ? "redis" : "memory";
      return result;
    } catch (error) {
      emit({ kind: "error", attempt: created - 1 });
      if (!c.connected) markDead(c, error);
      if (fallbackCache) {
        markDead(c, error);
        activeMode = "memory";
        emit({ kind: "fallback", attempt: created - 1 });
        return fallbackCache.send(command, args);
      }
      throw error;
    }
  };

  const close = () => {
    closed = true;
    const c = client;
    client = null;
    c?.close();
    fallbackCache?.close();
  };

  return {
    name: options.name,
    get mode(): "redis" | "memory" {
      return activeMode;
    },
    get connected() {
      if (closed) return false;
      if (client?.connected) return true;
      return Boolean(fallbackCache?.connected && activeMode === "memory");
    },
    send,
    close,
    async get(key) {
      const result = await send("GET", [key]);
      return result === null || result === undefined ? null : String(result);
    },
    async set(key, value, ttlSeconds) {
      const args = ttlSeconds !== undefined ? [key, value, "EX", String(ttlSeconds)] : [key, value];
      await send("SET", args);
      return "OK";
    },
    async del(...keys) {
      if (keys.length === 0) return 0;
      return Number(await send("DEL", keys));
    },
    async keys(pattern = "*") {
      const result = await send("KEYS", [pattern]);
      return Array.isArray(result) ? result.map(String) : [];
    },
    async ping() {
      return String(await send("PING", []));
    },
    async quit() {
      if (closed) return "OK";
      try {
        const result = await send("QUIT", []);
        return String(result ?? "OK");
      } finally {
        close();
      }
    },
  };
}
