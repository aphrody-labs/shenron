// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { botCharacters, botCharacterVariants, botSagas, botTransformations } from "@/db/bot-schema";
import { assetUrl } from "@/lib/assets";
import {
  applyDenseTiedRanks,
  computeHypotheticalLogPowers,
  deriveCalibratedPwsTierFromLogPower,
  deriveDefaultFeats,
  deriveDefaultTierId,
  deriveDragonBallSpeed,
  isFullAngelEntry,
  normalizePwsTierCode,
  VALID_FEAT_TAGS,
  VALID_GAP_CONFIDENCE_LEVELS,
  VALID_SCALING_OPS,
  VALID_TIER_IDS,
  type PowerConsensusFeatTag,
  type PowerConsensusSagaId,
  type PowerConsensusScalingLink,
  type PowerConsensusScalingOp,
  type PowerConsensusSnapshot,
  type PowerConsensusTierId,
  type PowerGapConfidence,
  type PowerGapDirection,
  type PwsSpeedTier,
} from "@/lib/power-consensus-shared";
import {
  DB_CLASSIQUE_CALIBRATION_TIMESTAMP,
  DB_CLASSIQUE_NEW_CURATED_ENTRIES,
  DB_CLASSIQUE_SCALE_MAP,
} from "@/lib/pws-db-classique-scale";
import {
  DBZ_CALIBRATION_TIMESTAMP,
  DBZ_NEW_CURATED_ENTRIES,
  DBZ_SCALE_MAP,
} from "@/lib/pws-dbz-scale";
import {
  DBS_CALIBRATION_TIMESTAMP,
  DBS_NEW_CURATED_ENTRIES,
  DBS_SCALE_MAP,
} from "@/lib/pws-dbs-scale";
import {
  GT_DAIMA_OAV_CALIBRATION_TIMESTAMP,
  GT_DAIMA_OAV_NEW_CURATED_ENTRIES,
  GT_DAIMA_OAV_SCALE_MAP,
} from "@/lib/pws-gt-daima-oav-scale";
import {
  GLOBAL_CALIBRATION_TIMESTAMP,
  LOCKED_TOP_6_IDS,
  LOCKED_TOP_6_SET,
  SDBH_FILM_NEW_CURATED_ENTRIES,
  SDBH_GLOBAL_SCALE_MAP,
} from "@/lib/pws-sdbh-global-scale";

export type {
  PowerConsensusFeatTag,
  PowerConsensusSagaId,
  PowerConsensusScalingLink,
  PowerConsensusScalingOp,
  PowerConsensusSnapshot,
  PowerConsensusTierId,
  PowerGapConfidence,
  PowerGapDirection,
  PwsSpeedTier,
};

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows?: unknown }).rows)
  ) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

export interface PowerConsensusEntry {
  id: string;
  /** Unified global power rank across the entire Dragon Ball work */
  rank: number;
  sagaId: PowerConsensusSagaId;
  name: string;
  formLabel: string;
  wikiSlug: string;
  variantHint?: string;
  /** Verified official Dokkan Battle / DB Legends artwork for this exact character & form */
  tempGameArtUrl: string;
  tempGameArtLabel: "Dokkan Battle" | "DB Legends" | null;
  preferTempGameArt?: boolean;
  officialPowerNote?: string;
  justification: string;
  source: string;
  curated?: boolean;
  isVariant?: boolean;
}

export interface ResolvedPowerConsensusEntry extends PowerConsensusEntry {
  imageUrl: string | null;
  fallbackImageUrl: string | null;
  imageOrigin: "wiki" | "dokkan" | "legends" | "custom" | "none";
  wikiTitle: string | null;
  hidden?: boolean;
  isCustom?: boolean;
  tiedWithPrev?: boolean;
  tieGroupLabel?: string;
  tierId?: PowerConsensusTierId;
  speedTier?: PwsSpeedTier;
  feats?: PowerConsensusFeatTag[];
  reviewNote?: string;
  needsReview?: boolean;
  faqSlug?: string;
  /** Relative power multiplier over the next entry below OR over gapTargetId (>= 1.0, only when no official BP) */
  gapOverNext?: number;
  /** Optional explicit entry ID referenced for the power gap (instead of the entry directly below) */
  gapTargetId?: string;
  /** Direction of comparison vs gapTargetId ("stronger" = X×/+% stronger, "weaker" = X×/-% weaker) */
  gapDirection?: PowerGapDirection;
  /** Intuitive certainty level displayed next to the gap badge (e.g. "certain", "pas-trop-sur") */
  gapConfidence?: PowerGapConfidence;
  /** Optional uncertainty range lower bound (>= 1.0) */
  gapMin?: number;
  /** Optional uncertainty range upper bound (>= gapOverNext) */
  gapMax?: number;
  /** Optional custom description for the gap (e.g. "Légèrement supérieur grâce à l'endurance") */
  gapNote?: string;
}

export interface PowerConsensusEntryOverride {
  name?: string;
  formLabel?: string;
  sagaId?: PowerConsensusSagaId;
  officialPowerNote?: string;
  justification?: string;
  source?: string;
  imageUrl?: string;
  wikiSlug?: string;
  hidden?: boolean;
  tiedWithPrev?: boolean;
  tieGroupLabel?: string;
  tierId?: PowerConsensusTierId;
  speedTier?: PwsSpeedTier;
  feats?: PowerConsensusFeatTag[];
  reviewNote?: string;
  needsReview?: boolean;
  faqSlug?: string;
  gapOverNext?: number;
  gapTargetId?: string;
  gapDirection?: PowerGapDirection;
  gapConfidence?: PowerGapConfidence;
  gapMin?: number;
  gapMax?: number;
  gapNote?: string;
}

export interface PowerConsensusSagaMetaOverride {
  shortLabel?: string;
  title?: string;
  subtitle?: string;
  accentHex?: string;
}

export interface PowerConsensusCustomEntry {
  id: string;
  sagaId: PowerConsensusSagaId;
  name: string;
  formLabel: string;
  wikiSlug: string;
  imageUrl?: string;
  officialPowerNote?: string;
  justification: string;
  source: string;
}

export interface PowerConsensusSagaMeta {
  id: PowerConsensusSagaId;
  shortLabel: string;
  title: string;
  subtitle: string;
  bannerCls: string;
  pillCls: string;
  tagCls: string;
  ringCls: string;
  accentHex: string;
}

export interface PowerConsensusSavedConfig {
  sagaOrder?: PowerConsensusSagaId[];
  sagaMetaOverrides?: Partial<Record<PowerConsensusSagaId, PowerConsensusSagaMetaOverride>>;
  sagaOverrides?: Record<string, PowerConsensusSagaId>;
  entryOverrides?: Record<string, PowerConsensusEntryOverride>;
  customEntries?: PowerConsensusCustomEntry[];
  generalOrder?: string[];
  scalingLinks?: PowerConsensusScalingLink[];
  snapshots?: PowerConsensusSnapshot[];
  updatedAt?: string;
}

export const POWER_CONSENSUS_CONFIG_IDENTITY = "site:pws-consensus-v1";

/**
 * 19 Saga strata ordered strictly in the chronological order of the site's Frise Chronologique:
 * Dragon Ball Classique -> DBZ (Saiyan, Namek, Cell, Buu) -> Daima -> DBS (BoG, RF, Champa,
 * Goku Black, TdP, Broly, Moro, Granola, Black Freezer & Super Hero) -> DBGT -> Films DBZ -> SDBH/Xenoverse.
 */
export const POWER_CONSENSUS_SAGAS: readonly PowerConsensusSagaMeta[] = [
  {
    id: "db-classique",
    shortLabel: "Dragon Ball Classique",
    title: "Dragon Ball Classique (Tomes 1 à 16 · Âge 749-756)",
    subtitle:
      "Pilaf, 21e TB, Ruban Rouge, Baba, 22e TB, Piccolo Daimaō, Kami, Mr. Popo et 23e Tenkaichi Budōkai",
    bannerCls:
      "from-sky-400/28 via-blue-500/15 to-amber-400/10 border-sky-400/50 shadow-[0_12px_36px_-18px_rgba(56,189,248,0.5)]",
    pillCls: "bg-gradient-to-r from-sky-400 to-amber-300 text-black",
    tagCls: "border-sky-400/45 bg-sky-400/15 text-sky-200",
    ringCls: "ring-sky-400/60 group-hover:ring-sky-300",
    accentHex: "#38bdf8",
  },
  {
    id: "saiyan",
    shortLabel: "Saga Saiyan",
    title: "Saga Saiyan & Bardock (Tomes 17 à 20 · Âge 761-762)",
    subtitle:
      "Vegeta Oozaru (180k), Goku Kaioken ×4 (32k), Vegeta Base (18k), Goku (8k+), Nappa (4k), Raditz (1.5k) et Kaio du Nord",
    bannerCls:
      "from-orange-500/30 via-amber-500/15 to-red-500/10 border-orange-400/50 shadow-[0_12px_36px_-18px_rgba(251,146,60,0.5)]",
    pillCls: "bg-gradient-to-r from-orange-400 to-red-400 text-black",
    tagCls: "border-orange-400/45 bg-orange-400/15 text-orange-200",
    ringCls: "ring-orange-400/60 group-hover:ring-orange-300",
    accentHex: "#fb923c",
  },
  {
    id: "namek",
    shortLabel: "Saga Namek & Freezer",
    title: "Saga Namek & Freezer (Tomes 21 à 27 · Âge 762)",
    subtitle:
      "Goku SSJ (150M), Freezer 100% (120M), Forme Finale 50%, Formes 1-3, Commando Ginyu, Nail, Zabon et Dodoria",
    bannerCls:
      "from-purple-500/30 via-amber-400/15 to-yellow-500/10 border-purple-400/50 shadow-[0_12px_36px_-18px_rgba(192,132,252,0.5)]",
    pillCls: "bg-gradient-to-r from-purple-400 to-amber-300 text-black",
    tagCls: "border-purple-400/45 bg-purple-400/15 text-purple-200",
    ringCls: "ring-purple-400/60 group-hover:ring-purple-300",
    accentHex: "#a855f7",
  },
  {
    id: "cell",
    shortLabel: "Saga Cell & Cyborgs",
    title: "Saga Cyborgs & Cell (Tomes 28 à 35 · Âge 764-767)",
    subtitle:
      "Gohan SSJ2, Super Perfect Cell, Cell Parfait, Goku SSJ Maîtrisé, Cell Semi-Parfait, C-16, Piccolo-Kami, C-17, C-18",
    bannerCls:
      "from-emerald-400/28 via-green-500/15 to-lime-500/10 border-emerald-400/50 shadow-[0_12px_36px_-18px_rgba(52,211,153,0.5)]",
    pillCls: "bg-gradient-to-r from-emerald-400 to-lime-400 text-black",
    tagCls: "border-emerald-400/45 bg-emerald-400/15 text-emerald-200",
    ringCls: "ring-emerald-400/60 group-hover:ring-emerald-300",
    accentHex: "#34d399",
  },
  {
    id: "majin-buu",
    shortLabel: "Saga Majin Buu",
    title: "Saga Majin Buu & Great Saiyaman (Tomes 36 à 42 · Âge 774)",
    subtitle:
      "Vegetto SSJ, Kid Buu (Majin Buu Pur · plus puissant des Buu), Goku SSJ3, Buuhan, Buutenks, Gohan Ultime, Super Buu, Gotenks SSJ3",
    bannerCls:
      "from-pink-500/28 via-orange-500/15 to-amber-500/10 border-pink-400/50 shadow-[0_12px_36px_-18px_rgba(244,114,182,0.5)]",
    pillCls: "bg-gradient-to-r from-pink-400 to-orange-400 text-black",
    tagCls: "border-pink-400/45 bg-pink-400/15 text-pink-200",
    ringCls: "ring-pink-400/60 group-hover:ring-pink-300",
    accentHex: "#f472b6",
  },
  {
    id: "daima",
    shortLabel: "Dragon Ball Daima",
    title: "Saga Dragon Ball Daima (Royaume des Démons · Âge 775)",
    subtitle:
      "Rymus (Créateur des Univers), Goku SSJ4 Daima, Roi Gomah (Troisième Œil), Vegeta SSJ3, Majin Duu, Tamagami 1-2-3 et Glorio",
    bannerCls:
      "from-rose-500/30 via-orange-500/15 to-amber-400/10 border-rose-400/50 shadow-[0_12px_36px_-18px_rgba(251,113,133,0.5)]",
    pillCls: "bg-gradient-to-r from-rose-400 to-orange-400 text-black",
    tagCls: "border-rose-400/45 bg-rose-400/15 text-rose-200",
    ringCls: "ring-rose-400/60 group-hover:ring-rose-300",
    accentHex: "#fb7185",
  },
  {
    id: "battle-of-gods",
    shortLabel: "Battle of Gods",
    title: "Saga Battle of Gods (DBS · Âge 778)",
    subtitle: "Whis, Beerus (Dieu de la Destruction de l'Univers 7) et l'éveil du Super Saiyan God",
    bannerCls:
      "from-red-500/30 via-purple-500/15 to-amber-400/10 border-red-400/50 shadow-[0_12px_36px_-18px_rgba(248,113,113,0.55)]",
    pillCls: "bg-gradient-to-r from-red-400 to-amber-300 text-black",
    tagCls: "border-red-400/45 bg-red-400/15 text-red-200",
    ringCls: "ring-red-400/60 group-hover:ring-red-300",
    accentHex: "#f87171",
  },
  {
    id: "resurrection-f",
    shortLabel: "Résurrection 'F'",
    title: "Saga Résurrection 'F' (DBS · Âge 779)",
    subtitle: "Golden Freezer, Goku & Vegeta Super Saiyan Blue, Tagoma, Shisami, Sorbet et Jaco",
    bannerCls:
      "from-yellow-400/30 via-amber-500/15 to-cyan-500/10 border-yellow-400/50 shadow-[0_12px_36px_-18px_rgba(250,204,21,0.5)]",
    pillCls: "bg-gradient-to-r from-yellow-300 to-cyan-300 text-black",
    tagCls: "border-yellow-400/45 bg-yellow-400/15 text-yellow-200",
    ringCls: "ring-yellow-400/60 group-hover:ring-yellow-300",
    accentHex: "#facc15",
  },
  {
    id: "champa",
    shortLabel: "Univers 6 · Champa",
    title: "Saga Univers 6 · Tournoi de Champa (DBS · Âge 779)",
    subtitle: "Vados, Champa, Hit, Cabbe, Frost, Magetta, Botamo et Monaka",
    bannerCls:
      "from-amber-400/28 via-rose-500/15 to-purple-500/10 border-amber-400/50 shadow-[0_12px_36px_-18px_rgba(251,191,36,0.5)]",
    pillCls: "bg-gradient-to-r from-amber-300 to-rose-400 text-black",
    tagCls: "border-amber-400/45 bg-amber-400/15 text-amber-200",
    ringCls: "ring-amber-400/60 group-hover:ring-amber-300",
    accentHex: "#fbbf24",
  },
  {
    id: "goku-black",
    shortLabel: "Goku Black / Zamasu",
    title: "Saga Trunks du Futur · Goku Black (DBS · Âge 779)",
    subtitle:
      "Vegetto Super Saiyan Blue, Zamasu Fusionné, Goku Black SSJ Rosé, Trunks du Futur et Gowasu",
    bannerCls:
      "from-fuchsia-500/30 via-pink-500/15 to-rose-500/10 border-fuchsia-400/50 shadow-[0_12px_36px_-18px_rgba(232,121,249,0.5)]",
    pillCls: "bg-gradient-to-r from-fuchsia-400 to-pink-400 text-black",
    tagCls: "border-fuchsia-400/45 bg-fuchsia-400/15 text-fuchsia-200",
    ringCls: "ring-fuchsia-400/60 group-hover:ring-fuchsia-300",
    accentHex: "#e879f9",
  },
  {
    id: "tdp",
    shortLabel: "Tournoi du Pouvoir",
    title: "Saga Survie de l'Univers · Tournoi du Pouvoir (DBS · Âge 780)",
    subtitle:
      "Zen'ō, Grand Prêtre, Dieux de la Destruction & Anges des 12 Univers, Jiren, Goku UI, Toppo, Kefla",
    bannerCls:
      "from-violet-500/30 via-amber-400/15 to-fuchsia-500/10 border-violet-400/50 shadow-[0_12px_36px_-18px_rgba(167,139,250,0.55)]",
    pillCls: "bg-gradient-to-r from-violet-400 to-amber-300 text-black",
    tagCls: "border-violet-400/45 bg-violet-400/15 text-violet-200",
    ringCls: "ring-violet-400/60 group-hover:ring-violet-300",
    accentHex: "#a78bfa",
  },
  {
    id: "broly-dbs",
    shortLabel: "DBS : Broly",
    title: "Saga Broly (Dragon Ball Super : Broly · Âge 780)",
    subtitle: "Gogeta Super Saiyan Blue, Broly Pleine Puissance, Paragus, Cheelai et Lemo",
    bannerCls:
      "from-lime-400/28 via-emerald-500/15 to-cyan-500/10 border-lime-400/50 shadow-[0_12px_36px_-18px_rgba(163,230,53,0.5)]",
    pillCls: "bg-gradient-to-r from-lime-300 to-emerald-400 text-black",
    tagCls: "border-lime-400/45 bg-lime-400/15 text-lime-200",
    ringCls: "ring-lime-400/60 group-hover:ring-lime-300",
    accentHex: "#a3e635",
  },
  {
    id: "moro",
    shortLabel: "Saga Moro",
    title: "Saga Moro · Prisonnier de la Patrouille Galactique (DBS · Âge 780-781)",
    subtitle: "Moro (7-3 / Merus), Merus, Saganbo, Seven-Three et la Patrouille Galactique",
    bannerCls:
      "from-blue-500/30 via-indigo-500/15 to-cyan-500/10 border-blue-400/50 shadow-[0_12px_36px_-18px_rgba(96,165,250,0.5)]",
    pillCls: "bg-gradient-to-r from-blue-400 to-cyan-300 text-black",
    tagCls: "border-blue-400/45 bg-blue-400/15 text-blue-200",
    ringCls: "ring-blue-400/60 group-hover:ring-blue-300",
    accentHex: "#60a5fa",
  },
  {
    id: "granola",
    shortLabel: "Saga Granola",
    title: "Saga Granola le Survivant (DBS Manga · Âge 781)",
    subtitle: "Goku True Ultra Instinct, Vegeta Ultra Ego, Gas, Granola et le clan Heater",
    bannerCls:
      "from-purple-500/30 via-fuchsia-500/15 to-emerald-400/10 border-purple-400/50 shadow-[0_12px_36px_-18px_rgba(192,132,252,0.55)]",
    pillCls: "bg-gradient-to-r from-purple-400 to-emerald-300 text-black",
    tagCls: "border-purple-400/45 bg-purple-400/15 text-purple-200",
    ringCls: "ring-purple-400/60 group-hover:ring-purple-300",
    accentHex: "#c084fc",
  },
  {
    id: "black-frieza-super-hero",
    shortLabel: "Black Freezer & Super Hero",
    title: "Sagas Black Freezer & Super Hero (DBS · Âge 781-783)",
    subtitle: "Black Freezer, Gohan Beast, Goku MUI, Orange Piccolo, Cell Max, Gamma 1 & Gamma 2",
    bannerCls:
      "from-cyan-400/30 via-sky-500/15 to-violet-500/10 border-cyan-400/50 shadow-[0_12px_36px_-18px_rgba(34,211,238,0.55)]",
    pillCls: "bg-gradient-to-r from-cyan-300 to-sky-400 text-black",
    tagCls: "border-cyan-400/45 bg-cyan-400/15 text-cyan-200",
    ringCls: "ring-cyan-400/60 group-hover:ring-cyan-300",
    accentHex: "#22d3ee",
  },
  {
    id: "dbgt",
    shortLabel: "Dragon Ball GT",
    title: "Saga Dragon Ball GT (Âge 789-790)",
    subtitle:
      "Gogeta SSJ4, Oméga Shenron, Goku & Vegeta SSJ4, Super C-17, Baby Vegeta et Dragons Maléfiques",
    bannerCls:
      "from-rose-600/30 via-red-500/15 to-yellow-500/10 border-rose-500/50 shadow-[0_12px_36px_-18px_rgba(244,63,94,0.5)]",
    pillCls: "bg-gradient-to-r from-rose-400 to-yellow-300 text-black",
    tagCls: "border-rose-400/45 bg-rose-400/15 text-rose-200",
    ringCls: "ring-rose-400/60 group-hover:ring-rose-300",
    accentHex: "#f43f5e",
  },
  {
    id: "films-dbz",
    shortLabel: "Films DBZ & OAV",
    title: "Films Dragon Ball Z & OAV",
    subtitle:
      "Gogeta SSJ, Super Janemba, Hirudegarn, Broly DBZ, Bojack, Cooler, C-13, Slugh et Thalès",
    bannerCls:
      "from-teal-400/28 via-emerald-500/15 to-cyan-500/10 border-teal-400/50 shadow-[0_12px_36px_-18px_rgba(45,212,191,0.5)]",
    pillCls: "bg-gradient-to-r from-teal-300 to-emerald-400 text-black",
    tagCls: "border-teal-400/45 bg-teal-400/15 text-teal-200",
    ringCls: "ring-teal-400/60 group-hover:ring-teal-300",
    accentHex: "#2dd4bf",
  },
  {
    id: "sdbh-xenoverse",
    shortLabel: "SDBH & Xenoverse",
    title: "Super Dragon Ball Heroes, Xenoverse & DBO",
    subtitle:
      "Goku CC, Patrouille du Temps (Xeno), Fu, Hearts, Cumber, Demigra et guerriers spatio-temporels",
    bannerCls:
      "from-indigo-500/30 via-blue-500/15 to-amber-400/10 border-indigo-400/50 shadow-[0_12px_36px_-18px_rgba(129,140,248,0.55)]",
    pillCls: "bg-gradient-to-r from-indigo-400 to-amber-300 text-black",
    tagCls: "border-indigo-400/45 bg-indigo-400/15 text-indigo-200",
    ringCls: "ring-indigo-400/60 group-hover:ring-indigo-300",
    accentHex: "#818cf8",
  },
  {
    id: "hors-serie",
    shortLabel: "Autres & Récits Spéciaux",
    title: "Autres Personnages & Récits Spéciaux",
    subtitle: "Personnages secondaires et apparitions spéciales de l'encyclopédie Dragon Ball FR",
    bannerCls:
      "from-slate-400/25 via-indigo-500/15 to-purple-500/10 border-slate-400/45 shadow-[0_12px_36px_-18px_rgba(148,163,184,0.45)]",
    pillCls: "bg-gradient-to-r from-slate-300 to-indigo-300 text-black",
    tagCls: "border-slate-400/45 bg-slate-400/15 text-slate-200",
    ringCls: "ring-slate-400/60 group-hover:ring-slate-300",
    accentHex: "#94a3b8",
  },
] as const;

export const VALID_SAGA_IDS = new Set<PowerConsensusSagaId>(POWER_CONSENSUS_SAGAS.map((s) => s.id));

/**
 * Hand-analyzed, strictly dissociated canonical power anchors.
 * Every distinct form (e.g. Cell Parfait vs Super Perfect Cell, Buuhan vs Buutenks vs Super Buu vs Kid Buu,
 * Freezer 1ère Forme vs 50% vs 100% vs Golden RF vs Golden TdP vs Black, Goku UI Signe vs TUI vs MUI)
 * is its own separate entry with its own global rank and Saga placement.
 */
