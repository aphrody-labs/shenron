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
  promptChars?: number;
  timedOut: boolean;
  tabSwitched: boolean;
  abandoned?: boolean;
  answeredAt: number;
}

export interface PendingQuizQuestion {
  qid: string;
  issuedAt: number;
  exp: number;
}

export type QuizSuspicionLevel = "none" | "watch" | "suspect" | "critical";
export type QuizReliabilityTier = "provisional" | "confirmed" | "certified";
export type QuizAdminVerdict = "cleared" | "disqualified" | null;

export interface QuizSuspicionReport {
  level: QuizSuspicionLevel;
  score: number; // 0 to 100
  quarantined: boolean;
  reasons: string[];
  avgResponseMs: number | null;
  minResponseMs: number | null;
  fastCorrectCount: number;
  tabSwitchCount: number;
  abandonedCount: number;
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
  // Season (monthly) stats
  seasonAnswered: number;
  seasonCorrect: number;
  seasonWeightedPoints: number;
  seasonWeightedPossible: number;
  seasonScore10: number;
  // Certified monthly 30-question exam badge
  certifiedExamMonth: string | null;
  certifiedExamScore10: number | null;
  // Server-side anti-cheat telemetry
  pendingQuestion: PendingQuizQuestion | null;
  tabSwitchCount: number;
  fastCorrectCount: number;
  abandonedCount: number;
  adminVerdict: QuizAdminVerdict;
  recentAnswers: QuizAnswerAuditEntry[];
}

export interface KnowledgeLeaderboardEntry {
  discordId: string;
  username: string;
  avatarUrl: string;
  race: string | null;
  score10: number;
  seasonScore10: number;
  subjectScore10?: number;
  subjectAnswered?: number;
  subjectCorrect?: number;
  accuracyPct: number;
  totalAnswered: number;
  totalCorrect: number;
  seasonAnswered: number;
  seasonCorrect: number;
  bestStreak: number;
  trapsMastered: number;
  evaluatedSubjectsCount: number;
  reliabilityTier: QuizReliabilityTier;
  certifiedExamScore10: number | null;
  avgResponseMs: number | null;
  rankTitle: string;
  subjectScores: Partial<Record<QuizSubject, number>>;
}

export interface QuizQuestionReport {
  id: string;
  qid: string;
  reason: "factual" | "ambiguous" | "typo" | "duplicate";
  note: string;
  reporterId: string;
  createdAt: number;
}

export interface QuizGlobalTelemetry {
  disabledIds: string[];
  reports: QuizQuestionReport[];
  questionStats: Record<string, { answered: number; correct: number }>;
}

const TELEMETRY_IDENTITY = "sys:quiz_global_telemetry";

export function getQuizMonthKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? String(date.getUTCFullYear());
  const m =
    parts.find((p) => p.type === "month")?.value ?? String(date.getUTCMonth() + 1).padStart(2, "0");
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

/**
 * Dynamic server-side reading-time deadline: short enough to block external
 * search/AI lookups, fair for longer French dialogue or lore prompts.
 */
export function computeDynamicTimeLimitSec(q: QuizQuestion): number {
  const chars = q.question.length + q.options.reduce((s, o) => s + o.length, 0);
  const base = 7 + Math.round(chars / 45);
  const maxForDiff = q.difficulty === "hard" ? 12 : q.difficulty === "trap" ? 13 : 15;
  return Math.max(9, Math.min(maxForDiff, base));
}

