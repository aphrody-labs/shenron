// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { discordDefaultAvatarUrl } from "@aphrody/shenron-config/public-urls";
import {
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_MAP,
  KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
  QUIZ_SUBJECT_IDS,
  QUIZ_SUBJECTS,
  isGeneralOnlyQuestion,
  resolveQuestionSubject,
  type QuizDifficulty,
  type QuizQuestion,
  type QuizSubject,
} from "@/lib/knowledge-quiz-bank";

export interface SubjectKnowledgeStats {
  answered: number;
  correct: number;
  weightedPoints: number;
  weightedPossible: number;
  score10: number; // 0 if not yet evaluated, else 1.0 to 10.0
}

export interface QuizAnswerAuditEntry {
  qid: string;
  subject: QuizSubject;
  difficulty: QuizDifficulty;
  correct: boolean;
  selectedIndex: number;
  correctIndex: number;
  responseTimeMs: number;
  timeLimitSec: number;
  timedOut: boolean;
  tabSwitched: boolean;
  answeredAt: number;
}

export type QuizSuspicionLevel = "none" | "watch" | "suspect" | "critical";

export interface QuizSuspicionReport {
  level: QuizSuspicionLevel;
  score: number; // 0 to 100
  reasons: string[];
  avgResponseMs: number | null;
  minResponseMs: number | null;
  fastCorrectCount: number;
  tabSwitchCount: number;
  loggedAnswersCount: number;
}

export interface MemberKnowledgeStats {
  score10: number; // 1.0 to 10.0 (0 if never played)
  bestScore10: number;
  totalAnswered: number;
  totalCorrect: number;
  weightedPoints: number;
  weightedPossible: number;
  currentStreak: number;
  bestStreak: number;
  trapsMastered: number;
  updatedAt: number;
  subjects: Record<QuizSubject, SubjectKnowledgeStats>;
  evaluatedSubjectsCount: number;
  answeredMonth: string; // YYYY-MM in Europe/Paris
  answeredIdsThisMonth: string[];
  tabSwitchCount: number;
  fastCorrectCount: number;
  recentAnswers: QuizAnswerAuditEntry[];
}

export interface KnowledgeLeaderboardEntry {
  discordId: string;
  username: string;
  avatarUrl: string;
  race: string | null;
  score10: number;
  subjectScore10?: number;
  subjectAnswered?: number;
  subjectCorrect?: number;
  accuracyPct: number;
  totalAnswered: number;
  totalCorrect: number;
  bestStreak: number;
  trapsMastered: number;
  evaluatedSubjectsCount: number;
  rankTitle: string;
  subjectScores: Partial<Record<QuizSubject, number>>;
}

export function getQuizMonthKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? String(date.getUTCFullYear());
  const m = parts.find((p) => p.type === "month")?.value ?? String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getNextQuizResetLabel(date = new Date()): string {
  const key = getQuizMonthKey(date);
  const [yStr, mStr] = key.split("-");
  const y = Number(yStr) || date.getUTCFullYear();
  const m = Number(mStr) || date.getUTCMonth() + 1;
  const nextYear = m === 12 ? y + 1 : y;
  const nextMonth = m === 12 ? 1 : m + 1;
  const MONTHS_FR = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
  ];
  return `1er ${MONTHS_FR[nextMonth - 1] ?? "mois prochain"} ${nextYear}`;
}

export function emptySubjectStats(): SubjectKnowledgeStats {
  return {
    answered: 0,
    correct: 0,
    weightedPoints: 0,
    weightedPossible: 0,
    score10: 0,
  };
}

export function emptySubjectsMap(): Record<QuizSubject, SubjectKnowledgeStats> {
  return Object.fromEntries(QUIZ_SUBJECT_IDS.map((s) => [s, emptySubjectStats()])) as Record<
    QuizSubject,
    SubjectKnowledgeStats
  >;
}

export const EMPTY_KNOWLEDGE_STATS: MemberKnowledgeStats = {
  score10: 0,
  bestScore10: 0,
  totalAnswered: 0,
  totalCorrect: 0,
  weightedPoints: 0,
  weightedPossible: 0,
  currentStreak: 0,
  bestStreak: 0,
  trapsMastered: 0,
  updatedAt: 0,
  subjects: emptySubjectsMap(),
  evaluatedSubjectsCount: 0,
  answeredMonth: getQuizMonthKey(),
  answeredIdsThisMonth: [],
  tabSwitchCount: 0,
  fastCorrectCount: 0,
  recentAnswers: [],
};

