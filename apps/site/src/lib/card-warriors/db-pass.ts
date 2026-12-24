// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { CARD_BY_ID } from "./catalog";
import { getGameSettings } from "./db-settings";
import { getActiveFlashEvent } from "./game-settings";
import {
  addPackToInventory,
  creditMemberZeni,
  debitMemberZeni,
  ensureCardWarriorsSchema,
  ensureMemberProfile,
  num,
  parseJson,
  rowsOf,
  type CwActor,
} from "./db-core";
import {
  computePassTier,
  currentIsoWeekKey,
  currentMonthKey,
  currentSeasonPassId,
  LEAGUE_CHEST_REWARDS,
  pickWeeklyWorldBoss,
  SEASON_PASS_MAX_TIER,
  SEASON_PASS_PRICE_ZENI,
  SEASON_PASS_TIERS,
  WORLD_BOSS_KILL_REWARD,
  type SeasonPassReward,
} from "./season-pass";
import type { PvpLeagueKey } from "./types";

export interface SeasonPassView {
  seasonId: string;
  priceZeni: number;
  xp: number;
  tier: number;
  maxTier: number;
  premiumUnlocked: boolean;
  giftedByName: string | null;
  claimedFree: number[];
  claimedPremium: number[];
  leagueKey: PvpLeagueKey;
  leagueChestClaimed: boolean;
}

export interface WorldBossView {
  weekKey: string;
  bossName: string;
  bossCardId: number;
  maxHp: number;
  currentHp: number;
  defeated: boolean;
  myDamage: number;
  raidClaimed: boolean;
  topContributors: { userId: string; username: string; damage: number }[];
}

export interface WishlistEntry {
  cardId: number;
  maxPriceZeni: number;
}

async function ensurePassRow(userId: string, seasonId: string) {
  await ensureCardWarriorsSchema();
  await db.execute(sql`
    INSERT INTO public.card_warriors_season_pass (user_id, season_id)
    VALUES (${userId}, ${seasonId})
    ON CONFLICT (user_id, season_id) DO NOTHING
  `);
}

export async function awardSeasonPassXp(userId: string, amount: number): Promise<void> {
  const settings = await getGameSettings().catch(() => null);
  const mult = getActiveFlashEvent(settings)?.passXpMultiplier ?? 1;
  const safe = Math.max(0, Math.min(4000, Math.trunc(Math.round(amount * mult))));
  if (safe <= 0) return;
  const seasonId = currentSeasonPassId();
  await ensurePassRow(userId, seasonId);
  await db.execute(sql`
    UPDATE public.card_warriors_season_pass
    SET xp = LEAST(${SEASON_PASS_MAX_TIER * 200}, xp + ${safe}),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId} AND season_id = ${seasonId}
  `);
}

export async function getMemberSeasonPass(actor: CwActor): Promise<SeasonPassView> {
  const prof = await ensureMemberProfile(actor);
  const seasonId = currentSeasonPassId();
  await ensurePassRow(actor.userId, seasonId);
  const res = await db.execute(sql`
    SELECT xp, premium_unlocked, gifted_by_name, claimed_free, claimed_premium,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_season_pass
    WHERE user_id = ${actor.userId} AND season_id = ${seasonId}
    LIMIT 1
  `);
  const row = rowsOf<{
    xp: number;
    premium_unlocked: boolean;
    gifted_by_name: string | null;
    claimed_free: unknown;
    claimed_premium: unknown;
  }>(res)[0];
  const monthKey = currentMonthKey();
  const leagueRes = await db.execute(sql`
    SELECT 1 AS ok, clock_timestamp() AS _fresh
    FROM public.card_warriors_promo_redemptions
    WHERE code_id = ${`league-chest:${monthKey}`} AND user_id = ${actor.userId}
    LIMIT 1
  `);
  const xp = num(row?.xp, 0);
  return {
    seasonId,
    priceZeni: SEASON_PASS_PRICE_ZENI,
    xp,
    tier: computePassTier(xp),
    maxTier: SEASON_PASS_MAX_TIER,
    premiumUnlocked: Boolean(row?.premium_unlocked),
    giftedByName: row?.gifted_by_name ?? null,
    claimedFree: parseJson<number[]>(row?.claimed_free, []),
    claimedPremium: parseJson<number[]>(row?.claimed_premium, []),
    leagueKey: prof.leagueKey,
    leagueChestClaimed: rowsOf(leagueRes).length > 0,
  };
}

