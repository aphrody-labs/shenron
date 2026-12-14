// SPDX-License-Identifier: Apache-2.0
/**
 * Progressive 7-day Daily Reward cycle, Streak Longevity Milestones,
 * Senzu Streak Shield logic, and deterministic Daily Quests generator.
 */

export const DAILY_CYCLE_MULTIPLIERS = [1.0, 1.2, 1.4, 1.7, 2.0, 2.4, 3.5] as const;

export const STREAK_MILESTONES: ReadonlyArray<{
  days: number;
  bonusZeni: number;
  senzuBonus: number;
  label: string;
}> = [
  { days: 7, bonusZeni: 1_000, senzuBonus: 1, label: "Semaine Parfaite (7 j)" },
  { days: 14, bonusZeni: 2_500, senzuBonus: 1, label: "Quinzaine de Fer (14 j)" },
  { days: 30, bonusZeni: 6_000, senzuBonus: 2, label: "Mois Légendaire (30 j)" },
  { days: 60, bonusZeni: 12_000, senzuBonus: 2, label: "Discipline Saiyan (60 j)" },
  { days: 100, bonusZeni: 25_000, senzuBonus: 3, label: "Centurion du Sanctuaire (100 j)" },
  { days: 365, bonusZeni: 100_000, senzuBonus: 5, label: "Année Divine (365 j)" },
];

export interface StreakResolution {
  /** New streak value after claiming today. */
  newStreak: number;
  /** True when a Senzu shield automatically saved a 1-day gap. */
  senzuUsed: boolean;
  /** Cycle day index (1..7). */
  cycleDay: number;
  /** Multiplier from the 7-day cycle. */
  cycleMultiplier: number;
  /** True on Day 7 (Capsule Corp Dorée + 1 free Senzu). */
  isGoldenCapsuleDay: boolean;
  /** Longevity milestone hit today, if any. */
  milestone: (typeof STREAK_MILESTONES)[number] | null;
  /** Total Zeni reward before race multiplier. */
  totalBaseZeni: number;
  /** Free Senzu awarded today (Day 7 + milestone). */
  senzuAwarded: number;
}

/**
 * Resolves the new streak, optional Senzu shield save, 7-day cycle multiplier,
 * and milestone bonuses for a daily claim.
 */
export function resolveDailyClaim(opts: {
  lastClaimMs: number;
  nowMs: number;
  previousStreak: number;
  senzuAvailable: number;
  baseDailyZeni: number;
}): StreakResolution {
  const todayStart = new Date(opts.nowMs);
  todayStart.setHours(0, 0, 0, 0);
  const todayMs = todayStart.getTime();

  const yesterdayStart = new Date(todayMs);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);
  const yesterdayMs = yesterdayStart.getTime();

  const twoDaysAgoStart = new Date(todayMs);
  twoDaysAgoStart.setDate(twoDaysAgoStart.getDate() - 2);
  const twoDaysAgoMs = twoDaysAgoStart.getTime();

  let newStreak = 1;
  let senzuUsed = false;

  if (opts.lastClaimMs >= yesterdayMs && opts.lastClaimMs < todayMs) {
    // Claimed yesterday: streak continues naturally
    newStreak = Math.max(1, opts.previousStreak) + 1;
  } else if (
    opts.lastClaimMs >= twoDaysAgoMs &&
    opts.lastClaimMs < yesterdayMs &&
    opts.previousStreak >= 2 &&
    opts.senzuAvailable > 0
  ) {
    // Missed exactly 1 day and has a Senzu shield: streak is saved!
    newStreak = opts.previousStreak + 1;
    senzuUsed = true;
  }

  const cycleDay = ((newStreak - 1) % 7) + 1;
  const cycleMultiplier = DAILY_CYCLE_MULTIPLIERS[cycleDay - 1] ?? 1;
  const isGoldenCapsuleDay = cycleDay === 7;
  const milestone = STREAK_MILESTONES.find((m) => m.days === newStreak) ?? null;

  const base = Math.max(50, Math.round(opts.baseDailyZeni));
  const totalBaseZeni = Math.round(base * cycleMultiplier) + (milestone?.bonusZeni ?? 0);
  const senzuAwarded = (isGoldenCapsuleDay ? 1 : 0) + (milestone?.senzuBonus ?? 0);

  return {
    newStreak,
    senzuUsed,
    cycleDay,
    cycleMultiplier,
    isGoldenCapsuleDay,
    milestone,
    totalBaseZeni,
    senzuAwarded,
  };
}

/** Renders the 7-day visual calendar strip for `/daily`. */
export function renderDailyCalendar(cycleDay: number, claimedToday: boolean): string {
  return DAILY_CYCLE_MULTIPLIERS.map((mult, idx) => {
    const day = idx + 1;
    const icon =
      day < cycleDay
        ? "✅"
        : day === cycleDay
          ? claimedToday
            ? "✅"
            : day === 7
              ? "🌟"
              : "🎁"
          : day === 7
            ? "🌟"
            : "⬜";
    return `${icon} **J${day}** (×${mult})`;
  }).join(" · ");
}

// ── Daily Quests (3 deterministic quests per calendar day) ──────────────

export type DailyQuestKind = "messages" | "voice_min" | "daily_claim" | "ki_give" | "capsule_catch";

export interface DailyQuestDef {
  id: string;
  kind: DailyQuestKind;
  title: string;
  icon: string;
  target: number;
  rewardZeni: number;
}

const QUEST_POOL: readonly DailyQuestDef[] = [
  {
    id: "q_msg_15",
    kind: "messages",
    title: "Envoyer 15 messages",
    icon: "💬",
    target: 15,
    rewardZeni: 300,
  },
  {
    id: "q_msg_30",
    kind: "messages",
    title: "Envoyer 30 messages",
    icon: "🗣️",
    target: 30,
    rewardZeni: 550,
  },
  {
    id: "q_voice_15",
    kind: "voice_min",
    title: "Passer 15 min en vocal",
    icon: "🎙️",
    target: 15,
    rewardZeni: 400,
  },
  {
    id: "q_daily",
    kind: "daily_claim",
    title: "Réclamer sa récompense /daily",
    icon: "🎁",
    target: 1,
    rewardZeni: 250,
  },
  {
    id: "q_ki_2",
    kind: "ki_give",
    title: "Féliciter 2 guerriers (+Ki)",
    icon: "🙌",
    target: 2,
    rewardZeni: 350,
  },
  {
    id: "q_capsule_1",
    kind: "capsule_catch",
    title: "Attraper 1 Capsule Corp",
    icon: "💊",
    target: 1,
    rewardZeni: 450,
  },
];

export function todayDateKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Deterministically picks 3 distinct daily quests for `dateKey` (always including 1 message quest + 2 varied). */
export function dailyQuestsForDate(dateKey: string): DailyQuestDef[] {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = Math.abs(hash);

  const msgQuests = QUEST_POOL.filter((q) => q.kind === "messages");
  const otherQuests = QUEST_POOL.filter((q) => q.kind !== "messages");

  const first = msgQuests[seed % msgQuests.length]!;
  const idxA = seed % otherQuests.length;
  const idxB = (idxA + 1 + ((seed >> 3) % (otherQuests.length - 1))) % otherQuests.length;

  return [first, otherQuests[idxA]!, otherQuests[idxB]!];
}
