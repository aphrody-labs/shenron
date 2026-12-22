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
  /** Extra ATK granted to the first character summoned. */
  firstUnitAtkBonus?: number;
  /** Grants Negate Damage shield to the first character summoned. */
  firstUnitShield?: boolean;
  /** Starting symbols granted immediately on Turn 0. */
  bonusSymbols?: Partial<SymbolPool>;
  /** When true, player picks 1 exact card from their deck to guarantee in their opening hand. */
  requiresChosenCard?: boolean;
}

/**
 * Complete 50-Perk System: 1 unique balanced Deck Perk for EVERY single one of the 50 achievements!
 * - Strictly 1 equipped perk per deck (never stackable).
 * - Calibrated strictly to achievement tier: Bronze (subtle edge) -> Silver (solid utility)
 *   -> Gold (strong tempo spike) -> Legendary (game-defining signature advantage).
 */
export const DECK_PERKS: readonly CwDeckPerkDef[] = [
  // --- 1. COMBAT & CAMPAIGN (9) ---
  { id: "hp_1500", achievementId: "tutorial_master", tier: "bronze", bonusHp: 1500 },
  { id: "campaign_bank_2", achievementId: "campaign_half", tier: "silver", bonusBank: 2 },
  { id: "energy_start_2", achievementId: "campaign_complete", tier: "gold", bonusEnergy: 1 },
  { id: "guard_hp_1000", achievementId: "first_victory", tier: "bronze", firstGuardHpBonus: 1000 },
  { id: "draw_plus_1", achievementId: "arena_champion", tier: "silver", bonusOpeningDraw: 1 },
  { id: "wins15_atk_1500", achievementId: "wins_15", tier: "silver", firstUnitAtkBonus: 1500 },
  {
    id: "wins35_shield",
    achievementId: "wins_35",
    tier: "gold",
    firstUnitShield: true,
    bonusHp: 1500,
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
    id: "veteran_hp_4000",
    achievementId: "battle_veteran_50",
    tier: "gold",
    bonusHp: 4000,
    bonusBank: 1,
  },

  // --- 2. TRAINING & BOSSES (8) ---
  { id: "train_easy_hp", achievementId: "train_easy", tier: "bronze", bonusHp: 1000 },
  { id: "train_med_atk", achievementId: "train_medium", tier: "bronze", firstUnitAtkBonus: 500 },
  {
    id: "train_hard_sym_p",
    achievementId: "train_hard",
    tier: "silver",
    bonusSymbols: { Purple: 1 },
    bonusHp: 1000,
  },
  {
    id: "train_hc_shield",
    achievementId: "train_hardcore",
    tier: "gold",
    firstUnitShield: true,
    bonusBank: 1,
  },
  { id: "opening_card", achievementId: "majin_buu_slayer", tier: "gold", requiresChosenCard: true },
  { id: "energy_start_3", achievementId: "goku_eogt_conqueror", tier: "legendary", bonusEnergy: 2 },
  {
    id: "all_bosses_god",
    achievementId: "all_bosses_clear",
    tier: "legendary",
    bonusEnergy: 1,
    bonusHp: 4000,
    firstUnitShield: true,
  },
  {
    id: "level10_combo",
    achievementId: "level_10_warrior",
    tier: "gold",
    bonusHp: 3000,
    firstUnitAtkBonus: 2000,
  },

  // --- 3. COLLECTION & RARITY (13) ---
  { id: "col25_hp", achievementId: "collector_25", tier: "bronze", bonusHp: 1200 },
  { id: "hp_3000", achievementId: "collector_50", tier: "silver", bonusHp: 3000 },
  {
    id: "col100_sym_b",
    achievementId: "collector_100",
    tier: "silver",
    bonusSymbols: { Blue: 1 },
    bonusHp: 1500,
  },
  {
    id: "col150_bank_3",
    achievementId: "collector_150",
    tier: "gold",
    bonusBank: 3,
    bonusHp: 1000,
  },
  {
    id: "col250_draw_hp",
    achievementId: "collector_250",
    tier: "gold",
    bonusOpeningDraw: 1,
    bonusHp: 2500,
  },
  {
    id: "col400_pick_e",
    achievementId: "collector_400",
    tier: "legendary",
    bonusEnergy: 1,
    requiresChosenCard: true,
  },
  {
    id: "col508_apex",
    achievementId: "collector_508",
    tier: "legendary",
    bonusEnergy: 2,
    bonusHp: 3000,
    bonusBank: 1,
  },
  { id: "hoarder_guard", achievementId: "hoarder_300", tier: "silver", firstGuardHpBonus: 2000 },
  { id: "rare25_atk", achievementId: "rare_25", tier: "bronze", firstUnitAtkBonus: 700 },
  {
    id: "sr15_sym_g",
    achievementId: "sr_15",
    tier: "silver",
    bonusSymbols: { Green: 1 },
    bonusBank: 1,
  },
  { id: "hp_5000", achievementId: "golden_legend", tier: "gold", bonusHp: 5000 },
  {
    id: "legend10_ult",
    achievementId: "legend_10",
    tier: "legendary",
    bonusHp: 8000,
    bonusBank: 2,
  },
  {
    id: "sp5_sym_y",
    achievementId: "sp_awakening",
    tier: "silver",
    bonusSymbols: { Yellow: 1 },
    bonusHp: 1000,
  },

  // --- 4. BOOSTERS & FORGE ECONOMY (8) ---
  { id: "bank_1", achievementId: "first_booster", tier: "bronze", bonusBank: 1 },
  { id: "packs10_hp", achievementId: "packs_10", tier: "bronze", bonusHp: 1200 },
  { id: "bank_2", achievementId: "packs_30", tier: "silver", bonusBank: 2 },
  { id: "packs100_e_bank", achievementId: "packs_100", tier: "gold", bonusEnergy: 1, bonusBank: 2 },
  {
    id: "shards500_atk",
    achievementId: "shards_500",
    tier: "silver",
    firstUnitAtkBonus: 1200,
    bonusHp: 500,
  },
  {
    id: "shards2500_guard",
    achievementId: "shards_2500",
    tier: "gold",
    firstGuardHpBonus: 3500,
    bonusHp: 2000,
  },
  { id: "zeni100k_hp", achievementId: "zeni_100k", tier: "silver", bonusHp: 2500, bonusBank: 1 },
  {
    id: "zeni500k_king",
    achievementId: "zeni_500k",
    tier: "legendary",
    bonusEnergy: 1,
    bonusOpeningDraw: 1,
    bonusHp: 3000,
  },

  // --- 5. DECKS, SYMBOLS & SETS (5) ---
  { id: "deck2_hp", achievementId: "deck_architect", tier: "bronze", bonusHp: 1000 },
  {
    id: "deck5_pick",
    achievementId: "deck_master_5",
    tier: "gold",
    requiresChosenCard: true,
    bonusHp: 1500,
  },
  {
    id: "symbol_duo_bp",
    achievementId: "all_symbols_master",
    tier: "silver",
    bonusSymbols: { Blue: 1, Purple: 1 },
  },
  {
    id: "ability_arsenal_p",
    achievementId: "ability_arsenal",
    tier: "silver",
    firstGuardHpBonus: 1500,
    firstUnitAtkBonus: 1000,
  },
  {
    id: "archivist_sym",
    achievementId: "saga_archivist",
    tier: "gold",
    bonusSymbols: { Green: 1, Yellow: 1 },
    bonusOpeningDraw: 1,
  },

  // --- 6. PVP, FACTIONS & HONOR (7) ---
  { id: "zfighter_hp", achievementId: "z_fighter_rank", tier: "bronze", bonusHp: 1500 },
  {
    id: "ssj_rank_atk",
    achievementId: "super_saiyan_rank",
    tier: "gold",
    firstUnitAtkBonus: 2500,
    bonusBank: 1,
  },
  {
    id: "ssj_god_e",
    achievementId: "ssj_god_rank",
    tier: "gold",
    bonusEnergy: 1,
    firstUnitShield: true,
  },
  {
    id: "ultra_symbols",
    achievementId: "ultra_instinct_rank",
    tier: "legendary",
    bonusEnergy: 1,
    bonusSymbols: { Blue: 1, Purple: 1, Green: 1, Yellow: 1 },
  },
  { id: "fairplay_hp", achievementId: "fair_play_gold", tier: "silver", bonusHp: 2800 },
  {
    id: "saiyan_sym",
    achievementId: "saiyan_bloodline",
    tier: "silver",
    bonusSymbols: { Blue: 1, Yellow: 1 },
  },
  {
    id: "evil_sym",
    achievementId: "empire_of_evil",
    tier: "silver",
    bonusSymbols: { Purple: 1, Green: 1 },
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
