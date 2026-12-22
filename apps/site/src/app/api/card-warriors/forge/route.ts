// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import {
  craftCardWithShards,
  recycleAllSurplusCopies,
  recycleCardCopies,
} from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    action?: "recycle" | "recycle_surplus" | "craft";
    cardId?: number;
    quantity?: number;
  };

  if (body.action === "recycle_surplus") {
    const res = await recycleAllSurplusCopies(actor);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }
  if (body.action === "craft") {
    const res = await craftCardWithShards(actor, Number(body.cardId ?? 0));
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  const res = await recycleCardCopies({
    actor,
    cardId: Number(body.cardId ?? 0),
    quantity: Number(body.quantity ?? 1),
  });
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
