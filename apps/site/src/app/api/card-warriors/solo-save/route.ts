// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  ensureMemberProfile,
  saveActiveSoloMatch,
} from "@/lib/card-warriors/db-core";
import type { ActiveSoloSave } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { save?: ActiveSoloSave | null };
    if (!body.save || !body.save.battle || body.save.battle.phase !== "main") {
      await ensureMemberProfile(actor);
      await saveActiveSoloMatch(actor.userId, null);
      return NextResponse.json({ ok: true, cleared: true }, { status: 200 });
    }
    await ensureMemberProfile(actor);
    await saveActiveSoloMatch(actor.userId, body.save);
    return NextResponse.json(
      { ok: true, savedAt: body.save.savedAt || new Date().toISOString() },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "solo_save_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function DELETE(): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    await ensureMemberProfile(actor);
    await saveActiveSoloMatch(actor.userId, null);
    return NextResponse.json({ ok: true, cleared: true }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "solo_save_clear_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