/** Purchases the expensive Season Pass in Zénis for oneself OR gifts it directly to another member. */
export async function purchaseSeasonPass(params: {
  buyer: CwActor;
  recipientUserId?: string;
}): Promise<
  | { ok: true; newBalance: number; recipientName: string; gifted: boolean }
  | { ok: false; error: string }
> {
  await ensureMemberProfile(params.buyer);
  const seasonId = currentSeasonPassId();
  const isGift = Boolean(params.recipientUserId && params.recipientUserId !== params.buyer.userId);
  const targetUserId = isGift ? params.recipientUserId!.trim() : params.buyer.userId;

  let recipientName = params.buyer.username;
  if (isGift) {
    const rRes = await db.execute(sql`
      SELECT user_id, username, clock_timestamp() AS _fresh
      FROM public.card_warriors_profiles
      WHERE user_id = ${targetUserId}
      LIMIT 1
    `);
    const found = rowsOf<{ user_id: string; username: string }>(rRes)[0];
    if (!found) return { ok: false, error: "recipient_not_found" };
    recipientName = found.username;
  }

  await ensurePassRow(targetUserId, seasonId);
  const checkRes = await db.execute(sql`
    SELECT premium_unlocked, clock_timestamp() AS _fresh
    FROM public.card_warriors_season_pass
    WHERE user_id = ${targetUserId} AND season_id = ${seasonId}
    LIMIT 1
  `);
  if (rowsOf<{ premium_unlocked: boolean }>(checkRes)[0]?.premium_unlocked) {
    return { ok: false, error: isGift ? "recipient_already_has_pass" : "already_own_pass" };
  }

  const debit = await debitMemberZeni(
    params.buyer.userId,
    params.buyer.discordId,
    SEASON_PASS_PRICE_ZENI,
    isGift ? `gift-pass:${seasonId}` : `buy-pass:${seasonId}`,
  );
  if (!debit.ok) return { ok: false, error: debit.error ?? "insufficient_zeni" };

  // Atomic claim so simultaneous buys/gifts can never overwrite
  const upd = await db.execute(sql`
    UPDATE public.card_warriors_season_pass
    SET premium_unlocked = TRUE,
        gifted_by_name = ${isGift ? params.buyer.username : null},
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${targetUserId}
      AND season_id = ${seasonId}
      AND premium_unlocked = FALSE
    RETURNING user_id
  `);
  if (rowsOf(upd).length === 0) {
    await creditMemberZeni(
      params.buyer.userId,
      params.buyer.discordId,
      SEASON_PASS_PRICE_ZENI,
      `refund-pass:${seasonId}`,
    );
    return { ok: false, error: "already_own_pass" };
  }

  return { ok: true, newBalance: debit.balance, recipientName, gifted: isGift };
}

export async function claimSeasonPassTier(params: {
  actor: CwActor;
  track: "free" | "premium";
  tier: number;
}): Promise<{ ok: true; reward: SeasonPassReward } | { ok: false; error: string }> {
  const pass = await getMemberSeasonPass(params.actor);
  const tierDef = SEASON_PASS_TIERS.find((x) => x.tier === params.tier);
  if (!tierDef) return { ok: false, error: "invalid_tier" };
  if (pass.tier < params.tier) return { ok: false, error: "tier_locked" };
  if (params.track === "premium" && !pass.premiumUnlocked) {
    return { ok: false, error: "premium_required" };
  }
  const key = `pass:${pass.seasonId}:${params.track}:${params.tier}`;
  const lockRes = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
    VALUES (${key}, ${params.actor.userId}, 1)
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf(lockRes).length === 0) return { ok: false, error: "already_claimed" };

  const reward = params.track === "premium" ? tierDef.premium : tierDef.free;
  if (reward.kind === "zeni") {
    await creditMemberZeni(
      params.actor.userId,
      params.actor.discordId,
      reward.amount,
      `pass-tier-${params.tier}`,
    );
  } else if (reward.kind === "shards") {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET ki_shards = ki_shards + ${reward.amount}, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${params.actor.userId}
    `);
  } else {
    await addPackToInventory(params.actor.userId, reward.packId, reward.qty);
  }
  // Bonus Booster Ticket on milestone tiers (10, 20, 30)
  if (
    (params.track === "premium" &&
      (params.tier === 10 || params.tier === 20 || params.tier === 30)) ||
    (params.track === "free" && params.tier === 30)
  ) {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET booster_tickets = COALESCE(booster_tickets, 0) + 1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${params.actor.userId}
    `);
  }

  if (params.track === "free") {
    const next = [...new Set([...pass.claimedFree, params.tier])];
    await db.execute(sql`
      UPDATE public.card_warriors_season_pass
      SET claimed_free = ${JSON.stringify(next)}::jsonb, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${params.actor.userId} AND season_id = ${pass.seasonId}
    `);
  } else {
    const next = [...new Set([...pass.claimedPremium, params.tier])];
    await db.execute(sql`
      UPDATE public.card_warriors_season_pass
      SET claimed_premium = ${JSON.stringify(next)}::jsonb, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${params.actor.userId} AND season_id = ${pass.seasonId}
    `);
  }
  return { ok: true, reward };
}