export function computeReliabilityTier(
  totalAnswered: number,
  evaluatedSubjectsCount: number,
): QuizReliabilityTier {
  if (totalAnswered >= 120 && evaluatedSubjectsCount >= 7) return "certified";
  if (totalAnswered >= 30 && evaluatedSubjectsCount >= 4) return "confirmed";
  return "provisional";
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
  seasonAnswered: 0,
  seasonCorrect: 0,
  seasonWeightedPoints: 0,
  seasonWeightedPossible: 0,
  seasonScore10: 0,
  certifiedExamMonth: null,
  certifiedExamScore10: null,
  pendingQuestion: null,
  tabSwitchCount: 0,
  fastCorrectCount: 0,
  abandonedCount: 0,
  adminVerdict: null,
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
      recentAnswers: [],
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
      const s10 =
        answered > 0
          ? computeSubjectScore10({ answered, weightedPoints: wp, weightedPossible: wposs })
          : 0;
      subjects[s] = {
        answered,
        correct,
        weightedPoints: wp,
        weightedPossible: wposs,
        score10: s10,
      };
      if (answered > 0) evaluatedSubjectsCount++;
    }
  }

  const storedMonth = typeof r.answeredMonth === "string" ? r.answeredMonth : "";
  const isSameMonth = storedMonth === currentMonth;
  const answeredIdsThisMonth =
    isSameMonth && Array.isArray(r.answeredIdsThisMonth)
      ? Array.from(
          new Set(r.answeredIdsThisMonth.filter((x): x is string => typeof x === "string")),
        )
      : [];

  const seasonAnswered = isSameMonth ? Math.max(0, Math.trunc(num(r.seasonAnswered, 0))) : 0;
  const seasonCorrect = isSameMonth
    ? Math.max(0, Math.min(seasonAnswered, Math.trunc(num(r.seasonCorrect, 0))))
    : 0;
  const seasonWeightedPoints = isSameMonth ? Math.max(0, num(r.seasonWeightedPoints, 0)) : 0;
  const seasonWeightedPossible = isSameMonth ? Math.max(0, num(r.seasonWeightedPossible, 0)) : 0;
  const seasonScore10 =
    seasonAnswered > 0
      ? computeSubjectScore10({
          answered: seasonAnswered,
          weightedPoints: seasonWeightedPoints,
          weightedPossible: seasonWeightedPossible,
        })
      : 0;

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
          difficulty: (x.difficulty === "easy" ||
          x.difficulty === "medium" ||
          x.difficulty === "hard" ||
          x.difficulty === "trap"
            ? x.difficulty
            : "medium") as QuizDifficulty,
          correct: Boolean(x.correct),
          selectedIndex: Math.trunc(num(x.selectedIndex, -1)),
          correctIndex: Math.trunc(num(x.correctIndex, 0)),
          responseTimeMs: Math.max(0, Math.trunc(num(x.responseTimeMs, 0))),
          timeLimitSec: Math.max(5, Math.trunc(num(x.timeLimitSec, 12))),
          promptChars: num(x.promptChars, 0) > 0 ? Math.trunc(num(x.promptChars, 0)) : undefined,
          timedOut: Boolean(x.timedOut),
          tabSwitched: Boolean(x.tabSwitched),
          abandoned: Boolean(x.abandoned),
          answeredAt: Math.max(0, Math.trunc(num(x.answeredAt, 0))),
        }))
        .filter((x) => x.qid.length > 0)
    : [];

  const rawPending =
    r.pendingQuestion && typeof r.pendingQuestion === "object"
      ? (r.pendingQuestion as Record<string, unknown>)
      : null;
  const pendingQuestion: PendingQuizQuestion | null =
    rawPending && typeof rawPending.qid === "string" && rawPending.qid.length > 0
      ? {
          qid: rawPending.qid,
          issuedAt: Math.max(0, Math.trunc(num(rawPending.issuedAt, 0))),
          exp: Math.max(0, Math.trunc(num(rawPending.exp, 0))),
        }
      : null;

  const adminVerdict: QuizAdminVerdict =
    r.adminVerdict === "cleared" || r.adminVerdict === "disqualified" ? r.adminVerdict : null;

  const certifiedExamMonth = typeof r.certifiedExamMonth === "string" ? r.certifiedExamMonth : null;
  const certifiedExamScore10 =
    certifiedExamMonth === currentMonth && num(r.certifiedExamScore10, 0) > 0
      ? Math.round(num(r.certifiedExamScore10, 0) * 10) / 10
      : null;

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
    seasonAnswered,
    seasonCorrect,
    seasonWeightedPoints,
    seasonWeightedPossible,
    seasonScore10,
    certifiedExamMonth: certifiedExamMonth === currentMonth ? certifiedExamMonth : null,
    certifiedExamScore10,
    pendingQuestion,
    tabSwitchCount: Math.max(0, Math.trunc(num(r.tabSwitchCount, 0))),
    fastCorrectCount: Math.max(0, Math.trunc(num(r.fastCorrectCount, 0))),
    abandonedCount: Math.max(0, Math.trunc(num(r.abandonedCount, 0))),
    adminVerdict,
    recentAnswers,
  };
}

/**
 * Automatic anti-cheat heuristic engine evaluating timing anomalies, tab/focus switches,
 * F5/skip abandonments, reading-speed ratio, robotic consistency, and burst rates.
 */
