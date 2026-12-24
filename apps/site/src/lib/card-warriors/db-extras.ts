// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { CARD_BY_ID, applyCardOverrides, registerCustomCards } from "./catalog";
import {
  buildDailyMissionsState,
  buildTenkaichiBracket,
  currentUtcDateKey,
  getCraftCost,
  getRecycleYield,
  normalizePromoCode,
  TENKAICHI_ENTRY_FEE,
  TENKAICHI_MAX_PLAYERS,
  type PromoCodeSummary,
  type PromoRedeemGrant,
  type StoredDailyState,
} from "./economy-extras";
import {
  addCardToInventory,
  addPackToInventory,
  creditMemberZeni,
  debitMemberZeni,
  ensureCardWarriorsSchema,
  ensureMemberProfile,
  lockUserCards,
  lockUserPacks,
  num,
  parseJson,
  resolveDiscordIdForUser,
  rowsOf,
  transferLockedCards,
  transferLockedPacks,
  unlockUserCards,
  unlockUserPacks,
  type CwActor,
} from "./db-core";
import { getGameSettings } from "./db-settings";
import { getCurrentSeasonInfo, getPackDefinition } from "./packs";
import type {
  AbilityType,
  CardEffect,
  CardIcon,
  CardOverridePatch,
  CardOverrideRecord,
  CardPriceStats,
  CardRarity,
  CardType,
  CustomEffectKind,
  CustomEffectSpec,
  CwCard,
  DailyMissionsState,
  PackId,
  TenkaichiTournamentView,
  TournamentEntrant,
  TournamentMatchSlot,
} from "./types";

// --- Daily Missions (3 rotating daily objectives with Zeni, Ki Shards & Booster rewards) ---

export async function getMemberDailyMissions(userId: string): Promise<DailyMissionsState> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT daily_missions, clock_timestamp() AS _fresh FROM public.card_warriors_profiles WHERE user_id = ${userId} LIMIT 1
  `);
  const row = rowsOf<{ daily_missions: unknown }>(res)[0];
  const stored = parseJson<StoredDailyState>(row?.daily_missions, {});
  return buildDailyMissionsState(stored);
}

export async function incrementDailyMissionProgress(
  userId: string,
  metric: "battles_won" | "packs_opened" | "cards_recycled",
  delta = 1,
): Promise<void> {
  if (delta <= 0) return;
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT daily_missions, clock_timestamp() AS _fresh FROM public.card_warriors_profiles WHERE user_id = ${userId} LIMIT 1
  `);
  const row = rowsOf<{ daily_missions: unknown }>(res)[0];
  const today = currentUtcDateKey();
  const prev = parseJson<StoredDailyState>(row?.daily_missions, {});
  const sameDay = prev.dateKey === today;
  const nextProgress = sameDay ? { ...prev.progress } : {};
  nextProgress[metric] = (nextProgress[metric] ?? 0) + delta;
  const nextStored: StoredDailyState = {
    dateKey: today,
    streak: prev.streak ?? 0,
    progress: nextProgress,
    claimedIds: sameDay ? (prev.claimedIds ?? []) : [],
  };
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET daily_missions = ${JSON.stringify(nextStored)}::jsonb, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
  `);
}

export async function claimDailyMissionReward(
  actor: CwActor,
  missionId: string,
): Promise<
  | {
      ok: true;
      zeniReward: number;
      shardsReward: number;
      packReward: PackId | null;
      missions: DailyMissionsState;
    }
  | { ok: false; error: string }
> {
  await ensureMemberProfile(actor);
  const res = await db.execute(sql`
    SELECT daily_missions, clock_timestamp() AS _fresh FROM public.card_warriors_profiles WHERE user_id = ${actor.userId} LIMIT 1
  `);
  const row = rowsOf<{ daily_missions: unknown }>(res)[0];
  const stored = parseJson<StoredDailyState>(row?.daily_missions, {});
  const current = buildDailyMissionsState(stored);
  const target = current.missions.find((m) => m.id === missionId);
  if (!target) return { ok: false, error: "mission_not_found" };
  if (target.claimed) return { ok: false, error: "already_claimed" };
  if (target.progress < target.target) return { ok: false, error: "mission_incomplete" };

  const today = current.dateKey;
  const sameDay = stored.dateKey === today;

  // Atomic one-time claim lock inside Postgres (prevents double-click / concurrent race exploits
  // across Worker isolates without needing a multi-statement transaction over Hyperdrive).
  const claimKey = `daily:${today}:${missionId}`;
  const lockRes = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
    VALUES (${claimKey}, ${actor.userId}, 1)
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf(lockRes).length === 0) {
    return { ok: false, error: "already_claimed" };
  }

  const claimedIds = [...new Set([...(sameDay ? (stored.claimedIds ?? []) : []), missionId])];
  const allClaimedNow = current.missions.every((m) => claimedIds.includes(m.id));
  const nextStreak = allClaimedNow ? (stored.streak ?? 0) + 1 : (stored.streak ?? 0);

  const nextStored: StoredDailyState = {
    dateKey: today,
    streak: nextStreak,
    progress: sameDay ? (stored.progress ?? {}) : {},
    claimedIds,
  };

  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET daily_missions = ${JSON.stringify(nextStored)}::jsonb,
        ki_shards = ki_shards + ${target.rewardShards},
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);

  if (target.rewardZeni > 0) {
    await creditMemberZeni(actor.userId, actor.discordId, target.rewardZeni, `daily:${missionId}`);
  }
  if (target.rewardPackId) {
    await addPackToInventory(actor.userId, target.rewardPackId, 1);
  }

  return {
    ok: true,
    zeniReward: target.rewardZeni,
    shardsReward: target.rewardShards,
    packReward: target.rewardPackId,
    missions: buildDailyMissionsState(nextStored),
  };
}

// --- Capsule Corp Forge (Demanding Ki-Shard Recycling & Crafting Economy) ---

export async function recycleCardCopies(params: {
  actor: CwActor;
  cardId: number;
  quantity: number;
}): Promise<
  | { ok: true; shardsEarned: number; totalShards: number; cardsRecycled: number }
  | { ok: false; error: string }
> {
  await ensureMemberProfile(params.actor);
  const card = CARD_BY_ID.get(params.cardId);
  if (!card) return { ok: false, error: "invalid_card" };
  const qty = Math.max(1, Math.min(50, Math.trunc(params.quantity)));

  const dec = await db.execute(sql`
    UPDATE public.card_warriors_inventory
    SET quantity = quantity - ${qty}
    WHERE user_id = ${params.actor.userId}
      AND card_id = ${card.id}
      AND (quantity - locked_quantity) >= ${qty}
    RETURNING quantity
  `);
  if (rowsOf(dec).length === 0) {
    return { ok: false, error: "insufficient_copies" };
  }

  const shardsEarned = getRecycleYield(card.rarity) * qty;
  const upd = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = ki_shards + ${shardsEarned}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${params.actor.userId}
    RETURNING ki_shards
  `);
  const totalShards = num(rowsOf<{ ki_shards: number }>(upd)[0]?.ki_shards, shardsEarned);
  await incrementDailyMissionProgress(params.actor.userId, "cards_recycled", qty);
  return { ok: true, shardsEarned, totalShards, cardsRecycled: qty };
}

/** Recycles all unlocked surplus copies strictly above 3 copies per card. */
export async function recycleAllSurplusCopies(
  actor: CwActor,
): Promise<
  | { ok: true; shardsEarned: number; totalShards: number; cardsRecycled: number }
  | { ok: false; error: string }
