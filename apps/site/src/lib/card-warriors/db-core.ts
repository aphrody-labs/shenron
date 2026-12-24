// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { DEFAULT_LEVEL_THRESHOLDS, calculateLevelForXP } from "@aphrody/shenron-config/xp";
import { db } from "@/lib/db";
import { ensureBotUserRow, notifyBotProfileSync } from "@/lib/profile-card-studio-db";
import type { CurrentUser } from "@/lib/current-user-cache";
import {
  buildStarterGrant,
  CARD_BY_ID,
  CARD_SLEEVES,
  countPlayableMainCopies,
  MAIN_DECK_SIZE,
  validateDeck,
} from "./catalog";
import { computeLeague, computeProfileLevelLeaderHpBonus } from "./campaign";
import { SEEN_MILESTONES } from "./battle-log-i18n";
import { currentPuzzleDateKey } from "./daily-puzzle";
import { getUnlockedPerkIds, sanitizeDeckPerkSelection } from "./perks";
import {
  computeAllPackQuotes,
  computeDynamicPackQuote,
  getCurrentSeasonInfo,
  getPackDefinition,
  PACK_DEFINITIONS,
  rollBoosterPack,
} from "./packs";
import { getActiveFlashEvent, sanitizeGameSettings } from "./game-settings";
import type {
  ActiveSoloSave,
  BattleEvent,
  CardCirculationSummary,
  CardOwnerInfo,
  CwCard,
  CwDeck,
  CwProfileSummary,
  DynamicPackQuote,
  LeaderboardEntry,
  MarketListing,
  MatchHistoryEntry,
  OwnedCardRecord,
  PackId,
  PackSize,
  TradeBundle,
  TradeOffer,
} from "./types";

export interface CwActor {
  userId: string;
  discordId: string | null;
  username: string;
  avatar: string | null;
}

export function rowsOf<T>(result: unknown): T[] {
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

export function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  if (raw !== null && raw !== undefined) return raw as T;
  return fallback;
}

export function actorFromSession(session: CurrentUser | null): CwActor | null {
  if (!session) return null;
  const discordId = session.discordId?.trim() || null;
  const userId = discordId ? `d:${discordId}` : `u:${session.sessionUserId}`;
  const username =
    session.user?.username?.trim() ||
    (discordId
      ? `Guerrier #${discordId.slice(-4)}`
      : `Guerrier #${session.sessionUserId.slice(-4)}`);
  const avatar = session.user?.avatar ?? null;
  return { userId, discordId, username, avatar };
}

let schemaReadyPromise: Promise<void> | null = null;

