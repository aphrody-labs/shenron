// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  createTradeOffer,
  listMemberTrades,
  respondToTradeOffer,
} from "@/lib/card-warriors/db-core";
import type { TradeBundle } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const trades = await listMemberTrades(actor.userId);
  return NextResponse.json({ ok: true, trades }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: "propose" | "accept" | "decline" | "cancel";
    tradeId?: string;
    recipientUserId?: string;
    offered?: Partial<TradeBundle>;
    requested?: Partial<TradeBundle>;
    note?: string;
  };

  if (body.action === "accept" || body.action === "decline" || body.action === "cancel") {
    const res = await respondToTradeOffer({
      actor,
      tradeId: String(body.tradeId ?? ""),
      action: body.action,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  const res = await createTradeOffer({
    actor,
    recipientUserId: String(body.recipientUserId ?? ""),
    offered: body.offered ?? {},
    requested: body.requested ?? {},
    note: body.note,
  });
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
