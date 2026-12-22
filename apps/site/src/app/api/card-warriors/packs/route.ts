// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  buyBoosterPack,
  getDynamicPackQuotes,
  openSealedBoosterPack,
} from "@/lib/card-warriors/db-core";
import type { PackId } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const quotes = await getDynamicPackQuotes();
  return NextResponse.json({ ok: true, quotes }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: "buy" | "open_sealed";
    packId?: PackId;
    quantity?: number;
    openImmediately?: boolean;
  };

  if (body.action === "open_sealed") {
    const res = await openSealedBoosterPack(actor, body.packId as PackId);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  const res = await buyBoosterPack({
    actor,
    packId: body.packId as PackId,
    quantity: Number(body.quantity ?? 1),
    openImmediately: body.openImmediately !== false,
  });
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
