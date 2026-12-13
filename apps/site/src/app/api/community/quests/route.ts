// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { DAILY_QUESTS, type DailyQuestId } from "@/lib/community";
import { claimDailyQuestReward, trackDailyQuest } from "@/lib/community-db";

export const dynamic = "force-dynamic";
const VALID_QUESTS = new Set<string>(DAILY_QUESTS.map((q) => q.id));

export async function POST(req: NextRequest) {
  const session = await getSessionUser().catch(() => null);
  if (!session?.discordId) {
    return NextResponse.json(
      { ok: false, error: "Connecte-toi avec Discord pour valider tes quêtes." },
      { status: 401 },
    );
  }
  const body = (await req.json().catch(() => ({}))) as { action?: string; questId?: string };
  const questId = typeof body.questId === "string" ? body.questId.trim() : "";
  if (!VALID_QUESTS.has(questId)) {
    return NextResponse.json({ ok: false, error: "Quête invalide." }, { status: 400 });
  }

  if (body.action === "track") {
    const res = await trackDailyQuest(session.discordId, questId as DailyQuestId);
    return NextResponse.json(res, { status: 200 });
  }

  if (body.action === "claim") {
    const res = await claimDailyQuestReward(session.discordId, questId as DailyQuestId);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
}
