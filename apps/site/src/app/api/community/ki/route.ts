// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { giveCardKi } from "@/lib/community-db";

export const dynamic = "force-dynamic";
const ID_DISCORD = /^\d{5,25}$/;

export async function POST(req: NextRequest) {
  const session = await getSessionUser().catch(() => null);
  if (!session?.discordId) {
    return NextResponse.json(
      { ok: false, error: "Connecte-toi avec Discord pour envoyer du Ki." },
      { status: 401 },
    );
  }
  const body = (await req.json().catch(() => ({}))) as { targetId?: string };
  const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
  if (!ID_DISCORD.test(targetId)) {
    return NextResponse.json({ ok: false, error: "Identifiant membre invalide." }, { status: 400 });
  }
  const res = await giveCardKi(session.discordId, targetId);
  if (!res.ok) {
    return NextResponse.json(res, { status: 400 });
  }
  return NextResponse.json(res, { status: 200 });
}
