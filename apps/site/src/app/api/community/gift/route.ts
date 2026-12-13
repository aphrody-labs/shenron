// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { giftShopItemToMember } from "@/lib/community-db";

export const dynamic = "force-dynamic";
const ID_DISCORD = /^\d{5,25}$/;

export async function POST(req: NextRequest) {
  const session = await getSessionUser().catch(() => null);
  if (!session?.discordId) {
    return NextResponse.json(
      { ok: false, error: "Connecte-toi avec Discord pour offrir un cadeau." },
      { status: 401 },
    );
  }
  const body = (await req.json().catch(() => ({}))) as {
    recipientId?: string;
    itemKey?: string;
    message?: string;
  };
  const recipientId = typeof body.recipientId === "string" ? body.recipientId.trim() : "";
  const itemKey = typeof body.itemKey === "string" ? body.itemKey.trim() : "";
  if (!ID_DISCORD.test(recipientId) || !itemKey) {
    return NextResponse.json(
      { ok: false, error: "Destinataire ou article invalide." },
      { status: 400 },
    );
  }
  const res = await giftShopItemToMember({
    senderDiscordId: session.discordId,
    senderName: session.user?.username || "Un guerrier DBFR",
    recipientDiscordId: recipientId,
    itemKey,
    message: typeof body.message === "string" ? body.message : null,
  });
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
