// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/current-user-cache";
import { ensureBotUserRow, notifyBotProfileSync } from "@/lib/profile-card-studio-db";
import {
  ACHIEVEMENTS_CATALOG,
  ARENA_MAPS,
  BATTLE_PASS_PREMIUM_PRICE,
  BATTLE_PASS_TIERS,
  BOSS_BY_ID,
  BR_MINION_REWARD_XP,
  BR_MINION_REWARD_ZENI,
  BR_WORLD_BOSS_REWARD_PASS_XP,
  BR_WORLD_BOSS_REWARD_XP,
  BR_WORLD_BOSS_REWARD_ZENI,
  COSMETIC_BY_ID,
  COSMETIC_CATALOG,
  DAILY_LOGIN_REWARD,
  DEFAULT_APPEARANCE,
  DEFAULT_BASE_COSMETIC_IDS,
  DEFAULT_CUSTOM_AIS,
  DEFAULT_LOADOUT,
  DEFAULT_TRANSFORMATION,
  MAX_EVOLUTION_RANK,
  PASSIVE_SKILLS,
  PVP_LOSS_NET_DELTA,
  PVP_STAKE,
  PVP_WIN_NET_DELTA,
  STARTING_ZENI,
  TORI_KYO_MIN_LEVEL,
  TOURNAMENT_ROUNDS,
  WEAPON_ORDER,
  battleRoyaleKillReward,
  buildDailyQuests,
  buildDailyShopOffers,
  computeAchievements,
  computeBattlePassState,
  computeStats,
  effectiveCosmeticPrice,
  emptyWeaponMastery,
  evolutionMinLevel,
  evolutionUpgradeCost,
  getBrServerWorldClock,
  mergeArenaMaps,
  sanitizeAppearance,
  sanitizeArenaMap,
  sanitizeClanTag,
  sanitizeCustomAi,
  sanitizeLoadout,
  sanitizeTransformation,
  sanitizeWeaponMastery,
  skillPointPurchaseCost,
  xpRequiredForLevel,
} from "./catalog";
import { getAdminLiveConfig, getPlayerV10State } from "./db-v10";
import type {
  ArenaMapDef,
  BrServerRoomSnapshot,
  CustomAiFighterDef,
  DragonPixelPromoCode,
  GameMode,
  LeaderboardRow,
  MapId,
  PassiveSkillId,
  RyokiProfile,
  SkillSlotId,
  UnlockableWeaponId,
  WeaponId,
} from "./types";

export interface RyokiActor {
  userId: string;
  discordId: string | null;
  username: string;
  avatar: string | null;
  isAdmin: boolean;
}

export function actorFromSession(session: CurrentUser | null): RyokiActor | null {
  if (!session) return null;
  const discordId = session.discordId?.trim() || null;
  const userId = discordId ? `d:${discordId}` : `u:${session.sessionUserId}`;
  const username =
    session.user?.username?.trim() || session.sessionUserId.slice(0, 12) || "Guerrier";
  return {
    userId,
    discordId,
    username,
    avatar: session.user?.avatar ?? null,
    isAdmin: Boolean(session.user?.roleAdmin),
  };
}

function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as { rows: unknown }).rows)
  ) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw !== null && raw !== undefined ? (raw as T) : fallback;
}

export function todayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

let schemaReady: Promise<void> | null = null;

export async function ensureRyokiArenaSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.ryoki_arena_profiles (
          user_id TEXT PRIMARY KEY,
          discord_id TEXT,
          username TEXT NOT NULL,
          avatar TEXT,
          ryoki INTEGER NOT NULL DEFAULT 100,
          level INTEGER NOT NULL DEFAULT 1,
          xp INTEGER NOT NULL DEFAULT 0,
          skill_points INTEGER NOT NULL DEFAULT 1,
          skill_tree_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
          stat_hp_upgrades INTEGER NOT NULL DEFAULT 0,
          stat_force_upgrades INTEGER NOT NULL DEFAULT 0,
          stat_speed_upgrades INTEGER NOT NULL DEFAULT 0,
          stat_ki_upgrades INTEGER NOT NULL DEFAULT 0,
          stat_competence_level INTEGER NOT NULL DEFAULT 1,
          tori_kyo_level INTEGER NOT NULL DEFAULT 0,
          evolution_rank INTEGER NOT NULL DEFAULT 0,
          passive_combo_level INTEGER NOT NULL DEFAULT 0,
          passive_ki_regen_level INTEGER NOT NULL DEFAULT 0,
          passive_parry_level INTEGER NOT NULL DEFAULT 0,
          clan_tag TEXT NOT NULL DEFAULT '',
          loadout JSONB NOT NULL DEFAULT '{"special1":"ki_volley","special2":"rift_wave","ultimate":"hyper_beam"}'::jsonb,
          daily_quests_state JSONB NOT NULL DEFAULT '{}'::jsonb,
          boss_wins INTEGER NOT NULL DEFAULT 0,
          weapon_mastery JSONB NOT NULL DEFAULT '{"epee":0,"katana":0,"pistolet":0,"faux":0,"lance":0,"gants":0}'::jsonb,
          equipped_weapon TEXT NOT NULL DEFAULT 'none',
          owned_cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
          appearance JSONB NOT NULL DEFAULT '{}'::jsonb,
          transformation JSONB NOT NULL DEFAULT '{}'::jsonb,
          daily_shop_claims JSONB NOT NULL DEFAULT '[]'::jsonb,
          pass_xp INTEGER NOT NULL DEFAULT 0,
          pass_premium BOOLEAN NOT NULL DEFAULT FALSE,
          pass_claimed_free JSONB NOT NULL DEFAULT '[]'::jsonb,
          pass_claimed_premium JSONB NOT NULL DEFAULT '[]'::jsonb,
          pvp_wins INTEGER NOT NULL DEFAULT 0,
          pvp_losses INTEGER NOT NULL DEFAULT 0,
          br_kills INTEGER NOT NULL DEFAULT 0,
          br_best_streak INTEGER NOT NULL DEFAULT 0,
          last_daily_reward_date TEXT,
          total_skill_points_bought INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(sql`
        ALTER TABLE public.ryoki_arena_profiles
          ADD COLUMN IF NOT EXISTS evolution_rank INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS passive_combo_level INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS passive_ki_regen_level INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS passive_parry_level INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS daily_shop_claims JSONB NOT NULL DEFAULT '[]'::jsonb,
          ADD COLUMN IF NOT EXISTS pass_xp INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS pass_premium BOOLEAN NOT NULL DEFAULT FALSE,
          ADD COLUMN IF NOT EXISTS pass_claimed_free JSONB NOT NULL DEFAULT '[]'::jsonb,
          ADD COLUMN IF NOT EXISTS pass_claimed_premium JSONB NOT NULL DEFAULT '[]'::jsonb,
          ADD COLUMN IF NOT EXISTS clan_tag TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS loadout JSONB NOT NULL DEFAULT '{"special1":"ki_volley","special2":"rift_wave","ultimate":"hyper_beam","assistId":"neff"}'::jsonb,
          ADD COLUMN IF NOT EXISTS daily_quests_state JSONB NOT NULL DEFAULT '{}'::jsonb,
          ADD COLUMN IF NOT EXISTS boss_wins INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS tournament_wins INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS best_combo INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS total_parries INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS claimed_achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
          ADD COLUMN IF NOT EXISTS equipped_title TEXT NOT NULL DEFAULT ''
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.ryoki_arena_matches (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES public.ryoki_arena_profiles(user_id) ON DELETE CASCADE,
          mode TEXT NOT NULL,
          result TEXT NOT NULL,
          ryoki_delta INTEGER NOT NULL,
          streak INTEGER NOT NULL DEFAULT 0,
          opponent_name TEXT,
          map_id TEXT NOT NULL,
          xp_gained INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.ryoki_arena_br_presence (
          user_id TEXT PRIMARY KEY,
          username TEXT NOT NULL,
          clan_tag TEXT NOT NULL DEFAULT '',
          map_id TEXT NOT NULL,
          last_seen TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.ryoki_arena_admin_config (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.ryoki_arena_promo_codes (
          code TEXT PRIMARY KEY,
          label TEXT NOT NULL DEFAULT '',
          reward_zeni INTEGER NOT NULL DEFAULT 0,
          reward_skill_points INTEGER NOT NULL DEFAULT 0,
          reward_pass_xp INTEGER NOT NULL DEFAULT 0,
          reward_cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
          max_uses INTEGER,
          uses_count INTEGER NOT NULL DEFAULT 0,
          active BOOLEAN NOT NULL DEFAULT TRUE,
          expires_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.ryoki_arena_promo_redemptions (
          code TEXT NOT NULL REFERENCES public.ryoki_arena_promo_codes(code) ON DELETE CASCADE,
          user_id TEXT NOT NULL,
          redeemed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (code, user_id)
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.ryoki_arena_admin_maps (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.ryoki_arena_admin_ais (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  await schemaReady;
}

/**
 * Authoritative Zeni wallet backed by `bot.users.zeni` (the Discord/site leveling system)
 * for Discord-linked accounts, with graceful fallback to local profile balance otherwise.
 */
async function readAuthoritativeZeni(
  actor: RyokiActor,
  localFallback: number,
): Promise<{ zeni: number; linked: boolean }> {
  if (!actor.discordId) {
    return { zeni: Math.max(0, Math.floor(localFallback)), linked: false };
  }
  try {
    await ensureBotUserRow(actor.discordId, actor.username);
    const res = await db.execute(sql`
      SELECT zeni, clock_timestamp() AS _fresh
      FROM bot.users
      WHERE id = ${actor.discordId}
      LIMIT 1
    `);
    const row = rowsOf<{ zeni?: number | string | null }>(res)[0];
    if (row) {
      const z = Math.max(0, Math.floor(Number(row.zeni) || 0));
      return { zeni: z, linked: true };
    }
  } catch {
    // Fall back to local column if bot schema is unavailable in isolated test DB
  }
  return { zeni: Math.max(0, Math.floor(localFallback)), linked: false };
}

async function adjustZeni(
  actor: RyokiActor,
  delta: number,
  reason: string,
): Promise<{ ok: true; zeni: number } | { ok: false; error: "insufficient_zeni" }> {
  if (delta === 0) {
    const cur = await readAuthoritativeZeni(actor, 0);
    return { ok: true, zeni: cur.zeni };
  }

  if (actor.discordId) {
    try {
      await ensureBotUserRow(actor.discordId, actor.username);
      const nowMs = Date.now();
      if (delta < 0) {
        const cost = Math.abs(delta);
        const deb = await db.execute(sql`
          UPDATE bot.users
          SET zeni = zeni - ${cost},
              updated_at = GREATEST(COALESCE(updated_at, 0) + 1, ${nowMs})
          WHERE id = ${actor.discordId} AND COALESCE(zeni, 0) >= ${cost}
          RETURNING zeni
        `);
        const row = rowsOf<{ zeni?: number | string }>(deb)[0];
        if (!row) return { ok: false, error: "insufficient_zeni" };
        const nextZeni = Math.max(0, Math.floor(Number(row.zeni) || 0));
        await db.execute(sql`
          UPDATE public.ryoki_arena_profiles
          SET ryoki = ${nextZeni}, updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ${actor.userId}
        `);
        await notifyBotProfileSync(actor.discordId, `dragon_pixel:${reason}`);
        return { ok: true, zeni: nextZeni };
      }
      const cred = await db.execute(sql`
        UPDATE bot.users
        SET zeni = COALESCE(zeni, 0) + ${delta},
            updated_at = GREATEST(COALESCE(updated_at, 0) + 1, ${nowMs})
        WHERE id = ${actor.discordId}
        RETURNING zeni
      `);
      const row = rowsOf<{ zeni?: number | string }>(cred)[0];
      const nextZeni = Math.max(0, Math.floor(Number(row?.zeni) || 0));
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles
        SET ryoki = ${nextZeni}, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
      await notifyBotProfileSync(actor.discordId, `dragon_pixel:${reason}`);
      return { ok: true, zeni: nextZeni };
    } catch {
      // Fallback to local wallet
    }
  }

  // Local wallet fallback for non-Discord sessions
  if (delta < 0) {
    const cost = Math.abs(delta);
    const deb = await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET ryoki = ryoki - ${cost}, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId} AND ryoki >= ${cost}
      RETURNING ryoki
    `);
    const row = rowsOf<{ ryoki?: number }>(deb)[0];
    if (!row) return { ok: false, error: "insufficient_zeni" };
    return { ok: true, zeni: Math.max(0, Number(row.ryoki) || 0) };
  }
  const cred = await db.execute(sql`
    UPDATE public.ryoki_arena_profiles
    SET ryoki = ryoki + ${delta}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
    RETURNING ryoki
  `);
  const row = rowsOf<{ ryoki?: number }>(cred)[0];
  return { ok: true, zeni: Math.max(0, Number(row?.ryoki) || 0) };
}

