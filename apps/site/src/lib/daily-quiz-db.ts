// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { utcDayKey } from "@/lib/community";
import { notifyBotProfileSync } from "@/lib/profile-card-studio-db";
import {
  DAILY_QUIZ_MAX_PER_DAY,
  DAILY_QUIZ_PERFECT_BONUS_XP,
  DAILY_QUIZ_PERFECT_BONUS_ZENI,
  DAILY_QUIZ_REWARD_XP,
  DAILY_QUIZ_REWARD_ZENI,
  DEFAULT_DAILY_QUIZ_BANK,
  type DailyQuizCategory,
  type DailyQuizEntry,
} from "@/data/home-daily-quiz";

const QUIZ_BANK_IDENTITY = "sys:daily_quiz_bank";
const VALID_CATEGORIES = new Set<DailyQuizCategory>([
  "traps",
  "manga",
  "techniques",
  "interviews",
  "universe",
  "superDaimaGt",
]);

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

export function sanitizeQuizEntry(raw: unknown): DailyQuizEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === "string" ? o.id.trim().slice(0, 80) : "";
  const question = typeof o.question === "string" ? o.question.trim().slice(0, 400) : "";
  const explanation = typeof o.explanation === "string" ? o.explanation.trim().slice(0, 1400) : "";
  const source = typeof o.source === "string" ? o.source.trim().slice(0, 300) : "";
  const hrefRaw = typeof o.href === "string" ? o.href.trim() : "/wiki";
  const href =
    hrefRaw.startsWith("/") || hrefRaw.startsWith("https://") ? hrefRaw.slice(0, 260) : "/wiki";
  const category = VALID_CATEGORIES.has(o.category as DailyQuizCategory)
    ? (o.category as DailyQuizCategory)
    : "manga";
  const choicesRaw = Array.isArray(o.choices) ? o.choices : [];
  if (choicesRaw.length !== 4) return null;
  const choices = choicesRaw.map((c) => (typeof c === "string" ? c.trim().slice(0, 200) : ""));
  if (!id || !question || choices.some((c) => !c)) return null;
  const ci = Number(o.correctIndex);
  if (!Number.isInteger(ci) || ci < 0 || ci > 3) return null;
  return {
    id,
    category,
    question,
    choices: [choices[0]!, choices[1]!, choices[2]!, choices[3]!],
    correctIndex: ci as 0 | 1 | 2 | 3,
    explanation: explanation || source,
    source: source || "Dragon Ball FR",
    href,
    enabled: o.enabled !== false,
  };
}