export function difficultyWeight(d: QuizDifficulty): number {
  if (d === "trap") return 2.5;
  if (d === "hard") return 2.2;
  if (d === "medium") return 1.5;
  return 1.0;
}

export function knowledgeRankTitle(score10: number): string {
  if (score10 >= 9.5) return "Grand Prêtre de l'Œuvre";
  if (score10 >= 8.5) return "Kaiōshin Suprême";
  if (score10 >= 7.5) return "Maître Kaiō";
  if (score10 >= 6.0) return "Guerrier Z Confirmé";
  if (score10 >= 4.0) return "Disciple de Kame Sennin";
  if (score10 > 0) return "Novice du Mont Paozu";
  return "Non classé";
}

/**
 * Per-subject 1.0–10.0 rating with strict Bayesian prior so reaching 9.5–10/10
 * in a matière requires sustained high accuracy across many questions.
 */
export function computeSubjectScore10(stats: {
  answered: number;
  weightedPoints: number;
  weightedPossible: number;
}): number {
  if (stats.answered <= 0 || stats.weightedPossible <= 0) return 0;
  const priorPts = 3.5;
  const priorPoss = 10.0;
  const ratio = (stats.weightedPoints + priorPts) / (stats.weightedPossible + priorPoss);
  const raw = 1 + ratio * 9;
  const clamped = Math.max(1, Math.min(10, raw));
  return Math.round(clamped * 10) / 10;
}

/**
 * Global 1.0–10.0 knowledge average across ALL 9 matières.
 * Every unevaluated matière counts as 0/10 in the 9-subject average so a player
 * who has not been tested on the other matières gets a correspondingly lower general score
 * (e.g. 1 perfect matière = ~1.1/10, 5 perfect matières = ~5.5/10, all 9 = up to 10.0/10).
 */
export function computeKnowledgeScore10(stats: {
  totalAnswered: number;
  weightedPoints: number;
  weightedPossible: number;
  subjects?: Record<QuizSubject, SubjectKnowledgeStats>;
}): number {
  if (stats.totalAnswered <= 0) return 0;
  if (stats.subjects) {
    const activeCount = QUIZ_SUBJECT_IDS.filter((s) => {
      const st = stats.subjects![s];
      return st && st.answered > 0 && st.score10 > 0;
    }).length;
    if (activeCount > 0) {
      const totalAcrossAllSubjects = QUIZ_SUBJECT_IDS.reduce((acc, s) => {
        const st = stats.subjects![s];
        return acc + (st && st.answered > 0 && st.score10 > 0 ? st.score10 : 0);
      }, 0);
      const meanOverAll9 = totalAcrossAllSubjects / QUIZ_SUBJECT_IDS.length;
      const clamped = Math.max(1, Math.min(10, meanOverAll9));
      return Math.round(clamped * 10) / 10;
    }
  }
  // Legacy fallback for historical records without subject breakdown
  if (stats.weightedPossible <= 0) return 0;
  const priorPts = 12.0;
  const priorPoss = 30.0;
  const ratio = (stats.weightedPoints + priorPts) / (stats.weightedPossible + priorPoss);
  const raw = 1 + ratio * 9;
  return Math.round(Math.max(1, Math.min(10, raw)) * 10) / 10;
}

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows: unknown }).rows)
  ) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

