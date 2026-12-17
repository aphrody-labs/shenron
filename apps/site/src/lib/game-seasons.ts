// SPDX-License-Identifier: Apache-2.0
/**
 * Automatic PvP Season Meta (Dragon Ball Legends — 14-day rotating seasons)
 * and Active Celebration / Red-Blue Zone Meta (Dokkan Battle).
 * Pure deterministic date-driven engine: updates automatically every season without manual edits.
 */
import type { LegendsUnit } from "@/lib/legends-data";
import type { DokkanUnit } from "@/lib/dokkan-data";

export type LegendsSeasonTier = "Vedette" | "Tier Z" | "Tier S" | "Tier A" | "Standard";

export interface LegendsPvpSeason {
  seasonNumber: number;
  title: string;
  focusTags: readonly string[];
  focusEpisodes: readonly string[];
  daysRemaining: number;
  endsAtLabel: string;
}

const SEASON_ROTATIONS: ReadonlyArray<{
  title: string;
  focusTags: readonly string[];
  focusEpisodes: readonly string[];
}> = [
  {
    title: "Saison PvP — Choc des Guerriers Fusion & Saga Boo",
    focusTags: ["Guerrier fusionné", "Saiyan", "Fusion Warrior"],
    focusEpisodes: ["Saga Z - Majin Boo", "Saga Boo (Z)"],
  },
  {
    title: "Saison PvP — Suprématie des Films & Super Hero",
    focusTags: ["Film", "Ennemi puissant", "Saiyan métis", "Movies"],
    focusEpisodes: ["Saga des films", "Film : Super Hero", "Film : Broly"],
  },
  {
    title: "Saison PvP — Survie de l'Univers & Ki Divin",
    focusTags: ["Ki divin", "Représentant d'univers", "God Ki", "Universe Rep"],
    focusEpisodes: ["Tournoi du Pouvoir (S)", "Saga Survie de l'Univers"],
  },
  {
    title: "Saison PvP — Futur Désespéré & Lignée Royale",
    focusTags: ["Futur", "Lignée royale Vegeta", "Future", "Vegeta Clan"],
    focusEpisodes: ["Saga Futur de Trunks (S)", "Saga Futur (DBS)"],
  },
  {
    title: "Saison PvP — Héritage GT & DAIMA",
    focusTags: ["GT", "DAIMA", "Famille Goku", "Son Family"],
    focusEpisodes: ["Saga Dragon Ball GT", "Dragon Ball DAIMA", "Dragon Ball GT"],
  },
  {
    title: "Saison PvP — Terreur de Cell, Cyborgs & Régénération",
    focusTags: ["Cyborg", "Régénération", "Armée de Freezer", "Android", "Lineage of Evil"],
    focusEpisodes: ["Saga Z - Cell", "Saga Z - Freezer", "Saga Cell (Z)"],
  },
];

// Anchor date: Jan 1, 2025 = PvP Season #140 (every 14 days increments by 1)
const EPOCH_MS = Date.UTC(2025, 0, 1);
const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

export function getActiveLegendsPvpSeason(nowMs: number = Date.now()): LegendsPvpSeason {
  const elapsed = Math.max(0, nowMs - EPOCH_MS);
  const idx = Math.floor(elapsed / TWO_WEEKS_MS);
  const seasonNumber = 140 + idx;
  const nextResetMs = EPOCH_MS + (idx + 1) * TWO_WEEKS_MS;
  const daysRemaining = Math.max(1, Math.ceil((nextResetMs - nowMs) / (24 * 60 * 60 * 1000)));
  const rot = SEASON_ROTATIONS[idx % SEASON_ROTATIONS.length]!;
  const endDate = new Date(nextResetMs);
  const endsAtLabel = endDate.toLocaleDateString(undefined, { day: "2-digit", month: "short" });
  return {
    seasonNumber,
    title: rot.title,
    focusTags: rot.focusTags,
    focusEpisodes: rot.focusEpisodes,
    daysRemaining,
    endsAtLabel,
  };
}

