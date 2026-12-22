// SPDX-License-Identifier: Apache-2.0
import type {
  CardRarity,
  DailyMissionItem,
  DailyMissionsState,
  PackId,
  TournamentEntrant,
  TournamentMatchSlot,
} from "./types";

/**
 * Intentionally demanding Capsule Corp Ki-Shard economy so crafting a desired card
 * requires real dedication and preserves booster/market rarity:
 * - Recycling yields: 1★ = 5, 2★ = 20, 3★ = 90, 4★ = 350, 5★ Suprêmatique = 1,200 shards.
 * - Crafting costs:   1★ = 120, 2★ = 480, 3★ = 2,400, 4★ = 9,500, 5★ = 32,000 shards (~27x recycles!).
 */
export const RECYCLE_SHARD_YIELD: Record<CardRarity, number> = {
  1: 5,
  2: 20,
  3: 90,
  4: 350,
  5: 1_200,
};

export const CRAFT_SHARD_COST: Record<CardRarity, number> = {
  1: 120,
  2: 480,
  3: 2_400,
  4: 9_500,
  5: 32_000,
};

export function getRecycleYield(rarity: CardRarity): number {
  return RECYCLE_SHARD_YIELD[rarity] ?? 5;
}

export function getCraftCost(rarity: CardRarity): number {
  return CRAFT_SHARD_COST[rarity] ?? 9_500;
}

/** Applies admin-tunable Ki-Shard recycling / crafting tables in place. */
export function applyForgeTables(
  recycle: Record<CardRarity, number>,
  craft: Record<CardRarity, number>,
): void {
  for (const r of [1, 2, 3, 4, 5] as const) {
    RECYCLE_SHARD_YIELD[r] = Math.max(0, Math.trunc(recycle[r]));
    CRAFT_SHARD_COST[r] = Math.max(1, Math.trunc(craft[r]));
  }
}

let dailyMissionRewardPercent = 100;

/** Scales every daily mission Zeni / Ki-Shard reward (admin setting). */
export function setDailyMissionRewardPercent(percent: number): void {
  dailyMissionRewardPercent = Math.min(1000, Math.max(0, Math.trunc(percent)));
}

function scaleDaily(n: number): number {
  return Math.round((n * dailyMissionRewardPercent) / 100);
}

export interface StoredDailyState {
  dateKey?: string;
  streak?: number;
  progress?: Partial<Record<"battles_won" | "packs_opened" | "cards_recycled", number>>;
  claimedIds?: string[];
}

export function currentUtcDateKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** Deterministic daily mission slate (3 objectives every UTC day). */
export function buildDailyMissionsState(
  stored: StoredDailyState | null | undefined,
  nowMs = Date.now(),
): DailyMissionsState {
  const today = currentUtcDateKey(nowMs);
  const sameDay = stored?.dateKey === today;
  const progress = sameDay ? (stored?.progress ?? {}) : {};
  const claimedSet = new Set(sameDay ? (stored?.claimedIds ?? []) : []);
  const prevStreak = stored?.streak ?? 0;

  const missions: DailyMissionItem[] = [
    {
      id: "daily_win_2",
      metric: "battles_won",
      target: 2,
      progress: Math.min(2, Number(progress.battles_won ?? 0)),
      rewardZeni: scaleDaily(8_000),
      rewardShards: scaleDaily(35),
      rewardPackId: null,
      claimed: claimedSet.has("daily_win_2"),
    },
    {
      id: "daily_open_1",
      metric: "packs_opened",
      target: 1,
      progress: Math.min(1, Number(progress.packs_opened ?? 0)),
      rewardZeni: scaleDaily(5_000),
      rewardShards: scaleDaily(25),
      rewardPackId: "standard",
      claimed: claimedSet.has("daily_open_1"),
    },
    {
      id: "daily_recycle_3",
      metric: "cards_recycled",
      target: 3,
      progress: Math.min(3, Number(progress.cards_recycled ?? 0)),
      rewardZeni: scaleDaily(6_500),
      rewardShards: scaleDaily(45),
      rewardPackId: null,
      claimed: claimedSet.has("daily_recycle_3"),
    },
  ];

  return {
    dateKey: today,
    streak: sameDay ? prevStreak : prevStreak,
    missions,
  };
}

/** Builds a clean 8-player Tenkaichi elimination bracket (4 QF -> 2 SF -> 1 Final). */
export function buildTenkaichiBracket(
  entrants: TournamentEntrant[],
  existingMatches?: TournamentMatchSlot[],
): TournamentMatchSlot[] {
  const byId = new Map((existingMatches ?? []).map((m) => [m.matchId, m]));
  const seeded = [...entrants].toSorted((a, b) => a.seed - b.seed);
  const pairs: [number, number][] = [
    [0, 7],
    [3, 4],
    [1, 6],
    [2, 5],
  ];

  const qf: TournamentMatchSlot[] = pairs.map(([iA, iB], idx) => {
    const id = `qf-${idx + 1}`;
    const prev = byId.get(id);
    return {
      matchId: id,
      round: 1,
      playerA: seeded[iA] ?? null,
      playerB: seeded[iB] ?? null,
      winnerId: prev?.winnerId ?? null,
    };
  });

  const winnerOf = (m: TournamentMatchSlot): TournamentEntrant | null => {
    if (!m.winnerId) return null;
    if (m.playerA?.userId === m.winnerId) return m.playerA;
    if (m.playerB?.userId === m.winnerId) return m.playerB;
    return null;
  };

  const sf1Prev = byId.get("sf-1");
  const sf2Prev = byId.get("sf-2");
  const sf: TournamentMatchSlot[] = [
    {
      matchId: "sf-1",
      round: 2,
      playerA: winnerOf(qf[0]!),
      playerB: winnerOf(qf[1]!),
      winnerId: sf1Prev?.winnerId ?? null,
    },
    {
      matchId: "sf-2",
      round: 2,
      playerA: winnerOf(qf[2]!),
      playerB: winnerOf(qf[3]!),
      winnerId: sf2Prev?.winnerId ?? null,
    },
  ];

  const finalPrev = byId.get("final-1");
  const fin: TournamentMatchSlot = {
    matchId: "final-1",
    round: 3,
    playerA: winnerOf(sf[0]!),
    playerB: winnerOf(sf[1]!),
    winnerId: finalPrev?.winnerId ?? null,
  };

  return [...qf, ...sf, fin];
}

export const TENKAICHI_ENTRY_FEE = 15_000;
export const TENKAICHI_MAX_PLAYERS = 8;

/** Normalizes a promo/gift code to uppercase alphanumeric + hyphens (max 32 chars). */
export function normalizePromoCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
}

export interface PromoCodeSummary {
  id: string;
  code: string;
  description: string;
  rewardZeni: number;
  rewardShards: number;
  rewardPackId: PackId | null;
  rewardPackQty: number;
  rewardCardIds: number[];
  maxUses: number | null;
  /** Max redemptions per individual player (null = unlimited per player). */
  maxUsesPerUser: number | null;
  usesCount: number;
  active: boolean;
  expiresAt: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface PromoRedeemGrant {
  code: string;
  description: string;
  rewardZeni: number;
  rewardShards: number;
  rewardPackId: PackId | null;
  rewardPackQty: number;
  grantedCardIds: number[];
}