function parsePrefs(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return p && typeof p === "object" ? (p as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function parseKnowledgeStats(raw: unknown): MemberKnowledgeStats {
  const currentMonth = getQuizMonthKey();
  if (!raw || typeof raw !== "object") {
    return {
      ...EMPTY_KNOWLEDGE_STATS,
      subjects: emptySubjectsMap(),
      answeredMonth: currentMonth,
      answeredIdsThisMonth: [],
    };
  }
  const r = raw as Record<string, unknown>;
  const totalAnswered = Math.max(0, Math.trunc(num(r.totalAnswered, 0)));
  const totalCorrect = Math.max(0, Math.min(totalAnswered, Math.trunc(num(r.totalCorrect, 0))));
  const weightedPoints = Math.max(0, num(r.weightedPoints, 0));
  const weightedPossible = Math.max(0, num(r.weightedPossible, 0));

  const subjects = emptySubjectsMap();
  const rawSubjects =
    r.subjects && typeof r.subjects === "object" ? (r.subjects as Record<string, unknown>) : {};
  let evaluatedSubjectsCount = 0;
  for (const s of QUIZ_SUBJECT_IDS) {
    const rs =
      rawSubjects[s] && typeof rawSubjects[s] === "object"
        ? (rawSubjects[s] as Record<string, unknown>)
        : null;
    if (rs) {
      const answered = Math.max(0, Math.trunc(num(rs.answered, 0)));
      const correct = Math.max(0, Math.min(answered, Math.trunc(num(rs.correct, 0))));
      const wp = Math.max(0, num(rs.weightedPoints, 0));
      const wposs = Math.max(0, num(rs.weightedPossible, 0));
      const s10 = answered > 0 ? computeSubjectScore10({ answered, weightedPoints: wp, weightedPossible: wposs }) : 0;
      subjects[s] = { answered, correct, weightedPoints: wp, weightedPossible: wposs, score10: s10 };
      if (answered > 0) evaluatedSubjectsCount++;
    }
  }

  const storedMonth = typeof r.answeredMonth === "string" ? r.answeredMonth : "";
  const answeredIdsThisMonth =
    storedMonth === currentMonth && Array.isArray(r.answeredIdsThisMonth)
      ? Array.from(new Set(r.answeredIdsThisMonth.filter((x): x is string => typeof x === "string")))
      : [];

  const score10 =
    totalAnswered > 0
      ? computeKnowledgeScore10({ totalAnswered, weightedPoints, weightedPossible, subjects })
      : 0;

  const recentAnswers: QuizAnswerAuditEntry[] = Array.isArray(r.recentAnswers)
    ? r.recentAnswers
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
        .slice(0, 150)
        .map((x) => ({
          qid: String(x.qid ?? ""),
          subject: (QUIZ_SUBJECT_IDS as readonly string[]).includes(String(x.subject))
            ? (String(x.subject) as QuizSubject)
            : "dbz",
          difficulty:
            x.difficulty === "easy" ||
            x.difficulty === "medium" ||
            x.difficulty === "hard" ||
            x.difficulty === "trap"
              ? x.difficulty
              : "medium",
          correct: Boolean(x.correct),
          selectedIndex: Math.trunc(num(x.selectedIndex, -1)),
          correctIndex: Math.trunc(num(x.correctIndex, 0)),
          responseTimeMs: Math.max(0, Math.trunc(num(x.responseTimeMs, 0))),
          timeLimitSec: Math.max(5, Math.trunc(num(x.timeLimitSec, 12))),
          timedOut: Boolean(x.timedOut),
          tabSwitched: Boolean(x.tabSwitched),
          answeredAt: Math.max(0, Math.trunc(num(x.answeredAt, 0))),
        }))
        .filter((x) => x.qid.length > 0)
    : [];

  return {
    score10: Math.round(score10 * 10) / 10,
    bestScore10: Math.round(Math.max(score10, num(r.bestScore10, 0)) * 10) / 10,
    totalAnswered,
    totalCorrect,
    weightedPoints,
    weightedPossible,
    currentStreak: Math.max(0, Math.trunc(num(r.currentStreak, 0))),
    bestStreak: Math.max(0, Math.trunc(num(r.bestStreak, 0))),
    trapsMastered: Math.max(0, Math.trunc(num(r.trapsMastered, 0))),
    updatedAt: Math.max(0, Math.trunc(num(r.updatedAt, 0))),
    subjects,
    evaluatedSubjectsCount,
    answeredMonth: currentMonth,
    answeredIdsThisMonth,
    tabSwitchCount: Math.max(0, Math.trunc(num(r.tabSwitchCount, 0))),
    fastCorrectCount: Math.max(0, Math.trunc(num(r.fastCorrectCount, 0))),
    recentAnswers,
  };
}

/**
 * Automatic anti-cheat heuristic engine evaluating timing anomalies, tab switches,
 * robotic response consistency, and inhuman speed-accuracy combinations.
 */
export function evaluateQuizSuspicion(stats: MemberKnowledgeStats): QuizSuspicionReport {
  const answers = stats.recentAnswers ?? [];
  const timed = answers.filter((a) => a.responseTimeMs > 0 && !a.timedOut);
  const correctTimed = timed.filter((a) => a.correct);

  const avgResponseMs =
    timed.length > 0
      ? Math.round(timed.reduce((sum, a) => sum + a.responseTimeMs, 0) / timed.length)
      : null;
  const minResponseMs =
    correctTimed.length > 0
      ? Math.min(...correctTimed.map((a) => a.responseTimeMs))
      : timed.length > 0
        ? Math.min(...timed.map((a) => a.responseTimeMs))
        : null;

  const fastFromLog = correctTimed.filter((a) => a.responseTimeMs < 1200).length;
  const fastCorrectCount = Math.max(stats.fastCorrectCount ?? 0, fastFromLog);
  const tabSwitchCount = Math.max(
    stats.tabSwitchCount ?? 0,
    answers.filter((a) => a.tabSwitched).length,
  );

  let score = 0;
  const reasons: string[] = [];

  // 1. Inhumanly fast correct answers (< 1.2s)
  if (fastCorrectCount >= 3) {
    score += 45;
    reasons.push(`${fastCorrectCount} bonnes réponses en moins de 1,2s (vitesse anormale / script)`);
  } else if (fastCorrectCount >= 1) {
    score += 15;
    reasons.push(`${fastCorrectCount} bonne(s) réponse(s) très rapide(s) (< 1,2s)`);
  }

  // 2. Repeated tab switches (external search attempts)
  if (tabSwitchCount >= 5) {
    score += 40;
    reasons.push(`${tabSwitchCount} changements d'onglet détectés pendant les questions`);
  } else if (tabSwitchCount >= 2) {
    score += 20;
    reasons.push(`${tabSwitchCount} changements d'onglet détectés`);
  }

  // 3. Superhuman speed + high accuracy over a meaningful sample
  const accuracy = stats.totalAnswered > 0 ? stats.totalCorrect / stats.totalAnswered : 0;
  if (timed.length >= 10 && accuracy >= 0.9 && avgResponseMs !== null && avgResponseMs < 2200) {
    score += 40;
    reasons.push(
      `Précision ${Math.round(accuracy * 100)}% avec temps moyen ${(avgResponseMs / 1000).toFixed(2)}s sur ${timed.length} réponses`,
    );
  }

  // 4. Robotic timing consistency (very low std dev across >= 8 correct answers)
  if (correctTimed.length >= 8) {
    const mean =
      correctTimed.reduce((sum, a) => sum + a.responseTimeMs, 0) / correctTimed.length;
    const variance =
      correctTimed.reduce((sum, a) => sum + (a.responseTimeMs - mean) ** 2, 0) /
      correctTimed.length;
    const stdDev = Math.sqrt(variance);
    if (stdDev < 220) {
      score += 35;
      reasons.push(
        `Temps de réponse anormalement réguliers (écart-type ${Math.round(stdDev)}ms sur ${correctTimed.length} bonnes réponses)`,
      );
    }
  }

  // 5. Burst rate: >= 8 consecutive logged answers submitted < 1.8s apart on average
  if (answers.length >= 8) {
    const sorted = [...answers].sort((a, b) => b.answeredAt - a.answeredAt).slice(0, 8);
    const spanMs = sorted[0]!.answeredAt - sorted[sorted.length - 1]!.answeredAt;
    if (spanMs > 0 && spanMs / 7 < 1800) {
      score += 35;
      reasons.push(`Enchaînement en rafale (8 réponses en ${(spanMs / 1000).toFixed(1)}s)`);
    }
  }

  const clampedScore = Math.min(100, score);
  const level: QuizSuspicionLevel =
    clampedScore >= 60
      ? "critical"
      : clampedScore >= 35
        ? "suspect"
        : clampedScore >= 15
          ? "watch"
          : "none";

  return {
    level,
    score: clampedScore,
    reasons,
    avgResponseMs,
    minResponseMs,
    fastCorrectCount,
    tabSwitchCount,
    loggedAnswersCount: answers.length,
  };
}

// ── Anti-Cheat HMAC Token (Web Crypto, Workers-safe) ────────────────────────
function getQuizSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.BETTER_AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    "dbfr-shenron-quiz-anticheat-v1"
  );
}