export async function claimMonthlyLeagueChest(
  actor: CwActor,
): Promise<
  | { ok: true; leagueKey: PvpLeagueKey; reward: (typeof LEAGUE_CHEST_REWARDS)[PvpLeagueKey] }
  | { ok: false; error: string }
> {
  const prof = await ensureMemberProfile(actor);
  const monthKey = currentMonthKey();
  const key = `league-chest:${monthKey}`;
  const lockRes = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
    VALUES (${key}, ${actor.userId}, 1)
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf(lockRes).length === 0) return { ok: false, error: "already_claimed" };
  const reward = LEAGUE_CHEST_REWARDS[prof.leagueKey];
  await creditMemberZeni(actor.userId, actor.discordId, reward.zeni, `league-chest:${monthKey}`);
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = ki_shards + ${reward.shards}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  await addPackToInventory(actor.userId, reward.packId, reward.packQty);
  return { ok: true, leagueKey: prof.leagueKey, reward };
}

// --- Cooperative Weekly World Boss Raid ---

async function ensureWeeklyBoss(weekKey: string) {
  await ensureCardWarriorsSchema();
  const def = pickWeeklyWorldBoss(weekKey);
  await db.execute(sql`
    INSERT INTO public.card_warriors_world_boss (week_key, boss_name, boss_card_id, max_hp, current_hp)
    VALUES (${weekKey}, ${def.name}, ${def.cardId}, ${def.maxHp}, ${def.maxHp})
    ON CONFLICT (week_key) DO NOTHING
  `);
}

export async function getWorldBossState(userId: string | null): Promise<WorldBossView> {
  const weekKey = currentIsoWeekKey();
  await ensureWeeklyBoss(weekKey);
  const res = await db.execute(sql`
    SELECT week_key, boss_name, boss_card_id, max_hp, current_hp, participants, defeated_at,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_world_boss
    WHERE week_key = ${weekKey}
    LIMIT 1
  `);
  const row = rowsOf<{
    week_key: string;
    boss_name: string;
    boss_card_id: number;
    max_hp: number;
    current_hp: number;
    participants: unknown;
    defeated_at: string | Date | null;
  }>(res)[0]!;
  const participants = parseJson<Record<string, { username: string; damage: number }>>(
    row.participants,
    {},
  );
  const topContributors = Object.entries(participants)
    .map(([uid, info]) => ({ userId: uid, username: info.username, damage: num(info.damage, 0) }))
    .toSorted((a, b) => b.damage - a.damage)
    .slice(0, 10);

  let raidClaimed = false;
  if (userId) {
    const cRes = await db.execute(sql`
      SELECT 1 AS ok, clock_timestamp() AS _fresh
      FROM public.card_warriors_promo_redemptions
      WHERE code_id = ${`raid-chest:${weekKey}`} AND user_id = ${userId}
      LIMIT 1
    `);
    raidClaimed = rowsOf(cRes).length > 0;
  }

  return {
    weekKey,
    bossName: row.boss_name,
    bossCardId: num(row.boss_card_id),
    maxHp: num(row.max_hp, 500_000),
    currentHp: Math.max(0, num(row.current_hp, 0)),
    defeated: Boolean(row.defeated_at) || num(row.current_hp, 0) <= 0,
    myDamage: userId ? num(participants[userId]?.damage, 0) : 0,
    raidClaimed,
    topContributors,
  };
}

