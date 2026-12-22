// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import {
  claimPvpTurnTimeout,
  claimWinnerChoiceTrophy,
  getPvpRoom,
  joinPvpRoom,
  performPvpBattleAction,
  postRoomChatMessage,
  reportPvpOpponent,
  touchRoomHeartbeat,
  updatePvpRoomSetup,
} from "@/lib/card-warriors/db-pvp";
import type { BattleAction } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  const { code } = await context.params;
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (actor) {
    await touchRoomHeartbeat(code, actor.userId).catch(() => {});
  }
  const room = await getPvpRoom(code);
  if (!room) {
    return NextResponse.json({ ok: false, error: "room_not_found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, room }, { headers: { "cache-control": "no-store" } });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const { code } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    kind?: "join" | "setup" | "battle" | "claim_timeout" | "claim_trophy" | "chat" | "report";
    deckId?: string;
    stakedCardIds?: number[];
    acceptedWager?: boolean;
    ready?: boolean;
    battleAction?: BattleAction;
    expectedActionSeq?: number;
    cardId?: number;
    message?: string;
    reason?: string;
    details?: string;
    reportedMessageId?: string;
  };

  switch (body.kind) {
    case "join": {
      const res = await joinPvpRoom({ actor, code, deckId: body.deckId });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "setup": {
      const res = await updatePvpRoomSetup({
        actor,
        code,
        deckId: body.deckId,
        stakedCardIds: body.stakedCardIds,
        acceptedWager: body.acceptedWager,
        ready: body.ready,
      });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "battle": {
      if (!body.battleAction) {
        return NextResponse.json({ ok: false, error: "missing_action" }, { status: 400 });
      }
      const res = await performPvpBattleAction({
        actor,
        code,
        action: body.battleAction,
        expectedActionSeq:
          typeof body.expectedActionSeq === "number" ? body.expectedActionSeq : undefined,
      });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "claim_timeout": {
      const res = await claimPvpTurnTimeout({ actor, code });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "claim_trophy": {
      const res = await claimWinnerChoiceTrophy({
        actor,
        code,
        cardId: Number(body.cardId ?? 0),
      });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "chat": {
      const res = await postRoomChatMessage({
        actor,
        code,
        body: String(body.message ?? ""),
      });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "report": {
      const res = await reportPvpOpponent({
        actor,
        code,
        reason: String(body.reason ?? "Toxicité / Insultes"),
        details: String(body.details ?? ""),
        reportedMessageId: body.reportedMessageId,
      });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    default:
      return NextResponse.json({ ok: false, error: "unknown_kind" }, { status: 400 });
  }
}