export async function readDailyQuizBank(): Promise<DailyQuizEntry[]> {
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs FROM public.user_preferences WHERE identity = ${QUIZ_BANK_IDENTITY} LIMIT 1`,
      )
      .catch(() => []),
  );
  if (rows.length === 0) return [...DEFAULT_DAILY_QUIZ_BANK];
  const prefs = parsePrefs(rows[0]?.prefs);
  const stored = Array.isArray(prefs.questions) ? prefs.questions : null;
  if (!stored || stored.length === 0) return [...DEFAULT_DAILY_QUIZ_BANK];
  const parsed = stored
    .map(sanitizeQuizEntry)
    .filter((entry): entry is DailyQuizEntry => entry !== null);
  return parsed.length > 0 ? parsed : [...DEFAULT_DAILY_QUIZ_BANK];
}

export async function writeDailyQuizBank(entries: unknown[]): Promise<DailyQuizEntry[]> {
  const seen = new Set<string>();
  const clean: DailyQuizEntry[] = [];
  for (const item of entries) {
    const valid = sanitizeQuizEntry(item);
    if (!valid || seen.has(valid.id)) continue;
    seen.add(valid.id);
    clean.push(valid);
  }
  const finalBank = clean.length > 0 ? clean : [...DEFAULT_DAILY_QUIZ_BANK];
  const payload = JSON.stringify({ questions: finalBank });
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES ('sys_daily_quiz_bank', ${QUIZ_BANK_IDENTITY}, 'system', ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);
  return finalBank;
}

export async function resetDailyQuizBank(): Promise<DailyQuizEntry[]> {
  return writeDailyQuizBank([...DEFAULT_DAILY_QUIZ_BANK]);
}

export interface DailyQuizAnswerRecord {
  questionId: string;
  choiceIndex: number;
  correct: boolean;
  rewardZeni: number;
  rewardXp: number;
}

export interface DailyQuizProgress {
  dayKey: string;
  maxPerDay: number;
  answered: DailyQuizAnswerRecord[];
  remaining: number;
  correctCount: number;
  totalZeniToday: number;
  totalXpToday: number;
  perfectBonusClaimed: boolean;
}

async function readUserPrefsRow(discordId: string): Promise<Record<string, unknown>> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  return rows.length > 0 ? parsePrefs(rows[0]?.prefs) : {};
}

async function writeUserPrefsRow(
  discordId: string,
  nextPrefs: Record<string, unknown>,
): Promise<void> {
  const identity = `d:${discordId}`;
  const payload = JSON.stringify(nextPrefs);
  const newId = `dq_${discordId}_${Date.now().toString(36)}`;
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${newId}, ${identity}, ${discordId}, ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);
}

function extractProgress(prefs: Record<string, unknown>, dayKey: string): DailyQuizProgress {
  const quizMap =
    prefs.dailyQuiz && typeof prefs.dailyQuiz === "object"
      ? (prefs.dailyQuiz as Record<string, unknown>)
      : {};
  const todayRaw =
    quizMap[dayKey] && typeof quizMap[dayKey] === "object"
      ? (quizMap[dayKey] as Record<string, unknown>)
      : {};
  const answeredRaw = Array.isArray(todayRaw.answered) ? todayRaw.answered : [];
  const answered: DailyQuizAnswerRecord[] = answeredRaw
    .filter((a): a is DailyQuizAnswerRecord => Boolean(a && typeof a === "object"))
    .map((a) => ({
      questionId: String(a.questionId ?? ""),
      choiceIndex: Number(a.choiceIndex ?? 0),
      correct: Boolean(a.correct),
      rewardZeni: Number(a.rewardZeni ?? 0),
      rewardXp: Number(a.rewardXp ?? 0),
    }))
    .filter((a) => Boolean(a.questionId));
  const correctCount = answered.filter((a) => a.correct).length;
  const perfectBonusClaimed = Boolean(todayRaw.perfectBonusClaimed);
  const totalZeniToday =
    answered.reduce((sum, a) => sum + a.rewardZeni, 0) +
    (perfectBonusClaimed ? DAILY_QUIZ_PERFECT_BONUS_ZENI : 0);
  const totalXpToday =
    answered.reduce((sum, a) => sum + a.rewardXp, 0) +
    (perfectBonusClaimed ? DAILY_QUIZ_PERFECT_BONUS_XP : 0);
  return {
    dayKey,
    maxPerDay: DAILY_QUIZ_MAX_PER_DAY,
    answered,
    remaining: Math.max(0, DAILY_QUIZ_MAX_PER_DAY - answered.length),
    correctCount,
    totalZeniToday,
    totalXpToday,
    perfectBonusClaimed,
  };
}

export async function readDailyQuizProgress(
  discordId: string,
  dayKey = utcDayKey(),
): Promise<DailyQuizProgress> {
  const prefs = await readUserPrefsRow(discordId);
  return extractProgress(prefs, dayKey);
}

export async function submitDailyQuizAnswer(
  discordId: string,
  questionId: string,
  choiceIndex: number,
): Promise<{
  ok: boolean;
  error?: string;
  correct?: boolean;
  correctIndex?: number;
  explanation?: string;
  source?: string;
  href?: string;
  rewardZeni?: number;
  rewardXp?: number;
  perfectBonusZeni?: number;
  perfectBonusXp?: number;
  progress?: DailyQuizProgress;
}> {
  if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex > 3) {
    return { ok: false, error: "Choix invalide." };
  }
  const bank = await readDailyQuizBank();
  const question = bank.find((q) => q.id === questionId && q.enabled !== false);
  if (!question) {
    return { ok: false, error: "Question introuvable." };
  }

  const dayKey = utcDayKey();
  const prefs = await readUserPrefsRow(discordId);
  const current = extractProgress(prefs, dayKey);

  if (current.answered.some((a) => a.questionId === questionId)) {
    return {
      ok: false,
      error: "Tu as déjà répondu à cette question aujourd'hui.",
      progress: current,
    };
  }
  if (current.answered.length >= DAILY_QUIZ_MAX_PER_DAY) {
    return {
      ok: false,
      error: `Limite quotidienne atteinte (${DAILY_QUIZ_MAX_PER_DAY} questions par jour). Reviens demain !`,
      progress: current,
    };
  }

  const correct = choiceIndex === question.correctIndex;
  const rewardZeni = correct ? DAILY_QUIZ_REWARD_ZENI : 0;
  const rewardXp = correct ? DAILY_QUIZ_REWARD_XP : 0;

  const nextAnswered: DailyQuizAnswerRecord[] = [
    ...current.answered,
    { questionId, choiceIndex, correct, rewardZeni, rewardXp },
  ];
  const nextCorrectCount = nextAnswered.filter((a) => a.correct).length;
  const grantPerfect =
    !current.perfectBonusClaimed &&
    nextAnswered.length === DAILY_QUIZ_MAX_PER_DAY &&
    nextCorrectCount === DAILY_QUIZ_MAX_PER_DAY;
  const perfectBonusZeni = grantPerfect ? DAILY_QUIZ_PERFECT_BONUS_ZENI : 0;
  const perfectBonusXp = grantPerfect ? DAILY_QUIZ_PERFECT_BONUS_XP : 0;

  const totalZeniGain = rewardZeni + perfectBonusZeni;
  const totalXpGain = rewardXp + perfectBonusXp;

  if (totalZeniGain > 0 || totalXpGain > 0) {
    await db.execute(sql`
      UPDATE bot.users
      SET zeni = COALESCE(zeni, 0) + ${totalZeniGain},
          xp = COALESCE(xp, 0) + ${totalXpGain},
          updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint)
      WHERE id = ${discordId}
    `);
  }

  const quizMap =
    prefs.dailyQuiz && typeof prefs.dailyQuiz === "object"
      ? { ...(prefs.dailyQuiz as Record<string, unknown>) }
      : {};
  // Keep only the last 7 days to keep user_preferences compact.
  const recentKeys = Object.keys(quizMap).toSorted().slice(-6);
  const prunedMap: Record<string, unknown> = {};
  for (const k of recentKeys) prunedMap[k] = quizMap[k];
  prunedMap[dayKey] = {
    answered: nextAnswered,
    perfectBonusClaimed: current.perfectBonusClaimed || grantPerfect,
  };

  await writeUserPrefsRow(discordId, { ...prefs, dailyQuiz: prunedMap });
  if (totalZeniGain > 0 || totalXpGain > 0) {
    await notifyBotProfileSync(discordId, `daily-quiz:${questionId}`);
  }

  const nextProgress = extractProgress({ ...prefs, dailyQuiz: prunedMap }, dayKey);
  return {
    ok: true,
    correct,
    correctIndex: question.correctIndex,
    explanation: question.explanation,
    source: question.source,
    href: question.href,
    rewardZeni,
    rewardXp,
    perfectBonusZeni,
    perfectBonusXp,
    progress: nextProgress,
  };
}