/** Idempotently guarantees Card Warriors tables exist before first query. */
export async function ensureCardWarriorsSchema(): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise;
  schemaReadyPromise = (async () => {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_profiles (
        user_id TEXT PRIMARY KEY,
        discord_id TEXT,
        username TEXT NOT NULL,
        avatar TEXT,
        local_zeni INTEGER NOT NULL DEFAULT 500,
        battle_level INTEGER NOT NULL DEFAULT 1,
        battle_xp INTEGER NOT NULL DEFAULT 0,
        rank_points INTEGER NOT NULL DEFAULT 1000,
        wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0,
        packs_opened INTEGER NOT NULL DEFAULT 0,
        starter_claimed BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_inventory (
        user_id TEXT NOT NULL,
        card_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        locked_quantity INTEGER NOT NULL DEFAULT 0,
        first_obtained_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, card_id)
      )
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS cw_inventory_card_idx ON public.card_warriors_inventory (card_id)
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_packs (
        user_id TEXT NOT NULL,
        pack_id TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        locked_quantity INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, pack_id)
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_pack_events (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        pack_id TEXT NOT NULL,
        price_paid INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_decks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        main_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
        sp_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
        sleeve TEXT NOT NULL DEFAULT '0000',
        is_active BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_market (
        id TEXT PRIMARY KEY,
        seller_id TEXT NOT NULL,
        seller_name TEXT NOT NULL,
        seller_avatar TEXT,
        item_kind TEXT NOT NULL,
        card_id INTEGER,
        pack_id TEXT,
        quantity INTEGER NOT NULL DEFAULT 1,
        price_zeni INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        buyer_id TEXT,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        sold_at TIMESTAMP(3)
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_trades (
        id TEXT PRIMARY KEY,
        proposer_id TEXT NOT NULL,
        proposer_name TEXT NOT NULL,
        proposer_avatar TEXT,
        recipient_id TEXT NOT NULL,
        recipient_name TEXT NOT NULL,
        recipient_avatar TEXT,
        offered JSONB NOT NULL,
        requested JSONB NOT NULL,
        note TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_rooms (
        code TEXT PRIMARY KEY,
        host_id TEXT NOT NULL,
        host_name TEXT NOT NULL,
        host_avatar TEXT,
        host_deck_id TEXT,
        host_deck_name TEXT,
        host_staked_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
        host_ready BOOLEAN NOT NULL DEFAULT FALSE,
        host_accepted_wager BOOLEAN NOT NULL DEFAULT FALSE,
        guest_id TEXT,
        guest_name TEXT,
        guest_avatar TEXT,
        guest_deck_id TEXT,
        guest_deck_name TEXT,
        guest_staked_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
        guest_ready BOOLEAN NOT NULL DEFAULT FALSE,
        guest_accepted_wager BOOLEAN NOT NULL DEFAULT FALSE,
        wager_config JSONB NOT NULL,
        status TEXT NOT NULL DEFAULT 'waiting',
        winner_id TEXT,
        loser_id TEXT,
        trophy_claimed_card_id INTEGER,
        battle_state JSONB,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_room_messages (
        id TEXT PRIMARY KEY,
        room_code TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        sender_avatar TEXT,
        body TEXT NOT NULL,
        is_system BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    // Zero-downtime column additions for existing production databases
    await db.execute(sql`
      ALTER TABLE public.card_warriors_profiles
        ADD COLUMN IF NOT EXISTS ragequits INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS pvp_cooldown_until TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS ai_level_cleared INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS defeated_bosses JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS ki_shards INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS daily_missions JSONB NOT NULL DEFAULT '{}'::jsonb
    `);
    await db.execute(sql`
      ALTER TABLE public.card_warriors_market
        ADD COLUMN IF NOT EXISTS listing_type TEXT NOT NULL DEFAULT 'fixed',
        ADD COLUMN IF NOT EXISTS auction_ends_at TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS highest_bid_zeni INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS highest_bidder_id TEXT,
        ADD COLUMN IF NOT EXISTS highest_bidder_name TEXT,
        ADD COLUMN IF NOT EXISTS bid_count INTEGER NOT NULL DEFAULT 0
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_tournaments (
        id TEXT PRIMARY KEY,
        week_number INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        entry_fee_zeni INTEGER NOT NULL DEFAULT 15000,
        prize_pool_zeni INTEGER NOT NULL DEFAULT 0,
        entrants JSONB NOT NULL DEFAULT '[]'::jsonb,
        bracket JSONB NOT NULL DEFAULT '[]'::jsonb,
        champion_id TEXT,
        champion_name TEXT,
        starts_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      ALTER TABLE public.card_warriors_rooms
        ADD COLUMN IF NOT EXISTS turn_deadline_at TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS host_last_seen_at TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS guest_last_seen_at TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS action_seq INTEGER NOT NULL DEFAULT 0
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_promo_codes (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL DEFAULT '',
        reward_zeni INTEGER NOT NULL DEFAULT 0,
        reward_shards INTEGER NOT NULL DEFAULT 0,
        reward_pack_id TEXT,
        reward_pack_qty INTEGER NOT NULL DEFAULT 0,
        reward_card_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        max_uses INTEGER,
        max_uses_per_user INTEGER DEFAULT 1,
        uses_count INTEGER NOT NULL DEFAULT 0,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        expires_at TIMESTAMP(3),
        created_by TEXT,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_promo_redemptions (
        code_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        redeem_count INTEGER NOT NULL DEFAULT 1,
        redeemed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (code_id, user_id)
      )
    `);
    await db.execute(sql`
      ALTER TABLE public.card_warriors_promo_codes
        ADD COLUMN IF NOT EXISTS max_uses_per_user INTEGER DEFAULT 1
    `);
    await db.execute(sql`
      ALTER TABLE public.card_warriors_promo_redemptions
        ADD COLUMN IF NOT EXISTS redeem_count INTEGER NOT NULL DEFAULT 1
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_custom_cards (
        id INTEGER PRIMARY KEY,
        set_code TEXT NOT NULL DEFAULT 'EX',
        name TEXT NOT NULL,
        sub_name TEXT NOT NULL DEFAULT '',
        groups JSONB NOT NULL DEFAULT '[]'::jsonb,
        rarity INTEGER NOT NULL DEFAULT 4,
        cost INTEGER NOT NULL DEFAULT 5,
        card_type TEXT NOT NULL DEFAULT 'Character',
        icon TEXT NOT NULL DEFAULT 'Yellow',
        attack INTEGER,
        hp INTEGER,
        abilities JSONB NOT NULL DEFAULT '[]'::jsonb,
        effects JSONB NOT NULL DEFAULT '[]'::jsonb,
        image_url TEXT,
        image_data TEXT,
        is_exclusive BOOLEAN NOT NULL DEFAULT TRUE,
        description_note TEXT NOT NULL DEFAULT '',
        created_by TEXT,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_settings (
        key TEXT PRIMARY KEY,
        value JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_by TEXT,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_audio_assets (
        slot TEXT PRIMARY KEY,
        mime TEXT NOT NULL,
        data TEXT NOT NULL,
        size_bytes INTEGER NOT NULL DEFAULT 0,
        updated_by TEXT,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_card_overrides (
        card_id INTEGER PRIMARY KEY,
        patch JSONB NOT NULL DEFAULT '{}'::jsonb,
        image_data TEXT,
        updated_by TEXT,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      ALTER TABLE public.card_warriors_profiles
        ADD COLUMN IF NOT EXISTS pvp_wins INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS pvp_losses INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS seen_card_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS foil_card_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS booster_tickets INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS pity_state JSONB NOT NULL DEFAULT '{}'::jsonb,
        ADD COLUMN IF NOT EXISTS active_solo_save JSONB,
        ADD COLUMN IF NOT EXISTS wishlist_cards JSONB NOT NULL DEFAULT '[]'::jsonb
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_season_pass (
        user_id TEXT NOT NULL,
        season_id TEXT NOT NULL,
        xp INTEGER NOT NULL DEFAULT 0,
        premium_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
        gifted_by_name TEXT,
        claimed_free JSONB NOT NULL DEFAULT '[]'::jsonb,
        claimed_premium JSONB NOT NULL DEFAULT '[]'::jsonb,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, season_id)
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_world_boss (
        week_key TEXT PRIMARY KEY,
        boss_name TEXT NOT NULL,
        boss_card_id INTEGER NOT NULL,
        max_hp INTEGER NOT NULL,
        current_hp INTEGER NOT NULL,
        participants JSONB NOT NULL DEFAULT '{}'::jsonb,
        defeated_at TIMESTAMP(3),
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_match_history (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        opponent_name TEXT NOT NULL,
        result TEXT NOT NULL,
        turns INTEGER NOT NULL DEFAULT 1,
        zeni_reward INTEGER NOT NULL DEFAULT 0,
        xp_reward INTEGER NOT NULL DEFAULT 0,
        deck_name TEXT,
        events_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS cw_match_history_user_idx
        ON public.card_warriors_match_history (user_id, created_at DESC)
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_campaign_clears (
        user_id TEXT NOT NULL,
        level INTEGER NOT NULL,
        clear_count INTEGER NOT NULL DEFAULT 1,
        first_cleared_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_cleared_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, level)
      )
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS cw_campaign_clears_user_lvl_idx
        ON public.card_warriors_campaign_clears (user_id, level DESC)
    `);
    await db.execute(sql`
      ALTER TABLE public.card_warriors_rooms
        ADD COLUMN IF NOT EXISTS match_mode TEXT NOT NULL DEFAULT 'private',
        ADD COLUMN IF NOT EXISTS prep_deadline_at TIMESTAMP(3)
    `);
    await db.execute(sql`
      ALTER TABLE public.card_warriors_decks
        ADD COLUMN IF NOT EXISTS perk_id TEXT,
        ADD COLUMN IF NOT EXISTS perk_card_id INTEGER
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS public.card_warriors_matchmaking_queue (
        user_id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        avatar TEXT,
        mode TEXT NOT NULL DEFAULT 'ranked',
        deck_id TEXT NOT NULL,
        deck_name TEXT NOT NULL,
        rank_points INTEGER NOT NULL DEFAULT 1000,
        matched_room_code TEXT,
        joined_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    // One-time backfill: strictly recount player-vs-player wins/losses from finished PvP rooms
    const backfillRes = await db.execute(sql`
      INSERT INTO public.card_warriors_settings (key, value, updated_by)
      VALUES ('pvp_stats_backfill_v1', '{"done":true}'::jsonb, 'system')
      ON CONFLICT (key) DO NOTHING
      RETURNING key
    `);
    if (rowsOf(backfillRes).length > 0) {
      await db.execute(sql`
        UPDATE public.card_warriors_profiles p
        SET pvp_wins = COALESCE((
          SELECT COUNT(*)::int FROM public.card_warriors_rooms r
          WHERE r.status IN ('finished', 'trophy_pending')
            AND r.winner_id = p.user_id AND r.loser_id IS NOT NULL
        ), 0),
        pvp_losses = COALESCE((
          SELECT COUNT(*)::int FROM public.card_warriors_rooms r
          WHERE r.status IN ('finished', 'trophy_pending')
            AND r.loser_id = p.user_id AND r.winner_id IS NOT NULL
        ), 0)
      `);
    }
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });
  return schemaReadyPromise;
}

/** Reads server/site Zeni balance (`bot.users.zeni` when Discord-linked, else `local_zeni`). */
export async function getMemberZeni(
  userId: string,
  discordId: string | null,
): Promise<{ zeni: number; source: "server" | "local"; frozen: boolean }> {
  if (discordId) {
    try {
      await ensureBotUserRow(discordId);
      const res = await db.execute(sql`
        SELECT zeni, zeni_frozen, clock_timestamp() AS _fresh
        FROM bot.users
        WHERE id = ${discordId}
        LIMIT 1
      `);
      const row = rowsOf<{ zeni: number | string | null; zeni_frozen: number | string | null }>(
        res,
      )[0];
      if (row) {
        return {
          zeni: Math.max(0, num(row.zeni, 0)),
          source: "server",
          frozen: num(row.zeni_frozen, 0) !== 0,
        };
      }
    } catch {
      // Fallback to local wallet if bot schema is unavailable in isolated test DBs
    }
  }
  const res = await db.execute(sql`
    SELECT local_zeni FROM public.card_warriors_profiles WHERE user_id = ${userId} LIMIT 1
  `);
  const row = rowsOf<{ local_zeni: number | string | null }>(res)[0];
  return { zeni: Math.max(0, num(row?.local_zeni, 0)), source: "local", frozen: false };
}

/** Atomically debits Zeni from `bot.users.zeni` (server currency) or local wallet. */
export async function debitMemberZeni(
  userId: string,
  discordId: string | null,
  amount: number,
  reason: string,
): Promise<{ ok: boolean; balance: number; error?: string }> {
  const safe = Math.max(0, Math.trunc(amount));
  if (safe === 0) {
    const cur = await getMemberZeni(userId, discordId);
    return { ok: true, balance: cur.zeni };
  }
  if (discordId) {
    try {
      await ensureBotUserRow(discordId);
      const res = await db.execute(sql`
        UPDATE bot.users
        SET zeni = COALESCE(zeni, 0) - ${safe},
            updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint)
        WHERE id = ${discordId}
          AND COALESCE(zeni, 0) >= ${safe}
          AND COALESCE(zeni_frozen, 0) = 0
        RETURNING zeni
      `);
      const row = rowsOf<{ zeni: number | string | null }>(res)[0];
      if (!row) {
        const cur = await getMemberZeni(userId, discordId);
        return {
          ok: false,
          balance: cur.zeni,
          error: cur.frozen ? "zeni_frozen" : "insufficient_zeni",
        };
      }
      await notifyBotProfileSync(discordId, `cw:${reason}`).catch(() => {});
      return { ok: true, balance: Math.max(0, num(row.zeni, 0)) };
    } catch {
      // Fall through only if bot.users table does not exist
    }
  }
  const res = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET local_zeni = local_zeni - ${safe}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId} AND local_zeni >= ${safe}
    RETURNING local_zeni
  `);
  const row = rowsOf<{ local_zeni: number | string | null }>(res)[0];
  if (!row) {
    const cur = await getMemberZeni(userId, null);
    return { ok: false, balance: cur.zeni, error: "insufficient_zeni" };
  }
  return { ok: true, balance: Math.max(0, num(row.local_zeni, 0)) };
}

/** Atomically credits Zeni to `bot.users.zeni` (server currency) or local wallet. */
export async function creditMemberZeni(
  userId: string,
  discordId: string | null,
  amount: number,
  reason: string,
): Promise<number> {
  const safe = Math.max(0, Math.trunc(amount));
  if (safe === 0) {
    return (await getMemberZeni(userId, discordId)).zeni;
  }
  if (discordId) {
    try {
      await ensureBotUserRow(discordId);
      const res = await db.execute(sql`
        UPDATE bot.users
        SET zeni = COALESCE(zeni, 0) + ${safe},
            updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint)
        WHERE id = ${discordId}
        RETURNING zeni
      `);
      const row = rowsOf<{ zeni: number | string | null }>(res)[0];
      await notifyBotProfileSync(discordId, `cw:${reason}`).catch(() => {});
      if (row) return Math.max(0, num(row.zeni, 0));
    } catch {
      // Fallback below
    }
  }
  const res = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET local_zeni = local_zeni + ${safe}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
    RETURNING local_zeni
  `);
  const row = rowsOf<{ local_zeni: number | string | null }>(res)[0];
  return Math.max(0, num(row?.local_zeni, 0));
}

export async function resolveDiscordIdForUser(userId: string): Promise<string | null> {
  if (userId.startsWith("d:")) return userId.slice(2);
  const res = await db.execute(sql`
    SELECT discord_id, clock_timestamp() AS _fresh FROM public.card_warriors_profiles WHERE user_id = ${userId} LIMIT 1
  `);
  return rowsOf<{ discord_id: string | null }>(res)[0]?.discord_id ?? null;
}

/**
 * Checks whether a Card Warriors userId belongs to a site admin (`public."User"."roleAdmin"`).
 * Always bypasses Hyperdrive SELECT caching so admin exemptions take effect immediately.
 */
export async function isUserIdAdmin(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    if (userId.startsWith("d:")) {
      const discordId = userId.slice(2);
      const res = await db.execute(sql`
        SELECT "roleAdmin", clock_timestamp() AS _fresh
        FROM public."User"
        WHERE "discordId" = ${discordId}
        LIMIT 1
      `);
      return Boolean(rowsOf<{ roleAdmin: boolean | null }>(res)[0]?.roleAdmin);
    }
    const rawId = userId.startsWith("u:") ? userId.slice(2) : userId;
    const res = await db.execute(sql`
      SELECT "roleAdmin", clock_timestamp() AS _fresh
      FROM public."User"
      WHERE id = ${rawId}
      LIMIT 1
    `);
    const row = rowsOf<{ roleAdmin: boolean | null }>(res)[0];
    if (row?.roleAdmin) return true;
    const discordId = await resolveDiscordIdForUser(userId);
    if (!discordId) return false;
    const dRes = await db.execute(sql`
      SELECT "roleAdmin", clock_timestamp() AS _fresh
      FROM public."User"
      WHERE "discordId" = ${discordId}
      LIMIT 1
    `);
    return Boolean(rowsOf<{ roleAdmin: boolean | null }>(dRes)[0]?.roleAdmin);
  } catch {
    return false;
  }
}

/** Reads the member's official Profile Card level and XP from `bot.users`. */
export async function getMemberSiteLevel(
  discordId: string | null,
): Promise<{ level: number; xp: number }> {
  if (!discordId) return { level: 0, xp: 0 };
  try {
    await ensureBotUserRow(discordId);
    const res = await db.execute(sql`
      SELECT xp, last_level_reached
      FROM bot.users
      WHERE id = ${discordId}
      LIMIT 1
    `);
    const row = rowsOf<{ xp: number | string | null; last_level_reached: number | string | null }>(
      res,
    )[0];
    if (!row) return { level: 0, xp: 0 };
    const xp = Math.max(0, num(row.xp, 0));
    const storedLevel = Math.max(0, num(row.last_level_reached, 0));
    const level =
      xp <= 0 ? 0 : Math.max(calculateLevelForXP(xp, DEFAULT_LEVEL_THRESHOLDS), storedLevel);
    return { level, xp };
  } catch {
    return { level: 0, xp: 0 };
  }
}

/**
 * Atomically awards real server/profile-card XP to `bot.users` and updates
 * `last_level_reached` so winning Card Warriors battles levels up the member's Profile Card.
 */
export async function awardMemberSiteXp(
  discordId: string | null,
  xpAmount: number,
  reason: string,
): Promise<void> {
  const safe = Math.max(0, Math.min(2000, Math.trunc(xpAmount)));
  if (!discordId || safe <= 0) return;
  try {
    await ensureBotUserRow(discordId);
    const curRes = await db.execute(sql`
      UPDATE bot.users
      SET xp = COALESCE(xp, 0) + ${safe},
          updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint)
      WHERE id = ${discordId}
      RETURNING xp, last_level_reached
    `);
    const row = rowsOf<{ xp: number | string | null; last_level_reached: number | string | null }>(
      curRes,
    )[0];
    if (row) {
      const nextXp = Math.max(0, num(row.xp, 0));
      const nextLevel = calculateLevelForXP(nextXp, DEFAULT_LEVEL_THRESHOLDS);
      if (nextLevel > num(row.last_level_reached, 0)) {
        await db.execute(sql`
          UPDATE bot.users
          SET last_level_reached = GREATEST(COALESCE(last_level_reached, 0), ${nextLevel})
          WHERE id = ${discordId}
        `);
      }
    }
    await notifyBotProfileSync(discordId, `cw-xp:${reason}`).catch(() => {});
  } catch {
    // Graceful no-op when bot.users is unavailable in isolated test DBs
  }
}

export async function addCardToInventory(
  userId: string,
  cardId: number,
  delta: number,
): Promise<void> {
  if (delta <= 0) return;
  await db.execute(sql`
    INSERT INTO public.card_warriors_inventory (user_id, card_id, quantity, locked_quantity)
    VALUES (${userId}, ${cardId}, ${delta}, 0)
    ON CONFLICT (user_id, card_id)
    DO UPDATE SET quantity = public.card_warriors_inventory.quantity + ${delta}
  `);
}

/** Records a completed match snapshot in the user's replayable history (retains latest 20). */
export async function recordMatchHistoryEntry(params: {
  userId: string;
  mode: MatchHistoryEntry["mode"];
  opponentName: string;
  result: "win" | "loss";
  turns: number;
  zeniReward: number;
  xpReward: number;
  deckName?: string | null;
  events?: BattleEvent[];
}): Promise<void> {
  await ensureCardWarriorsSchema();
  const safeEvents = Array.isArray(params.events) ? params.events.slice(-140) : [];
  await db.execute(sql`
    INSERT INTO public.card_warriors_match_history (
      id, user_id, mode, opponent_name, result, turns, zeni_reward, xp_reward, deck_name, events_json
    )
    VALUES (
      ${crypto.randomUUID()},
      ${params.userId},
      ${params.mode},
      ${(params.opponentName || "Adversaire").slice(0, 80)},
      ${params.result},
      ${Math.max(1, Math.trunc(params.turns || 1))},
      ${Math.max(0, Math.trunc(params.zeniReward || 0))},
      ${Math.max(0, Math.trunc(params.xpReward || 0))},
      ${params.deckName ? params.deckName.slice(0, 80) : null},
      ${JSON.stringify(safeEvents)}::jsonb
    )
  `);
  // Trim beyond the 20 latest entries per account to keep Postgres compact
  await db.execute(sql`
    DELETE FROM public.card_warriors_match_history
    WHERE user_id = ${params.userId}
      AND id NOT IN (
        SELECT id FROM public.card_warriors_match_history
        WHERE user_id = ${params.userId}
        ORDER BY created_at DESC
        LIMIT 20
      )
  `);
}

export async function getMemberMatchHistory(
  userId: string,
  limit = 20,
): Promise<MatchHistoryEntry[]> {
  await ensureCardWarriorsSchema();
  const safe = Math.max(1, Math.min(20, limit));
  const res = await db.execute(sql`
    SELECT id, mode, opponent_name, result, turns, zeni_reward, xp_reward, deck_name, events_json, created_at,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_match_history
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
    LIMIT ${safe}
  `);
  return rowsOf<{
    id: string;
    mode: string;
    opponent_name: string;
    result: string;
    turns: number;
    zeni_reward: number;
    xp_reward: number;
    deck_name: string | null;
    events_json: unknown;
    created_at: string | Date;
  }>(res).map((r) => ({
    id: r.id,
    mode: r.mode as MatchHistoryEntry["mode"],
    opponentName: r.opponent_name,
    result: r.result === "win" ? "win" : "loss",
    turns: num(r.turns, 1),
    zeniReward: num(r.zeni_reward, 0),
    xpReward: num(r.xp_reward, 0),
    deckName: r.deck_name,
    events: parseJson<BattleEvent[]>(r.events_json, []),
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function saveActiveSoloMatch(
  userId: string,
  save: ActiveSoloSave | null,
): Promise<void> {
  await ensureCardWarriorsSchema();
  if (!save) {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET active_solo_save = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
    `);
    return;
  }
  const safeSave: ActiveSoloSave = {
    battle: save.battle,
    level: save.level,
    trainingTier: save.trainingTier,
    token: save.token,
    cheated: Boolean(save.cheated),
    savedAt: save.savedAt || new Date().toISOString(),
  };
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET active_solo_save = ${JSON.stringify(safeSave)}::jsonb,
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
  `);
}

export async function getClaimedSeenMilestones(userId: string): Promise<number[]> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT code_id, clock_timestamp() AS _fresh
    FROM public.card_warriors_promo_redemptions
    WHERE user_id = ${userId} AND code_id LIKE 'seen-milestone:%'
  `);
  return rowsOf<{ code_id: string }>(res)
    .map((r) => Math.trunc(Number(r.code_id.replace("seen-milestone:", ""))))
    .filter((n) => Number.isFinite(n) && n > 0);
}

/** Atomically claims a Bestiary seen-card milestone reward (Zeni + Ki Shards) once per account. */
export async function claimSeenMilestoneReward(
  actor: CwActor,
  milestoneCount: number,
): Promise<
  | { ok: true; count: number; zeniReward: number; shardsReward: number; newBalance: number }
  | { ok: false; error: string }
> {
  await ensureMemberProfile(actor);
  const target = SEEN_MILESTONES.find((m) => m.count === milestoneCount);
  if (!target) return { ok: false, error: "invalid_milestone" };
  const readRes = await db.execute(sql`
    SELECT seen_card_ids, clock_timestamp() AS _fresh
    FROM public.card_warriors_profiles
    WHERE user_id = ${actor.userId}
    LIMIT 1
  `);
  const seenList = parseJson<number[]>(
    rowsOf<{ seen_card_ids: unknown }>(readRes)[0]?.seen_card_ids,
    [],
  );
  if (new Set(seenList).size < target.count) {
    return { ok: false, error: "milestone_not_reached" };
  }
  const key = `seen-milestone:${target.count}`;
  const lockRes = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
    VALUES (${key}, ${actor.userId}, 1)
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf(lockRes).length === 0) {
    return { ok: false, error: "already_claimed" };
  }
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = ki_shards + ${target.shards}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  const newBalance = await creditMemberZeni(
    actor.userId,
    actor.discordId,
    target.zeni,
    `seen-milestone:${target.count}`,
  );
  return {
    ok: true,
    count: target.count,
    zeniReward: target.zeni,
    shardsReward: target.shards,
    newBalance,
  };
}