> {
  await ensureMemberProfile(actor);
  const res = await db.execute(sql`
    SELECT card_id, quantity, locked_quantity
    FROM public.card_warriors_inventory
    WHERE user_id = ${actor.userId} AND (quantity - locked_quantity) > 3
  `);
  const rows = rowsOf<{ card_id: number; quantity: number; locked_quantity: number }>(res);
  if (rows.length === 0) return { ok: false, error: "no_surplus_cards" };

  let totalEarned = 0;
  let totalCount = 0;
  for (const r of rows) {
    const cid = num(r.card_id);
    const card = CARD_BY_ID.get(cid);
    if (!card) continue;
    const avail = num(r.quantity) - num(r.locked_quantity);
    const surplus = avail - 3;
    if (surplus <= 0) continue;
    const dec = await db.execute(sql`
      UPDATE public.card_warriors_inventory
      SET quantity = quantity - ${surplus}
      WHERE user_id = ${actor.userId}
        AND card_id = ${cid}
        AND (quantity - locked_quantity) >= ${surplus}
      RETURNING quantity
    `);
    if (rowsOf(dec).length > 0) {
      totalEarned += getRecycleYield(card.rarity) * surplus;
      totalCount += surplus;
    }
  }

  if (totalCount === 0) return { ok: false, error: "no_surplus_cards" };

  const upd = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = ki_shards + ${totalEarned}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
    RETURNING ki_shards
  `);
  const totalShards = num(rowsOf<{ ki_shards: number }>(upd)[0]?.ki_shards, totalEarned);
  await incrementDailyMissionProgress(actor.userId, "cards_recycled", totalCount);
  return { ok: true, shardsEarned: totalEarned, totalShards, cardsRecycled: totalCount };
}

export async function craftCardWithShards(
  actor: CwActor,
  cardId: number,
): Promise<{ ok: true; shardsSpent: number; totalShards: number } | { ok: false; error: string }> {
  await ensureMemberProfile(actor);
  const card = CARD_BY_ID.get(cardId);
  if (!card || card.type === "Support") return { ok: false, error: "invalid_card" };
  const cost = getCraftCost(card.rarity);

  const dec = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = ki_shards - ${cost}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId} AND ki_shards >= ${cost}
    RETURNING ki_shards
  `);
  const row = rowsOf<{ ki_shards: number }>(dec)[0];
  if (!row) return { ok: false, error: "insufficient_shards" };

  await addCardToInventory(actor.userId, card.id, 1);
  return { ok: true, shardsSpent: cost, totalShards: num(row.ki_shards, 0) };
}

/**
 * Capsule Corp Fusion Contract: sacrifices 5 unlocked surplus copies (above 0) of rarity `fromRarity`
 * (1..3) and awards 1 random official card of rarity `fromRarity + 1` (2..4).
 */
export async function fuseCardsForHigherRarity(
  actor: CwActor,
  fromRarity: number,
): Promise<{ ok: true; cardId: number; consumed: number } | { ok: false; error: string }> {
  if (fromRarity !== 1 && fromRarity !== 2 && fromRarity !== 3) {
    return { ok: false, error: "invalid_rarity" };
  }
  await ensureMemberProfile(actor);
  const invRes = await db.execute(sql`
    SELECT card_id, quantity, locked_quantity, clock_timestamp() AS _fresh
    FROM public.card_warriors_inventory
    WHERE user_id = ${actor.userId} AND quantity > locked_quantity
  `);
  const candidates = rowsOf<{ card_id: number; quantity: number; locked_quantity: number }>(invRes)
    .map((r) => {
      const c = CARD_BY_ID.get(num(r.card_id, 0));
      const avail = Math.max(0, num(r.quantity, 0) - num(r.locked_quantity, 0));
      const spare = Math.max(0, avail - 3);
      return c && c.rarity === fromRarity && !c.isExclusive && spare > 0
        ? { cardId: c.id, spare }
        : null;
    })
    .filter((x): x is { cardId: number; spare: number } => Boolean(x));

  const totalSpare = candidates.reduce((s, x) => s + x.spare, 0);
  if (totalSpare < 5) return { ok: false, error: "insufficient_surplus_for_fusion" };

  let remaining = 5;
  for (const item of candidates) {
    if (remaining <= 0) break;
    const take = Math.min(item.spare, remaining);
    const upd = await db.execute(sql`
      UPDATE public.card_warriors_inventory
      SET quantity = quantity - ${take}
      WHERE user_id = ${actor.userId} AND card_id = ${item.cardId}
        AND (quantity - locked_quantity) >= ${take}
      RETURNING card_id
    `);
    if (rowsOf<{ card_id: number }>(upd).length > 0) remaining -= take;
  }
  if (remaining > 0) return { ok: false, error: "fusion_race_retry" };

  const targetRarity = (fromRarity + 1) as 2 | 3 | 4;
  const pool = [...CARD_BY_ID.values()].filter(
    (c) => c.rarity === targetRarity && !c.isCustom && !c.isExclusive && c.type !== "Support",
  );
  if (pool.length === 0) return { ok: false, error: "no_target_cards" };
  const rng = new Uint32Array(1);
  crypto.getRandomValues(rng);
  const reward = pool[(rng[0] ?? 0) % pool.length]!;
  await addCardToInventory(actor.userId, reward.id, 1);
  return { ok: true, cardId: reward.id, consumed: 5 };
}

// --- 24h Limited Auctions & Per-Card Sale Price History ---

export async function createAuctionListing(params: {
  actor: CwActor;
  itemKind: "card" | "pack";
  cardId?: number;
  packId?: PackId;
  quantity: number;
  startPriceZeni: number;
  durationHours?: number;
}): Promise<{ ok: true; listingId: string } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const qty = Math.max(1, Math.min(5, Math.trunc(params.quantity || 1)));
  const startPrice = Math.max(500, Math.min(500_000, Math.trunc(params.startPriceZeni || 5000)));
  const hours = Math.max(1, Math.min(48, Math.trunc(params.durationHours || 24)));
  const endsAt = new Date(Date.now() + hours * 3_600_000).toISOString();

  if (params.itemKind === "card") {
    const cid = Math.trunc(Number(params.cardId));
    if (!CARD_BY_ID.has(cid)) return { ok: false, error: "invalid_card" };
    const locked = await lockUserCards(params.actor.userId, cid, qty);
    if (!locked) return { ok: false, error: "insufficient_cards" };
    const id = crypto.randomUUID();
    await db.execute(sql`
      INSERT INTO public.card_warriors_market (
        id, seller_id, seller_name, seller_avatar, item_kind, card_id, pack_id,
        quantity, price_zeni, listing_type, auction_ends_at, highest_bid_zeni, status
      )
      VALUES (
        ${id}, ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
        'card', ${cid}, NULL, ${qty}, ${startPrice}, 'auction', ${endsAt}::timestamp, 0, 'active'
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
      id, seller_id, seller_name, seller_avatar, item_kind, card_id, pack_id,
      quantity, price_zeni, listing_type, auction_ends_at, highest_bid_zeni, status
    )
    VALUES (
      ${id}, ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
      'pack', NULL, ${pid}, ${qty}, ${startPrice}, 'auction', ${endsAt}::timestamp, 0, 'active'
    )
  `);
  return { ok: true, listingId: id };
}

