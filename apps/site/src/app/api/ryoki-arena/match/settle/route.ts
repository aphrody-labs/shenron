// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, settleMatch } from "@/lib/ryoki-arena/db-core";
import type { GameMode, MapId } from "@/lib/ryoki-arena/types";

export const dynamic = "force-dynamic";

const VALID_MODES = new Set<GameMode>([
  "pvp",
  "battle_royale",
  "boss_raid",
  "tournament",
  "local_2p",
  "training",
]);
const VALID_MAPS = new Set<MapId>([
  "namek_violet",
  "lava_cave",
  "dojo_celeste",
  "bamboo_forest",
  "snow_peak",
  "emerald_forest",
]);

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      mode?: GameMode;
      result?: "win" | "loss" | "kill" | "minion_kill" | "world_boss_kill";
      streak?: number;
      opponentName?: string;
      mapId?: MapId;
      bossId?: string;
      tournamentRound?: number;
      maxCombo?: number;
      perfectParries?: number;
    };
    if (!body.mode || !VALID_MODES.has(body.mode)) {
      return NextResponse.json({ ok: false, error: "invalid_mode" }, { status: 400 });
    }
    if (
      !body.result ||
      !["win", "loss", "kill", "minion_kill", "world_boss_kill"].includes(body.result)
    ) {
      return NextResponse.json({ ok: false, error: "invalid_result" }, { status: 400 });
    }
    const mapId = body.mapId && VALID_MAPS.has(body.mapId) ? body.mapId : "namek_violet";
    const settled = await settleMatch(actor, {
      mode: body.mode,
      result: body.result,
      streak: body.streak,
      opponentName: body.opponentName,
      mapId,
      bossId: body.bossId,
      tournamentRound: body.tournamentRound,
      maxCombo: body.maxCombo,
      perfectParries: body.perfectParries,
    });
    if (!settled.ok) {
      return NextResponse.json(
        { ok: false, error: settled.error },
        { status: settled.status, headers: { "cache-control": "no-store" } },
      );
    }
    return NextResponse.json(settled, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("[ryoki-arena/match/settle] POST failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
