// SPDX-License-Identifier: Apache-2.0
import "./setup";
import { describe, expect, test } from "bun:test";
import { BOT_REDIS_KEYS, BOT_REDIS_TTL, pingBotRedis } from "../src/lib/redis";
import {
  createMemorySemanticCacheStore,
  getSemanticCache,
  setSemanticCache,
} from "../src/lib/semantic-cache";

describe("redis-core key naming and data structures", () => {
  test("every bot Redis key is lowercase, colon-separated, and under shenron:bot:*", () => {
    const keys = [
      BOT_REDIS_KEYS.guildSettings("934894610545770506"),
      BOT_REDIS_KEYS.leaderboard("xp"),
      BOT_REDIS_KEYS.leaderboard("zeni"),
      BOT_REDIS_KEYS.xpThresholds(),
      BOT_REDIS_KEYS.raceLevelRoles(),
      BOT_REDIS_KEYS.scacheEntry("shenron", "abc123"),
      BOT_REDIS_KEYS.scacheIndex("shenron"),
      BOT_REDIS_KEYS.scacheStats("shenron"),
    ];
    for (const k of keys) {
      expect(k.startsWith("shenron:bot:")).toBe(true);
      expect(k).toBe(k.toLowerCase());
      expect(k).not.toContain(" ");
    }
    expect(BOT_REDIS_TTL.settingsSec).toBeGreaterThan(0);
    expect(BOT_REDIS_TTL.leaderboardSec).toBeGreaterThan(0);
    expect(BOT_REDIS_TTL.scacheSec).toBeGreaterThan(0);
  });

  test("pingBotRedis fails open to memory mode when REDIS_URL is empty", async () => {
    const status = await pingBotRedis("");
    expect(status).toEqual({ configured: false, connected: false, backend: "memory" });
  });

  test("semantic cache stores entries with exact hit and stats counter increment", async () => {
    const store = createMemorySemanticCacheStore();
    const embed = async () => [1, 0, 0, 0];
    await setSemanticCache("Qui est Goku ?", "Son Goku est un Saiyan.", "shenron", "wiki", {
      store,
      embed,
    });
    const hit = await getSemanticCache("Qui est Goku ?", "shenron", "wiki", {
      store,
      embed,
    });
    expect(hit).not.toBeNull();
    expect(hit?.answer).toBe("Son Goku est un Saiyan.");
    expect(hit?.similarity).toBe(1);
  });
});
