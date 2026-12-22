// SPDX-License-Identifier: Apache-2.0
import { CARD_LIST, MAIN_DECK_SIZE, MAX_SP_DECK_SIZE } from "./catalog";
import type { AiCampaignLevel, ArenaBiomeId, CardIcon, CardRarity, PvpLeagueKey } from "./types";

export interface CampaignZoneDef {
  id: ArenaBiomeId;
  fromLevel: number;
  toLevel: number;
  accentColor: string;
  bossCardId: number;
  sleeve: string;
  preferredIcon: CardIcon;
  maxRarity: CardRarity;
  baseHp: number;
  hpStep: number;
  difficulty: AiCampaignLevel["aiDifficulty"];
  bossPool: readonly { key: string; cardId: number }[];
}

/** Extra leader HP granted from the player's official site/profile card level (+250 HP/lvl, max +25,000). */
export function computeProfileLevelLeaderHpBonus(siteLevel: number): number {
  const safe = Math.max(0, Math.min(100, Math.trunc(Number(siteLevel) || 0)));
  return safe * 250;
}

/**
 * 8 Iconic Dragon Ball Map Biomes powering the 100-level horizontal Zig-Zag Campaign Map
 * and dynamically switching the Battle Arena background theme!
 */
export const CAMPAIGN_ZONES: readonly CampaignZoneDef[] = [
  {
    id: "kame_house",
    fromLevel: 1,
    toLevel: 12,
    accentColor: "#38bdf8",
    bossCardId: 1080,
    sleeve: "0000",
    preferredIcon: "Blue",
    maxRarity: 1,
    baseHp: 10_000,
    hpStep: 600,
    difficulty: "easy",
    bossPool: [
      { key: "roshi", cardId: 1080 },
      { key: "krillin", cardId: 1034 },
      { key: "yamcha", cardId: 1038 },
      { key: "piccolo", cardId: 1031 },
    ],
  },
  {
    id: "desert_wastes",
    fromLevel: 13,
    toLevel: 24,
    accentColor: "#f59e0b",
    bossCardId: 1017,
    sleeve: "0002",
    preferredIcon: "Purple",
    maxRarity: 2,
    baseHp: 17_000,
    hpStep: 650,
    difficulty: "easy",
    bossPool: [
      { key: "raditz", cardId: 1039 },
      { key: "nappa", cardId: 1040 },
      { key: "vegeta", cardId: 1016 },
      { key: "vegeta_elite", cardId: 1017 },
    ],
  },
  {
    id: "namek",
    fromLevel: 25,
    toLevel: 38,
    accentColor: "#34d399",
    bossCardId: 1054,
    sleeve: "0005",
    preferredIcon: "Green",
    maxRarity: 3,
    baseHp: 23_000,
    hpStep: 550,
    difficulty: "normal",
    bossPool: [
      { key: "recoome", cardId: 1049 },
      { key: "ginyu", cardId: 1053 },
      { key: "frieza_1", cardId: 1054 },
      { key: "frieza_2", cardId: 1055 },
    ],
  },
  {
    id: "android_island",
    fromLevel: 39,
    toLevel: 52,
    accentColor: "#60a5fa",
    bossCardId: 1063,
    sleeve: "0010",
    preferredIcon: "Blue",
    maxRarity: 3,
    baseHp: 28_000,
    hpStep: 450,
    difficulty: "hard",
    bossPool: [
      { key: "android18", cardId: 1063 },
      { key: "android17", cardId: 1062 },
      { key: "cell_1", cardId: 1065 },
      { key: "cell_2", cardId: 1066 },
    ],
  },
  {
    id: "cell_games",
    fromLevel: 53,
    toLevel: 66,
    accentColor: "#a3e635",
    bossCardId: 1066,
    sleeve: "0015",
    preferredIcon: "Green",
    maxRarity: 4,
    baseHp: 32_000,
    hpStep: 450,
    difficulty: "hard",
    bossPool: [
      { key: "cell_2", cardId: 1066 },
      { key: "gohan_ssj", cardId: 1012 },
      { key: "vegeta_elite", cardId: 1017 },
      { key: "goku_ssj", cardId: 1002 },
    ],
  },
  {
    id: "sacred_kai",
    fromLevel: 67,
    toLevel: 78,
    accentColor: "#c084fc",
    bossCardId: 1074,
    sleeve: "0025",
    preferredIcon: "Yellow",
    maxRarity: 4,
    baseHp: 36_000,
    hpStep: 500,
    difficulty: "hardcore",
    bossPool: [
      { key: "dabura", cardId: 1071 },
      { key: "babidi", cardId: 1070 },
      { key: "buu_innocent", cardId: 1074 },
      { key: "buu_evil", cardId: 1075 },
    ],
  },
  {
    id: "snake_way",
    fromLevel: 79,
    toLevel: 90,
    accentColor: "#fbbf24",
    bossCardId: 1002,
    sleeve: "0028",
    preferredIcon: "Yellow",
    maxRarity: 4,
    baseHp: 41_000,
    hpStep: 600,
    difficulty: "majin_buu",
    bossPool: [
      { key: "goku_ssj", cardId: 1002 },
      { key: "vegeta_elite", cardId: 1017 },
      { key: "buu_evil", cardId: 1075 },
      { key: "frieza_2", cardId: 1055 },
    ],
  },
  {
    id: "tournament_power",
    fromLevel: 91,
    toLevel: 100,
    accentColor: "#f472b6",
    bossCardId: 1002,
    sleeve: "0030",
    preferredIcon: "Blue",
    maxRarity: 4,
    baseHp: 47_000,
    hpStep: 1_300,
    difficulty: "goku_eogt",
    bossPool: [
      { key: "buu_evil", cardId: 1075 },
      { key: "frieza_2", cardId: 1055 },
      { key: "vegeta_elite", cardId: 1017 },
      { key: "goku_legend", cardId: 1002 },
    ],
  },
];

