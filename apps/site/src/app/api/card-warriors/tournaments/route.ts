// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import {
  getCurrentTenkaichiTournament,
  joinTenkaichiTournament,
} from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const tournament = await getCurrentTenkaichiTournament();
  return NextResponse.json({ ok: true, tournament }, { headers: { "cache-control": "no-store" } });
}

export async function POST(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const res = await joinTenkaichiTournament(actor);
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