export interface LegendsSeasonBoost {
  tier: LegendsSeasonTier;
  atkPct: number;
  defPct: number;
  aiScoreBonus: number;
  badgeColor: string;
}

export function getLegendsSeasonBoost(
  unit: LegendsUnit,
  season: LegendsPvpSeason,
): LegendsSeasonBoost {
  const rel = unit.releaseIndex ?? 999;
  const matchesFocus =
    unit.tags.some((t) => season.focusTags.includes(t)) ||
    season.focusEpisodes.includes(unit.episode);

  // Newest flagship units (top 22 most recent releases) get official Featured Boost!
  if (rel < 22 && (unit.rarity === "ULTRA" || unit.rarity === "LL" || unit.rarity === "SP")) {
    return {
      tier: "Vedette",
      atkPct: 20,
      defPct: 15,
      aiScoreBonus: 95,
      badgeColor: "#fbbf24",
    };
  }
  if (matchesFocus && (unit.rarity === "ULTRA" || unit.rarity === "LL" || unit.zenkaiEligible)) {
    return {
      tier: "Tier Z",
      atkPct: 16,
      defPct: 12,
      aiScoreBonus: 65,
      badgeColor: "#f472b6",
    };
  }
  if (matchesFocus || rel < 65) {
    return {
      tier: "Tier S",
      atkPct: 12,
      defPct: 10,
      aiScoreBonus: 40,
      badgeColor: "#38bdf8",
    };
  }
  if (unit.zenkaiEligible || rel < 160) {
    return {
      tier: "Tier A",
      atkPct: 8,
      defPct: 6,
      aiScoreBonus: 18,
      badgeColor: "#4ade80",
    };
  }
  return {
    tier: "Standard",
    atkPct: 0,
    defPct: 0,
    aiScoreBonus: 0,
    badgeColor: "#71717a",
  };
}

export interface DokkanMetaSeason {
  seasonNumber: number;
  title: string;
  featuredCategories: readonly string[];
  daysRemaining: number;
}

const DOKKAN_ROTATIONS: ReadonlyArray<{
  title: string;
  featuredCategories: readonly string[];
}> = [
  {
    title: "Méta Active — Super Héros & Survie de l'Univers (200 %)",
    featuredCategories: ["Super Heroes", "Representatives of Universe 7", "Realm of Gods"],
  },
  {
    title: "Méta Active — Boss des Films & Puissance Incontrôlable",
    featuredCategories: ["Movie Bosses", "Uncontrollable Power", "Pure Saiyans"],
  },
  {
    title: "Méta Active — Saga Majin Boo & Fusion / Potalas",
    featuredCategories: ["Majin Buu Saga", "Fusion", "Potara", "Kamehameha"],
  },
  {
    title: "Méta Active — Héros des Films & Combattants de la Terre",
    featuredCategories: ["Movie Heroes", "Earth-Bred Fighters", "Power Beyond Super Saiyan"],
  },
];

export function getActiveDokkanMetaSeason(nowMs: number = Date.now()): DokkanMetaSeason {
  const elapsed = Math.max(0, nowMs - EPOCH_MS);
  const idx = Math.floor(elapsed / TWO_WEEKS_MS);
  const nextResetMs = EPOCH_MS + (idx + 1) * TWO_WEEKS_MS;
  const daysRemaining = Math.max(1, Math.ceil((nextResetMs - nowMs) / (24 * 60 * 60 * 1000)));
  const rot = DOKKAN_ROTATIONS[idx % DOKKAN_ROTATIONS.length]!;
  return {
    seasonNumber: 90 + idx,
    title: rot.title,
    featuredCategories: rot.featuredCategories,
    daysRemaining,
  };
}

export function getDokkanSeasonBonus(unit: DokkanUnit, season: DokkanMetaSeason): number {
  const hits = unit.categories.filter((c) => season.featuredCategories.includes(c)).length;
  return hits * 15 + (unit.rarity === "LR" && hits > 0 ? 20 : 0);
}
