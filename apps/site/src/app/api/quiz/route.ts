// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  EMPTY_KNOWLEDGE_STATS,
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_MAP,
  KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
  QUIZ_SUBJECT_IDS,
  computeDynamicTimeLimitSec,
  getNextQuizResetLabel,
  getQuizMonthKey,
  getQuizPool,
  issuePendingQuizQuestion,
  knowledgeRankTitle,
  pickNextQuizQuestion,
  readKnowledgeLeaderboard,
  readMemberKnowledgeRating,
  readQuizGlobalTelemetry,
  recordCertifiedExamCompletion,
  recordQuestionCommunityOutcome,
  recordQuizAnswer,
  resolveQuestionSubject,
  signQuizToken,
  submitQuizQuestionReport,
  verifyQuizToken,
} from "@/lib/knowledge-quiz-db";
import type { QuizDifficulty, QuizSubject } from "@/lib/knowledge-quiz-bank";

export const dynamic = "force-dynamic";

function parseSubjectParam(raw: unknown): QuizSubject | "all" {
  const s = String(raw ?? "all");
  return (QUIZ_SUBJECT_IDS as readonly string[]).includes(s) ? (s as QuizSubject) : "all";
}

function parseScopeParam(raw: unknown): "all_time" | "season" {
  return String(raw ?? "") === "season" ? "season" : "all_time";
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const subject = parseSubjectParam(url.searchParams.get("subject"));
  const scope = parseScopeParam(url.searchParams.get("scope"));

  const session = await getSessionUser().catch(() => null);
  const authenticated = Boolean(session?.discordId);
  const [leaderboard, stats] = authenticated
    ? await Promise.all([
        readKnowledgeLeaderboard(30, subject, scope).catch(() => []),
        readMemberKnowledgeRating(session!.discordId).catch(() => ({ ...EMPTY_KNOWLEDGE_STATS })),
      ])
    : [[], null];

  return NextResponse.json({
    authenticated,
    leaderboardLocked: !authenticated,
    discordId: session?.discordId ?? null,
    totalQuestions: KNOWLEDGE_QUIZ_BANK.length,
    subjectCounts: KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
    monthKey: getQuizMonthKey(),
    nextResetLabel: getNextQuizResetLabel(),
    answeredThisMonthCount: stats?.answeredIdsThisMonth.length ?? 0,
    stats,
    rankTitle: stats ? knowledgeRankTitle(stats.score10) : null,
    subject,
    scope,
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

    const [telemetry, memberStats] = await Promise.all([
      readQuizGlobalTelemetry().catch(() => ({
        disabledIds: [] as string[],
        reports: [],
        questionStats: {},
      })),
      session?.discordId
        ? readMemberKnowledgeRating(session.discordId).catch(() => null)
        : Promise.resolve(null),
    ]);

    const serverAnswered = memberStats?.answeredIdsThisMonth ?? [];
    const pendingQid = memberStats?.pendingQuestion?.qid ? [memberStats.pendingQuestion.qid] : [];
    const mergedExclude = Array.from(new Set([...serverAnswered, ...pendingQid, ...clientExclude]));
    const q = pickNextQuizQuestion(difficulty, mergedExclude, subject, telemetry.disabledIds);

    if (!q) {
      const poolTotal = getQuizPool(difficulty, subject, telemetry.disabledIds).length;
      const exclSet = new Set(mergedExclude);
      const disabledSet = new Set(telemetry.disabledIds);
      const remainingTotal = KNOWLEDGE_QUIZ_BANK.filter(
        (item) => !exclSet.has(item.id) && !disabledSet.has(item.id),
      ).length;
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
    const dynamicTimeLimitSec = computeDynamicTimeLimitSec(q);
    // Strict server deadline: dynamic reading time + 2.5s network grace
    const exp = now + dynamicTimeLimitSec * 1000 + 2500;
    const token = await signQuizToken({ qid: q.id, uid, iat: now, exp });

    // Server-side anti-F5 / anti-skip: penalize any previously abandoned question
    let penalizedAbandonedQid: string | null = null;
    let updatedStats = memberStats;
    if (session?.discordId) {
      const issued = await issuePendingQuizQuestion(session.discordId, q, now, exp).catch(
        () => null,
      );
      if (issued) {
        penalizedAbandonedQid = issued.penalizedAbandonedQid;
        updatedStats = issued.stats;
      }
    }

    return NextResponse.json({
      ok: true,
      exhausted: false,
      token,
      penalizedAbandoned: Boolean(penalizedAbandonedQid),
      stats: penalizedAbandonedQid ? updatedStats : undefined,
      question: {
        id: q.id,
        difficulty: q.difficulty,
        category: q.category,
        subject: resolveQuestionSubject(q),
        timeLimitSec: dynamicTimeLimitSec,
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
    void recordQuestionCommunityOutcome(q.id, isCorrect).catch(() => undefined);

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

  if (body.action === "report") {
    const qid = typeof body.qid === "string" ? body.qid.trim() : "";
    if (!qid || !KNOWLEDGE_QUIZ_MAP[qid]) {
      return NextResponse.json({ ok: false, error: "Question introuvable." }, { status: 404 });
    }
    const rawReason = String(body.reason ?? "factual");
    const reason =
      rawReason === "factual" ||
      rawReason === "ambiguous" ||
      rawReason === "typo" ||
      rawReason === "duplicate"
        ? rawReason
        : "factual";
    const note = typeof body.note === "string" ? body.note : "";
    const report = await submitQuizQuestionReport({
      qid,
      reason,
      note,
      reporterId: uid,
    }).catch(() => null);
    if (!report) {
      return NextResponse.json({ ok: false, error: "Échec de l'enregistrement." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, reportId: report.id });
  }

  if (body.action === "complete_certified") {
    if (!session?.discordId) {
      return NextResponse.json({ ok: false, error: "Connexion requise." }, { status: 401 });
    }
    const correctCount = Math.max(0, Math.min(30, Math.trunc(Number(body.correctCount ?? 0))));
    const totalCount = Math.max(1, Math.min(30, Math.trunc(Number(body.totalCount ?? 30))));
    const stats = await recordCertifiedExamCompletion(
      session.discordId,
      correctCount,
      totalCount,
    ).catch(() => null);
    return NextResponse.json({ ok: Boolean(stats), stats });
  }

  return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
}
