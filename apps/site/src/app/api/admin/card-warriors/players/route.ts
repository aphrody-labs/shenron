// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { logAdminAudit } from "@/lib/card-warriors/db-admin-ops";
import {
  applyAdminPlayerMutation,
  getAdminPlayerDetail,
  searchAdminPlayers,
} from "@/lib/card-warriors/db-players";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  if (session?.user?.roleAdmin !== true) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const sp = req.nextUrl.searchParams;
  const userId = sp.get("userId")?.trim();
  if (userId) {
    const player = await getAdminPlayerDetail(userId);
    if (!player) {
      return NextResponse.json({ ok: false, error: "player_not_found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, player }, { headers: { "cache-control": "no-store" } });
  }
  const q = sp.get("q") ?? "";
  const players = await searchAdminPlayers(q);
  return NextResponse.json({ ok: true, players }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  if (session?.user?.roleAdmin !== true) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    action?: "zeni" | "shards" | "pack" | "card";
    delta?: number;
    cardId?: number;
    packId?: string;
  };
  const res = await applyAdminPlayerMutation({
    adminUserId: session.sessionUserId,
    userId: String(body.userId ?? ""),
    action: (body.action ?? "") as "zeni" | "shards" | "pack" | "card",
    delta: Number(body.delta ?? 0),
    cardId: body.cardId !== undefined ? Number(body.cardId) : undefined,
    packId: typeof body.packId === "string" ? body.packId : undefined,
  });
  if (res.ok) {
    await logAdminAudit({
      adminId: session.sessionUserId,
      adminName: session.user?.username ?? session.discordId ?? session.sessionUserId,
      action: `player_${body.action ?? "mut"}`,
      target: String(body.userId ?? ""),
      summary: `delta=${body.delta ?? 0} card=${body.cardId ?? "-"} pack=${body.packId ?? "-"}`,
    });
  }
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
