// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import {
  joinMatchmakingQueue,
  leaveMatchmakingQueue,
  pollMatchmakingStatus,
} from "@/lib/card-warriors/db-pvp";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  const status = await pollMatchmakingStatus(actor?.userId ?? null);
  return NextResponse.json({ ok: true, ...status }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    action?: "join" | "leave";
    mode?: "ranked" | "casual";
    deckId?: string;
  };
  if (body.action === "leave") {
    const status = await leaveMatchmakingQueue(actor.userId);
    return NextResponse.json({ ok: true, status });
  }
  if (body.action === "join") {
    const mode = body.mode === "casual" ? "casual" : "ranked";
    const res = await joinMatchmakingQueue({
      actor,
      isAdmin: session?.user?.roleAdmin === true,
      mode,
      deckId: typeof body.deckId === "string" ? body.deckId : undefined,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }
  return NextResponse.json({ ok: false, error: "unknown_action" }, { status: 400 });
}