export async function hasCompletedPuzzleToday(userId: string, dateKey: string): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const key = `puzzle:${dateKey}`;
  const res = await db.execute(sql`
    SELECT 1 AS ok, clock_timestamp() AS _fresh
    FROM public.card_warriors_promo_redemptions
    WHERE code_id = ${key} AND user_id = ${userId}
    LIMIT 1
  `);
  return rowsOf(res).length > 0;
}

/**
 * Atomically merges newly encountered card IDs into `card_warriors_profiles.seen_card_ids`
 * using a deduplicated Postgres JSONB union so concurrent calls never lose progress.
 */
export async function markMemberCardsSeen(userId: string, cardIds: number[]): Promise<number[]> {
  await ensureCardWarriorsSchema();
  const clean = [
    ...new Set(cardIds.map((x) => Math.trunc(Number(x))).filter((x) => x > 0 && CARD_BY_ID.has(x))),
  ].slice(0, 60);
  if (clean.length === 0) {
    const readRes = await db.execute(sql`
      SELECT seen_card_ids, clock_timestamp() AS _fresh
      FROM public.card_warriors_profiles
      WHERE user_id = ${userId}
      LIMIT 1
    `);
    return parseJson<number[]>(rowsOf<{ seen_card_ids: unknown }>(readRes)[0]?.seen_card_ids, []);
  }
  const incomingJson = JSON.stringify(clean);
  const res = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET seen_card_ids = COALESCE((
          SELECT jsonb_agg(DISTINCT val ORDER BY val)
          FROM (
            SELECT (elem)::int AS val
            FROM jsonb_array_elements_text(COALESCE(public.card_warriors_profiles.seen_card_ids, '[]'::jsonb)) AS elem
            WHERE elem ~ '^[0-9]+$'
            UNION
            SELECT (elem)::int AS val
            FROM jsonb_array_elements_text(${incomingJson}::jsonb) AS elem
            WHERE elem ~ '^[0-9]+$'
          ) merged
        ), '[]'::jsonb),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
    RETURNING seen_card_ids
  `);
  const updated = rowsOf<{ seen_card_ids: unknown }>(res)[0];
  return parseJson<number[]>(updated?.seen_card_ids, clean)
    .map((x) => Math.trunc(Number(x)))
    .filter((x) => Number.isFinite(x) && x > 0);
}

export async function addPackToInventory(
  userId: string,
  packId: PackId,
  delta: number,
): Promise<void> {
  if (delta <= 0) return;
  await db.execute(sql`
    INSERT INTO public.card_warriors_packs (user_id, pack_id, quantity, locked_quantity)
    VALUES (${userId}, ${packId}, ${delta}, 0)
    ON CONFLICT (user_id, pack_id)
    DO UPDATE SET quantity = public.card_warriors_packs.quantity + ${delta}
  `);
}

export async function lockUserCards(userId: string, cardId: number, qty: number): Promise<boolean> {
  if (qty <= 0) return true;
  const res = await db.execute(sql`
    UPDATE public.card_warriors_inventory
    SET locked_quantity = locked_quantity + ${qty}
    WHERE user_id = ${userId}
      AND card_id = ${cardId}
      AND (quantity - locked_quantity) >= ${qty}
    RETURNING quantity
  `);
  return rowsOf(res).length > 0;
}

export async function unlockUserCards(userId: string, cardId: number, qty: number): Promise<void> {
  if (qty <= 0) return;
  await db.execute(sql`
    UPDATE public.card_warriors_inventory
    SET locked_quantity = GREATEST(0, locked_quantity - ${qty})
    WHERE user_id = ${userId} AND card_id = ${cardId}
  `);
}

export async function transferLockedCards(
  fromUserId: string,
  toUserId: string,
  cardId: number,
  qty: number,
): Promise<boolean> {
  if (qty <= 0) return true;
  const res = await db.execute(sql`
    UPDATE public.card_warriors_inventory
    SET quantity = quantity - ${qty},
        locked_quantity = GREATEST(0, locked_quantity - ${qty})
    WHERE user_id = ${fromUserId}
      AND card_id = ${cardId}
      AND quantity >= ${qty}
    RETURNING quantity
  `);
  if (rowsOf(res).length === 0) return false;
  await addCardToInventory(toUserId, cardId, qty);
  return true;
}

export async function transferUnlockedCards(
  fromUserId: string,
  toUserId: string,
  cardId: number,
  qty: number,
): Promise<boolean> {
  if (qty <= 0) return true;
  const res = await db.execute(sql`
    UPDATE public.card_warriors_inventory
    SET quantity = quantity - ${qty}
    WHERE user_id = ${fromUserId}
      AND card_id = ${cardId}
      AND (quantity - locked_quantity) >= ${qty}
    RETURNING quantity
  `);
  if (rowsOf(res).length === 0) return false;
  await addCardToInventory(toUserId, cardId, qty);
  return true;
}

export async function lockUserPacks(userId: string, packId: PackId, qty: number): Promise<boolean> {
  if (qty <= 0) return true;
  const res = await db.execute(sql`
    UPDATE public.card_warriors_packs
    SET locked_quantity = locked_quantity + ${qty}
    WHERE user_id = ${userId}
      AND pack_id = ${packId}
      AND (quantity - locked_quantity) >= ${qty}
    RETURNING quantity
  `);
  return rowsOf(res).length > 0;
}

export async function unlockUserPacks(userId: string, packId: PackId, qty: number): Promise<void> {
  if (qty <= 0) return;
  await db.execute(sql`
    UPDATE public.card_warriors_packs
    SET locked_quantity = GREATEST(0, locked_quantity - ${qty})
    WHERE user_id = ${userId} AND pack_id = ${packId}
  `);
}

export async function transferLockedPacks(
  fromUserId: string,
  toUserId: string,
  packId: PackId,
  qty: number,
): Promise<boolean> {
  if (qty <= 0) return true;
  const res = await db.execute(sql`
    UPDATE public.card_warriors_packs
    SET quantity = quantity - ${qty},
        locked_quantity = GREATEST(0, locked_quantity - ${qty})
    WHERE user_id = ${fromUserId}
      AND pack_id = ${packId}
      AND quantity >= ${qty}
    RETURNING quantity
  `);
  if (rowsOf(res).length === 0) return false;
  await addPackToInventory(toUserId, packId, qty);
  return true;
}

export async function transferUnlockedPacks(
  fromUserId: string,
  toUserId: string,
  packId: PackId,
  qty: number,
): Promise<boolean> {
  if (qty <= 0) return true;
  const res = await db.execute(sql`
    UPDATE public.card_warriors_packs
    SET quantity = quantity - ${qty}
    WHERE user_id = ${fromUserId}
      AND pack_id = ${packId}
      AND (quantity - locked_quantity) >= ${qty}
    RETURNING quantity
  `);
  if (rowsOf(res).length === 0) return false;
  await addPackToInventory(toUserId, packId, qty);
  return true;
}

/** One-shot per-account marker (stored in the promo redemption ledger, no schema change). */
const STARTER_SAFETY_MARKER = "system:starter-safety-v2";

async function markStarterSafetyApplied(userId: string): Promise<void> {
  await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
    VALUES (${STARTER_SAFETY_MARKER}, ${userId}, 1)
    ON CONFLICT (code_id, user_id) DO NOTHING
  `);
}