async function hmacHex(payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getQuizSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signQuizToken(data: {
  qid: string;
  uid: string;
  iat: number;
  exp: number;
}): Promise<string> {
  const raw = `${data.qid}|${data.uid}|${data.iat}|${data.exp}`;
  const sig = await hmacHex(raw);
  return `${raw}|${sig}`;
}

export async function verifyQuizToken(
  token: string,
  expectedUid: string,
): Promise<{ valid: boolean; qid?: string; exp?: number; iat?: number }> {
  const parts = token.split("|");
  if (parts.length !== 5) return { valid: false };
  const [qid, uid, iatStr, expStr, sig] = parts;
  if (!qid || !uid || !iatStr || !expStr || !sig) return { valid: false };
  if (uid !== expectedUid) return { valid: false };
  const expectedSig = await hmacHex(`${qid}|${uid}|${iatStr}|${expStr}`);
  if (expectedSig !== sig) return { valid: false };
  return { valid: true, qid, iat: Number(iatStr), exp: Number(expStr) };
}

export function getQuizPool(
  difficulty: QuizDifficulty | "mixed",
  subject: QuizSubject | "all" = "all",
): readonly QuizQuestion[] {
  return KNOWLEDGE_QUIZ_BANK.filter((q) => {
    if (difficulty !== "mixed" && q.difficulty !== difficulty) return false;
    if (subject !== "all") {
      if (resolveQuestionSubject(q) !== subject) return false;
      // Exclude series/collection-identification questions when filtering a single subject
      // so the selected matière never gives away the answer.
      if (isGeneralOnlyQuestion(q)) return false;
    }
    return true;
  });
}

/**
 * Picks a fresh unanswered question for the given difficulty + subject.
 * Returns `null` when every question in the pool has already been answered this month
 * (strict monthly non-repetition & exhaustion stop).
 */
export function pickNextQuizQuestion(
  difficulty: QuizDifficulty | "mixed",
  excludeIds: readonly string[],
  subject: QuizSubject | "all" = "all",
): QuizQuestion | null {
  const pool = getQuizPool(difficulty, subject);
  if (pool.length === 0) return null;
  const excl = new Set(excludeIds);
  const fresh = pool.filter((q) => !excl.has(q.id));
  if (fresh.length === 0) return null;
  const idx = Math.floor(Math.random() * fresh.length);
  return fresh[idx] ?? null;
}

export async function readMemberKnowledgeRating(discordId: string): Promise<MemberKnowledgeStats> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  const prefs = parsePrefs(rows[0]?.prefs);
  return parseKnowledgeStats(prefs.knowledgeQuiz);
}