export const POWER_CONSENSUS_ENTRIES: readonly PowerConsensusEntry[] = [
  // ── SOMMET COSMIQUE (répartis dans leurs sagas : TdP, BoG, Champa) ──
  {
    id: "pws-zeno",
    rank: 1,
    sagaId: "tdp",
    name: "Zen'ō",
    formLabel: "Roi de Tout (Multivers)",
    wikiSlug: "zeno",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Souverain absolu des 12 Univers. Sans être un combattant martial, il peut effacer instantanément des univers entiers et des lignes temporelles sans aucune opposition.",
    source: "Manga DBS T.2-T.9 (Ch. 13, 26, 33-42) · Anime DBS",
  },
  {
    id: "pws-rymus",
    rank: 2,
    sagaId: "daima",
    name: "Rymus",
    formLabel: "Autorité Suprême · Créateur des Univers (Daima)",
    wikiSlug: "rymus",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Entité cosmologique suprême ayant créé les Univers sur requête du Roi Suprême des Démons dans Dragon Ball Daima. Figure au sommet absolu de la cosmologie Dragon Ball.",
    source: "Dragon Ball Daima (Ep. 10) · Dossier DBFR Kid Buu & Cosmologie",
  },
  {
    id: "pws-grand-pretre",
    rank: 3,
    sagaId: "tdp",
    name: "Grand Prêtre (Daishinkan)",
    formLabel: "Père des Anges · Sommet martial du Multivers",
    wikiSlug: "grand-pretre",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Whis affirme explicitement qu'il ne lui arrive même pas à la cheville. Dans le manga et l'animé DBS, il est présenté comme le combattant le plus puissant de tous les univers.",
    source: "Manga DBS T.3 Ch. 18 · Anime DBS · Dossier DBFR Ultra Instinct",
  },
  {
    id: "pws-whis",
    rank: 4,
    sagaId: "battle-of-gods",
    name: "Whis",
    formLabel: "Ange Guide de l'Univers 7 · Ultra Instinct permanent",
    wikiSlug: "whis",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0732_Whis_732.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Maître de Beerus en état d'Ultra Instinct constant. Neutralise Beerus d'un seul coup et esquive sans effort Goku UI et Broly déchaîné.",
    source: "Film Battle of Gods · Manga DBS Ch. 68-71 · Dossier DBFR Ultra Instinct",
  },
  {
    id: "pws-vados",
    rank: 5,
    sagaId: "champa",
    name: "Vados",
    formLabel: "Ange Guide de l'Univers 6 · Ultra Instinct permanent",
    wikiSlug: "vados",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Sœur aînée de Whis et maître de Champa. Whis précise qu'elle était autrefois supérieure à lui avant qu'il ne s'entraîne pendant mille ans.",
    source: "Manga DBS Ch. 5 · Anime DBS Ep. 18",
  },
  {
    id: "pws-beerus",
    rank: 6,
    sagaId: "battle-of-gods",
    name: "Beerus",
    formLabel: "Dieu de la Destruction (Univers 7)",
    wikiSlug: "bills",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0616_Beerus_616.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Plafond de l'Univers 7 toujours hors de portée de Goku et Vegeta dans le manga DBS : il résiste seul à tous les autres Dieux de la Destruction réunis et écrase Vegeta SSJBE post-Moro.",
    source: "Film Battle of Gods · Manga DBS Ch. 28-29, 69, 103 · Dossier DBFR Ki Divin",
  },
  {
    id: "pws-champa",
    rank: 7,
    sagaId: "champa",
    name: "Champa",
    formLabel: "Dieu de la Destruction (Univers 6)",
    wikiSlug: "champa-dieu-de-la-destruction",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Frère jumeau de Beerus. Légèrement inférieur en endurance par manque d'entretien physique, mais capable de détruire deux univers lors d'un affrontement direct avec Beerus.",
    source: "Manga DBS Ch. 5-6, Ch. 28-29",
  },
  {
    id: "pws-vermoudh",
    rank: 8,
    sagaId: "tdp",
    name: "Vermoudh (Belmod)",
    formLabel: "Dieu de la Destruction (Univers 11)",
    wikiSlug: "vermoudh",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Dieu de la Destruction de l'Univers 11, capable de piéger simultanément les autres Dieux de la Destruction lors du match d'exhibition du Tournoi du Pouvoir.",
    source: "Manga DBS Ch. 28-30",
  },

  // ── SDBH & XENOVERSE ──
  {
    id: "pws-goku-cc",
    rank: 9,
    sagaId: "sdbh-xenoverse",
    name: "Son Goku CC (Capsule Corp)",
    formLabel: "Ultra Instinct · Arbre de l'Univers",
    wikiSlug: "son-goku-cc",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Version Super Dragon Ball Heroes de Goku imprégnée de l'énergie de l'Arbre de l'Univers. Surclasse Fu Roi des Ténèbres et les menaces multiverselles de SDBH.",
    source: "Super Dragon Ball Heroes (Big Bang / Ultra God Mission)",
  },
  {
    id: "pws-goku-xeno",
    rank: 10,
    sagaId: "sdbh-xenoverse",
    name: "Son Goku Xeno",
    formLabel: "Super Saiyan 4 Limit Breaker · Patrouille du Temps",
    wikiSlug: "son-goku-xeno",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Agent d'élite de la Patrouille du Temps maîtrisant le SSJ4 Limit Breaker face aux dieux démons et anomalies temporelles de SDBH / Xenoverse.",
    source: "Super Dragon Ball Heroes · Dragon Ball Xenoverse",
  },
  {
    id: "pws-broly-xeno",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Broly (Xeno)",
    formLabel: "Super Saiyan 4 Limit Breaker",
    wikiSlug: "broly-xeno",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Force déchaînée de SDBH contraignant Vegetto Blue et Vegetto Xeno SSJ4 Limit Breaker à unir leurs forces.",
    source: "Super Dragon Ball Heroes (Big Bang Mission)",
  },
  {
    id: "pws-gogeta-cc",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Gogeta CC (Super Saiyan Blue Évolué)",
    formLabel: "Fusion Métamol Capsule Corp · SDBH",
    wikiSlug: "gogeta-dbs",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0729_GogetaSSGSS_729.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Fusion ultime de Goku CC et Vegeta CC dépassant le Super Saiyan Blue pour vaincre Super Hearts et Crimson-Masked Saiyan.",
    source: "Super Dragon Ball Heroes (Big Bang / Ultra God Mission)",
  },
  {
    id: "pws-vegetto-xeno",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Vegetto Xeno (SSJ4 Limit Breaker)",
    formLabel: "Fusion Potara Patrouille du Temps · SDBH",
    wikiSlug: "vegetto",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0751_GogetaSS4_751.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Fusion Potara de Goku Xeno et Vegeta Xeno dépassant le Super Saiyan 4 face à Broly Xeno et Mechikabura.",
    source: "Super Dragon Ball Heroes (Big Bang Mission)",
  },
  {
    id: "pws-vegeta-cc",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Vegeta CC (Super Saiyan Blue Berserk Maîtrisé)",
    formLabel: "Ki Maléfique dompté · Capsule Corp",
    wikiSlug: "vegeta",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0690_VegetaSSGSSEvo_690.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Version SDBH de Vegeta parvenant à maîtriser le Ki maléfique au-delà du Super Saiyan Blue Évolué.",
    source: "Super Dragon Ball Heroes (Big Bang Mission)",
  },
  {
    id: "pws-vegeta-xeno",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Vegeta Xeno (SSJ4 Limit Breaker)",
    formLabel: "Patrouille du Temps · Super Saiyan 4 Limite Dépassée",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0751_VegetaSS4_751.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Partenaire de Goku Xeno au sein de la Patrouille du Temps, capable d'éveiller le SSJ4 Limit Breaker.",
    source: "Super Dragon Ball Heroes · Xenoverse",
  },
  {
    id: "pws-mechikabura",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Mechikabura (Roi Sombre · Pouvoir du Temps)",
    formLabel: "Souverain du Royaume des Démons · SDBH",
    wikiSlug: "dieu-demon-demigra",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Antagoniste suprême de l'arc Royaume des Démons Sombres dans SDBH, absorbant l'histoire entière avant d'être scellé par Trunks Xeno et Chronoa.",
    source: "Super Dragon Ball Heroes (Dark Demon Realm Mission)",
  },
  {
    id: "pws-hearts",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Super Hearts (Graine de l'Univers)",
    formLabel: "Forme Ultime · Arc Conflit Universel",
    wikiSlug: "fu",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Antagoniste principal de l'arc Conflit Universel de SDBH. Absorbe la Graine de l'Univers pour menacer les Dieux et force la fusion en Gogeta Blue.",
    source: "Super Dragon Ball Heroes (Universe Mission)",
  },
  {
    id: "pws-crimson-masked",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Saiyan au Masque Pourpre (Goku Black Rosé 3)",
    formLabel: "Super Saiyan Rosé 3 / Pleine Puissance · SDBH",
    wikiSlug: "son-goku-black",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0726_GokuBlackXV2_726.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Version alternative de Goku Black ayant éliminé 99 Son Goku à travers les lignes temporelles pour éveiller le Super Saiyan Rosé 3.",
    source: "Super Dragon Ball Heroes (Big Bang Mission)",
  },
  {
    id: "pws-cumber",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Cumber (Le Saiyan Maléfique)",
    formLabel: "Ki Maléfique & Super Saiyan 3 · Planète Prison",
    wikiSlug: "broly-xeno",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Ancien Saiyan surpuissant libéré par Fu sur la Planète Prison, tenant tête à Vegetto Blue Kaioken et Goku Ultra Instinct.",
    source: "Super Dragon Ball Heroes (Prison Planet / Universe Mission)",
  },
  {
    id: "pws-trunks-xeno",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Trunks Xeno (Super Saiyan God)",
    formLabel: "Patrouilleur du Temps · Épée de Clé",
    wikiSlug: "trunks-du-futur",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0728_TrunksXV2_728.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Pilier de la Patrouille du Temps dans Xenoverse et SDBH, éveillant le Super Saiyan God pour affronter Mechikabura.",
    source: "Dragon Ball Xenoverse 1-2 · Super Dragon Ball Heroes",
  },
  {
    id: "pws-goku-fortnite",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Son Goku (Fortnite)",
    formLabel: "Collaboration officielle Dragon Ball × Fortnite (Base / SSJ / SSB / UI)",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0718_GokuSSGSS_718.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Version crossover officielle de Son Goku dans Fortnite (Août 2022), équipé du Kamehameha mythique, du Nuage Magique et de ses transformations jusqu'à l'Ultra Instinct face aux menaces du Point Zéro.",
    source: "Collaboration officielle Dragon Ball Super × Fortnite (Epic Games / Toei)",
  },
  {
    id: "pws-c21-majin",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "C-21 (Forme Majin · Mal Pur)",
    formLabel: "Cellules de Buu, Saiyans & Freezer · FighterZ",
    wikiSlug: "c-21",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Antagoniste principale de Dragon Ball FighterZ (design Akira Toriyama), combinant les cellules des plus puissants guerriers et l'absorption Majin.",
    source: "Dragon Ball FighterZ (Supervision Akira Toriyama)",
  },
  {
    id: "pws-giblet",
    rank: 11,
    sagaId: "sdbh-xenoverse",
    name: "Giblet (Super Saiyan God · Ki Sombre)",
    formLabel: "Frère jumeau de Shallot · Dragon Ball Legends",
    wikiSlug: "shallot",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Saiyan ancien et frère jumeau de Shallot dans l'histoire originale de Dragon Ball Legends (design Akira Toriyama), maîtrisant le Super Saiyan God et le Ki Sombre avant de fusionner en Shallet.",
    source: "Dragon Ball Legends (Supervision Akira Toriyama)",
  },

  // ── BLACK FREEZER & SUPER HERO / GRANOLA / BROLY ──
  {
    id: "pws-black-freezer",
    rank: 12,
    sagaId: "black-frieza-super-hero",
    name: "Black Freezer",
    formLabel: "10 ans en Salle dimensionnelle",
    wikiSlug: "freezer",
    variantHint: "Black",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Mortel le plus puissant apparu à ce jour dans le manga DBS : tue Gas à son apogée d'un coup, puis met K.-O. simultanément Goku True UI et Vegeta Ultra Ego en un seul assaut.",
    source: "Manga DBS T.20 Ch. 87",
  },
  {
    id: "pws-gogeta-blue",
    rank: 13,
    sagaId: "broly-dbs",
    name: "Gogeta Super Saiyan Blue",
    formLabel: "Fusion Métamol · DBS : Broly",
    wikiSlug: "gogeta-dbs",
    variantHint: "Blue",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0729_GogetaSSGSS_729.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Domine nettement Broly Super Saiyan Pleine Puissance dès son passage en Super Saiyan Blue, sans encaisser un seul coup décisif.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-gohan-beast",
    rank: 14,
    sagaId: "black-frieza-super-hero",
    name: "Son Gohan Beast",
    formLabel: "Éveil Ultime · Arc Super Hero",
    wikiSlug: "son-gohan",
    variantHint: "Beast",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0752_GohanSHB_752.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Écrase Cell Max sans difficulté puis fait jeu égal avec Goku Ultra Instinct Maîtrisé sur la planète de Beerus, perçant même sa garde par un pic de vitesse.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 102-103",
  },
  {
    id: "pws-gohan-ultime-sh",
    rank: 14,
    sagaId: "black-frieza-super-hero",
    name: "Son Gohan Ultime (Arc Super Hero)",
    formLabel: "Potentiel réveillé face à Gamma 1",
    wikiSlug: "son-gohan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0579_GohanSHU_579.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Retrouve son état Ultime face à Gamma 1 et prend le dessus sur l'androïde avant l'éveil de la forme Beast face à Cell Max.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 95-98",
  },
  {
    id: "pws-goku-mui",
    rank: 15,
    sagaId: "black-frieza-super-hero",
    name: "Son Goku (Ultra Instinct Maîtrisé)",
    formLabel: "MUI · Chapitres 102-103",
    wikiSlug: "son-goku",
    variantHint: "Ultra Instinct",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0688_GokuUI_688.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Forme argentée maîtrisée de Goku après l'arc Granola, affrontant Gohan Beast d'égal à égal sur la planète de Beerus.",
    source: "Manga DBS Ch. 102-103",
  },
  {
    id: "pws-goku-tui",
    rank: 16,
    sagaId: "granola",
    name: "Son Goku (True Ultra Instinct)",
    formLabel: "UI Émotionnel · Saga Granola",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1020310_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Adaptation personnelle de l'Ultra Instinct Signe permettant à Goku d'utiliser ses émotions de Saiyan pour prendre l'avantage sur Gas avant son ultime sacrifice vital.",
    source: "Manga DBS T.20 Ch. 85-86",
  },
  {
    id: "pws-vegeta-ue",
    rank: 17,
    sagaId: "granola",
    name: "Vegeta (Ultra Ego)",
    formLabel: "Voie de la Destruction · Saga Granola",
    wikiSlug: "vegeta",
    variantHint: "Ultra Ego",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Forme enseignée par Beerus dont la puissance croît avec l'ardeur au combat. Rivalise directement avec Granola, Gas et Goku True UI.",
    source: "Manga DBS Ch. 74-86",
  },
  {
    id: "pws-broly-dbs",
    rank: 18,
    sagaId: "broly-dbs",
    name: "Broly (Pleine Puissance)",
    formLabel: "Super Saiyan Full Power & Maîtrisé",
    wikiSlug: "broly-dbs",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0730_BrolyBFP_730.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Surclasse Goku et Vegeta Super Saiyan Blue ensemble dans DBS : Broly, puis maîtrise son Super Saiyan face à Gohan Beast dans le chapitre 103.",
    source: "Film DBS : Broly · Manga DBS Ch. 103",
  },
  {
    id: "pws-broly-dbs-ssj",
    rank: 18,
    sagaId: "broly-dbs",
    name: "Broly (Super Saiyan)",
    formLabel: "Éveil après la mort de Paragus",
    wikiSlug: "broly-dbs",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0730_BrolyBSS1_730.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Écrase Goku et Vegeta Super Saiyan Blue ainsi que Golden Freezer pendant une heure entière avant d'affronter Gogeta.",
    source: "Film DBS : Broly (2018)",
  },
  {
    id: "pws-goku-ssjb-broly",
    rank: 19,
    sagaId: "broly-dbs",
    name: "Son Goku Super Saiyan Blue",
    formLabel: "Contre Broly Colère (Ikari) & Broly SSJ",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0718_GokuSSGSS_718.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Prend l'avantage sur Broly Ikari avant d'être submergé par l'éveil Super Saiyan de Broly, forçant le repli vers Piccolo pour préparer la fusion en Gogeta.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-vegeta-ssjb-broly",
    rank: 19,
    sagaId: "broly-dbs",
    name: "Vegeta Super Saiyan Blue",
    formLabel: "Duo avec Goku Blue contre Broly SSJ",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0718_VegetaSSGSS_718.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Combine son Galick Gun avec le Kamehameha de Goku Blue contre Broly Super Saiyan avant d'accepter la danse de la fusion.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-golden-freezer-broly",
    rank: 19,
    sagaId: "broly-dbs",
    name: "Golden Freezer (Résistance 1 heure)",
    formLabel: "Encaisse Broly Super Saiyan pendant la fusion",
    wikiSlug: "freezer",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0737_FriezaGold_737.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Après avoir tué Paragus pour déclencher la colère de Broly, résiste pendant une heure entière aux assauts de Broly Super Saiyan.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-goku-ssjg-broly",
    rank: 19,
    sagaId: "broly-dbs",
    name: "Son Goku Super Saiyan God",
    formLabel: "God Bind · Contre Broly Ikari",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0711_GokuSSG_711.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Immobilise brièvement Broly Ikari avec le God Bind et tente de le calmer avant que la rage de Broly ne brise sa technique.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-goku-ssj-broly",
    rank: 19,
    sagaId: "broly-dbs",
    name: "Son Goku Super Saiyan",
    formLabel: "Échauffement contre Broly Base · Banquise",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0680_GokuSS1_680.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Prend le relais de Vegeta et pousse Broly à s'adapter encore davantage avant de passer en Super Saiyan God.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-vegeta-ssj-broly",
    rank: 19,
    sagaId: "broly-dbs",
    name: "Vegeta Super Saiyan",
    formLabel: "Premier duel contre Broly Base · Banquise",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0478_VegetaSS1_478.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Domine d'abord Broly en Super Saiyan avant que la croissance exponentielle de Broly ne le force à passer en Super Saiyan God.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-berryblue",
    rank: 95,
    sagaId: "broly-dbs",
    name: "Berryblue",
    formLabel: "Conseillère personnelle de Freezer",
    wikiSlug: "kikono",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Ancienne conseillère de Freezer aux côtés de Kikono, seule subalterne osant lui parler franchement de son souhait de grandir de 5 cm.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-broly-ikari",
    rank: 18,
    sagaId: "broly-dbs",
    name: "Broly (Colère · Ikari)",
    formLabel: "Pouvoir de l'Oozaru sous forme humaine",
    wikiSlug: "broly-dbs",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0730_BrolyB_730.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Canalise la puissance ×10 du Gorille Géant sans se transformer : surclasse Vegeta et Goku Super Saiyan God et tient tête au Super Saiyan Blue.",
    source: "Film DBS : Broly (2018)",
  },
  {
    id: "pws-goku-mui-granola",
    rank: 16,
    sagaId: "granola",
    name: "Son Goku (Ultra Instinct Maîtrisé · Arc Granola)",
    formLabel: "Forme argentée · Avant True Ultra Instinct",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0688_GokuUI_688.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Affronte Granola puis Gas en Ultra Instinct argenté avant de comprendre que sa nature Saiyan s'accorde mieux avec le True Ultra Instinct.",
    source: "Manga DBS T.17-T.19 (Ch. 73-84)",
  },
  {
    id: "pws-vegeta-ssjbe-granola",
    rank: 17,
    sagaId: "granola",
    name: "Vegeta (Super Saiyan Blue Évolué · Arc Granola)",
    formLabel: "Entraînement Hakai · Avant Ultra Ego",
    wikiSlug: "vegeta",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0690_VegetaSSGSSEvo_690.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Utilise le Hakai enseigné par Beerus en Super Saiyan Blue Évolué contre Granola avant d'éveiller l'Ultra Ego.",
    source: "Manga DBS T.17 Ch. 74",
  },
  {
    id: "pws-gas-berserk",
    rank: 19,
    sagaId: "granola",
    name: "Gas (Instinct Primal · Déchaîné)",
    formLabel: "Sceau frontal retiré · Avant contrôle total",
    wikiSlug: "gas-heater",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Une fois son pendentif brisé par Elec, Gas libère sa forme géante bestiale avant de reprendre conscience en s'inspirant du souvenir de Bardock.",
    source: "Manga DBS T.18 Ch. 80-81",
  },
  {
    id: "pws-gas-base",
    rank: 20,
    sagaId: "granola",
    name: "Gas (Base · Avant le vœu de Toronbo)",
    formLabel: "Guerrier le plus fort du clan Heater",
    wikiSlug: "gas-heater",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Déjà redouté dans tout l'univers avant le vœu d'Elec, ayant affronté Bardock sur la Planète Céréale quarante ans plus tôt.",
    source: "Manga DBS T.16-T.18 (Ch. 68-78, 82-83)",
  },
  {
    id: "pws-granola-2eyes",
    rank: 20,
    sagaId: "granola",
    name: "Granola (Deux Yeux Rouges Éveillés)",
    formLabel: "Éveil complet Céréalien · Contre Vegeta Ultra Ego & Gas",
    wikiSlug: "granola",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Poussé dans ses retranchements par Vegeta Ultra Ego, il éveille son second œil rouge et atteint le sommet absolu de sa puissance Céréalienne.",
    source: "Manga DBS T.17-T.18 (Ch. 75-80)",
  },
  {
    id: "pws-bardock-granola",
    rank: 20,
    sagaId: "granola",
    name: "Bardock (Combat contre Gas · Planète Céréale)",
    formLabel: "Dépassement de limites · Flashback",
    wikiSlug: "bardock",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0725_Bardock_725.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Protège Monite, Granola et sa mère sur la Planète Céréale : brise ses limites en plein combat pour vaincre Gas déchaîné.",
    source: "Manga DBS T.19 Ch. 82-83",
  },
  {
    id: "pws-gas",
    rank: 19,
    sagaId: "granola",
    name: "Gas (Heater · Apogée)",
    formLabel: "Vœu Toronbo · Espérance de vie consumée",
    wikiSlug: "gas-heater",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Hissé au sommet de l'Univers 7 par le vœu d'Elec. Accule simultanément Goku True UI, Vegeta Ultra Ego et Granola avant l'arrivée de Black Freezer.",
    source: "Manga DBS T.18-T.20 (Ch. 78-87)",
  },
  {
    id: "pws-granola",
    rank: 20,
    sagaId: "granola",
    name: "Granola",
    formLabel: "Survivant Céréalien · Œil Droit Éveillé",
    wikiSlug: "granola",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Devenu temporairement le mortel le plus fort de l'Univers 7 via les Dragon Balls de Céréale. Surclasse Goku UI et tient tête à Vegeta Ultra Ego.",
    source: "Manga DBS T.16-T.19 (Ch. 70-86)",
  },
  {
    id: "pws-orange-piccolo",
    rank: 21,
    sagaId: "black-frieza-super-hero",
    name: "Orange Piccolo",
    formLabel: "Bonus de Shenron · Forme Orange",
    wikiSlug: "piccolo-orange",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0752_OrangePiccolo_752.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Akira Toriyama déclare qu'Orange Piccolo atteint un niveau rivalisant avec Goku et compagnie. Met Gamma 2 K.-O. d'un coup et retient Cell Max.",
    source: "Déclaration Akira Toriyama (2022) · Manga DBS Ch. 96-99",
  },
  {
    id: "pws-piccolo-potential",
    rank: 21,
    sagaId: "black-frieza-super-hero",
    name: "Piccolo (Potentiel Éveillé)",
    formLabel: "Vœu de Shenron · Avant forme Orange",
    wikiSlug: "piccolo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0551_PiccoloSHAP_551.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Premier stade du vœu de Shenron : rend Piccolo nettement plus puissant face à Gamma 2 avant le déclenchement du « petit bonus » Orange Piccolo.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 94-95",
  },
  {
    id: "pws-broly-controlled-sh",
    rank: 18,
    sagaId: "black-frieza-super-hero",
    name: "Broly (Super Saiyan Maîtrisé · Planète de Beerus)",
    formLabel: "Contrôle total du SSJ · Chapitre 103",
    wikiSlug: "broly-dbs",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0730_BrolyBSS1_730.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Inspiré par le contrôle de Gohan Beast sur la planète de Beerus, Broly parvient pour la première fois à maîtriser son Super Saiyan sans perdre la raison.",
    source: "Manga DBS Ch. 103",
  },
  {
    id: "pws-vegeta-sh",
    rank: 22,
    sagaId: "black-frieza-super-hero",
    name: "Vegeta (Base · Planète de Beerus)",
    formLabel: "Vainqueur du duel sans transformation contre Goku",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0707_Vegeta_707.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Remporte enfin son duel d'entraînement sans transformation face à Son Goku sur la planète de Beerus en perfectionnant la gestion mentale de son énergie.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 100",
  },
  {
    id: "pws-gohan-ssj-sh",
    rank: 22,
    sagaId: "black-frieza-super-hero",
    name: "Son Gohan (Super Saiyan · Arc Super Hero)",
    formLabel: "Avant réveil de la forme Ultime · Contre Gamma 1",
    wikiSlug: "son-gohan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0552_GohanSH_552.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Engage le combat contre Gamma 1 en Super Saiyan avant que la menace pesant sur Pan ne réveille sa forme Ultime puis Beast.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 94-95",
  },
  {
    id: "pws-piccolo-base-sh",
    rank: 22,
    sagaId: "black-frieza-super-hero",
    name: "Piccolo (Base · Arc Super Hero)",
    formLabel: "Avant vœu de Shenron · Infiltration Ruban Rouge",
    wikiSlug: "piccolo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0594_PiccoloSH_594.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Affronte Gamma 2 en forme normale avant de demander à Shenron de libérer son potentiel caché.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 91-93",
  },
  {
    id: "pws-gotenks-fat-sh",
    rank: 22,
    sagaId: "black-frieza-super-hero",
    name: "Gotenks (Fusion ratée · Arc Super Hero)",
    formLabel: "Goten & Trunks adolescents · Fissure le crâne de Cell Max",
    wikiSlug: "gotenks",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0580_GotenksSH_580.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Malgré une fusion ratée, son assaut combiné avec Gamma 1, C-18 et Krilin fissure le crâne de Cell Max.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 97-99",
  },
  {
    id: "pws-goten-sh",
    rank: 22,
    sagaId: "black-frieza-super-hero",
    name: "Son Goten (Adolescent · Arc Super Hero)",
    formLabel: "Saiyaman X-2 · Super Saiyan",
    wikiSlug: "son-goten",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0658_GotenTeenSS1_658.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Version adolescente de Goten (Saiyaman X-2) intervenant aux côtés de Trunks contre Cell Max puis en entraînement face à Gohan Beast.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 88-103",
  },
  {
    id: "pws-trunks-sh",
    rank: 22,
    sagaId: "black-frieza-super-hero",
    name: "Trunks (Adolescent · Arc Super Hero)",
    formLabel: "Saiyaman X-1 · Super Saiyan",
    wikiSlug: "trunks",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0408_TrunksTeenSS1_408.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Version adolescente de Trunks (Saiyaman X-1), héros du prologue Super Hero face aux Cyborgs Alpha du Dr. Hedo puis contre Cell Max.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 88-103",
  },
  {
    id: "pws-pan-sh",
    rank: 22,
    sagaId: "black-frieza-super-hero",
    name: "Pan (3 ans · Arc Super Hero)",
    formLabel: "Disciple de Piccolo · Éveil du vol",
    wikiSlug: "pan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0734_PanSH_734.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Entraînée dès l'âge de 3 ans par Piccolo, elle neutralise aisément les soldats du Ruban Rouge et apprend à voler durant la bataille contre Cell Max.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 92-100",
  },
  {
    id: "pws-cell-max",
    rank: 22,
    sagaId: "black-frieza-super-hero",
    name: "Cell Max",
    formLabel: "Incomplet · Armée du Ruban Rouge",
    wikiSlug: "cell-max",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034380_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Activé prématurément sans esprit complet. Domine Orange Piccolo, Gamma 1 & 2, Gotenks et Krilin avant d'être pulvérisé par Gohan Beast.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 97-100",
  },

  // ── MORO & TOURNOI DU POUVOIR & GOKU BLACK & CHAMPA & RF & BOG ──
  {
    id: "pws-goku-mui-oob-moro",
    rank: 23,
    sagaId: "moro",
    name: "Son Goku (UI Maîtrisé · Boost Ki Divin d'Oob)",
    formLabel: "Énergie divine du Grand Kaio Shin (Oob) · Avatar géant de Ki",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0688_GokuUI_688.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Sommet absolu de Goku dans l'arc Moro : alors que son énergie est épuisée, la sphère de Ki Divin envoyée par le jeune Oob (héritier du Grand Kaio Shin) lui rend instantanément l'Ultra Instinct Maîtrisé à pleine puissance et lui permet de briser le cristal de Moro-Terre.",
    source: "Manga DBS T.15 Ch. 66",
  },
  {
    id: "pws-goku-mui-moro",
    rank: 23,
    sagaId: "moro",
    name: "Son Goku (Ultra Instinct Maîtrisé · Arc Moro)",
    formLabel: "Éveil complet après sacrifice de Merus · Avatar de Ki",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0688_GokuUI_688.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Atteint la forme argentée à volonté après la disparition de Merus : écrase Moro 7-3 et détruit Moro fusionné à la Terre grâce à son Avatar géant de Ki et l'énergie divine d'Oob.",
    source: "Manga DBS T.15 Ch. 64-66",
  },
  {
    id: "pws-moro-earth",
    rank: 23,
    sagaId: "moro",
    name: "Moro (Fusion Planète Terre)",
    formLabel: "Ultime recours · Corps fusionné à la Terre entière",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Incapable de contenir les pouvoirs de Merus, Moro fusionne directement avec la planète Terre pour survivre, menaçant de détruire toute la galaxie.",
    source: "Manga DBS T.15 Ch. 65-66",
  },
  {
    id: "pws-goku-ui-sign-moro",
    rank: 24,
    sagaId: "moro",
    name: "Son Goku (Ultra Instinct Signe · Arc Moro)",
    formLabel: "Entraînement avec Merus · Contre Moro Jeune",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0688_GokuUIS_688.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Déclenche l'Ultra Instinct Signe sur commande sur Terre pour rivaliser avec Moro Jeune à pleine puissance avant d'épuiser son endurance.",
    source: "Manga DBS T.13 Ch. 58-60",
  },
  {
    id: "pws-goku-ssjb-moro",
    rank: 24,
    sagaId: "moro",
    name: "Son Goku (Super Saiyan Blue · Retour sur Terre)",
    formLabel: "Post-entraînement avec Merus · Domine Saganbo boosté",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0718_GokuSSGSS_718.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "De retour sur Terre après son entraînement dans la Salle dimensionnelle avec Merus, Goku surclasse nettement Saganbo suralimenté par Moro.",
    source: "Manga DBS T.13 Ch. 57-58",
  },
  {
    id: "pws-vegeta-ssjg-moro",
    rank: 25,
    sagaId: "moro",
    name: "Vegeta (Super Saiyan God · Nouvelle Namek)",
    formLabel: "Premier affrontement contre Moro Âgé",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0287_VegetaSSG_287.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Domine physiquement Moro Âgé sur Nouvelle Namek avant que l'absorption d'énergie planétaire de Moro ne vide son Ki divin.",
    source: "Manga DBS T.10-T.11 (Ch. 45-46)",
  },
  {
    id: "pws-saganbo",
    rank: 25,
    sagaId: "moro",
    name: "Saganbo (Boosté par Moro)",
    formLabel: "Chef de la Brigade Galactique · Pouvoir partagé de Moro",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Amplifié à répétition par la magie de Moro, il domine simultanément Gohan, Piccolo, C-17 et C-18 avant de céder face à Goku Super Saiyan Blue.",
    source: "Manga DBS T.13 Ch. 56-58",
  },
  {
    id: "pws-seven-three",
    rank: 25,
    sagaId: "moro",
    name: "Seven-Three (OG73-i)",
    formLabel: "Androïde copieur · Pouvoirs de Piccolo, Gohan & Moro",
    wikiSlug: "robots-og",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Androïde capable de copier intégralement les techniques et la puissance de quiconque il saisit par la nuque pendant 30 minutes, avant d'être absorbé par Moro.",
    source: "Manga DBS T.12-T.14 (Ch. 53-62)",
  },
  {
    id: "pws-gohan-moro",
    rank: 25,
    sagaId: "moro",
    name: "Son Gohan (Ultime · Arc Moro)",
    formLabel: "Défense de la Terre · Contre Seven-Three & Saganbo",
    wikiSlug: "son-gohan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0326_GohanDBS_326.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "S'entraîne intensivement avec Piccolo pendant deux mois : surclasse Seven-Three avant qu'il ne copie Moro et dirige la défense de la Terre.",
    source: "Manga DBS T.12-T.13 (Ch. 53-58)",
  },
  {
    id: "pws-piccolo-moro",
    rank: 25,
    sagaId: "moro",
    name: "Piccolo (Arc Moro)",
    formLabel: "Duo tactique avec Gohan contre la Brigade de Moro",
    wikiSlug: "piccolo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0663_Piccolo_663.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Se bat en première ligne sur Terre contre Seven-Three, Saganbo et les prisonniers évadés de la Prison Galactique.",
    source: "Manga DBS T.12-T.14 (Ch. 53-63)",
  },
  {
    id: "pws-cranberry",
    rank: 25,
    sagaId: "moro",
    name: "Cranberry",
    formLabel: "Ex-soldat de Freezer · Libérateur de Moro",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Ancien soldat de l'Armée de Freezer évadé avec Moro, qui rassemble les Dragon Balls de Nouvelle Namek pour lui rendre sa magie avant d'être trahi.",
    source: "Manga DBS T.10-T.11 (Ch. 43-49)",
  },
  {
    id: "pws-shimorekka",
    rank: 25,
    sagaId: "moro",
    name: "Shimorekka & Yunba (Brigade de Saganbo)",
    formLabel: "Prisonniers évadés · Lieutenants de Saganbo",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Membres majeurs de la Brigade de Saganbo affrontant Krilin, Yamcha, Tenshinhan et C-17 lors de l'invasion de la Terre.",
    source: "Manga DBS T.12-T.13 (Ch. 53-57)",
  },
  {
    id: "pws-moro-merus",
    rank: 23,
    sagaId: "moro",
    name: "Moro (Pouvoirs de Merus)",
    formLabel: "7-3 Absorbé + Ultra Instinct copié",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Après copie des pouvoirs angéliques de Merus, rivalise brièvement avec Goku Ultra Instinct Maîtrisé avant que son corps ne cède sous cette énergie divine.",
    source: "Manga DBS T.15 (Ch. 64-66)",
  },
  {
    id: "pws-moro-73",
    rank: 24,
    sagaId: "moro",
    name: "Moro (7-3 Absorbé)",
    formLabel: "Forme Jeune + Copie de 7-3",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Écrase Vegeta (Fission de l'Esprit), Goku UI Signe, Gohan et Piccolo avant l'éveil complet de Goku Ultra Instinct Maîtrisé.",
    source: "Manga DBS T.14 (Ch. 61-63)",
  },
  {
    id: "pws-moro-young",
    rank: 24,
    sagaId: "moro",
    name: "Moro (Forme Jeune)",
    formLabel: "Vœu de Porunga · Pleine Puissance magique",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Restauré dans sa jeunesse et sa pleine puissance magique sur Nouvelle Namek, il écrase Goku et Vegeta sur Terre jusqu'à l'entraînement Yardrat de Vegeta.",
    source: "Manga DBS T.12-T.13 (Ch. 49-60)",
  },
  {
    id: "pws-moro-old",
    rank: 24,
    sagaId: "moro",
    name: "Moro (Forme Âgée)",
    formLabel: "Évadé de la Prison Galactique · Absorption d'énergie",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Physiquement affaibli après 10 millions d'années d'emprisonnement, mais sa magie d'absorption planétaire neutralise Vegeta SSG et Goku Blue sur Namek.",
    source: "Manga DBS T.10-T.11 (Ch. 43-48)",
  },
  {
    id: "pws-jiren",
    rank: 25,
    sagaId: "tdp",
    name: "Jiren (Pleine Puissance)",
    formLabel: "Limites brisées · Univers 11",
    wikiSlug: "jiren",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0683_JirenFP_683.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Déclaré plus fort en combat que son propre Dieu de la Destruction Vermoudh. Résiste à Goku UI Maîtrisé et force l'alliance finale Goku + Freezer + C-17.",
    source: "Manga DBS Ch. 30, 40-42 · Anime DBS Ep. 129-131",
  },
  {
    id: "pws-jiren-base",
    rank: 25,
    sagaId: "tdp",
    name: "Jiren (Base · Retenu)",
    formLabel: "Puissance contenue · Début du Tournoi",
    wikiSlug: "jiren",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0627_Jiren_627.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Sans même libérer sa pleine puissance, repousse le Genkidama, écrase Goku SSB Kaioken ×20 et neutralise Hit d'un seul regard.",
    source: "Manga DBS Ch. 30-38 · Anime DBS Ep. 109-111",
  },
  {
    id: "pws-vegeta-ssjb-moro",
    rank: 24,
    sagaId: "moro",
    name: "Vegeta Super Saiyan Blue Évolué (Yardrat · Moro)",
    formLabel: "Fission Forcée de l'Esprit · Arc Moro",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1030570_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Après son entraînement sur Yardrat, Vegeta surclasse Moro (forme jeune) et lui arrache toute son énergie volée grâce à la Fission Forcée de l'Esprit.",
    source: "Manga DBS T.14 Ch. 60-61",
  },
  {
    id: "pws-vegetto-blue",
    rank: 26,
    sagaId: "goku-black",
    name: "Vegetto Super Saiyan Blue",
    formLabel: "Fusion Potara · Arc Goku Black",
    wikiSlug: "vegetto",
    variantHint: "Blue",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1009330_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Surclasse totalement Zamasu Fusionné. Shin estime dans le manga que sa puissance pourrait déjà rivaliser avec celle de Beerus avant la défusion prématurée.",
    source: "Manga DBS T.4 Ch. 23 · Anime DBS Ep. 66",
  },
  {
    id: "pws-goku-ui-sign",
    rank: 27,
    sagaId: "tdp",
    name: "Son Goku (Ultra Instinct Signe)",
    formLabel: "Prémices de l'Ultra Instinct",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0688_GokuUIS_688.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Premier stade défensif de l'Ultra Instinct. Surclasse Kefla SSJ2 dans l'anime et tient tête à Jiren avant l'éveil de la forme maîtrisée.",
    source: "Manga DBS Ch. 39-41 · Anime DBS Ep. 110, 116, 128",
  },
  {
    id: "pws-vegeta-ssjbe",
    rank: 28,
    sagaId: "tdp",
    name: "Vegeta (Super Saiyan Blue Évolué)",
    formLabel: "Au-delà du Blue",
    wikiSlug: "vegeta",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0690_VegetaSSGSSEvo_690.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Évolution propre à Vegeta dépassant largement le Super Saiyan Blue. Vainc Toppo Dieu de la Destruction dans l'anime et brise la garde de Jiren dans le manga.",
    source: "Manga DBS Ch. 40 · Anime DBS Ep. 123-126",
  },
  {
    id: "pws-goku-ssjb-kk20-tdp",
    rank: 29,
    sagaId: "tdp",
    name: "Son Goku Super Saiyan Blue Kaioken ×20",
    formLabel: "SSJB + Kaioken ×20",
    wikiSlug: "son-goku",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0738_GokuSSGSSKAIOU_738.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Pousse le Super Saiyan Blue à vingt fois sa puissance face à Jiren dans l'anime DBS avant l'éveil de l'Ultra Instinct.",
    source: "Anime DBS Ep. 109-110, Ep. 123",
  },
  {
    id: "pws-toppo-god",
    rank: 29,
    sagaId: "tdp",
    name: "Toppo (Dieu de la Destruction)",
    formLabel: "Énergie Hakai · Univers 11",
    wikiSlug: "toppo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0739_ToppoGod_739.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Maîtrise le Ki de la Destruction. Écrase Golden Freezer et C-17 dans l'anime avant de céder face à Vegeta Super Saiyan Blue Évolué.",
    source: "Manga DBS Ch. 29, 39 · Anime DBS Ep. 125-126",
  },
  {
    id: "pws-toppo-base",
    rank: 30,
    sagaId: "tdp",
    name: "Toppo (Base · Pride Troopers)",
    formLabel: "Chef des Pride Troopers · Avant Hakai",
    wikiSlug: "toppo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0341_Toppo_341.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Rivalise avec Goku Super Saiyan Blue lors du Match d'Exposition et affronte Vegeta Blue avant d'abandonner sa justice pour le Hakai.",
    source: "Manga DBS Ch. 29 · Anime DBS Ep. 82, 122",
  },
  {
    id: "pws-kale-berserk",
    rank: 30,
    sagaId: "tdp",
    name: "Kale (Super Saiyan Berserker)",
    formLabel: "Saiyan Légendaire de l'Univers 6",
    wikiSlug: "kale",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0689_KaleSS2_689.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Traverse le Kamehameha de Goku Super Saiyan Blue dans l'anime et élimine de nombreux combattants dans le manga avant sa fusion en Kefla.",
    source: "Manga DBS Ch. 37-38 · Anime DBS Ep. 100",
  },
  {
    id: "pws-trunks-ssj-rage",
    rank: 31,
    sagaId: "goku-black",
    name: "Trunks du Futur (Super Saiyan Rage)",
    formLabel: "SSJ Rage & Épée Genkidama",
    wikiSlug: "trunks-du-futur",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0619_TrunksFutureSSA_619.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Éveil hybride unique permettant à Trunks de tenir tête à Goku Black Rosé et Zamasu, puis de trancher Zamasu Fusionné avec l'Épée de l'Espoir.",
    source: "Anime DBS Ep. 61-66",
  },
  {
    id: "pws-zamasu-infinite",
    rank: 29,
    sagaId: "goku-black",
    name: "Zamasu Infini (Fusion avec l'Univers)",
    formLabel: "Volonté cosmique · Enveloppe la chronologie entière",
    wikiSlug: "zamasu-fusionne",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0704_ZamasMD_704.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Après la destruction de son corps par l'Épée de l'Espoir de Trunks, l'esprit immortel de Zamasu fusionne avec l'univers entier, contraignant Goku à invoquer Zen'ō du Futur.",
    source: "Anime DBS Ep. 67",
  },
  {
    id: "pws-goku-ssjb-black",
    rank: 30,
    sagaId: "goku-black",
    name: "Son Goku Super Saiyan Blue Parfait",
    formLabel: "MSSB & Hakai · Duel contre Zamasu Fusionné",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0608_GokuSSGSS_608.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Dans le manga DBS, Goku scelle l'aura du Super Saiyan Blue en lui pour atteindre 100 % de sa puissance sans fuite, rivalisant seul avec Zamasu Fusionné et tentant le Hakai.",
    source: "Manga DBS T.4-T.5 (Ch. 24-25) · Anime DBS Ep. 61-66",
  },
  {
    id: "pws-vegeta-ssjb-black",
    rank: 31,
    sagaId: "goku-black",
    name: "Vegeta Super Saiyan Blue",
    formLabel: "Post-Salle de l'Esprit · Domine Goku Black Rosé",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0546_VegetaSSGSS_546.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Après son entraînement dans la Salle de l'Esprit et du Temps, Vegeta écrase totalement Goku Black Super Saiyan Rosé lors de leur revanche.",
    source: "Manga DBS Ch. 22 · Anime DBS Ep. 63",
  },
  {
    id: "pws-vegeta-ssjg-black",
    rank: 31,
    sagaId: "goku-black",
    name: "Vegeta Super Saiyan God (Switch God/Blue)",
    formLabel: "Alternance God/Blue · Stratégie Manga DBS",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0185_VegetaSSG_185.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Dans le manga DBS, Vegeta économise son endurance en combattant en Super Saiyan God et en passant en Super Saiyan Blue uniquement à l'impact, surclassant Goku Black Rosé.",
    source: "Manga DBS T.4 Ch. 22",
  },
  {
    id: "pws-trunks-ssj2-black",
    rank: 32,
    sagaId: "goku-black",
    name: "Trunks du Futur (Super Saiyan 2 Maîtrisé)",
    formLabel: "Niveau Goku SSJ3 (Manga) · Contre Dabra & Goku Black",
    wikiSlug: "trunks-du-futur",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0721_TrunksFutureSS1_721.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "A poussé son Super Saiyan 2 si loin qu'il rivalise avec Goku Super Saiyan 3 dans le manga DBS, forçant Goku à passer brièvement en Super Saiyan God.",
    source: "Manga DBS T.3 Ch. 15 · Anime DBS Ep. 49",
  },
  {
    id: "pws-goku-black-ssj",
    rank: 32,
    sagaId: "goku-black",
    name: "Goku Black (Super Saiyan · Manga)",
    formLabel: "SSJ doré avant l'éveil du Super Saiyan Rosé",
    wikiSlug: "son-goku-black",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0648_GokuBlack_648.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Dans le manga DBS, Goku Black maîtrise d'abord le Super Saiyan classique avant que les soins de Zamasu ne déclenchent son éveil divin en Super Saiyan Rosé.",
    source: "Manga DBS T.3 Ch. 19-20",
  },
  {
    id: "pws-zamasu-corrupted",
    rank: 30,
    sagaId: "goku-black",
    name: "Zamasu Fusionné (Corrompu)",
    formLabel: "Demi-immortalité instable · Corps muté",
    wikiSlug: "zamasu-fusionne",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0704_ZamasMD_704.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Suite au Kamehameha de Goku Blue, sa part mortelle (Goku Black) se corrompt, accroissant sa force brute face à Vegetto Blue et Trunks SSJ Rage.",
    source: "Anime DBS Ep. 66",
  },
  {
    id: "pws-zamasu-fusion",
    rank: 30,
    sagaId: "goku-black",
    name: "Zamasu Fusionné",
    formLabel: "Fusion Potara Goku Black × Zamasu",
    wikiSlug: "zamasu-fusionne",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0661_ZamasM_661.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Allie la puissance divine de Goku Black à l'immortalité absolue de Zamasu. Résiste à Goku SSJ Blue Parfait et nécessite l'intervention de Zen'ō du Futur.",
    source: "Manga DBS T.4-T.5 (Ch. 22-26)",
  },
  {
    id: "pws-kefla",
    rank: 31,
    sagaId: "tdp",
    name: "Kefla (Super Saiyan 2)",
    formLabel: "Fusion Potara Caulifla × Kale",
    wikiSlug: "kafla",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0696_KeflaSS2_696.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Fait double K.-O. avec Gohan Ultime dans le manga DBS, et pousse Goku à déclencher l'Ultra Instinct Signe dans l'anime.",
    source: "Manga DBS Ch. 38-39 · Anime DBS Ep. 114-116",
  },
  {
    id: "pws-caulifla-ssj2",
    rank: 32,
    sagaId: "tdp",
    name: "Caulifla (Super Saiyan 2)",
    formLabel: "Prodige Saiyan de l'Univers 6",
    wikiSlug: "caulifla",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0689_CauliflaSS2_689.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Éveille le Super Saiyan 2 en un temps record et affronte Goku SSJ2/SSJ3 aux côtés de Kale avant de fusionner en Kefla.",
    source: "Anime DBS Ep. 93, Ep. 113-114",
  },
  {
    id: "pws-slim-buu-tdp",
    rank: 34,
    sagaId: "tdp",
    name: "Slim Buu (Majin Buu Mince · Pré-Tournoi)",
    formLabel: "Entraînement intensif · Fit Buu",
    wikiSlug: "majin-boo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0618_Buu2nd_618.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Après un entraînement intensif pour le Tournoi du Pouvoir, Majin Buu s'affine et gagne massivement en vitesse et puissance, tenant tête à Goku en duel amical avant de s'endormir.",
    source: "Anime DBS Ep. 85",
  },
  {
    id: "pws-frost-fp",
    rank: 33,
    sagaId: "tdp",
    name: "Frost (100 % Pleine Puissance)",
    formLabel: "Forme Finale à 100 % · Univers 6",
    wikiSlug: "frost",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0697_FrostFP_697.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Déploie sa pleine puissance musculaire au Tournoi du Pouvoir après s'être allié avec Freezer, avant d'être trahi et éliminé par ce dernier.",
    source: "Manga DBS Ch. 33 · Anime DBS Ep. 108",
  },
  {
    id: "pws-gogeta-ssj-dbs",
    rank: 20,
    sagaId: "broly-dbs",
    name: "Gogeta Super Saiyan",
    formLabel: "Fusion Métamol SSJ1 · Contre Broly SSJ",
    wikiSlug: "gogeta-dbs",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0573_GogetaSS1_573.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Prend immédiatement l'avantage sur Broly Super Saiyan avant que ce dernier ne passe en Pleine Puissance, poussant Gogeta au Super Saiyan Blue.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-golden-freezer-tdp",
    rank: 32,
    sagaId: "tdp",
    name: "Golden Freezer (Tournoi du Pouvoir)",
    formLabel: "Maîtrise mentale de l'énergie · True Golden",
    wikiSlug: "golden-freezer",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1024510_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "A éliminé son défaut d'endurance par entraînement mental en Enfer. Fait jeu égal avec Goku SSJ Blue avant le tournoi et tient tête à Dyspo et Jiren affaibli.",
    source: "Anime DBS Ep. 95, 125-131 · Manga DBS Ch. 33-42",
  },
  {
    id: "pws-goku-black-rose",
    rank: 33,
    sagaId: "goku-black",
    name: "Goku Black (Super Saiyan Rosé)",
    formLabel: "Forme divine d'un Kaio Shin en corps Saiyan",
    wikiSlug: "son-goku-black",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1028280_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Version divine du Super Saiyan Blue. Domine Vegeta Super Saiyan Blue lors de leur premier affrontement dans le futur.",
    source: "Manga DBS T.3-T.4 (Ch. 19-22)",
  },
  {
    id: "pws-goku-ssjb-kk10-u6",
    rank: 34,
    sagaId: "champa",
    name: "Son Goku Super Saiyan Blue Kaioken ×10",
    formLabel: "SSJB + Kaioken ×10 · Contre Hit",
    wikiSlug: "son-goku",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0468_GokuSSGSSKAIOU_468.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Dévoile la combinaison Super Saiyan Blue + Kaioken ×10 pour briser le Saut Temporel de Hit lors du Tournoi de Champa.",
    source: "Anime DBS Ep. 39-40",
  },
  {
    id: "pws-vegeta-ssjg",
    rank: 34,
    sagaId: "broly-dbs",
    name: "Vegeta Super Saiyan God",
    formLabel: "Ki Divin · Contre Broly",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0287_VegetaSSG_287.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Domine Broly avant son éveil Ikari dans DBS : Broly et alterne God/Blue avec une efficacité maximale dans le manga DBS.",
    source: "Film DBS : Broly (2018) · Manga DBS Ch. 22",
  },
  {
    id: "pws-goku-ssjb-u6",
    rank: 34,
    sagaId: "champa",
    name: "Son Goku Super Saiyan Blue",
    formLabel: "Contre Hit · Avant Kaioken ×10",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0657_GokuSSGSS_657.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Rivalise avec Hit après avoir percé le secret de son Saut Temporel d'un dixième de seconde, avant que Hit ne progresse en plein combat.",
    source: "Manga DBS Ch. 13 · Anime DBS Ep. 38-39",
  },
  {
    id: "pws-vegeta-ssjb-u6",
    rank: 34,
    sagaId: "champa",
    name: "Vegeta Super Saiyan Blue",
    formLabel: "Vainqueur de Cabba · Contre Hit",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0608_VegetaSSGSS_608.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Éveille le Super Saiyan de Cabba puis lui montre le Super Saiyan Blue avant d'être surpris par le Saut Temporel de Hit.",
    source: "Manga DBS Ch. 12 · Anime DBS Ep. 37-38",
  },
  {
    id: "pws-cabba-ssj-u6",
    rank: 35,
    sagaId: "champa",
    name: "Cabba (Super Saiyan)",
    formLabel: "Saiyan de la Planète Sadala · Éveillé par Vegeta",
    wikiSlug: "cabba",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Premier Saiyan de l'Univers 6 à atteindre le Super Saiyan grâce à l'enseignement brutal de Vegeta lors du Tournoi de Champa.",
    source: "Manga DBS Ch. 12 · Anime DBS Ep. 37",
  },
  {
    id: "pws-frost-u6",
    rank: 35,
    sagaId: "champa",
    name: "Frost (Forme Finale)",
    formLabel: "Empereur de l'Univers 6 · Aiguille empoisonnée",
    wikiSlug: "frost",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0037_Frost3rd_01.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Élimine Goku et Piccolo par ruse avec son aiguille empoisonnée avant d'être mis K.-O. en un coup par Vegeta Super Saiyan.",
    source: "Manga DBS Ch. 10-11 · Anime DBS Ep. 33-35",
  },
  {
    id: "pws-botamo-u6",
    rank: 35,
    sagaId: "champa",
    name: "Botamo",
    formLabel: "Combattant de l'Univers 6 · Corps dimensionnel",
    wikiSlug: "botamo",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Premier adversaire de Goku au Tournoi de Champa : transfère tous les impacts physiques dans une autre dimension avant d'être sorti du ring.",
    source: "Manga DBS Ch. 9 · Anime DBS Ep. 33",
  },
  {
    id: "pws-hit",
    rank: 34,
    sagaId: "champa",
    name: "Hit",
    formLabel: "Assassin de l'Univers 6 · Saut Temporel",
    wikiSlug: "hit",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0511_Hit_511.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Combattant n°1 de l'Univers 6. Rivalise avec Goku Super Saiyan Blue et piège brièvement Jiren grâce à sa Cage Temporelle.",
    source: "Manga DBS Ch. 12-13, 35 · Anime DBS Ep. 38-40, 111",
  },
  {
    id: "pws-golden-freezer-rf",
    rank: 35,
    sagaId: "resurrection-f",
    name: "Golden Freezer (Résurrection 'F')",
    formLabel: "4 mois d'entraînement · Endurance instable",
    wikiSlug: "golden-freezer",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1024510_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Légèrement supérieur en puissance brute à Goku Super Saiyan Blue au début du duel, mais s'effondre rapidement faute d'avoir maîtrisé sa nouvelle transformation.",
    source: "Film Résurrection 'F' (2015) · Anime DBS Ep. 25-27",
  },
  {
    id: "pws-goku-ssjb-rf",
    rank: 36,
    sagaId: "resurrection-f",
    name: "Son Goku Super Saiyan Blue (RF)",
    formLabel: "Super Saiyan God Super Saiyan · Résurrection 'F'",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1008630_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Première apparition du Super Saiyan Blue, maîtrisant le Ki divin au-delà du Super Saiyan God pour vaincre Golden Freezer après l'épuisement de ce dernier.",
    source: "Film Résurrection 'F' · Anime DBS Ep. 24-27",
  },
  {
    id: "pws-vegeta-ssjb-rf",
    rank: 37,
    sagaId: "resurrection-f",
    name: "Vegeta Super Saiyan Blue (RF)",
    formLabel: "Super Saiyan God Super Saiyan · Résurrection 'F'",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1009590_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Atteint le Super Saiyan Blue par son propre entraînement auprès de Whis et domine aisément Golden Freezer affaibli.",
    source: "Film Résurrection 'F' · Anime DBS Ep. 27",
  },
  {
    id: "pws-goku-ssjg-bog",
    rank: 38,
    sagaId: "battle-of-gods",
    name: "Son Goku Super Saiyan God",
    formLabel: "Rituel des 6 Saiyans · Battle of Gods",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034460_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Fait entrer Goku dans le royaume du Ki divin. Ses échanges de coups avec Beerus menacent de détruire l'Univers 7 entier.",
    source: "Film Battle of Gods (2013) · Manga DBS Ch. 4",
  },

  // ── DRAGON BALL GT (Goku au pic de sa base + toutes ses transformations + 100 ans après) ──
  {
    id: "pws-goku-100-ans-gt",
    rank: 39,
    sagaId: "dbgt",
    name: "Son Goku (100 ans après)",
    formLabel: "État transcendant · Post-départ avec Shenron",
    wikiSlug: "son-goku",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Forme ultime et mystique de Son Goku 100 ans après sa fusion/départ avec Shenron à la fin de Dragon Ball GT. Apparaît intact au Tenkaichi Budōkai de Goku Jr. et Vegeta Jr.",
    source: "Dragon Ball GT (Ep. 64) · Téléfilm 100 ans après",
  },
  {
    id: "pws-gogeta-ssj4-gt",
    rank: 40,
    sagaId: "dbgt",
    name: "Gogeta Super Saiyan 4",
    formLabel: "Fusion Métamol · Arc Dragons Maléfiques",
    wikiSlug: "gogeta-dbz-gt",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1020990_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Sommet martial de Dragon Ball GT. Domine et ridiculise Oméga Shenron (les 7 Dragon Balls absorbées) sans combattre sérieusement.",
    source: "Dragon Ball GT (Ep. 60)",
  },
  {
    id: "pws-omega-shenron",
    rank: 41,
    sagaId: "dbgt",
    name: "Oméga Shenron (7 Dragon Balls absorbées)",
    formLabel: "Super Yi-Shinron · Dragon Maléfique Ultime",
    wikiSlug: "li-shenron",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0749_ShenronS1_749.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Antagoniste final de Dragon Ball GT après avoir absorbé les 7 Dragon Balls. Surclasse Goku et Vegeta Super Saiyan 4 réunis et n'est vaincu que par le Genkidama universel.",
    source: "Dragon Ball GT (Ep. 57-63)",
  },
  {
    id: "pws-goku-ufpss4-gt",
    rank: 42,
    sagaId: "dbgt",
    name: "Son Goku Ultra Full Power SSJ4",
    formLabel: "SSJ4 Pleine Puissance · Énergie des Saiyans",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0712_GokuSS4FP_712.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Super Saiyan 4 suralimenté par le Ki de Gohan, Goten, Trunks et Pan. Dépasse largement le SSJ4 standard contre Baby Oozaru Doré et Li Shenron.",
    source: "Dragon Ball GT (Ep. 38-39, Ep. 58)",
  },
  {
    id: "pws-syn-shenron",
    rank: 42,
    sagaId: "dbgt",
    name: "Li Shenron (Syn Shenron · Base)",
    formLabel: "Dragon à 1 étoile · Sans les 6 autres Dragon Balls",
    wikiSlug: "li-shenron",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0620_Shenron1_620.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Forme originelle de Li Shenron avant l'absorption des autres Dragon Balls. Domine Goku SSJ4 affaibli mais est surclassé par Goku Ultra Full Power SSJ4 avant de devenir Oméga Shenron.",
    source: "Dragon Ball GT (Ep. 57-58)",
  },
  {
    id: "pws-goku-ssj4-gt",
    rank: 43,
    sagaId: "dbgt",
    name: "Son Goku Super Saiyan 4",
    formLabel: "Maîtrise de l'Oozaru Doré",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0751_GokuSS4_751.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Surclasse Super Baby 2 et tient tête aux Dragons Maléfiques grâce au Kamehameha ×10 et au Poing du Dragon.",
    source: "Dragon Ball GT (Ep. 34-63)",
  },
  {
    id: "pws-vegeta-ssj4-gt",
    rank: 44,
    sagaId: "dbgt",
    name: "Vegeta Super Saiyan 4",
    formLabel: "Ondes Brutz · Arc Dragons Maléfiques",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0751_VegetaSS4_751.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Éveille le Super Saiyan 4 face à Oméga Shenron pour permettre la fusion en Gogeta Super Saiyan 4.",
    source: "Dragon Ball GT (Ep. 59-60)",
  },
  {
    id: "pws-super-c17",
    rank: 45,
    sagaId: "dbgt",
    name: "Super C-17",
    formLabel: "Fusion C-17 × Hell Fighter 17",
    wikiSlug: "super-c-17",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1022090_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Absorbe le Ki des attaques adverses dont le Kamehameha ×10 de Goku SSJ4. Vaincu grâce à la diversion de C-18 et au Poing du Dragon.",
    source: "Dragon Ball GT (Ep. 44-47)",
  },
  {
    id: "pws-baby-oozaru-gt",
    rank: 46,
    sagaId: "dbgt",
    name: "Baby Vegeta (Oozaru Doré)",
    formLabel: "Ondes Brutz de Bulma · Gorille Doré",
    wikiSlug: "baby-vegeta",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1006520_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Multiplie massivement la puissance de Super Baby 2 et rivalise directement avec Son Goku Super Saiyan 4.",
    source: "Dragon Ball GT (Ep. 36-39)",
  },
  {
    id: "pws-goku-golden-oozaru-gt",
    rank: 47,
    sagaId: "dbgt",
    name: "Son Goku (Oozaru Doré)",
    formLabel: "Gorille Doré incontrôlé · Planète Tsuful",
    wikiSlug: "son-goku",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Éveil primal déclenché par la repousse de sa queue face à la Terre. Surclasse nettement Super Baby 2 avant de se condenser en SSJ4.",
    source: "Dragon Ball GT (Ep. 33-34)",
  },
  {
    id: "pws-baby-vegeta",
    rank: 48,
    sagaId: "dbgt",
    name: "Baby Vegeta (Super Baby 2)",
    formLabel: "Parasite Tsuful · Évolution ultime",
    wikiSlug: "baby-vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0601_SuperBaby2_601.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Surclasse Goku SSJ3 et pousse ce dernier à éveiller l'Oozaru Doré puis le Super Saiyan 4.",
    source: "Dragon Ball GT (Ep. 29-35)",
  },
  {
    id: "pws-super-baby-1",
    rank: 48,
    sagaId: "dbgt",
    name: "Baby Vegeta (Super Baby 1)",
    formLabel: "Première transformation · Énergie des Saiyans",
    wikiSlug: "baby-vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0296_VegetaBaby_296.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Première évolution de Baby dans le corps de Vegeta après avoir absorbé le Ki de Gohan, Goten, Trunks et Bra. Domine Goku SSJ3.",
    source: "Dragon Ball GT (Ep. 28-29)",
  },
  {
    id: "pws-goku-ssj3-gt",
    rank: 49,
    sagaId: "dbgt",
    name: "Son Goku Super Saiyan 3 (Enfant)",
    formLabel: "Corps d'enfant · Limite d'endurance",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0701_GokuKidGTSS3_701.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Transformation la plus puissante de Goku GT avant l'Oozaru Doré, bridée en endurance par son corps rajeuni face à Baby Vegeta.",
    source: "Dragon Ball GT (Ep. 29-33)",
  },
  {
    id: "pws-goku-ssj2-gt",
    rank: 50,
    sagaId: "dbgt",
    name: "Son Goku Super Saiyan 2 (Enfant)",
    formLabel: "Forme SSJ2 · Base GT au pic",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0753_GokuSS2_753.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Décuple la puissance de base déjà colossale de Goku GT (supérieure à Buu en base face à Rild).",
    source: "Dragon Ball GT",
  },
  {
    id: "pws-uub-gt",
    rank: 49,
    sagaId: "dbgt",
    name: "Oob (Adolescent · Avant fusion Majuub)",
    formLabel: "Disciple de Goku · Contre Baby Vegeta",
    wikiSlug: "oob",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Après cinq années d'entraînement intensif avec Son Goku au Palais de Dendé, Oob rivalise avec Goku Base GT et affronte Baby Vegeta avant de fusionner avec Mr. Buu pour devenir Majuub.",
    source: "Dragon Ball GT (Ep. 1, Ep. 31-32)",
  },
  {
    id: "pws-hyper-mega-rild",
    rank: 50,
    sagaId: "dbgt",
    name: "Hyper Mega Rild",
    formLabel: "Fusion métallique · Planète M-2",
    wikiSlug: "general-rild",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0643_HyperMegaRilldo_643.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Forme ultime du Général Rild fusionné avec la Force Sigma et le métal de la planète M-2. Goku affirme dès sa forme de base qu'il dépasse Majin Buu.",
    source: "Dragon Ball GT (Ep. 18-20)",
  },
  {
    id: "pws-goku-ssj-gt",
    rank: 51,
    sagaId: "dbgt",
    name: "Son Goku Super Saiyan (Enfant)",
    formLabel: "SSJ1 · Contre Général Rild, Baby & Super C-17",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0713_GokuKidGTSS1_713.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Surclasse Général Rild (pourtant jugé plus fort que Majin Buu par Goku) et affronte Super C-17 avant de passer SSJ4.",
    source: "Dragon Ball GT (Ep. 18-20, Ep. 44-45)",
  },

  // ── DRAGON BALL DAIMA ──
  {
    id: "pws-goku-ssj4-daima",
    rank: 45,
    sagaId: "daima",
    name: "Son Goku Super Saiyan 4 (Daima)",
    formLabel: "Éveil au-delà du SSJ3 · Dai-Makaï",
    wikiSlug: "son-goku",
    variantHint: "Daima",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032550_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Sommet de puissance de Goku dans l'ère post-Buu / pré-Battle of Gods. Débloqué avec l'aide de Neva puis pleinement maîtrisé sous forme adulte face au Roi Gomah.",
    source: "Dragon Ball Daima (Ep. 18-20, supervision Akira Toriyama)",
  },
  {
    id: "pws-gomah",
    rank: 46,
    sagaId: "daima",
    name: "Roi Gomah (Troisième Œil)",
    formLabel: "Roi Suprême des Démons · Evil Third Eye",
    wikiSlug: "goma",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032310_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Amplifié par le Troisième Œil Démoniaque avec endurance quasi infinie et croissance continue. Repousse Vegeta SSJ3 et Goku SSJ4 jusqu'au retrait de l'œil.",
    source: "Dragon Ball Daima (Ep. 17-20)",
  },
  {
    id: "pws-goku-ssj3-daima",
    rank: 47,
    sagaId: "daima",
    name: "Son Goku Super Saiyan 3 (Mini & Adulte)",
    formLabel: "Contre le Roi Gomah · Dai-Makaï",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0722_GokuKidDMSS3_722.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Pousse le Roi Gomah dans ses retranchements avant que l'endurance du Troisième Œil n'oblige Goku à passer en SSJ4.",
    source: "Dragon Ball Daima (Ep. 18-19)",
  },
  {
    id: "pws-vegeta-ssj3-daima",
    rank: 47,
    sagaId: "daima",
    name: "Vegeta Super Saiyan 3 (Ultra Vegeta 1)",
    formLabel: "Forme mini & adulte · Contre Tamagami 2 & Gomah",
    wikiSlug: "vegeta",
    variantHint: "SSJ3",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0714_VegetaKidDMSS3_714.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Vainc aisément le Tamagami Numéro Deux en forme mini puis domine le Roi Gomah sous forme adulte avant régénération.",
    source: "Dragon Ball Daima (Ep. 12, Ep. 19)",
  },
  {
    id: "pws-goku-ssj-daima",
    rank: 48,
    sagaId: "daima",
    name: "Son Goku Super Saiyan (Mini)",
    formLabel: "Contre Tamagami Numéro Trois · Troisième Monde",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0654_GokuKidDMSS1_654.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Maîtrise son corps rajeuni pour vaincre le Tamagami Numéro Trois et récupérer la première Dragon Ball du Royaume des Démons.",
    source: "Dragon Ball Daima (Ep. 8)",
  },
  {
    id: "pws-goku-mini-base-daima",
    rank: 49,
    sagaId: "daima",
    name: "Son Goku (Mini · Base)",
    formLabel: "Bâton Magique · Royaume des Démons",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0644_GokuKidDM_644.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Rajeuni par le vœu de Gomah, Goku reprend son Bâton Magique pour combattre Glorio et les soldats du Royaume des Démons.",
    source: "Dragon Ball Daima (Ep. 1-7)",
  },
  {
    id: "pws-majin-duu",
    rank: 48,
    sagaId: "daima",
    name: "Majin Duu",
    formLabel: "Création de Marba & Dr. Arinsu",
    wikiSlug: "majin-doo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0671_Doo_671.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Dépasse nettement Majin Kuu et surclasse le Tamagami Numéro Un après regain d'énergie.",
    source: "Dragon Ball Daima (Ep. 11-18)",
  },
  {
    id: "pws-tamagami-1",
    rank: 49,
    sagaId: "daima",
    name: "Tamagami Numéro Un",
    formLabel: "Gardien de la Dragon Ball du Premier Monde",
    wikiSlug: "tamagami-numero-un",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0723_Tamagami1_723.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Le plus puissant des trois gardiens créés par Neva, capable de surclasser Dabra et de résister à Majin Duu.",
    source: "Dragon Ball Daima (Ep. 11-12)",
  },

  // ── SAGA MAJIN BUU & FILMS DBZ (TOUTES SOURCES : MANGA + ANIME DBZ/KAI + DATABOOKS + DBS CH. 65-66 + JEUX) ──
  {
    id: "pws-vegetto-ssj",
    rank: 50,
    sagaId: "majin-buu",
    name: "Vegetto (Super Saiyan)",
    formLabel: "Fusion Potara · Sommet de la Saga Buu",
    wikiSlug: "vegetto",
    variantHint: "Super Saiyan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0717_VegitoSV_717.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Fusion Potara ultime de Goku et Vegeta. Humilie Buuhan sans combattre sérieusement afin de se faire absorber pour sauver ses proches.",
    source: "Manga DB T.42 Ch. 503-506 · Anime DBZ · Super Exciting Guide",
  },
  {
    id: "pws-kid-buu",
    rank: 51,
    sagaId: "majin-buu",
    name: "Kid Buu (Majin Buu Pur)",
    formLabel: "Forme originelle · Mal à l'état pur & Ki Divin du Grand Kaio Shin",
    wikiSlug: "kid-buu-majin-buu-pur",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034150_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Le plus puissant et le plus terrifiant des Majin Buu selon l'ensemble du corpus (Transcriptions Anime DBZ/Kai, Daizenshuu 7, GT Perfect File, interview Toriyama BoG : « le mal = la puissance chez Buu ») et héritier du Ki Divin colossal du Grand Kaio Shin transmis à Uub dans DBS Ch. 65-66.",
    source:
      "Dossier DBFR Kid Buu · Manga T.42 · Anime DBZ/Kai · Daizenshuu 7 · DBS Ch. 65-66 · Daima",
  },
  {
    id: "pws-buff-buu",
    rank: 52,
    sagaId: "majin-buu",
    name: "Super Buu (Kaio Shin du Sud absorbé · Buff Buu)",
    formLabel: "Pic de Ki transitoire avant Kid Buu · Tome 42",
    wikiSlug: "super-buu",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Forme musclée apparue lorsque Goku et Vegeta détachent Gros Buu du corps de Super Buu : Goku et Vegeta constatent immédiatement que son Ki augmente brutalement juste avant qu'il ne régresse en Kid Buu Pur.",
    source: "Manga DB T.42 Ch. 508 · Anime DBZ Ep. 277",
  },
  {
    id: "pws-goku-ssj3",
    rank: 53,
    sagaId: "majin-buu",
    name: "Son Goku Super Saiyan 3",
    formLabel: "Saga Majin Buu · Duel final contre Kid Buu",
    wikiSlug: "son-goku",
    variantHint: "SSJ3",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034200_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Seul guerrier non-fusionné à rivaliser directement avec Kid Buu à pleine puissance sur la planète des Kaio Shin, mais son corps vivant cède sous la dépense d'énergie colossale du SSJ3.",
    source: "Manga DB T.40-T.42 · Anime DBZ Ep. 279-281 · Daizenshuu 7",
  },
  {
    id: "pws-gogeta-ssj-dbz",
    rank: 54,
    sagaId: "films-dbz",
    name: "Gogeta Super Saiyan (Film Fusion)",
    formLabel: "Fusion Métamol · Film DBZ n°12",
    wikiSlug: "gogeta-dbz-gt",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1005280_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Purifie et détruit Super Janemba en quelques secondes avec le Stardust Breaker sans encaisser un seul coup.",
    source: "Film DBZ n°12 : Fusions (1995) · Guides Toei",
  },
  {
    id: "pws-super-janemba",
    rank: 55,
    sagaId: "films-dbz",
    name: "Super Janemba",
    formLabel: "Forme Finale · Film DBZ n°12",
    wikiSlug: "janemba",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1005050_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Déforme la réalité de l'Autre Monde et domine nettement Goku SSJ3 et Vegeta SSJ2 jusqu'à la naissance de Gogeta.",
    source: "Film DBZ n°12 : Fusions (1995) · Daizenshuu 6",
  },
  {
    id: "pws-buuhan",
    rank: 56,
    sagaId: "majin-buu",
    name: "Super Buu (Gohan Absorbé · Buuhan)",
    formLabel: "Gohan Ultime + Piccolo + Goten + Trunks absorbés",
    wikiSlug: "super-buu",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1008090_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Forme la plus puissante de Super Buu grâce au cumul de Gohan Ultime et Piccolo, capable de menacer les dimensions dans l'animé DBZ avant d'être dominé par Vegetto.",
    source: "Manga DB T.42 Ch. 502-506 · Anime DBZ Ep. 267-273",
  },
  {
    id: "pws-buutenks",
    rank: 57,
    sagaId: "majin-buu",
    name: "Super Buu (Gotenks Absorbé · Buutenks)",
    formLabel: "Gotenks SSJ3 + Piccolo absorbés",
    wikiSlug: "super-buu",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1012000_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Surclasse nettement Gohan Ultime grâce au cumul de la puissance de Gotenks SSJ3 et de l'intelligence tactique de Piccolo.",
    source: "Manga DB T.41-T.42 (Ch. 499-502) · Anime DBZ",
  },
  {
    id: "pws-gohan-ultime",
    rank: 58,
    sagaId: "majin-buu",
    name: "Son Gohan Ultime",
    formLabel: "Potentiel libéré par le Doyen Kaio Shin",
    wikiSlug: "son-gohan",
    variantHint: "Ultime",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1025560_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Domine totalement Super Buu de base et Buuccolo sans effort après la libération de son potentiel par le Doyen Kaio Shin.",
    source: "Manga DB T.41 Ch. 496-498 · Anime DBZ · Daizenshuu 7",
  },
  {
    id: "pws-buuccolo-gt",
    rank: 59,
    sagaId: "majin-buu",
    name: "Super Buu (Buuccolo · Piccolo + Goten & Trunks)",
    formLabel: "Défusion de Gotenks dans Buutenks · Tome 42 Ch. 502",
    wikiSlug: "super-buu",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1026430_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Première forme de Buuccolo apparue à l'expiration de la fusion de Gotenks SSJ3 : l'intellect et la cape de Piccolo prennent le dessus, mais il conserve aussi l'apport de Goten et Trunks (supérieur à Super Buu Base, inférieur à Gohan Ultime).",
    source: "Manga DB T.42 Ch. 502 · Anime DBZ Ep. 267",
  },
  {
    id: "pws-buuccolo-piccolo",
    rank: 60,
    sagaId: "majin-buu",
    name: "Super Buu (Buuccolo · Piccolo seul absorbé)",
    formLabel: "Forme Piccolo dominante sans Goten & Trunks",
    wikiSlug: "super-buu",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1026430_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Deuxième état distinct de Buuccolo (Piccolo seul, sans l'apport additionnel de Goten et Trunks) : hérite de la stratégie et de la puissance de Piccolo au-dessus de Super Buu de base, mais en dessous du Buuccolo cumulant Goten & Trunks.",
    source: "Manga DB T.42 · Anime DBZ · Guides & Jeux officiels",
  },
  {
    id: "pws-goku-eoz",
    rank: 57,
    sagaId: "majin-buu",
    name: "Son Goku (Fin de Z · 28e Tenkaichi Budōkai)",
    formLabel: "10 ans après Kid Buu · Duel contre Oob",
    wikiSlug: "son-goku",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Goku dix ans après la défaite de Kid Buu, au sommet de l'épilogue du manga original (Tome 42), parti entraîner la réincarnation de Majin Buu Pur.",
    source: "Manga DB T.42 Ch. 518-519",
  },
  {
    id: "pws-gotenks-ssj1",
    rank: 63,
    sagaId: "majin-buu",
    name: "Gotenks Super Saiyan",
    formLabel: "Fusion Métamol SSJ1 · Super Ghost Kamikaze Attack",
    wikiSlug: "gotenks",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0709_GotenksSS1_709.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Déjà redoutable en SSJ1 dans la Salle de l'Esprit et du Temps grâce à ses techniques imprévisibles avant de passer directement en SSJ3.",
    source: "Manga DB T.41 Ch. 490-493",
  },
  {
    id: "pws-super-buu-base",
    rank: 61,
    sagaId: "majin-buu",
    name: "Super Buu (Base)",
    formLabel: "Forme maléfique sans absorption extérieure",
    wikiSlug: "super-buu",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0618_Buu2nd_618.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Né de l'absorption du Gros Buu par le Buu Gris. Plus taillé pour le combat que Gros Buu, il affronte Gotenks SSJ3 avant d'absorber ses adversaires.",
    source: "Manga DB T.41 (Ch. 485-496) · Anime DBZ",
  },
  {
    id: "pws-gotenks-ssj3",
    rank: 62,
    sagaId: "majin-buu",
    name: "Gotenks Super Saiyan 3",
    formLabel: "Fusion Métamol · Salle de l'Esprit et du Temps",
    wikiSlug: "gotenks",
    variantHint: "SSJ3",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0639_GotenksSS3_639.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Fait jeu égal avec Super Buu de base et prend même l'avantage physique juste avant que la limite de temps de la fusion ne l'interrompe.",
    source: "Manga DB T.41 Ch. 493-496 · Anime DBZ",
  },
  {
    id: "pws-evil-buu",
    rank: 63,
    sagaId: "majin-buu",
    name: "Majin Buu Gris (Mal Pur)",
    formLabel: "Part maléfique expulsée par Gros Buu · Tome 41",
    wikiSlug: "majin-boo-purement-mauvais",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0503_Buu3rd_503.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Emporte la majeure partie de la puissance lors de la scission du Gros Buu et le domine aisément avant de le transformer en chocolat pour devenir Super Buu.",
    source: "Manga DB T.41 Ch. 485 · Anime DBZ Ep. 255",
  },
  {
    id: "pws-majin-vegeta",
    rank: 64,
    sagaId: "majin-buu",
    name: "Majin Vegeta (Super Saiyan 2)",
    formLabel: "Potentiel libéré par Babidi · Tome 39",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0754_VegetaM_754.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Fait jeu égal avec Goku SSJ2 lors de leur duel et se sacrifie dans le Final Explosion face à Gros Buu.",
    source: "Manga DB T.39 Ch. 458-467 · Anime DBZ",
  },
  {
    id: "pws-vegeta-ssj2-buu",
    rank: 64,
    sagaId: "majin-buu",
    name: "Vegeta Super Saiyan 2",
    formLabel: "Fin de l'arc Buu · Contre Kid Buu",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0735_VegetaSS2_735.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Gagne de précieuses minutes face à Kid Buu pour permettre à Goku de charger son Ki puis le Genkidama universel.",
    source: "Manga DB T.42 Ch. 512-516",
  },
  {
    id: "pws-great-saiyaman",
    rank: 65,
    sagaId: "majin-buu",
    name: "Great Saiyaman (Son Gohan)",
    formLabel: "Arc Great Saiyaman · 25e Tenkaichi Budōkai",
    wikiSlug: "son-gohan",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0349_GreatSaiyaman1_349.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Identité secrète de Gohan lycéen au début de la saga Buu. Moins entraîné qu'au Cell Game mais toujours capable de passer en Super Saiyan 2.",
    source: "Manga DB T.36-T.38 (Ch. 421-445)",
  },
  {
    id: "pws-goten-ssj-buu",
    rank: 65,
    sagaId: "majin-buu",
    name: "Son Goten (Super Saiyan)",
    formLabel: "Éveil précoce · 25e TB & Salle de l'Esprit",
    wikiSlug: "son-goten",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0658_GotenTeenSS1_658.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Plus jeune Super Saiyan de l'histoire (7 ans), rivalisant en duel amical avec Gohan et Trunks avant de former Gotenks.",
    source: "Manga DB T.36-T.40",
  },
  {
    id: "pws-trunks-kid-ssj-buu",
    rank: 65,
    sagaId: "majin-buu",
    name: "Trunks Enfant (Super Saiyan)",
    formLabel: "Vainqueur division junior · 25e TB",
    wikiSlug: "trunks",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0408_TrunksTeenSS1_408.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Légèrement supérieur à Goten en SSJ1, il surprend Vegeta à l'entraînement et fusionne avec Goten pour devenir Gotenks.",
    source: "Manga DB T.36-T.40",
  },
  {
    id: "pws-fat-buu",
    rank: 65,
    sagaId: "majin-buu",
    name: "Majin Buu (Gros Buu)",
    formLabel: "Forme éveillée · Influence du Grand Kaio Shin",
    wikiSlug: "super-buu",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0640_Buu1st_640.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Écrase Dabra, Gohan et Majin Vegeta avant d'être dominé par Goku SSJ3. Sa puissance est bridée par la bonté du Grand Kaio Shin.",
    source: "Manga DB T.39-T.40 (Ch. 460-475) · Dossier DBFR Kid Buu",
  },
  {
    id: "pws-broly-dbz",
    rank: 66,
    sagaId: "films-dbz",
    name: "Broly (Super Saiyan Légendaire)",
    formLabel: "Films DBZ n°8 & n°10",
    wikiSlug: "broly-dbz",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0624_BrolySS1_624.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Écrase Goku, Vegeta, Gohan, Trunks et Piccolo réunis dans le Film 8, puis revient encore plus fort dans le Film 10. Décrit par Takao Koyama et les guides Toei comme l'un des ennemis les plus terrifiants des films Z.",
    source: "Films DBZ n°8 & n°10 · Interviews Takao Koyama · Daizenshuu 6",
  },
  {
    id: "pws-broly-dbz-ssj",
    rank: 66,
    sagaId: "films-dbz",
    name: "Broly (Super Saiyan bridé)",
    formLabel: "Contrôlé par le diadème de Paragus · Film 8",
    wikiSlug: "broly-dbz",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0624_BrolyNSS1_624.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Forme Super Saiyan intermédiaire à l'aura bleutée avant la destruction du diadème et l'éveil du Super Saiyan Légendaire.",
    source: "Film DBZ n°8 · Broly le Super Guerrier",
  },
  {
    id: "pws-bojack-full",
    rank: 66,
    sagaId: "films-dbz",
    name: "Bojack (Pleine Puissance)",
    formLabel: "Forme transformée · Film DBZ n°9",
    wikiSlug: "bojack",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0411_BojackFP_411.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Domine Vegeta, Trunks, Piccolo et Gohan SSJ1 dans le Film 9 avant de succomber à l'éveil SSJ2 de Gohan.",
    source: "Film DBZ n°9 · Les Mercenaires de l'Espace",
  },
  {
    id: "pws-super-c13",
    rank: 66,
    sagaId: "films-dbz",
    name: "Super C-13",
    formLabel: "C-14 & C-15 absorbés · Film DBZ n°7",
    wikiSlug: "android-13",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0702_Android13M_702.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Surclasse Goku, Vegeta et Trunks Super Saiyan réunis grâce aux puces de C-14 et C-15, ne tombant que face au Genkidama absorbé par Goku SSJ.",
    source: "Film DBZ n°7 · L'Offensive des Cyborgs",
  },
  {
    id: "pws-bardock-ssj",
    rank: 66,
    sagaId: "films-dbz",
    name: "Bardock (Super Saiyan)",
    formLabel: "Episode of Bardock · Contre Chilled",
    wikiSlug: "bardock",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0151_BardockSS1_151.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Éveille le Super Saiyan sur la Planète Plant par rage contre Chilled, créant la légende du Super Saiyan crainte par la famille de Freezer.",
    source: "OAV & Manga Dragon Ball : Episode of Bardock (2011)",
  },
  {
    id: "pws-cooler-final",
    rank: 66,
    sagaId: "films-dbz",
    name: "Cooler (Forme Finale · 5ème Forme)",
    formLabel: "Transformation supplémentaire · Film DBZ n°5",
    wikiSlug: "cooler",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0740_Cooler2nd_740.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Dépasse Freezer sur Namek grâce à une transformation de plus que son frère, écrasant Goku Kaioken avant d'être projeté dans le Soleil par Goku Super Saiyan.",
    source: "Film DBZ n°5 · La Revanche de Cooler",
  },

  // ── SAGA CELL & CYBORGS (CELL PARFAIT vs SUPER PERFECT CELL DISSOCIÉS !) ──
  {
    id: "pws-gohan-ssj2",
    rank: 67,
    sagaId: "cell",
    name: "Son Gohan Super Saiyan 2",
    formLabel: "Cell Game · Tome 34-35",
    wikiSlug: "son-gohan",
    variantHint: "SSJ2",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032650_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Premier guerrier à franchir le mur du Super Saiyan. Surclasse aisément Cell Forme Parfaite et les Cell Jr., puis désintègre Super Perfect Cell malgré un bras blessé.",
    source: "Manga DB T.34-T.35 (Ch. 408-416)",
  },
  {
    id: "pws-super-perfect-cell",
    rank: 68,
    sagaId: "cell",
    name: "Super Perfect Cell",
    formLabel: "Retour post-autodestruction (Zenkai · Niveau SSJ2)",
    wikiSlug: "cell",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0666_PerfectCell_666.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Distinct de sa Forme Parfaite initiale : après son autodestruction, son Zenkai Saiyan le propulse au niveau d'un SSJ2 avec assez d'énergie pour déclarer pouvoir détruire le système solaire.",
    source: "Manga DB T.35 Ch. 413-416",
  },
  {
    id: "pws-perfect-cell",
    rank: 69,
    sagaId: "cell",
    name: "Cell (Forme Parfaite)",
    formLabel: "C-17 & C-18 absorbés · Cell Game initial",
    wikiSlug: "cell",
    variantHint: "Parfait",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0649_Cell3rd_649.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Avant son Zenkai : surclasse Super Vegeta, Super Trunks et domine Goku SSJ Maîtrisé, mais est totalement dépassé dès que Gohan passe en Super Saiyan 2.",
    source: "Manga DB T.32-T.34 (Ch. 382-411)",
  },
  {
    id: "pws-gohan-ssj1-cell",
    rank: 71,
    sagaId: "cell",
    name: "Son Gohan Super Saiyan Maîtrisé",
    formLabel: "Full Power SSJ1 · Cell Game",
    wikiSlug: "son-gohan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0706_GohanTeenSS1_706.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Déjà plus puissant que Goku SSJ Maîtrisé dès sa sortie de la Salle de l'Esprit et du Temps, mais refusant de libérer sa colère avant le sacrifice de C-16.",
    source: "Manga DB T.34 Ch. 402-406",
  },
  {
    id: "pws-mecha-freezer",
    rank: 76,
    sagaId: "cell",
    name: "Mecha Freezer",
    formLabel: "Corps cybernétique · Arc Retour sur Terre",
    wikiSlug: "freezer",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0498_FriezaMecha_498.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Reconstruit en cyborg et plus puissant que sur Namek selon ses propres dires, mais tranché instantanément par Trunks du Futur Super Saiyan.",
    source: "Manga DB T.28 Ch. 330-332",
  },
  {
    id: "pws-goku-ssj-cell",
    rank: 70,
    sagaId: "cell",
    name: "Son Goku Super Saiyan Maîtrisé",
    formLabel: "Full Power SSJ · Cell Game",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0680_GokuSS1_680.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Supérieur à Super Vegeta et Super Trunks grâce à la maîtrise permanente du Super Saiyan sans perte d'énergie. Livre un combat serré contre Cell Parfait avant de céder la place à Gohan.",
    source: "Manga DB T.33-T.34 (Ch. 397-403)",
  },
  {
    id: "pws-super-trunks-g3",
    rank: 71,
    sagaId: "cell",
    name: "Super Trunks (SSJ Grade 3)",
    formLabel: "Dai San Dankai · Puissance brute > Cell Parfait (vitesse réduite)",
    wikiSlug: "trunks",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0665_TrunksST_665.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Sa force brute dépasse même celle de Cell Parfait initial, mais l'hypertrophie musculaire détruit sa vitesse et l'empêche de toucher Cell.",
    source: "Manga DB T.33 Ch. 386-388",
  },
  {
    id: "pws-vegeta-ssj1-cell",
    rank: 74,
    sagaId: "cell",
    name: "Vegeta Super Saiyan (Arc Cyborgs)",
    formLabel: "Premier éveil SSJ1 · Contre C-19 & C-18",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0478_VegetaSS1_478.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Détruit C-19 avec le Big Bang Attack mais cède face à l'énergie infinie de C-18 avant d'entrer dans la Salle de l'Esprit et du Temps.",
    source: "Manga DB T.29-T.30 (Ch. 343-355)",
  },
  {
    id: "pws-trunks-ssj-retour",
    rank: 75,
    sagaId: "cell",
    name: "Trunks du Futur (Super Saiyan · Retour sur Terre)",
    formLabel: "Découpe Mecha Freezer & Roi Cold",
    wikiSlug: "trunks-du-futur",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0721_TrunksFutureSS1_721.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Élimine Mecha Freezer et le Grand Roi Cold en quelques secondes dès son arrivée du futur pour avertir Goku de la menace des Cyborgs.",
    source: "Manga DB T.28 Ch. 331-333",
  },
  {
    id: "pws-gohan-futur-ssj",
    rank: 75,
    sagaId: "cell",
    name: "Son Gohan du Futur (Super Saiyan)",
    formLabel: "Mentor de Trunks · Chronologie du Futur",
    wikiSlug: "son-gohan-futur",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0258_GohanFutureSS1_258.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Dernier défenseur de la Terre dans le futur de Trunks, résistant seul face à C-17 et C-18 du futur malgré la perte de son bras.",
    source: "Manga DB T.33 Chapitre spécial Trunks · TV Special DBZ",
  },
  {
    id: "pws-super-garlic-jr",
    rank: 76,
    sagaId: "cell",
    name: "Super Garlic Jr. (Forme Géante)",
    formLabel: "Immortel · Planète Makyo (Arc Retour sur Terre)",
    wikiSlug: "garlic-jr",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0630_SuperGarlicJr_630.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Amplifié par l'approche de l'étoile Makyo et doté de l'immortalité, il affronte Piccolo, Gohan et Krilin avant d'être scellé dans la Dead Zone.",
    source: "Anime DBZ Ep. 108-117 · Film DBZ n°1",
  },
  {
    id: "pws-super-vegeta",
    rank: 71,
    sagaId: "cell",
    name: "Super Vegeta (SSJ Grade 2)",
    formLabel: "Salle de l'Esprit et du Temps · Tome 32",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0597_VegetaSV_597.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Écrase Cell Forme Semi-Parfaite mais est totalement dominé dès que Cell atteint sa Forme Parfaite.",
    source: "Manga DB T.32 Ch. 377-385",
  },
  {
    id: "pws-cell-semi-perfect",
    rank: 72,
    sagaId: "cell",
    name: "Cell (Forme Semi-Parfaite)",
    formLabel: "C-17 absorbé · Tome 31-32",
    wikiSlug: "cell",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0667_Cell2nd_667.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Surclasse nettement C-16 et Piccolo-Kami après l'absorption de C-17, avant d'être dominé par Super Vegeta.",
    source: "Manga DB T.31-T.32 (Ch. 372-381)",
  },
  {
    id: "pws-cell-imperfect",
    rank: 73,
    sagaId: "cell",
    name: "Cell (1ère Forme · Imparfait)",
    formLabel: "Après absorption de villes humaines · Arc Cyborgs",
    wikiSlug: "cell",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0596_Cell1st_596.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "D'abord inférieur à Piccolo-Kami à Ginger Town, il absorbe des milliers d'humains jusqu'à surpasser Piccolo-Kami et C-17 et faire jeu égal avec C-16.",
    source: "Manga DB T.30-T.31 (Ch. 361-372)",
  },
  {
    id: "pws-c16",
    rank: 73,
    sagaId: "cell",
    name: "C-16",
    formLabel: "Androïde mécanique pur · Dr. Gero",
    wikiSlug: "android-16",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032070_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Fait jeu égal avec Cell Imparfait après l'absorption de milliers d'humains, bien au-dessus de C-17 et Piccolo-Kami.",
    source: "Manga DB T.31 Ch. 370-372",
  },
  {
    id: "pws-piccolo-kami",
    rank: 74,
    sagaId: "cell",
    name: "Piccolo (Fusion avec Kami)",
    formLabel: "Namek sans nom · Saga Cyborgs",
    wikiSlug: "piccolo",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1025590_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Sa réunification avec le Tout-Puissant le hisse brièvement au-dessus de tous les Super Saiyans du moment, faisant jeu égal avec C-17.",
    source: "Manga DB T.30-T.31 (Ch. 360-368)",
  },
  {
    id: "pws-c17",
    rank: 75,
    sagaId: "cell",
    name: "C-17 (Saga Cyborgs)",
    formLabel: "Cyborg à énergie infinie · Dr. Gero",
    wikiSlug: "android-17",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032090_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Surclasse les Super Saiyans du début de l'arc Cyborgs et rivalise à armes égales avec Piccolo-Kami grâce à son endurance inépuisable.",
    source: "Manga DB T.30-T.31 (Ch. 354-368)",
  },
  {
    id: "pws-c18",
    rank: 76,
    sagaId: "cell",
    name: "C-18 (Saga Cyborgs)",
    formLabel: "Cyborg à énergie infinie · Dr. Gero",
    wikiSlug: "android-18",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1027160_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Brise le bras de Vegeta Super Saiyan grâce à son énergie illimitée et sa puissance supérieure aux premiers Super Saiyans.",
    source: "Manga DB T.30 Ch. 352-355",
  },

  // ── SAGA NAMEK & FREEZER (FORMES DISSOCIÉES) ──
  {
    id: "pws-goku-ssj-namek",
    rank: 77,
    sagaId: "namek",
    name: "Son Goku Super Saiyan (Namek)",
    formLabel: "Éveil sur Namek · Tome 27",
    wikiSlug: "son-goku",
    variantHint: "Namek",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0680_GokuSS1_680.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "150 000 000 (Daizenshuu 7)",
    justification:
      "Multiplicateur ×50 officiel sur sa base de 3 000 000. Domine Freezer 100 % et clôt l'ère des puissances chiffrées officielles.",
    source: "Manga DB T.27 Ch. 317-327 · Daizenshuu 7 p. 83 · SEG",
  },
  {
    id: "pws-freezer-100",
    rank: 78,
    sagaId: "namek",
    name: "Freezer (100 % Pleine Puissance)",
    formLabel: "Forme Finale à 100 %",
    wikiSlug: "freezer",
    variantHint: "100%",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0694_FriezaFP_694.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "120 000 000 (Daizenshuu 7)",
    justification:
      "Pleine puissance maximale sur Namek (120M BP). Rivalise brièvement avec Goku SSJ avant de s'épuiser. L'Anime DBZ et le Jump Gold Selection 5 confirment que sa puissance menace de détruire l'Univers Mortel (de taille finie).",
    source: "Manga DB T.27 Ch. 322-326 · Daizenshuu 7 p. 83 · Anime DBZ · Jump Gold Selection 5",
  },
  {
    id: "pws-freezer-50",
    rank: 79,
    sagaId: "namek",
    name: "Freezer (Forme Finale · 50 %)",
    formLabel: "Moitié de sa puissance",
    wikiSlug: "freezer",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0649_Frieza4th_649.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "60 000 000 (Daizenshuu 7)",
    justification:
      "Domine totalement Goku base (3M) et encaisse son Kamehameha Kaioken ×20 d'une seule main. Cité dans l'Anime DBZ et le Jump Gold Selection 5 comme capable de détruire l'Univers Mortel (fini).",
    source: "Manga DB T.26-T.27 (Ch. 312-316) · Daizenshuu 7 · Anime DBZ · Jump Gold Selection 5",
  },
  {
    id: "pws-goku-kk20-namek",
    rank: 80,
    sagaId: "namek",
    name: "Son Goku (Kaioken ×20)",
    formLabel: "Base 3 000 000 × 20 · Contre Freezer 50 %",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1014370_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "60 000 000 BP (Daizenshuu 7)",
    justification:
      "Pic maximal de Goku avant le Super Saiyan : blesse brièvement Freezer 50 % mais épuise son corps.",
    source: "Manga DB T.27 Ch. 313 · Daizenshuu 7 p. 83",
  },
  {
    id: "pws-goku-kk10-namek",
    rank: 80,
    sagaId: "namek",
    name: "Son Goku (Kaioken ×10)",
    formLabel: "Base 3 000 000 × 10 · Contre Freezer Forme Finale",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0742_Goku_742.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "30 000 000 BP (Manga T.27 · Daizenshuu 7)",
    justification:
      "Utilisé en continu face à Freezer Forme Finale avant que ce dernier ne révèle n'utiliser que la moitié de sa force.",
    source: "Manga DB T.27 Ch. 312 · Daizenshuu 7 p. 83",
  },
  {
    id: "pws-goku-namek-3m",
    rank: 80,
    sagaId: "namek",
    name: "Son Goku (Zenkai Cuve de Soin · Base)",
    formLabel: "Zenkai post-Ginyu · Avant Kaioken",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0677_Goku_677.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "3 000 000 BP (Daizenshuu 7 · SEG)",
    justification:
      "Zenkai monumental après sa guérison dans la cuve de Freezer : passe de 90 000 à 3 000 000 en base et rivalise avec Freezer Forme Finale retenu.",
    source: "Manga DB T.26 Ch. 306-310 · Daizenshuu 7 p. 83 · SEG",
  },
  {
    id: "pws-vegeta-namek-final",
    rank: 80,
    sagaId: "namek",
    name: "Vegeta (4ème Zenkai · Post-Dende)",
    formLabel: "Soigné par Dende · Contre Freezer Forme Finale",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0651_Vegeta_651.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "> 1 000 000 BP (Supérieur à Piccolo-Nail · Manga T.26)",
    justification:
      "Ultime Zenkai sur Namek après s'être fait blesser par Krilin puis soigner par Dende : seul guerrier capable de suivre du regard les rayons mortels de Freezer Forme Finale.",
    source: "Manga DB T.26 Ch. 303-306",
  },
  {
    id: "pws-freezer-form3",
    rank: 81,
    sagaId: "namek",
    name: "Freezer (3ème Forme)",
    formLabel: "Forme allongée · Surclasse Piccolo-Nail",
    wikiSlug: "freezer",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0695_Frieza3rd_695.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Écrase Piccolo fusionné avec Nail sans difficulté avant de dévoiler sa véritable forme finale.",
    source: "Manga DB T.26 Ch. 302-304",
  },
  {
    id: "pws-freezer-form2",
    rank: 81,
    sagaId: "namek",
    name: "Freezer (2ème Forme)",
    formLabel: "Plus d'un million d'unités",
    wikiSlug: "freezer",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0282_Frieza2nd_282.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "1 000 000+ (Manga T.25 Ch. 296)",
    justification:
      "Première transformation dépassant le million d'unités ; rivalise avec Piccolo fusionné avec Nail. Dans l'Anime DBZ (ép. 82) et le Jump Gold Selection 5, il est déjà décrit comme disposant d'une puissance capable de détruire l'Univers Mortel (de taille finie).",
    source: "Manga DB T.25 Ch. 296-302 · Anime DBZ Ep. 82 · Jump Gold Selection 5",
  },
  {
    id: "pws-freezer-form1",
    rank: 81,
    sagaId: "namek",
    name: "Freezer (1ère Forme)",
    formLabel: "Forme de restriction · Pod impérial",
    wikiSlug: "freezer",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0745_Frieza1stPod_745.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "530 000 (Manga T.24 Ch. 286)",
    justification:
      "Déclare lui-même une puissance de 530 000 unités face à Nail, bien au-dessus du Commando Ginyu entier.",
    source: "Manga DB T.24 Ch. 286",
  },
  {
    id: "pws-vegeta-namek-250k",
    rank: 82,
    sagaId: "namek",
    name: "Vegeta (3ème Zenkai · Post-Recoome)",
    formLabel: "Après Senzu · Rivalise avec Freezer 1ère Forme",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0400_Vegeta_400.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "250 000 BP (V-Jump · Daizenshuu)",
    justification:
      "Élimine Jeice sans effort après son Zenkai post-Recoome, puis force Freezer 1ère Forme (530 000) à passer en 2ème Forme.",
    source: "Manga DB T.24-T.25 (Ch. 288-296) · V-Jump",
  },
  {
    id: "pws-gohan-namek-200k",
    rank: 82,
    sagaId: "namek",
    name: "Son Gohan (Zenkai Post-Recoome · Contre Freezer)",
    formLabel: "Soigné par Senzu & Dende · Blesse Freezer 2ème Forme",
    wikiSlug: "son-gohan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0564_GohanKid_564.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "200 000 BP (V-Jump)",
    justification:
      "Après ses blessures contre Recoome puis Freezer, ses éclats de colère repoussent brièvement Freezer 2ème et 3ème Forme.",
    source: "Manga DB T.25-T.26 (Ch. 298-303) · V-Jump",
  },
  {
    id: "pws-goku-namek-180k",
    rank: 82,
    sagaId: "namek",
    name: "Son Goku (Kaioken ×2 · Contre Ginyu)",
    formLabel: "90 000 × 2 · Scouter du Capitaine Ginyu",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0559_Goku_559.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "180 000 BP (Manga T.24 Ch. 284 · Daizenshuu 7)",
    justification:
      "Terrifie le Capitaine Ginyu (120 000) en atteignant 180 000 unités sous son Scouter, poussant Ginyu à utiliser l'Échange de Corps.",
    source: "Manga DB T.24 Ch. 284 · Daizenshuu 7 p. 83",
  },
  {
    id: "pws-ginyu",
    rank: 82,
    sagaId: "namek",
    name: "Capitaine Ginyu",
    formLabel: "Chef du Commando Ginyu",
    wikiSlug: "ginyu",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0560_Ginyu_560.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "120 000 BP (Manga T.24 Ch. 284 · Daizenshuu 7)",
    justification:
      "Soldat d'élite le plus puissant de l'Armée de Freezer hors sa famille. Surpassé par Goku Kaioken (180 000), il tente alors l'Échange de Corps.",
    source: "Manga DB T.24 Ch. 284-288 · Daizenshuu 7 p. 83",
  },
  {
    id: "pws-goku-namek-90k",
    rank: 82,
    sagaId: "namek",
    name: "Son Goku (Arrivée Namek · 100G)",
    formLabel: "Entraînement à 100G · Base contre Recoome, Burter & Jeice",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0629_Goku_629.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "90 000 BP (Daizenshuu 7 p. 83)",
    justification:
      "Atterrit sur Namek après 6 jours d'entraînement à gravité ×100 : neutralise Recoome d'un seul coup et ridiculise Burter et Jeice sans effort.",
    source: "Manga DB T.24 Ch. 279-283 · Daizenshuu 7 p. 83",
  },
  {
    id: "pws-krilin-namek-75k",
    rank: 82,
    sagaId: "namek",
    name: "Krilin (Fin Namek · Contre Freezer)",
    formLabel: "Potentiel libéré en croissance continue",
    wikiSlug: "krilin",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0564_Krillin_564.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "75 000 BP (V-Jump)",
    justification:
      "Son potentiel libéré par le Grand Chef continue de croître jusqu'au combat contre Freezer 2ème Forme, dont il tranche la queue avec le Kienzan.",
    source: "Manga DB T.25 Ch. 299 · V-Jump",
  },
  {
    id: "pws-vegeta-namek-30k",
    rank: 82,
    sagaId: "namek",
    name: "Vegeta (2ème Zenkai · Post-Zabon)",
    formLabel: "Guéri sur le vaisseau de Freezer · Contre Zabon & Recoome",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0378_Vegeta_378.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "~30 000 BP (Scouter de Jeice · Manga T.23 Ch. 275)",
    justification:
      "Prend sa revanche sur Zabon Forme Monstre et élimine Guldo, avant d'être submergé par la résistance de Recoome.",
    source: "Manga DB T.23 Ch. 268-276 · Daizenshuu 7",
  },
  {
    id: "pws-vegeta-namek-24k",
    rank: 82,
    sagaId: "namek",
    name: "Vegeta (1er Zenkai · Arrivée Namek)",
    formLabel: "Zenkai post-Terre · Contre Kiwi & Dodoria",
    wikiSlug: "vegeta",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0678_Vegeta_678.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "24 000 BP (Manga T.21 Ch. 249 · Daizenshuu 7)",
    justification:
      "Sa guérison après son combat sur Terre le fait passer de 18 000 à 24 000 : il pulvérise Kiwi (18 000) et Dodoria (22 000) avant de céder face à Zabon Monstre.",
    source: "Manga DB T.21-T.22 (Ch. 249-260) · Daizenshuu 7",
  },
  {
    id: "pws-ginyu-goku",
    rank: 82,
    sagaId: "namek",
    name: "Ginyu (dans le corps de Goku)",
    formLabel: "Échange de Corps · Ne maîtrise pas le Ki de Goku",
    wikiSlug: "ginyu",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0560_GinyuGoku_560.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "23 000 BP (Scouter de Jeice · Manga T.24 Ch. 289)",
    justification:
      "Incapable d'harmoniser son esprit avec le corps de Goku, il tombe à 23 000 unités et se fait dominer par Gohan, Krilin puis Vegeta.",
    source: "Manga DB T.24 Ch. 289-290",
  },
  {
    id: "pws-gohan-namek-14k",
    rank: 82,
    sagaId: "namek",
    name: "Son Gohan (Potentiel débloqué · Grand Chef)",
    formLabel: "Éveil par Saichōrō · Contre le Commando Ginyu",
    wikiSlug: "son-gohan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0407_GohanKid_407.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "14 000+ BP (Scouter de Ginyu · Manga T.23 Ch. 273)",
    justification:
      "Dépasse immédiatement les 14 000 unités après l'intervention du Grand Chef Saichōrō face à Guldo et Recoome.",
    source: "Manga DB T.23 Ch. 273",
  },
  {
    id: "pws-krilin-namek-13k",
    rank: 82,
    sagaId: "namek",
    name: "Krilin (Potentiel débloqué · Grand Chef)",
    formLabel: "Éveil par Saichōrō · Contre le Commando Ginyu",
    wikiSlug: "krilin",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0480_Krillin_480.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "13 000+ BP (Scouter de Ginyu · Manga T.23 Ch. 273)",
    justification:
      "Son potentiel éveillé par le Grand Chef multiplie sa puissance de combat et lui permet d'affronter Guldo aux côtés de Gohan.",
    source: "Manga DB T.23 Ch. 273",
  },

  // ── SAGA SAIYAN (FORMES DISSOCIÉES) ──
  {
    id: "pws-vegeta-oozaru",
    rank: 83,
    sagaId: "saiyan",
    name: "Vegeta (Oozaru · Gorille Géant)",
    formLabel: "Lune artificielle · ×10 Base Saiyan",
    wikiSlug: "vegeta",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    officialPowerNote: "180 000 (18 000 × 10 · Manga T.20)",
    justification:
      "Décuple sa puissance de base de 18 000 tout en gardant toute sa raison. Brise Goku et n'est stoppé que par Yajirobe qui coupe sa queue.",
    source: "Manga DB T.20 Ch. 233-237",
  },
  {
    id: "pws-goku-kk4-saiyan",
    rank: 84,
    sagaId: "saiyan",
    name: "Son Goku (Kaioken ×4)",
    formLabel: "Duel contre le Canon Garric · Tome 19",
    wikiSlug: "son-goku",
    variantHint: "Kaioken",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1014370_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "32 000+ BP (8 000+ × 4 · Daizenshuu 7)",
    justification: "Repousse le Canon Garric de Vegeta au prix de blessures musculaires extrêmes.",
    source: "Manga DB T.19 Ch. 231 · Daizenshuu 7",
  },
  {
    id: "pws-goku-kk3-saiyan",
    rank: 84,
    sagaId: "saiyan",
    name: "Son Goku (Kaioken ×3)",
    formLabel: "Domine Vegeta · Scouter de Bulma explose (> 21 000)",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0705_Goku_705.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "24 000+ BP (8 000+ × 3 · Manga T.19 Ch. 230)",
    justification:
      "Dépasse nettement Vegeta (18 000) et fait exploser le Scouter de Bulma au-delà de 21 000 unités.",
    source: "Manga DB T.19 Ch. 230",
  },
  {
    id: "pws-vegeta-saiyan",
    rank: 85,
    sagaId: "saiyan",
    name: "Vegeta (Base)",
    formLabel: "Prince des Saiyans · Arrivée sur Terre",
    wikiSlug: "vegeta",
    variantHint: "Saiyan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0678_Vegeta_678.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "18 000 BP (Daizenshuu 7 p. 82)",
    justification:
      "Domine Goku base et Kaioken ×2 ; ne cède que face au Kaioken ×3 et ×4 avant de recourir à l'Oozaru.",
    source: "Manga DB T.19 Ch. 228-232 · Daizenshuu 7",
  },
  {
    id: "pws-goku-kk2-saiyan",
    rank: 85,
    sagaId: "saiyan",
    name: "Son Goku (Kaioken ×2)",
    formLabel: "8 000+ × 2 · Premiers échanges contre Vegeta",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0632_Goku_632.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "16 000+ BP (8 000+ × 2 · Manga T.19)",
    justification:
      "Permet à Goku de neutraliser Nappa en un éclair et de résister aux premiers assauts de Vegeta avant de monter au Kaioken ×3.",
    source: "Manga DB T.19 Ch. 227-229",
  },
  {
    id: "pws-goku-base-saiyan",
    rank: 86,
    sagaId: "saiyan",
    name: "Son Goku (Base · Retour de chez Kaio)",
    formLabel: "Entraînement à 10G chez Kaio · Tome 19",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0583_Goku_583.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "8 000+ BP (Manga T.19 Ch. 224 · Daizenshuu 7)",
    justification: "Domine aisément Nappa sans même recourir au Kaioken avant d'affronter Vegeta.",
    source: "Manga DB T.19 Ch. 224-227",
  },
  {
    id: "pws-nappa",
    rank: 87,
    sagaId: "saiyan",
    name: "Nappa",
    formLabel: "Général Saiyan · Invasion de la Terre",
    wikiSlug: "nappa",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0693_Nappa_693.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "4 000 BP (Daizenshuu 7 p. 82)",
    justification:
      "Écrase Ten Shin Han, Chaozu, Piccolo et Gohan grâce à sa robustesse exceptionnelle.",
    source: "Manga DB T.18-T.19 (Ch. 214-227) · Daizenshuu 7",
  },
  {
    id: "pws-raditz",
    rank: 88,
    sagaId: "saiyan",
    name: "Raditz",
    formLabel: "Frère aîné de Goku · Scouter",
    wikiSlug: "raditz",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0604_Raditz_604.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "1 500 BP (Daizenshuu 7 p. 82)",
    justification:
      "Surclasse aisément Goku (416) et Piccolo (408) réunis, ne tombant que sous le Makankosappo après le sacrifice de Goku.",
    source: "Manga DB T.17 Ch. 195-204 · Daizenshuu 7",
  },
  {
    id: "pws-gohan-raditz",
    rank: 88,
    sagaId: "saiyan",
    name: "Son Gohan (Arrivée de Raditz · Colère)",
    formLabel: "Coup de tête contre Raditz · Pic émotionnel",
    wikiSlug: "son-gohan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0354_GohanKid_354.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "1 307 BP (1 calme · 710 pleurs · Manga T.17 Ch. 203)",
    justification:
      "Brise la capsule de Raditz et fissure son armure d'un coup de tête à 1 307 unités, stupéfiant Raditz.",
    source: "Manga DB T.17 Ch. 199-203",
  },
  {
    id: "pws-goku-raditz",
    rank: 88,
    sagaId: "saiyan",
    name: "Son Goku (Arrivée de Raditz)",
    formLabel: "Avant entraînement chez Kaio · Tome 17",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0479_Goku_479.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "416 BP (334 avec poids · 924 Kamehameha · Manga T.17)",
    justification:
      "Mesuré à 334 puis 416 sans ses vêtements lourds par le Scouter de Raditz, montant à 924 lors de son Kamehameha.",
    source: "Manga DB T.17 Ch. 199-201",
  },
  {
    id: "pws-piccolo-raditz",
    rank: 88,
    sagaId: "saiyan",
    name: "Piccolo (Arrivée de Raditz)",
    formLabel: "Avant entraînement · Makankosappo",
    wikiSlug: "piccolo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0629_Piccolo_629.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "408 BP (322 avec poids · 1 330 Makankosappo · Manga T.17)",
    justification:
      "Mesuré à 322 puis 408 sans sa cape lourde ; son Makankosappo concentré atteint 1 330 unités (puis 1 480) et transperce Raditz.",
    source: "Manga DB T.17 Ch. 199-204",
  },
  {
    id: "pws-krilin-raditz",
    rank: 88,
    sagaId: "saiyan",
    name: "Krilin (Arrivée de Raditz)",
    formLabel: "Mesuré par le Scouter de Bulma · Tome 18",
    wikiSlug: "krilin",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0330_Krillin_330.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "206 BP (Scouter de Bulma · Manga T.18 Ch. 209)",
    justification:
      "Puissance mesurée à Kame House juste avant son année d'entraînement auprès de Kami qui le fera monter à 1 770 BP.",
    source: "Manga DB T.18 Ch. 209",
  },

  // ── DRAGON BALL CLASSIQUE ──
  {
    id: "pws-goku-23tb",
    rank: 89,
    sagaId: "db-classique",
    name: "Son Goku (23e Tenkaichi Budōkai)",
    formLabel: "Adulte · Vainqueur de Piccolo Ma Junior",
    wikiSlug: "son-goku",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Sommet de Dragon Ball Classique après 3 ans d'entraînement auprès de Kami et Mr. Popo. Remporte son unique Tenkaichi Budōkai face à Piccolo.",
    source: "Manga DB T.15-T.16 (Ch. 180-194)",
  },
  {
    id: "pws-piccolo-23tb",
    rank: 89,
    sagaId: "db-classique",
    name: "Piccolo / Ma Junior (23e Tenkaichi Budōkai)",
    formLabel: "Réincarnation de Piccolo Daimaō · Finale 23e TB",
    wikiSlug: "piccolo",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Dépasse largement Piccolo Daimaō et Kami. Pousse Goku dans ses ultimes retranchements lors de la finale du 23e Tenkaichi Budōkai.",
    source: "Manga DB T.15-T.16 (Ch. 180-194)",
  },
  {
    id: "pws-piccolo-daimao",
    rank: 89,
    sagaId: "db-classique",
    name: "Piccolo Daimaō (Jeune)",
    formLabel: "Roi Démon · Jeunesse retrouvée",
    wikiSlug: "roi-demon-piccolo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0673_PiccoloKing_673.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "260 (Daizenshuu 7)",
    justification:
      "Premier antagoniste d'envergure mondiale dans Dragon Ball, capable de raser une capitale d'un seul geste.",
    source: "Manga DB T.13-T.14 (Ch. 151-161) · Daizenshuu 7 p. 82",
  },
  {
    id: "pws-piccolo-daimao-old",
    rank: 89,
    sagaId: "db-classique",
    name: "Piccolo Daimaō (Vieux)",
    formLabel: "Libéré de l'autocuiseur · Avant vœu de jeunesse",
    wikiSlug: "roi-demon-piccolo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0570_PiccoloKing_570.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Même âgé et affaibli, bat facilement Son Goku (sortant du 22e Tenkaichi Budōkai) avant de retrouver sa jeunesse grâce à Shenron.",
    source: "Manga DB T.12-T.13 (Ch. 142-148)",
  },
  {
    id: "pws-tao-cyborg",
    rank: 89,
    sagaId: "db-classique",
    name: "Cyborg Tao Pai Pai",
    formLabel: "Reconstruit en cyborg · 23e Tenkaichi Budōkai",
    wikiSlug: "tao-pai-pai",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0672_TaoPaiPaiCbg_672.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Nettement plus fort que lors de l'arc Red Ribbon grâce à son corps cybernétique et son Super Dodompa, mais dominé par Tenshinhan au 23e TB.",
    source: "Manga DB T.15 Ch. 168-170",
  },
  {
    id: "pws-roshi-max",
    rank: 90,
    sagaId: "db-classique",
    name: "Tortue Géniale (Max Power)",
    formLabel: "Forme musclée · Destruction de la Lune",
    wikiSlug: "tortue-geniale",
    tempGameArtUrl:
      "https://fr.dblegends.net/assets/card_icons/BChaIco_0567_KameSenninPPM_567.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Déploie toute sa puissance musculaire pour éteindre le Mont Fry Pan et détruire la Lune au 21e Tenkaichi Budōkai.",
    source: "Manga DB T.2 Ch. 14 · T.5 Ch. 51",
  },
  {
    id: "pws-roshi",
    rank: 90,
    sagaId: "db-classique",
    name: "Tortue Géniale / Jackie Chun",
    formLabel: "Maître de l'École de la Tortue · 21e-22e Tenkaichi",
    wikiSlug: "tortue-geniale",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1029140_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    officialPowerNote: "139 BP (Scouter de Bulma · Manga T.18 · Daizenshuu 7)",
    justification:
      "Référence fondatrice des arts martiaux terriens. Détruit la Lune au 21e Tenkaichi Budōkai en forme Max Power.",
    source: "Manga DB T.5 Ch. 51 · T.18 Ch. 209 · Daizenshuu 7 p. 82",
  },
  {
    id: "pws-goku-oozaru-pilaf",
    rank: 91,
    sagaId: "db-classique",
    name: "Son Goku (Oozaru · Arc Pilaf)",
    formLabel: "Gorille Géant · 10 × 10 (Château de Pilaf)",
    wikiSlug: "son-goku",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    officialPowerNote: "100 BP (10 × 10 · Daizenshuu 7 p. 82)",
    justification:
      "Première transformation involontaire de Goku à la pleine lune, décuplant sa puissance initiale de 10 à 100 unités pour détruire le château de Pilaf.",
    source: "Manga DB T.2 Ch. 21-22 · Daizenshuu 7 p. 82",
  },
  ...DB_CLASSIQUE_NEW_CURATED_ENTRIES.map((e) => ({
    ...e,
    rank: 90,
    sagaId: "db-classique" as const,
    curated: true as const,
  })),
  ...DBZ_NEW_CURATED_ENTRIES.map((e) => ({
    ...e,
    rank: 60,
    curated: true as const,
  })),
  ...DBS_NEW_CURATED_ENTRIES.map((e) => ({
    ...e,
    rank: 30,
    curated: true as const,
  })),
  ...GT_DAIMA_OAV_NEW_CURATED_ENTRIES.map((e) => ({
    ...e,
    rank: 40,
    curated: true as const,
  })),
  ...SDBH_FILM_NEW_CURATED_ENTRIES.map((e) => ({
    ...e,
    rank: 20,
    curated: true as const,
  })),
];

/** Maps a bot.db_sagas slug + series to one of the 19 Consensus Saga strata */
function mapDbSagaToConsensusSaga(
  sagaSlug: string | null | undefined,
  sagaSeries: string | null | undefined,
): PowerConsensusSagaId {
  const s = (sagaSlug ?? "").toLowerCase();
  const ser = (sagaSeries ?? "").toUpperCase();

  if (
    ser === "SDBH" ||
    ser === "GAME" ||
    [
      "super-dragon-ball-heroes",
      "prison-planet",
      "universe-creation",
      "new-space-time-war",
      "big-bang-mission",
      "time-kaioshin",
      "jump-force",
    ].includes(s)
  ) {
    return "sdbh-xenoverse";
  }
  if (["black-frieza", "super-hero"].includes(s)) return "black-frieza-super-hero";
  if (s === "granolah") return "granola";
  if (s === "broly") return "broly-dbs";
  if (["moro", "galactic-patrol"].includes(s)) return "moro";
  if (s === "tournament-of-power") return "tdp";
  if (s === "future-trunks") return "goku-black";
  if (s === "champa") return "champa";
  if (s === "golden-frieza") return "resurrection-f";
  if (s === "god") return "battle-of-gods";
  if (s === "daima" || ser === "DB_DAIMA") return "daima";
  if (s === "oav2008") return "films-dbz";
  if (["buu", "great-saiyaman"].includes(s)) return "majin-buu";
  if (["cell", "androids", "retour_sur_terre"].includes(s)) return "cell";
  if (["namek", "saga_freezer"].includes(s)) return "namek";
  if (["saiyan", "saga_bardock"].includes(s)) return "saiyan";
  if (
    [
      "pilaf",
      "tournament-21",
      "red-ribbon",
      "uranai-baba",
      "tournament-22b",
      "piccolo-daimao",
      "tournament-23",
    ].includes(s) ||
    ser === "DB"
  ) {
    return "db-classique";
  }
  if (s.startsWith("gt-") || ser === "DBGT") return "dbgt";
  if (ser === "DBS_MOVIE") return "broly-dbs";
  if (ser === "DBS_MANGA") return "granola";
  if (ser === "DBS") return "tdp";
  return "hors-serie";
}

/**
 * Authoritative saga override by exact Wiki character slug.
 * Overrides both DB debutSagaId and fallback heuristics whenever a character's
 * Wiki metadata is missing or points to the wrong arc.
 */
const EXPLICIT_SAGA_BY_SLUG: Record<string, PowerConsensusSagaId> = {
  // Dragon Ball Daima
  "majin-koo": "daima",
  "majin-doo": "daima",
  "majin-kuu": "daima",
  "majin-duu": "daima",
  goma: "daima",
  gomah: "daima",
  degesu: "daima",
  "dr-arinsu": "daima",
  glorio: "daima",
  pansie: "daima",
  panzy: "daima",
  neva: "daima",
  marba: "daima",
  hybis: "daima",
  kadan: "daima",
  rymus: "daima",
  "warp-sama": "daima",
  "soldats-du-royaume-des-demons": "daima",
  "tamagami-numero-un": "daima",
  "tamagami-numero-deux": "daima",
  "tamagami-numero-trois": "daima",
  // Tournoi du Pouvoir (Univers 1-12 Kaio Shins & fighters)
  ag: "tdp",
  anat: "tdp",
  cae: "tdp",
  ilu: "tdp",
  ogma: "tdp",
  renso: "tdp",
  "barry-karn": "tdp",
  "jiren-futur": "tdp",
  // Goku Black / Future Trunks timeline (DBS)
  "zen-o-futur": "goku-black",
  "super-shenron-futur": "goku-black",
  "whis-futur": "goku-black",
  "beerus-futur": "goku-black",
  "dabra-futur": "goku-black",
  "pui-pui-futur": "goku-black",
  "kaio-shin-de-l-est-futur": "goku-black",
  "yajirobe-futur": "goku-black",
  "gowasu-futur": "goku-black",
  "mai-futur": "goku-black",
  "zamasu-futur": "goku-black",
  "zamasu-volonte": "goku-black",
  // Univers 6 · Champa
  "super-shenron": "champa",
  tights: "champa",
  // Résurrection 'F'
  guarana: "resurrection-f",
  // Battle of Gods
  yamoshi: "battle-of-gods",
  // DBS : Broly
  cheely: "broly-dbs",
  beets: "broly-dbs",
  gine: "broly-dbs",
  leek: "broly-dbs",
  nion: "broly-dbs",
  "veku-dbs": "broly-dbs",
  // Saga Moro
  esca: "moro",
  pybara: "moro",
  "robots-og": "moro",
  // Black Freezer & Super Hero
  "alpha-n-1": "black-frieza-super-hero",
  "alpha-n-2": "black-frieza-super-hero",
  "alpha-n-3": "black-frieza-super-hero",
  "alpha-n-4": "black-frieza-super-hero",
  "alpha-n-5": "black-frieza-super-hero",
  "alpha-n-6": "black-frieza-super-hero",
  "alpha-n-12": "black-frieza-super-hero",
  vomi: "black-frieza-super-hero",
  gevo: "black-frieza-super-hero",
  // Saga Majin Buu
  ikose: "majin-buu",
  idasa: "majin-buu",
  "maman-d-idasa": "majin-buu",
  kibito: "majin-buu",
  // Saga Cyborgs & Cell (including Garlic Jr. filler & Future Trunks Cell-era timeline)
  vinegar: "cell",
  "ten-shin-han-futur": "cell",
  "chaozu-futur": "cell",
  "chichi-futur": "cell",
  "oolong-futur": "cell",
  "tama-futur": "cell",
  // Saga Namek & Freezer
  raichi: "namek",
  zakuro: "namek",
  // Saga Saiyan
  "kaio-du-nord": "saiyan",
  // Dragon Ball Classique
  dieu: "db-classique",
  "c-8": "db-classique",
  "son-gohan-grand-pere": "db-classique",
  "sbires-de-to-le-carotteur": "db-classique",
  // Dragon Ball GT
  palace: "dbgt",
  "super-mega-canon-sigma": "dbgt",
  // Films DBZ & OAV
  aca: "films-dbz",
  avo: "films-dbz",
  chilled: "films-dbz",
  ginger: "films-dbz",
  "veku-dbz": "films-dbz",
  // SDBH, Xenoverse, FighterZ, Fusions, Legends & DBO
  aeos: "sdbh-xenoverse",
  "gohan-black": "sdbh-xenoverse",
  "c-21": "sdbh-xenoverse",
  "c-1617": "sdbh-xenoverse",
  july: "sdbh-xenoverse",
  "n-76": "sdbh-xenoverse",
  shallot: "sdbh-xenoverse",
  gotan: "sdbh-xenoverse",
  "den-goku": "sdbh-xenoverse",
  colohan: "sdbh-xenoverse",
  "ex-piririn": "sdbh-xenoverse",
  "gohanks-futur": "sdbh-xenoverse",
  piccohan: "sdbh-xenoverse",
  fooler: "sdbh-xenoverse",
  "baby-hatchiyack": "sdbh-xenoverse",
  "baby-janenba": "sdbh-xenoverse",
  "mr-poko-poko": "sdbh-xenoverse",
  "son-goku-god-fusion": "sdbh-xenoverse",
  // Hors-série (Neko Majin Z, Go! Go! Ackman, Dragon Ball SD)
  kreeza: "hors-serie",
  onio: "hors-serie",
  honey: "hors-serie",
  abra: "hors-serie",
  "neko-majin-z": "hors-serie",
  "ackman-go-go-ackman": "hors-serie",
  "n-9-dragon-ball-sd": "hors-serie",
};

/**
 * Infers the exact Saga stratum for every standalone Wiki character based on
 * French/English slugs, names, affiliations, and races audited from bot.db_characters.
 */
function inferSagaForCharacter(row: {
  slug: string;
  name: string;
  race: string | null;
  affiliation: string | null;
  description: string | null;
}): PowerConsensusSagaId {
  const slug = row.slug.toLowerCase();
  if (EXPLICIT_SAGA_BY_SLUG[slug]) return EXPLICIT_SAGA_BY_SLUG[slug];
  const hay = `${slug} ${row.name} ${row.race ?? ""} ${row.affiliation ?? ""}`.toLowerCase();
  const aff = (row.affiliation ?? "").toLowerCase();
  const race = (row.race ?? "").toLowerCase();

  // 1. SDBH, Xenoverse & Dragon Ball Online
  if (
    /dragon ball online|dragon ball heroes|xenoverse|jump-force/.test(hay) ||
    /\b(xeno|cc|sdbh|demigra|towa|mira|fu|cumber|hearts|chronoa|kaio-shin-du-temps|karoly|mechikabura|shroom|salsa|putine|gravy|lagss|oren|kamin|crimson-masked|red pants|paella|narak|aen|pinich|sealas|shallet)\b/.test(
      hay,
    )
  ) {
    return "sdbh-xenoverse";
  }

  // 2. Films DBZ & OAV
  if (
    /mercenaire de tullece|subalterne de uiro|\bhera\b|neko majin|konats/.test(hay) ||
    /\b(janemba|cooler|metal-cooler|fooler|bojack|boujack|tapion|hirudegarn|hirudegan|hildegarn|slugh|slug|soldats-de-slugg|zeeun|turles|thalès|thales|tullece|garlick|garlic|broly-dbz|broly-futur|paragus-dbz|android-13|android-14|android-15|c-13|c-14|c-15|bio-broly|wheelo|uiro|dr-willow|dr-kochin|misokattsun|dr-raichi|raichi|hatchiyack|pikkon|paikuhan|gogeta-dbz|tarble|abo|kado|anguila|dorodabo|medamatcha|lucifer|le-valet-de-lucifer|pasta|bongo|saike)\b/.test(
      hay,
    )
  ) {
    return "films-dbz";
  }

  // 3. Dragon Ball GT
  if (
    /dragon maléfique|parasite de baby|machine mutante|tsuful/.test(hay) ||
    /\b(gt|baby|omega|li-shenron|syn-shenron|suu-shenron|nova-shenron|eis-shenron|super-c-17|giru|riildo|majuub|uub-gt|ledgic|oceanus|naturon|haze|rage-shenron|son-goku-jr|vegeta-jr|dr-mu|lood|cardinal-muchy-muchy)\b/.test(
      hay,
    )
  ) {
    return "dbgt";
  }

  // 4. Dragon Ball Daima
  if (
    /\b(daima|tamagami|gomah|goma|arinsu|dr-arinsu|glorio|panzy|pansie|degesu|degasu|neva|majin-kuu|majin-duu|majin-koo|majin-doo|hybis|marba|kadan|rymus|warp-sama|soldats-du-royaume-des-demons)\b/.test(
      hay,
    )
  ) {
    return "daima";
  }

  // 5. Black Freezer & Super Hero
  if (
    /\b(gamma-1|gamma-2|gamma|hedo|magenta|carmine|cell-max|piccolo-orange|black-freezer|gohan-beast)\b/.test(
      hay,
    )
  ) {
    return "black-frieza-super-hero";
  }

  // 6. Saga Granola
  if (
    /heater|cerealien|céréalien/.test(hay) ||
    /\b(granola|gas-heater|elec|elec-heater|maki|maki-heater|oil|oil-heater|monaito|monite|oatmeel|oatmil|flake|toronbo)\b/.test(
      hay,
    )
  ) {
    return "granola";
  }

  // 7. DBS : Broly
  if (/\b(broly-dbs|gogeta-dbs|cheelai|lemo|paragus-dbs|kikono|berryblue|bah|angol)\b/.test(hay)) {
    return "broly-dbs";
  }

  // 8. Saga Moro / Patrouille Galactique
  if (
    /patrouille galactique|race de jaco/.test(hay) ||
    /\b(moro|merus|saganbo|seven-three|7-3|shimorekka|yunba|cranberry|macareni|yuzun|chiwak|cabira)\b/.test(
      hay,
    )
  ) {
    return "moro";
  }

  // 9. Battle of Gods (Beerus/Bills & Whis)
  if (
    /\b(bills|beerus|beerus-futur|whis|whis-futur|oracle|poisson-oracle)\b/.test(slug) ||
    /assistant de bills/.test(aff)
  ) {
    return "battle-of-gods";
  }

  // 10. Résurrection 'F'
  if (/\b(golden-freezer|sorbet|tagoma|shisami|jaco)\b/.test(slug)) {
    return "resurrection-f";
  }

  // 11. Saga Univers 6 / Tournoi de Champa
  if (
    /\b(champa|champa-dieu-de-la-destruction|vados|hit|cabba|cabbe|frost|botamo|magetta|monaka|zuno|zalama)\b/.test(
      slug,
    ) ||
    /univers 6/.test(aff)
  ) {
    return "champa";
  }

  // 12. Tournoi du Pouvoir (inclut Zen'o, Grand Prêtre, Dieux de la Destruction & Anges des 12 Univers)
  if (
    /pride troopers|trio de dangers|team univers|univers (2|3|4|9|10|11)|dieu de la destruction|\bange\b/.test(
      hay,
    ) ||
    /\b(zeno|assistants-de-zen-o|daishinkan|grand-pretre|jiren|jiren-futur|toppo|dyspo|vermoudh|belmod|marcarita|quitela|liquiir|liquir|iwan|heles|mosco|moscow|arack|arak|sidra|rumsshi|rhumush|geene|gin|cus|awamo|sour|camparri|campari|cognac|cognic|korn|mojito|martinu|martine|cacktail|caulifla|kale|kafla|kefla|ribrianne|brianne-de-chateau|bergamo|basil|lavender|anilaza|katopesla|obni|ganoss|rozie|kakunsa|damom|gamisaras)\b/.test(
      hay,
    )
  ) {
    return "tdp";
  }

  // 13. Saga Goku Black / Trunks du Futur
  if (
    /\b(zamasu|zamasu-fusionne|goku-black|son-goku-black|gowasu|mai-futur|trunks-du-futur|gohan-black)\b/.test(
      slug,
    )
  ) {
    return "goku-black";
  }
  // Future Timeline Z-Fighters & Androids belong to Saga Cyborgs & Cell
  if (
    /\b(son-gohan-futur|c-17-futur|c-18-futur|cell-futur|trunks-futur|piccolo-futur|vegeta-futur|son-goku-futur|krilin-futur|bulma-futur|yamcha-futur|tenshinhan-futur|kame-sennin-futur|puerh-futur)\b/.test(
      slug,
    )
  ) {
    return "cell";
  }

  // 14. Saga Majin Buu (inclut Kaio Shin, Kibito, Dai Kaio, Babidi, 25e TB, Goten, Videl, Pan)
  if (
    /25e tenkaichi|servant de babidi|au-delà|glind|shinjin/.test(hay) ||
    /\b(buu|boo|babidi|bibidi|dabra|dabura|spopovitch|yamu|pui-pui|yakon|gotenks|vegetto|son-goten|goten|videl|mr-satan|hercule|uub|oob|kibito|kaio-shin|dai-kaio|kaio-du-sud|kaio-de-l-est|kaio-de-l-ouest|great-saiyaman|pan|bra|marron|bee|sharpner|eraser|pintar|killa|mighty-mask|olivu|angela|captain-chicken)\b/.test(
      hay,
    )
  ) {
    return "majin-buu";
  }

  // 15. Saga Cyborgs & Cell
  if (
    /humain artificiel|androïde|android|cyborg/.test(hay) ||
    /\b(cell|c-16|c-17|c-18|c-19|c-20|gero|trunks|king-cold|roi-cold|mecha-freezer|carony|piroshki|pizza)\b/.test(
      slug,
    )
  ) {
    return "cell";
  }

  // 16. Saga Namek & Freezer
  if (
    /armée de freezer|soldat de freezer|commando ginyu|race de freezer|yardrat/.test(hay) ||
    /\b(freezer|frieza|zabon|zarbon|dodoria|ginyu|recoome|burter|jeice|guldo|cui|kiwi|nail|dende|guru|grand-chef|mouri|cargo|appule|apple|nabana|raspberry|rasberry|polunga|porunga)\b/.test(
      hay,
    )
  ) {
    return "namek";
  }

  // 17. Saga Saiyan & Bardock
  if (
    /saibaiman|saiyan de caste inférieure/.test(hay) ||
    /\b(raditz|nappa|bardock|kaiwareman|saibaman|roi-vegeta|kaio-du-nord|bubbles|gregory|toma|fasha|celipa|shugesh|borgos|totepo|vegeta|son-gohan|grand-roi-enma|gozu|mezu|princesse-serpent)\b/.test(
      slug,
    )
  ) {
    return "saiyan";
  }

  // 18. Dragon Ball Classique
  if (
    /guerriers z|expert en arts martiaux|ruban rouge|red ribbon|terrien|animal anthropomorphe/.test(
      hay,
    ) ||
    /\b(son-goku|piccolo|bulma|krilin|krillin|tenshinhan|ten-shin-han|yamcha|chi-chi|chichi|lunch|launch|tortue-geniale|jackie-chun|chaozu|yajirobe|pilaf|shu|mai|tao-pai-pai|general-blue|commander-red|colonel|tambourine|cymbal|drum|piano|roi-demon-piccolo|karin|popo|kami|tout-puissant|gyumao|nam|giran|bacterian|ranfan|baba|akkuman|ackman|upah|bora|oolong|plume|puar|brief|arale|senbei|shenron|c-8|huit|ninjamurasaki|murasaki|buyon|silver|white|black|metallitron|pamputt|roi-chapa|homme-loup|annin|robot-pirate|husky|annonceur-du-tournoi-de-l-empire-mifan|dauphin|octopapa|pteranodon|mr-poko-poko|mutaito|chow)\b/.test(
      hay,
    )
  ) {
    return "db-classique";
  }

  // Remaining Nameks -> Namek; remaining Saiyans -> Saiyan
  if (race.includes("namek")) return "namek";
  if (race.includes("saiyan")) return "saiyan";

  return "hors-serie";
}

interface MatchedTempArt {
  url: string;
  origin: "dokkan" | "legends";
  label: "Dokkan Battle" | "DB Legends";
}

function matchVerifiedTempGameArt(
  charName: string,
  formLabel: string,
  sagaId?: PowerConsensusSagaId,
): MatchedTempArt | null {
  const c = charName.toLowerCase();
  const f = formLabel.toLowerCase();
  const full = `${c} ${f}`;

  const d = (id: string): MatchedTempArt => ({
    url: `https://dokkanbattle.net/assets/character/thumb/card_${id}_thumb.webp`,
    origin: "dokkan",
    label: "Dokkan Battle",
  });
  const l = (file: string): MatchedTempArt => ({
    url: `https://fr.dblegends.net/assets/card_icons/${file}`,
    origin: "legends",
    label: "DB Legends",
  });

  if (/\bgoku\b/.test(c) && !/black|xeno|cc/.test(c)) {
    if (/ultra instinct|mui|\bui\b/.test(f)) return l("BChaIco_0688_GokuUI_688.webp");
    if (/ssj4|super saiyan 4/.test(f) && /daima/.test(full)) return d("1032550");
    if (/ssj4|super saiyan 4/.test(f)) return l("BChaIco_0751_GokuSS4_751.webp");
    if (/blue|ssjb|ssgss/.test(f) && /kaio/.test(f))
      return l("BChaIco_0738_GokuSSGSSKAIOU_738.webp");
    if (/blue|ssjb|ssgss/.test(f)) return l("BChaIco_0718_GokuSSGSS_718.webp");
    if (/god|divin|ssjg/.test(f)) return l("BChaIco_0711_GokuSSG_711.webp");
    if (/ssj3|super saiyan 3/.test(f) && sagaId === "daima")
      return l("BChaIco_0722_GokuKidDMSS3_722.webp");
    if (/ssj3|super saiyan 3/.test(f) && sagaId === "dbgt")
      return l("BChaIco_0701_GokuKidGTSS3_701.webp");
    if (/ssj3|super saiyan 3/.test(f)) return l("BChaIco_0735_GokuSS3_735.webp");
    if (/ssj2|super saiyan 2/.test(f)) return l("BChaIco_0753_GokuSS2_753.webp");
    if (/super saiyan|\bssj\b|ss1/.test(f) && sagaId === "dbgt")
      return l("BChaIco_0713_GokuKidGTSS1_713.webp");
    if (/super saiyan|\bssj\b|ss1/.test(f) && sagaId === "daima")
      return l("BChaIco_0654_GokuKidDMSS1_654.webp");
    if (/super saiyan|\bssj\b|ss1/.test(f)) return l("BChaIco_0680_GokuSS1_680.webp");
    if (/kaioken|kaïoken/.test(f)) return d("1014370");
    if (sagaId === "dbgt") return l("BChaIco_0588_GokuKidGT_588.webp");
    if (sagaId === "daima") return l("BChaIco_0644_GokuKidDM_644.webp");
  }

  if (/\bvegeta\b/.test(c) && !/baby/.test(c)) {
    if (/blue.*(évolué|evolue|evolved)|ssjbe/.test(f))
      return l("BChaIco_0690_VegetaSSGSSEvo_690.webp");
    if (/blue|ssjb|ssgss/.test(f)) return l("BChaIco_0748_VegetaSSGSS_748.webp");
    if (/god|divin|ssjg/.test(f)) return l("BChaIco_0287_VegetaSSG_287.webp");
    if (/ssj4|super saiyan 4/.test(f)) return l("BChaIco_0751_VegetaSS4_751.webp");
    if (/ssj3|super saiyan 3/.test(f)) return l("BChaIco_0714_VegetaKidDMSS3_714.webp");
    if (/majin/.test(full)) return l("BChaIco_0754_VegetaM_754.webp");
    if (/ssj2|super saiyan 2/.test(f)) return l("BChaIco_0735_VegetaSS2_735.webp");
    if (/super vegeta|grade 2/.test(f)) return l("BChaIco_0597_VegetaSV_597.webp");
    if (/super saiyan|\bssj\b/.test(f)) return l("BChaIco_0478_VegetaSS1_478.webp");
    if (sagaId === "saiyan" || sagaId === "namek") return l("BChaIco_0678_Vegeta_678.webp");
    if (sagaId === "champa" || sagaId === "tdp" || sagaId === "resurrection-f")
      return l("BChaIco_0718_VegetaSSGSS_718.webp");
    if (sagaId === "battle-of-gods") return l("BChaIco_0536_VegetaSS2_536.webp");
    if (sagaId === "majin-buu") return l("BChaIco_0735_VegetaSS2_735.webp");
    if (sagaId === "cell") return l("BChaIco_0478_VegetaSS1_478.webp");
  }

  if (/\bgohan\b/.test(c) && !/black|baby|grand-p/.test(c)) {
    if (/beast/.test(f)) return l("BChaIco_0752_GohanSHB_752.webp");
    if (/futur/.test(c)) return l("BChaIco_0258_GohanFuture_258.webp");
    if (/saiyaman/.test(full)) return l("BChaIco_0349_GreatSaiyaman1_349.webp");
    if (/ultime|ultimate|mystic|potentiel/.test(f) && sagaId === "black-frieza-super-hero")
      return l("BChaIco_0579_GohanSHU_579.webp");
    if (/ultime|ultimate|mystic|potentiel/.test(f)) return l("BChaIco_0617_GohanUltimate_617.webp");
    if (/ssj2|super saiyan 2/.test(f)) return l("BChaIco_0599_GohanTeenSS2_599.webp");
    if (sagaId === "saiyan" || sagaId === "namek") return l("BChaIco_0407_GohanKid_407.webp");
    if (sagaId === "cell") return l("BChaIco_0118_GohanTeen_118.webp");
    if (
      sagaId === "tdp" ||
      sagaId === "champa" ||
      sagaId === "goku-black" ||
      sagaId === "resurrection-f"
    )
      return l("BChaIco_0326_GohanDBS_326.webp");
    if (sagaId === "black-frieza-super-hero") return l("BChaIco_0552_GohanSH_552.webp");
  }

  if (/\bpiccolo\b/.test(c) && !/daima|roi/.test(c)) {
    if (/orange/.test(full)) return l("BChaIco_0752_OrangePiccolo_752.webp");
    if (/potentiel/.test(full)) return l("BChaIco_0551_PiccoloSHAP_551.webp");
    if (sagaId === "black-frieza-super-hero") return l("BChaIco_0594_PiccoloSH_594.webp");
    if (sagaId === "namek" || sagaId === "cell") return l("BChaIco_0719_Piccolo_719.webp");
    if (sagaId === "tdp" || sagaId === "champa" || sagaId === "resurrection-f")
      return l("BChaIco_0663_Piccolo_663.webp");
    if (sagaId === "majin-buu") return l("BChaIco_0629_Piccolo_629.webp");
  }

  if (/\bgogeta\b/.test(c)) {
    if (/blue|ssjb|ssgss/.test(f)) return l("BChaIco_0729_GogetaSSGSS_729.webp");
    if (/ssj4|super saiyan 4/.test(f)) return l("BChaIco_0751_GogetaSS4_751.webp");
    if (/super saiyan|\bssj\b|super gogeta/.test(f)) return l("BChaIco_0707_GogetaSS1_707.webp");
  }
  if (/\bvegetto\b|\bvegito\b/.test(c)) {
    if (/blue|ssjb|ssgss/.test(f)) return l("BChaIco_0646_VegitoSSGSS_646.webp");
    if (/super saiyan|\bssj\b|super vegetto/.test(f)) return l("BChaIco_0717_VegitoSV_717.webp");
    return l("BChaIco_0646_Vegito_646.webp");
  }
  if (/\bgotenks\b/.test(c)) {
    if (/ssj3|super saiyan 3/.test(f)) return l("BChaIco_0639_GotenksSS3_639.webp");
    if (/ssj|super saiyan/.test(f)) return l("BChaIco_0709_GotenksSS1_709.webp");
    return l("BChaIco_0193_Gotenks_193.webp");
  }
  if (/\bgoten\b/.test(c)) {
    if (/ssj|super saiyan/.test(f)) return l("BChaIco_0658_GotenTeenSS1_658.webp");
    return l("BChaIco_0343_GotenTeen_343.webp");
  }
  if (/\btrunks\b/.test(c)) {
    if (/grade 3|dai san dankai|super trunks/.test(full))
      return l("BChaIco_0665_TrunksST_665.webp");
    if (/rage/.test(full)) return l("BChaIco_0619_TrunksFutureSSA_619.webp");
    if (sagaId === "dbgt") return l("BChaIco_0602_TrunksGT_602.webp");
    if (sagaId === "majin-buu") return l("BChaIco_0344_TrunksTeen_344.webp");
    if (sagaId === "goku-black") return l("BChaIco_0384_TrunksFuture_384.webp");
    if (/super saiyan|\bssj\b/.test(f)) return l("BChaIco_0721_TrunksFutureSS1_721.webp");
    if (sagaId === "cell") return l("BChaIco_0226_Trunks_226.webp");
  }

  if (/freezer|frieza/.test(c)) {
    if (/golden/.test(full)) return l("BChaIco_0737_FriezaGold_737.webp");
    if (/mecha/.test(full)) return l("BChaIco_0498_FriezaMecha_498.webp");
    if (/100%|full power|pleine puissance/.test(f)) return l("BChaIco_0694_FriezaFP_694.webp");
    if (/3ème|3eme/.test(full)) return l("BChaIco_0695_Frieza3rd_695.webp");
    if (/2ème|2eme/.test(full)) return l("BChaIco_0282_Frieza2nd_282.webp");
    if (/1ère|1ere/.test(full)) return l("BChaIco_0745_Frieza1stPod_745.webp");
    return l("BChaIco_0649_Frieza4th_649.webp");
  }

  if (/\bbuu\b|\bboo\b/.test(c)) {
    if (/gohan|buuhan/.test(full)) return l("BChaIco_0716_BuuGohan_716.webp");
    if (/gotenks|buutenks/.test(full)) return l("BChaIco_0327_BuuGotenks_327.webp");
    if (/kid|pur/.test(full)) return l("BChaIco_0538_BuuFinal_538.webp");
    if (/gris|mauvais|evil/.test(full)) return l("BChaIco_0503_Buu3rd_503.webp");
    if (/super buu|super boo/.test(full)) return l("BChaIco_0618_Buu2nd_618.webp");
    if (/gros|fat|bon|good/.test(full)) return l("BChaIco_0640_Buu1st_640.webp");
  }

  if (/\bcell\b/.test(c) && !/max|jr|junior/.test(c)) {
    if (/super parfait|super perfect/.test(full)) return l("BChaIco_0666_PerfectCell_666.webp");
    if (/semi/.test(full)) return l("BChaIco_0667_Cell2nd_667.webp");
    if (/imparfait|1ère|1ere/.test(full)) return l("BChaIco_0596_Cell1st_596.webp");
    if (/parfait|perfect/.test(f)) return l("BChaIco_0649_Cell3rd_649.webp");
  }

  if (/krilin|krillin/.test(c)) return l("BChaIco_0681_Krillin_681.webp");
  if (/yamcha/.test(c) && sagaId === "db-classique") return l("BChaIco_0328_YoungYamcha_328.webp");
  if (/tenshinhan|ten shin han/.test(c)) return l("BChaIco_0692_TienShinhan_692.webp");
  if (/chaozu/.test(c)) return l("BChaIco_0692_Chaozu_692.webp");
  if (/gamma 1/.test(c)) return l("BChaIco_0759_Gamma1_759.webp");
  if (/gamma 2/.test(c)) return l("BChaIco_0549_Gamma2_549.webp");
  if (/majuub/.test(c)) return l("BChaIco_0425_SuperUub_425.webp");
  if (/eis shenron/.test(c)) return l("BChaIco_0758_Shenron3_758.webp");
  if (/suu shenron/.test(c)) return l("BChaIco_0272_Shenron4_272.webp");
  if (/zabon|zarbon/.test(c) && /métamorphose|monstre|super/.test(full))
    return l("BChaIco_0746_SuperZarbon_746.webp");
  if (/zabon|zarbon/.test(c)) return l("BChaIco_0746_Zarbon_746.webp");
  if (/dodoria/.test(c)) return l("BChaIco_0741_Dodoria_741.webp");
  if (/nail/.test(c)) return l("BChaIco_0249_Nail_249.webp");
  if (/recoome/.test(c)) return l("BChaIco_0562_Recoome_562.webp");
  if (/burter/.test(c)) return l("BChaIco_0561_Burter_561.webp");
  if (/jeice/.test(c)) return l("BChaIco_0561_Jeice_561.webp");
  if (/guldo/.test(c)) return l("BChaIco_0562_Guldo_562.webp");
  if (/tao pai pai/.test(c) && /cyborg|23e/.test(full))
    return l("BChaIco_0672_TaoPaiPaiCbg_672.webp");
  if (/tao pai pai/.test(c)) return l("BChaIco_0033_TaoPaiPai_01.webp");
  if (/caulifla/.test(c)) return l("BChaIco_0178_Caulifla_178.webp");
  if (/frost/.test(c)) return l("BChaIco_0037_Frost3rd_01.webp");
  if (/dyspo/.test(c)) return l("BChaIco_0342_Dyspo_342.webp");
  if (/bergamo/.test(c)) return l("BChaIco_0302_Bergamo_302.webp");
  if (/basil/.test(c)) return l("BChaIco_0301_Basil_301.webp");
  if (/lavender/.test(c)) return l("BChaIco_0303_Lavender_303.webp");
  if (/ribrianne/.test(c)) return l("BChaIco_0173_Ribrianne_173.webp");
  if (/hit/.test(c)) return l("BChaIco_0511_Hit_511.webp");
  if (/paikuhan|pikkon/.test(c)) return l("BChaIco_0573_Paikuhan_573.webp");
  if (/tapion/.test(c)) return l("BChaIco_0571_Tapion_571.webp");
  if (/thalès|thales|turles/.test(c)) return l("BChaIco_0636_Turles_636.webp");
  if (/chilled/.test(c)) return l("BChaIco_0152_Chilled_152.webp");
  if (/garlic/.test(c)) return l("BChaIco_0630_GarlicJr_630.webp");
  if (/videl/.test(c)) return l("BChaIco_0653_Videl_653.webp");
  if (/mr\.? satan|hercule/.test(c)) return l("BChaIco_0115_Satan_115.webp");
  if (/\bpan\b/.test(c)) return l("BChaIco_0589_Pan_589.webp");
  if (/cell junior|cell jr/.test(c)) return l("BChaIco_0557_CellJr_557.webp");
  if (/saibaim/.test(c)) return l("BChaIco_0693_Saibaiman_693.webp");
  if (/goku black/.test(c) && /rosé|rose/.test(f)) return l("BChaIco_0648_GokuBlackRose_648.webp");
  if (/goku black/.test(c)) return l("BChaIco_0648_GokuBlack_648.webp");
  if (/zamasu/.test(c) && /fusion/.test(full)) return l("BChaIco_0661_ZamasM_661.webp");
  if (/toppo/.test(c) && /dieu|destruction|god/.test(f)) return l("BChaIco_0739_ToppoGod_739.webp");
  if (/kefla|kafla/.test(c) && /ssj2|super saiyan 2/.test(f))
    return l("BChaIco_0696_KeflaSS2_696.webp");
  if (/jiren/.test(c) && /pleine puissance|full power/.test(f))
    return l("BChaIco_0683_JirenFP_683.webp");
  if (/broly/.test(c) && /dbs|super/.test(full)) return l("BChaIco_0730_BrolyBFP_730.webp");
  if (/broly/.test(c) && /légendaire|legendaire|dbz/.test(full))
    return l("BChaIco_0624_BrolySS1_624.webp");
  if (/gomah/.test(c)) return d("1032310");
  if (/majin koo|majin kuu/.test(c)) return l("BChaIco_0669_Kuu_669.webp");
  if (/tamagami.*deux|tamagami.*2/.test(c)) return l("BChaIco_0715_Tamagami2_715.webp");
  if (/janemba/.test(c)) return l("BChaIco_0572_JanembaS_572.webp");
  if (/cooler/.test(c) && /finale|final|5ème|5eme/.test(full))
    return l("BChaIco_0740_Cooler2nd_740.webp");
  if (/cooler/.test(c) && /metal|métal/.test(full)) return l("BChaIco_0698_MetalCooler_698.webp");
  if (/cooler/.test(c)) return l("BChaIco_0578_Cooler1st_578.webp");
  if (/android.?13|c-13/.test(c) && /super/.test(full))
    return l("BChaIco_0702_Android13M_702.webp");
  if (/android.?13|c-13/.test(c)) return l("BChaIco_0702_Android13_702.webp");
  if (/slugh|slug/.test(c)) return l("BChaIco_0189_Slug_189.webp");
  if (/omega/.test(c)) return l("BChaIco_0749_ShenronS1_749.webp");
  if (/syn shenron|li shenron/.test(c)) return l("BChaIco_0620_Shenron1_620.webp");
  if (/baby/.test(c) && /vegeta/.test(c)) return l("BChaIco_0601_SuperBaby2_601.webp");
  if (/super c-17|super 17/.test(c)) return d("1022090");
  if (/bojack|boujack/.test(c) && /pleine puissance|full power/.test(full))
    return l("BChaIco_0411_BojackFP_411.webp");
  if (/bojack|boujack/.test(c)) return l("BChaIco_0411_Bojack_411.webp");
  if (/dabra|dabura/.test(c)) return l("BChaIco_0755_Dabura_755.webp");
  if (/ginyu/.test(c)) return l("BChaIco_0560_Ginyu_560.webp");
  if (/bardock/.test(c)) return l("BChaIco_0725_Bardock_725.webp");
  if (/c-17|android.?17/.test(c)) return l("BChaIco_0737_Android17_737.webp");
  if (/c-18|android.?18/.test(c)) return l("BChaIco_0660_Android18_660.webp");
  if (/c-16|android.?16/.test(c)) return d("1032070");
  if (/raditz/.test(c)) return l("BChaIco_0604_Raditz_604.webp");
  if (/nappa/.test(c)) return l("BChaIco_0693_Nappa_693.webp");

  return null;
}

export async function readPowerConsensusConfig(): Promise<PowerConsensusSavedConfig | null> {
  try {
    const res = await db.execute(sql`
      SELECT prefs
      FROM public.user_preferences
      WHERE identity = ${POWER_CONSENSUS_CONFIG_IDENTITY}
      LIMIT 1
    `);
    const rows = toRows<{ prefs?: unknown }>(res);
    const row = rows[0] ?? null;
    if (!row?.prefs || typeof row.prefs !== "object") return null;
    return row.prefs as PowerConsensusSavedConfig;
  } catch {
    return null;
  }
}

export async function savePowerConsensusConfig(
  config: PowerConsensusSavedConfig,
): Promise<boolean> {
  const cleanEntryOverrides: Record<string, PowerConsensusEntryOverride> = {};
  if (config.entryOverrides && typeof config.entryOverrides === "object") {
    for (const [id, ov] of Object.entries(config.entryOverrides)) {
      if (!id || !ov || typeof ov !== "object") continue;
      const cleaned: PowerConsensusEntryOverride = {};
      if (typeof ov.name === "string" && ov.name.trim())
        cleaned.name = ov.name.trim().slice(0, 120);
      if (typeof ov.formLabel === "string") cleaned.formLabel = ov.formLabel.trim().slice(0, 160);
      if (ov.sagaId && VALID_SAGA_IDS.has(ov.sagaId)) cleaned.sagaId = ov.sagaId;
      if (typeof ov.officialPowerNote === "string")
        cleaned.officialPowerNote = ov.officialPowerNote.trim().slice(0, 100);
      if (typeof ov.justification === "string")
        cleaned.justification = ov.justification.trim().slice(0, 500);
      if (typeof ov.source === "string") cleaned.source = ov.source.trim().slice(0, 180);
      if (typeof ov.imageUrl === "string") cleaned.imageUrl = ov.imageUrl.trim().slice(0, 500);
      if (typeof ov.wikiSlug === "string" && ov.wikiSlug.trim())
        cleaned.wikiSlug = ov.wikiSlug.trim().slice(0, 120);
      if (typeof ov.hidden === "boolean") cleaned.hidden = ov.hidden;
      if (typeof ov.tiedWithPrev === "boolean") cleaned.tiedWithPrev = ov.tiedWithPrev;
      if (typeof ov.tieGroupLabel === "string") {
        cleaned.tieGroupLabel = ov.tieGroupLabel.trim().slice(0, 80);
      }
      const normalizedTier = normalizePwsTierCode(ov.tierId);
      if (normalizedTier && VALID_TIER_IDS.has(normalizedTier)) cleaned.tierId = normalizedTier;
      if (typeof ov.speedTier === "string" && ov.speedTier.trim()) {
        cleaned.speedTier = ov.speedTier.trim().slice(0, 40) as PwsSpeedTier;
      }
      if (Array.isArray(ov.feats)) {
        cleaned.feats = ov.feats
          .filter((f): f is PowerConsensusFeatTag => VALID_FEAT_TAGS.has(f))
          .slice(0, 40);
      }
      if (typeof ov.reviewNote === "string")
        cleaned.reviewNote = ov.reviewNote.trim().slice(0, 300);
      if (typeof ov.needsReview === "boolean") cleaned.needsReview = ov.needsReview;
      if (typeof ov.faqSlug === "string") cleaned.faqSlug = ov.faqSlug.trim().slice(0, 120);
      if (
        typeof ov.gapOverNext === "number" &&
        Number.isFinite(ov.gapOverNext) &&
        ov.gapOverNext >= 1
      ) {
        cleaned.gapOverNext = Math.min(1e9, Math.round(ov.gapOverNext * 1000) / 1000);
      }
      if (
        typeof ov.gapTargetId === "string" &&
        ov.gapTargetId.trim() &&
        ov.gapTargetId.trim() !== id
      ) {
        cleaned.gapTargetId = ov.gapTargetId.trim().slice(0, 120);
      }
      if (ov.gapDirection === "stronger" || ov.gapDirection === "weaker") {
        cleaned.gapDirection = ov.gapDirection;
      }
      if (
        typeof ov.gapConfidence === "string" &&
        VALID_GAP_CONFIDENCE_LEVELS.has(ov.gapConfidence as PowerGapConfidence)
      ) {
        cleaned.gapConfidence = ov.gapConfidence as PowerGapConfidence;
      }
      if (typeof ov.gapMin === "number" && Number.isFinite(ov.gapMin) && ov.gapMin >= 1) {
        cleaned.gapMin = Math.min(1e9, Math.round(ov.gapMin * 1000) / 1000);
      }
      if (typeof ov.gapMax === "number" && Number.isFinite(ov.gapMax) && ov.gapMax >= 1) {
        cleaned.gapMax = Math.min(1e9, Math.round(ov.gapMax * 1000) / 1000);
      }
      if (typeof ov.gapNote === "string") cleaned.gapNote = ov.gapNote.trim().slice(0, 160);
      if (Object.keys(cleaned).length > 0) cleanEntryOverrides[id] = cleaned;
    }
  }

  const cleanSagaMetaOverrides: Partial<
    Record<PowerConsensusSagaId, PowerConsensusSagaMetaOverride>
  > = {};
  if (config.sagaMetaOverrides && typeof config.sagaMetaOverrides === "object") {
    for (const [id, ov] of Object.entries(config.sagaMetaOverrides)) {
      if (!VALID_SAGA_IDS.has(id as PowerConsensusSagaId) || !ov || typeof ov !== "object")
        continue;
      const cleaned: PowerConsensusSagaMetaOverride = {};
      if (typeof ov.shortLabel === "string" && ov.shortLabel.trim())
        cleaned.shortLabel = ov.shortLabel.trim().slice(0, 60);
      if (typeof ov.title === "string" && ov.title.trim())
        cleaned.title = ov.title.trim().slice(0, 140);
      if (typeof ov.subtitle === "string") cleaned.subtitle = ov.subtitle.trim().slice(0, 260);
      if (typeof ov.accentHex === "string" && /^#[0-9a-fA-F]{6}$/.test(ov.accentHex.trim()))
        cleaned.accentHex = ov.accentHex.trim();
      if (Object.keys(cleaned).length > 0) {
        cleanSagaMetaOverrides[id as PowerConsensusSagaId] = cleaned;
      }
    }
  }

  const cleanCustomEntries: PowerConsensusCustomEntry[] = [];
  if (Array.isArray(config.customEntries)) {
    for (const ce of config.customEntries.slice(0, 200)) {
      if (!ce || typeof ce !== "object" || typeof ce.id !== "string" || !ce.id.trim()) continue;
      if (typeof ce.name !== "string" || !ce.name.trim()) continue;
      if (!VALID_SAGA_IDS.has(ce.sagaId)) continue;
      cleanCustomEntries.push({
        id: ce.id.trim().slice(0, 80),
        sagaId: ce.sagaId,
        name: ce.name.trim().slice(0, 120),
        formLabel: (ce.formLabel ?? "").trim().slice(0, 160) || "Forme personnalisée",
        wikiSlug: (ce.wikiSlug ?? "").trim().slice(0, 120) || "son-goku",
        imageUrl: typeof ce.imageUrl === "string" ? ce.imageUrl.trim().slice(0, 500) : undefined,
        officialPowerNote:
          typeof ce.officialPowerNote === "string" && ce.officialPowerNote.trim()
            ? ce.officialPowerNote.trim().slice(0, 100)
            : undefined,
        justification:
          (ce.justification ?? "").trim().slice(0, 500) || "Entrée ajoutée par l'administrateur.",
        source: (ce.source ?? "").trim().slice(0, 180) || "Classement PWS DBFR",
      });
    }
  }

  const cleanScalingLinks: PowerConsensusScalingLink[] = [];
  if (Array.isArray(config.scalingLinks)) {
    const seenLinkIds = new Set<string>();
    for (const ln of config.scalingLinks.slice(0, 300)) {
      if (!ln || typeof ln !== "object") continue;
      if (typeof ln.id !== "string" || !ln.id.trim() || seenLinkIds.has(ln.id.trim())) continue;
      if (typeof ln.fromId !== "string" || !ln.fromId.trim()) continue;
      if (typeof ln.toId !== "string" || !ln.toId.trim() || ln.fromId.trim() === ln.toId.trim())
        continue;
      if (!VALID_SCALING_OPS.has(ln.op)) continue;
      seenLinkIds.add(ln.id.trim());
      cleanScalingLinks.push({
        id: ln.id.trim().slice(0, 80),
        fromId: ln.fromId.trim().slice(0, 100),
        toId: ln.toId.trim().slice(0, 100),
        op: ln.op,
        source:
          (typeof ln.source === "string" ? ln.source.trim() : "").slice(0, 180) ||
          "Classement PWS DBFR",
        note:
          typeof ln.note === "string" && ln.note.trim() ? ln.note.trim().slice(0, 240) : undefined,
        evidenceUrl:
          typeof ln.evidenceUrl === "string" && ln.evidenceUrl.trim()
            ? ln.evidenceUrl.trim().slice(0, 300)
            : undefined,
      });
    }
  }

  const cleanSnapshots: PowerConsensusSnapshot[] = [];
  if (Array.isArray(config.snapshots)) {
    for (const snap of config.snapshots.slice(0, 15)) {
      if (!snap || typeof snap !== "object" || typeof snap.id !== "string" || !snap.id.trim())
        continue;
      if (typeof snap.label !== "string" || !snap.label.trim()) continue;
      if (!Array.isArray(snap.generalOrder)) continue;
      cleanSnapshots.push({
        id: snap.id.trim().slice(0, 60),
        label: snap.label.trim().slice(0, 80),
        createdAt: typeof snap.createdAt === "string" ? snap.createdAt : new Date().toISOString(),
        generalOrder: snap.generalOrder.filter(
          (id): id is string => typeof id === "string" && id.length > 0,
        ),
        tiedEntryIds: Array.isArray(snap.tiedEntryIds)
          ? snap.tiedEntryIds.filter((id): id is string => typeof id === "string" && id.length > 0)
          : [],
        entryCount: Number.isFinite(snap.entryCount) ? snap.entryCount : snap.generalOrder.length,
      });
    }
  }

  const payload: PowerConsensusSavedConfig = {
    sagaOrder: Array.isArray(config.sagaOrder)
      ? config.sagaOrder.filter((id): id is PowerConsensusSagaId => VALID_SAGA_IDS.has(id))
      : undefined,
    sagaMetaOverrides:
      Object.keys(cleanSagaMetaOverrides).length > 0 ? cleanSagaMetaOverrides : undefined,
    sagaOverrides:
      config.sagaOverrides && typeof config.sagaOverrides === "object"
        ? Object.fromEntries(
            Object.entries(config.sagaOverrides).filter(
              ([k, v]) => typeof k === "string" && k.length > 0 && VALID_SAGA_IDS.has(v),
            ),
          )
        : undefined,
    entryOverrides: Object.keys(cleanEntryOverrides).length > 0 ? cleanEntryOverrides : undefined,
    customEntries: cleanCustomEntries.length > 0 ? cleanCustomEntries : undefined,
    generalOrder: Array.isArray(config.generalOrder)
      ? config.generalOrder.filter((id): id is string => typeof id === "string" && id.length > 0)
      : undefined,
    scalingLinks: Array.isArray(config.scalingLinks) ? cleanScalingLinks : undefined,
    snapshots: cleanSnapshots.length > 0 ? cleanSnapshots : undefined,
    updatedAt: new Date().toISOString(),
  };

  const json = JSON.stringify(payload);
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${POWER_CONSENSUS_CONFIG_IDENTITY}, ${POWER_CONSENSUS_CONFIG_IDENTITY}, NULL, ${json}::jsonb, 1, NOW())
    ON CONFLICT (identity)
    DO UPDATE SET
      prefs = EXCLUDED.prefs,
      "eventCount" = COALESCE(public.user_preferences."eventCount", 0) + 1,
      "updatedAt" = NOW()
  `);
  return true;
}

export async function resetPowerConsensusConfig(): Promise<boolean> {
  await db.execute(sql`
    DELETE FROM public.user_preferences
    WHERE identity = ${POWER_CONSENSUS_CONFIG_IDENTITY}
  `);
  return true;
}

export interface PowerConsensusPagePayload {
  entries: ResolvedPowerConsensusEntry[];
  sagas: PowerConsensusSagaMeta[];
  savedConfig: PowerConsensusSavedConfig | null;
}

export async function resolvePowerConsensusPayload(): Promise<PowerConsensusPagePayload> {
  let charRows: {
    id: number;
    slug: string | null;
    name: string;
    race: string | null;
    affiliation: string | null;
    ki: string | null;
    maxKi: string | null;
    image: string | null;
    portraitXv2: string | null;
    description: string | null;
    debutSagaId: number | null;
  }[] = [];
  let varRows: {
    id: number;
    characterId: number;
    slug: string;
    label: string;
    displayName: string | null;
    form: string | null;
    image: string | null;
    powerLevel: string | null;
    ki: string | null;
    maxKi: string | null;
    summary: string | null;
    sagaSlug: string | null;
    sagaName: string | null;
    sagaSeries: string | null;
  }[] = [];
  let transfoRows: {
    id: number;
    characterId: number | null;
    name: string;
    image: string | null;
    ki: string | null;
  }[] = [];
  let sagaRows: {
    id: number;
    slug: string;
    name: string;
    series: string | null;
  }[] = [];
  let savedConfig: PowerConsensusSavedConfig | null = null;

  try {
    const [chars, vars, transfos, allSagas, cfg] = await Promise.all([
      db
        .select({
          id: botCharacters.id,
          slug: botCharacters.slug,
          name: botCharacters.name,
          race: botCharacters.race,
          affiliation: botCharacters.affiliation,
          ki: botCharacters.ki,
          maxKi: botCharacters.maxKi,
          image: botCharacters.image,
          portraitXv2: botCharacters.portraitXv2,
          description: botCharacters.description,
          debutSagaId: botCharacters.debutSagaId,
        })
        .from(botCharacters)
        .where(eq(botCharacters.visible, true))
        .orderBy(asc(botCharacters.id)),
      db
        .select({
          id: botCharacterVariants.id,
          characterId: botCharacterVariants.characterId,
          slug: botCharacterVariants.slug,
          label: botCharacterVariants.label,
          displayName: botCharacterVariants.displayName,
          form: botCharacterVariants.form,
          image: botCharacterVariants.image,
          powerLevel: botCharacterVariants.powerLevel,
          ki: botCharacterVariants.ki,
          maxKi: botCharacterVariants.maxKi,
          summary: botCharacterVariants.summary,
          sagaSlug: botSagas.slug,
          sagaName: botSagas.name,
          sagaSeries: botSagas.series,
        })
        .from(botCharacterVariants)
        .leftJoin(botSagas, eq(botCharacterVariants.sagaId, botSagas.id))
        .orderBy(
          asc(botCharacterVariants.characterId),
          asc(botCharacterVariants.sortOrder),
          asc(botCharacterVariants.id),
        ),
      db
        .select({
          id: botTransformations.id,
          characterId: botTransformations.characterId,
          name: botTransformations.name,
          image: botTransformations.image,
          ki: botTransformations.ki,
        })
        .from(botTransformations)
        .where(eq(botTransformations.visible, true))
        .orderBy(asc(botTransformations.characterId), asc(botTransformations.id)),
      db
        .select({
          id: botSagas.id,
          slug: botSagas.slug,
          name: botSagas.name,
          series: botSagas.series,
        })
        .from(botSagas),
      readPowerConsensusConfig(),
    ]);

    charRows = chars;
    varRows = vars;
    transfoRows = transfos;
    sagaRows = allSagas;
    savedConfig = cfg;
  } catch (err) {
    console.error("[power-consensus] DB load failed:", err);
  }

  const charBySlug = new Map<string, (typeof charRows)[number]>();
  const charById = new Map<number, (typeof charRows)[number]>();
  for (const c of charRows) {
    if (c.slug) charBySlug.set(c.slug, c);
    charById.set(c.id, c);
  }

  const sagaById = new Map<number, (typeof sagaRows)[number]>();
  for (const s of sagaRows) sagaById.set(s.id, s);

  const varsByCharId = new Map<number, (typeof varRows)[number][]>();
  for (const v of varRows) {
    const list = varsByCharId.get(v.characterId) ?? [];
    list.push(v);
    varsByCharId.set(v.characterId, list);
  }

  const resolved: ResolvedPowerConsensusEntry[] = [];
  const coveredVariantIds = new Set<number>();
  const coveredCuratedKeys = new Set<string>();
  const seenCharSagaFormKeys = new Set<string>();
  const seenBaseCharGlobal = new Set<string>();

  /**
   * Characters whose power genuinely evolves across multiple sagas.
   * All other characters (e.g. C-16, Nappa, Raditz, Bulma, Chi-Chi, Mr. Satan, Whis, Beerus,
   * Ginyu, Dodoria, Dabra, Videl, Kami, Kaio du Nord, etc.) keep ONLY ONE base entry across
   * the entire ranking (plus any genuine transformations they may have) — zero static duplicates.
   */
  const CHARACTERS_WITH_CROSS_SAGA_POWER_GROWTH = new Set<string>([
    "son-goku",
    "vegeta",
    "son-gohan",
    "piccolo",
    "trunks",
    "trunks-du-futur",
    "son-goten",
    "gotenks",
    "vegetto",
    "gogeta",
    "gogeta-dbs",
    "gogeta-dbz-gt",
    "freezer",
    "golden-freezer",
    "cell",
    "super-buu",
    "broly",
    "broly-dbs",
    "broly-dbz",
    "krilin",
    "tenshinhan",
    "yamcha",
    "tortue-geniale",
    "android-17",
    "android-18",
    "pan",
    "uub",
    "moro",
    "granola",
    "gas-heater",
    "hit",
    "cabba",
    "caulifla",
    "kale",
    "kafla",
    "goku-black",
    "son-goku-black",
    "zamasu",
    "son-goku-cc",
    "son-goku-xeno",
    "broly-xeno",
    "baby-vegeta",
    "cooler",
    "bardock",
  ]);

  function normFormKey(raw: string): string {
    return raw
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function extractCanonicalFormToken(name: string, formLabel: string): string {
    const hay = normFormKey(`${name} ${formLabel}`);
    if (/4eme zenkai|post dende/.test(hay)) return "zenkai-4";
    if (/3eme zenkai|post recoome/.test(hay) && /vegeta/.test(hay)) return "zenkai-3";
    if (/2eme zenkai|post zabon/.test(hay)) return "zenkai-2";
    if (/1er zenkai|arrivee namek/.test(hay) && /vegeta/.test(hay)) return "zenkai-1";
    if (/cuve de soin|3 000 000/.test(hay)) return "namek-3m";
    if (/arrivee namek|100g/.test(hay)) return "namek-90k";
    if (/corps de goku/.test(hay)) return "ginyu-goku";
    if (/post recoome/.test(hay) && /gohan/.test(hay)) return "gohan-200k";
    if (/grand chef|saichoro/.test(hay)) return "potential-guru";
    if (/fin namek/.test(hay) && /krilin/.test(hay)) return "krilin-75k";
    if (/arrivee de raditz/.test(hay)) return "raditz-arrival";
    if (/kaioken x10|kaioken 10/.test(hay)) return "kk10";
    if (/kaioken x3|kaioken 3/.test(hay)) return "kk3";
    if (/kaioken x2|kaioken 2/.test(hay)) return "kk2";
    if (/100 ans/.test(hay)) return "100-ans-gt";
    if (/syn shenron|sans les 6 autres/.test(hay)) return "syn-shenron";
    if (/super baby 1/.test(hay)) return "super-baby-1";
    if (/hyper mega rild/.test(hay)) return "hyper-mega-rild";
    if (/ikari|colere/.test(hay)) return "ikari";
    if (/forme jeune/.test(hay) && /moro/.test(hay)) return "moro-young";
    if (/forme agee/.test(hay) && /moro/.test(hay)) return "moro-old";
    if (/retenu|avant hakai/.test(hay)) return "restrained";
    if (/berserker/.test(hay)) return "berserk";
    if (/corrompu/.test(hay)) return "corrupted";
    if (/potentiel eveille/.test(hay)) return "potential-unleashed";
    if (/super c-13|super c 13/.test(hay)) return "super-c13";
    if (/5eme forme/.test(hay)) return "cooler-final";
    if (/ssj bride|super saiyan bride/.test(hay)) return "ssj-restrained";
    if (/imparfait/.test(hay)) return "imperfect";
    if (/vieux/.test(hay) && /piccolo/.test(hay)) return "old";
    if (/max power/.test(hay)) return "max-power";
    if (/mini.*base/.test(hay)) return "mini-base";
    if (/ultra full power ssj4|ufpss4|ssj4 pleine puissance/.test(hay)) return "ufpss4";
    if (/oozaru dore|gorille dore|golden oozaru/.test(hay)) return "golden-oozaru";
    if (/fin de z|28e tenkaichi/.test(hay)) return "eoz";
    if (/23e tenkaichi|ma junior/.test(hay) && /\b(goku|piccolo|tao)\b/.test(hay)) return "23tb";
    if (/cyborg/.test(hay) && /tao/.test(hay)) return "cyborg-tao";
    if (/saiyaman/.test(hay) && /gohan/.test(hay)) return "saiyaman";
    if (/grade 3|dai san dankai|super trunks/.test(hay)) return "ssj-g3";
    if (/super garlic/.test(hay)) return "super-garlic";
    if (/ssj rage|super saiyan rage/.test(hay)) return "ssj-rage";
    if (/mecha/.test(hay)) return "mecha";
    if (/3eme forme|troisieme forme/.test(hay)) return "form3";
    if (/2eme forme|deuxieme forme/.test(hay)) return "form2";
    if (/black freezer|black frieza/.test(hay)) return "black";
    if (/true ultra instinct|\btui\b/.test(hay)) return "tui";
    if (/ultra instinct maitrise|\bmui\b/.test(hay)) return "mui";
    if (/ultra instinct signe|premices/.test(hay)) return "ui-sign";
    if (/ultra instinct/.test(hay)) return "ui";
    if (/ultra ego/.test(hay)) return "ultra-ego";
    if (/beast/.test(hay)) return "beast";
    if (/orange/.test(hay)) return "orange";
    if (/blue evolue|ssjbe/.test(hay)) return "ssjbe";
    if (/(super saiyan blue|ssjb|ssgss).*kaioken.*20/.test(hay)) return "ssjb-kk20";
    if (/(super saiyan blue|ssjb|ssgss).*kaioken.*10/.test(hay)) return "ssjb-kk10";
    if (/super saiyan blue|ssjb|ssgss/.test(hay)) return "ssjb";
    if (/super saiyan rose|\brose\b/.test(hay)) return "rose";
    if (/super saiyan god|ssjg/.test(hay)) return "ssjg";
    if (/limit breaker/.test(hay)) return "ssj4-lb";
    if (/super saiyan 4|ssj4/.test(hay)) return "ssj4";
    if (/super saiyan 3|ssj3/.test(hay)) return "ssj3";
    if (/majin vegeta/.test(hay)) return "majin-vegeta";
    if (/super saiyan 2|ssj2/.test(hay)) return "ssj2";
    if (/super vegeta|grade 2/.test(hay)) return "ssj-g2";
    if (/super saiyan maitrise|full power ssj/.test(hay)) return "ssj-fp";
    if (/super saiyan|\bssj\b/.test(hay)) return "ssj";
    if (/ultime|ultimate|potentiel libere/.test(hay)) return "ultimate";
    if (/buuhan|gohan absorbe/.test(hay)) return "buuhan";
    if (/buutenks|gotenks absorbe/.test(hay)) return "buutenks";
    if (/kid buu|buu pur/.test(hay)) return "kid-buu";
    if (/gros buu|fat buu|buu bon/.test(hay)) return "fat-buu";
    if (/super perfect|super parfait/.test(hay)) return "super-perfect";
    if (/semi parfait|semi perfect/.test(hay)) return "semi-perfect";
    if (/parfait|perfect/.test(hay)) return "perfect";
    if (/golden/.test(hay)) return "golden";
    if (/100%|pleine puissance|full power/.test(hay)) return "100";
    if (/50%/.test(hay)) return "50";
    if (/1ere forme|premiere forme/.test(hay)) return "form1";
    if (/kaioken x20|kaioken 20/.test(hay)) return "kk20";
    if (/kaioken x4|kaioken 4/.test(hay)) return "kk4";
    if (/kaioken/.test(hay)) return "kk";
    if (/oozaru|gorille/.test(hay)) return "oozaru";
    return "base";
  }

  /** Duplicate Wiki character sheets representing the exact same entity as another canonical slug */
  const CANONICAL_SLUG_ALIAS: Record<string, string> = {
    "goku-black": "son-goku-black",
    "cell-jr": "cell-junior",
    "golden-freezer": "freezer",
    "piccolo-orange": "piccolo",
    gogeta: "gogeta-dbz-gt",
    broly: "broly-dbz",
    champa: "champa-dieu-de-la-destruction",
    "zen-o": "zeno",
    "c-13": "android-13",
    "c-14": "android-14",
    "c-15": "android-15",
    "c-16": "android-16",
    "c-17": "android-17",
    "c-18": "android-18",
    "c-19": "android-19",
    "c-20": "android-20-dr-gero",
    "majin-boo": "super-buu",
    "majin-boo-pur": "kid-buu-majin-buu-pur",
    "majin-boo-mauvais": "majin-boo-purement-mauvais",
    "majin-duu": "majin-doo",
    kibitoshin: "kibito-shin",
    chichi: "chi-chi",
    "dr-gero": "android-20-dr-gero",
    butta: "burter",
    reacum: "recoome",
    jeese: "jeice",
    rasberry: "raspberry",
    dispo: "dyspo",
    slugg: "slugh",
    "super-baby-2": "baby-vegeta",
    "san-shinron": "eis-shenron",
    "su-shinron": "suu-shenron",
    bardack: "bardock",
    "kame-sennin": "tortue-geniale",
    "jackie-chun": "tortue-geniale",
    "jaco-tilimentenpibotts": "jaco",
    "trunks-futur": "trunks-du-futur",
    "trois-guerriers-nameks": "les-3-guerriers-namek-chez-saichoro",
    "brianne-de-chateau": "ribrianne",
    naraks: "narak",
  };

  /** Redundant / duplicate variant IDs already covered by curated anchors or zero-growth cameos */
  const SKIP_VARIANT_IDS = new Set<number>([
    2562, // duplicate Super Buu
    2371, // duplicate C-16 (Retour sur Terre)
    2163, // duplicate Piccolo-Kami (Saga Cell)
    2160, // Piccolo hatched at end of Piccolo Daimao (not yet a fighter)
    2162, // Piccolo 23e TB replaced by curated pws-piccolo-23tb
    2164, // Piccolo Great Saiyaman duplicate of Piccolo Majin Boo
    2524, // Piccolo Daimao 23e TB (dead)
    2434,
    2435,
    2436,
    2437,
    2438,
    2439, // 6 identical Kame Sennin DB Classique variants covered by pws-roshi & pws-roshi-max
    2110, // Generic Goku Saiyan overlapping pws-goku-base-saiyan & pws-goku-kk4-saiyan
    2112, // Generic Goku BoG overlapping pws-goku-ssjg-bog
    2115, // Generic Goku Saga Baby replaced by distinct GT forms
    2116, // Generic Goku RF overlapping pws-goku-ssjb-rf
    2119, // Duplicate Goku Super C-17 SSJ4 overlapping pws-goku-ssj4-gt
    2120, // Generic Goku Univers 6 overlapping pws-goku-ssjb-u6 & pws-goku-ssjb-kk10-u6
    2123, // Generic Goku Black arc overlapping pws-goku-ssjb-black
    2563, // Generic Goku Broly overlapping pws-goku-ssj/ssjg/ssjb-broly
    2564, // Generic Goku Moro overlapping pws-goku-ui-sign/mui-moro
    2124, // Generic Goku Freezer overlapping pws-goku-ssj-namek & pws-goku-kk20-namek
    2130, // Goku 23e TB replaced by curated pws-goku-23tb
    2131, // Goku Cell Game SSJ FP replaced by curated pws-goku-ssj-cell
    2132, // Goku Great Saiyaman (absent / dead)
    2133, // Generic Goku Majin Boo overlapping SSJ2/SSJ3/EoZ anchors
    2139, // Vegeta Namek replaced by 4 dissociated Namek Zenkai stages (24k, 30k, 250k, >1M)
    2205, // Gohan Namek replaced by 2 dissociated Namek BP stages (14k+, 200k)
    2222, // Krilin Namek replaced by 2 dissociated Namek BP stages (13k+, 75k)
    2145, // Generic Vegeta TdP overlapping pws-vegeta-ssjbe
    2146, // Vegeta Cyborg SSJ1 replaced by curated pws-vegeta-ssj1-cell
    2147, // Generic Vegeta Cell overlapping pws-super-vegeta
    2148, // Vegeta Great Saiyaman duplicate of start of Buu saga
    2149, // Generic Vegeta Majin Boo overlapping pws-majin-vegeta & pws-vegeta-ssj2-buu
    2216, // Generic Gohan Cell overlapping pws-gohan-ssj1-cell & pws-gohan-ssj2
    2217, // Gohan Great Saiyaman replaced by curated pws-great-saiyaman
    2232, // Krillin Great Saiyaman duplicate of Krillin Majin Boo
    2273, // Generic Trunks Cell Grade 3 replaced by curated pws-super-trunks-g3
    2274, // Trunks Great Saiyaman duplicate of Trunks Majin Boo
    2286, // Android 17 Cyborg duplicate of pws-c17
    2306, // Android 18 Cyborg duplicate of pws-c18
    2307, // Android 18 Cell duplicate of pws-c18
    2308, // C-18 Great Saiyaman (no power change from Cell)
    2369, // C-18 Great Saiyaman (no power change from Cell)
    2370, // C-18 Majin Boo (no power change from Cell)
    2315, // Goten Univers 6 (no power change)
    2318, // Goten Great Saiyaman duplicate of Goten Majin Boo
    2475, // Fat Buu Saga Baby (no power change)
    2478, // Majin Boo Great Saiyaman duplicate of pws-fat-buu
    2396, // Dr Gero Super C-17 (no power change)
    2375, // Cell Cyborg replaced by curated pws-cell-imperfect
    2376, // Generic Cell (Cell) overlapping pws-perfect-cell
    2377, // Cell Great Saiyaman (dead / Hell cameo)
    2378, // Cell Majin Boo (dead / Hell cameo)
    2192, // Freezer Retour sur Terre replaced by curated pws-mecha-freezer
    2194, // Freezer Cyborg (dead)
    2195, // Freezer Cell (dead)
    2565, // generic Goku Granolah overlapping pws-goku-tui
    2567, // generic Goku Black Freezer overlapping pws-goku-mui
    2577, // duplicate Goku Xeno SSJ4 Limit Breaker overlapping pws-goku-xeno
  ]);

  /** Generic mechanic or redundant transformation rows */
  const SKIP_TRANSFO_IDS = new Set<number>([
    4, // duplicate Son Goku (Super Saiyan 4) covered by pws-goku-ssj4-gt & pws-goku-ssj4-daima
    13, // generic "Transformation par absorption (Majin Buu & Cell)"
    10, // generic "Ultra Instinct" overlapping pws-goku-mui & pws-goku-ui-sign
    27, // duplicate Son Gohan Ultimate covered by pws-gohan-ultime
  ]);

  function canonicalSlug(slug: string): string {
    return CANONICAL_SLUG_ALIAS[slug] ?? slug;
  }

  /** Known anachronistic or zero-power-change variant rows to exclude */
  function isAnachronisticOrRedundantVariant(slug: string, sagaId: PowerConsensusSagaId): boolean {
    if (slug === "son-gohan" && sagaId === "db-classique") return true;
    if (slug === "son-goten" && ["db-classique", "saiyan", "namek", "cell"].includes(sagaId))
      return true;
    if (
      slug === "trunks" &&
      ["db-classique", "saiyan", "namek", "battle-of-gods", "resurrection-f", "champa"].includes(
        sagaId,
      )
    )
      return true;
    if ((slug === "android-19" || slug === "c-19") && sagaId === "namek") return true;
    if (slug === "videl" && sagaId !== "majin-buu") return true;
    return false;
  }

  // 1. Resolve all 85 curated, strictly dissociated consensus anchors
  for (const entry of POWER_CONSENSUS_ENTRIES) {
    const wikiChar = charBySlug.get(entry.wikiSlug);
    const wikiBaseImg = wikiChar?.image
      ? assetUrl(wikiChar.image)
      : wikiChar?.portraitXv2
        ? assetUrl(wikiChar.portraitXv2)
        : null;

    const cSlug = canonicalSlug(entry.wikiSlug);
    coveredCuratedKeys.add(`${cSlug}::${entry.name.toLowerCase()}`);
    const fTok = extractCanonicalFormToken(entry.name, entry.formLabel);
    seenCharSagaFormKeys.add(`${cSlug}::${entry.sagaId}::${fTok}`);
    if (fTok === "base" || !CHARACTERS_WITH_CROSS_SAGA_POWER_GROWTH.has(cSlug)) {
      seenBaseCharGlobal.add(cSlug);
    }

    let matchedVariantImg: string | null = null;
    if (wikiChar && entry.variantHint) {
      const hint = entry.variantHint.toLowerCase();
      const variants = varsByCharId.get(wikiChar.id) ?? [];
      const match = variants.find(
        (v) =>
          v.label.toLowerCase().includes(hint) ||
          (v.form ?? "").toLowerCase().includes(hint) ||
          (v.sagaName ?? "").toLowerCase().includes(hint),
      );
      if (match) {
        coveredVariantIds.add(match.id);
        if (match.image) matchedVariantImg = assetUrl(match.image);
      }
    }

    const hasGameArt = Boolean(entry.tempGameArtUrl);
    const gameOrigin: "dokkan" | "legends" =
      entry.tempGameArtLabel === "DB Legends" ? "legends" : "dokkan";

    if (entry.preferTempGameArt && hasGameArt) {
      resolved.push({
        ...entry,
        imageUrl: entry.tempGameArtUrl,
        fallbackImageUrl: matchedVariantImg ?? wikiBaseImg,
        imageOrigin: gameOrigin,
        wikiTitle: wikiChar?.name ?? null,
      });
    } else if (matchedVariantImg) {
      resolved.push({
        ...entry,
        imageUrl: matchedVariantImg,
        fallbackImageUrl: hasGameArt ? entry.tempGameArtUrl : wikiBaseImg,
        imageOrigin: "wiki",
        wikiTitle: wikiChar?.name ?? null,
      });
    } else if (wikiBaseImg) {
      resolved.push({
        ...entry,
        imageUrl: wikiBaseImg,
        fallbackImageUrl: hasGameArt ? entry.tempGameArtUrl : null,
        imageOrigin: "wiki",
        wikiTitle: wikiChar?.name ?? null,
      });
    } else if (hasGameArt) {
      resolved.push({
        ...entry,
        imageUrl: entry.tempGameArtUrl,
        fallbackImageUrl: null,
        imageOrigin: gameOrigin,
        wikiTitle: wikiChar?.name ?? null,
      });
    } else {
      resolved.push({
        ...entry,
        imageUrl: null,
        fallbackImageUrl: null,
        imageOrigin: "none",
        wikiTitle: wikiChar?.name ?? null,
      });
    }
  }

  let nextRank = resolved.length + 1;

  // 2. Append EVERY Wiki transformation/form (bot.db_transformations) as its own distinct entry
  for (const t of transfoRows) {
    if (!t.characterId || SKIP_TRANSFO_IDS.has(t.id)) continue;
    const parent = charById.get(t.characterId);
    if (!parent || !parent.slug) continue;

    const tLower = `${parent.name} ${t.name}`.toLowerCase();
    let sagaId: PowerConsensusSagaId;
    if (/\b(xeno|cc|limit breaker|hearts|cumber|demigra|fu|yeux rouges)\b/.test(tLower)) {
      sagaId = "sdbh-xenoverse";
    } else if (/beast|orange|black freezer|black frieza/.test(tLower)) {
      sagaId = "black-frieza-super-hero";
    } else if (/ultra ego|true ultra instinct|granola|gas/.test(tLower)) {
      sagaId = "granola";
    } else if (/ultra instinct|blue evolved|ssjbe/.test(tLower)) {
      sagaId = "tdp";
    } else if (/rosé|rose/.test(tLower)) {
      sagaId = "goku-black";
    } else if (/golden|super saiyan blue|ssjb|ssgss/.test(tLower)) {
      sagaId = "resurrection-f";
    } else if (/super saiyan god|ssjg|divin/.test(tLower)) {
      sagaId = "battle-of-gods";
    } else if (/daima/.test(tLower)) {
      sagaId = "daima";
    } else if (/ssj4|super saiyan 4|baby|omega|super c-17/.test(tLower)) {
      sagaId = "dbgt";
    } else if (
      /ssj3|super saiyan 3|ultime|ultimate|majin|buuhan|buutenks/.test(tLower) ||
      (parent.slug === "son-goku" && /ssj2|super saiyan 2/.test(tLower))
    ) {
      sagaId = "majin-buu";
    } else if (/ssj2|super saiyan 2|parfait|perfect|semi-parfait/.test(tLower)) {
      sagaId = "cell";
    } else if (/super saiyan|\bssj\b|100%|forme finale|forme 2|forme 3/.test(tLower)) {
      sagaId = "namek";
    } else if (/kaioken|oozaru|gorille|ōzaru/.test(tLower)) {
      sagaId = "saiyan";
    } else {
      const debutSaga = parent.debutSagaId ? sagaById.get(parent.debutSagaId) : undefined;
      sagaId = debutSaga
        ? mapDbSagaToConsensusSaga(debutSaga.slug, debutSaga.series)
        : inferSagaForCharacter({
            slug: parent.slug,
            name: parent.name,
            race: parent.race,
            affiliation: parent.affiliation,
            description: parent.description,
          });
    }

    const cSlug = canonicalSlug(parent.slug);
    const transfoFormTok = extractCanonicalFormToken(parent.name, t.name);
    const transfoDedupKey = `${cSlug}::${sagaId}::${transfoFormTok}`;
    if (seenCharSagaFormKeys.has(transfoDedupKey)) {
      continue;
    }
    if (
      transfoFormTok === "base" &&
      !CHARACTERS_WITH_CROSS_SAGA_POWER_GROWTH.has(cSlug) &&
      seenBaseCharGlobal.has(cSlug)
    ) {
      continue;
    }
    seenCharSagaFormKeys.add(transfoDedupKey);

    const transfoImg = t.image ? assetUrl(t.image) : null;
    const parentImg = parent.image
      ? assetUrl(parent.image)
      : parent.portraitXv2
        ? assetUrl(parent.portraitXv2)
        : null;
    const hasUniqueTransfoImg = Boolean(transfoImg && transfoImg !== parentImg);
    const tempArt = !hasUniqueTransfoImg
      ? matchVerifiedTempGameArt(parent.name, t.name, sagaId)
      : null;

    resolved.push({
      id: `wiki-transfo-${t.id}`,
      rank: nextRank++,
      sagaId,
      name: `${parent.name} (${t.name})`,
      formLabel: `Transformation · ${t.name}`,
      wikiSlug: parent.slug,
      tempGameArtUrl: tempArt?.url ?? "",
      tempGameArtLabel: tempArt?.label ?? null,
      officialPowerNote: undefined,
      justification: `Forme ${t.name} de ${parent.name}, classée distinctement selon sa puissance propre.`,
      source: "Wiki DBFR · Transformations",
      curated: false,
      isVariant: true,
      imageUrl: (hasUniqueTransfoImg ? transfoImg : null) ?? tempArt?.url ?? parentImg,
      fallbackImageUrl: parentImg,
      imageOrigin: hasUniqueTransfoImg
        ? "wiki"
        : tempArt
          ? tempArt.origin
          : parentImg
            ? "wiki"
            : "none",
      wikiTitle: parent.name,
    });
  }

  // 3. Append ONLY Wiki saga variants that represent a genuine power growth or distinct form
  for (const v of varRows) {
    if (coveredVariantIds.has(v.id) || SKIP_VARIANT_IDS.has(v.id)) continue;
    const parent = charById.get(v.characterId);
    if (!parent || !parent.slug) continue;

    const cSlug = canonicalSlug(parent.slug);
    const sagaId =
      EXPLICIT_SAGA_BY_SLUG[parent.slug.toLowerCase()] ??
      EXPLICIT_SAGA_BY_SLUG[cSlug] ??
      mapDbSagaToConsensusSaga(v.sagaSlug, v.sagaSeries);
    if (isAnachronisticOrRedundantVariant(cSlug, sagaId)) continue;

    const formStr = v.form?.trim() ? `${v.label} · ${v.form.trim()}` : v.label;
    const varFormTok = extractCanonicalFormToken(v.displayName?.trim() || parent.name, formStr);
    const growsAcrossSagas = CHARACTERS_WITH_CROSS_SAGA_POWER_GROWTH.has(cSlug);
    // Preserve distinct sub-arc power progressions ONLY in genuinely multi-arc sagas
    // (DB Classique: Pilaf -> 21e TB -> Red Ribbon -> Baba -> 22e TB -> Piccolo Daimao -> 23e TB,
    // and SDBH arcs), avoiding duplicate "namek" vs "saga_freezer" or "androids" vs "cell" overlaps.
    const arcScope =
      growsAcrossSagas &&
      cSlug !== "tortue-geniale" &&
      (sagaId === "db-classique" || sagaId === "sdbh-xenoverse") &&
      v.sagaSlug
        ? `${sagaId}:${v.sagaSlug}`
        : sagaId;
    const varDedupKey = `${cSlug}::${arcScope}::${varFormTok}`;

    if (seenCharSagaFormKeys.has(varDedupKey)) {
      continue;
    }

    if (varFormTok === "base" && !growsAcrossSagas && seenBaseCharGlobal.has(cSlug)) {
      continue;
    }

    seenCharSagaFormKeys.add(varDedupKey);
    seenCharSagaFormKeys.add(`${cSlug}::${sagaId}::${varFormTok}`);
    if (varFormTok === "base") {
      seenBaseCharGlobal.add(cSlug);
    }

    const varImg = v.image ? assetUrl(v.image) : null;
    const parentImg = parent.image
      ? assetUrl(parent.image)
      : parent.portraitXv2
        ? assetUrl(parent.portraitXv2)
        : null;
    const hasUniqueVarImg = Boolean(varImg && varImg !== parentImg);
    const tempArt = !hasUniqueVarImg
      ? matchVerifiedTempGameArt(parent.name, formStr, sagaId)
      : null;
    const cleanSummary =
      v.summary?.trim() ||
      `Version ${v.label} de ${parent.name}${v.sagaName ? ` durant ${v.sagaName}` : ""}.`;

    // Clarify exact story context when the variant represents a specific moment in the saga
    const contextualFormLabel = v.sagaName ? `${formStr} · Moment : ${v.sagaName}` : formStr;

    resolved.push({
      id: `wiki-var-${v.id}`,
      rank: nextRank++,
      sagaId,
      name: v.displayName?.trim() || parent.name,
      formLabel: contextualFormLabel,
      wikiSlug: parent.slug,
      tempGameArtUrl: tempArt?.url ?? "",
      tempGameArtLabel: tempArt?.label ?? null,
      officialPowerNote: undefined,
      justification: cleanSummary.length > 220 ? `${cleanSummary.slice(0, 217)}...` : cleanSummary,
      source: v.sagaName ? `Wiki DBFR · ${v.sagaName}` : "Wiki Personnages DBFR",
      curated: false,
      isVariant: true,
      imageUrl: (hasUniqueVarImg ? varImg : null) ?? tempArt?.url ?? parentImg,
      fallbackImageUrl: parentImg,
      imageOrigin: hasUniqueVarImg
        ? "wiki"
        : tempArt
          ? tempArt.origin
          : parentImg
            ? "wiki"
            : "none",
      wikiTitle: parent.name,
    });
  }

  // 4. Append EVERY visible Wiki character (bot.db_characters)
  for (const c of charRows) {
    if (!c.slug) continue;
    // Skip duplicate alias character sheets (e.g. goku-black when son-goku-black exists, gogeta when gogeta-dbz-gt/dbs exist)
    if (CANONICAL_SLUG_ALIAS[c.slug]) continue;
    // Moro's 4 canonical forms (Âgé, Jeune, 7-3, Merus) are all explicitly dissociated above
    if (c.slug === "moro") continue;
    const cSlug = canonicalSlug(c.slug);
    if (coveredCuratedKeys.has(`${cSlug}::${c.name.toLowerCase()}`)) continue;

    // Prefer explicit curated slug-to-saga mapping, then real DB debutSagaId, then earliest non-anachronistic variant saga, then smart inference
    const debutSaga = c.debutSagaId ? sagaById.get(c.debutSagaId) : undefined;
    const earliestVar = (varsByCharId.get(c.id) ?? []).find((vr) => {
      const sId = mapDbSagaToConsensusSaga(vr.sagaSlug, vr.sagaSeries);
      return !isAnachronisticOrRedundantVariant(cSlug, sId);
    });
    const sagaId =
      EXPLICIT_SAGA_BY_SLUG[c.slug.toLowerCase()] ??
      EXPLICIT_SAGA_BY_SLUG[cSlug] ??
      (debutSaga
        ? mapDbSagaToConsensusSaga(debutSaga.slug, debutSaga.series)
        : earliestVar?.sagaSlug
          ? mapDbSagaToConsensusSaga(earliestVar.sagaSlug, earliestVar.sagaSeries)
          : inferSagaForCharacter({
              slug: c.slug,
              name: c.name,
              race: c.race,
              affiliation: c.affiliation,
              description: c.description,
            }));

    // Skip base character duplicate if an identical base entry already exists
    const baseKey = `${cSlug}::${sagaId}::base`;
    const growsAcrossSagas = CHARACTERS_WITH_CROSS_SAGA_POWER_GROWTH.has(cSlug);
    if (seenCharSagaFormKeys.has(baseKey)) continue;
    if (!growsAcrossSagas && seenBaseCharGlobal.has(cSlug)) continue;
    seenCharSagaFormKeys.add(baseKey);
    seenBaseCharGlobal.add(cSlug);

    const img = c.image ? assetUrl(c.image) : c.portraitXv2 ? assetUrl(c.portraitXv2) : null;
    const tempArt = !img ? matchVerifiedTempGameArt(c.name, c.race ?? "", sagaId) : null;
    const desc =
      c.description?.trim() ||
      [c.race, c.affiliation].filter(Boolean).join(" · ") ||
      "Personnage référencé dans l'encyclopédie Dragon Ball FR.";
    const sagaContextName = debutSaga?.name ?? earliestVar?.sagaName ?? null;

    resolved.push({
      id: `wiki-char-${c.slug}`,
      rank: nextRank++,
      sagaId,
      name: c.name,
      formLabel: sagaContextName
        ? `État de base · Première apparition (${sagaContextName})`
        : `État de base · ${c.race?.trim() || "Fiche Wiki"}`,
      wikiSlug: c.slug,
      tempGameArtUrl: tempArt?.url ?? "",
      tempGameArtLabel: tempArt?.label ?? null,
      officialPowerNote: undefined,
      justification: desc.length > 220 ? `${desc.slice(0, 217)}...` : desc,
      source: sagaContextName ? `Wiki DBFR · ${sagaContextName}` : "Wiki Personnages DBFR",
      curated: false,
      isVariant: false,
      imageUrl: img ?? tempArt?.url ?? null,
      fallbackImageUrl: tempArt?.url ?? null,
      imageOrigin: img ? "wiki" : tempArt ? tempArt.origin : "none",
      wikiTitle: c.name,
    });
  }

  // 5. Append Admin custom entries
  for (const ce of savedConfig?.customEntries ?? []) {
    resolved.push({
      id: ce.id,
      rank: nextRank++,
      sagaId: ce.sagaId,
      name: ce.name,
      formLabel: ce.formLabel,
      wikiSlug: ce.wikiSlug,
      tempGameArtUrl: "",
      tempGameArtLabel: null,
      officialPowerNote: ce.officialPowerNote,
      justification: ce.justification,
      source: ce.source,
      curated: true,
      isVariant: false,
      isCustom: true,
      imageUrl: ce.imageUrl || null,
      fallbackImageUrl: null,
      imageOrigin: ce.imageUrl ? "custom" : "none",
      wikiTitle: ce.name,
    });
  }

  // 6. Apply saved Admin saga order & per-saga metadata overrides
  const sagaMetaOverrides = savedConfig?.sagaMetaOverrides ?? {};
  const orderedSagas: PowerConsensusSagaMeta[] = (() => {
    const byId = new Map(POWER_CONSENSUS_SAGAS.map((s) => [s.id, s]));
    const out: PowerConsensusSagaMeta[] = [];
    const seen = new Set<PowerConsensusSagaId>();
    for (const id of savedConfig?.sagaOrder ?? []) {
      const s = byId.get(id);
      if (s && !seen.has(id)) {
        const ov = sagaMetaOverrides[id];
        out.push(ov ? { ...s, ...ov } : s);
        seen.add(id);
      }
    }
    for (const s of POWER_CONSENSUS_SAGAS) {
      if (!seen.has(s.id)) {
        const ov = sagaMetaOverrides[s.id];
        out.push(ov ? { ...s, ...ov } : s);
      }
    }
    return out;
  })();

  // 7. Apply DB Classique, DBZ, DBS, GT/Daima/Films & SDBH/Global authoritative calibrations + saved Admin per-entry overrides
  const sagaOverrides = savedConfig?.sagaOverrides ?? {};
  const entryOverrides = savedConfig?.entryOverrides ?? {};
  const dbClassiqueCalibrationActive =
    !savedConfig?.updatedAt || savedConfig.updatedAt < DB_CLASSIQUE_CALIBRATION_TIMESTAMP;
  const dbzCalibrationActive =
    !savedConfig?.updatedAt || savedConfig.updatedAt < DBZ_CALIBRATION_TIMESTAMP;
  const dbsCalibrationActive =
    !savedConfig?.updatedAt || savedConfig.updatedAt < DBS_CALIBRATION_TIMESTAMP;
  const gtDaimaOavCalibrationActive =
    !savedConfig?.updatedAt || savedConfig.updatedAt < GT_DAIMA_OAV_CALIBRATION_TIMESTAMP;
  const globalCalibrationActive =
    !savedConfig?.updatedAt || savedConfig.updatedAt < GLOBAL_CALIBRATION_TIMESTAMP;

  const entriesWithOverrides = resolved.map((e) => {
    const isLockedTop6 = LOCKED_TOP_6_SET.has(e.id);
    const dbRule = isLockedTop6 ? undefined : DB_CLASSIQUE_SCALE_MAP[e.id];
    const dbzRule = isLockedTop6 ? undefined : DBZ_SCALE_MAP[e.id];
    const dbsRule = isLockedTop6 ? undefined : DBS_SCALE_MAP[e.id];
    const gtRule = isLockedTop6 ? undefined : GT_DAIMA_OAV_SCALE_MAP[e.id];
    const sdbhGlobalRule = isLockedTop6 ? undefined : SDBH_GLOBAL_SCALE_MAP[e.id];
    const sagaOv = sagaOverrides[e.id];
    const ov = entryOverrides[e.id];

    const activeRule = dbRule
      ? { ...dbRule, sagaId: "db-classique" as const }
      : dbzRule
        ? dbzRule
        : dbsRule
          ? dbsRule
          : gtRule
            ? gtRule
            : sdbhGlobalRule
              ? sdbhGlobalRule
              : undefined;

    // Step 7a: Apply calibrated baseline first (never touching Locked Top 6)
    const baseEntry: ResolvedPowerConsensusEntry = activeRule
      ? {
          ...e,
          sagaId: activeRule.sagaId,
          name: activeRule.name ?? e.name,
          formLabel: activeRule.formLabel ?? e.formLabel,
          hidden: activeRule.hidden !== undefined ? activeRule.hidden : false,
          tiedWithPrev: activeRule.tiedWithPrev ?? false,
          tieGroupLabel: activeRule.tieGroupLabel ?? e.tieGroupLabel,
          tierId: activeRule.tierId,
          officialPowerNote:
            activeRule.officialPowerNote === null
              ? undefined
              : activeRule.officialPowerNote !== undefined
                ? activeRule.officialPowerNote
                : e.officialPowerNote,
          gapOverNext: activeRule.gapOverNext,
          gapTargetId: activeRule.gapTargetId,
          gapDirection: activeRule.gapDirection,
          gapConfidence: activeRule.gapConfidence,
          gapNote: activeRule.gapNote,
          justification: activeRule.justification,
          source: activeRule.source,
        }
      : e;

    // Step 7b: When savedConfig predates a calibration, keep custom images / feats / reviewNotes
    // from older overrides while letting the newly calibrated metadata & order take effect.
    if (
      (dbRule && dbClassiqueCalibrationActive) ||
      (dbzRule && dbzCalibrationActive) ||
      (dbsRule && dbsCalibrationActive) ||
      (gtRule && gtDaimaOavCalibrationActive) ||
      (sdbhGlobalRule && globalCalibrationActive)
    ) {
      if (!ov) return baseEntry;
      return {
        ...baseEntry,
        imageUrl: ov.imageUrl ? ov.imageUrl : baseEntry.imageUrl,
        imageOrigin: ov.imageUrl ? ("custom" as const) : baseEntry.imageOrigin,
        feats: ov.feats && ov.feats.length > 0 ? ov.feats : baseEntry.feats,
        reviewNote: ov.reviewNote || baseEntry.reviewNote,
        needsReview: ov.needsReview ?? baseEntry.needsReview,
      };
    }

    const nextSaga =
      ov?.sagaId && VALID_SAGA_IDS.has(ov.sagaId)
        ? ov.sagaId
        : sagaOv && VALID_SAGA_IDS.has(sagaOv)
          ? sagaOv
          : baseEntry.sagaId;

    if (!ov) {
      return nextSaga !== baseEntry.sagaId ? { ...baseEntry, sagaId: nextSaga } : baseEntry;
    }

    const nextImg = ov.imageUrl ? ov.imageUrl : baseEntry.imageUrl;
    return {
      ...baseEntry,
      sagaId: nextSaga,
      name: ov.name ?? baseEntry.name,
      formLabel: ov.formLabel ?? baseEntry.formLabel,
      officialPowerNote:
        ov.officialPowerNote !== undefined
          ? ov.officialPowerNote || undefined
          : baseEntry.officialPowerNote,
      justification: ov.justification ?? baseEntry.justification,
      source: ov.source ?? baseEntry.source,
      wikiSlug: ov.wikiSlug ?? baseEntry.wikiSlug,
      imageUrl: nextImg,
      imageOrigin: ov.imageUrl ? ("custom" as const) : baseEntry.imageOrigin,
      hidden: ov.hidden ?? baseEntry.hidden ?? false,
      tiedWithPrev: ov.tiedWithPrev ?? baseEntry.tiedWithPrev,
      tieGroupLabel: ov.tieGroupLabel || baseEntry.tieGroupLabel,
      tierId: normalizePwsTierCode(ov.tierId) ?? baseEntry.tierId,
      speedTier: ov.speedTier ?? baseEntry.speedTier,
      feats: ov.feats ?? baseEntry.feats,
      reviewNote: ov.reviewNote || baseEntry.reviewNote,
      needsReview: ov.needsReview ?? baseEntry.needsReview ?? false,
      faqSlug: ov.faqSlug || baseEntry.faqSlug,
      gapOverNext: ov.gapOverNext ?? baseEntry.gapOverNext,
      gapTargetId: ov.gapTargetId ?? baseEntry.gapTargetId,
      gapDirection: ov.gapDirection ?? baseEntry.gapDirection,
      gapConfidence: ov.gapConfidence ?? baseEntry.gapConfidence,
      gapMin: ov.gapMin ?? baseEntry.gapMin,
      gapMax: ov.gapMax ?? baseEntry.gapMax,
      gapNote: ov.gapNote !== undefined ? ov.gapNote || undefined : baseEntry.gapNote,
    };
  });

  // 8. Rigorous 10-Tier Canonical Power Bracket System:
  //    - Curated anchors (#1..#85) sit at exact power brackets from 1_000_000 down to 40_000.
  //    - Civilians & weak supporting characters from ANY saga (including DBS: Lemo, Kikono, Flake,
  //      Cheelai, Monite, Videl, Bulma, Panzy, Sorbet, etc.) are locked into Bracket 1 (< 12_000)
  //      so they NEVER outrank DBZ/DB fighters (Vegetto, Cell, Freezer, Goku SSJ, Tao Pai Pai, etc.).
  //    - Non-curated fighters (Dyspo, C-17 TdP, Cabba, Caulifla, Kale, Dabra, Bojack, Cooler,
  //      Hirudegarn, Piccolo Fusion Nail, Recoome, Zabon, Bardock, Tao Pai Pai, etc.) slot into
  //      their true canonical Dragon Ball bracket.
  function parseOfficialNumber(raw?: string): number {
    if (!raw) return 0;
    const cleaned = raw.replace(/\s+/g, "").replace(/,/g, ".");
    const m = cleaned.match(/(\d+(?:\.\d+)?)/);
    if (!m) return 0;
    let val = Number(m[1]);
    if (!Number.isFinite(val) || val <= 0) return 0;
    const lower = raw.toLowerCase();
    if (lower.includes("milliard") || lower.includes("billion")) val *= 1e9;
    else if (lower.includes("million")) val *= 1e6;
    return val;
  }

  /** Maps each curated anchor's sequential index (0..N-1) to its exact canonical power bracket score */
  const curatedOrderMap = new Map(POWER_CONSENSUS_ENTRIES.map((entry, idx) => [entry.id, idx]));
  function curatedPowerScore(entryId: string, sagaId: PowerConsensusSagaId): number {
    const idx = curatedOrderMap.get(entryId) ?? 50;
    const sagaBand: Record<PowerConsensusSagaId, number> = {
      tdp: 710_000,
      daima: 455_000,
      "battle-of-gods": 540_000,
      champa: 585_000,
      "sdbh-xenoverse": 890_000,
      "black-frieza-super-hero": 850_000,
      granola: 810_000,
      "broly-dbs": 790_000,
      moro: 740_000,
      "goku-black": 650_000,
      "resurrection-f": 570_000,
      dbgt: 520_000,
      "majin-buu": 385_000,
      "films-dbz": 360_000,
      cell: 265_000,
      namek: 175_000,
      saiyan: 115_000,
      "db-classique": 68_000,
      "hors-serie": 50_000,
    };
    // Cosmic deities (top 8 anchors in POWER_CONSENSUS_ENTRIES: Zen'o, Rymus, Grand Priest, Angels, GoDs)
    if (idx < 8) return 1_000_000 - idx * 7_500;
    // Exact monotonic ordering inside each canonical era band
    const base = sagaBand[sagaId] ?? 100_000;
    return base - idx * 1_100;
  }

  function computeGlobalPowerScore(e: ResolvedPowerConsensusEntry): number {
    const dbRule = DB_CLASSIQUE_SCALE_MAP[e.id];
    if (dbRule) {
      return dbRule.hidden ? 1_000 : 70_000 - dbRule.order * 500;
    }
    const dbzRule = DBZ_SCALE_MAP[e.id];
    if (dbzRule) {
      if (dbzRule.hidden) return 1_000;
      if (dbzRule.sagaId === "majin-buu") return 395_000 - dbzRule.order * 1_100;
      if (dbzRule.sagaId === "cell") return 275_000 - dbzRule.order * 1_100;
      if (dbzRule.sagaId === "films-dbz") return 435_000 - dbzRule.order * 800;
      if (dbzRule.sagaId === "saiyan") return 88_000 - dbzRule.order * 100;
    }
    const dbsRule = DBS_SCALE_MAP[e.id];
    if (dbsRule) {
      if (dbsRule.hidden) return 1_000;
      const dbsSagaBase: Partial<Record<PowerConsensusSagaId, number>> = {
        "black-frieza-super-hero": 870_000,
        granola: 830_000,
        moro: 780_000,
        "broly-dbs": 750_000,
        tdp: 720_000,
        "goku-black": 640_000,
        champa: 600_000,
        "resurrection-f": 575_000,
        "battle-of-gods": 550_000,
      };
      return (dbsSagaBase[dbsRule.sagaId] ?? 540_000) - dbsRule.order * 250;
    }
    const gtRule = GT_DAIMA_OAV_SCALE_MAP[e.id];
    if (gtRule) {
      if (gtRule.hidden) return 1_000;
      if (gtRule.sagaId === "dbgt") return 885_000 - gtRule.order * 200;
      if (gtRule.sagaId === "daima") return 490_000 - gtRule.order * 1_000;
      if (gtRule.sagaId === "films-dbz") return 435_000 - gtRule.order * 800;
    }
    const sdbhRule = SDBH_GLOBAL_SCALE_MAP[e.id];
    if (sdbhRule) {
      if (sdbhRule.hidden) return 1_000;
      if (sdbhRule.sagaId === "sdbh-xenoverse") return 920_000 - sdbhRule.order * 400;
      if (sdbhRule.sagaId === "hors-serie") return 260_000 - sdbhRule.order * 5_000;
      if (sdbhRule.sagaId === "namek") return 175_000 - sdbhRule.order * 500;
      if (sdbhRule.sagaId === "saiyan") return 115_000 - sdbhRule.order * 500;
    }
    if (e.curated && !e.isCustom) {
      return curatedPowerScore(e.id, e.sagaId);
    }

    const slug = e.wikiSlug.toLowerCase();
    const nameLower = e.name.toLowerCase();
    const identity = `${slug} ${nameLower}`;
    const hay = `${slug} ${nameLower} ${e.formLabel.toLowerCase()}`;

    // ── BRACKET 10: Cosmic Deities (Zen'o, Grand Priest, Angels, Gods of Destruction) ──
    if (/\b(zeno|zen-o|daishinkan|grand-pretre)\b/.test(slug)) return 995_000;
    if (
      /\b(whis|vados|marcarita|cus|awamo|sour|campari|camparri|cognic|cognac|korn|mojito|martine|martinu|cacktail|merus)\b/.test(
        slug,
      ) ||
      /\bange\b/.test(e.formLabel.toLowerCase())
    ) {
      return /merus/.test(slug) ? 958_000 : 972_000;
    }
    if (
      slug === "gin" ||
      /\b(bills|beerus|champa|vermoudh|belmod|quitela|liquir|liquiir|iwan|heles|moscow|mosco|arak|arack|sidra|rhumush|rumsshi|geene)\b/.test(
        slug,
      ) ||
      /dieu de la destruction/.test(e.formLabel.toLowerCase())
    ) {
      return 938_000;
    }

    // ── BRACKET 1 (EXPLICIT CIVILIAN / NON-COMBATANT LOCK — matched on slug + name ONLY, never formLabel!) ──
    if (
      /\b(lemo|kikono|cheelai|cheely|berryblue|angol|flake|monite|monaito|oatmil|oatmeel|maki|oil|elec|sorbet|monaka|bulma|chi-chi|chichi|videl|mr-satan|hercule|panzy|pansie|hybis|marba|dr-arinsu|arinsu|degesu|degasu|neva|oolong|plume|puar|puerh|pilaf|shu|mai|brief|gyumao|lunch|launch|marron|bra|bee|dende|cargo|babidi|bibidi|sharpner|eraser|agent-de-police|narrateur|annonceur|marchand|l-antiquaire|angela|pizza|piroshki|carony|coco|chalk|bongo|pasta|upah|bora|bah|paragus|conseiller|majordome|messager|combattantes-de-l-armee-de-freezer|vomi|gevo|tights|palace|maman-d-idasa)\b/.test(
        identity,
      )
    ) {
      return 6_000 + (e.imageUrl ? 100 : 0);
    }

    // ── BRACKET 9: SDBH / Xenoverse Top Cosmic & DBS Top Mortals ──
    if (
      /\b(fu|hearts|cumber|demigra|mechikabura|crimson-masked|kaio-shin-du-temps|god-fusion)\b/.test(
        hay,
      )
    ) {
      return 845_000;
    }
    if (/\b(gamma-1|gamma-2)\b/.test(slug)) return 735_000;
    if (/ultra instinct|ultra ego|beast|black freezer|black frieza/.test(hay)) return 785_000;

    // ── BRACKET 8: High DBS (TdP / Moro / Goku Black / Champa / RF / BoG fighters) ──
    if (/super saiyan blue|ssjb|ssgss|\bros[eé]\b|orange piccolo/.test(hay)) return 640_000;
    if (/super saiyan god|ssjg/.test(hay)) return 565_000;
    if (
      /\b(dyspo|anilaza|saganbo|seven-three|7-3|caulifla|kale|cabba|cabbe|frost|ribrianne|brianne|bergamo|basil|lavender|magetta|botamo|katopesla|obni|ganoss)\b/.test(
        hay,
      )
    ) {
      return /dyspo|anilaza|saganbo|seven-three/.test(hay) ? 615_000 : 545_000;
    }
    if (slug === "android-17" && e.sagaId === "tdp") return 625_000;
    if (slug === "android-18" && e.sagaId === "tdp") return 490_000;
    if (/univers (2|3|4|6|9|10|11)|pride troopers|trio de dangers/.test(hay)) return 460_000;

    // ── BRACKET 7: GT & Daima fighters ──
    if (
      /\b(eis-shenron|suu-shenron|nova-shenron|syn-shenron|riildo|general-rild|rild|majuub|uub-gt|tamagami-numero-deux|tamagami-numero-trois|majin-kuu|majin-koo|majin-doo|glorio)\b/.test(
        hay,
      )
    ) {
      return /shenron|majuub/.test(hay) ? 445_000 : /rild|riildo/.test(hay) ? 405_000 : 395_000;
    }
    if (/super saiyan 4|ssj4/.test(hay)) return 465_000;

    // ── BRACKET 6: Majin Buu & Late DBZ Movies ──
    if (
      /\b(hirudegarn|hirudegan|hildegarn|dabra|dabura|kaio-shin|kibito-shin|dai-kaio-shin|paikuhan|pikkon|olivu|hatchiyack|yakon|pui-pui)\b/.test(
        hay,
      )
    ) {
      return /hirudeg|hildeg|paikuhan|pikkon/.test(hay)
        ? 345_000
        : /dabra|dabura|kaio-shin/.test(hay)
          ? 275_000
          : 210_000;
    }
    if (/super saiyan 3|ssj3|ultime|ultimate|buuhan|buutenks/.test(hay)) return 330_000;
    if (/super saiyan 2|ssj2|majin vegeta/.test(hay)) return 270_000;

    // ── BRACKET 5: Cell & Mid DBZ Movies ──
    if (
      /\b(bojack|boujack|metal-cooler|cooler|android-13|c-13|cell-junior|cell-jr|king-cold|roi-cold|mecha-freezer|android-19|android-20|dr-gero|c-19|c-20|android-14|android-15|c-14|c-15|bio-broly)\b/.test(
        hay,
      )
    ) {
      return /bojack|boujack/.test(hay)
        ? 245_000
        : /metal-cooler|cooler|android-13|c-13|cell-junior/.test(hay)
          ? 205_000
          : 182_000;
    }
    if (/super saiyan|\bssj\b/.test(hay)) return 195_000;

    // ── BRACKET 4: Namek & Freezer Army ──
    if (
      /\b(nail|recoome|burter|jeice|zabon|zarbon|dodoria|guldo|cui|kiwi|appule|apple|nabana|raspberry|rasberry|tagoma|shisami)\b/.test(
        hay,
      )
    ) {
      return /nail|recoome|burter|jeice/.test(hay)
        ? 132_000
        : /zabon|zarbon|dodoria|tagoma|shisami/.test(hay)
          ? 124_000
          : 112_000;
    }
    if (/fusion avec nail|super namek/.test(hay)) return 152_000;

    // ── BRACKET 3: Saiyan & Early DBZ Movies ──
    if (
      slug === "roi-vegeta" ||
      /\b(thales|thalès|tullece|slugh|slug|bardock|garlick|garlic|dr-willow|wheelo|uiro|saibaman|kaiwareman|kaio-du-nord|grand-roi-enma|gozu|mezu)\b/.test(
        identity,
      )
    ) {
      return /slugh|slug|thales|thalès|tullece/.test(identity)
        ? 102_000
        : slug === "roi-vegeta" || /bardock/.test(identity)
          ? 94_000
          : 76_000;
    }

    // ── BRACKET 2: Dragon Ball Classique Martial Artists ──
    if (
      /\b(kami|tout-puissant|popo|karin|tambourine|drum|cymbal|mutaito|tao-pai-pai|general-blue|nam|giran|roi-chapa|akkuman|ackman|c-8|murasaki|pamputt|yajirobe|chaozu)\b/.test(
        hay,
      )
    ) {
      return /kami|tout-puissant|popo/.test(hay)
        ? 62_000
        : /tambourine|drum|cymbal|mutaito/.test(hay)
          ? 54_000
          : 42_000;
    }

    // ── Fallback for remaining characters (uses conservative combat score + official numeric power) ──
    let score = 22_000;
    if (
      /\b(goku|vegeta|gohan|piccolo|trunks|goten|vegetto|vegito|gogeta|gotenks|kefla|kafla|broly|freezer|cell|buu|jiren|moro|granola|gas|hit|toppo|zamasu)\b/.test(
        hay,
      )
    ) {
      // Scale main Z-Fighters appropriately by their Saga
      const mainFighterSagaScore: Partial<Record<PowerConsensusSagaId, number>> = {
        "sdbh-xenoverse": 740_000,
        "black-frieza-super-hero": 520_000,
        granola: 500_000,
        "broly-dbs": 480_000,
        moro: 460_000,
        tdp: 440_000,
        "goku-black": 420_000,
        champa: 400_000,
        "resurrection-f": 385_000,
        "battle-of-gods": 360_000,
        dbgt: 350_000,
        daima: 340_000,
        "majin-buu": 250_000,
        "films-dbz": 215_000,
        cell: 185_000,
        namek: 135_000,
        saiyan: 85_000,
        "db-classique": 48_000,
      };
      score = mainFighterSagaScore[e.sagaId] ?? 50_000;
    } else if (
      /\b(krilin|krillin|tenshinhan|ten-shin-han|yamcha|tortue-geniale|pan|uub)\b/.test(hay)
    ) {
      const earthlingSagaScore: Partial<Record<PowerConsensusSagaId, number>> = {
        tdp: 155_000,
        "resurrection-f": 135_000,
        "majin-buu": 118_000,
        cell: 108_000,
        namek: 105_000,
        saiyan: 78_000,
        "db-classique": 45_000,
      };
      score = earthlingSagaScore[e.sagaId] ?? 55_000;
    }

    const num = parseOfficialNumber(e.officialPowerNote);
    if (num > 0) {
      score += Math.round(Math.log10(num + 1) * 400);
    }

    // Sub-arc progression bonus inside Dragon Ball Classique so 23e TB > Piccolo Daimao > 22e TB > Baba > Red Ribbon > 21e TB > Pilaf
    if (e.sagaId === "db-classique") {
      if (/23e|piccolo junior|ma junior/.test(hay)) score += 16_000;
      else if (/piccolo daima/.test(hay)) score += 12_000;
      else if (/22e/.test(hay)) score += 9_000;
      else if (/baba/.test(hay)) score += 6_500;
      else if (/red ribbon|ruban rouge/.test(hay)) score += 4_500;
      else if (/21e/.test(hay)) score += 2_500;
    }

    if (e.isVariant) score += 200;
    if (e.imageUrl) score += 80;

    return score;
  }

  const scoreMap = new Map(entriesWithOverrides.map((e) => [e.id, computeGlobalPowerScore(e)]));

  let finalEntries: ResolvedPowerConsensusEntry[];
  if (savedConfig?.generalOrder && savedConfig.generalOrder.length > 0) {
    const rankPos = new Map(savedConfig.generalOrder.map((id, idx) => [id, idx]));

    const isCalibratedBlockId = (id: string) =>
      (dbClassiqueCalibrationActive && Boolean(DB_CLASSIQUE_SCALE_MAP[id])) ||
      (dbzCalibrationActive && Boolean(DBZ_SCALE_MAP[id])) ||
      (dbsCalibrationActive && Boolean(DBS_SCALE_MAP[id])) ||
      (gtDaimaOavCalibrationActive && Boolean(GT_DAIMA_OAV_SCALE_MAP[id]));

    if (
      dbClassiqueCalibrationActive ||
      dbzCalibrationActive ||
      dbsCalibrationActive ||
      gtDaimaOavCalibrationActive
    ) {
      // Preserve every non-calibrated entry in its exact saved order,
      // while replacing each newly calibrated saga block in strictly calibrated order.
      const nonCalSaved = entriesWithOverrides
        .filter((e) => !isCalibratedBlockId(e.id) && rankPos.has(e.id))
        .sort((a, b) => (rankPos.get(a.id) ?? 0) - (rankPos.get(b.id) ?? 0));
      const nonCalNew = entriesWithOverrides
        .filter((e) => !isCalibratedBlockId(e.id) && !rankPos.has(e.id))
        .sort((a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0));

      finalEntries = [...nonCalSaved];

      const spliceCalibratedBlock = (
        blockEntries: ResolvedPowerConsensusEntry[],
        anchorMatcher: (id: string) => boolean,
        fallbackBeforeId?: string,
      ) => {
        if (blockEntries.length === 0) return;
        let insertAt = -1;
        if (fallbackBeforeId) {
          insertAt = finalEntries.findIndex((e) => e.id === fallbackBeforeId);
        }
        if (insertAt === -1) {
          const firstSavedIdx = savedConfig.generalOrder!.findIndex(anchorMatcher);
          const anchorId =
            firstSavedIdx > 0
              ? savedConfig
                  .generalOrder!.slice(0, firstSavedIdx)
                  .reverse()
                  .find((id) => !isCalibratedBlockId(id))
              : undefined;
          insertAt = anchorId
            ? finalEntries.findIndex((e) => e.id === anchorId) + 1
            : finalEntries.length;
        }
        finalEntries.splice(Math.max(0, insertAt), 0, ...blockEntries);
      };

      if (gtDaimaOavCalibrationActive) {
        // DBGT calibrated block (order 2..N; pws-goku-100-ans-gt stays untouched at #1 global)
        const dbgtCalibrated = entriesWithOverrides
          .filter((e) => GT_DAIMA_OAV_SCALE_MAP[e.id]?.sagaId === "dbgt")
          .sort(
            (a, b) =>
              (GT_DAIMA_OAV_SCALE_MAP[a.id]?.order ?? 999) -
              (GT_DAIMA_OAV_SCALE_MAP[b.id]?.order ?? 999),
          );
        spliceCalibratedBlock(
          dbgtCalibrated,
          (id) => GT_DAIMA_OAV_SCALE_MAP[id]?.sagaId === "dbgt",
        );
      }

      if (dbsCalibrationActive) {
        const dbsOrderedSagas: readonly PowerConsensusSagaId[] = [
          "black-frieza-super-hero",
          "granola",
          "moro",
          "broly-dbs",
          "tdp",
          "goku-black",
          "champa",
          "resurrection-f",
          "battle-of-gods",
        ];
        const allDbsCalibrated: ResolvedPowerConsensusEntry[] = [];
        for (const saga of dbsOrderedSagas) {
          const items = entriesWithOverrides
            .filter((e) => DBS_SCALE_MAP[e.id]?.sagaId === saga)
            .sort(
              (a, b) => (DBS_SCALE_MAP[a.id]?.order ?? 999) - (DBS_SCALE_MAP[b.id]?.order ?? 999),
            );
          allDbsCalibrated.push(...items);
        }
        const dbsAnchorBefore =
          finalEntries.find((e) => e.sagaId === "daima")?.id ?? "pws-goku-ssj-namek";
        spliceCalibratedBlock(
          allDbsCalibrated,
          (id) => Boolean(DBS_SCALE_MAP[id]),
          dbsAnchorBefore,
        );
      }

      if (gtDaimaOavCalibrationActive) {
        const daimaCalibrated = entriesWithOverrides
          .filter((e) => GT_DAIMA_OAV_SCALE_MAP[e.id]?.sagaId === "daima")
          .sort(
            (a, b) =>
              (GT_DAIMA_OAV_SCALE_MAP[a.id]?.order ?? 999) -
              (GT_DAIMA_OAV_SCALE_MAP[b.id]?.order ?? 999),
          );
        const daimaAnchorBefore =
          finalEntries.find((e) => e.sagaId === "films-dbz" || e.sagaId === "majin-buu")?.id ??
          "pws-goku-ssj-namek";
        spliceCalibratedBlock(
          daimaCalibrated,
          (id) => GT_DAIMA_OAV_SCALE_MAP[id]?.sagaId === "daima",
          daimaAnchorBefore,
        );
      }

      if (gtDaimaOavCalibrationActive || dbzCalibrationActive) {
        // Unified Films & OAV block: merges GT_DAIMA_OAV_SCALE_MAP with Event Cooler from DBZ_SCALE_MAP
        // using their shared monotonic films-dbz order (1..30 + hidden 901+).
        const filmsOrderOf = (id: string): number =>
          DBZ_SCALE_MAP[id]?.sagaId === "films-dbz"
            ? DBZ_SCALE_MAP[id].order
            : (GT_DAIMA_OAV_SCALE_MAP[id]?.order ?? 999);
        const filmsCalibrated = entriesWithOverrides
          .filter(
            (e) =>
              (gtDaimaOavCalibrationActive &&
                GT_DAIMA_OAV_SCALE_MAP[e.id]?.sagaId === "films-dbz") ||
              (dbzCalibrationActive && DBZ_SCALE_MAP[e.id]?.sagaId === "films-dbz"),
          )
          .sort((a, b) => filmsOrderOf(a.id) - filmsOrderOf(b.id));
        const filmsAnchorBefore =
          finalEntries.find((e) => e.sagaId === "majin-buu")?.id ?? "pws-goku-ssj-namek";
        spliceCalibratedBlock(
          filmsCalibrated,
          (id) =>
            GT_DAIMA_OAV_SCALE_MAP[id]?.sagaId === "films-dbz" ||
            DBZ_SCALE_MAP[id]?.sagaId === "films-dbz",
          filmsAnchorBefore,
        );
      }

      if (dbzCalibrationActive) {
        const buuCalibrated = entriesWithOverrides
          .filter((e) => DBZ_SCALE_MAP[e.id]?.sagaId === "majin-buu")
          .sort(
            (a, b) => (DBZ_SCALE_MAP[a.id]?.order ?? 999) - (DBZ_SCALE_MAP[b.id]?.order ?? 999),
          );
        const cellCalibrated = entriesWithOverrides
          .filter((e) => DBZ_SCALE_MAP[e.id]?.sagaId === "cell")
          .sort(
            (a, b) => (DBZ_SCALE_MAP[a.id]?.order ?? 999) - (DBZ_SCALE_MAP[b.id]?.order ?? 999),
          );
        const saiyanCalibrated = entriesWithOverrides
          .filter((e) => DBZ_SCALE_MAP[e.id]?.sagaId === "saiyan")
          .sort(
            (a, b) => (DBZ_SCALE_MAP[a.id]?.order ?? 999) - (DBZ_SCALE_MAP[b.id]?.order ?? 999),
          );

        spliceCalibratedBlock(
          buuCalibrated,
          (id) => DBZ_SCALE_MAP[id]?.sagaId === "majin-buu",
          "pws-goku-ssj-namek",
        );
        spliceCalibratedBlock(
          cellCalibrated,
          (id) => DBZ_SCALE_MAP[id]?.sagaId === "cell",
          "pws-goku-ssj-namek",
        );
        spliceCalibratedBlock(
          saiyanCalibrated,
          (id) => DBZ_SCALE_MAP[id]?.sagaId === "saiyan",
          "pws-raditz",
        );
      }

      if (dbClassiqueCalibrationActive) {
        const dbCalibrated = entriesWithOverrides
          .filter((e) => Boolean(DB_CLASSIQUE_SCALE_MAP[e.id]))
          .sort(
            (a, b) =>
              (DB_CLASSIQUE_SCALE_MAP[a.id]?.order ?? 999) -
              (DB_CLASSIQUE_SCALE_MAP[b.id]?.order ?? 999),
          );
        spliceCalibratedBlock(dbCalibrated, (id) => Boolean(DB_CLASSIQUE_SCALE_MAP[id]));
      }

      for (const entry of nonCalNew) {
        const targetScore = scoreMap.get(entry.id) ?? 0;
        const pos = finalEntries.findIndex(
          (existing) => (scoreMap.get(existing.id) ?? 0) < targetScore,
        );
        if (pos === -1) finalEntries.push(entry);
        else finalEntries.splice(pos, 0, entry);
      }
    } else {
      // Keep saved manual order for known entries, and insert newly added entries at their
      // canonical power-score position (instead of dumping them at the bottom of the list).
      const savedOrdered = entriesWithOverrides
        .filter((e) => rankPos.has(e.id))
        .sort((a, b) => (rankPos.get(a.id) ?? 0) - (rankPos.get(b.id) ?? 0));
      const newlyAdded = entriesWithOverrides
        .filter((e) => !rankPos.has(e.id))
        .sort((a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0));

      finalEntries = [...savedOrdered];
      for (const entry of newlyAdded) {
        const targetScore = scoreMap.get(entry.id) ?? 0;
        const insertAt = finalEntries.findIndex(
          (existing) => (scoreMap.get(existing.id) ?? 0) < targetScore,
        );
        if (insertAt === -1) finalEntries.push(entry);
        else finalEntries.splice(insertAt, 0, entry);
      }
    }
  } else {
    finalEntries = [...entriesWithOverrides].sort(
      (a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0),
    );
  }

  // 9a. Clean redundant Saga names from titles while preserving exact ARC precision
  //     and inject authoritative Manga / Anime / Databook Battle Powers BEFORE global reconciliation
  //     so the fixed-point power graph incorporates 100% of official Battle Powers.
  const sameSagaCounts = new Map<string, number>();
  for (const e of finalEntries) {
    const k = `${canonicalSlug(e.wikiSlug)}::${e.sagaId}`;
    sameSagaCounts.set(k, (sameSagaCounts.get(k) ?? 0) + 1);
  }
  const sameSagaSeen = new Map<string, number>();
  finalEntries = finalEntries.map((entry) => {
    const k = `${canonicalSlug(entry.wikiSlug)}::${entry.sagaId}`;
    const totalInSaga = sameSagaCounts.get(k) ?? 1;
    let cleanName = entry.name;
    let formLabel = entry.formLabel;

    // Strip redundant "— Saga ..." suffixes; keep only the specific sub-arc when 2+ versions exist in the same saga
    if (cleanName.includes(" — ")) {
      const [basePart, rawArcPart] = cleanName.split(" — ");
      const arcLabel = (rawArcPart ?? "")
        .replace(/^Saga\s+(de\s+la\s+|du\s+|de\s+|des\s+)?/i, "")
        .trim();
      const sagaMeta = orderedSagas.find((s) => s.id === entry.sagaId);
      const sameAsSaga =
        !arcLabel ||
        (sagaMeta &&
          normFormKey(arcLabel)
            .replace(/boo/g, "buu")
            .includes(normFormKey(sagaMeta.shortLabel).replace(/saga\s+/i, ""))) ||
        /^(survie de l'univers|univers 6|trunks du futur|resurrection f|battle of gods|daima|namek|saiyan|broly|moro|super hero|majin boo|dragons malefiques|baby|super c-17|black star dragon balls)$/i.test(
          normFormKey(arcLabel),
        );
      if (totalInSaga > 1 && arcLabel && !sameAsSaga) {
        cleanName = `${basePart.trim()} (${arcLabel})`;
      } else {
        cleanName = basePart.trim();
      }
    } else if (entry.curated) {
      // Strip redundant saga parentheticals from curated titles (the Saga stratum & badge already show it)
      cleanName = cleanName
        .replace(
          /\s*\((?:Namek|RF|TdP|GT|Daima|Saga Cyborgs|Saga Buu|Tournoi du Pouvoir|Résurrection 'F'|Univers 6|DBS : Broly|Yardrat · Moro)\)/gi,
          (m) => (m.includes("Yardrat") ? " (Yardrat)" : ""),
        )
        .replace(/\s*·\s*Saga\s+(?:Saiyan|Namek|Cell|Buu|Majin Buu|GT|Daima|Granola|Moro)/gi, "")
        .trim();
    }

    if (totalInSaga > 1 && !entry.curated) {
      const ord = (sameSagaSeen.get(k) ?? 0) + 1;
      sameSagaSeen.set(k, ord);
      const hasContext =
        /moment|début|fin|zenkai|entraînement|transformation|forme|état de base|apparition|tome|arc|ch\.|ep\./i.test(
          formLabel,
        );
      if (!hasContext) {
        formLabel =
          ord === 1
            ? `${formLabel} · Pic de puissance dans la saga`
            : `${formLabel} · Évolution n°${ord} dans la saga`;
      }
    }
    // Authoritative Manga / Anime / Official Databooks Battle Powers ONLY (zero video-game BPs)
    let officialPowerNote = entry.officialPowerNote;
    if (!officialPowerNote) {
      const sl = canonicalSlug(entry.wikiSlug);
      const hayBp = normFormKey(`${cleanName} ${formLabel}`);
      if (entry.sagaId === "db-classique" && !DB_CLASSIQUE_SCALE_MAP[entry.id]) {
        if (sl === "son-goku" && /pilaf/.test(hayBp))
          officialPowerNote = "10 BP (Daizenshuu 7 p. 82)";
        else if (sl === "son-goku" && /22e/.test(hayBp))
          officialPowerNote = "180 BP (Daizenshuu 7 p. 82)";
        else if (sl === "son-goku" && /piccolo daima/.test(hayBp))
          officialPowerNote = "260 BP (Daizenshuu 7 p. 82)";
        else if (sl === "tenshinhan" && /22e/.test(hayBp))
          officialPowerNote = "180 BP (Daizenshuu 7 p. 82)";
        else if (sl === "tsuru-sennin") officialPowerNote = "120 BP (Daizenshuu 7 p. 82)";
        else if (sl === "karin") officialPowerNote = "190 BP (WSJ 1989 #31)";
      } else if (entry.sagaId === "saiyan") {
        if (sl === "piccolo") officialPowerNote = "3 500 BP (Daizenshuu 7 p. 82)";
        else if (sl === "son-gohan")
          officialPowerNote = "981 BP · 2 800 Masenko (Manga T.19 · Daizenshuu 7)";
        else if (sl === "kaio-du-nord") officialPowerNote = "3 500 BP (WSJ 1989 #31)";
        else if (sl === "tenshinhan") officialPowerNote = "1 830 BP (Daizenshuu 7 p. 82)";
        else if (sl === "krilin") officialPowerNote = "1 770 BP (Daizenshuu 7 p. 82)";
        else if (sl === "yamcha") officialPowerNote = "1 480 BP (Daizenshuu 7 p. 82)";
        else if (sl === "saibaimen") officialPowerNote = "1 200 BP (Manga T.18 · Daizenshuu 7)";
        else if (sl === "chaozu") officialPowerNote = "610 BP (Daizenshuu 7 p. 82)";
        else if (sl === "bardock") officialPowerNote = "~10 000 BP (TV Special DBZ)";
      } else if (entry.sagaId === "namek" && !SDBH_GLOBAL_SCALE_MAP[entry.id]) {
        if (sl === "piccolo") officialPowerNote = "> 1 000 000 BP (Fusion avec Nail · Manga T.25)";
        else if (sl === "nail") officialPowerNote = "42 000 BP (Manga T.24 Ch. 286 · Daizenshuu 7)";
        else if (sl === "zabon" && !/metamorphose|monstre/.test(hayBp))
          officialPowerNote = "23 000 BP (Daizenshuu 7 p. 83)";
        else if (sl === "dodoria") officialPowerNote = "22 000 BP (Daizenshuu 7 p. 83)";
        else if (sl === "kiwi") officialPowerNote = "18 000 BP (Manga T.21 Ch. 249 · Daizenshuu 7)";
      } else if (entry.sagaId === "majin-buu") {
        if (sl === "yakon") officialPowerNote = "800 Kili (Babidi · Manga T.38 Ch. 451)";
      }
    }

    return {
      ...entry,
      name: cleanName,
      formLabel,
      officialPowerNote,
    };
  });

  // 9b. Unified Global Power Ranking Reconciliation (#7..N)
  //     Locks the immutable Top 6 (#1..#6) untouched, computes the full cross-saga log10 power
  //     graph across all 19 sagas (including all injected official Battle Powers), and iterates
  //     to fixed-point convergence so every active fighter below #6 sits in strictly monotonic
  //     global order (0 inversions) while preserving tie-group ordering.
  let globalLogPowerById: Map<string, number> | null = null;
  if (globalCalibrationActive) {
    const calibratedOrderOf = (id: string): number =>
      SDBH_GLOBAL_SCALE_MAP[id]?.order ??
      GT_DAIMA_OAV_SCALE_MAP[id]?.order ??
      DBS_SCALE_MAP[id]?.order ??
      DBZ_SCALE_MAP[id]?.order ??
      DB_CLASSIQUE_SCALE_MAP[id]?.order ??
      9999;

    let currentList = finalEntries;
    let latestLogMap = new Map<string, number>();

    for (let iter = 0; iter < 5; iter++) {
      const preRanked = applyDenseTiedRanks(currentList);
      const { logPowerById } = computeHypotheticalLogPowers(preRanked);
      latestLogMap = logPowerById;

      const preIndexMap = new Map(preRanked.map((e, idx) => [e.id, idx]));
      const byId = new Map(preRanked.map((e) => [e.id, e]));
      const lockedTop6: ResolvedPowerConsensusEntry[] = [];
      for (const lockedId of LOCKED_TOP_6_IDS) {
        const found = byId.get(lockedId);
        if (found) lockedTop6.push(found);
      }

      const restActive = preRanked.filter((e) => !LOCKED_TOP_6_SET.has(e.id) && !e.hidden);
      const restHidden = preRanked.filter((e) => !LOCKED_TOP_6_SET.has(e.id) && Boolean(e.hidden));

      restActive.sort((a, b) => {
        const lpA = logPowerById.get(a.id) ?? -1;
        const lpB = logPowerById.get(b.id) ?? -1;
        // Quantize to 0.002 so mathematically equal anchors stay grouped in calibrated order
        const qA = Math.round(lpA * 500);
        const qB = Math.round(lpB * 500);
        if (qA !== qB) return qB - qA;
        if (a.sagaId === b.sagaId) {
          const oA = calibratedOrderOf(a.id);
          const oB = calibratedOrderOf(b.id);
          if (oA !== oB) return oA - oB;
        }
        return (preIndexMap.get(a.id) ?? 0) - (preIndexMap.get(b.id) ?? 0);
      });

      const nextList = [...lockedTop6, ...restActive, ...restHidden];
      const changed = nextList.some((e, i) => e.id !== currentList[i]?.id);
      currentList = nextList;
      if (!changed) break;
    }

    finalEntries = currentList;
    globalLogPowerById = computeHypotheticalLogPowers(
      applyDenseTiedRanks(finalEntries),
    ).logPowerById;
    if (globalLogPowerById.size === 0) globalLogPowerById = latestLogMap;
  }

  // 9c. Finalize tie flags using the reconciled global power ordering
  let prevActiveWasAngel = false;
  let prevActiveEntryId: string | null = null;
  finalEntries = finalEntries.map((entry) => {
    const isAngel =
      !entry.hidden &&
      isFullAngelEntry({
        wikiSlug: entry.wikiSlug,
        name: entry.name,
        formLabel: entry.formLabel,
      });
    const explicitTie =
      (dbClassiqueCalibrationActive && DB_CLASSIQUE_SCALE_MAP[entry.id]) ||
      (dbzCalibrationActive && DBZ_SCALE_MAP[entry.id]) ||
      (dbsCalibrationActive && DBS_SCALE_MAP[entry.id]) ||
      (gtDaimaOavCalibrationActive && GT_DAIMA_OAV_SCALE_MAP[entry.id]) ||
      (globalCalibrationActive && SDBH_GLOBAL_SCALE_MAP[entry.id])
        ? entry.tiedWithPrev
        : (entryOverrides[entry.id]?.tiedWithPrev ?? entry.tiedWithPrev);
    const sharesPowerWithPrev =
      !globalLogPowerById || !prevActiveEntryId
        ? false
        : Math.abs(
            (globalLogPowerById.get(entry.id) ?? -999) -
              (globalLogPowerById.get(prevActiveEntryId) ?? -998),
          ) < 0.005;
    const tiedWithPrev = entry.hidden
      ? false
      : LOCKED_TOP_6_SET.has(entry.id)
        ? Boolean(explicitTie)
        : globalCalibrationActive && globalLogPowerById
          ? sharesPowerWithPrev
          : explicitTie !== undefined
            ? Boolean(explicitTie) && sharesPowerWithPrev
            : isAngel && prevActiveWasAngel && sharesPowerWithPrev;
    if (!entry.hidden) {
      prevActiveWasAngel = isAngel;
      prevActiveEntryId = entry.id;
    }

    return {
      ...entry,
      tiedWithPrev,
      tieGroupLabel: entry.tieGroupLabel ?? (isAngel ? "Palier des 12 Anges" : undefined),
      rank: 0,
    };
  });

  finalEntries = applyDenseTiedRanks(finalEntries).map((entry) => {
    const isLockedTop6 = LOCKED_TOP_6_SET.has(entry.id);
    const calibratedLogPower =
      !isLockedTop6 && !entry.hidden && globalCalibrationActive
        ? globalLogPowerById?.get(entry.id)
        : undefined;
    const tierId =
      calibratedLogPower !== undefined
        ? deriveCalibratedPwsTierFromLogPower(calibratedLogPower, entry.id)
        : (normalizePwsTierCode(entry.tierId) ?? deriveDefaultTierId(entry));
    const hay = `${entry.wikiSlug} ${entry.name} ${entry.formLabel}`.toLowerCase();
    return {
      ...entry,
      tierId,
      speedTier: isLockedTop6
        ? (entry.speedTier ?? deriveDragonBallSpeed(tierId, entry.sagaId, hay))
        : deriveDragonBallSpeed(tierId, entry.sagaId, hay),
      feats: entry.feats && entry.feats.length > 0 ? entry.feats : [],
    };
  });

  return {
    entries: finalEntries,
    sagas: orderedSagas,
    savedConfig,
  };
}
