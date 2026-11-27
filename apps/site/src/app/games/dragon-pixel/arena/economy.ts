// SPDX-License-Identifier: Apache-2.0

import type { Difficulty } from "./combat-engine";
import { CHARACTER_MAP } from "./sprite-loader";

export const STARTER_CHARACTER_IDS = ["goku_base", "krilin"] as const;
export const PVP_WIN_REWARD = 250;
export const PVP_PARTICIPATION_REWARD = 40;
export const MAX_LOCAL_MERGE_ZENIS = 10_000;

export function calcSoloReward(
  opponentCharacterId: string,
  difficulty: Difficulty,
  wave = 1,
): number {
  const opp = CHARACTER_MAP[opponentCharacterId];
  const tier = opp ? opp.tier : 0;
  const base = (tier + 1) * 40;
  const mult = difficulty === "hard" ? 1.5 : difficulty === "easy" ? 0.8 : 1.0;
  const waveBonus = Math.max(0, wave - 1) * 20;
  return Math.round(base * mult + waveBonus);
}

export function nextLockedCharacter(
  unlockedIds: string[],
): { id: string; name: string; price: number } | null {
  const set = new Set(unlockedIds);
  const candidates = Object.values(CHARACTER_MAP)
    .filter((c) => !set.has(c.id))
    .sort((a, b) => a.price - b.price);
  const first = candidates[0];
  return first ? { id: first.id, name: first.name, price: first.price } : null;
}
