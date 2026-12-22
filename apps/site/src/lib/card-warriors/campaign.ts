// SPDX-License-Identifier: Apache-2.0
import { CARD_LIST, MAIN_DECK_SIZE, MAX_SP_DECK_SIZE } from "./catalog";
import type { AiCampaignLevel, PvpLeagueKey } from "./types";

/**
 * 8-Stage Progressive Dragon Ball AI Campaign:
 * - Level 1 is an interactive step-by-step tutorial vs Master Roshi.
 * - Levels 2..8 unlock sequentially as the player defeats each saga boss.
 */
export const AI_CAMPAIGN_LEVELS: readonly AiCampaignLevel[] = [
  {
    level: 1,
    isTutorial: true,
    key: "lvl1_tutorial",
    bossCardId: 1080,
    sleeve: "0000",
    startingHp: 15000,
    aiDifficulty: "easy",
    rewardZeni: 3_500,
    rewardXp: 80,
    preferredIcon: "Blue",
    maxRarity: 1,
  },
  {
    level: 2,
    isTutorial: false,
    key: "lvl2_krillin",
    bossCardId: 1035,
    sleeve: "0001",
    startingHp: 15000,
    aiDifficulty: "easy",
    rewardZeni: 5_000,
    rewardXp: 100,
    preferredIcon: "Blue",
    maxRarity: 2,
  },
  {
    level: 3,
    isTutorial: false,
    key: "lvl3_raditz",
    bossCardId: 1039,
    sleeve: "0002",
    startingHp: 20000,
    aiDifficulty: "easy",
    rewardZeni: 7_500,
    rewardXp: 130,
    preferredIcon: "Purple",
    maxRarity: 2,
  },
  {
    level: 4,
    isTutorial: false,
    key: "lvl4_vegeta",
    bossCardId: 1017,
    sleeve: "0004",
    startingHp: 30000,
    aiDifficulty: "normal",
    rewardZeni: 11_000,
    rewardXp: 170,
    preferredIcon: "Purple",
    maxRarity: 3,
  },
  {
    level: 5,
    isTutorial: false,
    key: "lvl5_ginyu",
    bossCardId: 2027,
    sleeve: "0005",
    startingHp: 30000,
    aiDifficulty: "normal",
    rewardZeni: 15_000,
    rewardXp: 210,
    preferredIcon: "Green",
    maxRarity: 3,
  },
  {
    level: 6,
    isTutorial: false,
    key: "lvl6_frieza",
    bossCardId: 1057,
    sleeve: "0008",
    startingHp: 30000,
    aiDifficulty: "hard",
    rewardZeni: 22_000,
    rewardXp: 270,
    preferredIcon: "Purple",
    maxRarity: 4,
  },
  {
    level: 7,
    isTutorial: false,
    key: "lvl7_cell",
    bossCardId: 2034,
    sleeve: "0015",
    startingHp: 30000,
    aiDifficulty: "hard",
    rewardZeni: 30_000,
    rewardXp: 340,
    preferredIcon: "Green",
    maxRarity: 4,
  },
  {
    level: 8,
    isTutorial: false,
    key: "lvl8_buu",
    bossCardId: 1074,
    sleeve: "0025",
    startingHp: 30000,
    aiDifficulty: "hard",
    rewardZeni: 45_000,
    rewardXp: 450,
    preferredIcon: "Yellow",
    maxRarity: 4,
  },
];

export type TrainingTierId =
  | "easy"
  | "medium"
  | "hard"
  | "hardcore"
  | "majin_buu"
  | "goku_eogt";

export interface TrainingTierConfig {
  id: TrainingTierId;
  bossCardId: number;
  sleeve: string;
  startingHp: number;
  aiDifficulty: "easy" | "normal" | "hard" | "hardcore" | "majin_buu" | "goku_eogt";
  rewardZeni: number;
  rewardXp: number;
  preferredIcon: "Blue" | "Purple" | "Green" | "Yellow";
  maxRarity: 1 | 2 | 3 | 4;
  bonusEnergyStart: number;
}

