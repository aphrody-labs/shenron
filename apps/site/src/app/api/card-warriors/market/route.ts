// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  buyMarketListing,
  cancelMarketListing,
  createMarketListing,
  listActiveMarketListings,
} from "@/lib/card-warriors/db-core";
import {
  createAuctionListing,
  placeAuctionBid,
  settleExpiredAuctions,
} from "@/lib/card-warriors/db-extras";
import type { PackId } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  await settleExpiredAuctions().catch(() => {});
  const listings = await listActiveMarketListings();
  return NextResponse.json({ ok: true, listings }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: "list" | "buy" | "cancel" | "create_auction" | "bid";
    listingId?: string;
    itemKind?: "card" | "pack";
    cardId?: number;
    packId?: PackId;
    quantity?: number;
    priceZeni?: number;
    bidZeni?: number;
    durationHours?: number;
  };

  if (body.action === "buy") {
    const res = await buyMarketListing(actor, String(body.listingId ?? ""));
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }
  if (body.action === "cancel") {
    const res = await cancelMarketListing(actor, String(body.listingId ?? ""));
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }
  if (body.action === "create_auction") {
    const res = await createAuctionListing({
      actor,
      itemKind: body.itemKind === "pack" ? "pack" : "card",
      cardId: body.cardId !== undefined ? Number(body.cardId) : undefined,
      packId: body.packId,
      quantity: Number(body.quantity ?? 1),
      startPriceZeni: Number(body.priceZeni ?? 5000),
      durationHours: Number(body.durationHours ?? 24),
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }
  if (body.action === "bid") {
    const res = await placeAuctionBid({
      actor,
      listingId: String(body.listingId ?? ""),
      bidZeni: Number(body.bidZeni ?? 0),
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  const res = await createMarketListing({
    actor,
    itemKind: body.itemKind === "pack" ? "pack" : "card",
    cardId: body.cardId !== undefined ? Number(body.cardId) : undefined,
    packId: body.packId,
    quantity: Number(body.quantity ?? 1),
    priceZeni: Number(body.priceZeni ?? 100),
  });
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