export function evaluateQuizSuspicion(stats: MemberKnowledgeStats): QuizSuspicionReport {
  const answers = stats.recentAnswers ?? [];
  const timed = answers.filter((a) => a.responseTimeMs > 0 && !a.timedOut && !a.abandoned);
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
  const abandonedCount = Math.max(
    stats.abandonedCount ?? 0,
    answers.filter((a) => a.abandoned).length,
  );

  let score = 0;
  const reasons: string[] = [];

  // 1. Inhumanly fast correct answers (< 1.2s)
  if (fastCorrectCount >= 3) {
    score += 45;
    reasons.push(
      `${fastCorrectCount} bonnes réponses en moins de 1,2s (vitesse anormale / script)`,
    );
  } else if (fastCorrectCount >= 1) {
    score += 15;
    reasons.push(`${fastCorrectCount} bonne(s) réponse(s) très rapide(s) (< 1,2s)`);
  }

  // 2. Repeated tab switches or window focus losses
  if (tabSwitchCount >= 5) {
    score += 40;
    reasons.push(`${tabSwitchCount} sorties d'onglet/fenêtre détectées pendant les questions`);
  } else if (tabSwitchCount >= 2) {
    score += 20;
    reasons.push(`${tabSwitchCount} sorties d'onglet/fenêtre détectées`);
  }

  // 3. Repeated F5 / skip abandonments
  if (abandonedCount >= 5) {
    score += 35;
    reasons.push(`${abandonedCount} questions abandonnées (F5 / skip) avant réponse`);
  } else if (abandonedCount >= 3) {
    score += 15;
    reasons.push(`${abandonedCount} abandons (F5 / skip) détectés`);
  }

  // 4. Superhuman speed + high accuracy over a meaningful sample
  const accuracy = stats.totalAnswered > 0 ? stats.totalCorrect / stats.totalAnswered : 0;
  if (timed.length >= 10 && accuracy >= 0.9 && avgResponseMs !== null && avgResponseMs < 2200) {
    score += 40;
    reasons.push(
      `Précision ${Math.round(accuracy * 100)}% avec temps moyen ${(avgResponseMs / 1000).toFixed(2)}s sur ${timed.length} réponses`,
    );
  }

  // 5. Reading-speed ratio anomaly (< 11 ms/char on long prompts >= 110 chars)
  const longCorrect = correctTimed.filter((a) => (a.promptChars ?? 0) >= 110);
  if (longCorrect.length >= 6) {
    const avgMsPerChar =
      longCorrect.reduce((s, a) => s + a.responseTimeMs / Math.max(1, a.promptChars ?? 110), 0) /
      longCorrect.length;
    if (avgMsPerChar < 11) {
      score += 35;
      reasons.push(
        `Lecture inhumaine sur questions longues (${Math.round(avgMsPerChar)} ms/caractère sur ${longCorrect.length} Q)`,
      );
    }
  }

  // 6. Robotic timing consistency (very low std dev across >= 8 correct answers)
  if (correctTimed.length >= 8) {
    const mean = correctTimed.reduce((sum, a) => sum + a.responseTimeMs, 0) / correctTimed.length;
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

  // 7. Burst rate: >= 8 consecutive logged answers submitted < 1.8s apart on average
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

  const quarantined =
    stats.adminVerdict === "disqualified" ||
    (level === "critical" && stats.adminVerdict !== "cleared");

  return {
    level,
    score: clampedScore,
    quarantined,
    reasons,
    avgResponseMs,
    minResponseMs,
    fastCorrectCount,
    tabSwitchCount,
    abandonedCount,
    loggedAnswersCount: answers.length,
  };
}

// ── Global Telemetry (disabled questions, reports, per-question success rates) ──
export async function readQuizGlobalTelemetry(): Promise<QuizGlobalTelemetry> {
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${TELEMETRY_IDENTITY} LIMIT 1`,
      )
      .catch(() => []),
  );
  const prefs = parsePrefs(rows[0]?.prefs);
  const disabledIds = Array.isArray(prefs.disabledIds)
    ? Array.from(new Set(prefs.disabledIds.filter((x): x is string => typeof x === "string")))
    : [];
  const reports: QuizQuestionReport[] = Array.isArray(prefs.reports)
    ? prefs.reports
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
        .slice(0, 250)
        .map((x) => ({
          id: String(x.id ?? ""),
          qid: String(x.qid ?? ""),
          reason: (x.reason === "factual" ||
          x.reason === "ambiguous" ||
          x.reason === "typo" ||
          x.reason === "duplicate"
            ? x.reason
            : "factual") as QuizQuestionReport["reason"],
          note: String(x.note ?? "").slice(0, 240),
          reporterId: String(x.reporterId ?? "guest"),
          createdAt: Math.max(0, Math.trunc(num(x.createdAt, 0))),
        }))
        .filter((x) => x.id.length > 0 && x.qid.length > 0)
    : [];
  const rawStats =
    prefs.questionStats && typeof prefs.questionStats === "object"
      ? (prefs.questionStats as Record<string, unknown>)
      : {};
  const questionStats: Record<string, { answered: number; correct: number }> = {};
  for (const [qid, v] of Object.entries(rawStats)) {
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      const answered = Math.max(0, Math.trunc(num(o.answered, 0)));
      const correct = Math.max(0, Math.min(answered, Math.trunc(num(o.correct, 0))));
      if (answered > 0) questionStats[qid] = { answered, correct };
    }
  }
  return { disabledIds, reports, questionStats };
}

async function writeQuizGlobalTelemetry(next: QuizGlobalTelemetry): Promise<void> {
  const payload = JSON.stringify(next);
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES ('sys_quiz_telemetry', ${TELEMETRY_IDENTITY}, 'system', ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);
}

export async function recordQuestionCommunityOutcome(
  qid: string,
  isCorrect: boolean,
): Promise<void> {
  const cur = await readQuizGlobalTelemetry();
  const prev = cur.questionStats[qid] ?? { answered: 0, correct: 0 };
  cur.questionStats[qid] = {
    answered: prev.answered + 1,
    correct: prev.correct + (isCorrect ? 1 : 0),
  };
  await writeQuizGlobalTelemetry(cur);
}

export async function submitQuizQuestionReport(input: {
  qid: string;
  reason: QuizQuestionReport["reason"];
  note: string;
  reporterId: string;
}): Promise<QuizQuestionReport> {
  const cur = await readQuizGlobalTelemetry();
  const report: QuizQuestionReport = {
    id: `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    qid: input.qid,
    reason: input.reason,
    note: input.note.trim().slice(0, 240),
    reporterId: input.reporterId,
    createdAt: Date.now(),
  };
  cur.reports = [report, ...cur.reports].slice(0, 250);
  await writeQuizGlobalTelemetry(cur);
  return report;
}

export async function resolveQuizQuestionReport(
  reportId: string,
  action: "dismiss" | "disable",
): Promise<boolean> {
  const cur = await readQuizGlobalTelemetry();
  const target = cur.reports.find((r) => r.id === reportId);
  if (!target) return false;
  if (action === "disable" && !cur.disabledIds.includes(target.qid)) {
    cur.disabledIds = [...cur.disabledIds, target.qid];
  }
  cur.reports = cur.reports.filter((r) => r.id !== reportId);
  await writeQuizGlobalTelemetry(cur);
  return true;
}