export async function recordQuizAnswer(
  discordId: string,
  question: QuizQuestion,
  isCorrect: boolean,
  auditMeta?: {
    selectedIndex: number;
    responseTimeMs: number;
    timedOut: boolean;
    tabSwitched: boolean;
  },
): Promise<MemberKnowledgeStats> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  const existing = parsePrefs(rows[0]?.prefs);
  const prev = parseKnowledgeStats(existing.knowledgeQuiz);
  const currentMonth = getQuizMonthKey();

  // Prevent re-answering the exact same question twice within the same month
  if (prev.answeredIdsThisMonth.includes(question.id)) {
    return prev;
  }

  const w = difficultyWeight(question.difficulty);
  const subj = resolveQuestionSubject(question);
  const prevSubj = prev.subjects[subj] ?? emptySubjectStats();

  const nextSubjAnswered = prevSubj.answered + 1;
  const nextSubjCorrect = prevSubj.correct + (isCorrect ? 1 : 0);
  const nextSubjWPoss = Math.round((prevSubj.weightedPossible + w) * 100) / 100;
  const nextSubjWPts = Math.round((prevSubj.weightedPoints + (isCorrect ? w : 0)) * 100) / 100;
  const nextSubjScore10 = computeSubjectScore10({
    answered: nextSubjAnswered,
    weightedPoints: nextSubjWPts,
    weightedPossible: nextSubjWPoss,
  });

  const subjects: Record<QuizSubject, SubjectKnowledgeStats> = {
    ...prev.subjects,
    [subj]: {
      answered: nextSubjAnswered,
      correct: nextSubjCorrect,
      weightedPoints: nextSubjWPts,
      weightedPossible: nextSubjWPoss,
      score10: nextSubjScore10,
    },
  };
  const evaluatedSubjectsCount = QUIZ_SUBJECT_IDS.filter((s) => subjects[s].answered > 0).length;

  const totalAnswered = prev.totalAnswered + 1;
  const totalCorrect = prev.totalCorrect + (isCorrect ? 1 : 0);
  const weightedPossible = Math.round((prev.weightedPossible + w) * 100) / 100;
  const weightedPoints = Math.round((prev.weightedPoints + (isCorrect ? w : 0)) * 100) / 100;
  const currentStreak = isCorrect ? prev.currentStreak + 1 : 0;
  const bestStreak = Math.max(prev.bestStreak, currentStreak);
  const trapsMastered = prev.trapsMastered + (isCorrect && question.difficulty === "trap" ? 1 : 0);
  const score10 = computeKnowledgeScore10({
    totalAnswered,
    weightedPoints,
    weightedPossible,
    subjects,
  });
  const bestScore10 = Math.max(prev.bestScore10, score10);
  const answeredIdsThisMonth = [...prev.answeredIdsThisMonth, question.id];

  const nowTs = Date.now();
  const responseTimeMs = Math.max(0, Math.trunc(auditMeta?.responseTimeMs ?? 0));
  const tabSwitched = Boolean(auditMeta?.tabSwitched);
  const timedOut = Boolean(auditMeta?.timedOut);
  const auditEntry: QuizAnswerAuditEntry = {
    qid: question.id,
    subject: subj,
    difficulty: question.difficulty,
    correct: isCorrect,
    selectedIndex: auditMeta?.selectedIndex ?? -1,
    correctIndex: question.correctIndex,
    responseTimeMs,
    timeLimitSec: question.timeLimitSec,
    timedOut,
    tabSwitched,
    answeredAt: nowTs,
  };
  const recentAnswers = [auditEntry, ...prev.recentAnswers].slice(0, 150);
  const tabSwitchCount = prev.tabSwitchCount + (tabSwitched ? 1 : 0);
  const fastCorrectCount =
    prev.fastCorrectCount + (isCorrect && responseTimeMs > 0 && responseTimeMs < 1200 ? 1 : 0);

  const next: MemberKnowledgeStats = {
    score10,
    bestScore10,
    totalAnswered,
    totalCorrect,
    weightedPoints,
    weightedPossible,
    currentStreak,
    bestStreak,
    trapsMastered,
    updatedAt: nowTs,
    subjects,
    evaluatedSubjectsCount,
    answeredMonth: currentMonth,
    answeredIdsThisMonth,
    tabSwitchCount,
    fastCorrectCount,
    recentAnswers,
  };

  const payload = JSON.stringify({ ...existing, knowledgeQuiz: next });
  const newId = `kq_${discordId}_${nowTs.toString(36)}`;
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${newId}, ${identity}, ${discordId}, ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);

  return next;
}