export async function placeAuctionBid(params: {
  actor: CwActor;
  listingId: string;
  bidZeni: number;
}): Promise<{ ok: true; highestBid: number; newBalance: number } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const res = await db.execute(sql`
    SELECT id, seller_id, price_zeni, listing_type, auction_ends_at,
           highest_bid_zeni, highest_bidder_id, status
    FROM public.card_warriors_market
    WHERE id = ${params.listingId}
    LIMIT 1
  `);
  const row = rowsOf<{
    id: string;
    seller_id: string;
    price_zeni: number;
    listing_type: string;
    auction_ends_at: string | Date | null;
    highest_bid_zeni: number;
    highest_bidder_id: string | null;
    status: string;
  }>(res)[0];

  if (!row || row.status !== "active" || row.listing_type !== "auction") {
    return { ok: false, error: "auction_unavailable" };
  }
  if (row.seller_id === params.actor.userId) {
    return { ok: false, error: "cannot_bid_own_auction" };
  }
  if (row.auction_ends_at && new Date(row.auction_ends_at).getTime() <= Date.now()) {
    return { ok: false, error: "auction_ended" };
  }

  const currentHigh = num(row.highest_bid_zeni, 0);
  const minBid =
    currentHigh > 0
      ? Math.max(currentHigh + 500, Math.ceil((currentHigh * 1.1) / 100) * 100)
      : num(row.price_zeni, 500);
  const bid = Math.trunc(params.bidZeni);
  if (bid < minBid) {
    return { ok: false, error: "bid_too_low" };
  }

  const debit = await debitMemberZeni(
    params.actor.userId,
    params.actor.discordId,
    bid,
    `auction-bid:${row.id}`,
  );
  if (!debit.ok) return { ok: false, error: debit.error ?? "insufficient_zeni" };

  const upd = await db.execute(sql`
    UPDATE public.card_warriors_market
    SET highest_bid_zeni = ${bid},
        highest_bidder_id = ${params.actor.userId},
        highest_bidder_name = ${params.actor.username},
        bid_count = bid_count + 1
    WHERE id = ${row.id}
      AND status = 'active'
      AND highest_bid_zeni = ${currentHigh}
    RETURNING id
  `);
  if (rowsOf(upd).length === 0) {
    await creditMemberZeni(
      params.actor.userId,
      params.actor.discordId,
      bid,
      `auction-bid-revert:${row.id}`,
    );
    return { ok: false, error: "outbid_conflict" };
  }

  // Refund previous highest bidder automatically
  if (row.highest_bidder_id && currentHigh > 0) {
    const prevDiscord = await resolveDiscordIdForUser(row.highest_bidder_id);
    await creditMemberZeni(
      row.highest_bidder_id,
      prevDiscord,
      currentHigh,
      `auction-outbid-refund:${row.id}`,
    );
  }

  return { ok: true, highestBid: bid, newBalance: debit.balance };
}

/** Settles any expired auctions automatically (called lazily on market list / settle). */
export async function settleExpiredAuctions(): Promise<number> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT id, seller_id, item_kind, card_id, pack_id, quantity,
           highest_bid_zeni, highest_bidder_id
    FROM public.card_warriors_market
    WHERE status = 'active'
      AND listing_type = 'auction'
      AND auction_ends_at IS NOT NULL
      AND auction_ends_at <= CURRENT_TIMESTAMP
    LIMIT 20
  `);
  const rows = rowsOf<{
    id: string;
    seller_id: string;
    item_kind: "card" | "pack";
    card_id: number | null;
    pack_id: PackId | null;
    quantity: number;
    highest_bid_zeni: number;
    highest_bidder_id: string | null;
  }>(res);

  let settled = 0;
  for (const row of rows) {
    const hasWinner = Boolean(row.highest_bidder_id && num(row.highest_bid_zeni, 0) > 0);
    const nextStatus = hasWinner ? "sold" : "cancelled";
    const claim = await db.execute(sql`
      UPDATE public.card_warriors_market
      SET status = ${nextStatus},
          buyer_id = ${hasWinner ? row.highest_bidder_id : null},
          price_zeni = CASE WHEN ${hasWinner} THEN ${num(row.highest_bid_zeni)} ELSE price_zeni END,
          sold_at = CASE WHEN ${hasWinner} THEN CURRENT_TIMESTAMP ELSE NULL END
      WHERE id = ${row.id} AND status = 'active'
      RETURNING id
    `);
    if (rowsOf(claim).length === 0) continue;
    settled++;

    if (hasWinner && row.highest_bidder_id) {
      if (row.item_kind === "card" && row.card_id !== null) {
        await transferLockedCards(
          row.seller_id,
          row.highest_bidder_id,
          num(row.card_id),
          num(row.quantity),
        );
      } else if (row.item_kind === "pack" && row.pack_id) {
        await transferLockedPacks(
          row.seller_id,
          row.highest_bidder_id,
          row.pack_id,
          num(row.quantity),
        );
      }
      const sellerDiscord = await resolveDiscordIdForUser(row.seller_id);
      await creditMemberZeni(
        row.seller_id,
        sellerDiscord,
        num(row.highest_bid_zeni),
        `auction-win:${row.id}`,
      );
    } else {
      if (row.item_kind === "card" && row.card_id !== null) {
        await unlockUserCards(row.seller_id, num(row.card_id), num(row.quantity));
      } else if (row.item_kind === "pack" && row.pack_id) {
        await unlockUserPacks(row.seller_id, row.pack_id, num(row.quantity));
      }
    }
  }
  return settled;
}

export async function getCardPriceHistory(cardId: number): Promise<CardPriceStats> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT price_zeni, quantity
    FROM public.card_warriors_market
    WHERE item_kind = 'card' AND card_id = ${cardId} AND status = 'sold'
    ORDER BY sold_at DESC NULLS LAST, created_at DESC
    LIMIT 12
  `);
  const prices = rowsOf<{ price_zeni: number; quantity: number }>(res).map((r) =>
    Math.round(num(r.price_zeni, 0) / Math.max(1, num(r.quantity, 1))),
  );
  if (prices.length === 0) {
    return {
      cardId,
      avgPrice: 0,
      minPrice: 0,
      maxPrice: 0,
      lastPrice: 0,
      salesCount: 0,
      recentPrices: [],
    };
  }
  const sum = prices.reduce((a, b) => a + b, 0);
  return {
    cardId,
    avgPrice: Math.round(sum / prices.length),
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    lastPrice: prices[0]!,
    salesCount: prices.length,
    recentPrices: prices.toReversed(),
  };
}

// --- Weekly Tenkaichi Tournament (8-Player Bracket & Shared Zeni Prize Pool) ---

export async function getCurrentTenkaichiTournament(): Promise<TenkaichiTournamentView> {
  await ensureCardWarriorsSchema();
  const season = getCurrentSeasonInfo();
  const id = `tenkaichi-s${season.seasonNumber}`;
  const res = await db.execute(sql`
    SELECT * FROM public.card_warriors_tournaments WHERE id = ${id} LIMIT 1
  `);
  let row = rowsOf<{
    id: string;
    week_number: number;
    status: "open" | "running" | "finished";
    entry_fee_zeni: number;
    prize_pool_zeni: number;
    entrants: unknown;
    bracket: unknown;
    champion_id: string | null;
    champion_name: string | null;
    starts_at: string | Date;
  }>(res)[0];

  if (!row) {
    await db.execute(sql`
      INSERT INTO public.card_warriors_tournaments (
        id, week_number, status, entry_fee_zeni, prize_pool_zeni, entrants, bracket, starts_at
      )
      VALUES (
        ${id}, ${season.seasonNumber}, 'open', ${TENKAICHI_ENTRY_FEE}, 30000,
        '[]'::jsonb, '[]'::jsonb, ${season.startsAt}::timestamp
      )
      ON CONFLICT (id) DO NOTHING
    `);
    const fresh = await db.execute(sql`
      SELECT * FROM public.card_warriors_tournaments WHERE id = ${id} LIMIT 1
    `);
    row = rowsOf<typeof row>(fresh)[0]!;
  }

  const entrants = parseJson<TournamentEntrant[]>(row.entrants, []);
  const savedBracket = parseJson<TournamentMatchSlot[]>(row.bracket, []);
  const bracket = buildTenkaichiBracket(entrants, savedBracket);

  return {
    id: row.id,
    weekNumber: num(row.week_number, season.seasonNumber),
    status: row.status,
    entryFeeZeni: num(row.entry_fee_zeni, TENKAICHI_ENTRY_FEE),
    prizePoolZeni: num(row.prize_pool_zeni, 30000),
    maxPlayers: TENKAICHI_MAX_PLAYERS,
    entrants,
    bracket,
    championId: row.champion_id,
    championName: row.champion_name,
    startsAt: new Date(row.starts_at).toISOString(),
  };
}

