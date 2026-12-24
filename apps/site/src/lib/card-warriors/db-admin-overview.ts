// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureCardWarriorsSchema, num, rowsOf } from "./db-core";
import { getDojoStatus, type DojoStatusView } from "./db-dojos";
import { normalizeDojoId, type DojoId } from "./dojos";

export interface AdminOverviewRecentRoom {
  code: string;
  hostName: string;
  guestName: string | null;
  status: string;
  updatedAt: string;
}

export interface AdminOverviewRecentSale {
  id: string;
  sellerName: string;
  itemKind: string;
  cardId: number | null;
  packId: string | null;
  priceZeni: number;
  soldAt: string;
}

export interface AdminOverviewDailyPoint {
  day: string;
  packs: number;
  matches: number;
}

export interface AdminOverviewTopPlayer {
  userId: string;
  username: string;
  rankPoints: number;
  pvpWins: number;
  pvpLosses: number;
  raceDojoId: DojoId | null;
}

export interface AdminOverviewTopCard {
  cardId: number;
  totalCopies: number;
  ownerCount: number;
}

export interface AdminOverviewRedemption {
  codeId: string;
  username: string;
  redeemedAt: string;
}

export interface AdminOverviewMetaCard {
  cardId: number;
  deckCount: number;
}

export interface AdminStudioOverview {
  generatedAt: string;
  totalProfiles: number;
  active7dProfiles: number;
  newPlayers7d: number;
  openReportsCount: number;
  totalWins: number;
  packsOpenedTotal: number;
  packsOpened24h: number;
  totalCardsOwned: number;
  foilHoldersCount: number;
  openRooms: number;
  activeMarketListings: number;
  pendingTrades: number;
  activePromoCodes: number;
  totalPromoRedemptions: number;
  aiPhotosCount: number;
  achIconsCount: number;
  economy: {
    totalKiShards: number;
    totalMarketVolumeZeni: number;
    totalSalesVolumeZeni: number;
    totalDecks: number;
    zeniInflow7d: number;
    zeniOutflow7d: number;
  };
  dailyActivity: AdminOverviewDailyPoint[];
  topPvp: AdminOverviewTopPlayer[];
  topCards: AdminOverviewTopCard[];
  metaCards: AdminOverviewMetaCard[];
  recentRedemptions: AdminOverviewRedemption[];
  dojos: DojoStatusView;
  recentRooms: AdminOverviewRecentRoom[];
  recentSales: AdminOverviewRecentSale[];
}

async function safeCount(query: ReturnType<typeof sql>): Promise<number> {
  try {
    const res = await db.execute(query);
    return Math.max(0, num(rowsOf<{ cnt: number | string }>(res)[0]?.cnt, 0));
  } catch {
    return 0;
  }
}

function last7DayKeys(): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

