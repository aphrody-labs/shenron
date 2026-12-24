// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  buyBoosterPack,
  buyWeeklyBundle5Plus1,
  getDynamicPackQuotes,
  listRecentEpicPulls,
  openSealedBoosterPack,
  redeemBoosterTicket,
} from "@/lib/card-warriors/db-core";
import { incrementDailyMissionProgress } from "@/lib/card-warriors/db-extras";
import { awardSeasonPassXp } from "@/lib/card-warriors/db-pass";
import { sendCardWarriorsDiscordAnnouncement } from "@/lib/card-warriors/discord-webhook";
import {
  computeZeniMarketIndex,
  getCurrentSeasonInfo,
  getWeeklyFocusCardIds,
} from "@/lib/card-warriors/packs";
import type { PackId, PackSize } from "@/lib/card-warriors/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const season = getCurrentSeasonInfo();
  const [quotes, pullFeed] = await Promise.all([getDynamicPackQuotes(), listRecentEpicPulls(6)]);
  const zeniIndex = computeZeniMarketIndex(quotes);
  const focusCardIds = getWeeklyFocusCardIds(season);
  return NextResponse.json(
    { ok: true, season, quotes, zeniIndex, focusCardIds, pullFeed },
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
    action?: "buy" | "open_sealed" | "use_ticket" | "buy_bundle_5p1";
    packId?: PackId;
    packSize?: PackSize;
    quantity?: number;
    openImmediately?: boolean;
  };

  if (body.action === "buy_bundle_5p1") {
    const res = await buyWeeklyBundle5Plus1(actor, body.packId as PackId);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  if (body.action === "use_ticket") {
    const res = await redeemBoosterTicket(actor, body.packId as PackId);
    if (res.ok) {
      await incrementDailyMissionProgress(actor.userId, "packs_opened", 1).catch(() => {});
      await awardSeasonPassXp(actor.userId, 35).catch(() => {});
    }
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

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