export async function toggleQuizQuestionDisabled(qid: string, disabled: boolean): Promise<void> {
  const cur = await readQuizGlobalTelemetry();
  if (disabled) {
    if (!cur.disabledIds.includes(qid)) cur.disabledIds = [...cur.disabledIds, qid];
  } else {
    cur.disabledIds = cur.disabledIds.filter((id) => id !== qid);
  }
  await writeQuizGlobalTelemetry(cur);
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
  disabledIds: readonly string[] = [],
): readonly QuizQuestion[] {
  const disabledSet = disabledIds.length > 0 ? new Set(disabledIds) : null;
  return KNOWLEDGE_QUIZ_BANK.filter((q) => {
    if (disabledSet && disabledSet.has(q.id)) return false;
    if (difficulty !== "mixed" && q.difficulty !== difficulty) return false;
    if (subject !== "all") {
      if (resolveQuestionSubject(q) !== subject) return false;
      if (isGeneralOnlyQuestion(q)) return false;
    }
    return true;
  });
}

export function pickNextQuizQuestion(
  difficulty: QuizDifficulty | "mixed",
  excludeIds: readonly string[],
  subject: QuizSubject | "all" = "all",
  disabledIds: readonly string[] = [],
): QuizQuestion | null {
  const pool = getQuizPool(difficulty, subject, disabledIds);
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
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      )
      .catch(() => []),
  );
  const prefs = parsePrefs(rows[0]?.prefs);
  return parseKnowledgeStats(prefs.knowledgeQuiz);
}

function applyAnswerToStats(
  prev: MemberKnowledgeStats,
  question: QuizQuestion,
  isCorrect: boolean,
  auditMeta?: {
    selectedIndex: number;
    responseTimeMs: number;
    timedOut: boolean;
    tabSwitched: boolean;
    abandoned?: boolean;
  },
): MemberKnowledgeStats {
  const currentMonth = getQuizMonthKey();
  if (prev.answeredIdsThisMonth.includes(question.id)) {
    return { ...prev, pendingQuestion: null };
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

  const seasonAnswered = prev.seasonAnswered + 1;
  const seasonCorrect = prev.seasonCorrect + (isCorrect ? 1 : 0);
  const seasonWeightedPossible = Math.round((prev.seasonWeightedPossible + w) * 100) / 100;
  const seasonWeightedPoints =
    Math.round((prev.seasonWeightedPoints + (isCorrect ? w : 0)) * 100) / 100;
  const seasonScore10 = computeSubjectScore10({
    answered: seasonAnswered,
    weightedPoints: seasonWeightedPoints,
    weightedPossible: seasonWeightedPossible,
  });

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
  const abandoned = Boolean(auditMeta?.abandoned);
  const promptChars = question.question.length + question.options.reduce((s, o) => s + o.length, 0);

  const auditEntry: QuizAnswerAuditEntry = {
    qid: question.id,
    subject: subj,
    difficulty: question.difficulty,
    correct: isCorrect,
    selectedIndex: auditMeta?.selectedIndex ?? -1,
    correctIndex: question.correctIndex,
    responseTimeMs,
    timeLimitSec: computeDynamicTimeLimitSec(question),
    promptChars,
    timedOut,
    tabSwitched,
    abandoned,
    answeredAt: nowTs,
  };
  const recentAnswers = [auditEntry, ...prev.recentAnswers].slice(0, 150);
  const tabSwitchCount = prev.tabSwitchCount + (tabSwitched ? 1 : 0);
  const fastCorrectCount =
    prev.fastCorrectCount + (isCorrect && responseTimeMs > 0 && responseTimeMs < 1200 ? 1 : 0);
  const abandonedCount = prev.abandonedCount + (abandoned ? 1 : 0);

  return {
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
    seasonAnswered,
    seasonCorrect,
    seasonWeightedPoints,
    seasonWeightedPossible,
    seasonScore10,
    certifiedExamMonth: prev.certifiedExamMonth,
    certifiedExamScore10: prev.certifiedExamScore10,
    pendingQuestion: null,
    tabSwitchCount,
    fastCorrectCount,
    abandonedCount,
    adminVerdict: prev.adminVerdict,
    recentAnswers,
  };
}

async function saveMemberKnowledgeStats(
  discordId: string,
  existingPrefs: Record<string, unknown>,
  next: MemberKnowledgeStats,
): Promise<void> {
  const identity = `d:${discordId}`;
  const payload = JSON.stringify({ ...existingPrefs, knowledgeQuiz: next });
  const newId = `kq_${discordId}_${Date.now().toString(36)}`;
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${newId}, ${identity}, ${discordId}, ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);
}

/**
 * Anti-F5 / Anti-Skip server lock:
 * If the player already had an unanswered pending question, it is automatically penalized
 * as abandoned/wrong and locked for the month BEFORE issuing the new pending question.
 */