export async function joinTenkaichiTournament(
  actor: CwActor,
): Promise<{ ok: true; tournament: TenkaichiTournamentView } | { ok: false; error: string }> {
  const prof = await ensureMemberProfile(actor);
  const current = await getCurrentTenkaichiTournament();
  if (current.status !== "open") return { ok: false, error: "tournament_not_open" };
  if (current.entrants.some((e) => e.userId === actor.userId)) {
    return { ok: false, error: "already_registered" };
  }
  if (current.entrants.length >= current.maxPlayers) {
    return { ok: false, error: "tournament_full" };
  }

  const debit = await debitMemberZeni(
    actor.userId,
    actor.discordId,
    current.entryFeeZeni,
    `tenkaichi-join:${current.id}`,
  );
  if (!debit.ok) return { ok: false, error: debit.error ?? "insufficient_zeni" };

  const nextEntrants: TournamentEntrant[] = [
    ...current.entrants,
    {
      userId: actor.userId,
      username: actor.username,
      avatar: actor.avatar,
      rankPoints: prof.rankPoints,
      seed: current.entrants.length + 1,
    },
  ];
  const nextPrize = current.prizePoolZeni + current.entryFeeZeni;
  const nextStatus = nextEntrants.length >= current.maxPlayers ? "running" : "open";
  const nextBracket = buildTenkaichiBracket(nextEntrants, current.bracket);

  await db.execute(sql`
    UPDATE public.card_warriors_tournaments
    SET entrants = ${JSON.stringify(nextEntrants)}::jsonb,
        bracket = ${JSON.stringify(nextBracket)}::jsonb,
        prize_pool_zeni = ${nextPrize},
        status = ${nextStatus},
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${current.id}
  `);

  return { ok: true, tournament: await getCurrentTenkaichiTournament() };
}

// --- Custom Exclusive Cards Studio (Admin CRUD + Runtime Overlay + Bulletproof Art) ---

interface CustomCardRow {
  id: number;
  set_code: string;
  name: string;
  sub_name: string;
  groups: unknown;
  rarity: number;
  cost: number;
  card_type: string;
  icon: string;
  attack: number | null;
  hp: number | null;
  abilities: unknown;
  effects: unknown;
  image_url: string | null;
  image_data: string | null;
  is_exclusive: boolean;
  description_note: string;
  created_by: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

const VALID_ABILITIES: ReadonlySet<AbilityType> = new Set([
  "Guard",
  "Swift",
  "Piercing Strike",
  "Natural Recovery",
  "Negate Damage",
  "Rush",
  "Overpower",
  "Surge",
]);

const VALID_ICONS: ReadonlySet<CardIcon> = new Set(["Blue", "Purple", "Green", "Yellow", ""]);
const VALID_TYPES: ReadonlySet<CardType> = new Set(["Character", "Event", "Special"]);
const DATA_IMAGE_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

const VALID_EFFECT_KINDS: ReadonlySet<CustomEffectKind> = new Set([
  "draw",
  "damage_unit",
  "damage_all_enemies",
  "damage_leader",
  "destroy_unit",
  "destroy_all_enemies",
  "bounce_unit",
  "freeze_unit",
  "heal_leader",
  "heal_allies",
  "buff_self",
  "buff_ally",
  "buff_all_allies",
  "debuff_enemy",
  "debuff_all_enemies",
  "gain_energy",
  "increase_max_energy",
  "bank_energy",
  "unlock_bank",
  "grant_shield",
  "grant_guard",
  "grant_swift",
  "discard_enemy",
  "recover_graveyard",
  "summon_sp",
  "custom_text",
]);

function sanitizeEffectSpec(raw: unknown): CustomEffectSpec | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const kind = typeof obj.kind === "string" ? (obj.kind as CustomEffectKind) : null;
  if (!kind || !VALID_EFFECT_KINDS.has(kind)) return undefined;
  const amount =
    typeof obj.amount === "number" && Number.isFinite(obj.amount)
      ? Math.max(0, Math.min(99_999, Math.trunc(obj.amount)))
      : undefined;
  const hpAmount =
    typeof obj.hpAmount === "number" && Number.isFinite(obj.hpAmount)
      ? Math.max(0, Math.min(99_999, Math.trunc(obj.hpAmount)))
      : undefined;
  return { kind, amount, hpAmount };
}

function mapCustomCardRow(r: CustomCardRow): CwCard {
  const rarityNum = Math.max(1, Math.min(5, Math.trunc(num(r.rarity, 4)))) as CardRarity;
  const rawType = VALID_TYPES.has(r.card_type as CardType)
    ? (r.card_type as CardType)
    : "Character";
  const rawIcon = VALID_ICONS.has(r.icon as CardIcon) ? (r.icon as CardIcon) : "";
  const abilities = parseJson<unknown[]>(r.abilities, [])
    .map(String)
    .filter((a): a is AbilityType => VALID_ABILITIES.has(a as AbilityType));
  const rawEffects = parseJson<unknown[]>(r.effects, []);
  const effects: CardEffect[] = rawEffects
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object"))
    .map((e) => {
      const spec = sanitizeEffectSpec(e.spec);
      return {
        types: Array.isArray(e.types) ? e.types.map(String) : ["custom"],
        trigger: typeof e.trigger === "string" ? e.trigger.trim().slice(0, 80) : "",
        requirements: typeof e.requirements === "string" ? e.requirements.trim().slice(0, 120) : "",
        description: typeof e.description === "string" ? e.description.trim().slice(0, 420) : "",
        ...(spec ? { spec } : {}),
      };
    })
    .filter((e) => e.description.length > 0 || Boolean(e.spec && e.spec.kind !== "custom_text"));
  const groups = parseJson<unknown[]>(r.groups, [])
    .map((g) => String(g).trim())
    .filter(Boolean)
    .slice(0, 8);
  const updatedMs = r.updated_at ? new Date(r.updated_at).getTime() : Date.now();
  const hasStoredArt = Boolean(r.image_data && DATA_IMAGE_RE.test(r.image_data));
  const resolvedImageUrl = hasStoredArt
    ? `/api/card-warriors/custom-art/${r.id}?v=${updatedMs}`
    : r.image_url?.trim() || null;

  return {
    id: Math.trunc(num(r.id, 90001)),
    set: (r.set_code || "EX").trim().slice(0, 8),
    name: (r.name || "Carte Exclusive").trim().slice(0, 80),
    subName: (r.sub_name || "").trim().slice(0, 80),
    groups,
    rarity: rarityNum,
    cost: Math.max(0, Math.min(15, Math.trunc(num(r.cost, 5)))),
    type: rawType,
    icon: rawIcon,
    attack:
      rawType === "Event" ? null : Math.max(0, Math.min(99_999, Math.trunc(num(r.attack, 5000)))),
    hp: rawType === "Event" ? null : Math.max(0, Math.min(99_999, Math.trunc(num(r.hp, 5000)))),
    abilities,
    effects,
    imageUrl: resolvedImageUrl,
    isCustom: true,
    isExclusive: Boolean(r.is_exclusive),
    customNote: (r.description_note || "").trim().slice(0, 420),
  };
}