/**
 * Guarantees every member can play without spending a single Zeni: if an existing account
 * (created before the full starter grant) has fewer than 25 playable main-deck copies or no
 * valid deck, the official starter collection and deck are topped up exactly once.
 */
async function applyStarterSafetyNet(actor: CwActor): Promise<void> {
  const doneRes = await db.execute(sql`
    SELECT 1 AS ok FROM public.card_warriors_promo_redemptions
    WHERE code_id = ${STARTER_SAFETY_MARKER} AND user_id = ${actor.userId}
    LIMIT 1
  `);
  if (rowsOf(doneRes).length > 0) return;

  const { cards } = await getMemberInventory(actor.userId);
  const owned = new Map<number, number>(cards.map((c) => [c.cardId, c.quantity]));
  const decks = await getMemberDecks(actor.userId);
  const deckIsUsable = (d: CwDeck): boolean =>
    validateDeck(d.mainCards, d.spCards, owned).errors.every((e) =>
      e.startsWith("unknown_card:"),
    ) && d.mainCards.length === MAIN_DECK_SIZE;
  const hasUsableDeck = decks.some(deckIsUsable);

  if (countPlayableMainCopies(owned) >= MAIN_DECK_SIZE && hasUsableDeck) {
    await markStarterSafetyApplied(actor.userId);
    return;
  }

  const starter = buildStarterGrant();
  for (const [cardId, qty] of starter.inventory.entries()) {
    const have = owned.get(cardId) ?? 0;
    if (have < qty) await addCardToInventory(actor.userId, cardId, qty - have);
  }

  if (!hasUsableDeck) {
    await db.execute(sql`
      UPDATE public.card_warriors_decks SET is_active = FALSE WHERE user_id = ${actor.userId}
    `);
    await db.execute(sql`
      INSERT INTO public.card_warriors_decks (id, user_id, name, main_cards, sp_cards, sleeve, is_active)
      VALUES (
        ${crypto.randomUUID()},
        ${actor.userId},
        ${"Deck Départ — Guerriers Z"},
        ${JSON.stringify(starter.mainCards)}::jsonb,
        ${JSON.stringify(starter.spCards)}::jsonb,
        ${"0000"},
        TRUE
      )
    `);
  }
  await markStarterSafetyApplied(actor.userId);
}

/**
 * Ensures the signed-in member has a Card Warriors profile, authentic starter deck (25+5),
 * and 1 complimentary Standard Booster Pack on first login.
 */
export async function ensureMemberProfile(actor: CwActor): Promise<CwProfileSummary> {
  await ensureCardWarriorsSchema();

  await db.execute(sql`
    INSERT INTO public.card_warriors_profiles (user_id, discord_id, username, avatar)
    VALUES (${actor.userId}, ${actor.discordId}, ${actor.username}, ${actor.avatar})
    ON CONFLICT (user_id)
    DO UPDATE SET
      discord_id = COALESCE(EXCLUDED.discord_id, public.card_warriors_profiles.discord_id),
      username = EXCLUDED.username,
      avatar = EXCLUDED.avatar,
      updated_at = CURRENT_TIMESTAMP
  `);

  const profRes = await db.execute(sql`
    SELECT p.user_id, p.discord_id, p.username, p.avatar, p.battle_level, p.battle_xp,
           p.rank_points, p.wins, p.losses, p.ragequits, p.pvp_cooldown_until,
           GREATEST(
             COALESCE(p.ai_level_cleared, 0),
             COALESCE((
               SELECT MAX(c.level)::int
               FROM public.card_warriors_campaign_clears c
               WHERE c.user_id = p.user_id
             ), 0)
           ) AS ai_level_cleared,
           p.defeated_bosses, p.seen_card_ids, p.foil_card_ids, p.booster_tickets, p.pity_state, p.active_solo_save, p.ki_shards, p.packs_opened, p.starter_claimed,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_profiles p
    WHERE p.user_id = ${actor.userId}
    LIMIT 1
  `);
  const prof = rowsOf<{
    user_id: string;
    discord_id: string | null;
    username: string;
    avatar: string | null;
    battle_level: number;
    battle_xp: number;
    rank_points: number;
    wins: number;
    losses: number;
    ragequits: number;
    pvp_cooldown_until: string | Date | null;
    ai_level_cleared: number;
    defeated_bosses: unknown;
    seen_card_ids: unknown;
    foil_card_ids: unknown;
    booster_tickets: number;
    pity_state: unknown;
    active_solo_save: unknown;
    ki_shards: number;
    packs_opened: number;
    starter_claimed: boolean;
  }>(profRes)[0];

  if (prof && !prof.starter_claimed) {
    const starter = buildStarterGrant();
    for (const [cardId, qty] of starter.inventory.entries()) {
      await addCardToInventory(actor.userId, cardId, qty);
    }
    const settingsRes = await db
      .execute(sql`SELECT value FROM public.card_warriors_settings WHERE key = 'game' LIMIT 1`)
      .catch(() => null);
    const settingsJson = settingsRes
      ? parseJson<{ economy?: { starterPacks?: number } }>(
          rowsOf<{ value: unknown }>(settingsRes)[0]?.value,
          {},
        )
      : {};
    const starterPacks = Math.max(
      0,
      Math.min(10, Math.trunc(Number(settingsJson.economy?.starterPacks ?? 1))),
    );
    if (starterPacks > 0) {
      await addPackToInventory(actor.userId, "standard", starterPacks);
    }
    const deckId = crypto.randomUUID();
    await db.execute(sql`
      INSERT INTO public.card_warriors_decks (id, user_id, name, main_cards, sp_cards, sleeve, is_active)
      VALUES (
        ${deckId},
        ${actor.userId},
        ${"Deck Départ — Guerriers Z"},
        ${JSON.stringify(starter.mainCards)}::jsonb,
        ${JSON.stringify(starter.spCards)}::jsonb,
        ${"0000"},
        TRUE
      )
    `);
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET starter_claimed = TRUE, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
    await markStarterSafetyApplied(actor.userId);
  } else if (prof) {
    await applyStarterSafetyNet(actor);
  }

  const invStatsRes = await db.execute(sql`
    SELECT COUNT(*) FILTER (WHERE quantity > 0)::int AS unique_cards,
           COALESCE(SUM(GREATEST(0, quantity)), 0)::int AS total_cards,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_inventory
    WHERE user_id = ${actor.userId}
  `);
  const invStats = rowsOf<{ unique_cards: number; total_cards: number }>(invStatsRes)[0];
  const wallet = await getMemberZeni(actor.userId, actor.discordId);
  const siteProg = await getMemberSiteLevel(actor.discordId);
  const claimedSeenMilestones = await getClaimedSeenMilestones(actor.userId);
  const puzzleCompletedToday = await hasCompletedPuzzleToday(actor.userId, currentPuzzleDateKey());

  const rankPoints = num(prof?.rank_points, 1000);
  return {
    userId: actor.userId,
    discordId: actor.discordId,
    username: prof?.username ?? actor.username,
    avatar: prof?.avatar ?? actor.avatar,
    zeni: wallet.zeni,
    zeniSource: wallet.source,
    battleLevel: num(prof?.battle_level, 1),
    battleXp: num(prof?.battle_xp, 0),
    siteLevel: siteProg.level,
    siteXp: siteProg.xp,
    levelHpBonus: computeProfileLevelLeaderHpBonus(siteProg.level),
    rankPoints,
    leagueKey: computeLeague(rankPoints),
    wins: num(prof?.wins, 0),
    losses: num(prof?.losses, 0),
    ragequits: num(prof?.ragequits, 0),
    pvpCooldownUntil: prof?.pvp_cooldown_until
      ? new Date(prof.pvp_cooldown_until).toISOString()
      : null,
    aiLevelCleared: num(prof?.ai_level_cleared, 0),
    defeatedBosses: parseJson<string[]>(prof?.defeated_bosses, []),
    seenCardIds: parseJson<number[]>(prof?.seen_card_ids, [])
      .map((x) => Math.trunc(Number(x)))
      .filter((x) => Number.isFinite(x) && x > 0),
    foilCardIds: parseJson<number[]>(prof?.foil_card_ids, [])
      .map((x) => Math.trunc(Number(x)))
      .filter((x) => Number.isFinite(x) && x > 0),
    boosterTickets: Math.max(0, num(prof?.booster_tickets, 0)),
    pityState: parseJson<Record<string, { leg: number; sup: number }>>(prof?.pity_state, {}),
    claimedSeenMilestones,
    activeSoloSave: parseJson<ActiveSoloSave | null>(prof?.active_solo_save, null),
    puzzleCompletedToday,
    kiShards: num(prof?.ki_shards, 0),
    packsOpened: num(prof?.packs_opened, 0),
    uniqueCards: num(invStats?.unique_cards, 0),
    totalCardsOwned: num(invStats?.total_cards, 0),
    starterClaimed: true,
  };
}

/** Returns PvP Leaderboard ranked by rank_points DESC, wins DESC. */
export async function getPvpLeaderboard(limit = 50): Promise<LeaderboardEntry[]> {
  await ensureCardWarriorsSchema();
  const safeLimit = Math.max(5, Math.min(100, limit));
  const res = await db.execute(sql`
    SELECT user_id, username, avatar, rank_points, pvp_wins, pvp_losses, battle_level, ragequits,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_profiles
    ORDER BY rank_points DESC, pvp_wins DESC, battle_level DESC
    LIMIT ${safeLimit}
  `);
  return rowsOf<{
    user_id: string;
    username: string;
    avatar: string | null;
    rank_points: number;
    pvp_wins: number;
    pvp_losses: number;
    battle_level: number;
    ragequits: number;
  }>(res).map((r, idx) => {
    const wins = num(r.pvp_wins, 0);
    const losses = num(r.pvp_losses, 0);
    const total = wins + losses;
    const rankPoints = num(r.rank_points, 1000);
    return {
      rank: idx + 1,
      userId: r.user_id,
      username: r.username,
      avatar: r.avatar,
      rankPoints,
      leagueKey: computeLeague(rankPoints),
      wins,
      losses,
      winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
      battleLevel: num(r.battle_level, 1),
      ragequits: num(r.ragequits, 0),
    };
  });
}

