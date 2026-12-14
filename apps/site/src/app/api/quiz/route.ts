// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  EMPTY_KNOWLEDGE_STATS,
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_MAP,
  KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
  QUIZ_SUBJECT_IDS,
  getNextQuizResetLabel,
  getQuizMonthKey,
  getQuizPool,
  knowledgeRankTitle,
  pickNextQuizQuestion,
  readKnowledgeLeaderboard,
  readMemberKnowledgeRating,
  recordQuizAnswer,
  resolveQuestionSubject,
  signQuizToken,
  verifyQuizToken,
} from "@/lib/knowledge-quiz-db";
import type { QuizDifficulty, QuizSubject } from "@/lib/knowledge-quiz-bank";

export const dynamic = "force-dynamic";

function parseSubjectParam(raw: unknown): QuizSubject | "all" {
  const s = String(raw ?? "all");
  return (QUIZ_SUBJECT_IDS as readonly string[]).includes(s) ? (s as QuizSubject) : "all";
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const subject = parseSubjectParam(url.searchParams.get("subject"));

  const [session, leaderboard] = await Promise.all([
    getSessionUser().catch(() => null),
    readKnowledgeLeaderboard(30, subject).catch(() => []),
  ]);
  const stats = session?.discordId
    ? await readMemberKnowledgeRating(session.discordId).catch(() => ({ ...EMPTY_KNOWLEDGE_STATS }))
    : null;

  return NextResponse.json({
    authenticated: Boolean(session?.discordId),
    discordId: session?.discordId ?? null,
    totalQuestions: KNOWLEDGE_QUIZ_BANK.length,
    subjectCounts: KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
    monthKey: getQuizMonthKey(),
    nextResetLabel: getNextQuizResetLabel(),
    answeredThisMonthCount: stats?.answeredIdsThisMonth.length ?? 0,
    stats,
    rankTitle: stats ? knowledgeRankTitle(stats.score10) : null,
    subject,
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
    const subject = parseSubjectParam(body.subject);

    const clientExclude = Array.isArray(body.excludeIds)
      ? body.excludeIds.filter((x): x is string => typeof x === "string").slice(-6000)
      : [];

    // For authenticated users, enforce server-persisted monthly non-repetition
    let serverAnswered: string[] = [];
    if (session?.discordId) {
      const memberStats = await readMemberKnowledgeRating(session.discordId).catch(() => null);
      if (memberStats) serverAnswered = memberStats.answeredIdsThisMonth;
    }

    const mergedExclude = Array.from(new Set([...serverAnswered, ...clientExclude]));
    const q = pickNextQuizQuestion(difficulty, mergedExclude, subject);

    if (!q) {
      const poolTotal = getQuizPool(difficulty, subject).length;
      const exclSet = new Set(mergedExclude);
      const remainingTotal = KNOWLEDGE_QUIZ_BANK.filter((item) => !exclSet.has(item.id)).length;
      return NextResponse.json({
        ok: true,
        exhausted: true,
        difficulty,
        subject,
        totalInPool: poolTotal,
        remainingTotal,
        nextResetLabel: getNextQuizResetLabel(),
      });
    }

    const now = Date.now();
    // Strict server deadline: question timer + 2.5s network grace
    const exp = now + q.timeLimitSec * 1000 + 2500;
    const token = await signQuizToken({ qid: q.id, uid, iat: now, exp });

    return NextResponse.json({
      ok: true,
      exhausted: false,
      token,
      question: {
        id: q.id,
        difficulty: q.difficulty,
        category: q.category,
        subject: resolveQuestionSubject(q),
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
    const responseTimeMs =
      typeof verified.iat === "number" && verified.iat > 0 ? Math.max(0, now - verified.iat) : 0;
    const timedOut = now > verified.exp || selectedIndex < 0 || selectedIndex > 3;
    const isCorrect = !timedOut && !tabSwitched && selectedIndex === q.correctIndex;

    let stats = null;
    if (session?.discordId) {
      stats = await recordQuizAnswer(session.discordId, q, isCorrect, {
        selectedIndex,
        responseTimeMs,
        timedOut,
        tabSwitched,
      }).catch(() => null);
    }

    return NextResponse.json({
      ok: true,
      correct: isCorrect,
      timedOut,
      tabSwitched,
      correctIndex: q.correctIndex,
      subject: resolveQuestionSubject(q),
      explanation: q.explanation,
      source: q.source,
      stats,
      rankTitle: stats ? knowledgeRankTitle(stats.score10) : null,
      answeredThisMonthCount: stats?.answeredIdsThisMonth.length ?? null,
    });
  }

  return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
}
