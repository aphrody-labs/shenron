// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, ensureMemberProfile } from "@/lib/card-warriors/db-core";
import {
  getMemberWishlist,
  removeWishlistEntry,
  upsertWishlistEntry,
} from "@/lib/card-warriors/db-pass";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    const wishlist = await getMemberWishlist(actor.userId);
    return NextResponse.json({ ok: true, wishlist }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "wishlist_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    await ensureMemberProfile(actor);
    const body = (await req.json().catch(() => ({}))) as { cardId?: number; maxPriceZeni?: number };
    const wishlist = await upsertWishlistEntry(
      actor.userId,
      Number(body.cardId) || 0,
      Number(body.maxPriceZeni) || 50_000,
    );
    return NextResponse.json({ ok: true, wishlist }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "wishlist_save_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function DELETE(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    const cardId = Number(new URL(req.url).searchParams.get("cardId") ?? 0);
    const wishlist = await removeWishlistEntry(actor.userId, cardId);
    return NextResponse.json({ ok: true, wishlist }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "wishlist_delete_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
