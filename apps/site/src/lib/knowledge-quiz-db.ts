// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { discordDefaultAvatarUrl } from "@aphrody/shenron-config/public-urls";
import {
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_MAP,
  type QuizDifficulty,
  type QuizQuestion,
} from "@/lib/knowledge-quiz-bank";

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
}

export interface KnowledgeLeaderboardEntry {
  discordId: string;
  username: string;
  avatarUrl: string;
  race: string | null;
  score10: number;
  accuracyPct: number;
  totalAnswered: number;
  totalCorrect: number;
  bestStreak: number;
  trapsMastered: number;
  rankTitle: string;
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
 * Computes a fair 1.0–10.0 knowledge rating with Bayesian prior so 1 lucky answer
 * cannot yield 10/10, while sustained accuracy across Hard/Trap questions reaches 10.0/10.
 */
export function computeKnowledgeScore10(stats: {
  totalAnswered: number;
  weightedPoints: number;
  weightedPossible: number;
}): number {
  if (stats.totalAnswered <= 0 || stats.weightedPossible <= 0) return 0;
  // Prior equivalent to ~6 medium questions at 45% baseline
  const priorPts = 4.0;
  const priorPoss = 9.0;
  const ratio = (stats.weightedPoints + priorPts) / (stats.weightedPossible + priorPoss);
  const raw = 1 + ratio * 9;
  const clamped = Math.max(1, Math.min(10, raw));
  return Math.round(clamped * 10) / 10;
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
  if (!raw || typeof raw !== "object") return { ...EMPTY_KNOWLEDGE_STATS };
  const r = raw as Record<string, unknown>;
  const totalAnswered = Math.max(0, Math.trunc(num(r.totalAnswered, 0)));
  const totalCorrect = Math.max(0, Math.min(totalAnswered, Math.trunc(num(r.totalCorrect, 0))));
  const weightedPoints = Math.max(0, num(r.weightedPoints, 0));
  const weightedPossible = Math.max(0, num(r.weightedPossible, 0));
  const score10 =
    totalAnswered > 0
      ? num(r.score10, computeKnowledgeScore10({ totalAnswered, weightedPoints, weightedPossible }))
      : 0;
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

export function pickNextQuizQuestion(
  difficulty: QuizDifficulty | "mixed",
  excludeIds: readonly string[],
): QuizQuestion {
  const pool =
    difficulty === "mixed"
      ? KNOWLEDGE_QUIZ_BANK
      : KNOWLEDGE_QUIZ_BANK.filter((q) => q.difficulty === difficulty);
  const excl = new Set(excludeIds);
  const fresh = pool.filter((q) => !excl.has(q.id));
  const candidates = fresh.length > 0 ? fresh : pool;
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx] ?? KNOWLEDGE_QUIZ_BANK[0]!;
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
): Promise<MemberKnowledgeStats> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  const existing = parsePrefs(rows[0]?.prefs);
  const prev = parseKnowledgeStats(existing.knowledgeQuiz);

  const w = difficultyWeight(question.difficulty);
  const totalAnswered = prev.totalAnswered + 1;
  const totalCorrect = prev.totalCorrect + (isCorrect ? 1 : 0);
  const weightedPossible = Math.round((prev.weightedPossible + w) * 100) / 100;
  const weightedPoints = Math.round((prev.weightedPoints + (isCorrect ? w : 0)) * 100) / 100;
  const currentStreak = isCorrect ? prev.currentStreak + 1 : 0;
  const bestStreak = Math.max(prev.bestStreak, currentStreak);
  const trapsMastered = prev.trapsMastered + (isCorrect && question.difficulty === "trap" ? 1 : 0);
  const score10 = computeKnowledgeScore10({ totalAnswered, weightedPoints, weightedPossible });
  const bestScore10 = Math.max(prev.bestScore10, score10);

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
    updatedAt: Date.now(),
  };

  const payload = JSON.stringify({ ...existing, knowledgeQuiz: next });
  const newId = `kq_${discordId}_${Date.now().toString(36)}`;
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${newId}, ${identity}, ${discordId}, ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);

  return next;
}

export async function readKnowledgeLeaderboard(limit = 30): Promise<KnowledgeLeaderboardEntry[]> {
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
        ORDER BY
          COALESCE((p.prefs->'knowledgeQuiz'->>'score10')::numeric, 0) DESC,
          COALESCE((p.prefs->'knowledgeQuiz'->>'totalCorrect')::int, 0) DESC,
          COALESCE((p.prefs->'knowledgeQuiz'->>'bestStreak')::int, 0) DESC
        LIMIT ${limit}
      `)
      .catch(() => []),
  );

  return rows.map((r) => {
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
    return {
      discordId: r.discord_id,
      username,
      avatarUrl,
      race: r.race ?? null,
      score10: st.score10,
      accuracyPct,
      totalAnswered: st.totalAnswered,
      totalCorrect: st.totalCorrect,
      bestStreak: st.bestStreak,
      trapsMastered: st.trapsMastered,
      rankTitle: knowledgeRankTitle(st.score10),
    };
  });
}

export { KNOWLEDGE_QUIZ_BANK, KNOWLEDGE_QUIZ_MAP };