export async function getMemberInventory(userId: string): Promise<{
  cards: OwnedCardRecord[];
  packs: Record<PackId, { quantity: number; lockedQuantity: number }>;
}> {
  await ensureCardWarriorsSchema();
  const cardRes = await db.execute(sql`
    SELECT card_id, quantity, locked_quantity, first_obtained_at, clock_timestamp() AS _fresh
    FROM public.card_warriors_inventory
    WHERE user_id = ${userId} AND quantity > 0
    ORDER BY card_id ASC
  `);
  const cards: OwnedCardRecord[] = rowsOf<{
    card_id: number;
    quantity: number;
    locked_quantity: number;
    first_obtained_at: string | Date;
  }>(cardRes).map((r) => ({
    cardId: num(r.card_id),
    quantity: num(r.quantity),
    lockedQuantity: num(r.locked_quantity),
    firstObtainedAt: new Date(r.first_obtained_at).toISOString(),
  }));

  const packRes = await db.execute(sql`
    SELECT pack_id, quantity, locked_quantity, clock_timestamp() AS _fresh
    FROM public.card_warriors_packs
    WHERE user_id = ${userId} AND quantity > 0
  `);
  const packs = Object.fromEntries(
    PACK_DEFINITIONS.map((p) => [p.id, { quantity: 0, lockedQuantity: 0 }]),
  ) as Record<PackId, { quantity: number; lockedQuantity: number }>;
  for (const r of rowsOf<{ pack_id: string; quantity: number; locked_quantity: number }>(packRes)) {
    if (r.pack_id in packs) {
      packs[r.pack_id as PackId] = {
        quantity: num(r.quantity),
        lockedQuantity: num(r.locked_quantity),
      };
    }
  }
  return { cards, packs };
}

/** Returns owner count & total copies in circulation for every owned card across all members. */
export async function getGlobalCardCirculationMap(): Promise<
  Record<number, { ownerCount: number; totalCopies: number }>
> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT card_id,
           COUNT(DISTINCT user_id)::int AS owner_count,
           COALESCE(SUM(quantity), 0)::int AS total_copies
    FROM public.card_warriors_inventory
    WHERE quantity > 0
    GROUP BY card_id
  `);
  const out: Record<number, { ownerCount: number; totalCopies: number }> = {};
  for (const row of rowsOf<{ card_id: number; owner_count: number; total_copies: number }>(res)) {
    out[num(row.card_id)] = {
      ownerCount: num(row.owner_count),
      totalCopies: num(row.total_copies),
    };
  }
  return out;
}

/** Returns exact list of members who own a specific card (count + usernames + avatars + copy counts). */
export async function getCardOwners(cardId: number): Promise<CardCirculationSummary> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT i.user_id, i.quantity, p.username, p.avatar
    FROM public.card_warriors_inventory i
    INNER JOIN public.card_warriors_profiles p ON p.user_id = i.user_id
    WHERE i.card_id = ${cardId} AND i.quantity > 0
    ORDER BY i.quantity DESC, p.username ASC
    LIMIT 200
  `);
  const owners: CardOwnerInfo[] = rowsOf<{
    user_id: string;
    quantity: number;
    username: string;
    avatar: string | null;
  }>(res).map((r) => ({
    userId: r.user_id,
    username: r.username,
    avatar: r.avatar,
    quantity: num(r.quantity),
  }));
  const totalCopies = owners.reduce((s, o) => s + o.quantity, 0);
  return {
    cardId,
    ownerCount: owners.length,
    totalCopies,
    owners,
  };
}

async function readActiveFlashEventDiscountPct(): Promise<number> {
  try {
    const res = await db.execute(sql`
      SELECT value, clock_timestamp() AS _fresh
      FROM public.card_warriors_settings
      WHERE key = 'game'
      LIMIT 1
    `);
    const raw = rowsOf<{ value: unknown }>(res)[0]?.value;
    if (!raw) return 0;
    const settings = sanitizeGameSettings(parseJson<Record<string, unknown>>(raw, {}));
    return getActiveFlashEvent(settings)?.packDiscountPercent ?? 0;
  } catch {
    return 0;
  }
}

async function recordFoilCardIds(userId: string, foilIds: number[]): Promise<void> {
  const clean = [...new Set(foilIds.map((x) => Math.trunc(x)).filter((x) => x > 0))];
  if (clean.length === 0) return;
  const incomingJson = JSON.stringify(clean);
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET foil_card_ids = COALESCE((
          SELECT jsonb_agg(DISTINCT val ORDER BY val)
          FROM (
            SELECT (elem)::int AS val
            FROM jsonb_array_elements_text(COALESCE(public.card_warriors_profiles.foil_card_ids, '[]'::jsonb)) AS elem
            WHERE elem ~ '^[0-9]+$'
            UNION
            SELECT (elem)::int AS val
            FROM jsonb_array_elements_text(${incomingJson}::jsonb) AS elem
          ) merged
        ), '[]'::jsonb),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
  `);
}

function applyDiscountToPrice(price: number, discountPct: number): number {
  if (discountPct <= 0) return price;
  return Math.max(100, Math.round((price * (100 - discountPct)) / 100));
}

export async function getDynamicPackQuotes(): Promise<DynamicPackQuote[]> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT pack_id, COUNT(*)::int AS cnt
    FROM public.card_warriors_pack_events
    WHERE created_at >= NOW() - INTERVAL '24 hours'
    GROUP BY pack_id
  `);
  const counts: Partial<Record<PackId, number>> = {};
  for (const row of rowsOf<{ pack_id: string; cnt: number }>(res)) {
    counts[row.pack_id as PackId] = num(row.cnt);
  }
  const discountPct = await readActiveFlashEventDiscountPct();
  const quotes = computeAllPackQuotes(counts);
  if (discountPct <= 0) return quotes;
  return quotes.map((q) => ({
    ...q,
    currentPrice: applyDiscountToPrice(q.currentPrice, discountPct),
    sizePrices: {
      1: applyDiscountToPrice(q.sizePrices[1], discountPct),
      5: applyDiscountToPrice(q.sizePrices[5], discountPct),
      10: applyDiscountToPrice(q.sizePrices[10], discountPct),
    },
  }));
}

/** Buys a booster pack (size 1, 5, or 10) with server Zeni — opens immediately or stores sealed in member inventory. */
export async function buyBoosterPack(params: {
  actor: CwActor;
  packId: PackId;
  packSize?: PackSize;
  quantity: number;
  openImmediately: boolean;
}): Promise<
  | {
      ok: true;
      pricePaid: number;
      newBalance: number;
      packSize: PackSize;
      pulledCards: { card: CwCard; isNew: boolean; foil: boolean }[];
      storedSealed: number;
    }
  | { ok: false; error: string; balance?: number }
> {
  await ensureMemberProfile(params.actor);
  const def = getPackDefinition(params.packId);
  if (!def) return { ok: false, error: "invalid_pack" };

  const season = getCurrentSeasonInfo();
  if (!season.availablePackIds.includes(def.id)) {
    return { ok: false, error: "pack_out_of_season" };
  }

  const packSize: PackSize = params.packSize === 1 ? 1 : params.packSize === 10 ? 10 : 5;
  const qty = Math.max(1, Math.min(10, Math.trunc(params.quantity || 1)));
  if (params.openImmediately && qty > 1) {
    return { ok: false, error: "open_one_at_a_time" };
  }

  const recentRes = await db.execute(sql`
    SELECT COUNT(*)::int AS cnt
    FROM public.card_warriors_pack_events
    WHERE pack_id = ${def.id} AND created_at >= NOW() - INTERVAL '24 hours'
  `);
  const recent = num(rowsOf<{ cnt: number }>(recentRes)[0]?.cnt, 0);
  const quote = computeDynamicPackQuote(def, recent, Date.now(), season);
  const discountPct = await readActiveFlashEventDiscountPct();
  const baseUnitPrice = params.openImmediately ? quote.sizePrices[packSize] : quote.sizePrices[5];
  const unitPrice = applyDiscountToPrice(baseUnitPrice, discountPct);
  const totalCost = unitPrice * qty;

  const debit = await debitMemberZeni(
    params.actor.userId,
    params.actor.discordId,
    totalCost,
    `buy-pack:${def.id}x${packSize}`,
  );
  if (!debit.ok) {
    return { ok: false, error: debit.error ?? "insufficient_zeni", balance: debit.balance };
  }

  await db.execute(sql`
    INSERT INTO public.card_warriors_pack_events (id, user_id, pack_id, price_paid)
    VALUES (${crypto.randomUUID()}, ${params.actor.userId}, ${def.id}, ${unitPrice})
  `);

  if (!params.openImmediately) {
    await addPackToInventory(params.actor.userId, def.id, qty);
    return {
      ok: true,
      pricePaid: totalCost,
      newBalance: debit.balance,
      packSize: 5,
      pulledCards: [],
      storedSealed: qty,
    };
  }

  const allPityBuy = await readUserPity(params.actor.userId);
  const curPityBuy = allPityBuy[def.id] ?? { leg: 0, sup: 0 };
  const pulled = rollBoosterPack(def, packSize, season, {
    legCounter: curPityBuy.leg,
    supCounter: curPityBuy.sup,
  });
  const pulledCards: { card: CwCard; isNew: boolean; foil: boolean }[] = [];
  const foilHits: number[] = [];
  for (const card of pulled) {
    const existingRes = await db.execute(sql`
      SELECT quantity FROM public.card_warriors_inventory
      WHERE user_id = ${params.actor.userId} AND card_id = ${card.id}
      LIMIT 1
    `);
    const prevQty = num(rowsOf<{ quantity: number }>(existingRes)[0]?.quantity, 0);
    await addCardToInventory(params.actor.userId, card.id, 1);
    const isFoil = Math.random() < (card.rarity >= 4 ? 0.14 : 0.08);
    if (isFoil) foilHits.push(card.id);
    pulledCards.push({ card, isNew: prevQty === 0, foil: isFoil });
  }
  await recordFoilCardIds(params.actor.userId, foilHits).catch(() => {});
  await updateUserPityAndFeed({ actor: params.actor, packId: def.id, pulledCards }).catch(() => {});

  const xpGain = packSize === 10 ? 50 : packSize === 5 ? 25 : 8;
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET packs_opened = packs_opened + 1,
        battle_xp = battle_xp + ${xpGain},
        battle_level = GREATEST(1, 1 + FLOOR((battle_xp + ${xpGain}) / 200)::int),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${params.actor.userId}
  `);

  return {
    ok: true,
    pricePaid: totalCost,
    newBalance: debit.balance,
    packSize,
    pulledCards,
    storedSealed: 0,
  };
}

async function ensurePullFeedTable(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.card_warriors_pull_feed (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      card_id INTEGER NOT NULL,
      rarity INTEGER NOT NULL,
      is_foil BOOLEAN NOT NULL DEFAULT FALSE,
      pack_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

export async function listRecentEpicPulls(
  limit = 6,
): Promise<
  {
    id: string;
    username: string;
    cardId: number;
    rarity: number;
    isFoil: boolean;
    packId: string;
    createdAt: string;
  }[]
> {
  try {
    await ensurePullFeedTable();
    const res = await db.execute(sql`
      SELECT id, username, card_id, rarity, is_foil, pack_id, created_at, clock_timestamp() AS _fresh
      FROM public.card_warriors_pull_feed
      ORDER BY created_at DESC
      LIMIT ${Math.max(1, Math.min(20, limit))}
    `);
    return rowsOf<{
      id: string;
      username: string;
      card_id: number;
      rarity: number;
      is_foil: boolean;
      pack_id: string;
      created_at: string | Date;
    }>(res).map((r) => ({
      id: r.id,
      username: r.username,
      cardId: num(r.card_id),
      rarity: num(r.rarity),
      isFoil: Boolean(r.is_foil),
      packId: r.pack_id,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  } catch {
    return [];
  }
}

async function readUserPity(userId: string): Promise<Record<string, { leg: number; sup: number }>> {
  const res = await db.execute(sql`
    SELECT pity_state, clock_timestamp() AS _fresh
    FROM public.card_warriors_profiles
    WHERE user_id = ${userId}
    LIMIT 1
  `);
  return parseJson<Record<string, { leg: number; sup: number }>>(
    rowsOf<{ pity_state: unknown }>(res)[0]?.pity_state,
    {},
  );
}

async function updateUserPityAndFeed(params: {
  actor: CwActor;
  packId: PackId;
  pulledCards: { card: CwCard; isNew: boolean; foil: boolean }[];
}): Promise<{ leg: number; sup: number }> {
  const allPity = await readUserPity(params.actor.userId);
  const cur = allPity[params.packId] ?? { leg: 0, sup: 0 };
  const hasSup = params.pulledCards.some((p) => p.card.rarity >= 5);
  const hasLeg = params.pulledCards.some((p) => p.card.rarity >= 4);
  const next = {
    leg: hasLeg ? 0 : cur.leg + 1,
    sup: hasSup ? 0 : cur.sup + 1,
  };
  allPity[params.packId] = next;
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET pity_state = ${JSON.stringify(allPity)}::jsonb, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${params.actor.userId}
  `);
  const epicHits = params.pulledCards.filter((p) => p.card.rarity >= 4 || p.foil);
  if (epicHits.length > 0) {
    try {
      await ensurePullFeedTable();
      for (const hit of epicHits.slice(0, 2)) {
        await db.execute(sql`
          INSERT INTO public.card_warriors_pull_feed (id, username, card_id, rarity, is_foil, pack_id)
          VALUES (${crypto.randomUUID()}, ${params.actor.username}, ${hit.card.id}, ${hit.card.rarity}, ${hit.foil}, ${params.packId})
        `);
      }
    } catch {
      // non-fatal feed write
    }
  }
  return next;
}