export async function issuePendingQuizQuestion(
  discordId: string,
  nextQuestion: QuizQuestion,
  issuedAt: number,
  exp: number,
): Promise<{ stats: MemberKnowledgeStats; penalizedAbandonedQid: string | null }> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      )
      .catch(() => []),
  );
  const existing = parsePrefs(rows[0]?.prefs);
  let stats = parseKnowledgeStats(existing.knowledgeQuiz);
  let penalizedAbandonedQid: string | null = null;

  if (stats.pendingQuestion && stats.pendingQuestion.qid !== nextQuestion.id) {
    const abandonedQ = KNOWLEDGE_QUIZ_MAP[stats.pendingQuestion.qid];
    if (abandonedQ && !stats.answeredIdsThisMonth.includes(abandonedQ.id)) {
      stats = applyAnswerToStats(stats, abandonedQ, false, {
        selectedIndex: -1,
        responseTimeMs: Math.max(0, issuedAt - stats.pendingQuestion.issuedAt),
        timedOut: true,
        tabSwitched: false,
        abandoned: true,
      });
      penalizedAbandonedQid = abandonedQ.id;
    }
  }

  const withPending: MemberKnowledgeStats = {
    ...stats,
    pendingQuestion: { qid: nextQuestion.id, issuedAt, exp },
  };
  await saveMemberKnowledgeStats(discordId, existing, withPending);
  return { stats: withPending, penalizedAbandonedQid };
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
    abandoned?: boolean;
  },
): Promise<MemberKnowledgeStats> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      )
      .catch(() => []),
  );
  const existing = parsePrefs(rows[0]?.prefs);
  const prev = parseKnowledgeStats(existing.knowledgeQuiz);
  const next = applyAnswerToStats(prev, question, isCorrect, auditMeta);
  await saveMemberKnowledgeStats(discordId, existing, next);
  return next;
}

export async function recordCertifiedExamCompletion(
  discordId: string,
  correctCount: number,
  totalCount: number,
): Promise<MemberKnowledgeStats> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      )
      .catch(() => []),
  );
  const existing = parsePrefs(rows[0]?.prefs);
  const prev = parseKnowledgeStats(existing.knowledgeQuiz);
  const score10 =
    totalCount > 0
      ? Math.round(Math.max(1, Math.min(10, 1 + (correctCount / totalCount) * 9)) * 10) / 10
      : 1;
  const next: MemberKnowledgeStats = {
    ...prev,
    certifiedExamMonth: getQuizMonthKey(),
    certifiedExamScore10: score10,
  };
  await saveMemberKnowledgeStats(discordId, existing, next);
  return next;
}

export async function setMemberQuizAdminVerdict(
  discordId: string,
  verdict: QuizAdminVerdict,
): Promise<boolean> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      )
      .catch(() => []),
  );
  if (!rows[0]) return false;
  const existing = parsePrefs(rows[0].prefs);
  const prev = parseKnowledgeStats(existing.knowledgeQuiz);
  const next: MemberKnowledgeStats = { ...prev, adminVerdict: verdict };
  await saveMemberKnowledgeStats(discordId, existing, next);
  return true;
}