export async function listCustomCards(): Promise<CwCard[]> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT id, set_code, name, sub_name, groups, rarity, cost, card_type, icon,
           attack, hp, abilities, effects, image_url,
           CASE WHEN image_data IS NOT NULL AND length(image_data) > 0 THEN 'data:image/png;base64,AA' ELSE NULL END AS image_data,
           is_exclusive, description_note, created_by, created_at, updated_at
    FROM public.card_warriors_custom_cards
    ORDER BY id DESC
    LIMIT 300
  `);
  return rowsOf<CustomCardRow>(res).map(mapCustomCardRow);
}

/**
 * Loads all admin-created custom cards from DB and synchronizes them into `CARD_BY_ID`.
 * Also applies the official-card overrides and the admin game settings so every server code path
 * (PvP engine, boosters, forge, state API) sees the exact same rules.
 */
export async function syncCustomCardsIntoCatalog(): Promise<CwCard[]> {
  const cards = await listCustomCards();
  registerCustomCards(cards);
  try {
    applyCardOverrides(await listCardOverrides());
  } catch {
    // overrides table unavailable: official cards stay pristine
  }
  await getGameSettings().catch(() => undefined);
  return cards;
}

export async function getCustomCardImageBinary(
  cardId: number,
): Promise<{ mime: string; bytes: Uint8Array } | { redirectUrl: string } | null> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT image_data, image_url
    FROM public.card_warriors_custom_cards
    WHERE id = ${cardId}
    LIMIT 1
  `);
  const row = rowsOf<{ image_data: string | null; image_url: string | null }>(res)[0];
  if (!row) return null;
  if (row.image_data) {
    const m = DATA_IMAGE_RE.exec(row.image_data);
    if (m) {
      const mime = m[1]!;
      const bin = Buffer.from(m[2]!, "base64");
      return { mime, bytes: new Uint8Array(bin) };
    }
  }
  if (row.image_url && /^https?:\/\//i.test(row.image_url.trim())) {
    return { redirectUrl: row.image_url.trim() };
  }
  return null;
}

export interface CustomCardInput {
  name: string;
  subName?: string;
  set?: string;
  groups?: string[];
  rarity?: number;
  cost?: number;
  type?: string;
  icon?: string;
  attack?: number | null;
  hp?: number | null;
  abilities?: string[];
  effects?: {
    types?: string[];
    trigger?: string;
    requirements?: string;
    description?: string;
    spec?: CustomEffectSpec;
  }[];
  imageUrl?: string | null;
  imageData?: string | null;
  clearImage?: boolean;
  isExclusive?: boolean;
  customNote?: string;
  createdBy?: string | null;
}

function sanitizeEffectTypes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return ["custom"];
  const cleaned = raw
    .map((x) => String(x).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 8);
  return cleaned.length > 0 ? cleaned : ["custom"];
}

