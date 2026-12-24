// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureCardWarriorsSchema, num, rowsOf } from "./db-core";
import { getDojoStatus, type DojoStatusView } from "./db-dojos";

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

export interface AdminStudioOverview {
  generatedAt: string;
  totalProfiles: number;
  active7dProfiles: number;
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

export async function getAdminStudioOverview(): Promise<AdminStudioOverview> {
  await ensureCardWarriorsSchema();

  const [
    totalProfiles,
    active7dProfiles,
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
    dojos,
  ] = await Promise.all([
    safeCount(sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_profiles`),
    safeCount(
      sql`SELECT COUNT(*)::int AS cnt FROM public.card_warriors_profiles WHERE updated_at >= NOW() - INTERVAL '7 days'`,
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
    getDojoStatus(null, null),
  ]);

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

  return {
    generatedAt: new Date().toISOString(),
    totalProfiles,
    active7dProfiles,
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
    dojos,
    recentRooms,
    recentSales,
  };
}
