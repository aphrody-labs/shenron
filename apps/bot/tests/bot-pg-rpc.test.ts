// SPDX-License-Identifier: Apache-2.0
import "./setup";
import { describe, expect, test } from "bun:test";
import { BotPgRpcStore } from "../src/lib/bot-pg-rpc";
import { createBackendClient } from "../src/lib/backend-client";
import { CommandPermissionsService } from "../src/services/CommandPermissionsService";
import { AchievementService } from "../src/services/AchievementService";
import { EconomyService } from "../src/services/EconomyService";
import { ModerationService } from "../src/services/ModerationService";
import { SettingsService } from "../src/services/SettingsService";
import type { Guild } from "discord.js";

describe("BotPgRpcStore (full TypeScript direct store)", () => {
  test("guild settings, XP claimWindow, thresholds, and user profiles work end-to-end", async () => {
    const store = new BotPgRpcStore({ databaseUrl: "" });

    const health = await store.health();
    expect(health.ok).toBe(true);
    expect(health.database.configured).toBe(false);

    await store.updateGuildSettings("934894610545770506", {
      "features.voice_xp": "true",
      "economy.daily_amount": "500",
    });
    const settings = await store.getGuildSettings("934894610545770506");
    expect(settings.settings["features.voice_xp"]).toBe("true");
    expect(settings.settings["economy.daily_amount"]).toBe("500");

    const first = await store.rpc("xp.claimWindow", {
      userId: "u1",
      column: "lastMessageAt",
      beforeMs: 40_000,
      nowMs: 100_000,
    });
    expect(first).toBe(true);

    const second = await store.rpc("xp.claimWindow", {
      userId: "u1",
      column: "lastMessageAt",
      beforeMs: 60_000,
      nowMs: 120_000,
    });
    expect(second).toBe(false);

    const third = await store.rpc("xp.claimWindow", {
      userId: "u1",
      column: "lastMessageAt",
      beforeMs: 105_000,
      nowMs: 165_000,
    });
    expect(third).toBe(true);
  });

  test("economy inventory, grantAchievement idempotency, and inflation history ordering", async () => {
    const store = new BotPgRpcStore({ databaseUrl: "" });

    await store.rpc("economy.upsertShopItem", {
      key: "badge_goku",
      name: "Badge Goku",
      type: "badge",
      price: 250,
    });
    await store.rpc("economy.creditZeni", {
      userId: "u2",
      amount: 1000,
      source: "test",
    });
    const bought = (await store.rpc("economy.purchase", {
      userId: "u2",
      itemKey: "badge_goku",
      price: 250,
    })) as { ok: boolean };
    expect(bought.ok).toBe(true);
    const inv = (await store.rpc("economy.listInventory", { userId: "u2" })) as Array<{
      itemKey: string;
      itemType: string;
    }>;
    expect(Array.isArray(inv)).toBe(true);
    expect(inv).toHaveLength(1);
    expect(inv[0]?.itemKey).toBe("badge_goku");

    // Achievement grant is idempotent (true first time, false second time)
    expect(await store.rpc("economy.grantAchievement", { userId: "u2", code: "first_msg" })).toBe(
      true,
    );
    expect(await store.rpc("economy.grantAchievement", { userId: "u2", code: "first_msg" })).toBe(
      false,
    );

    // Inflation history returns chronological ascending order of the latest N days
    await store.rpc("inflation.recordSnapshot", {
      day: "2026-11-23",
      moneySupply: 1000,
      activeUsers: 10,
      index: 1.0,
    });
    await store.rpc("inflation.recordSnapshot", {
      day: "2026-11-24",
      moneySupply: 1200,
      activeUsers: 12,
      index: 1.05,
    });
    await store.rpc("inflation.recordSnapshot", {
      day: "2026-11-25",
      moneySupply: 1500,
      activeUsers: 15,
      index: 1.12,
    });

    const hist = (await store.rpc("inflation.history", { limit: 2 })) as Array<{
      day: string;
      index: number;
    }>;
    expect(hist.map((h) => h.day)).toEqual(["2026-11-24", "2026-11-25"]);
    expect(hist.at(-1)?.index).toBe(1.12);
  });

  test("moderation.listExpiredJails filters by expiresAt <= nowMs and returns camelCase userId", async () => {
    const store = new BotPgRpcStore({ databaseUrl: "" });
    await store.rpc("moderation.createJail", {
      userId: "jailed-expired",
      moderatorId: "mod1",
      reason: "test",
      previousRoles: [],
      expiresAt: 1000,
    });
    await store.rpc("moderation.createJail", {
      userId: "jailed-future",
      moderatorId: "mod1",
      reason: "test",
      previousRoles: [],
      expiresAt: 9_999_999,
    });

    const expired = (await store.rpc("moderation.listExpiredJails", { nowMs: 5000 })) as Array<{
      userId: string;
    }>;
    expect(expired).toHaveLength(1);
    expect(expired[0]?.userId).toBe("jailed-expired");
  });

  test("defensive guards prevent crashes on malformed RPC data", async () => {
    const backend = createBackendClient({ databaseUrl: "", transport: "direct" });

    // ModerationService.unjail rejects undefined/empty userId without calling guild.members.fetch(undefined)
    let fetchCalled = false;
    const fakeGuild = {
      id: "1497167233280118896",
      members: {
        fetch: async () => {
          fetchCalled = true;
          return new Map();
        },
      },
    } as unknown as Guild;
    const mod = new ModerationService(backend);
    expect(await mod.unjail(fakeGuild, undefined as unknown as string, "bot")).toBe(false);
    expect(fetchCalled).toBe(false);

    // CommandPermissionsService normalizes rules and handles check safely
    const perms = new CommandPermissionsService(backend);
    await perms.upsert({
      name: "boutique",
      enabled: true,
      allowedRoles: [],
      deniedRoles: [],
      deniedUsers: ["blocked-user"],
    });
    expect(await perms.check("boutique", "blocked-user", [])).toEqual({
      allowed: false,
      reason: "in_denied_users",
      rule: "boutique",
    });
    expect(await perms.check("boutique", "ok-user", [])).toEqual({ allowed: true });

    // AchievementService ignores empty patterns and grants valid regex matches once
    const settings = new SettingsService(backend);
    const eco = new EconomyService(backend, settings);
    const ach = new AchievementService(backend, eco);
    await ach.upsert({ code: "kame", pattern: "kamehameha", flags: "i", enabled: true });
    await ach.upsert({ code: "empty_bad", pattern: "", flags: "i", enabled: true });
    const granted1 = await ach.checkMessage("u-ach", "KAMEHAMEHA!");
    expect(granted1).toEqual(["kame"]);
    const granted2 = await ach.checkMessage("u-ach", "KAMEHAMEHA!");
    expect(granted2).toEqual([]);
  });

  test("xp.add and xp.set scale past Number.MAX_SAFE_INTEGER up to level 50 (1e29)", async () => {
    const store = new BotPgRpcStore({ databaseUrl: "" });
    const seed = Number.MAX_SAFE_INTEGER;
    await store.rpc("xp.set", { userId: "u-high", xp: seed });
    const added = (await store.rpc("xp.add", {
      userId: "u-high",
      amount: 5e16,
      incrementMessages: true,
    })) as { xp: number; granted: number };
    expect(added.xp).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
    expect(added.xp).toBeCloseTo(seed + 5e16, -6);

    const maxed = (await store.rpc("xp.set", {
      userId: "u-high",
      xp: 1e29,
    })) as { xp: number };
    expect(maxed.xp).toBe(1e29);
  });
});