function sanitizeCustomCardPayload(input: CustomCardInput) {
  const name = (input.name ?? "").trim().slice(0, 80);
  const subName = (input.subName ?? "").trim().slice(0, 80);
  const setCode = (input.set ?? "EX").trim().toUpperCase().slice(0, 8) || "EX";
  const rarity = Math.max(1, Math.min(5, Math.trunc(Number(input.rarity) || 4)));
  const cost = Math.max(0, Math.min(15, Math.trunc(Number(input.cost) || 0)));
  const cardType: CardType = VALID_TYPES.has(input.type as CardType)
    ? (input.type as CardType)
    : "Character";
  const icon: CardIcon = VALID_ICONS.has(input.icon as CardIcon) ? (input.icon as CardIcon) : "";
  const attack =
    cardType === "Event"
      ? null
      : Math.max(0, Math.min(99_999, Math.trunc(Number(input.attack) || 0)));
  const hp =
    cardType === "Event" ? null : Math.max(0, Math.min(99_999, Math.trunc(Number(input.hp) || 0)));
  const abilities = Array.isArray(input.abilities)
    ? [...new Set(input.abilities.map(String))].filter((a): a is AbilityType =>
        VALID_ABILITIES.has(a as AbilityType),
      )
    : [];
  const groups = Array.isArray(input.groups)
    ? input.groups
        .map((g) => String(g).trim().slice(0, 36))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const effects: CardEffect[] = Array.isArray(input.effects)
    ? input.effects
        .map((e) => {
          const spec = sanitizeEffectSpec(e?.spec);
          return {
            types: spec ? [spec.kind] : sanitizeEffectTypes(e?.types),
            trigger: (e?.trigger ?? "").trim().slice(0, 80),
            requirements: (e?.requirements ?? "").trim().slice(0, 120),
            description: (e?.description ?? "").trim().slice(0, 420),
            ...(spec ? { spec } : {}),
          };
        })
        .filter((e) => e.description.length > 0 || Boolean(e.spec && e.spec.kind !== "custom_text"))
        .slice(0, 6)
    : [];
  const rawData = typeof input.imageData === "string" ? input.imageData.trim() : null;
  const imageData =
    rawData && DATA_IMAGE_RE.test(rawData) && rawData.length <= 2_400_000 ? rawData : null;
  const rawUrl = typeof input.imageUrl === "string" ? input.imageUrl.trim().slice(0, 500) : null;
  const imageUrl =
    rawUrl && (/^https?:\/\//i.test(rawUrl) || rawUrl.startsWith("/")) ? rawUrl : null;
  const isExclusive = input.isExclusive !== false;
  const descriptionNote = (input.customNote ?? "").trim().slice(0, 420);

  return {
    name,
    subName,
    setCode,
    rarity,
    cost,
    cardType,
    icon,
    attack,
    hp,
    abilities,
    groups,
    effects,
    imageData,
    imageUrl,
    isExclusive,
    descriptionNote,
  };
}

export async function createCustomCardAdmin(
  input: CustomCardInput,
): Promise<{ ok: true; card: CwCard } | { ok: false; error: string }> {
  await ensureCardWarriorsSchema();
  const s = sanitizeCustomCardPayload(input);
  if (s.name.length < 2) return { ok: false, error: "invalid_name" };

  const maxRes = await db.execute(sql`
    SELECT COALESCE(MAX(id), 90000) AS max_id FROM public.card_warriors_custom_cards
  `);
  const nextId = Math.max(90001, num(rowsOf<{ max_id: number }>(maxRes)[0]?.max_id, 90000) + 1);

  await db.execute(sql`
    INSERT INTO public.card_warriors_custom_cards
      (id, set_code, name, sub_name, groups, rarity, cost, card_type, icon,
       attack, hp, abilities, effects, image_url, image_data, is_exclusive, description_note, created_by)
    VALUES (
      ${nextId}, ${s.setCode}, ${s.name}, ${s.subName}, ${JSON.stringify(s.groups)}::jsonb,
      ${s.rarity}, ${s.cost}, ${s.cardType}, ${s.icon},
      ${s.attack}, ${s.hp}, ${JSON.stringify(s.abilities)}::jsonb, ${JSON.stringify(s.effects)}::jsonb,
      ${s.imageUrl}, ${s.imageData}, ${s.isExclusive}, ${s.descriptionNote}, ${input.createdBy ?? null}
    )
  `);

  const all = await syncCustomCardsIntoCatalog();
  const created = all.find((c) => c.id === nextId);
  if (!created) return { ok: false, error: "create_failed" };
  return { ok: true, card: created };
}

export async function updateCustomCardAdmin(
  id: number,
  input: CustomCardInput,
): Promise<{ ok: true; card: CwCard } | { ok: false; error: string }> {
  await ensureCardWarriorsSchema();
  const s = sanitizeCustomCardPayload(input);
  if (s.name.length < 2) return { ok: false, error: "invalid_name" };

  // Read existing media fields first so we issue a flat UPDATE without untyped CASE/NULL params
  const existingRes = await db.execute(sql`
    SELECT id, image_url, image_data
    FROM public.card_warriors_custom_cards
    WHERE id = ${id}
    LIMIT 1
  `);
  const existing = rowsOf<{ id: number; image_url: string | null; image_data: string | null }>(
    existingRes,
  )[0];
  if (!existing) return { ok: false, error: "not_found" };

  const incomingExternalUrl =
    s.imageUrl && !s.imageUrl.startsWith("/api/card-warriors/custom-art/") ? s.imageUrl : null;

  let nextImageUrl: string | null = existing.image_url;
  let nextImageData: string | null = existing.image_data;
  if (input.clearImage) {
    nextImageUrl = null;
    nextImageData = null;
  } else if (s.imageData !== null) {
    nextImageUrl = null;
    nextImageData = s.imageData;
  } else if (incomingExternalUrl !== null) {
    nextImageUrl = incomingExternalUrl;
    nextImageData = null;
  }

  try {
    await db.execute(sql`
      UPDATE public.card_warriors_custom_cards
      SET set_code = ${s.setCode},
          name = ${s.name},
          sub_name = ${s.subName},
          groups = ${JSON.stringify(s.groups)}::jsonb,
          rarity = ${s.rarity}::integer,
          cost = ${s.cost}::integer,
          card_type = ${s.cardType},
          icon = ${s.icon},
          attack = ${s.attack === null ? sql`NULL` : sql`${s.attack}::integer`},
          hp = ${s.hp === null ? sql`NULL` : sql`${s.hp}::integer`},
          abilities = ${JSON.stringify(s.abilities)}::jsonb,
          effects = ${JSON.stringify(s.effects)}::jsonb,
          image_url = ${nextImageUrl},
          image_data = ${nextImageData},
          is_exclusive = ${s.isExclusive}::boolean,
          description_note = ${s.descriptionNote},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}::integer
    `);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "db_update_failed";
    console.error("[card-warriors:updateCustomCardAdmin]", msg);
    return { ok: false, error: msg.slice(0, 140) };
  }

  const all = await syncCustomCardsIntoCatalog();
  const updated = all.find((c) => c.id === id);
  if (!updated) return { ok: false, error: "update_failed" };
  return { ok: true, card: updated };
}

export async function deleteCustomCardAdmin(id: number): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    DELETE FROM public.card_warriors_custom_cards WHERE id = ${id} RETURNING id
  `);
  const ok = rowsOf<{ id: number }>(res).length > 0;
  if (ok) await syncCustomCardsIntoCatalog();
  return ok;
}

// --- Gift / Promo Codes System (Admin Dashboard creation/editing + Multi-Use Player Redemption) ---

interface PromoRow {
  id: string;
  code: string;
  description: string;
  reward_zeni: number;
  reward_shards: number;
  reward_pack_id: string | null;
  reward_pack_qty: number;
  reward_card_ids: unknown;
  max_uses: number | null;
  max_uses_per_user: number | null;
  uses_count: number;
  active: boolean;
  expires_at: string | Date | null;
  created_by: string | null;
  created_at: string | Date;
}

function mapPromoRow(r: PromoRow): PromoCodeSummary {
  const rawCards = parseJson<unknown[]>(r.reward_card_ids, []);
  const cardIds = rawCards
    .map((x) => Math.trunc(Number(x)))
    .filter((n) => Number.isFinite(n) && CARD_BY_ID.has(n));
  return {
    id: r.id,
    code: r.code,
    description: r.description ?? "",
    rewardZeni: Math.max(0, num(r.reward_zeni, 0)),
    rewardShards: Math.max(0, num(r.reward_shards, 0)),
    rewardPackId:
      r.reward_pack_id && getPackDefinition(r.reward_pack_id) ? (r.reward_pack_id as PackId) : null,
    rewardPackQty: Math.max(0, num(r.reward_pack_qty, 0)),
    rewardCardIds: cardIds,
    maxUses:
      r.max_uses === null || r.max_uses === undefined ? null : Math.max(1, num(r.max_uses, 1)),
    maxUsesPerUser:
      r.max_uses_per_user === null || r.max_uses_per_user === undefined
        ? null
        : Math.max(1, num(r.max_uses_per_user, 1)),
    usesCount: Math.max(0, num(r.uses_count, 0)),
    active: Boolean(r.active),
    expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
    createdBy: r.created_by ?? null,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

export async function listPromoCodesAdmin(): Promise<PromoCodeSummary[]> {
  await syncCustomCardsIntoCatalog();
  const res = await db.execute(sql`
    SELECT id, code, description, reward_zeni, reward_shards, reward_pack_id, reward_pack_qty,
           reward_card_ids, max_uses, max_uses_per_user, uses_count, active, expires_at, created_by, created_at
    FROM public.card_warriors_promo_codes
    ORDER BY created_at DESC
    LIMIT 200
  `);
  return rowsOf<PromoRow>(res).map(mapPromoRow);
}

export async function createPromoCodeAdmin(input: {
  code: string;
  description?: string;
  rewardZeni?: number;
  rewardShards?: number;
  rewardPackId?: string | null;
  rewardPackQty?: number;
  rewardCardIds?: number[];
  maxUses?: number | null;
  maxUsesPerUser?: number | null;
  expiresAt?: string | null;
  createdBy?: string | null;
}): Promise<{ ok: true; promo: PromoCodeSummary } | { ok: false; error: string }> {
  await syncCustomCardsIntoCatalog();
  const code = normalizePromoCode(input.code);
  if (code.length < 3) return { ok: false, error: "invalid_code" };

  const rewardZeni = Math.max(0, Math.min(10_000_000, Math.trunc(Number(input.rewardZeni) || 0)));
  const rewardShards = Math.max(0, Math.min(500_000, Math.trunc(Number(input.rewardShards) || 0)));
  const packDef = input.rewardPackId ? getPackDefinition(input.rewardPackId) : undefined;
  const rewardPackId = packDef ? packDef.id : null;
  const rewardPackQty = rewardPackId
    ? Math.max(1, Math.min(50, Math.trunc(Number(input.rewardPackQty) || 1)))
    : 0;
  const rewardCardIds = Array.isArray(input.rewardCardIds)
    ? input.rewardCardIds
        .map((n) => Math.trunc(Number(n)))
        .filter((n) => Number.isFinite(n) && CARD_BY_ID.has(n))
        .slice(0, 30)
    : [];

  if (rewardZeni === 0 && rewardShards === 0 && rewardPackQty === 0 && rewardCardIds.length === 0) {
    return { ok: false, error: "empty_rewards" };
  }

  const maxUses =
    input.maxUses === null || input.maxUses === undefined || Number(input.maxUses) <= 0
      ? null
      : Math.max(1, Math.min(1_000_000, Math.trunc(Number(input.maxUses))));
  const maxUsesPerUser =
    input.maxUsesPerUser === null ||
    input.maxUsesPerUser === undefined ||
    Number(input.maxUsesPerUser) <= 0
      ? null
      : Math.max(1, Math.min(10_000, Math.trunc(Number(input.maxUsesPerUser))));
  const expiresIso =
    input.expiresAt && !Number.isNaN(Date.parse(input.expiresAt))
      ? new Date(input.expiresAt).toISOString()
      : null;
  const desc = (input.description ?? "").trim().slice(0, 180);
  const id = crypto.randomUUID();

  try {
    await db.execute(sql`
      INSERT INTO public.card_warriors_promo_codes
        (id, code, description, reward_zeni, reward_shards, reward_pack_id, reward_pack_qty,
         reward_card_ids, max_uses, max_uses_per_user, active, expires_at, created_by)
      VALUES (
        ${id},
        ${code},
        ${desc},
        ${rewardZeni},
        ${rewardShards},
        ${rewardPackId},
        ${rewardPackQty},
        ${JSON.stringify(rewardCardIds)}::jsonb,
        ${maxUses},
        ${maxUsesPerUser},
        TRUE,
        ${expiresIso ? sql`${expiresIso}::timestamp` : sql`NULL`},
        ${input.createdBy ?? null}
      )
    `);
  } catch {
    return { ok: false, error: "code_already_exists" };
  }

  const fetched = await db.execute(sql`
    SELECT id, code, description, reward_zeni, reward_shards, reward_pack_id, reward_pack_qty,
           reward_card_ids, max_uses, max_uses_per_user, uses_count, active, expires_at, created_by, created_at
    FROM public.card_warriors_promo_codes
    WHERE id = ${id}
    LIMIT 1
  `);
  const row = rowsOf<PromoRow>(fetched)[0];
  if (!row) return { ok: false, error: "create_failed" };
  return { ok: true, promo: mapPromoRow(row) };
}

export async function updatePromoCodeAdmin(input: {
  id: string;
  code?: string;
  description?: string;
  rewardZeni?: number;
  rewardShards?: number;
  rewardPackId?: string | null;
  rewardPackQty?: number;
  rewardCardIds?: number[];
  maxUses?: number | null;
  maxUsesPerUser?: number | null;
  expiresAt?: string | null;
  active?: boolean;
}): Promise<{ ok: true; promo: PromoCodeSummary } | { ok: false; error: string }> {
  await syncCustomCardsIntoCatalog();
  const rewardZeni = Math.max(0, Math.min(10_000_000, Math.trunc(Number(input.rewardZeni) || 0)));
  const rewardShards = Math.max(0, Math.min(500_000, Math.trunc(Number(input.rewardShards) || 0)));
  const packDef = input.rewardPackId ? getPackDefinition(input.rewardPackId) : undefined;
  const rewardPackId = packDef ? packDef.id : null;
  const rewardPackQty = rewardPackId
    ? Math.max(1, Math.min(50, Math.trunc(Number(input.rewardPackQty) || 1)))
    : 0;
  const rewardCardIds = Array.isArray(input.rewardCardIds)
    ? input.rewardCardIds
        .map((n) => Math.trunc(Number(n)))
        .filter((n) => Number.isFinite(n) && CARD_BY_ID.has(n))
        .slice(0, 30)
    : [];

  if (rewardZeni === 0 && rewardShards === 0 && rewardPackQty === 0 && rewardCardIds.length === 0) {
    return { ok: false, error: "empty_rewards" };
  }

  const maxUses =
    input.maxUses === null || input.maxUses === undefined || Number(input.maxUses) <= 0
      ? null
      : Math.max(1, Math.min(1_000_000, Math.trunc(Number(input.maxUses))));
  const maxUsesPerUser =
    input.maxUsesPerUser === null ||
    input.maxUsesPerUser === undefined ||
    Number(input.maxUsesPerUser) <= 0
      ? null
      : Math.max(1, Math.min(10_000, Math.trunc(Number(input.maxUsesPerUser))));
  const expiresIso =
    input.expiresAt && !Number.isNaN(Date.parse(input.expiresAt))
      ? new Date(input.expiresAt).toISOString()
      : null;
  const desc = (input.description ?? "").trim().slice(0, 180);
  const normalizedCode = input.code ? normalizePromoCode(input.code) : null;
  if (normalizedCode !== null && normalizedCode.length < 3) {
    return { ok: false, error: "invalid_code" };
  }

  // Read existing row first so we issue a flat UPDATE without untyped COALESCE(NULL, ...) params
  const existingRes = await db.execute(sql`
    SELECT id, code, active FROM public.card_warriors_promo_codes WHERE id = ${input.id} LIMIT 1
  `);
  const existing = rowsOf<{ id: string; code: string; active: boolean }>(existingRes)[0];
  if (!existing) return { ok: false, error: "not_found" };
  const nextCode = normalizedCode ?? existing.code;
  const nextActive = typeof input.active === "boolean" ? input.active : Boolean(existing.active);

  try {
    const res = await db.execute(sql`
      UPDATE public.card_warriors_promo_codes
      SET code = ${nextCode},
          description = ${desc},
          reward_zeni = ${rewardZeni},
          reward_shards = ${rewardShards},
          reward_pack_id = ${rewardPackId},
          reward_pack_qty = ${rewardPackQty},
          reward_card_ids = ${JSON.stringify(rewardCardIds)}::jsonb,
          max_uses = ${maxUses},
          max_uses_per_user = ${maxUsesPerUser},
          active = ${nextActive},
          expires_at = ${expiresIso ? sql`${expiresIso}::timestamp` : sql`NULL`}
      WHERE id = ${input.id}
      RETURNING id, code, description, reward_zeni, reward_shards, reward_pack_id, reward_pack_qty,
                reward_card_ids, max_uses, max_uses_per_user, uses_count, active, expires_at, created_by, created_at
    `);
    const row = rowsOf<PromoRow>(res)[0];
    if (!row) return { ok: false, error: "not_found" };
    return { ok: true, promo: mapPromoRow(row) };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "";
    const causeMsg =
      err && typeof err === "object" && "cause" in err && err.cause instanceof Error
        ? err.cause.message
        : "";
    const pgCode =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    const combined = `${pgCode} ${rawMsg} ${causeMsg}`.toLowerCase();
    if (pgCode === "23505" || combined.includes("duplicate key") || combined.includes("unique")) {
      return { ok: false, error: "code_already_exists" };
    }
    return { ok: false, error: (rawMsg || "db_update_failed").slice(0, 140) };
  }
}

export async function togglePromoCodeAdmin(id: string, active: boolean): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    UPDATE public.card_warriors_promo_codes
    SET active = ${active}
    WHERE id = ${id}
    RETURNING id
  `);
  return rowsOf<{ id: string }>(res).length > 0;
}

