// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import { createPvpRoom, listOpenPvpRooms } from "@/lib/card-warriors/db-pvp";
import type { WagerConfig } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const rooms = await listOpenPvpRooms();
  return NextResponse.json({ ok: true, rooms }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    wager?: Partial<WagerConfig>;
    deckId?: string;
  };
  const res = await createPvpRoom({
    actor,
    isAdmin: session?.user?.roleAdmin === true,
    wager: body.wager,
    deckId: body.deckId,
  });
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
