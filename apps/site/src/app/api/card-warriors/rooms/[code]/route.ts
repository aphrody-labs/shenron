// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import {
  claimPvpTurnTimeout,
  claimWinnerChoiceTrophy,
  getPvpRoom,
  joinPvpRoom,
  performPvpAdminCheat,
  performPvpBattleAction,
  postRoomChatMessage,
  reportPvpOpponent,
  touchRoomHeartbeat,
  updatePvpRoomSetup,
} from "@/lib/card-warriors/db-pvp";
import type { AdminCheatCommand, BattleAction } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

function errorStatus(error: string | undefined): number {
  if (error === "rate_limited" || error === "chat_rate_limited") return 429;
  if (error === "stale_action_sequence") return 409;
  return 400;
}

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
  const room = await getPvpRoom(code, actor?.userId ?? null);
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
    kind?:
      | "join"
      | "setup"
      | "battle"
      | "cheat"
      | "claim_timeout"
      | "claim_trophy"
      | "chat"
      | "report";
    deckId?: string;
    stakedCardIds?: number[];
    acceptedWager?: boolean;
    ready?: boolean;
    battleAction?: BattleAction;
    cheat?: AdminCheatCommand;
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
      return NextResponse.json(res, { status: res.ok ? 200 : errorStatus(res.error) });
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
      return NextResponse.json(res, { status: res.ok ? 200 : errorStatus(res.error) });
    }
    case "battle": {
      if (!body.battleAction) {
        return NextResponse.json({ ok: false, error: "missing_action" }, { status: 400 });
      }
      if (typeof body.expectedActionSeq !== "number" || !Number.isFinite(body.expectedActionSeq)) {
        return NextResponse.json({ ok: false, error: "missing_action_seq" }, { status: 400 });
      }
      const res = await performPvpBattleAction({
        actor,
        isAdmin: session?.user?.roleAdmin === true,
        code,
        action: body.battleAction,
        expectedActionSeq: body.expectedActionSeq,
      });
      return NextResponse.json(res, { status: res.ok ? 200 : errorStatus(res.error) });
    }
    case "cheat": {
      if (session?.user?.roleAdmin !== true) {
        return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
      }
      if (!body.cheat || typeof body.cheat.type !== "string") {
        return NextResponse.json({ ok: false, error: "missing_cheat" }, { status: 400 });
      }
      const res = await performPvpAdminCheat({ actor, code, cheat: body.cheat });
      return NextResponse.json(res, { status: res.ok ? 200 : errorStatus(res.error) });
    }
    case "claim_timeout": {
      const res = await claimPvpTurnTimeout({ actor, code });
      return NextResponse.json(res, { status: res.ok ? 200 : errorStatus(res.error) });
    }
    case "claim_trophy": {
      const res = await claimWinnerChoiceTrophy({
        actor,
        code,
        cardId: Number(body.cardId ?? 0),
      });
      return NextResponse.json(res, { status: res.ok ? 200 : errorStatus(res.error) });
    }
    case "chat": {
      const res = await postRoomChatMessage({
        actor,
        code,
        body: String(body.message ?? ""),
      });
      return NextResponse.json(res, { status: res.ok ? 200 : errorStatus(res.error) });
    }
    case "report": {
      const res = await reportPvpOpponent({
        actor,
        code,
        reason: String(body.reason ?? "Toxicité / Insultes"),
        details: String(body.details ?? ""),
        reportedMessageId: body.reportedMessageId,
      });
      return NextResponse.json(res, { status: res.ok ? 200 : errorStatus(res.error) });
    }
    default:
      return NextResponse.json({ ok: false, error: "unknown_kind" }, { status: 400 });
  }
}
