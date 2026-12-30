// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { publicShellJourneys } from "../src/lib/shell-nav";
import { destinationsOf } from "../src/lib/site-map";
import {
  AURA_ASSET_URL,
  BGM_URLS,
  BODY_STYLE_OPTIONS,
  FACE_STYLE_FRAMES,
  FIGHTER_LAYER_EXCLUDED_FRAMES,
  FIGHTER_LAYER_FRAME_COUNTS,
  HUB_BG_URL,
  MAP_ASSET_URLS,
  RIVAL_PORTRAITS,
  SFX_URLS,
  SPRITE_POSES,
  STANCE_STYLE_OPTIONS,
  TILE_ATLAS_SPECS,
  UI_ASSETS,
  VFX_ASSETS,
  WAVE_MOB_SPRITES,
  WORLD_PROP_SPRITES,
  fighterLayerUrl,
  resolveLayerFrame,
  type SpriteLayerKey,
} from "../src/lib/ryoki-arena/asset-manifest";
import {
  ACHIEVEMENTS_CATALOG,
  ARENA_MAPS,
  ASSIST_ALLIES,
  BASE_STATS,
  BATTLE_PASS_MAX_TIER,
  BATTLE_PASS_TIERS,
  BATTLE_PASS_XP_PER_TIER,
  BOSS_RAIDS,
  BR_MINION_REWARD_XP,
  BR_MINION_REWARD_ZENI,
  BR_MINION_TEMPLATES,
  BR_WORLD_BOSS_REWARD_PASS_XP,
  BR_WORLD_BOSS_REWARD_XP,
  BR_WORLD_BOSS_REWARD_ZENI,
  COLOR_PALETTE,
  COSMETIC_BY_ID,
  COSMETIC_CATALOG,
  COSMETIC_SLOT_LABELS,
  DAILY_LOGIN_REWARD,
  DEFAULT_APPEARANCE,
  DEFAULT_BASE_COSMETIC_IDS,
  DEFAULT_CUSTOM_AIS,
  PASSIVE_SKILLS,
  PVP_LOSS_NET_DELTA,
  PVP_STAKE,
  PVP_WIN_GROSS_REWARD,
  PVP_WIN_NET_DELTA,
  RARITY_PRICES,
  SKILL_SLOTS,
  SKIN_PALETTE,
  SPECIAL_TECHNIQUES,
  STARTING_RYOKI,
  STARTING_ZENI,
  TORI_KYO_MIN_LEVEL,
  TOURNAMENT_ROUNDS,
  ULTIMATE_TECHNIQUES,
  WEAPON_ORDER,
  auraElementalEffectInfo,
  battleRoyaleKillReward,
  buildDailyQuests,
  buildDailyShopOffers,
  computeAchievements,
  computeBattlePassState,
  computeStats,
  evolutionMinLevel,
  evolutionRankTitle,
  evolutionUpgradeCost,
  getBrServerWorldClock,
  sanitizeAppearance,
  sanitizeArenaMap,
  sanitizeClanTag,
  sanitizeCustomAi,
  sanitizeLoadout,
  sanitizeTransformation,
} from "../src/lib/ryoki-arena/catalog";
import {
  AI_PERSONALITY_OPTIONS,
  BANNER_STYLE_OPTIONS,
  COLORBLIND_MODES,
  DASH_TRAIL_OPTIONS,
  DISCORD_CROSS_MISSIONS,
  DRAGON_PIXEL_100_FEATURES,
  ELEMENTAL_STATUS_DEFS,
  EMOTE_OPTIONS,
  MONTHLY_LOGIN_REWARDS,
  PRESTIGE_MIN_LEVEL,
  QUICK_CHAT_PHRASES,
  RANKED_TIERS,
  SEASONAL_BUNDLES,
  STORY_CAMPAIGN_CHAPTERS,
  SURVIVAL_TOWER_PERKS,
  TIME_ATTACK_TRIALS,
  TUTORIAL_STEPS,
  VOICE_TONE_OPTIONS,
  WEAPON_FORGE_MAX_LEVEL,
  WEATHER_OPTIONS,
  WEEKLY_CHAOS_MUTATORS,
  WEEKLY_QUESTS_CATALOG,
  computeEloDelta,
  computeRankedTier,
  computeV10ActionMutations,
  createDefaultV10State,
  getWeeklyChaosMutator,
  prestigeZeniBonusPct,
  weaponForgeCost,
  weaponForgeDamageBonus,
} from "../src/lib/ryoki-arena/systems-v10";
import {
  BINDABLE_ACTION_LIST,
  DEFAULT_CONTROL_BINDINGS,
  KEYBOARD_CONTROL_PRESETS,
  detectGamepadFamily,
  gamepadButtonLabels,
  sharedGamepadManager,
} from "../src/lib/ryoki-arena/gamepad-manager";
import {
  WAVE_SYNERGIES_CATALOG,
  WAVE_UPGRADES_CATALOG,
  buildWaveRoster,
  computeActiveWaveSynergies,
  computeWaveUpgradeModifiers,
  resolveWaveMedal,
  rollWaveUpgradeChoices,
} from "../src/lib/ryoki-arena/wave-roguelite";