export async function dealWorldBossDamage(params: {
  actor: CwActor;
  damage: number;
  dailyStrikeLimit?: boolean;
}): Promise<{ ok: true; dealt: number; boss: WorldBossView } | { ok: false; error: string }> {
  const weekKey = currentIsoWeekKey();
  await ensureWeeklyBoss(weekKey);
  if (params.dailyStrikeLimit) {
    const dayKey = `raid-daily:${new Date().toISOString().slice(0, 10)}`;
    const lock = await db.execute(sql`
      INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
      VALUES (${dayKey}, ${params.actor.userId}, 1)
      ON CONFLICT (code_id, user_id) DO NOTHING
      RETURNING code_id
    `);
    if (rowsOf(lock).length === 0) return { ok: false, error: "daily_strike_used" };
  }
  const safeDmg = Math.max(500, Math.min(35_000, Math.trunc(params.damage)));
  const readRes = await db.execute(sql`
    SELECT current_hp, participants, clock_timestamp() AS _fresh
    FROM public.card_warriors_world_boss
    WHERE week_key = ${weekKey}
    LIMIT 1
  `);
  const row = rowsOf<{ current_hp: number; participants: unknown }>(readRes)[0];
  if (!row || num(row.current_hp, 0) <= 0) {
    return { ok: true, dealt: 0, boss: await getWorldBossState(params.actor.userId) };
  }
  const participants = parseJson<Record<string, { username: string; damage: number }>>(
    row.participants,
    {},
  );
  const prevDmg = num(participants[params.actor.userId]?.damage, 0);
  participants[params.actor.userId] = {
    username: params.actor.username,
    damage: prevDmg + safeDmg,
  };
  const nextHp = Math.max(0, num(row.current_hp, 0) - safeDmg);
  await db.execute(sql`
    UPDATE public.card_warriors_world_boss
    SET current_hp = ${nextHp},
        participants = ${JSON.stringify(participants)}::jsonb,
        defeated_at = CASE WHEN ${nextHp} = 0 AND defeated_at IS NULL THEN CURRENT_TIMESTAMP ELSE defeated_at END,
        updated_at = CURRENT_TIMESTAMP
    WHERE week_key = ${weekKey}
  `);
  return { ok: true, dealt: safeDmg, boss: await getWorldBossState(params.actor.userId) };
}

export async function claimWorldBossChest(
  actor: CwActor,
): Promise<{ ok: true; reward: typeof WORLD_BOSS_KILL_REWARD } | { ok: false; error: string }> {
  const boss = await getWorldBossState(actor.userId);
  if (!boss.defeated) return { ok: false, error: "boss_alive" };
  if (boss.myDamage <= 0) return { ok: false, error: "no_contribution" };
  const key = `raid-chest:${boss.weekKey}`;
  const lock = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
    VALUES (${key}, ${actor.userId}, 1)
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf(lock).length === 0) return { ok: false, error: "already_claimed" };
  await creditMemberZeni(
    actor.userId,
    actor.discordId,
    WORLD_BOSS_KILL_REWARD.zeni,
    `raid-chest:${boss.weekKey}`,
  );
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = ki_shards + ${WORLD_BOSS_KILL_REWARD.shards}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  await addPackToInventory(actor.userId, WORLD_BOSS_KILL_REWARD.packId, 1);
  return { ok: true, reward: WORLD_BOSS_KILL_REWARD };
}

// --- Market Wishlist ---

export async function getMemberWishlist(userId: string): Promise<WishlistEntry[]> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT wishlist_cards, clock_timestamp() AS _fresh
    FROM public.card_warriors_profiles
    WHERE user_id = ${userId}
    LIMIT 1
  `);
  return parseJson<WishlistEntry[]>(
    rowsOf<{ wishlist_cards: unknown }>(res)[0]?.wishlist_cards,
    [],
  );
}

export async function upsertWishlistEntry(
  userId: string,
  cardId: number,
  maxPriceZeni: number,
): Promise<WishlistEntry[]> {
  const cur = await getMemberWishlist(userId);
  const safeId = Math.trunc(cardId);
  if (!CARD_BY_ID.has(safeId)) return cur;
  const safeMax = Math.max(1, Math.min(5_000_000, Math.trunc(maxPriceZeni || 50_000)));
  const filtered = cur.filter((x) => x.cardId !== safeId);
  const next = [{ cardId: safeId, maxPriceZeni: safeMax }, ...filtered].slice(0, 40);
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET wishlist_cards = ${JSON.stringify(next)}::jsonb, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
  `);
  return next;
}

export async function removeWishlistEntry(
  userId: string,
  cardId: number,
): Promise<WishlistEntry[]> {
  const cur = await getMemberWishlist(userId);
  const next = cur.filter((x) => x.cardId !== Math.trunc(cardId));
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET wishlist_cards = ${JSON.stringify(next)}::jsonb, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
  `);
  return next;
}