export async function buyWeeklyBundle5Plus1(
  actor: CwActor,
  packId: PackId,
): Promise<
  | { ok: true; pricePaid: number; newBalance: number; storedSealed: number }
  | { ok: false; error: string }
> {
  await ensureMemberProfile(actor);
  const def = getPackDefinition(packId);
  if (!def) return { ok: false, error: "invalid_pack" };
  const season = getCurrentSeasonInfo();
  if (!season.availablePackIds.includes(def.id)) {
    return { ok: false, error: "pack_out_of_season" };
  }
  const key = `bundle-5p1:s${season.seasonNumber}:${def.id}`;
  const lock = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id)
    VALUES (${key}, ${actor.userId})
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf(lock).length === 0) return { ok: false, error: "bundle_already_claimed" };

  const recentRes = await db.execute(sql`
    SELECT COUNT(*)::int AS cnt FROM public.card_warriors_pack_events
    WHERE pack_id = ${def.id} AND created_at >= NOW() - INTERVAL '24 hours'
  `);
  const recent = num(rowsOf<{ cnt: number }>(recentRes)[0]?.cnt, 0);
  const quote = computeDynamicPackQuote(def, recent, Date.now(), season);
  const discountPct = await readActiveFlashEventDiscountPct();
  const unitPrice = applyDiscountToPrice(quote.sizePrices[5], discountPct);
  const bundleCost = unitPrice * 5;
  const debit = await debitMemberZeni(
    actor.userId,
    actor.discordId,
    bundleCost,
    `bundle-5p1:${def.id}`,
  );
  if (!debit.ok) {
    await db
      .execute(sql`
      DELETE FROM public.card_warriors_promo_redemptions WHERE code_id = ${key} AND user_id = ${actor.userId}
    `)
      .catch(() => {});
    return { ok: false, error: debit.error ?? "insufficient_zeni" };
  }
  await addPackToInventory(actor.userId, def.id, 6);
  return { ok: true, pricePaid: bundleCost, newBalance: debit.balance, storedSealed: 6 };
}

export async function redeemBoosterTicket(
  actor: CwActor,
  packId: PackId,
): Promise<
  | {
      ok: true;
      pulledCards: { card: CwCard; isNew: boolean; foil: boolean }[];
      pity: { leg: number; sup: number };
    }
  | { ok: false; error: string }
> {
  await ensureMemberProfile(actor);
  const def = getPackDefinition(packId);
  if (!def) return { ok: false, error: "invalid_pack" };
  const season = getCurrentSeasonInfo();
  if (!season.availablePackIds.includes(def.id)) {
    return { ok: false, error: "pack_out_of_season" };
  }
  const dec = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET booster_tickets = booster_tickets - 1, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId} AND COALESCE(booster_tickets, 0) >= 1
    RETURNING booster_tickets
  `);
  if (rowsOf(dec).length === 0) return { ok: false, error: "no_ticket" };

  const allPity = await readUserPity(actor.userId);
  const curPity = allPity[def.id] ?? { leg: 0, sup: 0 };
  const pulled = rollBoosterPack(def, 5, season, {
    legCounter: curPity.leg,
    supCounter: curPity.sup,
  });
  const pulledCards: { card: CwCard; isNew: boolean; foil: boolean }[] = [];
  const foilHits: number[] = [];
  for (const card of pulled) {
    const existingRes = await db.execute(sql`
      SELECT quantity FROM public.card_warriors_inventory
      WHERE user_id = ${actor.userId} AND card_id = ${card.id}
      LIMIT 1
    `);
    const prevQty = num(rowsOf<{ quantity: number }>(existingRes)[0]?.quantity, 0);
    await addCardToInventory(actor.userId, card.id, 1);
    const isFoil = Math.random() < (card.rarity >= 4 ? 0.14 : 0.08);
    if (isFoil) foilHits.push(card.id);
    pulledCards.push({ card, isNew: prevQty === 0, foil: isFoil });
  }
  await recordFoilCardIds(actor.userId, foilHits).catch(() => {});
  const pity = await updateUserPityAndFeed({ actor, packId: def.id, pulledCards });
  return { ok: true, pulledCards, pity };
}

/** Opens one sealed booster pack already held in the member's inventory. */
export async function openSealedBoosterPack(
  actor: CwActor,
  packId: PackId,
): Promise<
  | { ok: true; pulledCards: { card: CwCard; isNew: boolean; foil: boolean }[] }
  | { ok: false; error: string }
> {
  await ensureMemberProfile(actor);
  const def = getPackDefinition(packId);
  if (!def) return { ok: false, error: "invalid_pack" };

  const decRes = await db.execute(sql`
    UPDATE public.card_warriors_packs
    SET quantity = quantity - 1
    WHERE user_id = ${actor.userId}
      AND pack_id = ${def.id}
      AND (quantity - locked_quantity) >= 1
    RETURNING quantity
  `);
  if (rowsOf(decRes).length === 0) {
    return { ok: false, error: "no_sealed_pack" };
  }

  const pulled = rollBoosterPack(def);
  const pulledCards: { card: CwCard; isNew: boolean; foil: boolean }[] = [];
  const foilHits: number[] = [];
  for (const card of pulled) {
    const existingRes = await db.execute(sql`
      SELECT quantity FROM public.card_warriors_inventory
      WHERE user_id = ${actor.userId} AND card_id = ${card.id}
      LIMIT 1
    `);
    const prevQty = num(rowsOf<{ quantity: number }>(existingRes)[0]?.quantity, 0);
    await addCardToInventory(actor.userId, card.id, 1);
    const isFoil = Math.random() < (card.rarity >= 4 ? 0.14 : 0.08);
    if (isFoil) foilHits.push(card.id);
    pulledCards.push({ card, isNew: prevQty === 0, foil: isFoil });
  }
  await recordFoilCardIds(actor.userId, foilHits).catch(() => {});

  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET packs_opened = packs_opened + 1,
        battle_xp = battle_xp + 25,
        battle_level = GREATEST(1, 1 + FLOOR((battle_xp + 25) / 200)::int),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);

  return { ok: true, pulledCards };
}

export async function getMemberDecks(userId: string): Promise<CwDeck[]> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT id, name, main_cards, sp_cards, sleeve, perk_id, perk_card_id, is_active, updated_at,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_decks
    WHERE user_id = ${userId}
    ORDER BY is_active DESC, updated_at DESC
  `);
  return rowsOf<{
    id: string;
    name: string;
    main_cards: unknown;
    sp_cards: unknown;
    sleeve: string;
    perk_id: string | null;
    perk_card_id: number | null;
    is_active: boolean;
    updated_at: string | Date;
  }>(res).map((r) => ({
    id: r.id,
    name: r.name,
    mainCards: parseJson<number[]>(r.main_cards, []),
    spCards: parseJson<number[]>(r.sp_cards, []),
    sleeve: r.sleeve || "0000",
    perkId: r.perk_id ?? null,
    perkCardId:
      r.perk_card_id !== null && r.perk_card_id !== undefined ? num(r.perk_card_id) : null,
    isActive: Boolean(r.is_active),
    updatedAt: new Date(r.updated_at).toISOString(),
  }));
}

