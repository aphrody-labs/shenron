// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  heartbeatBrServer,
  listBrServerRooms,
} from "@/lib/ryoki-arena/db-core";
import type { MapId } from "@/lib/ryoki-arena/types";

export const dynamic = "force-dynamic";

const VALID_MAPS = new Set<MapId>([
  "namek_violet",
  "lava_cave",
  "dojo_celeste",
  "bamboo_forest",
  "snow_peak",
  "emerald_forest",
]);

export async function GET(): Promise<Response> {
  try {
    const servers = await listBrServerRooms();
    return NextResponse.json(
      { ok: true, servers },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[ryoki-arena/br-servers] GET failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error", servers: [] },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      mapId?: MapId | null;
      leave?: boolean;
    };
    const nextMap = body.leave
      ? null
      : body.mapId && VALID_MAPS.has(body.mapId)
        ? body.mapId
        : "namek_violet";
    const servers = await heartbeatBrServer(actor, nextMap);
    return NextResponse.json(
      { ok: true, servers },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[ryoki-arena/br-servers] POST failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