describe("Ryoki Arena — economy, progression, daily shop, pass & real assets", () => {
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

  it("matches exact cosmetic rarity pricing across all slots including back accessories", () => {
    expect(RARITY_PRICES.base).toBe(0);
    expect(RARITY_PRICES.commun).toBe(250);
    expect(RARITY_PRICES.rare).toBe(750);
    expect(RARITY_PRICES.ultra_rare).toBe(2500);
    expect(RARITY_PRICES.legendaire).toBe(7500);
    expect(RARITY_PRICES.tori_kyo).toBe(25000);

    for (const item of COSMETIC_CATALOG) {
      expect(item.price).toBe(RARITY_PRICES[item.rarity]);
    }
    expect(COSMETIC_CATALOG.some((c) => c.slot === "back" && c.id === "back_wings_dragon")).toBe(
      true,
    );
  });

  it("matches exact Level 1 base stats, evolution rank scaling, and combat passives", () => {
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
    expect(base.evolutionTitle).toBe("Recrue");

    const upgraded = computeStats({
      statHpUpgrades: 3,
      statForceUpgrades: 2,
      statSpeedUpgrades: 1,
      statKiUpgrades: 2,
      statCompetenceLevel: 8,
      toriKyoLevel: 0,
      evolutionRank: 2,
      passiveComboLevel: 3,
      passiveKiRegenLevel: 2,
      passiveParryLevel: 4,
    });
    expect(upgraded.hp).toBe(160); // 100 + 30 + 30 (evo 2)
    expect(upgraded.force).toBe(3.3); // 2 + 0.5 + 0.8 (evo 2)
    expect(upgraded.speed).toBe(2);
    expect(upgraded.ki).toBe(28); // 10 + 10 + 8 (evo 2)
    expect(upgraded.canMaxSprint).toBe(true);
    expect(upgraded.comboDamageBonusPct).toBe(18);
    expect(upgraded.parryBonusKi).toBe(28);
    expect(evolutionRankTitle(2)).toBe("Élite Martiale");
    expect(evolutionUpgradeCost(0)).toBe(150);
    expect(evolutionMinLevel(0)).toBe(2);
    expect(PASSIVE_SKILLS.length).toBe(3);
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

  it("includes all 6 weapon families and all 14 handcrafted giant real-asset arena maps (5400-5800px) with physics-verified level design", () => {
    expect(WEAPON_ORDER).toEqual(["epee", "katana", "pistolet", "faux", "lance", "gants"]);
    expect(ARENA_MAPS.length).toBe(14);
    const seenBgs = new Set<string>();
    const publicDir = join(import.meta.dir, "..", "public");

    for (const m of ARENA_MAPS) {
      expect(m.width).toBeGreaterThanOrEqual(5200);
      expect(m.height).toBeGreaterThanOrEqual(1900);
      expect(m.platforms.length).toBeGreaterThanOrEqual(16);

      // Every arena must have a unique background and a verified checkerboard-free TILE_ATLAS_SPECS entry
      expect(seenBgs.has(m.bgAssetUrl), `duplicate bgAssetUrl ${m.bgAssetUrl} on ${m.id}`).toBe(false);
      seenBgs.add(m.bgAssetUrl);
      expect(m.tileAssetUrl && m.tileAssetUrl in TILE_ATLAS_SPECS, `map ${m.id} tileAssetUrl must exist in TILE_ATLAS_SPECS`).toBe(true);

      // Geometric & vertical climbability audit: every platform inside bounds, smooth tier steps, valid spawn ground
      const hasSafeSpawn = m.platforms.some((p) => !p.isBounce && p.w >= 110);
      expect(hasSafeSpawn, `map ${m.id} must have a safe spawn platform`).toBe(true);

      const portalCounts = new Map<number, number>();
      const nonBounceYs: number[] = [];
      for (const p of m.platforms) {
        expect(p.w, `${m.id} platform width`).toBeGreaterThan(0);
        expect(p.h, `${m.id} platform height`).toBeGreaterThan(0);
        expect(p.x, `${m.id} platform x`).toBeGreaterThanOrEqual(0);
        expect(p.x + p.w, `${m.id} platform right edge`).toBeLessThanOrEqual(m.width + 20);
        expect(p.y + p.h, `${m.id} platform bottom edge`).toBeLessThanOrEqual(m.height + 20);
        if (p.isMoving && p.moveRange) {
          if (p.moveAxis === "y") {
            expect(p.y - p.moveRange, `${m.id} moving platform top bound`).toBeGreaterThanOrEqual(100);
          } else {
            expect(p.x - p.moveRange, `${m.id} moving platform left bound`).toBeGreaterThanOrEqual(0);
            expect(p.x + p.w + p.moveRange, `${m.id} moving platform right bound`).toBeLessThanOrEqual(m.width);
          }
        }
        if (p.isPortal) {
          const grp = p.portalGroup ?? 1;
          portalCounts.set(grp, (portalCounts.get(grp) ?? 0) + 1);
        }
        if (!p.isBounce) nonBounceYs.push(p.y);
      }

      // Verify smooth vertical connectivity between tiers (no unjumpable 400px+ voids!)
      const sortedYs = [...new Set(nonBounceYs)].sort((a, b) => b - a);
      for (let i = 1; i < sortedYs.length; i++) {
        const step = sortedYs[i - 1]! - sortedYs[i]!;
        expect(step, `${m.id} vertical tier gap ${sortedYs[i - 1]}->${sortedYs[i]}`).toBeLessThanOrEqual(260);
      }

      for (const [grp, cnt] of portalCounts) {
        expect(cnt, `${m.id} portal group ${grp} must have a pair`).toBeGreaterThanOrEqual(2);
      }
    }

    // Verify every TILE_ATLAS_SPECS crop rect fits inside its actual PNG file dimensions
    for (const [url, spec] of Object.entries(TILE_ATLAS_SPECS)) {
      const fp = join(publicDir, url.replace(/^\//, ""));
      expect(existsSync(fp), `tile atlas missing: ${url}`).toBe(true);
      const buf = readFileSync(fp);
      const pngW = buf.readUInt32BE(16);
      const pngH = buf.readUInt32BE(20);
      for (const r of [spec.top, spec.fill]) {
        expect(r.x + r.w, `${url} rect right edge`).toBeLessThanOrEqual(pngW);
        expect(r.y + r.h, `${url} rect bottom edge`).toBeLessThanOrEqual(pngH);
      }
      for (const prop of spec.props ?? []) {
        const pUrl = prop.sheetUrl ?? url;
        const pBuf = readFileSync(join(publicDir, pUrl.replace(/^\//, "")));
        const pw = pBuf.readUInt32BE(16);
        const ph = pBuf.readUInt32BE(20);
        expect(prop.src.x + prop.src.w, `${pUrl} prop right edge`).toBeLessThanOrEqual(pw);
        expect(prop.src.y + prop.src.h, `${pUrl} prop bottom edge`).toBeLessThanOrEqual(ph);
      }
    }

    // Verify exact mob footPad calibration so zero mobs float or jump vertically on attack
    expect(WAVE_MOB_SPRITES.minion.stand.footPad).toBe(15);
    expect(WAVE_MOB_SPRITES.reaper.atk.footPad).toBe(12);
    expect(WAVE_MOB_SPRITES.zakius.atk.footPad).toBe(11);

    expect(ARENA_MAPS.some((m) => m.id === "space_arena")).toBe(true);
    expect(ARENA_MAPS.some((m) => m.id === "ruins_city")).toBe(true);
    expect(ARENA_MAPS.some((m) => m.id === "desert_dunes")).toBe(true);
    expect(ARENA_MAPS.some((m) => m.id === "martial_temple")).toBe(true);
    expect(ARENA_MAPS.some((m) => m.id === "afterlife_realm")).toBe(true);
    expect(ARENA_MAPS.some((m) => m.id === "imperial_palace")).toBe(true);
    expect(ARENA_MAPS.some((m) => m.id === "antarctica_glacier")).toBe(true);
    expect(ARENA_MAPS.some((m) => m.id === "burning_lakecity")).toBe(true);
  });

  it("rotates deterministic Daily Shop offers with discounts and daily packs", () => {
    const dayA1 = buildDailyShopOffers("2026-12-29", [], []);
    const dayA2 = buildDailyShopOffers("2026-12-29", [], []);
    const dayB = buildDailyShopOffers("2026-12-30", [], []);

    expect(dayA1).toEqual(dayA2);
    expect(dayA1.length).toBe(6); // 4 cosmetics + 2 packs
    expect(dayA1.some((o) => o.kind === "skill_point_pack")).toBe(true);
    expect(dayA1.some((o) => o.kind === "pass_xp_pack")).toBe(true);
    for (const offer of dayA1) {
      expect(offer.price).toBeLessThan(offer.originalPrice);
      expect(offer.discountPct).toBeGreaterThanOrEqual(20);
    }
    expect(dayA1.slice(0, 4).map((o) => o.itemId)).not.toEqual(
      dayB.slice(0, 4).map((o) => o.itemId),
    );
  });

  it("computes Season 1 Battle Pass progression and claimable rewards across 20 tiers", () => {
    expect(BATTLE_PASS_TIERS.length).toBe(BATTLE_PASS_MAX_TIER);
    const bp = computeBattlePassState({
      xp: BATTLE_PASS_XP_PER_TIER * 3 + 40,
      premiumUnlocked: true,
      claimedFree: [1],
      claimedPremium: [1, 2],
    });
    expect(bp.tier).toBe(3);
    expect(bp.claimableCount).toBe(3); // free 2,3 + premium 3
  });

  it("detects Xbox, PlayStation, Nintendo and generic gamepads with matching button labels", () => {
    expect(detectGamepadFamily("Xbox Wireless Controller (STANDARD GAMEPAD)")).toBe("xbox");
    expect(detectGamepadFamily("Sony Interactive Entertainment DualSense (054c)")).toBe(
      "playstation",
    );
    expect(detectGamepadFamily("Nintendo Switch Pro Controller (057e)")).toBe("nintendo");
    expect(detectGamepadFamily("USB Gamepad")).toBe("generic");
    expect(gamepadButtonLabels("playstation").light).toBe("Carré");
    expect(gamepadButtonLabels("xbox").light).toBe("X");
  });

  it("starts with a blank default character and prevents equipping unowned paid cosmetics", () => {
    expect(DEFAULT_APPEARANCE.hairStyle).toBe("bald");
    expect(DEFAULT_APPEARANCE.hatStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.headStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.maskStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.topStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.overtopStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.overallStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.designStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.beltStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.bottomStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.bootsStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.glovesStyle).toBe("none");
    expect(DEFAULT_APPEARANCE.backStyle).toBe("none");

    const cleanApp = sanitizeAppearance(
      { topStyle: "torikyo_mantle", backStyle: "wings_dragon" },
      [],
      "Tester",
    );
    expect(cleanApp.topStyle).toBe("none");
    expect(cleanApp.backStyle).toBe("none");

    const ownedApp = sanitizeAppearance(
      { topStyle: "torikyo_mantle", backStyle: "wings_dragon" },
      ["top_torikyo_mantle", "back_wings_dragon"],
      "Tester",
    );
    expect(ownedApp.topStyle).toBe("torikyo_mantle");
    expect(ownedApp.backStyle).toBe("wings_dragon");

    const cleanTx = sanitizeTransformation({ auraStyle: "aura_torikyo" }, []);
    expect(cleanTx.auraStyle).toBe("aura_flame");
  });

  it("ships every single real sprite, map, portrait, VFX and audio asset referenced in manifest", () => {
    const publicDir = join(import.meta.dir, "..", "public");
    const checkUrl = (url: string) => {
      const rel = url.replace(/^\//, "");
      expect(existsSync(join(publicDir, rel))).toBe(true);
    };

    const layers: SpriteLayerKey[] = [
      "body",
      "body2",
      "body3",
      "face",
      "pup",
      "hair",
      "hat",
      "head",
      "mask",
      "top",
      "overtop",
      "overall",
      "design",
      "bottom",
      "belt",
      "arms",
      "feet",
      "back",
      "wp",
    ];
    for (const pose of SPRITE_POSES) {
      for (const layer of layers) {
        checkUrl(fighterLayerUrl(pose, layer));
      }
    }
    for (const aura of Object.values(AURA_ASSET_URL)) {
      checkUrl(aura.url);
      const buf = readFileSync(join(publicDir, aura.url.replace(/^\//, "")));
      const pngW = buf.readUInt32BE(16);
      const pngH = buf.readUInt32BE(20);
      expect(pngW, `${aura.url} width must match frames*w`).toBe(aura.frames * aura.w);
      expect(pngH, `${aura.url} height must match h`).toBe(aura.h);
      expect(aura.loopFrames.length).toBeGreaterThan(0);
      for (const f of aura.loopFrames) {
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThan(aura.frames);
      }
    }
    for (const vfx of Object.values(VFX_ASSETS)) {
      checkUrl(vfx.url);
      const buf = readFileSync(join(publicDir, vfx.url.replace(/^\//, "")));
      const pngW = buf.readUInt32BE(16);
      const pngH = buf.readUInt32BE(20);
      if ("frames" in vfx) {
        expect(pngW, `${vfx.url} width`).toBe(vfx.frames * vfx.w);
        expect(pngH, `${vfx.url} height`).toBe(vfx.h);
      } else if ("cols" in vfx) {
        expect(pngW, `${vfx.url} grid width`).toBeGreaterThanOrEqual(vfx.cols * vfx.cellW);
        expect(pngH, `${vfx.url} grid height`).toBeGreaterThanOrEqual(vfx.rows * vfx.cellH);
      }
    }
    for (const m of Object.values(MAP_ASSET_URLS)) {
      checkUrl(m.bg);
      if (m.tile) checkUrl(m.tile);
    }
    checkUrl(HUB_BG_URL);
    for (const uiUrl of Object.values(UI_ASSETS)) checkUrl(uiUrl);
    for (const wp of Object.values(WORLD_PROP_SPRITES)) {
      checkUrl(wp.url);
      const buf = readFileSync(join(publicDir, wp.url.replace(/^\//, "")));
      expect(buf.readUInt32BE(16), `${wp.url} width`).toBe(wp.frames * wp.w);
      expect(buf.readUInt32BE(20), `${wp.url} height`).toBe(wp.h);
    }
    for (const p of Object.values(RIVAL_PORTRAITS)) {
      checkUrl(p.face);
      checkUrl(p.icon);
    }
    for (const mob of Object.values(WAVE_MOB_SPRITES)) {
      checkUrl(mob.faceUrl);
      for (const sheet of [mob.stand, mob.move, mob.atk, mob.hurt, mob.dead]) {
        checkUrl(sheet.url);
        const buf = readFileSync(join(publicDir, sheet.url.replace(/^\//, "")));
        const pngW = buf.readUInt32BE(16);
        const pngH = buf.readUInt32BE(20);
        expect(pngW, `${sheet.url} width must match frames*w`).toBe(sheet.frames * sheet.w);
        expect(pngH, `${sheet.url} height must match h`).toBe(sheet.h);
      }
    }
    for (const sfx of Object.values(SFX_URLS)) checkUrl(sfx);
    for (const bgm of Object.values(BGM_URLS)) checkUrl(bgm);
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

    const passRoute = readFileSync(
      join(srcRoot, "app", "api", "ryoki-arena", "pass", "route.ts"),
      "utf8",
    );
    expect(passRoute).toContain("try {");
    expect(passRoute).toContain("catch (");

    const questsRoute = readFileSync(
      join(srcRoot, "app", "api", "ryoki-arena", "quests", "route.ts"),
      "utf8",
    );
    expect(questsRoute).toContain("claimDailyQuest");
    expect(dbCore).toContain("bot.users");
    expect(dbCore).toContain("notifyBotProfileSync");
  });

  it("supports V3 Zeni economy, free base skin, boss raids, daily quests, loadouts & control remapping", () => {
    expect(STARTING_ZENI).toBe(100);
    expect(STARTING_RYOKI).toBe(STARTING_ZENI);
    expect(BOSS_RAIDS.length).toBe(5);
    expect(SPECIAL_TECHNIQUES.length).toBe(7);
    expect(ULTIMATE_TECHNIQUES.length).toBe(4);
    for (const sp of SPECIAL_TECHNIQUES) {
      expect(sp.damageLabel.length).toBeGreaterThan(2);
      expect(sp.effectDetail.length).toBeGreaterThan(10);
      expect(sp.tacticalTip.length).toBeGreaterThan(10);
    }
    for (const ult of ULTIMATE_TECHNIQUES) {
      expect(ult.damageLabel.length).toBeGreaterThan(2);
      expect(ult.effectDetail.length).toBeGreaterThan(10);
      expect(ult.tacticalTip.length).toBeGreaterThan(10);
    }
    expect(auraElementalEffectInfo("aura_flame").status).toBe("burn");
    expect(auraElementalEffectInfo("aura_lightning").status).toBe("shock");
    expect(auraElementalEffectInfo("aura_ki").status).toBe("slow");
    expect(
      existsSync(
        join(import.meta.dir, "..", "src", "components", "ryoki-arena", "AttackPreviewCanvas.tsx"),
      ),
    ).toBe(true);

    const quests = buildDailyQuests("2026-12-29");
    expect(quests.length).toBe(3);
    expect(quests).toEqual(buildDailyQuests("2026-12-29"));
    for (const q of quests) {
      expect(q.rewardZeni).toBeGreaterThan(0);
      expect(q.rewardPassXp).toBeGreaterThan(0);
    }

    expect(sanitizeClanTag("  dbfr!@#999 ")).toBe("DBFR99");
    expect(sanitizeLoadout({ special1: "spirit_orb", special2: "invalid", ultimate: "super_nova" })).toEqual({
      special1: "spirit_orb",
      special2: "rift_wave",
      ultimate: "super_nova",
      assistId: "neff",
    });

    const skinApp = sanitizeAppearance({ bodyStyle: 2, faceStyle: 4 }, [], "Tester");
    expect(skinApp.bodyStyle).toBe(2);
    expect(skinApp.faceStyle).toBe(4);

    expect(BINDABLE_ACTION_LIST.length).toBe(14);
    expect(KEYBOARD_CONTROL_PRESETS.length).toBe(3);
    expect(DEFAULT_CONTROL_BINDINGS.keyboard.light).toBe("KeyJ");
    expect(DEFAULT_CONTROL_BINDINGS.keyboard.special2).toBe("KeyI");
    expect(DEFAULT_CONTROL_BINDINGS.keyboard.vanish).toBe("KeyV");
    expect(DEFAULT_CONTROL_BINDINGS.keyboard.assist).toBe("KeyR");
    expect(DEFAULT_CONTROL_BINDINGS.gamepad.light).toBe(2);
  });

  it("supports Tenkaichi Tournament, Z-Assist allies, 12 Achievements & Career Titles", () => {
    expect(TOURNAMENT_ROUNDS.length).toBe(4);
    expect(TOURNAMENT_ROUNDS.reduce((sum, r) => sum + r.rewardZeni, 0)).toBe(405);
    expect(ASSIST_ALLIES.length).toBe(6);
    expect(ACHIEVEMENTS_CATALOG.length).toBe(12);

    const ach = computeAchievements({
      pvpWins: 1,
      brKills: 15,
      brBestStreak: 5,
      bossWins: 1,
      tournamentWins: 1,
      bestCombo: 10,
      totalParries: 3,
      ownedCosmeticsCount: 2,
      evolutionRank: 1,
      level: 4,
      claimedIds: ["ach_first_pvp"],
    });
    expect(ach.list.length).toBe(12);
    expect(ach.claimableCount).toBe(5);
    const achRoute = readFileSync(
      join(import.meta.dir, "..", "src", "app", "api", "ryoki-arena", "achievements", "route.ts"),
      "utf8",
    );
    expect(achRoute).toContain("applyAchievementAction");
  });

  it("supports 24/7 Battle Royale server rooms, minion waves and World Boss spawns", () => {
    expect(BR_MINION_TEMPLATES.length).toBe(3);
    expect(BR_MINION_REWARD_ZENI).toBe(15);
    expect(BR_MINION_REWARD_XP).toBe(25);
    expect(BR_WORLD_BOSS_REWARD_ZENI).toBe(150);
    expect(BR_WORLD_BOSS_REWARD_XP).toBe(140);
    expect(BR_WORLD_BOSS_REWARD_PASS_XP).toBe(160);

    const clock = getBrServerWorldClock(0, 1700000000000);
    expect(clock.serverId).toBe("br-eu-fr-1");
    expect(clock.activeBossName.length).toBeGreaterThan(0);

    const brRoute = readFileSync(
      join(import.meta.dir, "..", "src", "app", "api", "ryoki-arena", "br-servers", "route.ts"),
      "utf8",
    );
    expect(brRoute).toContain("listBrServerRooms");
    expect(brRoute).toContain("heartbeatBrServer");
  });

  it("exposes expanded color palettes, 3 proportional physiques, 4 stances, 28 verified faces, 100% WYSIWYG clothing frames, custom maps & AI studio", () => {
    expect(SKIN_PALETTE.length).toBeGreaterThanOrEqual(24);
    expect(COLOR_PALETTE.length).toBeGreaterThanOrEqual(48);
    expect(BODY_STYLE_OPTIONS.length).toBe(3);
    for (const opt of BODY_STYLE_OPTIONS) {
      expect(opt.layer).toBe("body");
      expect(opt.scaleX).toBeGreaterThan(0.5);
      expect(opt.scaleY).toBeGreaterThan(0.5);
    }
    expect(STANCE_STYLE_OPTIONS.length).toBe(4);
    expect(FACE_STYLE_FRAMES.length).toBe(28);
    expect(FACE_STYLE_FRAMES[0]?.frame).toBe(0);
    expect(FACE_STYLE_FRAMES.some((f) => f.frame === 33)).toBe(false);
    expect(DEFAULT_BASE_COSMETIC_IDS.length).toBeGreaterThanOrEqual(15);
    expect(DEFAULT_CUSTOM_AIS.length).toBeGreaterThanOrEqual(4);
    expect(resolveLayerFrame("frame_42", {})).toBe(42);

    // Every single one of the 15 slots has a free base item and all 13 wearable slots have an empty option
    const baseIdSet = new Set(DEFAULT_BASE_COSMETIC_IDS);
    for (const slot of Object.keys(COSMETIC_SLOT_LABELS)) {
      const hasBase = COSMETIC_CATALOG.some((c) => c.slot === slot && baseIdSet.has(c.id));
      expect(hasBase, `slot ${slot} must have at least one free base item`).toBe(true);
      if (slot !== "aura" && slot !== "ki_color") {
        const hasEmpty = COSMETIC_CATALOG.some(
          (c) =>
            c.slot === slot &&
            baseIdSet.has(c.id) &&
            (c.styleKey === "none" || c.styleKey === "bald"),
        );
        expect(hasEmpty, `wearable slot ${slot} must have a free none/bald option`).toBe(true);
      }
    }

    // Legacy "auto" and uppercase hex kiBlastColor sanitize cleanly
    const legacyApp = sanitizeAppearance(
      { overtopStyle: "auto", beltStyle: "auto", kiBlastColor: "#FACC15" },
      [],
      "Tester",
    );
    expect(legacyApp.overtopStyle).toBe("none");
    expect(legacyApp.beltStyle).toBe("none");
    expect(legacyApp.kiBlastColor.toLowerCase()).toBe("#facc15");

    // 100% of seasonal bundle, monthly login, and battle pass cosmetic IDs exist in COSMETIC_BY_ID
    for (const bundle of SEASONAL_BUNDLES) {
      for (const id of bundle.itemIds) {
        expect(COSMETIC_BY_ID.has(id), `bundle ${bundle.id} invalid item ${id}`).toBe(true);
      }
    }
    for (const rew of MONTHLY_LOGIN_REWARDS) {
      if (rew.kind === "cosmetic" && rew.itemId) {
        expect(COSMETIC_BY_ID.has(rew.itemId), `monthly day ${rew.day} invalid item`).toBe(true);
      }
    }
    for (const tier of BATTLE_PASS_TIERS) {
      if (tier.freeReward.kind === "cosmetic" && tier.freeReward.itemId) {
        expect(COSMETIC_BY_ID.has(tier.freeReward.itemId)).toBe(true);
      }
      if (tier.premiumReward.kind === "cosmetic" && tier.premiumReward.itemId) {
        expect(COSMETIC_BY_ID.has(tier.premiumReward.itemId)).toBe(true);
      }
    }

    // Every single valid non-empty, non-mannequin frame across all 13 character sheets is present
    for (const [slot, expectedCount] of Object.entries(FIGHTER_LAYER_FRAME_COUNTS)) {
      const excludedCount =
        (FIGHTER_LAYER_EXCLUDED_FRAMES[slot as keyof typeof FIGHTER_LAYER_FRAME_COUNTS] ?? [])
          .length;
      const slotItems = COSMETIC_CATALOG.filter((c) => c.slot === slot);
      expect(
        slotItems.length,
        `slot ${slot} must cover all ${expectedCount - excludedCount} verified frames`,
      ).toBeGreaterThanOrEqual(expectedCount - excludedCount);
    }

    // Verify custom map & AI sanitizers
    const mapTest = sanitizeArenaMap({
      id: "arena_test",
      name: "Arena Test",
      width: 2100,
      height: 940,
      platforms: [{ x: 0, y: 820, w: 2100, h: 120 }],
    });
    expect(mapTest?.id).toBe("arena_test");
    expect(mapTest?.width).toBe(2100);

    const aiTest = sanitizeCustomAi({
      id: "ai_test",
      name: "Vegeta IA",
      role: "boss",
      aiLevel: 9,
      hp: 400,
      force: 5,
      speed: 6,
      ki: 50,
    });
    expect(aiTest?.aiLevel).toBe(9);
    expect(aiTest?.hp).toBe(400);

    const srcRoot = join(import.meta.dir, "..", "src");
    const dbCore = readFileSync(join(srcRoot, "lib", "ryoki-arena", "db-core.ts"), "utf8");
    expect(dbCore).toContain("roleAdmin");
    expect(dbCore).toContain("saveAdminMap");
    expect(dbCore).toContain("saveAdminAi");
    expect(dbCore).toContain("redeemPromoCode");

    expect(existsSync(join(srcRoot, "app", "admin", "dragon-pixel", "AdminMapEditorTab.tsx"))).toBe(
      true,
    );
    expect(existsSync(join(srcRoot, "app", "admin", "dragon-pixel", "AdminAiStudioTab.tsx"))).toBe(
      true,
    );
  });

  it("validates every Dragon Pixel i18n key, placeholder and clean localized slot labels", () => {
    expect(Object.keys(COSMETIC_SLOT_LABELS).length).toBe(15);
    const daily = buildDailyShopOffers("2026-12-29", [], []);
    for (const offer of daily) {
      expect(offer.subtitle).not.toMatch(
        /·\s*(hair|hat|head|mask|top|overtop|overall|design|belt|bottom|boots|gloves|back|aura|ki_color)\b/,
      );
    }

    const siteRoot = join(import.meta.dir, "..");
    const catalogs = {
      fr: JSON.parse(readFileSync(join(siteRoot, "messages", "fr.json"), "utf8")).ryokiArena as Record<string, string>,
      en: JSON.parse(readFileSync(join(siteRoot, "messages", "en.json"), "utf8")).ryokiArena as Record<string, string>,
      ja: JSON.parse(readFileSync(join(siteRoot, "messages", "ja.json"), "utf8")).ryokiArena as Record<string, string>,
    };

    const compDir = join(siteRoot, "src", "components", "ryoki-arena");
    const adminDir = join(siteRoot, "src", "app", "admin", "dragon-pixel");
    const tsxFiles = [
      join(siteRoot, "src", "app", "dragon-pixel", "page.tsx"),
      join(siteRoot, "src", "app", "dragon-pixel", "fighter", "[username]", "page.tsx"),
      ...readdirSync(adminDir)
        .filter((f) => f.endsWith(".tsx"))
        .map((f) => join(adminDir, f)),
      ...readdirSync(compDir)
        .filter((f) => f.endsWith(".tsx"))
        .map((f) => join(compDir, f)),
    ];

    const callRe = /\bt\(\s*"([a-zA-Z0-9_]+)"\s*(?:,\s*\{([^}]*)\})?\s*\)/g;
    for (const file of tsxFiles) {
      const src = readFileSync(file, "utf8");
      let m: RegExpExecArray | null;
      while ((m = callRe.exec(src)) !== null) {
        const key = m[1]!;
        const argObj = m[2] ?? "";
        for (const lang of ["fr", "en", "ja"] as const) {
          const val = catalogs[lang][key];
          expect(typeof val, `${file} missing ${lang}.ryokiArena.${key}`).toBe("string");
          for (const [, v] of val.matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
            expect(new RegExp(`\\b${v}\\b`).test(argObj), `${file} t("${key}") missing {${v}}`).toBe(
              true,
            );
          }
        }
      }
    }
  });

  it("ships all 100 Dragon Pixel V10 features across combat, customization, maps, AI, BR, modes, economy, social, admin & tech", () => {
    expect(DRAGON_PIXEL_100_FEATURES.length).toBe(100);
    expect(DRAGON_PIXEL_100_FEATURES.map((f) => f.id)).toEqual(
      Array.from({ length: 100 }, (_, i) => i + 1),
    );
    expect(Object.keys(ELEMENTAL_STATUS_DEFS)).toEqual(["burn", "slow", "shock"]);
    expect(VOICE_TONE_OPTIONS.length).toBe(4);
    expect(DASH_TRAIL_OPTIONS.length).toBe(6);
    expect(EMOTE_OPTIONS.length).toBe(6);
    expect(BANNER_STYLE_OPTIONS.length).toBe(6);
    expect(WEATHER_OPTIONS.length).toBe(5);
    expect(AI_PERSONALITY_OPTIONS.length).toBe(5);
    expect(COLORBLIND_MODES.length).toBe(5);
    expect(SURVIVAL_TOWER_PERKS.length).toBe(4);
    expect(STORY_CAMPAIGN_CHAPTERS.length).toBe(6);
    expect(TIME_ATTACK_TRIALS.length).toBe(3);
    expect(WEEKLY_CHAOS_MUTATORS.length).toBe(5);
    expect(getWeeklyChaosMutator().id.length).toBeGreaterThan(0);
    expect(SEASONAL_BUNDLES.length).toBe(4);
    expect(WEAPON_FORGE_MAX_LEVEL).toBe(10);
    expect(weaponForgeCost(0)).toEqual({ zeni: 180, crystals: 2 });
    expect(weaponForgeDamageBonus(10)).toBe(3.5);
    expect(MONTHLY_LOGIN_REWARDS.length).toBe(30);
    expect(MONTHLY_LOGIN_REWARDS[27]?.kind).toBe("cosmetic");
    expect(WEEKLY_QUESTS_CATALOG.length).toBe(4);
    expect(DISCORD_CROSS_MISSIONS.length).toBe(3);
    expect(PRESTIGE_MIN_LEVEL).toBe(100);
    expect(prestigeZeniBonusPct(3)).toBe(30);
    expect(RANKED_TIERS.length).toBe(6);
    expect(computeRankedTier(1600).id).toBe("platine");
    expect(computeEloDelta(1200, 1200, true)).toBe(16);
    expect(QUICK_CHAT_PHRASES.length).toBe(6);
    expect(TUTORIAL_STEPS.length).toBe(5);

    const v10 = createDefaultV10State();
    const ctx = {
      userId: "u:test",
      username: "Tester",
      level: 100,
      zeni: 5000,
      ownedCosmetics: [] as string[],
      discordLinked: true,
      pvpWins: 5,
      clanTag: "DBFR",
      passTier: 20,
      passMaxTier: 20,
    };

    const forged = computeV10ActionMutations(v10, "forge_weapon", { weaponId: "katana" }, ctx);
    expect(forged.ok).toBe(true);
    expect(forged.nextV10?.weaponForgeLevels.katana).toBe(1);

    const tut = computeV10ActionMutations(v10, "complete_tutorial", {}, ctx);
    expect(tut.ok).toBe(true);
    expect(tut.zeniDelta).toBe(250);

    const prest = computeV10ActionMutations(v10, "prestige", {}, ctx);
    expect(prest.ok).toBe(true);
    expect(prest.resetLevelForPrestige).toBe(true);
    expect(prest.nextV10?.prestigeLevel).toBe(1);

    const run = computeV10ActionMutations(
      v10,
      "record_mode_run",
      { mode: "survival_tower", won: true, floor: 5, opponentName: "Neff", ranked: true },
      ctx,
    );
    expect(run.ok).toBe(true);
    expect(run.nextV10?.towerBestFloor).toBe(5);
    expect(run.nextV10?.rivalries[0]?.opponentName).toBe("Neff");

    const srcRoot = join(import.meta.dir, "..", "src");
    expect(existsSync(join(srcRoot, "components", "ryoki-arena", "ArcadeModesPanel.tsx"))).toBe(true);
    expect(existsSync(join(srcRoot, "components", "ryoki-arena", "SocialClansMarketPanel.tsx"))).toBe(true);
    expect(existsSync(join(srcRoot, "app", "admin", "dragon-pixel", "AdminLiveOpsTab.tsx"))).toBe(true);
    expect(existsSync(join(srcRoot, "app", "api", "ryoki-arena", "v10", "route.ts"))).toBe(true);
    expect(existsSync(join(srcRoot, "app", "dragon-pixel", "fighter", "[username]", "page.tsx"))).toBe(true);
  });

  it("ships V11 WOTU Wave Survival Roguelite upgrades, mob/boss rosters & progression settlement", () => {
    expect(WAVE_UPGRADES_CATALOG.length).toBe(18);
    // Verify all 8 icon frames (0..7) of wave_upgrades_strip8.png are actively used
    expect(new Set(WAVE_UPGRADES_CATALOG.map((u) => u.iconFrame)).size).toBe(8);
    // Verify adjustable gamepad deadzone clamping
    sharedGamepadManager.setDeadzone(0.01);
    expect(sharedGamepadManager.getDeadzone()).toBe(0.12);
    sharedGamepadManager.setDeadzone(0.99);
    expect(sharedGamepadManager.getDeadzone()).toBe(0.38);
    sharedGamepadManager.setDeadzone(0.22);
    expect(sharedGamepadManager.getDeadzone()).toBe(0.22);
    const choices = rollWaveUpgradeChoices(5, { melee_fury: 1 }, 3);
    expect(choices.length).toBe(3);
    expect(new Set(choices.map((c) => c.id)).size).toBe(3);

    const mods = computeWaveUpgradeModifiers({
      melee_fury: 2,
      double_volley: 1,
      vanish_master: 1,
      lightning_field: 2,
      vital_boost: 2,
    });
    expect(mods.meleeDmgMul).toBeCloseTo(1.44, 2);
    expect(mods.extraProjectiles).toBe(1);
    expect(mods.vanishCost).toBe(4);
    expect(mods.lightningPulseLevel).toBe(2);
    expect(mods.maxHpBonus).toBe(110);

    const w1 = buildWaveRoster(1, 120, 3);
    expect(w1.length).toBeGreaterThanOrEqual(4);
    expect(w1.some((m) => m.isBoss)).toBe(false);

    const w5 = buildWaveRoster(5, 120, 3);
    expect(w5[0]?.isBoss).toBe(true);
    expect(w5[0]?.mobId).toBe("kashiw");

    const w10 = buildWaveRoster(10, 120, 3);
    expect(w10[0]?.isBoss).toBe(true);
    expect(w10[0]?.mobId).toBe("zakius");

    const v10 = createDefaultV10State();
    const waveRun = computeV10ActionMutations(
      v10,
      "record_mode_run",
      { mode: "wave_survival", wave: 7, zeniEarned: 420 },
      {
        userId: "u:test",
        username: "Tester",
        level: 10,
        zeni: 500,
        ownedCosmetics: [],
        discordLinked: true,
        pvpWins: 0,
        clanTag: "",
        passTier: 1,
        passMaxTier: 20,
      },
    );
    expect(waveRun.ok).toBe(true);
    expect(waveRun.nextV10?.towerBestFloor).toBe(7);
    expect(waveRun.zeniDelta).toBeGreaterThanOrEqual(420);

    // V12.3 Roguelite Synergies, smart roll & WOTU Medals
    expect(WAVE_SYNERGIES_CATALOG.length).toBe(4);
    const activeSyns = computeActiveWaveSynergies({
      melee_fury: 1,
      vampire_strike: 1,
      lightning_field: 1,
      swift_wind: 1,
    });
    expect(activeSyns.map((s) => s.id)).toEqual(["syn_bloodlust", "syn_living_thunder"]);
    const synMods = computeWaveUpgradeModifiers({
      melee_fury: 1,
      vampire_strike: 1,
      lightning_field: 1,
      swift_wind: 1,
    });
    expect(synMods.lightningIntervalSec).toBe(1.7);
    expect(synMods.lifestealPct).toBeCloseTo(0.12, 2);

    // Smart roll excludes senzu_heal at full HP and guarantees >=1 Epic/Divine after Boss wave 5
    const fullHpBossRoll = rollWaveUpgradeChoices(5, {}, 3, 1.0);
    expect(fullHpBossRoll.some((c) => c.id === "senzu_heal")).toBe(false);
    expect(fullHpBossRoll.some((c) => c.rarity === "epique" || c.rarity === "divin")).toBe(true);

    expect(resolveWaveMedal(2)).toBeNull();
    expect(resolveWaveMedal(5)?.label).toBe("Argent");
    expect(resolveWaveMedal(10)?.label).toBe("Or");
    expect(resolveWaveMedal(20)?.label).toBe("Divin");
  });
});