export async function getAdminStudioOverview(): Promise<AdminStudioOverview> {
  await ensureCardWarriorsSchema();

  const [
    totalProfiles,
    active7dProfiles,
    newPlayers7d,
    openReportsCount,
    totalWins,
    packsOpenedTotal,
    packsOpened24h,
    totalCardsOwned,
    foilHoldersCount,
    openRooms,
    activeMarketListings,
    pendingTrades,
    activePromoCodes,
    totalPromoRedemptions,
    aiPhotosCount,
    achIconsCount,
    totalKiShards,
    totalMarketVolumeZeni,
    totalSalesVolumeZeni,
    totalDecks,
    zeniInflow7d,
    zeniOutflow7d,
    dojos,
  ] = await Promise.all([
    safeCount(sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_profiles`),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_profiles WHERE updated_at >= NOW() - INTERVAL '7 days'`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_profiles WHERE created_at >= NOW() - INTERVAL '7 days'`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.site_reports WHERE status = 'open' AND (path LIKE '/card-warriors?invite=%' OR "pageTitle" LIKE '%Card Warriors%')`,
    ),
    safeCount(
      sql`SELECT COALESCE(SUM(GREATEST(0, wins)), 0)::int AS cnt FROM public.card_warriors_profiles`,
    ),
    safeCount(
      sql`SELECT COALESCE(SUM(GREATEST(0, packs_opened)), 0)::int AS cnt FROM public.card_warriors_profiles`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_pack_events WHERE created_at >= NOW() - INTERVAL '24 hours'`,
    ),
    safeCount(
      sql`SELECT COALESCE(SUM(GREATEST(0, quantity)), 0)::int AS cnt FROM public.card_warriors_inventory`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_profiles WHERE jsonb_array_length(COALESCE(foil_card_ids, '[]'::jsonb)) > 0`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_rooms WHERE status IN ('waiting', 'playing')`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_market WHERE status = 'active'`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_trades WHERE status = 'pending'`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_promo_codes WHERE active = TRUE`,
    ),
    safeCount(sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_promo_redemptions`),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_media_assets WHERE kind = 'ai'`,
    ),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_media_assets WHERE kind = 'ach'`,
    ),
    safeCount(
      sql`SELECT COALESCE(SUM(GREATEST(0, ki_shards)), 0)::bigint AS cnt FROM public.card_warriors_profiles`,
    ),
    safeCount(
      sql`SELECT COALESCE(SUM(GREATEST(0, price_zeni)), 0)::bigint AS cnt FROM public.card_warriors_market WHERE status = 'active'`,
    ),
    safeCount(
      sql`SELECT COALESCE(SUM(GREATEST(0, price_zeni)), 0)::bigint AS cnt FROM public.card_warriors_market WHERE status = 'sold'`,
    ),
    safeCount(sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_decks`),
    safeCount(
      sql`SELECT COALESCE(SUM(GREATEST(0, zeni_reward)), 0)::bigint AS cnt FROM public.card_warriors_match_history WHERE created_at >= NOW() - INTERVAL '7 days'`,
    ),
    safeCount(
      sql`SELECT COALESCE(SUM(GREATEST(0, price_paid)), 0)::bigint AS cnt FROM public.card_warriors_pack_events WHERE created_at >= NOW() - INTERVAL '7 days'`,
    ),
    getDojoStatus(null, null),
  ]);

  // 7-day activity series (packs opened & recorded matches per UTC day)
  const dayKeys = last7DayKeys();
  const packByDay = new Map<string, number>();
  const matchByDay = new Map<string, number>();
  try {
    const pRes = await db.execute(sql`
      SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*)::int AS cnt
      FROM public.card_warriors_pack_events
      WHERE created_at >= NOW() - INTERVAL '7 days'
      GROUP BY 1
    `);
    for (const r of rowsOf<{ day: string; cnt: number }>(pRes)) {
      packByDay.set(r.day, Math.max(0, num(r.cnt, 0)));
    }
  } catch {
    // ignore missing/empty table
  }
  try {
    const mRes = await db.execute(sql`
      SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*)::int AS cnt
      FROM public.card_warriors_match_history
      WHERE created_at >= NOW() - INTERVAL '7 days'
      GROUP BY 1
    `);
    for (const r of rowsOf<{ day: string; cnt: number }>(mRes)) {
      matchByDay.set(r.day, Math.max(0, num(r.cnt, 0)));
    }
  } catch {
    // ignore missing/empty table
  }
  const dailyActivity: AdminOverviewDailyPoint[] = dayKeys.map((day) => ({
    day,
    packs: packByDay.get(day) ?? 0,
    matches: matchByDay.get(day) ?? 0,
  }));

  // Top 5 PvP players with race dojo
  let topPvp: AdminOverviewTopPlayer[] = [];
  try {
    const tpRes = await db.execute(sql`
      SELECT p.user_id, p.username, p.rank_points,
             COALESCE(p.pvp_wins, 0)::int AS pvp_wins,
             COALESCE(p.pvp_losses, 0)::int AS pvp_losses,
             COALESCE(NULLIF(TRIM(bu.race), ''), dm.dojo_id) AS race_raw
      FROM public.card_warriors_profiles p
      LEFT JOIN bot.users bu ON bu.id = p.discord_id
      LEFT JOIN public.card_warriors_dojo_members dm ON dm.user_id = p.user_id
      ORDER BY p.rank_points DESC, COALESCE(p.pvp_wins, 0) DESC
      LIMIT 5
    `);
    topPvp = rowsOf<{
      user_id: string;
      username: string;
      rank_points: number;
      pvp_wins: number;
      pvp_losses: number;
      race_raw: string | null;
    }>(tpRes).map((r) => ({
      userId: r.user_id,
      username: r.username,
      rankPoints: num(r.rank_points, 1000),
      pvpWins: num(r.pvp_wins, 0),
      pvpLosses: num(r.pvp_losses, 0),
      raceDojoId: normalizeDojoId(r.race_raw),
    }));
  } catch {
    topPvp = [];
  }

  // Top 5 most owned cards
  let topCards: AdminOverviewTopCard[] = [];
  try {
    const tcRes = await db.execute(sql`
      SELECT card_id,
             COALESCE(SUM(GREATEST(0, quantity)), 0)::int AS total_copies,
             COUNT(*) FILTER (WHERE quantity > 0)::int AS owner_count
      FROM public.card_warriors_inventory
      WHERE quantity > 0
      GROUP BY card_id
      ORDER BY total_copies DESC
      LIMIT 5
    `);
    topCards = rowsOf<{ card_id: number; total_copies: number; owner_count: number }>(tcRes).map(
      (r) => ({
        cardId: num(r.card_id, 0),
        totalCopies: num(r.total_copies, 0),
        ownerCount: num(r.owner_count, 0),
      }),
    );
  } catch {
    topCards = [];
  }

  // Recent promo code redemptions (excluding internal locks like daily:/album:/dojo-chest:)
  let recentRedemptions: AdminOverviewRedemption[] = [];
  try {
    const redRes = await db.execute(sql`
      SELECT r.code_id,
             COALESCE(p.username, r.user_id) AS username,
             r.redeemed_at
      FROM public.card_warriors_promo_redemptions r
      LEFT JOIN public.card_warriors_profiles p ON p.user_id = r.user_id
      WHERE r.code_id NOT LIKE 'daily:%'
        AND r.code_id NOT LIKE 'album:%'
        AND r.code_id NOT LIKE 'dojo-chest:%'
        AND r.code_id NOT LIKE 'league-chest:%'
        AND r.code_id NOT LIKE 'raid-%'
        AND r.code_id NOT LIKE 'pass:%'
        AND r.code_id NOT LIKE 'solo:%'
      ORDER BY r.redeemed_at DESC
      LIMIT 5
    `);
    recentRedemptions = rowsOf<{
      code_id: string;
      username: string;
      redeemed_at: string | Date;
    }>(redRes).map((r) => ({
      codeId: r.code_id,
      username: r.username,
      redeemedAt: new Date(r.redeemed_at).toISOString(),
    }));
  } catch {
    recentRedemptions = [];
  }

  let recentRooms: AdminOverviewRecentRoom[] = [];
  try {
    const rRes = await db.execute(sql`
      SELECT code, host_name, guest_name, status, updated_at
      FROM public.card_warriors_rooms
      ORDER BY updated_at DESC
      LIMIT 6
    `);
    recentRooms = rowsOf<{
      code: string;
      host_name: string;
      guest_name: string | null;
      status: string;
      updated_at: string | Date;
    }>(rRes).map((r) => ({
      code: r.code,
      hostName: r.host_name,
      guestName: r.guest_name,
      status: r.status,
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
  } catch {
    recentRooms = [];
  }

  let recentSales: AdminOverviewRecentSale[] = [];
  try {
    const sRes = await db.execute(sql`
      SELECT id, seller_name, item_kind, card_id, pack_id, price_zeni, sold_at
      FROM public.card_warriors_market
      WHERE status = 'sold' AND sold_at IS NOT NULL
      ORDER BY sold_at DESC
      LIMIT 6
    `);
    recentSales = rowsOf<{
      id: string;
      seller_name: string;
      item_kind: string;
      card_id: number | null;
      pack_id: string | null;
      price_zeni: number;
      sold_at: string | Date;
    }>(sRes).map((s) => ({
      id: s.id,
      sellerName: s.seller_name,
      itemKind: s.item_kind,
      cardId: s.card_id,
      packId: s.pack_id,
      priceZeni: num(s.price_zeni, 0),
      soldAt: new Date(s.sold_at).toISOString(),
    }));
  } catch {
    recentSales = [];
  }

  // Most played cards across saved decks (meta snapshot)
  let metaCards: AdminOverviewMetaCard[] = [];
  try {
    const mcRes = await db.execute(sql`
      SELECT (elem)::int AS card_id, COUNT(*)::int AS deck_count
      FROM public.card_warriors_decks,
           jsonb_array_elements_text(COALESCE(main_cards, '[]'::jsonb)) AS elem
      WHERE elem ~ '^[0-9]+$'
      GROUP BY 1
      ORDER BY deck_count DESC
      LIMIT 8
    `);
    metaCards = rowsOf<{ card_id: number; deck_count: number }>(mcRes).map((r) => ({
      cardId: num(r.card_id, 0),
      deckCount: num(r.deck_count, 0),
    }));
  } catch {
    metaCards = [];
  }

  return {
    generatedAt: new Date().toISOString(),
    totalProfiles,
    active7dProfiles,
    newPlayers7d,
    openReportsCount,
    totalWins,
    packsOpenedTotal,
    packsOpened24h,
    totalCardsOwned,
    foilHoldersCount,
    openRooms,
    activeMarketListings,
    pendingTrades,
    activePromoCodes,
    totalPromoRedemptions,
    aiPhotosCount,
    achIconsCount,
    economy: {
      totalKiShards,
      totalMarketVolumeZeni,
      totalSalesVolumeZeni,
      totalDecks,
      zeniInflow7d,
      zeniOutflow7d,
    },
    dailyActivity,
    topPvp,
    topCards,
    metaCards,
    recentRedemptions,
    dojos,
    recentRooms,
    recentSales,
  };
}