interface RawProfileRow {
  user_id: string;
  discord_id: string | null;
  username: string;
  avatar: string | null;
  ryoki: number;
  level: number;
  xp: number;
  skill_points: number;
  skill_tree_unlocked: boolean;
  stat_hp_upgrades: number;
  stat_force_upgrades: number;
  stat_speed_upgrades: number;
  stat_ki_upgrades: number;
  stat_competence_level: number;
  tori_kyo_level: number;
  evolution_rank?: number;
  passive_combo_level?: number;
  passive_ki_regen_level?: number;
  passive_parry_level?: number;
  clan_tag?: string;
  loadout?: unknown;
  daily_quests_state?: unknown;
  boss_wins?: number;
  tournament_wins?: number;
  best_combo?: number;
  total_parries?: number;
  claimed_achievements?: unknown;
  equipped_title?: string;
  weapon_mastery: unknown;
  equipped_weapon: string;
  owned_cosmetics: unknown;
  appearance: unknown;
  transformation: unknown;
  daily_shop_claims?: unknown;
  pass_xp?: number;
  pass_premium?: boolean;
  pass_claimed_free?: unknown;
  pass_claimed_premium?: unknown;
  pvp_wins: number;
  pvp_losses: number;
  br_kills: number;
  br_best_streak: number;
  last_daily_reward_date: string | null;
  total_skill_points_bought: number;
}

