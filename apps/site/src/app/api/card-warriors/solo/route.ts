// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import { incrementDailyMissionProgress } from "@/lib/card-warriors/db-extras";
import { recordSoloMatchResult } from "@/lib/card-warriors/db-pvp";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    level?: number;
    trainingTier?: string;
    won?: boolean;
  };
  const validTiers = new Set(["easy", "medium", "hard", "hardcore", "majin_buu", "goku_eogt"]);
  const trainingTier =
    typeof body.trainingTier === "string" && validTiers.has(body.trainingTier)
      ? body.trainingTier
      : undefined;
  const level = Math.max(1, Math.min(8, Math.trunc(Number(body.level) || 1)));
  const won = Boolean(body.won);
  const res = await recordSoloMatchResult({
    actor,
    level: trainingTier ? undefined : level,
    trainingTier,
    won,
  });
  if (won) {
    await incrementDailyMissionProgress(actor.userId, "battles_won", 1).catch(() => {});
  }
  return NextResponse.json(res, { status: 200 });
}
