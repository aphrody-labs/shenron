// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, saveCustomization } from "@/lib/ryoki-arena/db-core";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      appearance?: unknown;
      transformation?: unknown;
      clanTag?: unknown;
      loadout?: unknown;
    };
    const profile = await saveCustomization(actor, body.appearance, body.transformation, {
      ...(body.clanTag !== undefined ? { clanTag: body.clanTag } : {}),
      ...(body.loadout !== undefined ? { loadout: body.loadout } : {}),
    });
    return NextResponse.json(
      { ok: true, profile },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[ryoki-arena/customize] POST failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