export async function deletePromoCodeAdmin(id: string): Promise<boolean> {
  await ensureCardWarriorsSchema();
  await db.execute(sql`
    DELETE FROM public.card_warriors_promo_redemptions WHERE code_id = ${id}
  `);
  const res = await db.execute(sql`
    DELETE FROM public.card_warriors_promo_codes WHERE id = ${id} RETURNING id
  `);
  return rowsOf<{ id: string }>(res).length > 0;
}

export async function redeemPromoCode(
  actor: CwActor,
  rawCode: string,
): Promise<{ ok: true; grant: PromoRedeemGrant } | { ok: false; error: string }> {
  await syncCustomCardsIntoCatalog();
  await ensureMemberProfile(actor);
  const code = normalizePromoCode(rawCode);
  if (code.length < 3) return { ok: false, error: "invalid_code" };

  const foundRes = await db.execute(sql`
    SELECT id, code, description, reward_zeni, reward_shards, reward_pack_id, reward_pack_qty,
           reward_card_ids, max_uses, max_uses_per_user, uses_count, active, expires_at, created_by, created_at
    FROM public.card_warriors_promo_codes
    WHERE code = ${code}
    LIMIT 1
  `);
  const row = rowsOf<PromoRow>(foundRes)[0];
  if (!row) return { ok: false, error: "code_not_found" };

  const promo = mapPromoRow(row);
  if (!promo.active) return { ok: false, error: "code_inactive" };
  if (promo.expiresAt && new Date(promo.expiresAt).getTime() <= Date.now()) {
    return { ok: false, error: "code_expired" };
  }
  if (promo.maxUses !== null && promo.usesCount >= promo.maxUses) {
    return { ok: false, error: "code_exhausted" };
  }

  // Atomic per-user redemption counter respecting `max_uses_per_user` (NULL = unlimited per user!)
  const perUserLimit = promo.maxUsesPerUser;
  const claimRes = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
    VALUES (${promo.id}, ${actor.userId}, 1)
    ON CONFLICT (code_id, user_id) DO UPDATE
      SET redeem_count = public.card_warriors_promo_redemptions.redeem_count + 1,
          redeemed_at = CURRENT_TIMESTAMP
      WHERE (${perUserLimit}::integer IS NULL OR public.card_warriors_promo_redemptions.redeem_count < ${perUserLimit}::integer)
    RETURNING redeem_count
  `);
  if (rowsOf<{ redeem_count: number }>(claimRes).length === 0) {
    return { ok: false, error: "already_redeemed" };
  }

  // Atomic global usage cap increment
  const incRes = await db.execute(sql`
    UPDATE public.card_warriors_promo_codes
    SET uses_count = uses_count + 1
    WHERE id = ${promo.id}
      AND active = TRUE
      AND (max_uses IS NULL OR uses_count < max_uses)
    RETURNING id
  `);
  if (rowsOf<{ id: string }>(incRes).length === 0) {
    // Roll back per-user count cleanly
    await db.execute(sql`
      UPDATE public.card_warriors_promo_redemptions
      SET redeem_count = GREATEST(0, redeem_count - 1)
      WHERE code_id = ${promo.id} AND user_id = ${actor.userId}
    `);
    return { ok: false, error: "code_exhausted" };
  }

  // Deliver all configured rewards
  if (promo.rewardZeni > 0) {
    await creditMemberZeni(
      actor.userId,
      actor.discordId,
      promo.rewardZeni,
      `promo-code:${promo.code}`,
    );
  }
  if (promo.rewardShards > 0) {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET ki_shards = ki_shards + ${promo.rewardShards}, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  }
  if (promo.rewardPackId && promo.rewardPackQty > 0) {
    await addPackToInventory(actor.userId, promo.rewardPackId, promo.rewardPackQty);
  }
  for (const cardId of promo.rewardCardIds) {
    await addCardToInventory(actor.userId, cardId, 1);
  }

  return {
    ok: true,
    grant: {
      code: promo.code,
      description: promo.description,
      rewardZeni: promo.rewardZeni,
      rewardShards: promo.rewardShards,
      rewardPackId: promo.rewardPackId,
      rewardPackQty: promo.rewardPackQty,
      grantedCardIds: promo.rewardCardIds,
    },
  };
}

// --- Official card overrides (admins can edit base-game cards: stats, text, effects, art) ---

interface CardOverrideRow {
  card_id: number;
  patch: unknown;
  has_art: boolean;
  updated_at: string | Date;
}

export async function listCardOverrides(): Promise<CardOverrideRecord[]> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT card_id, patch,
           (image_data IS NOT NULL AND length(image_data) > 0) AS has_art,
           updated_at
    FROM public.card_warriors_card_overrides
    ORDER BY card_id ASC
  `);
  return rowsOf<CardOverrideRow>(res).map((r) => ({
    cardId: Math.trunc(num(r.card_id)),
    patch: parseJson<CardOverridePatch>(r.patch, {}),
    hasArt: Boolean(r.has_art),
    updatedAt: new Date(r.updated_at).toISOString(),
  }));
}

