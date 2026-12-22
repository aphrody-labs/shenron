// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { CARD_BY_ID } from "./catalog";
import {
  buildDailyMissionsState,
  buildTenkaichiBracket,
  currentUtcDateKey,
  getCraftCost,
  getRecycleYield,
  TENKAICHI_ENTRY_FEE,
  TENKAICHI_MAX_PLAYERS,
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
import { getCurrentSeasonInfo, getPackDefinition } from "./packs";
import type {
  CardPriceStats,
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
    SELECT daily_missions FROM public.card_warriors_profiles WHERE user_id = ${userId} LIMIT 1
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
    SELECT daily_missions FROM public.card_warriors_profiles WHERE user_id = ${userId} LIMIT 1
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
    SELECT daily_missions FROM public.card_warriors_profiles WHERE user_id = ${actor.userId} LIMIT 1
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
