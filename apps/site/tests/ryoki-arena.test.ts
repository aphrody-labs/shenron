// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { publicShellJourneys } from "../src/lib/shell-nav";
import { destinationsOf } from "../src/lib/site-map";
import {
  ARENA_MAPS,
  BASE_STATS,
  COSMETIC_CATALOG,
  DAILY_LOGIN_REWARD,
  PVP_LOSS_NET_DELTA,
  PVP_STAKE,
  PVP_WIN_GROSS_REWARD,
  PVP_WIN_NET_DELTA,
  RARITY_PRICES,
  SKILL_SLOTS,
  STARTING_RYOKI,
  TORI_KYO_MIN_LEVEL,
  WEAPON_ORDER,
  battleRoyaleKillReward,
  computeStats,
  sanitizeAppearance,
  sanitizeTransformation,
} from "../src/lib/ryoki-arena/catalog";

describe("Ryoki Arena — economy & game rules", () => {
  it("matches exact starting economy, daily login reward & PvP stakes", () => {
    expect(STARTING_RYOKI).toBe(100);
    expect(DAILY_LOGIN_REWARD).toBe(100);
    expect(PVP_STAKE).toBe(10);
    expect(PVP_WIN_GROSS_REWARD).toBe(30);
    expect(PVP_WIN_NET_DELTA).toBe(20);
    expect(PVP_LOSS_NET_DELTA).toBe(-10);
  });

  it("matches exact Battle Royale consecutive kill streak rewards (100 total for 5 kills)", () => {
    const rewards = [1, 2, 3, 4, 5].map(battleRoyaleKillReward);
    expect(rewards).toEqual([10, 15, 20, 25, 30]);
    expect(rewards.reduce((sum, n) => sum + n, 0)).toBe(100);
  });

  it("matches exact cosmetic rarity pricing", () => {
    expect(RARITY_PRICES.base).toBe(0);
    expect(RARITY_PRICES.commun).toBe(50);
    expect(RARITY_PRICES.rare).toBe(100);
    expect(RARITY_PRICES.ultra_rare).toBe(500);
    expect(RARITY_PRICES.legendaire).toBe(1000);
    expect(RARITY_PRICES.tori_kyo).toBe(10000);

    for (const item of COSMETIC_CATALOG) {
      expect(item.price).toBe(RARITY_PRICES[item.rarity]);
    }
  });

  it("matches exact Level 1 base stats and renewable upgrade increments", () => {
    const base = computeStats({
      statHpUpgrades: 0,
      statForceUpgrades: 0,
      statSpeedUpgrades: 0,
      statKiUpgrades: 0,
      statCompetenceLevel: 1,
      toriKyoLevel: 0,
    });
    expect(BASE_STATS.hp).toBe(100);
    expect(BASE_STATS.force).toBe(2);
    expect(BASE_STATS.speed).toBe(1);
    expect(BASE_STATS.ki).toBe(10);
    expect(BASE_STATS.competence).toBe(1);

    expect(base.hp).toBe(100);
    expect(base.force).toBe(2);
    expect(base.speed).toBe(1);
    expect(base.ki).toBe(10);
    expect(base.competence).toBe(1);
    expect(base.canMaxSprint).toBe(false);

    const upgraded = computeStats({
      statHpUpgrades: 3,
      statForceUpgrades: 2,
      statSpeedUpgrades: 1,
      statKiUpgrades: 2,
      statCompetenceLevel: 8,
      toriKyoLevel: 0,
    });
    expect(upgraded.hp).toBe(130);
    expect(upgraded.force).toBe(2.5);
    expect(upgraded.speed).toBe(2);
    expect(upgraded.ki).toBe(20);
    expect(upgraded.canMaxSprint).toBe(true);
  });

  it("enforces exact 6 skill slots with Tori-Kyo gated at level 80", () => {
    expect(SKILL_SLOTS.map((s) => s.id)).toEqual([
      "vitesse",
      "force",
      "ki",
      "hp",
      "armes",
      "tori_kyo",
    ]);
    const tori = SKILL_SLOTS.find((s) => s.id === "tori_kyo");
    expect(tori?.minLevel).toBe(80);
    expect(TORI_KYO_MIN_LEVEL).toBe(80);
  });

  it("includes all 6 weapon families and Namek Violet flagship map", () => {
    expect(WEAPON_ORDER).toEqual(["epee", "katana", "pistolet", "faux", "lance", "gants"]);
    expect(ARENA_MAPS.some((m) => m.id === "namek_violet")).toBe(true);
    expect(ARENA_MAPS.some((m) => m.id === "lava_cave")).toBe(true);
  });

  it("prevents equipping unowned paid cosmetics", () => {
    const cleanApp = sanitizeAppearance({ topStyle: "torikyo_mantle" }, [], "Tester");
    expect(cleanApp.topStyle).toBe("gi_turtle");

    const ownedApp = sanitizeAppearance(
      { topStyle: "torikyo_mantle" },
      ["top_torikyo_mantle"],
      "Tester",
    );
    expect(ownedApp.topStyle).toBe("torikyo_mantle");

    const cleanTx = sanitizeTransformation({ auraStyle: "aura_torikyo" }, []);
    expect(cleanTx.auraStyle).toBe("aura_flame");
  });

  it("exposes Dragon Pixel in the Jeux navigation section", () => {
    const jeuxDests = destinationsOf("jeux");
    expect(jeuxDests.some((d) => d.href === "/dragon-pixel" && d.label === "Dragon Pixel")).toBe(
      true,
    );
    const jeuxJourney = publicShellJourneys(null).find((j) => j.key === "jeux");
    expect(jeuxJourney?.items.some((i) => i.href === "/dragon-pixel")).toBe(true);
  });

  it("keeps Dragon Pixel DB reads Hyperdrive-fresh with clock_timestamp() and JSON error handling", () => {
    const srcRoot = join(import.meta.dir, "..", "src");
    const dbCore = readFileSync(join(srcRoot, "lib", "ryoki-arena", "db-core.ts"), "utf8");
    expect(dbCore).toContain("clock_timestamp() AS _fresh");
    expect(dbCore).toContain("RETURNING *");
    expect(dbCore).not.toContain('from "node:crypto"');

    const profileRoute = readFileSync(
      join(srcRoot, "app", "api", "ryoki-arena", "profile", "route.ts"),
      "utf8",
    );
    expect(profileRoute).toContain("try {");
    expect(profileRoute).toContain("catch (");
  });
});