function mapRowToProfile(
  row: RawProfileRow,
  zeniBalance: number,
  zeniLinkedToBot: boolean,
  baseCosmeticIds: readonly string[],
  isAdmin: boolean,
  dailyRewardJustClaimed = false,
): RyokiProfile {
  const today = todayUtcKey();
  const dbOwnedCosmetics = parseJson<string[]>(row.owned_cosmetics, []).filter(
    (x) => typeof x === "string",
  );
  // Admin accounts automatically own every cosmetic item & unlock every weapon for full QA testing
  const ownedCosmetics = isAdmin
    ? COSMETIC_CATALOG.map((c) => c.id)
    : dbOwnedCosmetics;
  const dailyClaims = parseJson<string[]>(row.daily_shop_claims, []).filter(
    (x) => typeof x === "string" && x.startsWith(`daily:${today}:`),
  );
  const questsRaw = parseJson<Record<string, { progress?: number; claimed?: boolean }>>(
    row.daily_quests_state,
    {},
  );
  const claimedFree = parseJson<number[]>(row.pass_claimed_free, []).filter(
    (n) => typeof n === "number" && Number.isFinite(n),
  );
  const claimedPremium = parseJson<number[]>(row.pass_claimed_premium, []).filter(
    (n) => typeof n === "number" && Number.isFinite(n),
  );
  const rawMastery = sanitizeWeaponMastery(parseJson(row.weapon_mastery, emptyWeaponMastery()));
  const weaponMastery = isAdmin
    ? {
        epee: Math.max(1, rawMastery.epee),
        katana: Math.max(1, rawMastery.katana),
        pistolet: Math.max(1, rawMastery.pistolet),
        faux: Math.max(1, rawMastery.faux),
        lance: Math.max(1, rawMastery.lance),
        gants: Math.max(1, rawMastery.gants),
      }
    : rawMastery;
  const equippedWeapon =
    row.equipped_weapon === "none" ||
    WEAPON_ORDER.includes(row.equipped_weapon as UnlockableWeaponId)
      ? (row.equipped_weapon as WeaponId)
      : "none";
  const appearance = sanitizeAppearance(
    parseJson(row.appearance, DEFAULT_APPEARANCE),
    ownedCosmetics,
    row.username,
    baseCosmeticIds,
  );
  const transformation = sanitizeTransformation(
    parseJson(row.transformation, DEFAULT_TRANSFORMATION),
    ownedCosmetics,
    baseCosmeticIds,
  );

  const level = Math.max(1, Number(row.level) || 1);
  const statHpUpgrades = Math.max(0, Number(row.stat_hp_upgrades) || 0);
  const statForceUpgrades = Math.max(0, Number(row.stat_force_upgrades) || 0);
  const statSpeedUpgrades = Math.max(0, Number(row.stat_speed_upgrades) || 0);
  const statKiUpgrades = Math.max(0, Number(row.stat_ki_upgrades) || 0);
  const statCompetenceLevel = Math.max(1, Number(row.stat_competence_level) || 1);
  const toriKyoLevel = Math.max(0, Number(row.tori_kyo_level) || 0);
  const evolutionRank = Math.max(0, Math.min(MAX_EVOLUTION_RANK, Number(row.evolution_rank) || 0));
  const passiveComboLevel = Math.max(0, Number(row.passive_combo_level) || 0);
  const passiveKiRegenLevel = Math.max(0, Number(row.passive_ki_regen_level) || 0);
  const passiveParryLevel = Math.max(0, Number(row.passive_parry_level) || 0);
  const totalSkillPointsBought = Math.max(0, Number(row.total_skill_points_bought) || 0);
  const pvpWins = Math.max(0, Number(row.pvp_wins) || 0);
  const pvpLosses = Math.max(0, Number(row.pvp_losses) || 0);
  const brKills = Math.max(0, Number(row.br_kills) || 0);
  const brBestStreak = Math.max(0, Number(row.br_best_streak) || 0);
  const bossWins = Math.max(0, Number(row.boss_wins) || 0);
  const tournamentWins = Math.max(0, Number(row.tournament_wins) || 0);
  const bestCombo = Math.max(0, Number(row.best_combo) || 0);
  const totalParries = Math.max(0, Number(row.total_parries) || 0);
  const claimedAchievements = parseJson<string[]>(row.claimed_achievements, []).filter(
    (x) => typeof x === "string",
  );
  const achState = computeAchievements({
    pvpWins,
    brKills,
    brBestStreak,
    bossWins,
    tournamentWins,
    bestCombo,
    totalParries,
    ownedCosmeticsCount: ownedCosmetics.length,
    evolutionRank,
    level,
    claimedIds: claimedAchievements,
  });
  const unlockedTitles = new Set(
    achState.list.filter((a) => a.claimed).map((a) => a.rewardTitle),
  );
  const rawTitle = typeof row.equipped_title === "string" ? row.equipped_title.trim() : "";
  const equippedTitle = rawTitle && unlockedTitles.has(rawTitle) ? rawTitle : "";

  return {
    userId: row.user_id,
    discordId: row.discord_id,
    username: row.username,
    avatar: row.avatar,
    isAdmin,
    baseCosmeticIds: [...baseCosmeticIds],
    zeni: zeniBalance,
    ryoki: zeniBalance,
    zeniLinkedToBot,
    clanTag: sanitizeClanTag(row.clan_tag),
    loadout: sanitizeLoadout(parseJson(row.loadout, DEFAULT_LOADOUT)),
    level,
    xp: Math.max(0, Number(row.xp) || 0),
    xpForNextLevel: xpRequiredForLevel(level),
    skillPoints: Math.max(0, Number(row.skill_points) || 0),
    skillTreeUnlocked: isAdmin || Boolean(row.skill_tree_unlocked),
    statHpUpgrades,
    statForceUpgrades,
    statSpeedUpgrades,
    statKiUpgrades,
    statCompetenceLevel,
    toriKyoLevel,
    evolutionRank,
    nextEvolutionCost: evolutionUpgradeCost(evolutionRank),
    nextEvolutionMinLevel: evolutionMinLevel(evolutionRank),
    passiveComboLevel,
    passiveKiRegenLevel,
    passiveParryLevel,
    weaponMastery,
    equippedWeapon,
    ownedCosmetics,
    appearance,
    transformation,
    pvpWins,
    pvpLosses,
    brKills,
    brBestStreak,
    bossWins,
    tournamentWins,
    bestCombo,
    totalParries,
    equippedTitle,
    achievements: achState.list,
    claimableAchievements: achState.claimableCount,
    lastDailyRewardDate: row.last_daily_reward_date,
    totalSkillPointsBought,
    dailyRewardJustClaimed,
    nextSkillPointCost: skillPointPurchaseCost(totalSkillPointsBought),
    dailyShopDate: today,
    dailyShopOffers: buildDailyShopOffers(today, ownedCosmetics, dailyClaims, baseCosmeticIds),
    dailyQuests: buildDailyQuests(today, questsRaw),
    battlePass: computeBattlePassState({
      xp: Math.max(0, Number(row.pass_xp) || 0),
      premiumUnlocked: Boolean(row.pass_premium),
      claimedFree,
      claimedPremium,
    }),
    stats: computeStats({
      statHpUpgrades,
      statForceUpgrades,
      statSpeedUpgrades,
      statKiUpgrades,
      statCompetenceLevel,
      toriKyoLevel,
      evolutionRank,
      passiveComboLevel,
      passiveKiRegenLevel,
      passiveParryLevel,
    }),
  };
}

export async function getOrCreateProfile(actor: RyokiActor): Promise<RyokiProfile> {
  await ensureRyokiArenaSchema();
  const today = todayUtcKey();

  const existingRes = await db.execute(sql`
    SELECT *, clock_timestamp() AS _fresh FROM public.ryoki_arena_profiles
    WHERE user_id = ${actor.userId}
    LIMIT 1
  `);
  let row = rowsOf<RawProfileRow>(existingRes)[0];
  let dailyClaimed = false;

  if (!row) {
    const initialAppearance = JSON.stringify({
      ...DEFAULT_APPEARANCE,
      fighterName: actor.username.slice(0, 22),
    });
    const initialTransform = JSON.stringify(DEFAULT_TRANSFORMATION);
    const insertedRes = await db.execute(sql`
      INSERT INTO public.ryoki_arena_profiles (
        user_id, discord_id, username, avatar,
        ryoki, level, xp, skill_points, skill_tree_unlocked,
        pass_xp, appearance, transformation, last_daily_reward_date
      ) VALUES (
        ${actor.userId}, ${actor.discordId}, ${actor.username}, ${actor.avatar},
        ${STARTING_ZENI}, 1, 0, 1, FALSE,
        80, ${initialAppearance}::jsonb, ${initialTransform}::jsonb, ${today}
      )
      ON CONFLICT (user_id) DO UPDATE
      SET username = EXCLUDED.username, avatar = EXCLUDED.avatar, updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `);
    row = rowsOf<RawProfileRow>(insertedRes)[0];
  } else if (row.last_daily_reward_date !== today) {
    await adjustZeni(actor, DAILY_LOGIN_REWARD, "daily_login");
    const updatedRes = await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET
        pass_xp = pass_xp + 80,
        last_daily_reward_date = ${today},
        username = ${actor.username},
        avatar = ${actor.avatar},
        updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
      RETURNING *
    `);
    row = rowsOf<RawProfileRow>(updatedRes)[0] ?? row;
    dailyClaimed = true;
  } else if (row.username !== actor.username || row.avatar !== actor.avatar) {
    const updatedRes = await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET username = ${actor.username}, avatar = ${actor.avatar}, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
      RETURNING *
    `);
    row = rowsOf<RawProfileRow>(updatedRes)[0] ?? row;
  }

  if (!row) {
    const freshRes = await db.execute(sql`
      SELECT *, clock_timestamp() AS _fresh FROM public.ryoki_arena_profiles
      WHERE user_id = ${actor.userId}
      LIMIT 1
    `);
    row = rowsOf<RawProfileRow>(freshRes)[0];
  }
  if (!row) {
    throw new Error("profile_not_found_after_upsert");
  }

  const [wallet, baseCosmeticIds, customMaps, customAis, v10, liveConfig] = await Promise.all([
    readAuthoritativeZeni(actor, Number(row.ryoki) || 0),
    getAdminBaseCosmeticIds(),
    listAdminMaps(),
    listAdminAis(),
    getPlayerV10State(actor.userId),
    getAdminLiveConfig(),
  ]);
  const prof = mapRowToProfile(
    row,
    wallet.zeni,
    wallet.linked,
    baseCosmeticIds,
    actor.isAdmin,
    dailyClaimed,
  );
  prof.customMaps = mergeArenaMaps(customMaps);
  prof.customAis = customAis;
  prof.v10 = v10;
  prof.liveConfig = liveConfig;
  return prof;
}