export async function readKnowledgeLeaderboard(
  limit = 30,
  subject: QuizSubject | "all" = "all",
  scope: "all_time" | "season" = "all_time",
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
          m.avatar_hash,
          clock_timestamp() AS _fresh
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
      const suspicion = evaluateQuizSuspicion(st);
      if (suspicion.quarantined) return null;

      const username =
        r.nickname?.trim() ||
        r.global_name?.trim() ||
        r.username?.trim() ||
        `Guerrier #${r.discord_id.slice(-4)}`;
      const avatarUrl = r.avatar_hash
        ? `https://cdn.discordapp.com/avatars/${r.discord_id}/${r.avatar_hash}.png?size=128`
        : (discordDefaultAvatarUrl(r.discord_id) ??
          "https://cdn.discordapp.com/embed/avatars/0.png");
      const accuracyPct =
        st.totalAnswered > 0 ? Math.round((st.totalCorrect / st.totalAnswered) * 100) : 0;
      const subjectScores: Partial<Record<QuizSubject, number>> = {};
      for (const s of QUIZ_SUBJECT_IDS) {
        if (st.subjects[s].answered > 0) subjectScores[s] = st.subjects[s].score10;
      }
      const subjStat = subject !== "all" ? st.subjects[subject] : null;
      const displayScoreForTitle =
        subject !== "all"
          ? (subjStat?.score10 ?? 0)
          : scope === "season"
            ? st.seasonScore10
            : st.score10;

      return {
        discordId: r.discord_id,
        username,
        avatarUrl,
        race: r.race ?? null,
        score10: st.score10,
        seasonScore10: st.seasonScore10,
        subjectScore10: subjStat ? subjStat.score10 : undefined,
        subjectAnswered: subjStat ? subjStat.answered : undefined,
        subjectCorrect: subjStat ? subjStat.correct : undefined,
        accuracyPct:
          subjStat && subjStat.answered > 0
            ? Math.round((subjStat.correct / subjStat.answered) * 100)
            : scope === "season" && st.seasonAnswered > 0
              ? Math.round((st.seasonCorrect / st.seasonAnswered) * 100)
              : accuracyPct,
        totalAnswered: st.totalAnswered,
        totalCorrect: st.totalCorrect,
        seasonAnswered: st.seasonAnswered,
        seasonCorrect: st.seasonCorrect,
        bestStreak: st.bestStreak,
        trapsMastered: st.trapsMastered,
        evaluatedSubjectsCount: st.evaluatedSubjectsCount,
        reliabilityTier: computeReliabilityTier(st.totalAnswered, st.evaluatedSubjectsCount),
        certifiedExamScore10: st.certifiedExamScore10,
        avgResponseMs: suspicion.avgResponseMs,
        rankTitle: knowledgeRankTitle(displayScoreForTitle),
        subjectScores,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => {
      if (!entry) return false;
      if (subject !== "all") return (entry.subjectAnswered ?? 0) > 0;
      if (scope === "season") return entry.seasonAnswered > 0;
      return entry.totalAnswered > 0;
    });

  mapped.sort((a, b) => {
    const sa =
      subject !== "all"
        ? (a.subjectScore10 ?? 0)
        : scope === "season"
          ? a.seasonScore10
          : a.score10;
    const sb =
      subject !== "all"
        ? (b.subjectScore10 ?? 0)
        : scope === "season"
          ? b.seasonScore10
          : b.score10;
    if (sb !== sa) return sb - sa;
    if (b.evaluatedSubjectsCount !== a.evaluatedSubjectsCount) {
      return b.evaluatedSubjectsCount - a.evaluatedSubjectsCount;
    }
    const ca =
      subject !== "all"
        ? (a.subjectCorrect ?? 0)
        : scope === "season"
          ? a.seasonCorrect
          : a.totalCorrect;
    const cb =
      subject !== "all"
        ? (b.subjectCorrect ?? 0)
        : scope === "season"
          ? b.seasonCorrect
          : b.totalCorrect;
    if (cb !== ca) return cb - ca;
    return b.bestStreak - a.bestStreak;
  });

  return mapped.slice(0, limit);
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
  reliabilityTier: QuizReliabilityTier;
  adminVerdict: QuizAdminVerdict;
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
    quarantinedCount: number;
    criticalCount: number;
    suspectCount: number;
    watchCount: number;
    totalAnswersLogged: number;
    openReportsCount: number;
    disabledQuestionsCount: number;
  };
  players: QuizAuditPlayerRow[];
  reports: Array<
    QuizQuestionReport & { question: string; correctOption: string; subject: QuizSubject }
  >;
  abnormalQuestions: Array<{
    qid: string;
    question: string;
    subject: QuizSubject;
    answered: number;
    correct: number;
    successRatePct: number;
    disabled: boolean;
  }>;
}> {
  const rows = await db
    .execute(sql`
      SELECT
        SUBSTRING(p.identity FROM 3) AS discord_id,
        p.prefs,
        m.username,
        m.global_name,
        m.nickname,
        m.avatar_hash,
        clock_timestamp() AS _fresh
      FROM public.user_preferences p
      LEFT JOIN bot.discord_members m ON m.user_id = SUBSTRING(p.identity FROM 3)
      WHERE p.identity LIKE 'd:%'
        AND p.prefs ? 'knowledgeQuiz'
        AND COALESCE((p.prefs->'knowledgeQuiz'->>'totalAnswered')::int, 0) > 0
      LIMIT ${limit}
    `)
    .then((res) =>
      toRows<{
        discord_id: string;
        prefs: unknown;
        username?: string | null;
        global_name?: string | null;
        nickname?: string | null;
        avatar_hash?: string | null;
      }>(res),
    )
    .catch(() => []);
  const telemetry = await readQuizGlobalTelemetry().catch(() => ({
    disabledIds: [],
    reports: [],
    questionStats: {},
  }));

  let criticalCount = 0;
  let suspectCount = 0;
  let watchCount = 0;
  let quarantinedCount = 0;
  let totalAnswersLogged = 0;

  const players: QuizAuditPlayerRow[] = rows.map((r) => {
    const prefs = parsePrefs(r.prefs);
    const st = parseKnowledgeStats(prefs.knowledgeQuiz);
    const suspicion = evaluateQuizSuspicion(st);
    totalAnswersLogged += st.recentAnswers.length;
    if (suspicion.level === "critical") criticalCount++;
    else if (suspicion.level === "suspect") suspectCount++;
    else if (suspicion.level === "watch") watchCount++;
    if (suspicion.quarantined) quarantinedCount++;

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
      reliabilityTier: computeReliabilityTier(st.totalAnswered, st.evaluatedSubjectsCount),
      adminVerdict: st.adminVerdict,
      rankTitle: knowledgeRankTitle(st.score10),
      updatedAt: st.updatedAt,
      suspicion,
    };
  });

  players.sort((a, b) => {
    if (Number(b.suspicion.quarantined) !== Number(a.suspicion.quarantined)) {
      return Number(b.suspicion.quarantined) - Number(a.suspicion.quarantined);
    }
    if (b.suspicion.score !== a.suspicion.score) return b.suspicion.score - a.suspicion.score;
    if (b.score10 !== a.score10) return b.score10 - a.score10;
    return b.totalAnswered - a.totalAnswered;
  });

  const enrichedReports = telemetry.reports.map((rep) => {
    const q = KNOWLEDGE_QUIZ_MAP[rep.qid];
    return {
      ...rep,
      question: q?.question ?? `Question ${rep.qid}`,
      correctOption: q?.options[q.correctIndex] ?? "—",
      subject: q ? resolveQuestionSubject(q) : ("dbz" as QuizSubject),
    };
  });

  const disabledSet = new Set(telemetry.disabledIds);
  const abnormalQuestions = Object.entries(telemetry.questionStats)
    .map(([qid, st]) => {
      const rate = st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : 0;
      const q = KNOWLEDGE_QUIZ_MAP[qid];
      return {
        qid,
        question: q?.question ?? `Question ${qid}`,
        subject: q ? resolveQuestionSubject(q) : ("dbz" as QuizSubject),
        answered: st.answered,
        correct: st.correct,
        successRatePct: rate,
        disabled: disabledSet.has(qid),
      };
    })
    .filter(
      (item) => item.answered >= 8 && (item.successRatePct <= 15 || item.successRatePct >= 98),
    )
    .sort((a, b) => a.successRatePct - b.successRatePct)
    .slice(0, 60);

  return {
    summary: {
      totalPlayers: players.length,
      flaggedCount: criticalCount + suspectCount,
      quarantinedCount,
      criticalCount,
      suspectCount,
      watchCount,
      totalAnswersLogged,
      openReportsCount: enrichedReports.length,
      disabledQuestionsCount: telemetry.disabledIds.length,
    },
    players,
    reports: enrichedReports,
    abnormalQuestions,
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
          m.avatar_hash,
          clock_timestamp() AS _fresh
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

export function stripWrongAnswersFromStats(prev: MemberKnowledgeStats): {
  next: MemberKnowledgeStats;
  removedWrongCount: number;
  unlockedQids: string[];
} {
  const wrongQids = new Set(prev.recentAnswers.filter((a) => !a.correct).map((a) => a.qid));
  const keptAnswers = prev.recentAnswers.filter((a) => a.correct);

  const subjects = emptySubjectsMap();
  let evaluatedSubjectsCount = 0;
  for (const s of QUIZ_SUBJECT_IDS) {
    const st = prev.subjects[s] ?? emptySubjectStats();
    const correct = Math.max(0, Math.min(st.answered, st.correct));
    const wPts = Math.round(Math.max(0, st.weightedPoints) * 100) / 100;
    const score10 =
      correct > 0
        ? computeSubjectScore10({
            answered: correct,
            weightedPoints: wPts,
            weightedPossible: wPts,
          })
        : 0;
    subjects[s] = {
      answered: correct,
      correct,
      weightedPoints: wPts,
      weightedPossible: wPts,
      score10,
    };
    if (correct > 0) evaluatedSubjectsCount++;
  }

  const totalCorrect = Math.max(0, Math.min(prev.totalAnswered, prev.totalCorrect));
  const removedWrongCount = Math.max(0, prev.totalAnswered - totalCorrect);
  const weightedPoints = Math.round(Math.max(0, prev.weightedPoints) * 100) / 100;

  const seasonCorrect = Math.max(0, Math.min(prev.seasonAnswered, prev.seasonCorrect));
  const seasonWeightedPoints = Math.round(Math.max(0, prev.seasonWeightedPoints) * 100) / 100;
  const seasonScore10 =
    seasonCorrect > 0
      ? computeSubjectScore10({
          answered: seasonCorrect,
          weightedPoints: seasonWeightedPoints,
          weightedPossible: seasonWeightedPoints,
        })
      : 0;

  const score10 =
    totalCorrect > 0
      ? computeKnowledgeScore10({
          totalAnswered: totalCorrect,
          weightedPoints,
          weightedPossible: weightedPoints,
          subjects,
        })
      : 0;

  const unlockedQids: string[] = [];
  const answeredIdsThisMonth = prev.answeredIdsThisMonth.filter((qid) => {
    if (wrongQids.has(qid) || !KNOWLEDGE_QUIZ_MAP[qid]) {
      unlockedQids.push(qid);
      return false;
    }
    return true;
  });

  const next: MemberKnowledgeStats = {
    ...prev,
    score10,
    bestScore10: Math.max(prev.bestScore10, score10),
    totalAnswered: totalCorrect,
    totalCorrect,
    weightedPoints,
    weightedPossible: weightedPoints,
    subjects,
    evaluatedSubjectsCount,
    answeredIdsThisMonth,
    seasonAnswered: seasonCorrect,
    seasonCorrect,
    seasonWeightedPoints,
    seasonWeightedPossible: seasonWeightedPoints,
    seasonScore10,
    pendingQuestion: null,
    tabSwitchCount: keptAnswers.filter((a) => a.tabSwitched).length,
    abandonedCount: keptAnswers.filter((a) => a.abandoned).length,
    fastCorrectCount: keptAnswers.filter(
      (a) => a.correct && a.responseTimeMs > 0 && a.responseTimeMs < 1200,
    ).length,
    recentAnswers: keptAnswers,
    updatedAt: Date.now(),
  };

  return { next, removedWrongCount, unlockedQids };
}

export async function removeMemberWrongQuizAnswers(discordId: string): Promise<{
  ok: boolean;
  removedWrongCount: number;
  unlockedQids: string[];
  stats: MemberKnowledgeStats | null;
}> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      )
      .catch(() => []),
  );
  if (!rows[0]) {
    return { ok: false, removedWrongCount: 0, unlockedQids: [], stats: null };
  }
  const existing = parsePrefs(rows[0].prefs);
  const prev = parseKnowledgeStats(existing.knowledgeQuiz);
  const { next, removedWrongCount, unlockedQids } = stripWrongAnswersFromStats(prev);
  await saveMemberKnowledgeStats(discordId, existing, next);
  return { ok: true, removedWrongCount, unlockedQids, stats: next };
}

