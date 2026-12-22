// SPDX-License-Identifier: Apache-2.0
import { CARD_BY_ID } from "./catalog";
import type { CwDeck, CwProfileSummary, OwnedCardRecord } from "./types";

export interface CwAchievementBadge {
  id: string;
  tier: "bronze" | "silver" | "gold" | "legendary";
  unlocked: boolean;
  progress: number;
  target: number;
  iconCardId: number;
}

export function computeCardWarriorsAchievements(params: {
  profile: CwProfileSummary | null;
  inventory: OwnedCardRecord[];
  decks: CwDeck[];
  defeatedBosses: string[];
}): CwAchievementBadge[] {
  const { profile, inventory, decks, defeatedBosses } = params;
  const uniqueCards = inventory.length;
  const packsOpened = profile?.packsOpened ?? 0;
  const wins = profile?.wins ?? 0;
  const rankPoints = profile?.rankPoints ?? 1000;
  const aiCleared = profile?.aiLevelCleared ?? 0;
  const ragequits = profile?.ragequits ?? 0;
  const bossSet = new Set(defeatedBosses);

  let legendaryCount = 0;
  let spCount = 0;
  for (const item of inventory) {
    const card = CARD_BY_ID.get(item.cardId);
    if (!card) continue;
    if (card.rarity === 4) legendaryCount++;
    if (card.type === "Special") spCount++;
  }

  return [
    {
      id: "tutorial_master",
      tier: "bronze",
      unlocked: aiCleared >= 1,
      progress: Math.min(1, aiCleared),
      target: 1,
      iconCardId: 1080,
    },
    {
      id: "first_booster",
      tier: "bronze",
      unlocked: packsOpened >= 1,
      progress: Math.min(1, packsOpened),
      target: 1,
      iconCardId: 1003,
    },
    {
      id: "collector_50",
      tier: "silver",
      unlocked: uniqueCards >= 50,
      progress: Math.min(50, uniqueCards),
      target: 50,
      iconCardId: 1035,
    },
    {
      id: "collector_150",
      tier: "gold",
      unlocked: uniqueCards >= 150,
      progress: Math.min(150, uniqueCards),
      target: 150,
      iconCardId: 1010,
    },
    {
      id: "golden_legend",
      tier: "gold",
      unlocked: legendaryCount >= 1,
      progress: Math.min(1, legendaryCount),
      target: 1,
      iconCardId: 1057,
    },
    {
      id: "sp_awakening",
      tier: "silver",
      unlocked: spCount >= 5,
      progress: Math.min(5, spCount),
      target: 5,
      iconCardId: 1127,
    },
    {
      id: "deck_architect",
      tier: "bronze",
      unlocked: decks.length >= 2,
      progress: Math.min(2, decks.length),
      target: 2,
      iconCardId: 1017,
    },
    {
      id: "arena_champion",
      tier: "silver",
      unlocked: wins >= 5,
      progress: Math.min(5, wins),
      target: 5,
      iconCardId: 2034,
    },
    {
      id: "super_saiyan_rank",
      tier: "gold",
      unlocked: rankPoints >= 1350,
      progress: Math.min(1350, rankPoints),
      target: 1350,
      iconCardId: 1132,
    },
    {
      id: "fair_play_gold",
      tier: "silver",
      unlocked: wins >= 5 && ragequits === 0,
      progress: ragequits === 0 ? Math.min(5, wins) : 0,
      target: 5,
      iconCardId: 1033,
    },
    {
      id: "majin_buu_slayer",
      tier: "gold",
      unlocked: bossSet.has("majin_buu") || aiCleared >= 8,
      progress: bossSet.has("majin_buu") || aiCleared >= 8 ? 1 : 0,
      target: 1,
      iconCardId: 1074,
    },
    {
      id: "goku_eogt_conqueror",
      tier: "legendary",
      unlocked: bossSet.has("goku_eogt"),
      progress: bossSet.has("goku_eogt") ? 1 : 0,
      target: 1,
      iconCardId: 3046,
    },
  ];
}
