// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { computeCardWarriorsAchievements } from "./achievements";
import { computeLeague } from "./campaign";
import { CARD_BY_ID } from "./catalog";
import {
  addCardToInventory,
  addPackToInventory,
  creditMemberZeni,
  debitMemberZeni,
  ensureCardWarriorsSchema,
  getMemberDecks,
  getMemberInventory,
  getMemberZeni,
  num,
  parseJson,
  resolveDiscordIdForUser,
  rowsOf,
} from "./db-core";
import { syncCustomCardsIntoCatalog } from "./db-extras";
import { getPackDefinition, PACK_DEFINITIONS } from "./packs";
import type { OwnedCardRecord, PackId, PvpLeagueKey } from "./types";

export interface PublicPlayerProfileView {
  userId: string;
  discordId: string | null;
  username: string;
  avatar: string | null;
  rankPoints: number;
  leagueKey: PvpLeagueKey;
  pvpWins: number;
  pvpLosses: number;
  winRate: number;
  ragequits: number;
  battleLevel: number;
  aiLevelCleared: number;
  unlockedBadgesCount: number;
  totalBadgesCount: number;
  activeDeckName: string | null;
  activeDeckPerkId: string | null;
  uniqueCards: number;
  totalCopies: number;
  cards: OwnedCardRecord[];
}

export interface AdminPlayerSummary {
  userId: string;
  discordId: string | null;
  username: string;
  avatar: string | null;
  rankPoints: number;
  leagueKey: PvpLeagueKey;
  pvpWins: number;
  pvpLosses: number;
  kiShards: number;
  packsOpened: number;
  uniqueCards: number;
}

export interface AdminPlayerDetail extends AdminPlayerSummary {
  zeni: number;
  zeniSource: "server" | "local";
  packs: Record<PackId, { quantity: number; lockedQuantity: number }>;
  cards: OwnedCardRecord[];
}

/** Public read-only player profile & collection inspector (used by PvP Leaderboard modal). */
export async function getPublicPlayerProfile(
  rawUserId: string,
): Promise<PublicPlayerProfileView | null> {
  await ensureCardWarriorsSchema();
  await syncCustomCardsIntoCatalog().catch(() => {});
  const userId = decodeURIComponent(rawUserId).trim();
  if (!userId) return null;

  const profRes = await db.execute(sql`
    SELECT p.user_id, p.discord_id, p.username, p.avatar, p.battle_level, p.battle_xp,
           p.rank_points, p.wins, p.losses, p.pvp_wins, p.pvp_losses, p.ragequits,
           GREATEST(
             COALESCE(p.ai_level_cleared, 0),
             COALESCE((
               SELECT MAX(c.level)::int
               FROM public.card_warriors_campaign_clears c
               WHERE c.user_id = p.user_id
             ), 0)
           ) AS ai_level_cleared,
           p.defeated_bosses, p.ki_shards, p.packs_opened, p.starter_claimed,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_profiles p
    WHERE p.user_id = ${userId} OR p.discord_id = ${userId}
    LIMIT 1
  `);
  const row = rowsOf<{
    user_id: string;
    discord_id: string | null;
    username: string;
    avatar: string | null;
    battle_level: number;
    battle_xp: number;
    rank_points: number;
    wins: number;
    losses: number;
    pvp_wins: number;
    pvp_losses: number;
    ragequits: number;
    ai_level_cleared: number;
    defeated_bosses: unknown;
    ki_shards: number;
    packs_opened: number;
    starter_claimed: boolean;
  }>(profRes)[0];
  if (!row) return null;

  const inv = await getMemberInventory(userId);
  const decks = await getMemberDecks(userId);
  const activeDeck = decks.find((d) => d.isActive) ?? decks[0] ?? null;
  const pvpWins = num(row.pvp_wins, 0);
  const pvpLosses = num(row.pvp_losses, 0);
  const totalMatches = pvpWins + pvpLosses;
  const winRate = totalMatches > 0 ? Math.round((pvpWins / totalMatches) * 100) : 0;
  const rankPoints = num(row.rank_points, 1000);
  const defeatedBosses = parseJson<string[]>(row.defeated_bosses, []);
  const totalCopies = inv.cards.reduce((s, c) => s + Math.max(0, c.quantity), 0);

  const badges = computeCardWarriorsAchievements({
    profile: {
      userId: row.user_id,
      discordId: row.discord_id,
      username: row.username,
      avatar: row.avatar,
      zeni: 0,
      zeniSource: "local",
      battleLevel: num(row.battle_level, 1),
      battleXp: num(row.battle_xp, 0),
      rankPoints,
      leagueKey: computeLeague(rankPoints),
      wins: num(row.wins, 0),
      losses: num(row.losses, 0),
      ragequits: num(row.ragequits, 0),
      pvpCooldownUntil: null,
      aiLevelCleared: num(row.ai_level_cleared, 0),
      defeatedBosses,
      kiShards: num(row.ki_shards, 0),
      packsOpened: num(row.packs_opened, 0),
      uniqueCards: inv.cards.length,
      totalCardsOwned: totalCopies,
      starterClaimed: Boolean(row.starter_claimed),
    },
    inventory: inv.cards,
    decks,
    defeatedBosses,
  });

  return {
    userId: row.user_id,
    discordId: row.discord_id,
    username: row.username,
    avatar: row.avatar,
    rankPoints,
    leagueKey: computeLeague(rankPoints),
    pvpWins,
    pvpLosses,
    winRate,
    ragequits: num(row.ragequits, 0),
    battleLevel: num(row.battle_level, 1),
    aiLevelCleared: num(row.ai_level_cleared, 0),
    unlockedBadgesCount: badges.filter((b) => b.unlocked).length,
    totalBadgesCount: badges.length,
    activeDeckName: activeDeck?.name ?? null,
    activeDeckPerkId: activeDeck?.perkId ?? null,
    uniqueCards: inv.cards.length,
    totalCopies,
    cards: inv.cards.filter((c) => c.quantity > 0),
  };
}

