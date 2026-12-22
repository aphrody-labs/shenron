// SPDX-License-Identifier: Apache-2.0
import { computeCardWarriorsAchievements } from "./achievements";
import type { CwDeck, CwProfileSummary, OwnedCardRecord, SymbolPool } from "./types";

export interface CwDeckPerkDef {
  id: string;
  achievementId: string;
  tier: "bronze" | "silver" | "gold" | "legendary";
  /** Bonus starting HP added to the player's leader. */
  bonusHp?: number;
  /** Bonus starting energy added on Turn 1 (e.g. 1 => starts at 2 energy, 2 => starts at 3). */
  bonusEnergy?: number;
  /** Starting energy placed into the green Bank. */
  bonusBank?: number;
  /** Extra cards drawn in the opening hand. */
  bonusOpeningDraw?: number;
  /** Extra HP granted to the first Guard unit summoned. */
  firstGuardHpBonus?: number;
  /** Starting symbols granted immediately on Turn 0. */
  bonusSymbols?: Partial<SymbolPool>;
  /** When true, player picks 1 exact card from their deck to guarantee in their opening hand. */
  requiresChosenCard?: boolean;
}

/**
 * Balanced Deck Perks ("Avantages d'équipe"):
 * - Strictly 1 equipped perk per deck (never stackable).
 * - Scaled fairly to the exact difficulty tier of the unlocking achievement.
 * - Validated server-side in `saveMemberDeck`, `launchPvpMatch`, and `createBattleState`.
 */
export const DECK_PERKS: readonly CwDeckPerkDef[] = [
  // --- BRONZE (Easy starter achievements: subtle early edge) ---
  {
    id: "hp_1500",
    achievementId: "tutorial_master",
    tier: "bronze",
    bonusHp: 1500,
  },
  {
    id: "bank_1",
    achievementId: "first_booster",
    tier: "bronze",
    bonusBank: 1,
  },
  {
    id: "guard_hp_1000",
    achievementId: "first_victory",
    tier: "bronze",
    firstGuardHpBonus: 1000,
  },

  // --- SILVER (Moderate achievements: solid tactical consistency) ---
  {
    id: "hp_3000",
    achievementId: "collector_50",
    tier: "silver",
    bonusHp: 3000,
  },
  {
    id: "bank_2",
    achievementId: "packs_30",
    tier: "silver",
    bonusBank: 2,
  },
  {
    id: "draw_plus_1",
    achievementId: "arena_champion",
    tier: "silver",
    bonusOpeningDraw: 1,
  },
  {
    id: "symbol_duo_bp",
    achievementId: "all_symbols_master",
    tier: "silver",
    bonusSymbols: { Blue: 1, Purple: 1 },
  },

  // --- GOLD (Hard achievements: strong game-shaping tempo perks) ---
  {
    id: "hp_5000",
    achievementId: "golden_legend",
    tier: "gold",
    bonusHp: 5000,
  },
  {
    id: "energy_start_2",
    achievementId: "campaign_complete",
    tier: "gold",
    bonusEnergy: 1,
  },
  {
    id: "opening_card",
    achievementId: "majin_buu_slayer",
    tier: "gold",
    requiresChosenCard: true,
  },

  // --- LEGENDARY (Extreme achievements: signature competitive advantages) ---
  {
    id: "energy_start_3",
    achievementId: "goku_eogt_conqueror",
    tier: "legendary",
    bonusEnergy: 2,
  },
  {
    id: "supreme_tactician",
    achievementId: "wins_100",
    tier: "legendary",
    bonusHp: 2000,
    bonusBank: 2,
    requiresChosenCard: true,
  },
  {
    id: "ultra_symbols",
    achievementId: "ultra_instinct_rank",
    tier: "legendary",
    bonusEnergy: 1,
    bonusSymbols: { Blue: 1, Purple: 1, Green: 1, Yellow: 1 },
  },
];

export const PERK_BY_ID: ReadonlyMap<string, CwDeckPerkDef> = new Map(
  DECK_PERKS.map((p) => [p.id, p]),
);

export const PERK_BY_ACHIEVEMENT_ID: ReadonlyMap<string, CwDeckPerkDef> = new Map(
  DECK_PERKS.map((p) => [p.achievementId, p]),
);

export function getUnlockedPerkIds(params: {
  profile: CwProfileSummary | null;
  inventory: OwnedCardRecord[];
  decks: CwDeck[];
  defeatedBosses: string[];
}): Set<string> {
  const badges = computeCardWarriorsAchievements(params);
  const unlockedAch = new Set(badges.filter((b) => b.unlocked).map((b) => b.id));
  const out = new Set<string>();
  for (const perk of DECK_PERKS) {
    if (unlockedAch.has(perk.achievementId)) {
      out.add(perk.id);
    }
  }
  return out;
}

export function sanitizeDeckPerkSelection(params: {
  perkId?: string | null;
  perkCardId?: number | null;
  mainCards: number[];
  unlockedPerkIds: ReadonlySet<string>;
}): { perkId: string | null; perkCardId: number | null; error?: string } {
  const rawId = typeof params.perkId === "string" ? params.perkId.trim() : "";
  if (!rawId) return { perkId: null, perkCardId: null };
  const def = PERK_BY_ID.get(rawId);
  if (!def) return { perkId: null, perkCardId: null, error: "invalid_perk" };
  if (!params.unlockedPerkIds.has(def.id)) {
    return { perkId: null, perkCardId: null, error: "perk_locked" };
  }
  if (def.requiresChosenCard) {
    const cid = Math.trunc(Number(params.perkCardId ?? 0));
    if (!cid || !params.mainCards.includes(cid)) {
      return { perkId: def.id, perkCardId: null, error: "perk_card_not_in_deck" };
    }
    return { perkId: def.id, perkCardId: cid };
  }
  return { perkId: def.id, perkCardId: null };
}
