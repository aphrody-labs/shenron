// SPDX-License-Identifier: Apache-2.0
/**
 * Pure Fusion Synergy engine:
 * - 5 Synergy Ranks (Danse Métamol -> Fusion Légendaire) scaling XP/Zeni share ratio (10% -> 25%)
 * - Weekly Cooperative Duo Quest (deterministic per ISO week)
 * - Fusion Anniversary Milestones (7, 30, 100, 365 days)
 */

export interface FusionRankDef {
  rank: number;
  name: string;
  emoji: string;
  minPoints: number;
  shareRatio: number;
  senzuReward: number;
  titleReward?: string;
}

/** Senzu Fusion powers (consumed via /fusion-synergie). */
export const SENZU_FUSION_BOOST_MULTIPLIER = 1.5;
export const SENZU_FUSION_BOOST_DURATION_MS = 2 * 60 * 60_000; // 2 hours
export const SENZU_FUSION_BOOST_MAX_STACK_MS = 6 * 60 * 60_000; // 6 hours max stack
export const SENZU_FUSION_BOOST_SYNERGY_PTS = 150;
export const SENZU_FUSION_GIFT_SYNERGY_PTS = 50;

export function isSenzuFusionBoostActive(
  untilMs: number | null | undefined,
  nowMs = Date.now(),
): boolean {
  return typeof untilMs === "number" && Number.isFinite(untilMs) && untilMs > nowMs;
}

export function formatSenzuBoostRemaining(untilMs: number, nowMs = Date.now()): string {
  const remMs = Math.max(0, untilMs - nowMs);
  const totalMin = Math.ceil(remMs / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`;
}

export const FUSION_RANKS: readonly FusionRankDef[] = [
  { rank: 1, name: "Danse Métamol", emoji: "🤝", minPoints: 0, shareRatio: 0.1, senzuReward: 0 },
  {
    rank: 2,
    name: "Harmonie du Ki",
    emoji: "⚡",
    minPoints: 500,
    shareRatio: 0.12,
    senzuReward: 0,
  },
  { rank: 3, name: "Potalas", emoji: "✨", minPoints: 2_000, shareRatio: 0.15, senzuReward: 1 },
  {
    rank: 4,
    name: "Fusion Divine",
    emoji: "🔥",
    minPoints: 6_000,
    shareRatio: 0.2,
    senzuReward: 1,
    titleReward: "Guerriers Fusionnés",
  },
  {
    rank: 5,
    name: "Fusion Légendaire",
    emoji: "👑",
    minPoints: 15_000,
    shareRatio: 0.25,
    senzuReward: 2,
    titleReward: "Fusion Suprême",
  },
];

export function fusionPairKey(userA: string, userB: string): string {
  return userA < userB ? `${userA}_${userB}` : `${userB}_${userA}`;
}

export function resolveFusionRank(points: number): {
  current: FusionRankDef;
  next: FusionRankDef | null;
} {
  let current = FUSION_RANKS[0]!;
  for (const r of FUSION_RANKS) {
    if (points >= r.minPoints) current = r;
  }
  const next = FUSION_RANKS.find((r) => r.rank === current.rank + 1) ?? null;
  return { current, next };
}

export const FUSION_ANNIVERSARIES: ReadonlyArray<{
  days: number;
  label: string;
  bonusZeni: number;
  senzuBonus: number;
  title?: string;
}> = [
  { days: 7, label: "1 Semaine de Fusion", bonusZeni: 1_500, senzuBonus: 1 },
  { days: 30, label: "1 Mois de Fusion", bonusZeni: 5_000, senzuBonus: 1, title: "Âmes Liées" },
  {
    days: 100,
    label: "100 Jours de Fusion",
    bonusZeni: 15_000,
    senzuBonus: 2,
    title: "Potalas Éternels",
  },
  { days: 365, label: "1 An de Fusion", bonusZeni: 50_000, senzuBonus: 3, title: "Duo Immortel" },
];

export type FusionCoopQuestKind = "messages" | "voice_min" | "capsules" | "ki_give";

export interface FusionCoopQuestDef {
  id: string;
  kind: FusionCoopQuestKind;
  title: string;
  icon: string;
  target: number;
  rewardZeniEach: number;
  synergyPoints: number;
}

const WEEKLY_COOP_POOL: readonly FusionCoopQuestDef[] = [
  {
    id: "fq_msg_200",
    kind: "messages",
    title: "Envoyer 200 messages à deux",
    icon: "💬",
    target: 200,
    rewardZeniEach: 2_500,
    synergyPoints: 300,
  },
  {
    id: "fq_voice_120",
    kind: "voice_min",
    title: "Passer 2 h en vocal ensemble",
    icon: "🎙️",
    target: 120,
    rewardZeniEach: 3_000,
    synergyPoints: 400,
  },
  {
    id: "fq_cap_3",
    kind: "capsules",
    title: "Attraper 3 Capsules Corp à deux",
    icon: "💊",
    target: 3,
    rewardZeniEach: 2_000,
    synergyPoints: 250,
  },
  {
    id: "fq_ki_5",
    kind: "ki_give",
    title: "Féliciter 5 guerriers (+Ki) à deux",
    icon: "🙌",
    target: 5,
    rewardZeniEach: 2_000,
    synergyPoints: 250,
  },
];

export function isoWeekKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function weeklyFusionQuestForWeek(weekKey: string): FusionCoopQuestDef {
  let hash = 2166136261;
  for (let i = 0; i < weekKey.length; i++) {
    hash ^= weekKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return WEEKLY_COOP_POOL[Math.abs(hash) % WEEKLY_COOP_POOL.length]!;
}
