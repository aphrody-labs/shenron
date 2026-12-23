// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import { searchPublicPlayers } from "@/lib/card-warriors/db-players";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
    const players = await searchPublicPlayers(q, actor.userId);
    return NextResponse.json({ ok: true, players }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "player_search_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