export interface QuizAuditPlayerRow {
  discordId: string;
  username: string;
  avatarUrl: string;
  score10: number;
  accuracyPct: number;
  totalAnswered: number;
  totalCorrect: number;
  bestStreak: number;
  evaluatedSubjectsCount: number;
  rankTitle: string;
  updatedAt: number;
  suspicion: QuizSuspicionReport;
}

export interface QuizAuditDetailedAnswer extends QuizAnswerAuditEntry {
  question: string;
  category: string;
  selectedOption: string | null;
  correctOption: string;
  source: string;
}

export async function readQuizAuditOverview(limit = 150): Promise<{
  summary: {
    totalPlayers: number;
    flaggedCount: number;
    criticalCount: number;
    suspectCount: number;
    watchCount: number;
    totalAnswersLogged: number;
  };
  players: QuizAuditPlayerRow[];
}> {
  const rows = toRows<{
    discord_id: string;
    prefs: unknown;
    username?: string | null;
    global_name?: string | null;
    nickname?: string | null;
    avatar_hash?: string | null;
  }>(
    await db
      .execute(sql`
        SELECT
          SUBSTRING(p.identity FROM 3) AS discord_id,
          p.prefs,
          m.username,
          m.global_name,
          m.nickname,
          m.avatar_hash
        FROM public.user_preferences p
        LEFT JOIN bot.discord_members m ON m.user_id = SUBSTRING(p.identity FROM 3)
        WHERE p.identity LIKE 'd:%'
          AND p.prefs ? 'knowledgeQuiz'
          AND COALESCE((p.prefs->'knowledgeQuiz'->>'totalAnswered')::int, 0) > 0
        LIMIT ${limit}
      `)
      .catch(() => []),
  );

  let criticalCount = 0;
  let suspectCount = 0;
  let watchCount = 0;
  let totalAnswersLogged = 0;

  const players: QuizAuditPlayerRow[] = rows.map((r) => {
    const prefs = parsePrefs(r.prefs);
    const st = parseKnowledgeStats(prefs.knowledgeQuiz);
    const suspicion = evaluateQuizSuspicion(st);
    totalAnswersLogged += st.recentAnswers.length;
    if (suspicion.level === "critical") criticalCount++;
    else if (suspicion.level === "suspect") suspectCount++;
    else if (suspicion.level === "watch") watchCount++;

    const username =
      r.nickname?.trim() ||
      r.global_name?.trim() ||
      r.username?.trim() ||
      `Guerrier #${r.discord_id.slice(-4)}`;
    const avatarUrl = r.avatar_hash
      ? `https://cdn.discordapp.com/avatars/${r.discord_id}/${r.avatar_hash}.png?size=128`
      : (discordDefaultAvatarUrl(r.discord_id) ?? "https://cdn.discordapp.com/embed/avatars/0.png");
    const accuracyPct =
      st.totalAnswered > 0 ? Math.round((st.totalCorrect / st.totalAnswered) * 100) : 0;

    return {
      discordId: r.discord_id,
      username,
      avatarUrl,
      score10: st.score10,
      accuracyPct,
      totalAnswered: st.totalAnswered,
      totalCorrect: st.totalCorrect,
      bestStreak: st.bestStreak,
      evaluatedSubjectsCount: st.evaluatedSubjectsCount,
      rankTitle: knowledgeRankTitle(st.score10),
      updatedAt: st.updatedAt,
      suspicion,
    };
  });

  players.sort((a, b) => {
    if (b.suspicion.score !== a.suspicion.score) return b.suspicion.score - a.suspicion.score;
    if (b.score10 !== a.score10) return b.score10 - a.score10;
    return b.totalAnswered - a.totalAnswered;
  });

  return {
    summary: {
      totalPlayers: players.length,
      flaggedCount: criticalCount + suspectCount,
      criticalCount,
      suspectCount,
      watchCount,
      totalAnswersLogged,
    },
    players,
  };
}

