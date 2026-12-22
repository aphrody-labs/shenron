// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  deleteMemberDeck,
  getMemberDecks,
  saveMemberDeck,
} from "@/lib/card-warriors/db-core";
import { syncCustomCardsIntoCatalog } from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const decks = await getMemberDecks(actor.userId);
  return NextResponse.json({ ok: true, decks }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    deckId?: string;
    name?: string;
    mainCards?: number[];
    spCards?: number[];
    sleeve?: string;
    perkId?: string | null;
    perkCardId?: number | null;
    setActive?: boolean;
  };

  await syncCustomCardsIntoCatalog().catch(() => {});
  const res = await saveMemberDeck({
    actor,
    deckId: body.deckId,
    name: typeof body.name === "string" ? body.name : "Deck Guerrier",
    mainCards: Array.isArray(body.mainCards) ? body.mainCards.map(Number) : [],
    spCards: Array.isArray(body.spCards) ? body.spCards.map(Number) : [],
    sleeve: typeof body.sleeve === "string" ? body.sleeve : "0000",
    perkId: body.perkId ?? null,
    perkCardId:
      body.perkCardId !== null && body.perkCardId !== undefined ? Number(body.perkCardId) : null,
    setActive: typeof body.setActive === "boolean" ? body.setActive : undefined,
  });

  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}

export async function DELETE(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const id = new URL(req.url).searchParams.get("id")?.trim() ?? "";
  if (!id) return NextResponse.json({ ok: false, error: "missing_id" }, { status: 400 });
  const deleted = await deleteMemberDeck(actor, id);
  return NextResponse.json({ ok: deleted }, { status: deleted ? 200 : 404 });
}
