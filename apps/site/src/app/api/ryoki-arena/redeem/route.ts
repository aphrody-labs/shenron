// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { actorFromSession, redeemPromoCode } from "@/lib/ryoki-arena/db-core";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getCurrentUser();
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { code?: string };
  if (typeof body.code !== "string") {
    return NextResponse.json({ ok: false, error: "invalid_code" }, { status: 400 });
  }
  const res = await redeemPromoCode(actor, body.code);
  if (!res.ok) {
    return NextResponse.json({ ok: false, error: res.error }, { status: res.status });
  }
  return NextResponse.json(res);
}