export async function saveMemberDeck(params: {
  actor: CwActor;
  deckId?: string;
  name: string;
  mainCards: number[];
  spCards: number[];
  sleeve?: string;
  perkId?: string | null;
  perkCardId?: number | null;
  setActive?: boolean;
}): Promise<{ ok: true; deck: CwDeck } | { ok: false; error: string; details?: string[] }> {
  const prof = await ensureMemberProfile(params.actor);
  const { cards } = await getMemberInventory(params.actor.userId);
  const ownedMap = new Map<number, number>(cards.map((c) => [c.cardId, c.quantity]));
  const check = validateDeck(params.mainCards, params.spCards, ownedMap);
  if (!check.valid) {
    return { ok: false, error: "invalid_deck", details: check.errors };
  }

  // Strictly validate equipped achievement perk server-side (1 max per deck, never trust client)
  const existingDecks = await getMemberDecks(params.actor.userId);
  const unlockedPerks = getUnlockedPerkIds({
    profile: prof,
    inventory: cards,
    decks: existingDecks,
    defeatedBosses: prof.defeatedBosses,
  });
  const perkRes = sanitizeDeckPerkSelection({
    perkId: params.perkId,
    perkCardId: params.perkCardId,
    mainCards: params.mainCards,
    unlockedPerkIds: unlockedPerks,
  });
  if (perkRes.error) {
    return { ok: false, error: perkRes.error };
  }

  const safeName = params.name.trim().slice(0, 40) || "Deck Guerrier";
  const safeSleeve =
    params.sleeve && (CARD_SLEEVES as readonly string[]).includes(params.sleeve)
      ? params.sleeve
      : "0000";

  if (params.setActive) {
    await db.execute(sql`
      UPDATE public.card_warriors_decks
      SET is_active = FALSE
      WHERE user_id = ${params.actor.userId}
    `);
  }

  const deckId = params.deckId?.trim() || crypto.randomUUID();
  const existsRes = await db.execute(sql`
    SELECT id FROM public.card_warriors_decks
    WHERE id = ${deckId} AND user_id = ${params.actor.userId}
    LIMIT 1
  `);
  const exists = rowsOf(existsRes).length > 0;

  if (exists) {
    await db.execute(sql`
      UPDATE public.card_warriors_decks
      SET name = ${safeName},
          main_cards = ${JSON.stringify(params.mainCards)}::jsonb,
          sp_cards = ${JSON.stringify(params.spCards)}::jsonb,
          sleeve = ${safeSleeve},
          perk_id = ${perkRes.perkId},
          perk_card_id = ${perkRes.perkCardId}::integer,
          is_active = COALESCE(${params.setActive ?? null}, is_active),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${deckId} AND user_id = ${params.actor.userId}
    `);
  } else {
    const countRes = await db.execute(sql`
      SELECT COUNT(*)::int AS cnt FROM public.card_warriors_decks WHERE user_id = ${params.actor.userId}
    `);
    if (num(rowsOf<{ cnt: number }>(countRes)[0]?.cnt, 0) >= 12) {
      return { ok: false, error: "max_decks_reached" };
    }
    await db.execute(sql`
      INSERT INTO public.card_warriors_decks (
        id, user_id, name, main_cards, sp_cards, sleeve, perk_id, perk_card_id, is_active
      )
      VALUES (
        ${deckId},
        ${params.actor.userId},
        ${safeName},
        ${JSON.stringify(params.mainCards)}::jsonb,
        ${JSON.stringify(params.spCards)}::jsonb,
        ${safeSleeve},
        ${perkRes.perkId},
        ${perkRes.perkCardId}::integer,
        ${Boolean(params.setActive)}
      )
    `);
  }

  const decks = await getMemberDecks(params.actor.userId);
  const saved = decks.find((d) => d.id === deckId) ?? decks[0]!;
  return { ok: true, deck: saved };
}

export async function deleteMemberDeck(actor: CwActor, deckId: string): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    DELETE FROM public.card_warriors_decks
    WHERE id = ${deckId} AND user_id = ${actor.userId}
    RETURNING id
  `);
  return rowsOf(res).length > 0;
}

// --- Marketplace ---

export async function listActiveMarketListings(): Promise<MarketListing[]> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT id, seller_id, seller_name, seller_avatar, item_kind, card_id, pack_id,
           quantity, price_zeni, listing_type, auction_ends_at, highest_bid_zeni,
           highest_bidder_id, highest_bidder_name, bid_count, status, created_at
    FROM public.card_warriors_market
    WHERE status = 'active'
    ORDER BY created_at DESC
    LIMIT 120
  `);
  return rowsOf<{
    id: string;
    seller_id: string;
    seller_name: string;
    seller_avatar: string | null;
    item_kind: "card" | "pack";
    card_id: number | null;
    pack_id: PackId | null;
    quantity: number;
    price_zeni: number;
    listing_type: string | null;
    auction_ends_at: string | Date | null;
    highest_bid_zeni: number | null;
    highest_bidder_id: string | null;
    highest_bidder_name: string | null;
    bid_count: number | null;
    status: "active" | "sold" | "cancelled";
    created_at: string | Date;
  }>(res).map((r) => ({
    id: r.id,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    sellerAvatar: r.seller_avatar,
    itemKind: r.item_kind,
    cardId: r.card_id !== null ? num(r.card_id) : null,
    packId: r.pack_id,
    quantity: num(r.quantity, 1),
    priceZeni: num(r.price_zeni),
    listingType: r.listing_type === "auction" ? "auction" : "fixed",
    auctionEndsAt: r.auction_ends_at ? new Date(r.auction_ends_at).toISOString() : null,
    highestBidZeni: num(r.highest_bid_zeni, 0),
    highestBidderId: r.highest_bidder_id ?? null,
    highestBidderName: r.highest_bidder_name ?? null,
    bidCount: num(r.bid_count, 0),
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function createMarketListing(params: {
  actor: CwActor;
  itemKind: "card" | "pack";
  cardId?: number;
  packId?: PackId;
  quantity: number;
  priceZeni: number;
}): Promise<{ ok: true; listingId: string } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const qty = Math.max(1, Math.min(20, Math.trunc(params.quantity || 1)));
  const price = Math.max(10, Math.min(1_000_000, Math.trunc(params.priceZeni || 0)));

  if (params.itemKind === "card") {
    const cid = Math.trunc(params.cardId ?? 0);
    if (!CARD_BY_ID.has(cid)) return { ok: false, error: "invalid_card" };
    const locked = await lockUserCards(params.actor.userId, cid, qty);
    if (!locked) return { ok: false, error: "insufficient_cards" };
    const id = crypto.randomUUID();
    await db.execute(sql`
      INSERT INTO public.card_warriors_market (
        id, seller_id, seller_name, seller_avatar, item_kind, card_id, pack_id, quantity, price_zeni, status
      )
      VALUES (
        ${id}, ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
        ${"card"}, ${cid}, NULL, ${qty}, ${price}, ${"active"}
      )
    `);
    return { ok: true, listingId: id };
  }

  const pid = params.packId;
  if (!pid || !getPackDefinition(pid)) return { ok: false, error: "invalid_pack" };
  const locked = await lockUserPacks(params.actor.userId, pid, qty);
  if (!locked) return { ok: false, error: "insufficient_packs" };
  const id = crypto.randomUUID();
  await db.execute(sql`
    INSERT INTO public.card_warriors_market (
      id, seller_id, seller_name, seller_avatar, item_kind, card_id, pack_id, quantity, price_zeni, status
    )
    VALUES (
      ${id}, ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
      ${"pack"}, NULL, ${pid}, ${qty}, ${price}, ${"active"}
    )
  `);
  return { ok: true, listingId: id };
}

export async function buyMarketListing(
  actor: CwActor,
  listingId: string,
): Promise<{ ok: true; newBalance: number } | { ok: false; error: string }> {
  await ensureMemberProfile(actor);
  const res = await db.execute(sql`
    SELECT id, seller_id, item_kind, card_id, pack_id, quantity, price_zeni, status
    FROM public.card_warriors_market
    WHERE id = ${listingId}
    LIMIT 1
  `);
  const row = rowsOf<{
    id: string;
    seller_id: string;
    item_kind: "card" | "pack";
    card_id: number | null;
    pack_id: PackId | null;
    quantity: number;
    price_zeni: number;
    status: string;
  }>(res)[0];

  if (!row || row.status !== "active") return { ok: false, error: "listing_unavailable" };
  if (row.seller_id === actor.userId) return { ok: false, error: "cannot_buy_own_listing" };

  // Claim fixed-price listing atomically before moving funds (never lets fixed-buy steal an auction!)
  const claimRes = await db.execute(sql`
    UPDATE public.card_warriors_market
    SET status = 'sold', buyer_id = ${actor.userId}, sold_at = CURRENT_TIMESTAMP
    WHERE id = ${listingId}
      AND status = 'active'
      AND COALESCE(listing_type, 'fixed') = 'fixed'
    RETURNING id
  `);
  if (rowsOf(claimRes).length === 0) return { ok: false, error: "listing_unavailable" };

  const debit = await debitMemberZeni(
    actor.userId,
    actor.discordId,
    num(row.price_zeni),
    `market-buy:${listingId}`,
  );
  if (!debit.ok) {
    // Revert claim
    await db.execute(sql`
      UPDATE public.card_warriors_market
      SET status = 'active', buyer_id = NULL, sold_at = NULL
      WHERE id = ${listingId}
    `);
    return { ok: false, error: debit.error ?? "insufficient_zeni" };
  }

  let transferred = false;
  if (row.item_kind === "card" && row.card_id !== null) {
    transferred = await transferLockedCards(
      row.seller_id,
      actor.userId,
      num(row.card_id),
      num(row.quantity),
    );
  } else if (row.item_kind === "pack" && row.pack_id) {
    transferred = await transferLockedPacks(
      row.seller_id,
      actor.userId,
      row.pack_id,
      num(row.quantity),
    );
  }

  if (!transferred) {
    await creditMemberZeni(
      actor.userId,
      actor.discordId,
      num(row.price_zeni),
      `market-refund:${listingId}`,
    );
    await db.execute(sql`
      UPDATE public.card_warriors_market SET status = 'cancelled' WHERE id = ${listingId}
    `);
    return { ok: false, error: "seller_item_missing" };
  }

  const sellerDiscordId = await resolveDiscordIdForUser(row.seller_id);
  await creditMemberZeni(
    row.seller_id,
    sellerDiscordId,
    num(row.price_zeni),
    `market-sale:${listingId}`,
  );
  return { ok: true, newBalance: debit.balance };
}

export async function cancelMarketListing(
  actor: CwActor,
  listingId: string,
): Promise<{ ok: boolean; error?: string }> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    UPDATE public.card_warriors_market
    SET status = 'cancelled'
    WHERE id = ${listingId} AND seller_id = ${actor.userId} AND status = 'active'
    RETURNING item_kind, card_id, pack_id, quantity
  `);
  const row = rowsOf<{
    item_kind: "card" | "pack";
    card_id: number | null;
    pack_id: PackId | null;
    quantity: number;
  }>(res)[0];
  if (!row) return { ok: false, error: "listing_not_found" };

  if (row.item_kind === "card" && row.card_id !== null) {
    await unlockUserCards(actor.userId, num(row.card_id), num(row.quantity));
  } else if (row.item_kind === "pack" && row.pack_id) {
    await unlockUserPacks(actor.userId, row.pack_id, num(row.quantity));
  }
  return { ok: true };
}

// --- Direct P2P Trades (Cards + Sealed Packs + Zeni) ---

function sanitizeBundle(raw: Partial<TradeBundle> | undefined): TradeBundle {
  const cardMap = new Map<number, number>();
  for (const item of raw?.cards ?? []) {
    const cid = Math.trunc(Number(item?.cardId));
    const qty = Math.max(0, Math.min(20, Math.trunc(Number(item?.quantity) || 0)));
    if (CARD_BY_ID.has(cid) && qty > 0) {
      cardMap.set(cid, (cardMap.get(cid) ?? 0) + qty);
    }
  }
  const packMap = new Map<PackId, number>();
  for (const item of raw?.packs ?? []) {
    const pid = item?.packId;
    const qty = Math.max(0, Math.min(20, Math.trunc(Number(item?.quantity) || 0)));
    if (pid && getPackDefinition(pid) && qty > 0) {
      packMap.set(pid, (packMap.get(pid) ?? 0) + qty);
    }
  }
  const zeni = Math.max(0, Math.min(1_000_000, Math.trunc(Number(raw?.zeni) || 0)));
  return {
    cards: [...cardMap.entries()].map(([cardId, quantity]) => ({ cardId, quantity })),
    packs: [...packMap.entries()].map(([packId, quantity]) => ({ packId, quantity })),
    zeni,
  };
}

function bundleHasItems(b: TradeBundle): boolean {
  return b.cards.length > 0 || b.packs.length > 0 || b.zeni > 0;
}

export async function listKnownMembers(excludeUserId?: string): Promise<
  {
    userId: string;
    discordId: string | null;
    username: string;
    avatar: string | null;
    uniqueCards: number;
    rankPoints: number;
  }[]
> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT p.user_id, p.discord_id, p.username, p.avatar, p.rank_points,
           COUNT(i.card_id) FILTER (WHERE i.quantity > 0)::int AS unique_cards
    FROM public.card_warriors_profiles p
    LEFT JOIN public.card_warriors_inventory i ON i.user_id = p.user_id
    GROUP BY p.user_id, p.discord_id, p.username, p.avatar, p.rank_points
    ORDER BY p.rank_points DESC, p.updated_at DESC
    LIMIT 100
  `);
  return rowsOf<{
    user_id: string;
    discord_id: string | null;
    username: string;
    avatar: string | null;
    rank_points: number;
    unique_cards: number;
  }>(res)
    .filter((r) => r.user_id !== excludeUserId)
    .map((r) => ({
      userId: r.user_id,
      discordId: r.discord_id ?? null,
      username: r.username,
      avatar: r.avatar,
      rankPoints: num(r.rank_points, 1000),
      uniqueCards: num(r.unique_cards, 0),
    }));
}

