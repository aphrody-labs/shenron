// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, settleMatch } from "@/lib/ryoki-arena/db-core";
import type { GameMode, MapId } from "@/lib/ryoki-arena/types";

export const dynamic = "force-dynamic";

const VALID_MODES = new Set<GameMode>(["pvp", "battle_royale", "training"]);
const VALID_MAPS = new Set<MapId>(["namek_violet", "lava_cave", "dojo_celeste"]);

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    mode?: GameMode;
    result?: "win" | "loss" | "kill";
    streak?: number;
    opponentName?: string;
    mapId?: MapId;
  };
  if (!body.mode || !VALID_MODES.has(body.mode)) {
    return NextResponse.json({ ok: false, error: "invalid_mode" }, { status: 400 });
  }
  if (!body.result || !["win", "loss", "kill"].includes(body.result)) {
    return NextResponse.json({ ok: false, error: "invalid_result" }, { status: 400 });
  }
  const mapId = body.mapId && VALID_MAPS.has(body.mapId) ? body.mapId : "namek_violet";
  const settled = await settleMatch(actor, {
    mode: body.mode,
    result: body.result,
    streak: body.streak,
    opponentName: body.opponentName,
    mapId,
  });
  if (!settled.ok) {
    return NextResponse.json(
      { ok: false, error: settled.error },
      { status: settled.status },
    );
  }
  return NextResponse.json(settled);
}