export function stripAbandonedAnswersFromStats(prev: MemberKnowledgeStats): {
  next: MemberKnowledgeStats;
  removedAbandonedCount: number;
  unlockedQids: string[];
} {
  const abandonedEntries = prev.recentAnswers.filter((a) => a.abandoned && !a.correct);
  const abandonedQids = new Set(abandonedEntries.map((a) => a.qid));
  const keptAnswers = prev.recentAnswers.filter((a) => !(a.abandoned && !a.correct));

  const abandonedBySubj: Record<QuizSubject, { count: number; weight: number }> =
    Object.fromEntries(QUIZ_SUBJECT_IDS.map((s) => [s, { count: 0, weight: 0 }])) as Record<
      QuizSubject,
      { count: number; weight: number }
    >;
  let totalRemovedWeight = 0;
  for (const a of abandonedEntries) {
    const w = difficultyWeight(a.difficulty);
    abandonedBySubj[a.subject].count++;
    abandonedBySubj[a.subject].weight =
      Math.round((abandonedBySubj[a.subject].weight + w) * 100) / 100;
    totalRemovedWeight = Math.round((totalRemovedWeight + w) * 100) / 100;
  }

  const subjects = emptySubjectsMap();
  let evaluatedSubjectsCount = 0;
  for (const s of QUIZ_SUBJECT_IDS) {
    const st = prev.subjects[s] ?? emptySubjectStats();
    const rem = abandonedBySubj[s];
    const correct = Math.max(0, Math.min(st.answered, st.correct));
    const answered = Math.max(correct, st.answered - rem.count);
    const wPts = Math.round(Math.max(0, st.weightedPoints) * 100) / 100;
    const wPoss = Math.round(Math.max(wPts, st.weightedPossible - rem.weight) * 100) / 100;
    const score10 =
      answered > 0
        ? computeSubjectScore10({
            answered,
            weightedPoints: wPts,
            weightedPossible: wPoss,
          })
        : 0;
    subjects[s] = {
      answered,
      correct,
      weightedPoints: wPts,
      weightedPossible: wPoss,
      score10,
    };
    if (answered > 0) evaluatedSubjectsCount++;
  }

  const removedAbandonedCount = abandonedEntries.length;
  const totalCorrect = Math.max(0, Math.min(prev.totalAnswered, prev.totalCorrect));
  const totalAnswered = Math.max(totalCorrect, prev.totalAnswered - removedAbandonedCount);
  const weightedPoints = Math.round(Math.max(0, prev.weightedPoints) * 100) / 100;
  const weightedPossible =
    Math.round(Math.max(weightedPoints, prev.weightedPossible - totalRemovedWeight) * 100) / 100;

  const seasonCorrect = Math.max(0, Math.min(prev.seasonAnswered, prev.seasonCorrect));
  const seasonAnswered = Math.max(seasonCorrect, prev.seasonAnswered - removedAbandonedCount);
  const seasonWeightedPoints = Math.round(Math.max(0, prev.seasonWeightedPoints) * 100) / 100;
  const seasonWeightedPossible =
    Math.round(
      Math.max(seasonWeightedPoints, prev.seasonWeightedPossible - totalRemovedWeight) * 100,
    ) / 100;
  const seasonScore10 =
    seasonAnswered > 0
      ? computeSubjectScore10({
          answered: seasonAnswered,
          weightedPoints: seasonWeightedPoints,
          weightedPossible: seasonWeightedPossible,
        })
      : 0;

  const score10 =
    totalAnswered > 0
      ? computeKnowledgeScore10({
          totalAnswered,
          weightedPoints,
          weightedPossible,
          subjects,
        })
      : 0;

  const unlockedQids: string[] = [];
  const answeredIdsThisMonth = prev.answeredIdsThisMonth.filter((qid) => {
    if (abandonedQids.has(qid) || !KNOWLEDGE_QUIZ_MAP[qid]) {
      unlockedQids.push(qid);
      return false;
    }
    return true;
  });

  const next: MemberKnowledgeStats = {
    ...prev,
    score10,
    bestScore10: Math.max(prev.bestScore10, score10),
    totalAnswered,
    totalCorrect,
    weightedPoints,
    weightedPossible,
    subjects,
    evaluatedSubjectsCount,
    answeredIdsThisMonth,
    seasonAnswered,
    seasonCorrect,
    seasonWeightedPoints,
    seasonWeightedPossible,
    seasonScore10,
    pendingQuestion: null,
    abandonedCount: 0,
    recentAnswers: keptAnswers,
    updatedAt: Date.now(),
  };

  return { next, removedAbandonedCount, unlockedQids };
}

export async function removeMemberAbandonedQuizAnswers(discordId: string): Promise<{
  ok: boolean;
  removedAbandonedCount: number;
  unlockedQids: string[];
  stats: MemberKnowledgeStats | null;
}> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      )
      .catch(() => []),
  );
  if (!rows[0]) {
    return { ok: false, removedAbandonedCount: 0, unlockedQids: [], stats: null };
  }
  const existing = parsePrefs(rows[0].prefs);
  const prev = parseKnowledgeStats(existing.knowledgeQuiz);
  const { next, removedAbandonedCount, unlockedQids } = stripAbandonedAnswersFromStats(prev);
  await saveMemberKnowledgeStats(discordId, existing, next);
  return { ok: true, removedAbandonedCount, unlockedQids, stats: next };
}

export async function resetMemberQuizStats(discordId: string): Promise<boolean> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      )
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

export {
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_MAP,
  KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
  QUIZ_SUBJECTS,
  QUIZ_SUBJECT_IDS,
  resolveQuestionSubject,
};