export async function listMemberTrades(userId: string): Promise<TradeOffer[]> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT id, proposer_id, proposer_name, proposer_avatar,
           recipient_id, recipient_name, recipient_avatar,
           offered, requested, note, status, created_at, updated_at
    FROM public.card_warriors_trades
    WHERE proposer_id = ${userId} OR recipient_id = ${userId}
    ORDER BY created_at DESC
    LIMIT 60
  `);
  return rowsOf<{
    id: string;
    proposer_id: string;
    proposer_name: string;
    proposer_avatar: string | null;
    recipient_id: string;
    recipient_name: string;
    recipient_avatar: string | null;
    offered: unknown;
    requested: unknown;
    note: string | null;
    status: "pending" | "accepted" | "declined" | "cancelled";
    created_at: string | Date;
    updated_at: string | Date;
  }>(res).map((r) => ({
    id: r.id,
    proposerId: r.proposer_id,
    proposerName: r.proposer_name,
    proposerAvatar: r.proposer_avatar,
    recipientId: r.recipient_id,
    recipientName: r.recipient_name,
    recipientAvatar: r.recipient_avatar,
    offered: parseJson<TradeBundle>(r.offered, { cards: [], packs: [], zeni: 0 }),
    requested: parseJson<TradeBundle>(r.requested, { cards: [], packs: [], zeni: 0 }),
    note: r.note,
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  }));
}

export async function createTradeOffer(params: {
  actor: CwActor;
  recipientUserId: string;
  offered: Partial<TradeBundle>;
  requested: Partial<TradeBundle>;
  note?: string;
}): Promise<{ ok: true; tradeId: string } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  if (!params.recipientUserId || params.recipientUserId === params.actor.userId) {
    return { ok: false, error: "invalid_recipient" };
  }
  const recRes = await db.execute(sql`
    SELECT user_id, username, avatar FROM public.card_warriors_profiles
    WHERE user_id = ${params.recipientUserId} LIMIT 1
  `);
  const recipient = rowsOf<{ user_id: string; username: string; avatar: string | null }>(recRes)[0];
  if (!recipient) return { ok: false, error: "recipient_not_found" };

  const offered = sanitizeBundle(params.offered);
  const requested = sanitizeBundle(params.requested);
  if (!bundleHasItems(offered) && !bundleHasItems(requested)) {
    return { ok: false, error: "empty_trade" };
  }

  // Lock offered cards & packs (rollback if any fails)
  const lockedCards: { cardId: number; quantity: number }[] = [];
  const lockedPacks: { packId: PackId; quantity: number }[] = [];

  const rollbackLocks = async () => {
    for (const c of lockedCards) await unlockUserCards(params.actor.userId, c.cardId, c.quantity);
    for (const p of lockedPacks) await unlockUserPacks(params.actor.userId, p.packId, p.quantity);
  };

  for (const c of offered.cards) {
    const ok = await lockUserCards(params.actor.userId, c.cardId, c.quantity);
    if (!ok) {
      await rollbackLocks();
      return { ok: false, error: "insufficient_offered_cards" };
    }
    lockedCards.push(c);
  }
  for (const p of offered.packs) {
    const ok = await lockUserPacks(params.actor.userId, p.packId, p.quantity);
    if (!ok) {
      await rollbackLocks();
      return { ok: false, error: "insufficient_offered_packs" };
    }
    lockedPacks.push(p);
  }
  if (offered.zeni > 0) {
    const debit = await debitMemberZeni(
      params.actor.userId,
      params.actor.discordId,
      offered.zeni,
      "trade-escrow",
    );
    if (!debit.ok) {
      await rollbackLocks();
      return { ok: false, error: debit.error ?? "insufficient_zeni" };
    }
  }

  const tradeId = crypto.randomUUID();
  const safeNote = params.note?.trim().slice(0, 200) || null;
  await db.execute(sql`
    INSERT INTO public.card_warriors_trades (
      id, proposer_id, proposer_name, proposer_avatar,
      recipient_id, recipient_name, recipient_avatar,
      offered, requested, note, status
    )
    VALUES (
      ${tradeId}, ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
      ${recipient.user_id}, ${recipient.username}, ${recipient.avatar},
      ${JSON.stringify(offered)}::jsonb, ${JSON.stringify(requested)}::jsonb,
      ${safeNote}, ${"pending"}
    )
  `);
  return { ok: true, tradeId };
}

export async function respondToTradeOffer(params: {
  actor: CwActor;
  tradeId: string;
  action: "accept" | "decline" | "cancel";
}): Promise<{ ok: boolean; error?: string }> {
  await ensureMemberProfile(params.actor);
  const res = await db.execute(sql`
    SELECT id, proposer_id, recipient_id, offered, requested, status
    FROM public.card_warriors_trades
    WHERE id = ${params.tradeId}
    LIMIT 1
  `);
  const trade = rowsOf<{
    id: string;
    proposer_id: string;
    recipient_id: string;
    offered: unknown;
    requested: unknown;
    status: string;
  }>(res)[0];

  if (!trade || trade.status !== "pending") return { ok: false, error: "trade_not_pending" };
  const offered = parseJson<TradeBundle>(trade.offered, { cards: [], packs: [], zeni: 0 });
  const requested = parseJson<TradeBundle>(trade.requested, { cards: [], packs: [], zeni: 0 });

  const refundProposer = async () => {
    for (const c of offered.cards) await unlockUserCards(trade.proposer_id, c.cardId, c.quantity);
    for (const p of offered.packs) await unlockUserPacks(trade.proposer_id, p.packId, p.quantity);
    if (offered.zeni > 0) {
      const propDiscord = await resolveDiscordIdForUser(trade.proposer_id);
      await creditMemberZeni(
        trade.proposer_id,
        propDiscord,
        offered.zeni,
        `trade-refund:${trade.id}`,
      );
    }
  };

  if (params.action === "cancel") {
    if (trade.proposer_id !== params.actor.userId) return { ok: false, error: "forbidden" };
    const upd = await db.execute(sql`
      UPDATE public.card_warriors_trades
      SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
      WHERE id = ${trade.id} AND status = 'pending'
      RETURNING id
    `);
    if (rowsOf(upd).length === 0) return { ok: false, error: "trade_not_pending" };
    await refundProposer();
    return { ok: true };
  }

  if (params.action === "decline") {
    if (trade.recipient_id !== params.actor.userId) return { ok: false, error: "forbidden" };
    const upd = await db.execute(sql`
      UPDATE public.card_warriors_trades
      SET status = 'declined', updated_at = CURRENT_TIMESTAMP
      WHERE id = ${trade.id} AND status = 'pending'
      RETURNING id
    `);
    if (rowsOf(upd).length === 0) return { ok: false, error: "trade_not_pending" };
    await refundProposer();
    return { ok: true };
  }

  // Accept
  if (trade.recipient_id !== params.actor.userId) return { ok: false, error: "forbidden" };

  // Verify & lock recipient's requested items first
  const recLockedCards: { cardId: number; quantity: number }[] = [];
  const recLockedPacks: { packId: PackId; quantity: number }[] = [];
  const rollbackRec = async () => {
    for (const c of recLockedCards)
      await unlockUserCards(params.actor.userId, c.cardId, c.quantity);
    for (const p of recLockedPacks)
      await unlockUserPacks(params.actor.userId, p.packId, p.quantity);
  };

  for (const c of requested.cards) {
    const ok = await lockUserCards(params.actor.userId, c.cardId, c.quantity);
    if (!ok) {
      await rollbackRec();
      return { ok: false, error: "insufficient_requested_cards" };
    }
    recLockedCards.push(c);
  }
  for (const p of requested.packs) {
    const ok = await lockUserPacks(params.actor.userId, p.packId, p.quantity);
    if (!ok) {
      await rollbackRec();
      return { ok: false, error: "insufficient_requested_packs" };
    }
    recLockedPacks.push(p);
  }
  if (requested.zeni > 0) {
    const debit = await debitMemberZeni(
      params.actor.userId,
      params.actor.discordId,
      requested.zeni,
      `trade-accept:${trade.id}`,
    );
    if (!debit.ok) {
      await rollbackRec();
      return { ok: false, error: debit.error ?? "insufficient_zeni" };
    }
  }

  const claim = await db.execute(sql`
    UPDATE public.card_warriors_trades
    SET status = 'accepted', updated_at = CURRENT_TIMESTAMP
    WHERE id = ${trade.id} AND status = 'pending'
    RETURNING id
  `);
  if (rowsOf(claim).length === 0) {
    await rollbackRec();
    if (requested.zeni > 0) {
      await creditMemberZeni(
        params.actor.userId,
        params.actor.discordId,
        requested.zeni,
        `trade-revert:${trade.id}`,
      );
    }
    return { ok: false, error: "trade_not_pending" };
  }

  // Execute swaps
  for (const c of offered.cards) {
    await transferLockedCards(trade.proposer_id, trade.recipient_id, c.cardId, c.quantity);
  }
  for (const p of offered.packs) {
    await transferLockedPacks(trade.proposer_id, trade.recipient_id, p.packId, p.quantity);
  }
  if (offered.zeni > 0) {
    await creditMemberZeni(
      params.actor.userId,
      params.actor.discordId,
      offered.zeni,
      `trade-recv:${trade.id}`,
    );
  }

  for (const c of requested.cards) {
    await transferLockedCards(trade.recipient_id, trade.proposer_id, c.cardId, c.quantity);
  }
  for (const p of requested.packs) {
    await transferLockedPacks(trade.recipient_id, trade.proposer_id, p.packId, p.quantity);
  }
  if (requested.zeni > 0) {
    const propDiscord = await resolveDiscordIdForUser(trade.proposer_id);
    await creditMemberZeni(
      trade.proposer_id,
      propDiscord,
      requested.zeni,
      `trade-recv:${trade.id}`,
    );
  }

  return { ok: true };
}