export async function saveCustomization(
  actor: RyokiActor,
  appearanceInput: unknown,
  transformationInput: unknown,
  extras?: { clanTag?: unknown; loadout?: unknown },
): Promise<RyokiProfile> {
  const profile = await getOrCreateProfile(actor);
  const appearance = sanitizeAppearance(
    appearanceInput,
    profile.ownedCosmetics,
    profile.username,
    profile.baseCosmeticIds,
  );
  const transformation = sanitizeTransformation(
    transformationInput,
    profile.ownedCosmetics,
    profile.baseCosmeticIds,
  );
  const clanTag =
    extras && "clanTag" in extras ? sanitizeClanTag(extras.clanTag) : profile.clanTag;
  const loadout =
    extras && "loadout" in extras ? sanitizeLoadout(extras.loadout) : profile.loadout;

  await db.execute(sql`
    UPDATE public.ryoki_arena_profiles
    SET
      appearance = ${JSON.stringify(appearance)}::jsonb,
      transformation = ${JSON.stringify(transformation)}::jsonb,
      clan_tag = ${clanTag},
      loadout = ${JSON.stringify(loadout)}::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  return getOrCreateProfile(actor);
}

export async function buyCosmeticOrSkillPoint(
  actor: RyokiActor,
  payload:
    | { kind: "cosmetic"; itemId: string }
    | { kind: "skill_point" }
    | { kind: "daily_offer"; offerId: string },
): Promise<{ ok: true; profile: RyokiProfile } | { ok: false; error: string; status: number }> {
  const profile = await getOrCreateProfile(actor);

  if (payload.kind === "skill_point") {
    const cost = profile.nextSkillPointCost;
    const deb = await adjustZeni(actor, -cost, "buy_skill_point");
    if (!deb.ok) return { ok: false, error: "insufficient_zeni", status: 400 };
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET
        skill_points = skill_points + 1,
        total_skill_points_bought = total_skill_points_bought + 1,
        updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
    return { ok: true, profile: await getOrCreateProfile(actor) };
  }

  if (payload.kind === "daily_offer") {
    const offer = profile.dailyShopOffers.find((o) => o.offerId === payload.offerId);
    if (!offer) return { ok: false, error: "invalid_daily_offer", status: 400 };
    if (offer.purchased) return { ok: false, error: "already_purchased_today", status: 409 };
    const deb = await adjustZeni(actor, -offer.price, `daily:${offer.kind}`);
    if (!deb.ok) return { ok: false, error: "insufficient_zeni", status: 400 };

    const today = profile.dailyShopDate;
    const rawRes = await db.execute(sql`
      SELECT daily_shop_claims, clock_timestamp() AS _fresh
      FROM public.ryoki_arena_profiles
      WHERE user_id = ${actor.userId}
      LIMIT 1
    `);
    const existingClaims = parseJson<string[]>(
      rowsOf<{ daily_shop_claims?: unknown }>(rawRes)[0]?.daily_shop_claims,
      [],
    ).filter((c) => typeof c === "string" && c.startsWith(`daily:${today}:`));

    const nextClaims = [...new Set([...existingClaims, offer.offerId])];

    if (offer.kind === "cosmetic" && offer.itemId) {
      const updatedOwned = [...new Set([...profile.ownedCosmetics, offer.itemId])];
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles
        SET
          owned_cosmetics = ${JSON.stringify(updatedOwned)}::jsonb,
          daily_shop_claims = ${JSON.stringify(nextClaims)}::jsonb,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
    } else if (offer.kind === "skill_point_pack") {
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles
        SET
          skill_points = skill_points + 2,
          daily_shop_claims = ${JSON.stringify(nextClaims)}::jsonb,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
    } else if (offer.kind === "pass_xp_pack") {
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles
        SET
          pass_xp = pass_xp + 300,
          daily_shop_claims = ${JSON.stringify(nextClaims)}::jsonb,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
    }
    return { ok: true, profile: await getOrCreateProfile(actor) };
  }

  const item = COSMETIC_BY_ID.get(payload.itemId);
  if (!item) return { ok: false, error: "invalid_item", status: 400 };
  const baseSet = new Set(profile.baseCosmeticIds);
  if (baseSet.has(item.id) || profile.ownedCosmetics.includes(item.id)) {
    return { ok: false, error: "already_owned", status: 409 };
  }
  const basePrice = effectiveCosmeticPrice(item, baseSet);
  const isFlashSale = Boolean(
    profile.liveConfig?.flashSaleItemIds?.includes(item.id) && basePrice > 0,
  );
  const flashPct = Math.max(0, Math.min(90, Number(profile.liveConfig?.flashSaleDiscountPct) || 0));
  const price = isFlashSale
    ? Math.max(10, Math.round((basePrice * (100 - flashPct)) / 100))
    : basePrice;
  const deb = await adjustZeni(actor, -price, `buy:${item.id}`);
  if (!deb.ok) return { ok: false, error: "insufficient_zeni", status: 400 };

  const updatedOwned = [...profile.ownedCosmetics, item.id];
  await db.execute(sql`
    UPDATE public.ryoki_arena_profiles
    SET
      owned_cosmetics = ${JSON.stringify(updatedOwned)}::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  return { ok: true, profile: await getOrCreateProfile(actor) };
}

export async function applySkillTreeAction(
  actor: RyokiActor,
  body:
    | { action: "unlock_tree" }
    | { action: "upgrade"; slot: SkillSlotId; weaponId?: UnlockableWeaponId }
    | { action: "equip_weapon"; weaponId: WeaponId }
    | { action: "upgrade_passive"; passiveId: PassiveSkillId }
    | { action: "evolve_character" },
): Promise<{ ok: true; profile: RyokiProfile } | { ok: false; error: string; status: number }> {
  const profile = await getOrCreateProfile(actor);

  if (body.action === "evolve_character") {
    if (profile.evolutionRank >= MAX_EVOLUTION_RANK) {
      return { ok: false, error: "max_evolution_reached", status: 409 };
    }
    if (profile.level < profile.nextEvolutionMinLevel) {
      return { ok: false, error: "evolution_level_required", status: 400 };
    }
    const deb = await adjustZeni(actor, -profile.nextEvolutionCost, "evolve_character");
    if (!deb.ok) return { ok: false, error: "insufficient_zeni", status: 400 };

    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET
        evolution_rank = evolution_rank + 1,
        skill_points = skill_points + 1,
        pass_xp = pass_xp + 75,
        updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
    return { ok: true, profile: await getOrCreateProfile(actor) };
  }

  if (body.action === "equip_weapon") {
    if (body.weaponId !== "none") {
      if (!WEAPON_ORDER.includes(body.weaponId)) {
        return { ok: false, error: "invalid_weapon", status: 400 };
      }
      if ((profile.weaponMastery[body.weaponId] ?? 0) < 1) {
        return { ok: false, error: "weapon_locked", status: 400 };
      }
    }
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET equipped_weapon = ${body.weaponId}, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
    return { ok: true, profile: await getOrCreateProfile(actor) };
  }

  if (body.action === "unlock_tree") {
    if (profile.skillTreeUnlocked) {
      return { ok: false, error: "already_unlocked", status: 409 };
    }
    if (profile.skillPoints < 1) {
      return { ok: false, error: "insufficient_skill_points", status: 400 };
    }
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET
        skill_points = skill_points - 1,
        skill_tree_unlocked = TRUE,
        updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
    return { ok: true, profile: await getOrCreateProfile(actor) };
  }

  if (!profile.skillTreeUnlocked) {
    return { ok: false, error: "tree_locked", status: 400 };
  }
  if (profile.skillPoints < 1) {
    return { ok: false, error: "insufficient_skill_points", status: 400 };
  }

  if (body.action === "upgrade_passive") {
    const def = PASSIVE_SKILLS.find((p) => p.id === body.passiveId);
    if (!def) return { ok: false, error: "invalid_passive", status: 400 };
    if (body.passiveId === "combo_mastery") {
      if (profile.passiveComboLevel >= def.maxLevel) {
        return { ok: false, error: "max_passive_level", status: 409 };
      }
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles
        SET
          skill_points = skill_points - 1,
          passive_combo_level = passive_combo_level + 1,
          stat_competence_level = stat_competence_level + 1,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
    } else if (body.passiveId === "ki_regen") {
      if (profile.passiveKiRegenLevel >= def.maxLevel) {
        return { ok: false, error: "max_passive_level", status: 409 };
      }
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles
        SET
          skill_points = skill_points - 1,
          passive_ki_regen_level = passive_ki_regen_level + 1,
          stat_competence_level = stat_competence_level + 1,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
    } else if (body.passiveId === "perfect_parry") {
      if (profile.passiveParryLevel >= def.maxLevel) {
        return { ok: false, error: "max_passive_level", status: 409 };
      }
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles
        SET
          skill_points = skill_points - 1,
          passive_parry_level = passive_parry_level + 1,
          stat_competence_level = stat_competence_level + 1,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
    }
    return { ok: true, profile: await getOrCreateProfile(actor) };
  }

  if (body.slot === "hp") {
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET skill_points = skill_points - 1, stat_hp_upgrades = stat_hp_upgrades + 1,
          stat_competence_level = stat_competence_level + 1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  } else if (body.slot === "force") {
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET skill_points = skill_points - 1, stat_force_upgrades = stat_force_upgrades + 1,
          stat_competence_level = stat_competence_level + 1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  } else if (body.slot === "vitesse") {
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET skill_points = skill_points - 1, stat_speed_upgrades = stat_speed_upgrades + 1,
          stat_competence_level = stat_competence_level + 1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  } else if (body.slot === "ki") {
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET skill_points = skill_points - 1, stat_ki_upgrades = stat_ki_upgrades + 1,
          stat_competence_level = stat_competence_level + 1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  } else if (body.slot === "armes") {
    const chosen: UnlockableWeaponId =
      body.weaponId && WEAPON_ORDER.includes(body.weaponId)
        ? body.weaponId
        : WEAPON_ORDER.reduce((best, w) =>
            (profile.weaponMastery[w] ?? 0) < (profile.weaponMastery[best] ?? 0) ? w : best,
          );
    const nextMastery = {
      ...profile.weaponMastery,
      [chosen]: (profile.weaponMastery[chosen] ?? 0) + 1,
    };
    const nextEquipped = profile.equippedWeapon === "none" ? chosen : profile.equippedWeapon;
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET skill_points = skill_points - 1, weapon_mastery = ${JSON.stringify(nextMastery)}::jsonb,
          equipped_weapon = ${nextEquipped}, stat_competence_level = stat_competence_level + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  } else if (body.slot === "tori_kyo") {
    if (profile.level < TORI_KYO_MIN_LEVEL) {
      return { ok: false, error: "tori_kyo_level_required", status: 400 };
    }
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET skill_points = skill_points - 1, tori_kyo_level = tori_kyo_level + 1,
          stat_competence_level = stat_competence_level + 1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  } else {
    return { ok: false, error: "invalid_slot", status: 400 };
  }

  return { ok: true, profile: await getOrCreateProfile(actor) };
}

export async function applyBattlePassAction(
  actor: RyokiActor,
  body:
    | { action: "upgrade_premium" }
    | { action: "claim_tier"; tier: number; track: "free" | "premium" },
): Promise<
  | { ok: true; rewardSummary: string; profile: RyokiProfile }
  | { ok: false; error: string; status: number }
> {
  const profile = await getOrCreateProfile(actor);
  const bp = profile.battlePass;

  if (body.action === "upgrade_premium") {
    if (bp.premiumUnlocked) return { ok: false, error: "already_premium", status: 409 };
    const deb = await adjustZeni(actor, -BATTLE_PASS_PREMIUM_PRICE, "pass_premium");
    if (!deb.ok) return { ok: false, error: "insufficient_zeni", status: 400 };

    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET pass_premium = TRUE, pass_xp = pass_xp + 150, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
    return {
      ok: true,
      rewardSummary: "Pass Dragon Premium debloque (+1 Palier bonus !)",
      profile: await getOrCreateProfile(actor),
    };
  }

  const tierDef = BATTLE_PASS_TIERS.find((t) => t.tier === body.tier);
  if (!tierDef) return { ok: false, error: "invalid_tier", status: 400 };
  if (bp.tier < tierDef.tier) return { ok: false, error: "tier_not_reached", status: 400 };
  if (body.track === "premium" && !bp.premiumUnlocked) {
    return { ok: false, error: "premium_required", status: 403 };
  }

  const claimedList = body.track === "free" ? bp.claimedFree : bp.claimedPremium;
  if (claimedList.includes(tierDef.tier)) {
    return { ok: false, error: "already_claimed", status: 409 };
  }

  const reward = body.track === "free" ? tierDef.freeReward : tierDef.premiumReward;
  const nextClaimed = [...claimedList, tierDef.tier].sort((a, b) => a - b);

  let zeniAdd = 0;
  let spAdd = 0;
  const nextOwned = [...profile.ownedCosmetics];
  let summary = reward.label;

  if (reward.kind === "zeni") {
    zeniAdd = reward.amount ?? 50;
  } else if (reward.kind === "skill_points") {
    spAdd = reward.amount ?? 1;
  } else if (reward.kind === "cosmetic" && reward.itemId) {
    if (nextOwned.includes(reward.itemId)) {
      const item = COSMETIC_BY_ID.get(reward.itemId);
      zeniAdd = Math.max(50, Math.round((item?.price ?? 100) * 0.5));
      summary = `${reward.label} -> +${zeniAdd} Zeni`;
    } else {
      nextOwned.push(reward.itemId);
    }
  }

  if (zeniAdd > 0) {
    await adjustZeni(actor, zeniAdd, `pass_tier_${tierDef.tier}`);
  }

  if (body.track === "free") {
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET skill_points = skill_points + ${spAdd},
          owned_cosmetics = ${JSON.stringify(nextOwned)}::jsonb,
          pass_claimed_free = ${JSON.stringify(nextClaimed)}::jsonb,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  } else {
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET skill_points = skill_points + ${spAdd},
          owned_cosmetics = ${JSON.stringify(nextOwned)}::jsonb,
          pass_claimed_premium = ${JSON.stringify(nextClaimed)}::jsonb,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  }

  return { ok: true, rewardSummary: summary, profile: await getOrCreateProfile(actor) };
}

export async function claimDailyQuest(
  actor: RyokiActor,
  questId: string,
): Promise<
  | { ok: true; rewardZeni: number; rewardPassXp: number; rewardSummary: string; profile: RyokiProfile }
  | { ok: false; error: string; status: number }
> {
  const profile = await getOrCreateProfile(actor);
  const quest = profile.dailyQuests.find((q) => q.questId === questId);
  if (!quest) return { ok: false, error: "invalid_quest", status: 400 };
  if (quest.claimed) return { ok: false, error: "already_claimed", status: 409 };
  if (quest.progress < quest.target) return { ok: false, error: "quest_not_completed", status: 400 };

  await adjustZeni(actor, quest.rewardZeni, `quest:${quest.kind}`);

  const today = profile.dailyShopDate;
  const nextState: Record<string, { progress: number; claimed: boolean }> = {};
  for (const q of profile.dailyQuests) {
    if (q.questId.startsWith(`quest:${today}:`)) {
      nextState[q.questId] = {
        progress: q.progress,
        claimed: q.questId === quest.questId ? true : q.claimed,
      };
    }
  }

  await db.execute(sql`
    UPDATE public.ryoki_arena_profiles
    SET
      pass_xp = pass_xp + ${quest.rewardPassXp},
      daily_quests_state = ${JSON.stringify(nextState)}::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);

  return {
    ok: true,
    rewardZeni: quest.rewardZeni,
    rewardPassXp: quest.rewardPassXp,
    rewardSummary: `+${quest.rewardZeni} Zeni · +${quest.rewardPassXp} XP Pass`,
    profile: await getOrCreateProfile(actor),
  };
}

export async function applyAchievementAction(
  actor: RyokiActor,
  body:
    | { action: "claim"; achievementId: string }
    | { action: "equip_title"; title: string },
): Promise<
  | { ok: true; rewardSummary: string; profile: RyokiProfile }
  | { ok: false; error: string; status: number }
> {
  const profile = await getOrCreateProfile(actor);

  if (body.action === "equip_title") {
    const clean = body.title.trim();
    if (clean === "") {
      await db.execute(sql`
        UPDATE public.ryoki_arena_profiles
        SET equipped_title = '', updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
      return { ok: true, rewardSummary: "", profile: await getOrCreateProfile(actor) };
    }
    const hasTitle = profile.achievements.some((a) => a.claimed && a.rewardTitle === clean);
    if (!hasTitle) return { ok: false, error: "title_not_unlocked", status: 403 };
    await db.execute(sql`
      UPDATE public.ryoki_arena_profiles
      SET equipped_title = ${clean}, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
    return { ok: true, rewardSummary: clean, profile: await getOrCreateProfile(actor) };
  }

  const def = ACHIEVEMENTS_CATALOG.find((a) => a.id === body.achievementId);
  if (!def) return { ok: false, error: "invalid_achievement", status: 400 };
  const state = profile.achievements.find((a) => a.id === def.id);
  if (!state || !state.unlocked) return { ok: false, error: "achievement_locked", status: 400 };
  if (state.claimed) return { ok: false, error: "already_claimed", status: 409 };

  await adjustZeni(actor, def.rewardZeni, `achievement:${def.id}`);
  const claimedIds = profile.achievements.filter((a) => a.claimed).map((a) => a.id);
  claimedIds.push(def.id);
  const nextTitle = profile.equippedTitle || def.rewardTitle;

  await db.execute(sql`
    UPDATE public.ryoki_arena_profiles
    SET
      claimed_achievements = ${JSON.stringify(claimedIds)}::jsonb,
      equipped_title = ${nextTitle},
      updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);

  return {
    ok: true,
    rewardSummary: `+${def.rewardZeni} Zeni · Titre « ${def.rewardTitle} »`,
    profile: await getOrCreateProfile(actor),
  };
}

export async function settleMatch(
  actor: RyokiActor,
  body: {
    mode: GameMode;
    result: "win" | "loss" | "kill" | "minion_kill" | "world_boss_kill";
    streak?: number;
    opponentName?: string;
    mapId: MapId;
    bossId?: string;
    tournamentRound?: number;
    maxCombo?: number;
    perfectParries?: number;
  },
): Promise<
  | {
      ok: true;
      zeniDelta: number;
      ryokiDelta: number;
      xpGained: number;
      passXpGained: number;
      leveledUp: boolean;
      profile: RyokiProfile;
    }
  | { ok: false; error: string; status: number }
> {
  const profile = await getOrCreateProfile(actor);

  let zeniDelta = 0;
  let xpGained = 0;
  let passXpGained = 0;
  let pvpWinsDelta = 0;
  let pvpLossesDelta = 0;
  let brKillsDelta = 0;
  let bossWinsDelta = 0;
  let tournamentWinsDelta = 0;
  let nextBestStreak = profile.brBestStreak;
  let resultLabel = body.result;
  const streak = Math.max(1, Math.min(99, Math.floor(body.streak ?? 1)));

  if (body.mode === "pvp") {
    if (profile.zeni < PVP_STAKE) {
      return { ok: false, error: "bankrupt_until_tomorrow", status: 403 };
    }
    if (body.result === "win") {
      zeniDelta = PVP_WIN_NET_DELTA;
      xpGained = 60;
      passXpGained = 120;
      pvpWinsDelta = 1;
    } else {
      zeniDelta = PVP_LOSS_NET_DELTA;
      xpGained = 20;
      passXpGained = 45;
      pvpLossesDelta = 1;
      resultLabel = "loss";
    }
  } else if (body.mode === "battle_royale") {
    if (body.result === "minion_kill") {
      zeniDelta = BR_MINION_REWARD_ZENI;
      xpGained = BR_MINION_REWARD_XP;
      passXpGained = 20;
      brKillsDelta = 1;
    } else if (body.result === "world_boss_kill") {
      zeniDelta = BR_WORLD_BOSS_REWARD_ZENI;
      xpGained = BR_WORLD_BOSS_REWARD_XP;
      passXpGained = BR_WORLD_BOSS_REWARD_PASS_XP;
      brKillsDelta = 1;
      bossWinsDelta = 1;
    } else if (body.result === "kill") {
      zeniDelta = battleRoyaleKillReward(streak);
      xpGained = 30 + Math.min(streak * 5, 50);
      passXpGained = 35 + Math.min(streak * 5, 45);
      brKillsDelta = 1;
      if (streak > nextBestStreak) nextBestStreak = streak;
    } else {
      return { ok: false, error: "invalid_result", status: 400 };
    }
  } else if (body.mode === "boss_raid") {
    const boss = body.bossId ? BOSS_BY_ID.get(body.bossId) : undefined;
    if (body.result === "win") {
      zeniDelta = boss?.rewardZeni ?? 100;
      xpGained = 95;
      passXpGained = boss?.rewardPassXp ?? 130;
      bossWinsDelta = 1;
    } else {
      zeniDelta = 0;
      xpGained = 25;
      passXpGained = 40;
      resultLabel = "loss";
    }
  } else if (body.mode === "tournament") {
    const roundDef =
      TOURNAMENT_ROUNDS.find((r) => r.round === body.tournamentRound) ?? TOURNAMENT_ROUNDS[0]!;
    if (body.result === "win") {
      zeniDelta = roundDef.rewardZeni;
      xpGained = 55 + roundDef.round * 20;
      passXpGained = roundDef.rewardPassXp;
      if (roundDef.round === 4) tournamentWinsDelta = 1;
    } else {
      zeniDelta = 0;
      xpGained = 25;
      passXpGained = 35;
      resultLabel = "loss";
    }
  } else {
    // Training or local_2p
    xpGained = 15;
    passXpGained = 25;
    zeniDelta = 0;
  }

  if (zeniDelta !== 0) {
    await adjustZeni(actor, zeniDelta, `match_${body.mode}_${resultLabel}`);
  }

  // Update Daily Quests progress automatically
  const today = profile.dailyShopDate;
  const maxCombo = Math.max(0, Math.min(99, Math.floor(body.maxCombo ?? 0)));
  const parries = Math.max(0, Math.min(50, Math.floor(body.perfectParries ?? 0)));
  const nextQuests: Record<string, { progress: number; claimed: boolean }> = {};
  for (const q of profile.dailyQuests) {
    if (!q.questId.startsWith(`quest:${today}:`)) continue;
    let prog = q.progress;
    if (q.kind === "pvp_wins" && pvpWinsDelta > 0) prog += pvpWinsDelta;
    else if (q.kind === "br_kills" && brKillsDelta > 0) prog += brKillsDelta;
    else if (q.kind === "boss_wins" && bossWinsDelta > 0) prog += bossWinsDelta;
    else if (q.kind === "perfect_parries" && parries > 0) prog += parries;
    else if (q.kind === "max_combo" && maxCombo > prog) prog = maxCombo;
    nextQuests[q.questId] = { progress: Math.min(q.target, prog), claimed: q.claimed };
  }

  let level = profile.level;
  let xp = profile.xp + xpGained;
  let gainedSkillPoints = 0;
  while (xp >= xpRequiredForLevel(level) && level < 999) {
    xp -= xpRequiredForLevel(level);
    level += 1;
    gainedSkillPoints += 1;
  }

  await db.execute(sql`
    UPDATE public.ryoki_arena_profiles
    SET
      level = ${level},
      xp = ${xp},
      pass_xp = pass_xp + ${passXpGained},
      skill_points = skill_points + ${gainedSkillPoints},
      pvp_wins = pvp_wins + ${pvpWinsDelta},
      pvp_losses = pvp_losses + ${pvpLossesDelta},
      br_kills = br_kills + ${brKillsDelta},
      br_best_streak = ${nextBestStreak},
      boss_wins = boss_wins + ${bossWinsDelta},
      tournament_wins = tournament_wins + ${tournamentWinsDelta},
      best_combo = GREATEST(best_combo, ${maxCombo}),
      total_parries = total_parries + ${parries},
      daily_quests_state = ${JSON.stringify(nextQuests)}::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);

  const matchId = crypto.randomUUID();
  const safeOpponent = (body.opponentName ?? "").trim().slice(0, 40) || null;
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_matches (
      id, user_id, mode, result, ryoki_delta, streak, opponent_name, map_id, xp_gained
    ) VALUES (
      ${matchId}, ${actor.userId}, ${body.mode}, ${resultLabel}, ${zeniDelta},
      ${body.mode === "battle_royale" ? streak : 0}, ${safeOpponent}, ${body.mapId}, ${xpGained}
    )
  `);

  return {
    ok: true,
    zeniDelta,
    ryokiDelta: zeniDelta,
    xpGained,
    passXpGained,
    leveledUp: gainedSkillPoints > 0,
    profile: await getOrCreateProfile(actor),
  };
}

export async function listBrServerRooms(): Promise<BrServerRoomSnapshot[]> {
  await ensureRyokiArenaSchema();
  await db.execute(sql`
    DELETE FROM public.ryoki_arena_br_presence
    WHERE last_seen < CURRENT_TIMESTAMP - INTERVAL '90 seconds'
  `);
  const res = await db.execute(sql`
    SELECT map_id, username, clan_tag, clock_timestamp() AS _fresh
    FROM public.ryoki_arena_br_presence
    WHERE last_seen >= CURRENT_TIMESTAMP - INTERVAL '90 seconds'
    ORDER BY last_seen DESC
  `);
  const rows = rowsOf<{ map_id: string; username: string; clan_tag?: string }>(res);
  const byMap = new Map<string, string[]>();
  for (const r of rows) {
    const label = r.clan_tag ? `[${r.clan_tag}] ${r.username}` : r.username;
    const list = byMap.get(r.map_id) ?? [];
    list.push(label);
    byMap.set(r.map_id, list);
  }

  const nowMs = Date.now();
  return ARENA_MAPS.map((m, idx) => {
    const fighters = byMap.get(m.id) ?? [];
    const clock = getBrServerWorldClock(idx, nowMs);
    return {
      serverId: clock.serverId,
      serverName: clock.serverName,
      region: "EU-FR",
      mapId: m.id,
      mapName: m.name,
      subtitle: m.subtitle,
      bgAssetUrl: m.bgAssetUrl,
      accentColor: m.accentColor,
      onlinePlayers: fighters.length,
      activeFighters: fighters.slice(0, 6),
      maxPlayers: m.maxPlayers,
      bossActive: clock.bossActive,
      activeBossName: clock.activeBossName,
      nextBossInSec: clock.nextBossInSec,
    };
  });
}

export async function heartbeatBrServer(
  actor: RyokiActor,
  mapId: MapId | null,
): Promise<BrServerRoomSnapshot[]> {
  await ensureRyokiArenaSchema();
  if (!mapId) {
    await db.execute(sql`
      DELETE FROM public.ryoki_arena_br_presence
      WHERE user_id = ${actor.userId}
    `);
    return listBrServerRooms();
  }
  const profRes = await db.execute(sql`
    SELECT clan_tag FROM public.ryoki_arena_profiles
    WHERE user_id = ${actor.userId}
    LIMIT 1
  `);
  const clanTag = sanitizeClanTag(rowsOf<{ clan_tag?: string }>(profRes)[0]?.clan_tag);
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_br_presence (user_id, username, clan_tag, map_id, last_seen)
    VALUES (${actor.userId}, ${actor.username}, ${clanTag}, ${mapId}, CURRENT_TIMESTAMP)
    ON CONFLICT (user_id) DO UPDATE
    SET username = EXCLUDED.username,
        clan_tag = EXCLUDED.clan_tag,
        map_id = EXCLUDED.map_id,
        last_seen = CURRENT_TIMESTAMP
  `);
  return listBrServerRooms();
}

export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  await ensureRyokiArenaSchema();
  const res = await db.execute(sql`
    SELECT p.username, p.clan_tag, p.equipped_title, p.avatar, p.level, p.evolution_rank,
           COALESCE(u.zeni, p.ryoki) AS live_zeni,
           p.pvp_wins, p.br_kills, p.br_best_streak, p.boss_wins, p.tournament_wins,
           clock_timestamp() AS _fresh
    FROM public.ryoki_arena_profiles p
    LEFT JOIN bot.users u ON p.discord_id IS NOT NULL AND u.id = p.discord_id
    ORDER BY p.tournament_wins DESC, p.pvp_wins DESC, p.boss_wins DESC, p.br_best_streak DESC, COALESCE(u.zeni, p.ryoki) DESC, p.level DESC
    LIMIT 25
  `);
  return rowsOf<{
    username: string;
    clan_tag?: string;
    equipped_title?: string;
    avatar: string | null;
    level: number;
    evolution_rank?: number;
    live_zeni: number | string;
    pvp_wins: number;
    br_kills: number;
    br_best_streak: number;
    boss_wins?: number;
    tournament_wins?: number;
  }>(res).map((r, i) => {
    const z = Math.max(0, Math.floor(Number(r.live_zeni) || 0));
    return {
      rank: i + 1,
      username: r.username,
      clanTag: sanitizeClanTag(r.clan_tag),
      equippedTitle: typeof r.equipped_title === "string" ? r.equipped_title : "",
      avatar: r.avatar,
      level: Number(r.level) || 1,
      evolutionRank: Number(r.evolution_rank) || 0,
      zeni: z,
      ryoki: z,
      pvpWins: Number(r.pvp_wins) || 0,
      brKills: Number(r.br_kills) || 0,
      brBestStreak: Number(r.br_best_streak) || 0,
      bossWins: Number(r.boss_wins) || 0,
      tournamentWins: Number(r.tournament_wins) || 0,
    };
  });
}

// ---------------------------------------------------------------------------
// Admin Studio: Base Items Configurator & Gift / Promo Codes
// ---------------------------------------------------------------------------

const ADMIN_BASE_ITEMS_KEY = "base_cosmetic_ids";

const REQUIRED_FREE_BASE_IDS = [
  "hair_bald",
  "hat_none",
  "head_none",
  "mask_none",
  "top_none",
  "overtop_none",
  "overall_none",
  "design_none",
  "belt_none",
  "bottom_none",
  "boots_none",
  "gloves_none",
  "back_none",
  "aura_ki",
  "ki_gold",
] as const;

function ensureRequiredBaseIds(ids: readonly string[]): string[] {
  const valid = [...new Set(ids.filter((id) => typeof id === "string" && COSMETIC_BY_ID.has(id)))];
  for (const required of REQUIRED_FREE_BASE_IDS) {
    if (!valid.includes(required) && COSMETIC_BY_ID.has(required)) {
      valid.push(required);
    }
  }
  return valid;
}

export async function getAdminBaseCosmeticIds(): Promise<string[]> {
  await ensureRyokiArenaSchema();
  try {
    const res = await db.execute(sql`
      SELECT value, clock_timestamp() AS _fresh
      FROM public.ryoki_arena_admin_config
      WHERE key = ${ADMIN_BASE_ITEMS_KEY}
      LIMIT 1
    `);
    const row = rowsOf<{ value?: unknown }>(res)[0];
    if (!row) return ensureRequiredBaseIds(DEFAULT_BASE_COSMETIC_IDS);
    const parsed = parseJson<unknown[]>(row.value, []);
    const valid = parsed.filter(
      (id): id is string => typeof id === "string" && COSMETIC_BY_ID.has(id),
    );
    return ensureRequiredBaseIds(valid.length > 0 ? valid : DEFAULT_BASE_COSMETIC_IDS);
  } catch {
    return ensureRequiredBaseIds(DEFAULT_BASE_COSMETIC_IDS);
  }
}

export async function saveAdminBaseCosmeticIds(ids: readonly string[]): Promise<string[]> {
  await ensureRyokiArenaSchema();
  const valid = ensureRequiredBaseIds(ids);
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_admin_config (key, value, updated_at)
    VALUES (${ADMIN_BASE_ITEMS_KEY}, ${JSON.stringify(valid)}::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
  `);
  return valid;
}

function normalizePromoCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
}

interface RawPromoCodeRow {
  code: string;
  label: string;
  reward_zeni: number;
  reward_skill_points: number;
  reward_pass_xp: number;
  reward_cosmetics: unknown;
  max_uses: number | null;
  uses_count: number;
  active: boolean;
  expires_at: string | Date | null;
  created_at: string | Date;
}

function mapPromoRow(r: RawPromoCodeRow): DragonPixelPromoCode {
  const cosmetics = parseJson<unknown[]>(r.reward_cosmetics, []).filter(
    (id): id is string => typeof id === "string" && COSMETIC_BY_ID.has(id),
  );
  return {
    code: r.code,
    label: r.label ?? "",
    rewardZeni: Math.max(0, Number(r.reward_zeni) || 0),
    rewardSkillPoints: Math.max(0, Number(r.reward_skill_points) || 0),
    rewardPassXp: Math.max(0, Number(r.reward_pass_xp) || 0),
    rewardCosmetics: cosmetics,
    maxUses: r.max_uses !== null && r.max_uses !== undefined ? Number(r.max_uses) : null,
    usesCount: Math.max(0, Number(r.uses_count) || 0),
    active: Boolean(r.active),
    expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
  };
}

export async function listPromoCodesAdmin(): Promise<DragonPixelPromoCode[]> {
  await ensureRyokiArenaSchema();
  const res = await db.execute(sql`
    SELECT *, clock_timestamp() AS _fresh
    FROM public.ryoki_arena_promo_codes
    ORDER BY created_at DESC
    LIMIT 200
  `);
  return rowsOf<RawPromoCodeRow>(res).map(mapPromoRow);
}

