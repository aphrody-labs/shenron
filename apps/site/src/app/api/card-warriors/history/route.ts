// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, getMemberMatchHistory } from "@/lib/card-warriors/db-core";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const history = await getMemberMatchHistory(actor.userId, 20);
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