export async function readQuizPlayerInspection(discordId: string): Promise<{
  discordId: string;
  username: string;
  avatarUrl: string;
  stats: MemberKnowledgeStats;
  rankTitle: string;
  suspicion: QuizSuspicionReport;
  answers: QuizAuditDetailedAnswer[];
} | null> {
  const identity = `d:${discordId}`;
  const rows = toRows<{
    prefs: unknown;
    username?: string | null;
    global_name?: string | null;
    nickname?: string | null;
    avatar_hash?: string | null;
  }>(
    await db
      .execute(sql`
        SELECT
          p.prefs,
          m.username,
          m.global_name,
          m.nickname,
          m.avatar_hash
        FROM public.user_preferences p
        LEFT JOIN bot.discord_members m ON m.user_id = ${discordId}
        WHERE p.identity = ${identity}
        LIMIT 1
      `)
      .catch(() => []),
  );
  if (!rows[0]) return null;
  const prefs = parsePrefs(rows[0].prefs);
  const stats = parseKnowledgeStats(prefs.knowledgeQuiz);
  const suspicion = evaluateQuizSuspicion(stats);
  const username =
    rows[0].nickname?.trim() ||
    rows[0].global_name?.trim() ||
    rows[0].username?.trim() ||
    `Guerrier #${discordId.slice(-4)}`;
  const avatarUrl = rows[0].avatar_hash
    ? `https://cdn.discordapp.com/avatars/${discordId}/${rows[0].avatar_hash}.png?size=128`
    : (discordDefaultAvatarUrl(discordId) ?? "https://cdn.discordapp.com/embed/avatars/0.png");

  const answers: QuizAuditDetailedAnswer[] = stats.recentAnswers.map((a) => {
    const q = KNOWLEDGE_QUIZ_MAP[a.qid];
    return {
      ...a,
      question: q?.question ?? `Question ${a.qid}`,
      category: q?.category ?? "Archive",
      selectedOption:
        q && a.selectedIndex >= 0 && a.selectedIndex <= 3
          ? (q.options[a.selectedIndex] ?? null)
          : null,
      correctOption: q?.options[q.correctIndex] ?? "—",
      source: q?.source ?? "—",
    };
  });

  return {
    discordId,
    username,
    avatarUrl,
    stats,
    rankTitle: knowledgeRankTitle(stats.score10),
    suspicion,
    answers,
  };
}