export function getZoneForLevel(level: number): CampaignZoneDef {
  return (
    CAMPAIGN_ZONES.find((z) => level >= z.fromLevel && level <= z.toLevel) ?? CAMPAIGN_ZONES[0]!
  );
}

/**
 * 100-Stage Progressive Dragon Ball AI Campaign across 8 scenic Map Biomes.
 * - Level 1 is an ultra-easy, guaranteed-win guided tutorial vs Master Roshi.
 * - Levels 2..100 scale smoothly through every saga up to Cosmic Summit (60,000 HP).
 */
export const AI_CAMPAIGN_LEVELS: readonly AiCampaignLevel[] = Array.from(
  { length: 100 },
  (_, idx) => {
    const level = idx + 1;
    if (level === 1) {
      return {
        level: 1,
        isTutorial: true,
        key: "roshi",
        biome: "kame_house" as ArenaBiomeId,
        bossCardId: 1080,
        sleeve: "0000",
        startingHp: 8000,
        playerStartingHp: 30000,
        playerBonusEnergy: 3,
        aiDifficulty: "tutorial" as const,
        rewardZeni: 4_000,
        rewardXp: 80,
        preferredIcon: "Blue" as CardIcon,
        maxRarity: 1 as CardRarity,
      };
    }
    const zone = getZoneForLevel(level);
    const offset = level - zone.fromLevel;
    const isZoneFinale = level === zone.toLevel;
    const boss = isZoneFinale
      ? zone.bossPool[zone.bossPool.length - 1]!
      : zone.bossPool[offset % zone.bossPool.length]!;
    const hp =
      Math.round((zone.baseHp + offset * zone.hpStep + (isZoneFinale ? 2500 : 0)) / 500) * 500;
    const rewardZeni = Math.round((3_000 + level * 950 + (isZoneFinale ? 8_000 : 0)) / 100) * 100;
    const rewardXp = 35 + Math.floor(level * 1.8) + (isZoneFinale ? 40 : 0);
    return {
      level,
      isTutorial: false,
      key: boss.key,
      biome: zone.id,
      bossCardId: boss.cardId,
      sleeve: zone.sleeve,
      startingHp: hp,
      aiDifficulty:
        level >= 90
          ? "goku_eogt"
          : level >= 75
            ? "majin_buu"
            : level >= 58
              ? "hardcore"
              : zone.difficulty,
      rewardZeni,
      rewardXp,
      preferredIcon: zone.preferredIcon,
      maxRarity: zone.maxRarity,
    };
  },
);