export async function upsertPromoCodeAdmin(input: {
  code: string;
  label?: string;
  rewardZeni?: number;
  rewardSkillPoints?: number;
  rewardPassXp?: number;
  rewardCosmetics?: string[];
  maxUses?: number | null;
  expiresAt?: string | null;
}): Promise<{ ok: true; promo: DragonPixelPromoCode } | { ok: false; error: string }> {
  await ensureRyokiArenaSchema();
  const code = normalizePromoCode(input.code ?? "");
  if (code.length < 3) return { ok: false, error: "invalid_code" };

  const label = (input.label ?? "").trim().slice(0, 80);
  const rewardZeni = Math.max(0, Math.min(1_000_000, Math.floor(Number(input.rewardZeni) || 0)));
  const rewardSkillPoints = Math.max(
    0,
    Math.min(200, Math.floor(Number(input.rewardSkillPoints) || 0)),
  );
  const rewardPassXp = Math.max(0, Math.min(50_000, Math.floor(Number(input.rewardPassXp) || 0)));
  const rewardCosmetics = [
    ...new Set(
      (Array.isArray(input.rewardCosmetics) ? input.rewardCosmetics : []).filter(
        (id): id is string => typeof id === "string" && COSMETIC_BY_ID.has(id),
      ),
    ),
  ];

  if (
    rewardZeni === 0 &&
    rewardSkillPoints === 0 &&
    rewardPassXp === 0 &&
    rewardCosmetics.length === 0
  ) {
    return { ok: false, error: "empty_rewards" };
  }

  const maxUsesRaw =
    input.maxUses !== null && input.maxUses !== undefined && Number(input.maxUses) > 0
      ? Math.floor(Number(input.maxUses))
      : null;

  let expiresIso: string | null = null;
  if (input.expiresAt && typeof input.expiresAt === "string" && input.expiresAt.trim()) {
    const d = new Date(input.expiresAt);
    if (!Number.isNaN(d.getTime())) expiresIso = d.toISOString();
  }

  const res = await db.execute(sql`
    INSERT INTO public.ryoki_arena_promo_codes (
      code, label, reward_zeni, reward_skill_points, reward_pass_xp,
      reward_cosmetics, max_uses, active, expires_at
    ) VALUES (
      ${code}, ${label}, ${rewardZeni}, ${rewardSkillPoints}, ${rewardPassXp},
      ${JSON.stringify(rewardCosmetics)}::jsonb, ${maxUsesRaw}, TRUE,
      ${expiresIso}::timestamptz
    )
    ON CONFLICT (code) DO UPDATE
    SET label = EXCLUDED.label,
        reward_zeni = EXCLUDED.reward_zeni,
        reward_skill_points = EXCLUDED.reward_skill_points,
        reward_pass_xp = EXCLUDED.reward_pass_xp,
        reward_cosmetics = EXCLUDED.reward_cosmetics,
        max_uses = EXCLUDED.max_uses,
        expires_at = EXCLUDED.expires_at,
        active = TRUE
    RETURNING *
  `);
  const row = rowsOf<RawPromoCodeRow>(res)[0];
  if (!row) return { ok: false, error: "insert_failed" };
  return { ok: true, promo: mapPromoRow(row) };
}