/** Public member picker search by username, userId, or Discord ID (excludes private economy fields). */
export interface PublicPlayerSearchResult {
  userId: string;
  discordId: string | null;
  username: string;
  avatar: string | null;
  uniqueCards: number;
  rankPoints: number;
}

export async function searchPublicPlayers(
  query: string,
  excludeUserId?: string,
): Promise<PublicPlayerSearchResult[]> {
  await ensureCardWarriorsSchema();
  const q = query.trim().toLowerCase();
  const discordNeedle = q.startsWith("d:") ? q.slice(2) : q;
  const res = q
    ? await db.execute(sql`
        SELECT p.user_id, p.discord_id, p.username, p.avatar, p.rank_points,
               COALESCE((SELECT COUNT(*)::int FROM public.card_warriors_inventory i WHERE i.user_id = p.user_id AND i.quantity > 0), 0) AS unique_cards,
               clock_timestamp() AS _fresh
        FROM public.card_warriors_profiles p
        WHERE (
          LOWER(p.username) LIKE ${`%${q}%`}
          OR LOWER(p.user_id) LIKE ${`%${q}%`}
          OR LOWER(COALESCE(p.discord_id, '')) LIKE ${`%${discordNeedle}%`}
        )
        ORDER BY p.rank_points DESC, p.updated_at DESC
        LIMIT 25
      `)
    : await db.execute(sql`
        SELECT p.user_id, p.discord_id, p.username, p.avatar, p.rank_points,
               COALESCE((SELECT COUNT(*)::int FROM public.card_warriors_inventory i WHERE i.user_id = p.user_id AND i.quantity > 0), 0) AS unique_cards,
               clock_timestamp() AS _fresh
        FROM public.card_warriors_profiles p
        ORDER BY p.rank_points DESC, p.updated_at DESC
        LIMIT 25
      `);

  return rowsOf<{
    user_id: string;
    discord_id: string | null;
    username: string;
    avatar: string | null;
    rank_points: number;
    unique_cards: number;
  }>(res)
    .filter((r) => !excludeUserId || r.user_id !== excludeUserId)
    .map((r) => ({
      userId: r.user_id,
      discordId: r.discord_id ?? null,
      username: r.username,
      avatar: r.avatar,
      uniqueCards: num(r.unique_cards, 0),
      rankPoints: num(r.rank_points, 1000),
    }));
}

