// SPDX-License-Identifier: Apache-2.0
import { CARD_BY_ID } from "./catalog";
import type { CwDeck, CwProfileSummary, OwnedCardRecord } from "./types";

export type AchievementCategory = "combat" | "bosses" | "collection" | "economy" | "decks" | "pvp";

export interface CwAchievementBadge {
  id: string;
  category: AchievementCategory;
  tier: "bronze" | "silver" | "gold" | "legendary";
  unlocked: boolean;
  progress: number;
  target: number;
  iconCardId: number;
}

/**
 * Complete 50-Badge Dragon Ball Card Warriors Achievement System across 6 categories:
 * Combat & Campaign (9), Training & Bosses (8), Collection & Rarity (13),
 * Boosters & Forge Economy (8), Deck Architecture (5), PvP & Honor (7) = 50 total!
 */
export function computeCardWarriorsAchievements(params: {
  profile: CwProfileSummary | null;
  inventory: OwnedCardRecord[];
  decks: CwDeck[];
  defeatedBosses: string[];
}): CwAchievementBadge[] {
  const { profile, inventory, decks, defeatedBosses } = params;
  const uniqueCards = inventory.length;
  const totalCopies = inventory.reduce((s, r) => s + Math.max(0, r.quantity), 0);
  const packsOpened = profile?.packsOpened ?? 0;
  const wins = profile?.wins ?? 0;
  const losses = profile?.losses ?? 0;
  const matchesPlayed = wins + losses;
  const rankPoints = profile?.rankPoints ?? 1000;
  const battleLevel = profile?.battleLevel ?? 1;
  const aiCleared = profile?.aiLevelCleared ?? 0;
  const ragequits = profile?.ragequits ?? 0;
  const kiShards = profile?.kiShards ?? 0;
  const zeni = profile?.zeni ?? 0;
  const bossSet = new Set(defeatedBosses);

  let rareCount = 0;
  let srCount = 0;
  let legendaryCount = 0;
  let spCount = 0;
  let eventCount = 0;
  let guardCount = 0;
  let swiftCount = 0;
  let pierceCount = 0;
  let bsCount = 0;
  let c1Count = 0;
  let c2Count = 0;
  let c3Count = 0;
  let saiyanCount = 0;
  let villainCount = 0;
  let blueCount = 0;
  let purpleCount = 0;
  let greenCount = 0;
  let yellowCount = 0;

  for (const item of inventory) {
    if (item.quantity <= 0) continue;
    const card = CARD_BY_ID.get(item.cardId);
    if (!card) continue;
    if (card.rarity === 2) rareCount++;
    if (card.rarity === 3) srCount++;
    if (card.rarity === 4) legendaryCount++;
    if (card.type === "Special") spCount++;
    if (card.type === "Event") eventCount++;
    if (card.abilities.includes("Guard")) guardCount++;
    if (card.abilities.includes("Swift")) swiftCount++;
    if (card.abilities.includes("Piercing Strike")) pierceCount++;
    if (card.set === "BS") bsCount++;
    if (card.set === "C1") c1Count++;
    if (card.set === "C2") c2Count++;
    if (card.set === "C3" || card.set === "CB3") c3Count++;
    if (card.icon === "Blue") blueCount++;
    if (card.icon === "Purple") purpleCount++;
    if (card.icon === "Green") greenCount++;
    if (card.icon === "Yellow") yellowCount++;
    if (/\b(goku|vegeta|gohan|trunks|goten|vegito|gotenks|saiyan)\b/i.test(card.name))
      saiyanCount++;
    if (/\b(frieza|cell|buu|android|ginyu)\b/i.test(card.name)) villainCount++;
  }

  const make = (
    id: string,
    category: AchievementCategory,
    tier: CwAchievementBadge["tier"],
    current: number,
    target: number,
    iconCardId: number,
  ): CwAchievementBadge => ({
    id,
    category,
    tier,
    unlocked: current >= target,
    progress: Math.min(target, Math.max(0, current)),
    target,
    iconCardId,
  });

  return [
    // --- 1. COMBAT & CAMPAIGN (9) ---
    make("tutorial_master", "combat", "bronze", aiCleared, 1, 1080),
    make("campaign_half", "combat", "silver", aiCleared, 4, 1017),
    make("campaign_complete", "combat", "gold", aiCleared, 8, 1074),
    make("first_victory", "combat", "bronze", wins, 1, 1003),
    make("arena_champion", "combat", "silver", wins, 5, 2034),
    make("wins_15", "combat", "silver", wins, 15, 1057),
    make("wins_35", "combat", "gold", wins, 35, 1132),
    make("wins_100", "combat", "legendary", wins, 100, 3046),
    make("battle_veteran_50", "combat", "gold", matchesPlayed, 50, 1033),

    // --- 2. TRAINING & BOSSES (8) ---
    make("train_easy", "bosses", "bronze", bossSet.has("easy") ? 1 : 0, 1, 1035),
    make("train_medium", "bosses", "bronze", bossSet.has("medium") ? 1 : 0, 1, 1017),
    make("train_hard", "bosses", "silver", bossSet.has("hard") ? 1 : 0, 1, 1057),
    make("train_hardcore", "bosses", "gold", bossSet.has("hardcore") ? 1 : 0, 1, 2034),
    make(
      "majin_buu_slayer",
      "bosses",
      "gold",
      bossSet.has("majin_buu") || aiCleared >= 8 ? 1 : 0,
      1,
      1074,
    ),
    make("goku_eogt_conqueror", "bosses", "legendary", bossSet.has("goku_eogt") ? 1 : 0, 1, 3046),
    make(
      "all_bosses_clear",
      "bosses",
      "legendary",
      ["easy", "medium", "hard", "hardcore", "majin_buu", "goku_eogt"].filter((b) => bossSet.has(b))
        .length,
      6,
      1127,
    ),
    make("level_10_warrior", "bosses", "gold", battleLevel, 10, 1010),

    // --- 3. COLLECTION & RARITY (13) ---
    make("collector_25", "collection", "bronze", uniqueCards, 25, 1035),
    make("collector_50", "collection", "silver", uniqueCards, 50, 1033),
    make("collector_100", "collection", "silver", uniqueCards, 100, 1017),
    make("collector_150", "collection", "gold", uniqueCards, 150, 1010),
    make("collector_250", "collection", "gold", uniqueCards, 250, 1132),
    make("collector_400", "collection", "legendary", uniqueCards, 400, 3046),
    make("collector_508", "collection", "legendary", uniqueCards, 508, 1127),
    make("hoarder_300", "collection", "silver", totalCopies, 300, 1080),
    make("rare_25", "collection", "bronze", rareCount, 25, 1039),
    make("sr_15", "collection", "silver", srCount, 15, 2027),
    make("golden_legend", "collection", "gold", legendaryCount, 1, 1057),
    make("legend_10", "collection", "legendary", legendaryCount, 10, 2034),
    make("sp_awakening", "collection", "silver", spCount, 5, 1127),

    // --- 4. BOOSTERS & FORGE ECONOMY (8) ---
    make("first_booster", "economy", "bronze", packsOpened, 1, 1003),
    make("packs_10", "economy", "bronze", packsOpened, 10, 1017),
    make("packs_30", "economy", "silver", packsOpened, 30, 1057),
    make("packs_100", "economy", "gold", packsOpened, 100, 3046),
    make("shards_500", "economy", "silver", kiShards, 500, 1106),
    make("shards_2500", "economy", "gold", kiShards, 2500, 2090),
    make("zeni_100k", "economy", "silver", zeni, 100_000, 1074),
    make("zeni_500k", "economy", "legendary", zeni, 500_000, 1127),

    // --- 5. DECKS, SYMBOLS & SETS (5) ---
    make("deck_architect", "decks", "bronze", decks.length, 2, 1017),
    make("deck_master_5", "decks", "gold", decks.length, 5, 1132),
    make(
      "all_symbols_master",
      "decks",
      "silver",
      [blueCount >= 10, purpleCount >= 10, greenCount >= 10, yellowCount >= 10].filter(Boolean)
        .length,
      4,
      1003,
    ),
    make(
      "ability_arsenal",
      "decks",
      "silver",
      [guardCount >= 5, swiftCount >= 5, pierceCount >= 3, eventCount >= 15].filter(Boolean).length,
      4,
      2030,
    ),
    make(
      "saga_archivist",
      "decks",
      "gold",
      [bsCount >= 20, c1Count >= 20, c2Count >= 20, c3Count >= 15].filter(Boolean).length,
      4,
      3041,
    ),

    // --- 6. PVP, FACTIONS & HONOR (7) ---
    make("z_fighter_rank", "pvp", "bronze", rankPoints, 1100, 1035),
    make("super_saiyan_rank", "pvp", "gold", rankPoints, 1350, 1132),
    make("ssj_god_rank", "pvp", "gold", rankPoints, 1700, 1127),
    make("ultra_instinct_rank", "pvp", "legendary", rankPoints, 2200, 3046),
    make("fair_play_gold", "pvp", "silver", ragequits === 0 ? wins : 0, 5, 1033),
    make("saiyan_bloodline", "pvp", "silver", saiyanCount, 20, 1003),
    make("empire_of_evil", "pvp", "silver", villainCount, 20, 1057),
  ];
}