export type TrainingTierId = "easy" | "medium" | "hard" | "hardcore" | "majin_buu" | "goku_eogt";

export interface TrainingTierConfig {
  id: TrainingTierId;
  biome: ArenaBiomeId;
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
    biome: "kame_house",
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
    biome: "desert_wastes",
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
    biome: "namek",
    bossCardId: 1054,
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
    biome: "cell_games",
    bossCardId: 1066,
    sleeve: "0015",
    startingHp: 30000,
    aiDifficulty: "hardcore",
    rewardZeni: 15_000,
    rewardXp: 160,
    preferredIcon: "Green",
    maxRarity: 4,
    bonusEnergyStart: 1,
  },
  {
    id: "majin_buu",
    biome: "sacred_kai",
    bossCardId: 1074,
    sleeve: "0025",
    startingHp: 35000,
    aiDifficulty: "majin_buu",
    rewardZeni: 26_000,
    rewardXp: 210,
    preferredIcon: "Yellow",
    maxRarity: 4,
    bonusEnergyStart: 2,
  },
  {
    id: "goku_eogt",
    biome: "tournament_power",
    bossCardId: 1002,
    sleeve: "0030",
    startingHp: 40000,
    aiDifficulty: "goku_eogt",
    rewardZeni: 50_000,
    rewardXp: 300,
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
    level:
      tier.id === "goku_eogt"
        ? 100
        : tier.id === "majin_buu"
          ? 75
          : tier.id === "hardcore"
            ? 55
            : 25,
    isTutorial: false,
    key: tier.id,
    biome: tier.biome,
    bossCardId: tier.bossCardId,
    sleeve: tier.sleeve,
    startingHp: tier.startingHp,
    aiDifficulty: tier.aiDifficulty,
    rewardZeni: tier.rewardZeni,
    rewardXp: tier.rewardXp,
    preferredIcon: tier.preferredIcon,
    maxRarity: tier.maxRarity,
  });
}

export function getCampaignLevel(level: number): AiCampaignLevel {
  return AI_CAMPAIGN_LEVELS.find((l) => l.level === level) ?? AI_CAMPAIGN_LEVELS[0]!;
}

/** Generates a tailored deck for any AI Campaign level (1..100). Level 1 is intentionally ultra-weak. */
export function buildCampaignLevelDeck(levelDef: AiCampaignLevel): {
  mainCards: number[];
  spCards: number[];
  sleeve: string;
} {
  if (levelDef.isTutorial) {
    // Guaranteed-win tutorial deck: only weakest 1-2 cost vanilla characters, NO Guard, NO Events, NO SP.
    const punchingBags = CARD_LIST.filter(
      (c) =>
        c.type === "Character" &&
        c.cost <= 2 &&
        c.rarity === 1 &&
        !c.abilities.includes("Guard") &&
        !c.abilities.includes("Swift") &&
        !c.abilities.includes("Rush"),
    ).toSorted((a, b) => (a.attack ?? 0) + (a.hp ?? 0) - ((b.attack ?? 0) + (b.hp ?? 0)));
    const mainCards: number[] = [];
    const counts = new Map<number, number>();
    for (const c of punchingBags) {
      while ((counts.get(c.id) ?? 0) < 3 && mainCards.length < MAIN_DECK_SIZE) {
        counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
        mainCards.push(c.id);
      }
      if (mainCards.length >= MAIN_DECK_SIZE) break;
    }
    return { mainCards: mainCards.slice(0, MAIN_DECK_SIZE), spCards: [], sleeve: levelDef.sleeve };
  }

  const eligibleChars = CARD_LIST.filter(
    (c) => c.type === "Character" && c.rarity <= levelDef.maxRarity,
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

  for (const cost of [1, 2, 3, 4, 5, 6, 7]) {
    const bucket = eligibleChars.filter((c) => c.cost === cost);
    for (const c of bucket.slice(0, 3)) {
      add(c.id);
    }
  }
  for (const e of eligibleEvents.slice(0, 6)) {
    add(e.id);
  }
  for (const c of eligibleChars) {
    if (mainCards.length >= MAIN_DECK_SIZE) break;
    add(c.id);
  }

  const spCount = Math.min(MAX_SP_DECK_SIZE, Math.max(1, Math.ceil(levelDef.level / 20)));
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
