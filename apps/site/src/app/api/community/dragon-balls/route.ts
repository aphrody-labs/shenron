// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { SHENRON_WISHES, type ShenronWishId } from "@/lib/community";
import { collectWeeklyDragonBall, invokeShenronWish } from "@/lib/community-db";

export const dynamic = "force-dynamic";
const VALID_WISHES = new Set<string>(SHENRON_WISHES.map((w) => w.id));

export async function POST(req: NextRequest) {
  const session = await getSessionUser().catch(() => null);
  if (!session?.discordId) {
    return NextResponse.json(
      { ok: false, error: "Connecte-toi avec Discord pour chasser les Dragon Balls." },
      { status: 401 },
    );
  }
  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    star?: number;
    wish?: string;
  };

  if (body.action === "collect") {
    const res = await collectWeeklyDragonBall(session.discordId, Number(body.star));
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  if (body.action === "wish") {
    const wish = typeof body.wish === "string" ? body.wish.trim() : "";
    if (!VALID_WISHES.has(wish)) {
      return NextResponse.json({ ok: false, error: "Vœu invalide." }, { status: 400 });
    }
    const res = await invokeShenronWish(session.discordId, wish as ShenronWishId);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
}
