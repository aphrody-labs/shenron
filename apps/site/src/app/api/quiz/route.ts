// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  EMPTY_KNOWLEDGE_STATS,
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_MAP,
  knowledgeRankTitle,
  pickNextQuizQuestion,
  readKnowledgeLeaderboard,
  readMemberKnowledgeRating,
  recordQuizAnswer,
  signQuizToken,
  verifyQuizToken,
} from "@/lib/knowledge-quiz-db";
import type { QuizDifficulty } from "@/lib/knowledge-quiz-bank";

export const dynamic = "force-dynamic";

export async function GET() {
  const [session, leaderboard] = await Promise.all([
    getSessionUser().catch(() => null),
    readKnowledgeLeaderboard(30).catch(() => []),
  ]);
  const stats = session?.discordId
    ? await readMemberKnowledgeRating(session.discordId).catch(() => ({ ...EMPTY_KNOWLEDGE_STATS }))
    : null;

  return NextResponse.json({
    authenticated: Boolean(session?.discordId),
    discordId: session?.discordId ?? null,
    totalQuestions: KNOWLEDGE_QUIZ_BANK.length,
    stats,
    rankTitle: stats ? knowledgeRankTitle(stats.score10) : null,
    leaderboard,
  });
}

export async function POST(req: Request) {
  const session = await getSessionUser().catch(() => null);
  const uid = session?.discordId ?? "guest";
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }

  if (body.action === "next") {
    const rawDiff = String(body.difficulty ?? "mixed");
    const difficulty: QuizDifficulty | "mixed" =
      rawDiff === "easy" || rawDiff === "medium" || rawDiff === "hard" || rawDiff === "trap"
        ? rawDiff
        : "mixed";
    const excludeIds = Array.isArray(body.excludeIds)
      ? body.excludeIds.filter((x): x is string => typeof x === "string").slice(-500)
      : [];

    const q = pickNextQuizQuestion(difficulty, excludeIds);
    const now = Date.now();
    // Strict server deadline: question timer + 2.5s network grace
    const exp = now + q.timeLimitSec * 1000 + 2500;
    const token = await signQuizToken({ qid: q.id, uid, iat: now, exp });

    return NextResponse.json({
      ok: true,
      token,
      question: {
        id: q.id,
        difficulty: q.difficulty,
        category: q.category,
        timeLimitSec: q.timeLimitSec,
        question: q.question,
        options: q.options,
      },
    });
  }

  if (body.action === "answer") {
    const token = typeof body.token === "string" ? body.token : "";
    const selectedIndex = typeof body.selectedIndex === "number" ? body.selectedIndex : -1;
    const tabSwitched = Boolean(body.tabSwitched);

    const verified = await verifyQuizToken(token, uid);
    if (!verified.valid || !verified.qid || !verified.exp) {
      return NextResponse.json(
        { ok: false, error: "Session de question expirée ou invalide." },
        { status: 400 },
      );
    }
    const q = KNOWLEDGE_QUIZ_MAP[verified.qid];
    if (!q) {
      return NextResponse.json({ ok: false, error: "Question introuvable." }, { status: 404 });
    }

    const now = Date.now();
    const timedOut = now > verified.exp || selectedIndex < 0 || selectedIndex > 3;
    const isCorrect = !timedOut && !tabSwitched && selectedIndex === q.correctIndex;

    let stats = null;
    if (session?.discordId) {
      stats = await recordQuizAnswer(session.discordId, q, isCorrect).catch(() => null);
    }

    return NextResponse.json({
      ok: true,
      correct: isCorrect,
      timedOut,
      tabSwitched,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      source: q.source,
      stats,
      rankTitle: stats ? knowledgeRankTitle(stats.score10) : null,
    });
  }

  return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
}