export async function togglePromoCodeAdmin(codeInput: string, active: boolean): Promise<boolean> {
  await ensureRyokiArenaSchema();
  const code = normalizePromoCode(codeInput);
  if (!code) return false;
  await db.execute(sql`
    UPDATE public.ryoki_arena_promo_codes
    SET active = ${Boolean(active)}
    WHERE code = ${code}
  `);
  return true;
}

export async function deletePromoCodeAdmin(codeInput: string): Promise<boolean> {
  await ensureRyokiArenaSchema();
  const code = normalizePromoCode(codeInput);
  if (!code) return false;
  await db.execute(sql`
    DELETE FROM public.ryoki_arena_promo_codes
    WHERE code = ${code}
  `);
  return true;
}

export async function redeemPromoCode(
  actor: RyokiActor,
  rawCode: string,
): Promise<
  | {
      ok: true;
      code: string;
      rewardZeni: number;
      rewardSkillPoints: number;
      rewardPassXp: number;
      unlockedCosmetics: string[];
      profile: RyokiProfile;
    }
  | { ok: false; error: string; status: number }
> {
  await ensureRyokiArenaSchema();
  const code = normalizePromoCode(rawCode);
  if (code.length < 3) return { ok: false, error: "invalid_code", status: 400 };

  await getOrCreateProfile(actor);

  const codeRes = await db.execute(sql`
    SELECT *, clock_timestamp() AS _fresh
    FROM public.ryoki_arena_promo_codes
    WHERE code = ${code}
    LIMIT 1
  `);
  const row = rowsOf<RawPromoCodeRow>(codeRes)[0];
  if (!row) return { ok: false, error: "code_not_found", status: 404 };
  const promo = mapPromoRow(row);
  if (!promo.active) return { ok: false, error: "code_inactive", status: 410 };
  if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) {
    return { ok: false, error: "code_expired", status: 410 };
  }
  if (promo.maxUses !== null && promo.usesCount >= promo.maxUses) {
    return { ok: false, error: "code_exhausted", status: 410 };
  }

  const alreadyRes = await db.execute(sql`
    SELECT 1 FROM public.ryoki_arena_promo_redemptions
    WHERE code = ${code} AND user_id = ${actor.userId}
    LIMIT 1
  `);
  if (rowsOf(alreadyRes).length > 0) {
    return { ok: false, error: "code_already_redeemed", status: 409 };
  }

  // Record redemption atomically before crediting
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_promo_redemptions (code, user_id)
    VALUES (${code}, ${actor.userId})
  `);
  await db.execute(sql`
    UPDATE public.ryoki_arena_promo_codes
    SET uses_count = uses_count + 1
    WHERE code = ${code}
  `);

  if (promo.rewardZeni > 0) {
    await adjustZeni(actor, promo.rewardZeni, `promo:${code}`);
  }

  // Merge newly granted cosmetics into persisted owned_cosmetics
  const persistedRes = await db.execute(sql`
    SELECT owned_cosmetics FROM public.ryoki_arena_profiles
    WHERE user_id = ${actor.userId}
    LIMIT 1
  `);
  const persistedOwned = parseJson<string[]>(
    rowsOf<{ owned_cosmetics?: unknown }>(persistedRes)[0]?.owned_cosmetics,
    [],
  ).filter((x) => typeof x === "string");
  const nextOwned = [...new Set([...persistedOwned, ...promo.rewardCosmetics])];

  await db.execute(sql`
    UPDATE public.ryoki_arena_profiles
    SET
      skill_points = skill_points + ${promo.rewardSkillPoints},
      pass_xp = pass_xp + ${promo.rewardPassXp},
      owned_cosmetics = ${JSON.stringify(nextOwned)}::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);

  return {
    ok: true,
    code,
    rewardZeni: promo.rewardZeni,
    rewardSkillPoints: promo.rewardSkillPoints,
    rewardPassXp: promo.rewardPassXp,
    unlockedCosmetics: promo.rewardCosmetics.map((id) => COSMETIC_BY_ID.get(id)?.name ?? id),
    profile: await getOrCreateProfile(actor),
  };
}

