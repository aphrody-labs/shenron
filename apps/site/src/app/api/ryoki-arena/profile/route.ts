// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession, getOrCreateProfile } from "@/lib/ryoki-arena/db-core";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const profile = await getOrCreateProfile(actor);
  return NextResponse.json(
    { ok: true, profile },
    { headers: { "cache-control": "no-store" } },
  );
}