export async function resetMemberQuizStats(discordId: string): Promise<boolean> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  if (!rows[0]) return false;
  const existing = parsePrefs(rows[0].prefs);
  delete existing.knowledgeQuiz;
  const payload = JSON.stringify(existing);
  await db.execute(sql`
    UPDATE public.user_preferences
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
    WHERE identity = ${identity}
  `);
  return true;
}

export async function readKnowledgeLeaderboard(
  limit = 30,
  subject: QuizSubject | "all" = "all",
): Promise<KnowledgeLeaderboardEntry[]> {
  const rows = toRows<{
    discord_id: string;
    prefs: unknown;
    race?: string | null;
    username?: string | null;
    global_name?: string | null;
    nickname?: string | null;
    avatar_hash?: string | null;
  }>(
    await db
      .execute(sql`
        SELECT
          SUBSTRING(p.identity FROM 3) AS discord_id,
          p.prefs,
          u.race,
          m.username,
          m.global_name,
          m.nickname,
          m.avatar_hash
        FROM public.user_preferences p
        LEFT JOIN bot.users u ON u.id = SUBSTRING(p.identity FROM 3)
        LEFT JOIN bot.discord_members m ON m.user_id = SUBSTRING(p.identity FROM 3)
        WHERE p.identity LIKE 'd:%'
          AND p.prefs ? 'knowledgeQuiz'
          AND COALESCE((p.prefs->'knowledgeQuiz'->>'totalAnswered')::int, 0) > 0
        LIMIT 250
      `)
      .catch(() => []),
  );

  const mapped = rows
    .map((r) => {
      const prefs = parsePrefs(r.prefs);
      const st = parseKnowledgeStats(prefs.knowledgeQuiz);
      const username =
        r.nickname?.trim() ||
        r.global_name?.trim() ||
        r.username?.trim() ||
        `Guerrier #${r.discord_id.slice(-4)}`;
      const avatarUrl = r.avatar_hash
        ? `https://cdn.discordapp.com/avatars/${r.discord_id}/${r.avatar_hash}.png?size=128`
        : (discordDefaultAvatarUrl(r.discord_id) ?? "https://cdn.discordapp.com/embed/avatars/0.png");
      const accuracyPct =
        st.totalAnswered > 0 ? Math.round((st.totalCorrect / st.totalAnswered) * 100) : 0;
      const subjectScores: Partial<Record<QuizSubject, number>> = {};
      for (const s of QUIZ_SUBJECT_IDS) {
        if (st.subjects[s].answered > 0) subjectScores[s] = st.subjects[s].score10;
      }
      const subjStat = subject !== "all" ? st.subjects[subject] : null;
      return {
        discordId: r.discord_id,
        username,
        avatarUrl,
        race: r.race ?? null,
        score10: st.score10,
        subjectScore10: subjStat ? subjStat.score10 : undefined,
        subjectAnswered: subjStat ? subjStat.answered : undefined,
        subjectCorrect: subjStat ? subjStat.correct : undefined,
        accuracyPct:
          subjStat && subjStat.answered > 0
            ? Math.round((subjStat.correct / subjStat.answered) * 100)
            : accuracyPct,
        totalAnswered: st.totalAnswered,
        totalCorrect: st.totalCorrect,
        bestStreak: st.bestStreak,
        trapsMastered: st.trapsMastered,
        evaluatedSubjectsCount: st.evaluatedSubjectsCount,
        rankTitle: knowledgeRankTitle(subjStat ? subjStat.score10 : st.score10),
        subjectScores,
      };
    })
    .filter((entry) => (subject === "all" ? entry.totalAnswered > 0 : (entry.subjectAnswered ?? 0) > 0));

  mapped.sort((a, b) => {
    const sa = subject === "all" ? a.score10 : (a.subjectScore10 ?? 0);
    const sb = subject === "all" ? b.score10 : (b.subjectScore10 ?? 0);
    if (sb !== sa) return sb - sa;
    const ca = subject === "all" ? a.totalCorrect : (a.subjectCorrect ?? 0);
    const cb = subject === "all" ? b.totalCorrect : (b.subjectCorrect ?? 0);
    if (cb !== ca) return cb - ca;
    return b.bestStreak - a.bestStreak;
  });

  return mapped.slice(0, limit);
}

export {
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_MAP,
  KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
  QUIZ_SUBJECTS,
  QUIZ_SUBJECT_IDS,
  resolveQuestionSubject,
};