// ---------------------------------------------------------------------------
// Admin Studio: Custom / Modified Maps & Custom AI Fighters
// ---------------------------------------------------------------------------

export async function listAdminMaps(): Promise<ArenaMapDef[]> {
  await ensureRyokiArenaSchema();
  try {
    const res = await db.execute(sql`
      SELECT data, clock_timestamp() AS _fresh
      FROM public.ryoki_arena_admin_maps
      ORDER BY updated_at DESC
    `);
    return rowsOf<{ data?: unknown }>(res)
      .map((r) => sanitizeArenaMap(parseJson(r.data, null)))
      .filter((m): m is ArenaMapDef => m !== null);
  } catch {
    return [];
  }
}

export async function saveAdminMap(
  input: unknown,
): Promise<{ ok: true; map: ArenaMapDef; maps: ArenaMapDef[] } | { ok: false; error: string }> {
  await ensureRyokiArenaSchema();
  const clean = sanitizeArenaMap(input);
  if (!clean) return { ok: false, error: "invalid_map" };
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_admin_maps (id, data, updated_at)
    VALUES (${clean.id}, ${JSON.stringify(clean)}::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT (id) DO UPDATE
    SET data = EXCLUDED.data, updated_at = CURRENT_TIMESTAMP
  `);
  const maps = mergeArenaMaps(await listAdminMaps());
  return { ok: true, map: clean, maps };
}

export async function deleteAdminMap(id: string): Promise<ArenaMapDef[]> {
  await ensureRyokiArenaSchema();
  const cleanId = id.trim().toLowerCase().slice(0, 40);
  if (cleanId) {
    await db.execute(sql`
      DELETE FROM public.ryoki_arena_admin_maps
      WHERE id = ${cleanId}
    `);
  }
  return mergeArenaMaps(await listAdminMaps());
}

export async function listAdminAis(): Promise<CustomAiFighterDef[]> {
  await ensureRyokiArenaSchema();
  try {
    const res = await db.execute(sql`
      SELECT data, clock_timestamp() AS _fresh
      FROM public.ryoki_arena_admin_ais
      ORDER BY updated_at DESC
    `);
    const rows = rowsOf<{ data?: unknown }>(res)
      .map((r) => sanitizeCustomAi(parseJson(r.data, null)))
      .filter((a): a is CustomAiFighterDef => a !== null);
    if (rows.length === 0) return [...DEFAULT_CUSTOM_AIS];
    const byId = new Map<string, CustomAiFighterDef>();
    for (const d of DEFAULT_CUSTOM_AIS) byId.set(d.id, d);
    for (const r of rows) byId.set(r.id, r);
    return [...byId.values()];
  } catch {
    return [...DEFAULT_CUSTOM_AIS];
  }
}

export async function saveAdminAi(
  input: unknown,
): Promise<{ ok: true; ai: CustomAiFighterDef; ais: CustomAiFighterDef[] } | { ok: false; error: string }> {
  await ensureRyokiArenaSchema();
  const clean = sanitizeCustomAi(input);
  if (!clean) return { ok: false, error: "invalid_ai" };
  await db.execute(sql`
    INSERT INTO public.ryoki_arena_admin_ais (id, data, updated_at)
    VALUES (${clean.id}, ${JSON.stringify(clean)}::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT (id) DO UPDATE
    SET data = EXCLUDED.data, updated_at = CURRENT_TIMESTAMP
  `);
  const ais = await listAdminAis();
  return { ok: true, ai: clean, ais };
}

export async function deleteAdminAi(id: string): Promise<CustomAiFighterDef[]> {
  await ensureRyokiArenaSchema();
  const cleanId = id.trim().toLowerCase().slice(0, 40);
  if (cleanId) {
    await db.execute(sql`
      DELETE FROM public.ryoki_arena_admin_ais
      WHERE id = ${cleanId}
    `);
  }
  return listAdminAis();
}