/**
 * 6-Tier Free Training Mode:
 * Facile -> Moyen -> Difficile -> Hardcore -> Majin Buu -> Goku EoGT (Ultimate AI).
 */
export const TRAINING_TIERS: readonly TrainingTierConfig[] = [
  {
    id: "easy",
    bossCardId: 1035,
    sleeve: "0001",
    startingHp: 15000,
    aiDifficulty: "easy",
    rewardZeni: 2_500,
    rewardXp: 40,
    preferredIcon: "Blue",
    maxRarity: 2,
    bonusEnergyStart: 0,
  },
  {
    id: "medium",
    bossCardId: 1017,
    sleeve: "0004",
    startingHp: 25000,
    aiDifficulty: "normal",
    rewardZeni: 5_000,
    rewardXp: 75,
    preferredIcon: "Purple",
    maxRarity: 3,
    bonusEnergyStart: 0,
  },
  {
    id: "hard",
    bossCardId: 1057,
    sleeve: "0008",
    startingHp: 30000,
    aiDifficulty: "hard",
    rewardZeni: 9_000,
    rewardXp: 120,
    preferredIcon: "Purple",
    maxRarity: 4,
    bonusEnergyStart: 0,
  },
  {
    id: "hardcore",
    bossCardId: 2034,
    sleeve: "0015",
    startingHp: 30000,
    aiDifficulty: "hardcore",
    rewardZeni: 15_000,
    rewardXp: 180,
    preferredIcon: "Green",
    maxRarity: 4,
    bonusEnergyStart: 1,
  },
  {
    id: "majin_buu",
    bossCardId: 1074,
    sleeve: "0025",
    startingHp: 35000,
    aiDifficulty: "majin_buu",
    rewardZeni: 26_000,
    rewardXp: 280,
    preferredIcon: "Yellow",
    maxRarity: 4,
    bonusEnergyStart: 2,
  },
  {
    id: "goku_eogt",
    bossCardId: 1003,
    sleeve: "0030",
    startingHp: 40000,
    aiDifficulty: "goku_eogt",
    rewardZeni: 50_000,
    rewardXp: 500,
    preferredIcon: "Blue",
    maxRarity: 4,
    bonusEnergyStart: 3,
  },
];

export function getTrainingTier(id: string): TrainingTierConfig {
  return TRAINING_TIERS.find((t) => t.id === id) ?? TRAINING_TIERS[0]!;
}

export function buildTrainingTierDeck(tier: TrainingTierConfig): {
  mainCards: number[];
  spCards: number[];
  sleeve: string;
} {
  return buildCampaignLevelDeck({
    level: tier.id === "goku_eogt" ? 8 : tier.id === "majin_buu" ? 7 : tier.id === "hardcore" ? 6 : 4,
    isTutorial: false,
    key: tier.id,
    bossCardId: tier.bossCardId,
    sleeve: tier.sleeve,
    startingHp: tier.startingHp,
    aiDifficulty: tier.id === "easy" ? "easy" : tier.id === "medium" ? "normal" : "hard",
    rewardZeni: tier.rewardZeni,
    rewardXp: tier.rewardXp,
    preferredIcon: tier.preferredIcon,
    maxRarity: tier.maxRarity,
  });
}

export function getCampaignLevel(level: number): AiCampaignLevel {
  return AI_CAMPAIGN_LEVELS.find((l) => l.level === level) ?? AI_CAMPAIGN_LEVELS[0]!;
}

