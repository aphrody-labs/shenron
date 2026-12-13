// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { utcDayKey } from "@/lib/community";
import {
  DAILY_QUIZ_MAX_PER_DAY,
  DAILY_QUIZ_PERFECT_BONUS_XP,
  DAILY_QUIZ_PERFECT_BONUS_ZENI,
  DAILY_QUIZ_REWARD_XP,
  DAILY_QUIZ_REWARD_ZENI,
  dailyQuizSelection,
} from "@/data/home-daily-quiz";
import {
  readDailyQuizBank,
  readDailyQuizProgress,
  submitDailyQuizAnswer,
} from "@/lib/daily-quiz-db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionUser().catch(() => null);
  const bank = await readDailyQuizBank();
  const questions = dailyQuizSelection(bank);
  const dayKey = utcDayKey();
  const progress = session?.discordId
    ? await readDailyQuizProgress(session.discordId, dayKey)
    : null;

  return NextResponse.json(
    {
      ok: true,
      dayKey,
      authenticated: Boolean(session?.discordId),
      maxPerDay: DAILY_QUIZ_MAX_PER_DAY,
      rewards: {
        zeni: DAILY_QUIZ_REWARD_ZENI,
        xp: DAILY_QUIZ_REWARD_XP,
        perfectBonusZeni: DAILY_QUIZ_PERFECT_BONUS_ZENI,
        perfectBonusXp: DAILY_QUIZ_PERFECT_BONUS_XP,
      },
      totalBankSize: bank.filter((q) => q.enabled !== false).length,
      questions,
      progress,
    },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser().catch(() => null);
  if (!session?.discordId) {
    return NextResponse.json(
      { ok: false, error: "Connecte-toi avec Discord pour gagner les récompenses Zénis & XP." },
      { status: 401 },
    );
  }
  const body = (await req.json().catch(() => ({}))) as {
    questionId?: string;
    choiceIndex?: number;
  };
  const questionId = typeof body.questionId === "string" ? body.questionId.trim() : "";
  const choiceIndex = Number(body.choiceIndex);
  if (!questionId || !Number.isInteger(choiceIndex)) {
    return NextResponse.json({ ok: false, error: "Paramètres invalides." }, { status: 400 });
  }
  const result = await submitDailyQuizAnswer(session.discordId, questionId, choiceIndex);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