/** Admin-only player search across all Card Warriors profiles (username, userId, or Discord ID). */
export async function searchAdminPlayers(query: string): Promise<AdminPlayerSummary[]> {
  await ensureCardWarriorsSchema();
  const q = query.trim().toLowerCase();
  const discordNeedle = q.startsWith("d:") ? q.slice(2) : q;
  const res = q
    ? await db.execute(sql`
        SELECT p.user_id, p.discord_id, p.username, p.avatar, p.rank_points,
               p.pvp_wins, p.pvp_losses, p.ki_shards, p.packs_opened,
               COALESCE((SELECT COUNT(*)::int FROM public.card_warriors_inventory i WHERE i.user_id = p.user_id AND i.quantity > 0), 0) AS unique_cards,
               clock_timestamp() AS _fresh
        FROM public.card_warriors_profiles p
        WHERE LOWER(p.username) LIKE ${`%${q}%`}
           OR LOWER(p.user_id) LIKE ${`%${q}%`}
           OR LOWER(COALESCE(p.discord_id, '')) LIKE ${`%${discordNeedle}%`}
        ORDER BY p.updated_at DESC
        LIMIT 30
      `)
    : await db.execute(sql`
        SELECT p.user_id, p.discord_id, p.username, p.avatar, p.rank_points,
               p.pvp_wins, p.pvp_losses, p.ki_shards, p.packs_opened,
               COALESCE((SELECT COUNT(*)::int FROM public.card_warriors_inventory i WHERE i.user_id = p.user_id AND i.quantity > 0), 0) AS unique_cards,
               clock_timestamp() AS _fresh
        FROM public.card_warriors_profiles p
        ORDER BY p.updated_at DESC
        LIMIT 30
      `);

  return rowsOf<{
    user_id: string;
    discord_id: string | null;
    username: string;
    avatar: string | null;
    rank_points: number;
    pvp_wins: number;
    pvp_losses: number;
    ki_shards: number;
    packs_opened: number;
    unique_cards: number;
  }>(res).map((r) => {
    const rankPoints = num(r.rank_points, 1000);
    return {
      userId: r.user_id,
      discordId: r.discord_id,
      username: r.username,
      avatar: r.avatar,
      rankPoints,
      leagueKey: computeLeague(rankPoints),
      pvpWins: num(r.pvp_wins, 0),
      pvpLosses: num(r.pvp_losses, 0),
      kiShards: num(r.ki_shards, 0),
      packsOpened: num(r.packs_opened, 0),
      uniqueCards: num(r.unique_cards, 0),
    };
  });
}

/** Admin-only full player inspection (live Zeni balance + shards + sealed packs + collection). */
export async function getAdminPlayerDetail(userId: string): Promise<AdminPlayerDetail | null> {
  await ensureCardWarriorsSchema();
  await syncCustomCardsIntoCatalog().catch(() => {});
  const cleanId = userId.trim();
  const res = await db.execute(sql`
    SELECT user_id, discord_id, username, avatar, rank_points,
           pvp_wins, pvp_losses, ki_shards, packs_opened
    FROM public.card_warriors_profiles
    WHERE user_id = ${cleanId}
    LIMIT 1
  `);
  const row = rowsOf<{
    user_id: string;
    discord_id: string | null;
    username: string;
    avatar: string | null;
    rank_points: number;
    pvp_wins: number;
    pvp_losses: number;
    ki_shards: number;
    packs_opened: number;
  }>(res)[0];
  if (!row) return null;

  const wallet = await getMemberZeni(row.user_id, row.discord_id);
  const inv = await getMemberInventory(row.user_id);
  const rankPoints = num(row.rank_points, 1000);
  return {
    userId: row.user_id,
    discordId: row.discord_id,
    username: row.username,
    avatar: row.avatar,
    rankPoints,
    leagueKey: computeLeague(rankPoints),
    pvpWins: num(row.pvp_wins, 0),
    pvpLosses: num(row.pvp_losses, 0),
    kiShards: num(row.ki_shards, 0),
    packsOpened: num(row.packs_opened, 0),
    uniqueCards: inv.cards.filter((c) => c.quantity > 0).length,
    zeni: wallet.zeni,
    zeniSource: wallet.source,
    packs: inv.packs,
    cards: inv.cards.filter((c) => c.quantity > 0),
  };
}