export async function saveCardOverrideAdmin(input: {
  cardId: number;
  patch: CustomCardInput;
  imageData?: string | null;
  clearImage?: boolean;
  updatedBy: string | null;
}): Promise<{ ok: true; record: CardOverrideRecord } | { ok: false; error: string }> {
  await ensureCardWarriorsSchema();
  const cardId = Math.trunc(input.cardId);
  const base = CARD_BY_ID.get(cardId);
  if (!base || cardId >= 90_000 || base.isCustom) return { ok: false, error: "not_official_card" };
  if (base.type === "Support") return { ok: false, error: "support_not_editable" };

  const s = sanitizeCustomCardPayload({ ...input.patch, imageData: input.imageData ?? null });
  if (s.name.length < 2) return { ok: false, error: "invalid_name" };

  const patch: CardOverridePatch = {
    name: s.name,
    subName: s.subName,
    groups: s.groups,
    rarity: s.rarity as CardRarity,
    cost: s.cost,
    type: s.cardType,
    icon: s.icon,
    attack: s.attack,
    hp: s.hp,
    abilities: s.abilities,
    effects: s.effects,
    customNote: s.descriptionNote,
  };
  const clear = Boolean(input.clearImage);
  const hasNewArt = s.imageData !== null;

  // Read existing override art first to avoid untyped CASE parameters in Postgres/Hyperdrive
  const prevRes = await db.execute(sql`
    SELECT image_data FROM public.card_warriors_card_overrides WHERE card_id = ${cardId}::integer LIMIT 1
  `);
  const prevArt = rowsOf<{ image_data: string | null }>(prevRes)[0]?.image_data ?? null;
  const nextImageData = clear ? null : hasNewArt ? s.imageData : prevArt;

  try {
    await db.execute(sql`
      INSERT INTO public.card_warriors_card_overrides (card_id, patch, image_data, updated_by)
      VALUES (${cardId}::integer, ${JSON.stringify(patch)}::jsonb, ${nextImageData}, ${input.updatedBy})
      ON CONFLICT (card_id) DO UPDATE
        SET patch = EXCLUDED.patch,
            image_data = EXCLUDED.image_data,
            updated_by = EXCLUDED.updated_by,
            updated_at = CURRENT_TIMESTAMP
    `);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "db_override_failed";
    console.error("[card-warriors:saveCardOverrideAdmin]", msg);
    return { ok: false, error: msg.slice(0, 140) };
  }

  const all = await listCardOverrides();
  applyCardOverrides(all);
  const record = all.find((r) => r.cardId === cardId);
  if (!record) return { ok: false, error: "save_failed" };
  return { ok: true, record };
}

export async function deleteCardOverrideAdmin(cardId: number): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    DELETE FROM public.card_warriors_card_overrides WHERE card_id = ${Math.trunc(cardId)} RETURNING card_id
  `);
  const ok = rowsOf<{ card_id: number }>(res).length > 0;
  applyCardOverrides(await listCardOverrides());
  return ok;
}

export async function getCardOverrideArtBinary(
  cardId: number,
): Promise<{ mime: string; bytes: Uint8Array } | null> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT image_data FROM public.card_warriors_card_overrides WHERE card_id = ${Math.trunc(cardId)} LIMIT 1
  `);
  const row = rowsOf<{ image_data: string | null }>(res)[0];
  if (!row?.image_data) return null;
  const m = DATA_IMAGE_RE.exec(row.image_data);
  if (!m) return null;
  return { mime: m[1]!, bytes: new Uint8Array(Buffer.from(m[2]!, "base64")) };
}