/** Generates a tailored deck for any AI Campaign level (1..8). */
export function buildCampaignLevelDeck(levelDef: AiCampaignLevel): {
  mainCards: number[];
  spCards: number[];
  sleeve: string;
} {
  const eligibleChars = CARD_LIST.filter(
    (c) =>
      c.type === "Character" &&
      c.rarity <= levelDef.maxRarity &&
      (levelDef.isTutorial ? c.cost <= 3 : true),
  ).toSorted((a, b) => {
    const scoreA = (a.icon === levelDef.preferredIcon ? 3 : 0) + a.rarity;
    const scoreB = (b.icon === levelDef.preferredIcon ? 3 : 0) + b.rarity;
    return scoreB - scoreA || a.cost - b.cost;
  });

  const eligibleEvents = CARD_LIST.filter(
    (c) => c.type === "Event" && c.rarity <= levelDef.maxRarity,
  ).toSorted((a, b) => b.rarity - a.rarity || a.cost - b.cost);

  const eligibleSp = CARD_LIST.filter(
    (c) => c.type === "Special" && c.rarity <= levelDef.maxRarity,
  ).toSorted((a, b) => b.rarity - a.rarity || (b.attack ?? 0) - (a.attack ?? 0));

  const mainCards: number[] = [];
  const counts = new Map<number, number>();
  const add = (id: number) => {
    if (mainCards.length >= MAIN_DECK_SIZE) return;
    const cur = counts.get(id) ?? 0;
    if (cur >= 2) return;
    counts.set(id, cur + 1);
    mainCards.push(id);
  };

  // Always include the level boss card if Character
  const boss = CARD_LIST.find((c) => c.id === levelDef.bossCardId && c.type === "Character");
  if (boss) add(boss.id);

  const costRange = levelDef.isTutorial ? [1, 2, 3] : [1, 2, 3, 4, 5, 6, 7];
  for (const cost of costRange) {
    const bucket = eligibleChars.filter((c) => c.cost === cost);
    for (const c of bucket.slice(0, levelDef.isTutorial ? 7 : 3)) {
      add(c.id);
    }
  }
  for (const e of eligibleEvents.slice(0, levelDef.isTutorial ? 3 : 6)) {
    add(e.id);
  }
  for (const c of eligibleChars) {
    if (mainCards.length >= MAIN_DECK_SIZE) break;
    add(c.id);
  }

  const spCount = levelDef.isTutorial
    ? 2
    : Math.min(MAX_SP_DECK_SIZE, Math.ceil(levelDef.level * 0.75));
  return {
    mainCards: mainCards.slice(0, MAIN_DECK_SIZE),
    spCards: eligibleSp.slice(0, spCount).map((c) => c.id),
    sleeve: levelDef.sleeve,
  };
}

/** Computes PvP League tier from rank points. */
export function computeLeague(rankPoints: number): PvpLeagueKey {
  if (rankPoints >= 2200) return "ultra_instinct";
  if (rankPoints >= 1700) return "ssj_god";
  if (rankPoints >= 1350) return "super_saiyan";
  if (rankPoints >= 1100) return "z_fighter";
  return "earthling";
}

/**
 * ELO-inspired PvP point delta calculation:
 * - Beating a stronger opponent yields up to +52 pts; beating a weaker one yields +18..+32 pts.
 * - Normal defeat loses -12..-28 pts (never drops below 100 pts).
 * - Ragequit/abandonment adds an extra anti-cheat penalty (-25 extra pts).
 */
export function computePvpPointDeltas(params: {
  winnerRank: number;
  loserRank: number;
  isRagequit: boolean;
}): { winnerGain: number; loserLoss: number } {
  const expectedWin = 1 / (1 + 10 ** ((params.loserRank - params.winnerRank) / 400));
  const k = 44;
  const winnerGain = Math.max(18, Math.min(55, Math.round(k * (1 - expectedWin)) + 10));
  const baseLoss = Math.max(12, Math.min(32, Math.round(k * expectedWin)));
  const loserLoss = params.isRagequit ? baseLoss + 25 : baseLoss;
  return { winnerGain, loserLoss };
}