/**
 * Admin-only grant/deduct action on any player's Zeni, Ki Shards, sealed boosters, or cards.
 * Caller MUST verify `session.user.roleAdmin === true` beforehand.
 */
export async function applyAdminPlayerMutation(params: {
  adminUserId: string;
  userId: string;
  action: "zeni" | "shards" | "pack" | "card";
  delta: number;
  cardId?: number;
  packId?: string;
}): Promise<{ ok: true; player: AdminPlayerDetail } | { ok: false; error: string }> {
  await ensureCardWarriorsSchema();
  await syncCustomCardsIntoCatalog().catch(() => {});
  const targetId = params.userId.trim();
  const delta = Math.trunc(Number(params.delta));
  if (!targetId) return { ok: false, error: "invalid_user" };
  if (!Number.isFinite(delta) || delta === 0) return { ok: false, error: "invalid_delta" };

  const exists = await getAdminPlayerDetail(targetId);
  if (!exists) return { ok: false, error: "player_not_found" };

  if (params.action === "zeni") {
    const discordId = await resolveDiscordIdForUser(targetId);
    const capped = Math.max(-5_000_000, Math.min(5_000_000, delta));
    if (capped > 0) {
      await creditMemberZeni(targetId, discordId, capped, `admin-grant:${params.adminUserId}`);
    } else {
      const dec = await debitMemberZeni(
        targetId,
        discordId,
        Math.abs(capped),
        `admin-deduct:${params.adminUserId}`,
      );
      if (!dec.ok) {
        return { ok: false, error: "insufficient_zeni" };
      }
    }
  } else if (params.action === "shards") {
    const capped = Math.max(-500_000, Math.min(500_000, delta));
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET ki_shards = GREATEST(0, ki_shards + ${capped}::integer),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${targetId}
    `);
  } else if (params.action === "pack") {
    const pid = String(params.packId ?? "") as PackId;
    if (!PACK_DEFINITIONS.some((p) => p.id === pid) || !getPackDefinition(pid)) {
      return { ok: false, error: "invalid_pack" };
    }
    const capped = Math.max(-100, Math.min(100, delta));
    if (capped > 0) {
      await addPackToInventory(targetId, pid, capped);
    } else {
      await db.execute(sql`
        UPDATE public.card_warriors_packs
        SET quantity = GREATEST(locked_quantity, quantity + ${capped}::integer)
        WHERE user_id = ${targetId} AND pack_id = ${pid}
      `);
    }
  } else if (params.action === "card") {
    const cid = Math.trunc(Number(params.cardId));
    if (!CARD_BY_ID.has(cid)) return { ok: false, error: "invalid_card" };
    const capped = Math.max(-50, Math.min(50, delta));
    if (capped > 0) {
      await addCardToInventory(targetId, cid, capped);
    } else {
      await db.execute(sql`
        UPDATE public.card_warriors_inventory
        SET quantity = GREATEST(locked_quantity, quantity + ${capped}::integer)
        WHERE user_id = ${targetId} AND card_id = ${cid}::integer
      `);
      await db.execute(sql`
        DELETE FROM public.card_warriors_inventory
        WHERE user_id = ${targetId} AND card_id = ${cid}::integer AND quantity <= 0
      `);
    }
  } else {
    return { ok: false, error: "unknown_action" };
  }

  const updated = await getAdminPlayerDetail(targetId);
  return { ok: true, player: updated! };
}
