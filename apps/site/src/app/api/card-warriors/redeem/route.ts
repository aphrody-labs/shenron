// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import { redeemPromoCode } from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { code?: string };
  const rawCode = typeof body.code === "string" ? body.code : "";
  const res = await redeemPromoCode(actor, rawCode);
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
