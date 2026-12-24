// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { ALBUM_BY_ID, SET_ALBUMS } from "@/lib/card-warriors/albums";
import { getAllCatalogCards } from "@/lib/card-warriors/catalog";
import {
  actorFromSession,
  creditMemberZeni,
  ensureCardWarriorsSchema,
  getMemberInventory,
  rowsOf,
} from "@/lib/card-warriors/db-core";
import { syncCustomCardsIntoCatalog } from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT code_id, clock_timestamp() AS _fresh
    FROM public.card_warriors_promo_redemptions
    WHERE user_id = ${actor.userId} AND code_id LIKE 'album:%'
  `);
  const claimedIds = rowsOf<{ code_id: string }>(res).map((r) => r.code_id.slice("album:".length));
  return NextResponse.json({ ok: true, claimedIds }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  await ensureCardWarriorsSchema();
  await syncCustomCardsIntoCatalog().catch(() => {});
  const body = (await req.json().catch(() => ({}))) as { albumId?: string };
  const albumId = String(body.albumId ?? "");
  const album = ALBUM_BY_ID.get(albumId);
  if (!album || !SET_ALBUMS.some((a) => a.id === albumId)) {
    return NextResponse.json({ ok: false, error: "invalid_album" }, { status: 400 });
  }
  const inv = await getMemberInventory(actor.userId);
  const ownedSet = new Set(inv.cards.filter((c) => c.quantity > 0).map((c) => c.cardId));
  const targetCards = getAllCatalogCards().filter(album.match);
  if (targetCards.length === 0 || !targetCards.every((c) => ownedSet.has(c.id))) {
    return NextResponse.json({ ok: false, error: "album_incomplete" }, { status: 400 });
  }
  const lockKey = `album:${album.id}`;
  const lockRes = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id)
    VALUES (${lockKey}, ${actor.userId})
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf<{ code_id: string }>(lockRes).length === 0) {
    return NextResponse.json({ ok: false, error: "already_claimed" }, { status: 409 });
  }
  await creditMemberZeni(actor.userId, actor.discordId, album.rewardZeni, `cw_album_${album.id}`);
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET ki_shards = COALESCE(ki_shards, 0) + ${album.rewardShards}, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  return NextResponse.json(
    { ok: true, albumId: album.id, zeni: album.rewardZeni, shards: album.rewardShards },
    { headers: { "cache-control": "no-store" } },
  );
}
