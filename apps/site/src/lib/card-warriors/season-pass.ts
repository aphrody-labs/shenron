// SPDX-License-Identifier: Apache-2.0
import type { PackId, PvpLeagueKey } from "./types";

/** Prestige Season Pass price in server/site Zénis (expensive, loaded with boosters & shards). */
export const SEASON_PASS_PRICE_ZENI = 250_000;
export const SEASON_PASS_XP_PER_TIER = 200;
export const SEASON_PASS_MAX_TIER = 30;

export type SeasonPassReward =
  | { kind: "zeni"; amount: number }
  | { kind: "shards"; amount: number }
  | { kind: "pack"; packId: PackId; qty: number };

export interface SeasonPassTierDef {
  tier: number;
  free: SeasonPassReward;
  premium: SeasonPassReward;
}

const PREMIUM_PACK_CYCLE: readonly PackId[] = [
  "rare",
  "saiyan_blood",
  "villains_chaos",
  "premium",
  "namek_fury",
  "fusion_potara",
  "android_cell",
];

/** 30 curated Free + Premium tiers rich in boosters, Ki Shards, and Zeni rebates. */
export const SEASON_PASS_TIERS: readonly SeasonPassTierDef[] = Array.from(
  { length: SEASON_PASS_MAX_TIER },
  (_, idx) => {
    const tier = idx + 1;
    let free: SeasonPassReward;
    if (tier === 30) free = { kind: "pack", packId: "premium", qty: 1 };
    else if (tier === 10 || tier === 20) free = { kind: "pack", packId: "rare", qty: 1 };
    else if (tier % 5 === 0) free = { kind: "pack", packId: "standard", qty: 1 };
    else if (tier % 2 === 0) free = { kind: "shards", amount: 30 + tier * 5 };
    else free = { kind: "zeni", amount: 1_000 + tier * 200 };

    let premium: SeasonPassReward;
    if (tier === 30) premium = { kind: "pack", packId: "god_pack", qty: 2 };
    else if (tier === 20 || tier === 10) premium = { kind: "pack", packId: "god_pack", qty: 1 };
    else if (tier === 25 || tier === 15 || tier === 5) {
      premium = { kind: "pack", packId: "premium", qty: 2 };
    } else if (tier % 3 === 0) {
      const packId = PREMIUM_PACK_CYCLE[idx % PREMIUM_PACK_CYCLE.length]!;
      premium = { kind: "pack", packId, qty: 1 };
    } else if (tier % 2 === 0) {
      premium = { kind: "shards", amount: 150 + tier * 35 };
    } else {
      premium = { kind: "zeni", amount: 5_000 + tier * 750 };
    }

    return { tier, free, premium };
  },
);

export function currentSeasonPassId(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `S${y}-${m}`;
}

export function currentMonthKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 7);
}

export function currentIsoWeekKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((d.getTime() - start.getTime()) / 86_400_000);
  const week = Math.floor(diffDays / 7) + 1;
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function computePassTier(xp: number): number {
  return Math.max(
    0,
    Math.min(SEASON_PASS_MAX_TIER, Math.floor(Math.max(0, xp) / SEASON_PASS_XP_PER_TIER)),
  );
}

export const LEAGUE_CHEST_REWARDS: Record<
  PvpLeagueKey,
  { zeni: number; shards: number; packId: PackId; packQty: number }
> = {
  earthling: { zeni: 3_000, shards: 100, packId: "standard", packQty: 1 },
  z_fighter: { zeni: 8_000, shards: 250, packId: "rare", packQty: 1 },
  super_saiyan: { zeni: 18_000, shards: 500, packId: "premium", packQty: 1 },
  ssj_god: { zeni: 35_000, shards: 1_000, packId: "fusion_potara", packQty: 2 },
  ultra_instinct: { zeni: 75_000, shards: 2_000, packId: "god_pack", packQty: 2 },
};

export const WORLD_BOSS_ROTATION = [
  { name: "Broly (Super Saiyan Légendaire)", cardId: 1132, maxHp: 500_000 },
  { name: "Cell (Forme Parfaite)", cardId: 3041, maxHp: 450_000 },
  { name: "Kid Buu (Chaos Ultime)", cardId: 2040, maxHp: 550_000 },
  { name: "Frieza (Forme Finale)", cardId: 1058, maxHp: 420_000 },
] as const;

export const WORLD_BOSS_KILL_REWARD = {
  zeni: 15_000,
  shards: 450,
  packId: "premium" as PackId,
};

export function pickWeeklyWorldBoss(weekKey = currentIsoWeekKey()) {
  const num = Number(weekKey.split("-W")[1] ?? 1) || 1;
  return WORLD_BOSS_ROTATION[Math.abs(num) % WORLD_BOSS_ROTATION.length]!;
}
