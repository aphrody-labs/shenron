// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  ensureCardWarriorsSchema,
  getMemberMatchHistory,
  parseJson,
  rowsOf,
} from "@/lib/card-warriors/db-core";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  try {
    const replayId = req.nextUrl.searchParams.get("replayId")?.trim() ?? "";
    if (replayId) {
      await ensureCardWarriorsSchema();
      const res = await db.execute(sql`
        SELECT id, mode, opponent_name, result, turns, deck_name, events_json, created_at,
               clock_timestamp() AS _fresh
        FROM public.card_warriors_match_history
        WHERE id = ${replayId}
        LIMIT 1
      `);
      const row = rowsOf<{
        id: string;
        mode: string;
        opponent_name: string;
        result: string;
        turns: number;
        deck_name: string | null;
        events_json: unknown;
        created_at: string;
      }>(res)[0];
      if (!row) return NextResponse.json({ ok: false, error: "replay_not_found" }, { status: 404 });
      return NextResponse.json(
        {
          ok: true,
          replay: {
            id: row.id,
            mode: row.mode,
            opponentName: row.opponent_name,
            result: row.result,
            turns: row.turns,
            deckName: row.deck_name,
            events: parseJson(row.events_json, []),
            createdAt: row.created_at,
          },
        },
        { headers: { "cache-control": "no-store" } },
      );
    }

    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const opponentName = req.nextUrl.searchParams.get("opponentName")?.trim() ?? "";
    const history = await getMemberMatchHistory(actor.userId, 20);
    if (opponentName) {
      const target = opponentName.toLowerCase();
      const vs = history.filter((h) => h.opponentName.toLowerCase() === target);
      const wins = vs.filter((h) => h.result === "win").length;
      const losses = vs.filter((h) => h.result !== "win").length;
      return NextResponse.json(
        { ok: true, h2h: { wins, losses, total: vs.length } },
        { headers: { "cache-control": "no-store" } },
      );
    }
    return NextResponse.json(
      { ok: true, history },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "history_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
