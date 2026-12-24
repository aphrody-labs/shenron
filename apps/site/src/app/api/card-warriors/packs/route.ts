// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  buyBoosterPack,
  getDynamicPackQuotes,
  openSealedBoosterPack,
} from "@/lib/card-warriors/db-core";
import { incrementDailyMissionProgress } from "@/lib/card-warriors/db-extras";
import { awardSeasonPassXp } from "@/lib/card-warriors/db-pass";
import { sendCardWarriorsDiscordAnnouncement } from "@/lib/card-warriors/discord-webhook";
import { computeZeniMarketIndex, getCurrentSeasonInfo } from "@/lib/card-warriors/packs";
import type { PackId, PackSize } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const season = getCurrentSeasonInfo();
  const quotes = await getDynamicPackQuotes();
  const zeniIndex = computeZeniMarketIndex(quotes);
  return NextResponse.json(
    { ok: true, season, quotes, zeniIndex },
    { headers: { "cache-control": "no-store" } },
  );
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
    packSize?: PackSize;
    quantity?: number;
    openImmediately?: boolean;
  };

  if (body.action === "open_sealed") {
    const res = await openSealedBoosterPack(actor, body.packId as PackId);
    if (res.ok) {
      await incrementDailyMissionProgress(actor.userId, "packs_opened", 1).catch(() => {});
      await awardSeasonPassXp(actor.userId, 35).catch(() => {});
      const topHits = res.pulledCards.filter((p) => p.card.rarity >= 5);
      if (topHits.length > 0) {
        void sendCardWarriorsDiscordAnnouncement({
          title: "Tirage Suprêmatique",
          description: `${actor.username} a obtenu ${topHits.map((h) => `${h.card.name}${h.foil ? " (Prismatique)" : ""}`).join(", ")} dans un booster scellé.`,
          color: 0xf43f5e,
        });
      }
    }
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  const packSize: PackSize = body.packSize === 1 ? 1 : body.packSize === 10 ? 10 : 5;
  const openImmediately = body.openImmediately !== false;

  const res = await buyBoosterPack({
    actor,
    packId: body.packId as PackId,
    packSize,
    quantity: Number(body.quantity ?? 1),
    openImmediately,
  });
  if (res.ok && openImmediately) {
    await incrementDailyMissionProgress(actor.userId, "packs_opened", 1).catch(() => {});
    await awardSeasonPassXp(actor.userId, packSize === 10 ? 60 : packSize === 5 ? 35 : 12).catch(
      () => {},
    );
    const topHits = res.pulledCards.filter((p) => p.card.rarity >= 5);
    if (topHits.length > 0) {
      void sendCardWarriorsDiscordAnnouncement({
        title: "Tirage Suprêmatique",
        description: `${actor.username} a obtenu ${topHits.map((h) => `${h.card.name}${h.foil ? " (Prismatique)" : ""}`).join(", ")}.`,
        color: 0xf43f5e,
      });
    }
  }
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
