// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  MemoryCache,
  RedisUnavailableError,
  createMemoryCache,
  createResilientRedis,
  type RedisLike,
  type ResilientRedisEvent,
} from "../src/redis";

/** Fake client that dies (connected = false, closed for good) after `failAfter` errors. */
class FakeRedis implements RedisLike {
  connected = true;
  closed = false;
  errors = 0;
  sent: string[] = [];
  constructor(
    readonly id: number,
    private readonly failAfter: number,
    private readonly failing: () => boolean,
  ) {}
  async send(command: string, args: string[]): Promise<unknown> {
    if (this.closed || !this.connected) throw new Error("ERR_REDIS_CONNECTION_CLOSED");
    if (this.failing()) {
      this.errors++;
      if (this.errors >= this.failAfter) this.connected = false;
      throw new Error("ECONNRESET");
    }
    this.sent.push([command, ...args].join(" "));
    return `ok-${this.id}`;
  }
  close() {
    this.closed = true;
    this.connected = false;
  }
}

function setup(failAfter = 2) {
  let failing = false;
  let clock = 1_000;
  const clients: FakeRedis[] = [];
  const events: ResilientRedisEvent[] = [];
  const redis = createResilientRedis({
    url: "redis://127.0.0.1:6379",
    name: "test",
    backoffMs: [100, 500],
    now: () => clock,
    createClient: () => {
      const c = new FakeRedis(clients.length, failAfter, () => failing);
      clients.push(c);
      return c;
    },
    onEvent: (e) => events.push(e),
  });
  return {
    redis,
    clients,
    events,
    fail: (v: boolean) => {
      failing = v;
    },
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

describe("MemoryCache (in-process LRU/TTL)", () => {
  test("supports get/set/del/keys/ping/quit and TTL expiration", async () => {
    let clock = 10_000;
    const cache = createMemoryCache({ maxEntries: 10, now: () => clock });
    expect(cache.connected).toBe(true);
    expect(await cache.ping()).toBe("PONG");
    expect(await cache.get("missing")).toBeNull();

    expect(await cache.set("dbz:goku", "ssj", 5)).toBe("OK");
    expect(await cache.set("dbz:vegeta", "blue")).toBe("OK");
    expect(await cache.get("dbz:goku")).toBe("ssj");
    expect(await cache.ttl("dbz:goku")).toBe(5);
    expect(await cache.ttl("dbz:vegeta")).toBe(-1);
    expect((await cache.keys("dbz:*")).toSorted()).toEqual(["dbz:goku", "dbz:vegeta"]);

    clock += 5_000;
    expect(await cache.get("dbz:goku")).toBeNull();
    expect(await cache.ttl("dbz:goku")).toBe(-2);
    expect(await cache.keys("dbz:*")).toEqual(["dbz:vegeta"]);

    expect(await cache.del("dbz:vegeta", "dbz:missing")).toBe(1);
    expect(cache.size).toBe(0);

    expect(await cache.quit()).toBe("OK");
    expect(cache.connected).toBe(false);
    await expect(cache.ping()).rejects.toThrow(/fermé/);
  });

  test("evicts least recently used keys when maxEntries is exceeded", async () => {
    const cache = new MemoryCache({ maxEntries: 2 });
    await cache.set("a", "1");
    await cache.set("b", "2");
    // Touch "a" so "b" becomes least recently used.
    expect(await cache.get("a")).toBe("1");
    await cache.set("c", "3");
    expect(await cache.get("b")).toBeNull();
    expect(await cache.get("a")).toBe("1");
    expect(await cache.get("c")).toBe("3");
    expect(cache.size).toBe(2);
  });

  test("supports hash, set, list, zset, incr and publish commands via send()", async () => {
    let clock = 1_000;
    const cache = createMemoryCache({ now: () => clock });

    expect(await cache.send("SET", ["k", "v", "EX", "2"])).toBe("OK");
    expect(await cache.send("GET", ["k"])).toBe("v");
    clock += 2_000;
    expect(await cache.send("GET", ["k"])).toBeNull();

    expect(await cache.send("INCR", ["hits"])).toBe(1);
    expect(await cache.send("INCRBY", ["hits", "4"])).toBe(5);

    expect(await cache.send("HSET", ["h", "f1", "a", "f2", "b"])).toBe(2);
    expect(await cache.send("HGET", ["h", "f1"])).toBe("a");
    expect(await cache.send("HINCRBY", ["h", "count", "3"])).toBe(3);
    expect(await cache.send("HGETALL", ["h"])).toEqual({ f1: "a", f2: "b", count: "3" });

    expect(await cache.send("SADD", ["s", "m1", "m2", "m1"])).toBe(2);
    expect(await cache.send("SCARD", ["s"])).toBe(2);

    expect(await cache.send("RPUSH", ["l", "x", "y", "z"])).toBe(3);
    expect(await cache.send("LRANGE", ["l", "-2", "-1"])).toEqual(["y", "z"]);
    expect(await cache.send("LTRIM", ["l", "-2", "-1"])).toBe("OK");
    expect(await cache.send("LRANGE", ["l", "0", "-1"])).toEqual(["y", "z"]);

    expect(await cache.send("ZADD", ["z", "20", "b", "10", "a"])).toBe(2);
    expect(await cache.send("ZRANGE", ["z", "0", "-1"])).toEqual(["a", "b"]);
    expect(await cache.send("ZCARD", ["z"])).toBe(2);
    expect(await cache.send("ZREM", ["z", "a"])).toBe(1);
    expect(await cache.send("ZCARD", ["z"])).toBe(1);

    expect(await cache.send("PUBLISH", ["chan", "payload"])).toBe(0);
  });
});

describe("createResilientRedis", () => {
  test("defaults to in-process MemoryCache without REDIS_URL", async () => {
    const cache = createResilientRedis({ name: "in-proc", maxEntries: 50 });
    expect(await cache.ping()).toBe("PONG");
    expect(cache.connected).toBe(true);
    expect(await cache.set("hello", "world", 60)).toBe("OK");
    expect(await cache.get("hello")).toBe("world");
    expect(await cache.keys("hel*")).toEqual(["hello"]);
    expect(await cache.del("hello")).toBe(1);
    expect(await cache.get("hello")).toBeNull();
    expect(await cache.quit()).toBe("OK");
    expect(cache.connected).toBe(false);
  });

  test("creates the client lazily and forwards commands", async () => {
    const { redis, clients, events } = setup();
    expect(clients).toHaveLength(0);
    expect(await redis.send("SET", ["k", "v"])).toBe("ok-0");
    expect(clients[0]!.sent).toEqual(["SET k v"]);
    expect(events).toEqual([{ kind: "connect", attempt: 0 }]);
    expect(redis.name).toBe("test");
    expect(redis.connected).toBe(true);
  });

  test("recreates the client after it dies, with explicit failures in the dead window", async () => {
    const { redis, clients, events, fail, advance } = setup(2);
    await redis.send("PING", []);
    fail(true);
    await expect(redis.send("GET", ["a"])).rejects.toThrow("ECONNRESET");
    expect(clients[0]!.connected).toBe(true);
    await expect(redis.send("GET", ["a"])).rejects.toThrow("ECONNRESET");
    // Client 0 is now dead: dropped and closed.
    expect(clients[0]!.closed).toBe(true);
    expect(redis.connected).toBe(false);
    fail(false);

    // Dead window (backoff 100 ms): explicit rejection, no silent success.
    const queued = redis.send("GET", ["b"]);
    await expect(queued).rejects.toBeInstanceOf(RedisUnavailableError);
    await expect(redis.send("GET", ["b"])).rejects.toThrow(/indisponible/);
    expect(clients).toHaveLength(1);

    advance(100);
    expect(await redis.send("GET", ["b"])).toBe("ok-1");
    expect(clients).toHaveLength(2);
    expect(events.filter((e) => e.kind === "recreate")).toEqual([{ kind: "recreate", attempt: 1 }]);
    expect(events.filter((e) => e.kind === "error")).toHaveLength(2);
  });

  test("backoff grows then repeats its last value, and resets after a healthy command", async () => {
    const { redis, clients, fail, advance } = setup(1);
    await redis.send("PING", []);
    fail(true);
    await expect(redis.send("X", [])).rejects.toThrow("ECONNRESET"); // death 1 → 100 ms
    advance(100);
    await expect(redis.send("X", [])).rejects.toThrow("ECONNRESET"); // client 1 dies → 500 ms
    advance(100);
    await expect(redis.send("X", [])).rejects.toBeInstanceOf(RedisUnavailableError);
    advance(400);
    fail(false);
    expect(await redis.send("X", [])).toBe("ok-2");
    fail(true);
    await expect(redis.send("X", [])).rejects.toThrow("ECONNRESET"); // back to 100 ms
    advance(100);
    fail(false);
    expect(await redis.send("X", [])).toBe("ok-3");
    expect(clients).toHaveLength(4);
  });

  test("a transient error on a live client does not recreate it", async () => {
    const { redis, clients, fail } = setup(5);
    await redis.send("PING", []);
    fail(true);
    await expect(redis.send("X", [])).rejects.toThrow("ECONNRESET");
    fail(false);
    expect(await redis.send("X", [])).toBe("ok-0");
    expect(clients).toHaveLength(1);
  });

  test("close() is final and explicit", async () => {
    const { redis, clients } = setup();
    await redis.send("PING", []);
    redis.close();
    expect(clients[0]!.closed).toBe(true);
    await expect(redis.send("PING", [])).rejects.toThrow(/fermé/);
  });

  test("transparently falls back to MemoryCache when fallbackToMemory is enabled", async () => {
    let clock = 1_000;
    const events: ResilientRedisEvent[] = [];
    const redis = createResilientRedis({
      url: "redis://127.0.0.1:1",
      name: "fallback-test",
      fallbackToMemory: true,
      backoffMs: [500],
      now: () => clock,
      createClient: () => ({
        connected: false,
        async send() {
          throw new Error("ECONNREFUSED");
        },
        close() {},
      }),
      onEvent: (e) => events.push(e),
    });

    expect(await redis.set("episode:1", "beerus", 60)).toBe("OK");
    expect(redis.mode).toBe("memory");
    expect(await redis.get("episode:1")).toBe("beerus");
    expect(events.some((e) => e.kind === "fallback")).toBe(true);
    redis.close();
  });
});
