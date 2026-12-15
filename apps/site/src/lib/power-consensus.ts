// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  botCharacters,
  botCharacterVariants,
  botSagas,
  botTransformations,
} from "@/db/bot-schema";
import { assetUrl } from "@/lib/assets";

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === "object" && "rows" in res && Array.isArray((res as { rows?: unknown }).rows)) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

export type PowerConsensusSagaId =
  | "divin"
  | "sdbh-xenoverse"
  | "granola-super-hero"
  | "tdp-moro"
  | "goku-black"
  | "dbgt"
  | "daima"
  | "majin-buu"
  | "films-dbz"
  | "cell"
  | "namek"
  | "saiyan"
  | "db-classique"
  | "hors-serie";

export interface PowerConsensusEntry {
  id: string;
  /** Unified global rank across the entire Dragon Ball roster */
  rank: number;
  sagaId: PowerConsensusSagaId;
  name: string;
  formLabel: string;
  wikiSlug: string;
  /** Optional substring to match a specific variant portrait in bot.db_character_variants */
  variantHint?: string;
  /**
   * Verified official Dokkan Battle / DB Legends artwork for this exact character & form.
   * Empty string when the character has no exact game card (uses Wiki portrait exclusively).
   */
  tempGameArtUrl: string;
  tempGameArtLabel: "Dokkan Battle" | "DB Legends" | null;
  /** Prefer verified game art when the specific form has no dedicated wiki variant yet */
  preferTempGameArt?: boolean;
  officialPowerNote?: string;
  justification: string;
  source: string;
  /** True for hand-curated sourced consensus anchors; false for auto-indexed Wiki characters/versions */
  curated?: boolean;
  /** True when the entry represents a specific saga variant from bot.db_character_variants */
  isVariant?: boolean;
}

export interface ResolvedPowerConsensusEntry extends PowerConsensusEntry {
  imageUrl: string | null;
  fallbackImageUrl: string | null;
  imageOrigin: "wiki" | "dokkan" | "legends" | "custom" | "none";
  wikiTitle: string | null;
  hidden?: boolean;
  isCustom?: boolean;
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
  /** Custom ordering of sagas (used as model when adapting General Ranking to Saga order) */
  sagaOrder?: PowerConsensusSagaId[];
  /** Per-saga title/subtitle/color edits */
  sagaMetaOverrides?: Partial<Record<PowerConsensusSagaId, PowerConsensusSagaMetaOverride>>;
  /** Per-entry saga overrides (entry.id -> sagaId) */
  sagaOverrides?: Record<string, PowerConsensusSagaId>;
  /** Full per-entry editable field overrides (name, form, image, power note, justification, source, hidden) */
  entryOverrides?: Record<string, PowerConsensusEntryOverride>;
  /** Admin-created custom entries */
  customEntries?: PowerConsensusCustomEntry[];
  /** Custom general ranking order (ordered list of entry IDs) */
  generalOrder?: string[];
  updatedAt?: string;
}

export const POWER_CONSENSUS_CONFIG_IDENTITY = "site:pws-consensus-v1";

export const POWER_CONSENSUS_SAGAS: readonly PowerConsensusSagaMeta[] = [
  {
    id: "divin",
    shortLabel: "Divinités",
    title: "Panthéon Divin & Multivers",
    subtitle: "Roi de Tout, Grand Prêtre, Anges Guides, Kaio Shin et Dieux de la Destruction",
    bannerCls:
      "from-amber-400/30 via-yellow-500/15 to-orange-500/5 border-amber-400/50 shadow-[0_12px_36px_-18px_rgba(251,191,36,0.55)]",
    pillCls: "bg-gradient-to-r from-amber-300 to-yellow-400 text-black",
    tagCls: "border-amber-400/45 bg-amber-400/15 text-amber-200",
    ringCls: "ring-amber-400/60 group-hover:ring-amber-300",
    accentHex: "#fbbf24",
  },
  {
    id: "sdbh-xenoverse",
    shortLabel: "SDBH & Xenoverse",
    title: "Super Dragon Ball Heroes & Xenoverse",
    subtitle: "Goku CC, Patrouille du Temps (Xeno), Fu, Hearts, Cumber, Demigra et guerriers spatio-temporels",
    bannerCls:
      "from-indigo-500/30 via-blue-500/15 to-amber-400/10 border-indigo-400/50 shadow-[0_12px_36px_-18px_rgba(129,140,248,0.55)]",
    pillCls: "bg-gradient-to-r from-indigo-400 to-amber-300 text-black",
    tagCls: "border-indigo-400/45 bg-indigo-400/15 text-indigo-200",
    ringCls: "ring-indigo-400/60 group-hover:ring-indigo-300",
    accentHex: "#818cf8",
  },
  {
    id: "granola-super-hero",
    shortLabel: "Granola · Super Hero · Broly",
    title: "Sagas Black Freezer, Super Hero, Granola & Broly (DBS)",
    subtitle: "Sommet mortel actuel du manga Dragon Ball Super et des films supervisés par Akira Toriyama",
    bannerCls:
      "from-cyan-400/28 via-sky-500/15 to-violet-500/10 border-cyan-400/50 shadow-[0_12px_36px_-18px_rgba(34,211,238,0.5)]",
    pillCls: "bg-gradient-to-r from-cyan-300 to-sky-400 text-black",
    tagCls: "border-cyan-400/45 bg-cyan-400/15 text-cyan-200",
    ringCls: "ring-cyan-400/60 group-hover:ring-cyan-300",
    accentHex: "#22d3ee",
  },
  {
    id: "tdp-moro",
    shortLabel: "Moro & Tournoi du Pouvoir",
    title: "Sagas Moro, Tournoi du Pouvoir & Début DBS",
    subtitle: "Champions des 12 Univers, Arc Moro, Univers 6, Résurrection F et Battle of Gods",
    bannerCls:
      "from-violet-500/30 via-purple-500/15 to-fuchsia-500/10 border-violet-400/50 shadow-[0_12px_36px_-18px_rgba(167,139,250,0.5)]",
    pillCls: "bg-gradient-to-r from-violet-400 to-fuchsia-400 text-black",
    tagCls: "border-violet-400/45 bg-violet-400/15 text-violet-200",
    ringCls: "ring-violet-400/60 group-hover:ring-violet-300",
    accentHex: "#a78bfa",
  },
  {
    id: "goku-black",
    shortLabel: "Goku Black / Zamasu",
    title: "Saga Trunks du Futur · Goku Black (DBS)",
    subtitle: "Plan Zéro Mortel, Fusion Potara divine et Super Saiyan Rosé",
    bannerCls:
      "from-fuchsia-500/30 via-pink-500/15 to-rose-500/10 border-fuchsia-400/50 shadow-[0_12px_36px_-18px_rgba(232,121,249,0.5)]",
    pillCls: "bg-gradient-to-r from-fuchsia-400 to-pink-400 text-black",
    tagCls: "border-fuchsia-400/45 bg-fuchsia-400/15 text-fuchsia-200",
    ringCls: "ring-fuchsia-400/60 group-hover:ring-fuchsia-300",
    accentHex: "#e879f9",
  },
  {
    id: "daima",
    shortLabel: "Dragon Ball Daima",
    title: "Saga Dragon Ball Daima (Royaume des Démons)",
    subtitle: "Hiérarchie canonique post-Majin Buu / pré-Battle of Gods supervisée par Akira Toriyama",
    bannerCls:
      "from-rose-500/30 via-red-500/15 to-orange-500/10 border-rose-400/50 shadow-[0_12px_36px_-18px_rgba(251,113,133,0.5)]",
    pillCls: "bg-gradient-to-r from-rose-400 to-red-400 text-black",
    tagCls: "border-rose-400/45 bg-rose-400/15 text-rose-200",
    ringCls: "ring-rose-400/60 group-hover:ring-rose-300",
    accentHex: "#fb7185",
  },
  {
    id: "majin-buu",
    shortLabel: "Saga Majin Buu",
    title: "Saga Majin Buu & Great Saiyaman (Tomes 36 à 42)",
    subtitle: "Consensus strict manga original : Vegetto > Gohan Ultime > Super Buu > Gotenks SSJ3 > Goku SSJ3 / Kid Buu",
    bannerCls:
      "from-pink-500/28 via-orange-500/15 to-amber-500/10 border-pink-400/50 shadow-[0_12px_36px_-18px_rgba(244,114,182,0.5)]",
    pillCls: "bg-gradient-to-r from-pink-400 to-orange-400 text-black",
    tagCls: "border-pink-400/45 bg-pink-400/15 text-pink-200",
    ringCls: "ring-pink-400/60 group-hover:ring-pink-300",
    accentHex: "#f472b6",
  },
  {
    id: "cell",
    shortLabel: "Saga Cell & Cyborgs",
    title: "Saga Cyborgs & Cell (Tomes 28 à 35)",
    subtitle: "L'éveil du Super Saiyan 2 lors du Cell Game, les Cyborgs et la fusion Piccolo-Kami",
    bannerCls:
      "from-emerald-400/28 via-green-500/15 to-lime-500/10 border-emerald-400/50 shadow-[0_12px_36px_-18px_rgba(52,211,153,0.5)]",
    pillCls: "bg-gradient-to-r from-emerald-400 to-lime-400 text-black",
    tagCls: "border-emerald-400/45 bg-emerald-400/15 text-emerald-200",
    ringCls: "ring-emerald-400/60 group-hover:ring-emerald-300",
    accentHex: "#34d399",
  },
  {
    id: "namek",
    shortLabel: "Saga Namek & Freezer",
    title: "Saga Namek & Freezer (Tomes 21 à 27)",
    subtitle: "Les derniers repères chiffrés officiels du Daizenshuu 7 et la naissance du Super Saiyan légendaire",
    bannerCls:
      "from-purple-500/30 via-amber-400/15 to-yellow-500/10 border-purple-400/50 shadow-[0_12px_36px_-18px_rgba(192,132,252,0.5)]",
    pillCls: "bg-gradient-to-r from-purple-400 to-amber-300 text-black",
    tagCls: "border-purple-400/45 bg-purple-400/15 text-purple-200",
    ringCls: "ring-purple-400/60 group-hover:ring-purple-300",
    accentHex: "#c084fc",
  },
  {
    id: "saiyan",
    shortLabel: "Saga Saiyan",
    title: "Saga Saiyan & Bardock (Tomes 17 à 20)",
    subtitle: "L'arrivée des guerriers de l'espace sur Terre et les mesures officielles du Scouter",
    bannerCls:
      "from-orange-500/30 via-amber-500/15 to-red-500/10 border-orange-400/50 shadow-[0_12px_36px_-18px_rgba(251,146,60,0.5)]",
    pillCls: "bg-gradient-to-r from-orange-400 to-red-400 text-black",
    tagCls: "border-orange-400/45 bg-orange-400/15 text-orange-200",
    ringCls: "ring-orange-400/60 group-hover:ring-orange-300",
    accentHex: "#fb923c",
  },
  {
    id: "db-classique",
    shortLabel: "Dragon Ball Classique",
    title: "Dragon Ball Classique (Tomes 1 à 16)",
    subtitle: "Pilaf, Ruban Rouge, Tenkaichi Budōkai (21e-23e) et Piccolo Daimaō",
    bannerCls:
      "from-sky-400/28 via-blue-500/15 to-amber-400/10 border-sky-400/50 shadow-[0_12px_36px_-18px_rgba(56,189,248,0.5)]",
    pillCls: "bg-gradient-to-r from-sky-400 to-amber-300 text-black",
    tagCls: "border-sky-400/45 bg-sky-400/15 text-sky-200",
    ringCls: "ring-sky-400/60 group-hover:ring-sky-300",
    accentHex: "#38bdf8",
  },
  {
    id: "dbgt",
    shortLabel: "Dragon Ball GT",
    title: "Saga Dragon Ball GT",
    subtitle: "Black Star Dragon Balls, Baby Vegeta, Super C-17, Super Saiyan 4 et Dragons Maléfiques",
    bannerCls:
      "from-red-500/28 via-amber-500/15 to-yellow-500/10 border-red-400/50 shadow-[0_12px_36px_-18px_rgba(248,113,113,0.45)]",
    pillCls: "bg-gradient-to-r from-red-400 to-amber-400 text-black",
    tagCls: "border-red-400/45 bg-red-400/15 text-red-200",
    ringCls: "ring-red-400/60 group-hover:ring-red-300",
    accentHex: "#f87171",
  },
  {
    id: "films-dbz",
    shortLabel: "Films DBZ & OAV",
    title: "Films Dragon Ball Z & OAV",
    subtitle: "Gogeta SSJ, Janemba, Hirudegarn, Broly DBZ, Bojack, Cooler, C-13, Slug et Thalès",
    bannerCls:
      "from-teal-400/28 via-emerald-500/15 to-cyan-500/10 border-teal-400/50 shadow-[0_12px_36px_-18px_rgba(45,212,191,0.5)]",
    pillCls: "bg-gradient-to-r from-teal-300 to-emerald-400 text-black",
    tagCls: "border-teal-400/45 bg-teal-400/15 text-teal-200",
    ringCls: "ring-teal-400/60 group-hover:ring-teal-300",
    accentHex: "#2dd4bf",
  },
  {
    id: "hors-serie",
    shortLabel: "Autres & Univers étendu",
    title: "Autres Personnages & Univers Étendu",
    subtitle: "Personnages secondaires, récits spéciaux et autres apparitions de l'encyclopédie Dragon Ball FR",
    bannerCls:
      "from-slate-400/25 via-indigo-500/15 to-purple-500/10 border-slate-400/45 shadow-[0_12px_36px_-18px_rgba(148,163,184,0.45)]",
    pillCls: "bg-gradient-to-r from-slate-300 to-indigo-300 text-black",
    tagCls: "border-slate-400/45 bg-slate-400/15 text-slate-200",
    ringCls: "ring-slate-400/60 group-hover:ring-slate-300",
    accentHex: "#94a3b8",
  },
] as const;

export const VALID_SAGA_IDS = new Set<PowerConsensusSagaId>(
  POWER_CONSENSUS_SAGAS.map((s) => s.id),
);

export const POWER_CONSENSUS_ENTRIES: readonly PowerConsensusEntry[] = [
  // ── 1. PANTHÉON DIVIN & MULTIVERS ──
  {
    id: "pws-zeno",
    rank: 1,
    sagaId: "divin",
    name: "Zen'ō",
    formLabel: "Roi de Tout (Multivers)",
    wikiSlug: "zeno",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Souverain absolu des 12 Univers. Sans être un combattant martial, il peut effacer instantanément des univers entiers et des lignes temporelles sans aucune opposition possible.",
    source: "Manga DBS T.2-T.9 (Ch. 13, 26, 33-42)",
  },
  {
    id: "pws-grand-pretre",
    rank: 2,
    sagaId: "divin",
    name: "Grand Prêtre (Daishinkan)",
    formLabel: "Père des Anges",
    wikiSlug: "grand-pretre",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Whis affirme explicitement qu'il ne lui arrive même pas à la cheville. Dans le manga DBS, il est présenté comme le combattant le plus puissant de tous les univers.",
    source: "Manga DBS T.3 Ch. 18 (déclaration de Whis)",
  },
  {
    id: "pws-whis",
    rank: 3,
    sagaId: "divin",
    name: "Whis & Vados",
    formLabel: "Anges Guides · Ultra Instinct permanent",
    wikiSlug: "whis",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0732_Whis_732.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Maîtres des Dieux de la Destruction en état d'Ultra Instinct constant. Whis neutralise Beerus d'un seul coup et esquive sans effort Goku UI et Broly déchaîné.",
    source: "Film Battle of Gods · Manga DBS Ch. 68-71",
  },
  {
    id: "pws-beerus",
    rank: 4,
    sagaId: "divin",
    name: "Beerus",
    formLabel: "Dieu de la Destruction (Univers 7)",
    wikiSlug: "beerus-futur",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0616_Beerus_616.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Reste le plafond mobile que Goku et Vegeta n'ont toujours pas atteint dans le manga DBS : il domine seul les autres Dieux de la Destruction en mêlée générale et surclasse largement Vegeta SSJBE post-Moro.",
    source: "Manga DBS Ch. 28-29, Ch. 69, Ch. 103",
  },

  // ── 2. SAGAS GRANOLA, SUPER HERO & BROLY (DBS) ──
  {
    id: "pws-black-freezer",
    rank: 5,
    sagaId: "granola-super-hero",
    name: "Black Freezer",
    formLabel: "10 ans d'entraînement en Salle dimensionnelle",
    wikiSlug: "freezer",
    variantHint: "Black",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Mortel le plus puissant apparu à ce jour dans le manga DBS : il tue Gas à son apogée d'un coup, puis met K.-O. simultanément Goku True UI et Vegeta Ultra Ego en un seul assaut.",
    source: "Manga DBS T.20 Ch. 87",
  },
  {
    id: "pws-gogeta-blue",
    rank: 6,
    sagaId: "granola-super-hero",
    name: "Gogeta Super Saiyan Blue",
    formLabel: "Fusion Métamol · DBS : Broly",
    wikiSlug: "gogeta-dbs",
    variantHint: "Blue",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0729_GogetaSSGSS_729.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Domine nettement Broly Super Saiyan Pleine Puissance dès son passage en Super Saiyan Blue, sans encaisser un seul coup décisif jusqu'au Kamehameha final.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-gohan-beast",
    rank: 7,
    sagaId: "granola-super-hero",
    name: "Son Gohan Beast",
    formLabel: "Éveil Ultime · Super Hero",
    wikiSlug: "son-gohan",
    variantHint: "Beast",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034340_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Écrase Cell Max sans difficulté puis fait jeu égal avec Goku Ultra Instinct Maîtrisé sur la planète de Beerus, parvenant même à percer sa garde par un pic de vitesse.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 102-103",
  },
  {
    id: "pws-goku-ui",
    rank: 8,
    sagaId: "granola-super-hero",
    name: "Son Goku (Ultra Instinct)",
    formLabel: "Ultra Instinct Maîtrisé & True UI",
    wikiSlug: "son-goku",
    variantHint: "Ultra Instinct",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1020310_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Sommet technique de Goku. Surclasse Jiren et Moro 7-3, puis développe le True Ultra Instinct contre Gas avant d'affronter Gohan Beast d'égal à égal.",
    source: "Manga DBS Ch. 41, Ch. 64-66, Ch. 85, Ch. 102-103",
  },
  {
    id: "pws-vegeta-ue",
    rank: 9,
    sagaId: "granola-super-hero",
    name: "Vegeta (Ultra Ego)",
    formLabel: "Voie de la Destruction",
    wikiSlug: "vegeta",
    variantHint: "Ultra Ego",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Forme enseignée par Beerus dont la puissance croît avec l'ardeur au combat. Rivalise directement avec Granola, Gas et Goku True UI, et bat Goku en combat singulier à base égale dans Super Hero.",
    source: "Manga DBS Ch. 74-86 · Film DBS : Super Hero",
  },
  {
    id: "pws-broly-dbs",
    rank: 10,
    sagaId: "granola-super-hero",
    name: "Broly (DBS)",
    formLabel: "Super Saiyan Maîtrisé / Full Power",
    wikiSlug: "broly-dbs",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0519_BrolyBSS1MAX_519.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Surclasse Goku et Vegeta Super Saiyan Blue ensemble dans le film Broly, puis réussit à contrôler son Super Saiyan face à Gohan Beast dans le chapitre 103 du manga DBS.",
    source: "Film DBS : Broly · Manga DBS Ch. 103",
  },
  {
    id: "pws-gas",
    rank: 11,
    sagaId: "granola-super-hero",
    name: "Gas (Heater)",
    formLabel: "Guerrier le plus fort de l'Univers (Vœu Toronbo)",
    wikiSlug: "gas-heater",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Hissé au sommet de l'Univers 7 par le vœu d'Elec au prix de son espérance de vie. Accule simultanément Goku True UI, Vegeta Ultra Ego et Granola avant l'arrivée de Black Freezer.",
    source: "Manga DBS T.18-T.20 (Ch. 78-87)",
  },
  {
    id: "pws-granola",
    rank: 12,
    sagaId: "granola-super-hero",
    name: "Granola",
    formLabel: "Survivant Céréalien · Œil Droit Éveillé",
    wikiSlug: "granola",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Devenu temporairement le mortel le plus fort de l'Univers 7 via les Dragon Balls de Céréale. Surclasse Goku UI et tient tête à Vegeta Ultra Ego grâce à sa précision vitale.",
    source: "Manga DBS T.16-T.19 (Ch. 70-86)",
  },
  {
    id: "pws-orange-piccolo",
    rank: 13,
    sagaId: "granola-super-hero",
    name: "Orange Piccolo",
    formLabel: "Bonus de Shenron · Super Hero",
    wikiSlug: "piccolo-orange",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0551_PiccoloSHAP_551.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Akira Toriyama déclare qu'Orange Piccolo atteint désormais un niveau rivalisant avec Goku et compagnie. Il met Gamma 2 K.-O. d'un seul coup et retient Cell Max.",
    source: "Déclaration d'Akira Toriyama (2022) · Manga DBS Ch. 96-99",
  },
  {
    id: "pws-cell-max",
    rank: 14,
    sagaId: "granola-super-hero",
    name: "Cell Max",
    formLabel: "Incomplet · Armée du Ruban Rouge",
    wikiSlug: "cell-max",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034380_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Brute colossale activée prématurément sans esprit complet. Domine Orange Piccolo, Gamma 1 & 2, Gotenks et Krilin avant d'être pulvérisé par Gohan Beast.",
    source: "Film DBS : Super Hero · Manga DBS Ch. 97-100",
  },

  // ── 3. SAGAS MORO & TOURNOI DU POUVOIR (DBS) ──
  {
    id: "pws-moro",
    rank: 15,
    sagaId: "tdp-moro",
    name: "Moro (7-3 Absorbé)",
    formLabel: "Dévoreur de Planètes · Pouvoirs de Merus",
    wikiSlug: "moro",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Après absorption de 7-3 et copie des pouvoirs angéliques de Merus, il rivalise temporairement avec Goku Ultra Instinct Maîtrisé avant que son corps ne cède sous cette énergie divine.",
    source: "Manga DBS T.14-T.15 (Ch. 61-66)",
  },
  {
    id: "pws-jiren",
    rank: 16,
    sagaId: "tdp-moro",
    name: "Jiren",
    formLabel: "Pleine Puissance · Univers 11",
    wikiSlug: "jiren",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0683_JirenFP_683.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Déclaré plus fort en combat que son propre Dieu de la Destruction Belmod. Il résiste à Goku Ultra Instinct Maîtrisé et force l'alliance finale Goku + Freezer + C-17.",
    source: "Manga DBS Ch. 30, Ch. 40-42 · Anime DBS Ep. 129-131",
  },
  {
    id: "pws-toppo-god",
    rank: 17,
    sagaId: "tdp-moro",
    name: "Toppo",
    formLabel: "Candidat Dieu de la Destruction (Univers 11)",
    wikiSlug: "toppo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0739_ToppoGod_739.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Maîtrise le Ki de la Destruction et l'énergie Hakai. Dans l'anime, il écrase Golden Freezer et C-17 avant de céder face au Final Explosion de Vegeta Super Saiyan Blue Évolué.",
    source: "Manga DBS Ch. 29, 39 · Anime DBS Ep. 125-126",
  },
  {
    id: "pws-kefla",
    rank: 18,
    sagaId: "tdp-moro",
    name: "Kefla",
    formLabel: "Fusion Potara Caulifla × Kale",
    wikiSlug: "kafla",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0696_KeflaSS2_696.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Dans le manga DBS, elle élimine et se fait éliminer simultanément par Gohan Ultime. Dans l'anime, elle force Goku à éveiller l'Ultra Instinct Signe en Super Saiyan 2.",
    source: "Manga DBS Ch. 38-39 · Anime DBS Ep. 114-116",
  },
  {
    id: "pws-hit",
    rank: 19,
    sagaId: "tdp-moro",
    name: "Hit",
    formLabel: "Assassin de l'Univers 6 · Saut Temporel",
    wikiSlug: "hit",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0511_Hit_511.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Combattant le plus redoutable de l'Univers 6. Tient tête à Goku Super Saiyan Blue et piège brièvement Jiren grâce à sa Cage Temporelle avant d'être vaincu par la force brute.",
    source: "Manga DBS Ch. 12-13, Ch. 35 · Anime DBS Ep. 38-40, 111",
  },

  // ── 4. SAGA TRUNKS DU FUTUR / GOKU BLACK (DBS) ──
  {
    id: "pws-vegetto-blue",
    rank: 20,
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
      "Surclasse totalement Zamasu Fusionné. Shin (Kaio Shin) estime dans le manga que sa puissance pourrait déjà rivaliser avec celle de Beerus avant la défusion prématurée.",
    source: "Manga DBS T.4 Ch. 23 · Anime DBS Ep. 66",
  },
  {
    id: "pws-zamasu-fusion",
    rank: 21,
    sagaId: "goku-black",
    name: "Zamasu Fusionné",
    formLabel: "Fusion Potara Goku Black × Zamasu",
    wikiSlug: "zamasu-fusionne",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0704_ZamasMD_704.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Allie la puissance divine de Goku Black à l'immortalité absolue de Zamasu. Résiste à Goku SSJ Blue Parfait et nécessite l'intervention finale de Zen'ō du Futur.",
    source: "Manga DBS T.4-T.5 (Ch. 22-26)",
  },
  {
    id: "pws-goku-black-rose",
    rank: 22,
    sagaId: "goku-black",
    name: "Goku Black",
    formLabel: "Super Saiyan Rosé",
    wikiSlug: "son-goku-black",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1028280_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Version divine du Super Saiyan Blue née de l'âme d'un Kaio Shin dans le corps de Goku. Domine Vegeta Super Saiyan Blue lors de leur premier affrontement dans le futur.",
    source: "Manga DBS T.3-T.4 (Ch. 19-22)",
  },

  // ── 5. SAGA DRAGON BALL DAIMA (ROYAUME DES DÉMONS) ──
  {
    id: "pws-goku-ssj4-daima",
    rank: 23,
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
    rank: 24,
    sagaId: "daima",
    name: "Roi Gomah (Troisième Œil)",
    formLabel: "Roi Suprême des Démons · Evil Third Eye",
    wikiSlug: "son-goku",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032310_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Amplifié par le Troisième Œil Démoniaque avec une endurance quasi infinie et une croissance continue. Repousse Vegeta SSJ3 et Goku SSJ4 jusqu'au retrait physique de l'œil.",
    source: "Dragon Ball Daima (Ep. 17-20)",
  },
  {
    id: "pws-vegeta-ssj3-daima",
    rank: 25,
    sagaId: "daima",
    name: "Vegeta Super Saiyan 3 (Daima)",
    formLabel: "« Ultra Vegeta 1 » · Forme adulte & mini",
    wikiSlug: "vegeta",
    variantHint: "SSJ3",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032580_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Vainc aisément le Tamagami Numéro Deux en forme mini puis domine nettement le Roi Gomah sous forme adulte avant que le Troisième Œil ne régénère ce dernier.",
    source: "Dragon Ball Daima (Ep. 12, Ep. 19)",
  },
  {
    id: "pws-majin-duu",
    rank: 26,
    sagaId: "daima",
    name: "Majin Duu",
    formLabel: "Création de Marba & Dr. Arinsu",
    wikiSlug: "super-buu",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0671_Doo_671.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Dépasse nettement son frère Majin Kuu et surclasse le Tamagami Numéro Un après un regain d'énergie, démontrant une puissance proche d'un Super Saiyan 3.",
    source: "Dragon Ball Daima (Ep. 11-18)",
  },
  {
    id: "pws-tamagami-1",
    rank: 27,
    sagaId: "daima",
    name: "Tamagami Numéro Un",
    formLabel: "Gardien de la Dragon Ball du Premier Monde",
    wikiSlug: "tamagami-numero-un",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0723_Tamagami1_723.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    justification:
      "Le plus puissant des trois gardiens créés par Neva, capable de surclasser Dabra et de résister à Majin Duu avant que ce dernier ne débloque sa pleine puissance.",
    source: "Dragon Ball Daima (Ep. 11-12)",
  },

  // ── 6. SAGA MAJIN BUU (MANGA ORIGINAL · TOMES 36-42) ──
  {
    id: "pws-vegetto-ssj",
    rank: 28,
    sagaId: "majin-buu",
    name: "Vegetto (Super Saiyan)",
    formLabel: "Fusion Potara · Sommet du manga original",
    wikiSlug: "vegetto",
    variantHint: "Super Saiyan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0717_VegitoSV_717.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Indiscutable n°1 des 42 tomes du manga original. Humilie Super Buu (Gohan absorbé) sans jamais combattre sérieusement afin de se faire absorber pour sauver ses proches.",
    source: "Manga Dragon Ball T.42 Ch. 503-506 · Super Exciting Guide",
  },
  {
    id: "pws-gohan-ultime",
    rank: 29,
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
      "Personnage non-fusionné le plus puissant du manga original. Surclasse totalement Super Buu de base, que Goku lui-même reconnaît ne pas pouvoir vaincre seul.",
    source: "Manga Dragon Ball T.41 Ch. 496-498",
  },
  {
    id: "pws-super-buu",
    rank: 30,
    sagaId: "majin-buu",
    name: "Super Buu",
    formLabel: "Forme maléfique (Base · Gotenks · Gohan absorbés)",
    wikiSlug: "super-buu",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1026430_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Avec Gohan absorbé (Buuhan), c'est l'antagoniste le plus puissant du manga original. Même sous sa forme de base, Goku prévient Vegeta qu'ils n'ont aucune chance face à lui sans fusion.",
    source: "Manga Dragon Ball T.41-T.42 (Ch. 485-506)",
  },
  {
    id: "pws-gotenks-ssj3",
    rank: 31,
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
      "Fait jeu égal avec Super Buu et prend même l'avantage physique juste avant que la limite de temps de la fusion ne l'interrompe.",
    source: "Manga Dragon Ball T.41 Ch. 493-496",
  },
  {
    id: "pws-goku-ssj3",
    rank: 32,
    sagaId: "majin-buu",
    name: "Son Goku Super Saiyan 3",
    formLabel: "Saga Majin Buu · Tome 40-42",
    wikiSlug: "son-goku",
    variantHint: "SSJ3",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034200_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Rivalise avec Kid Buu et estime pouvoir le détruire à pleine puissance, mais le corps vivant de Goku ne supporte pas la dépense d'énergie colossale du SSJ3.",
    source: "Manga Dragon Ball T.40 Ch. 474 · T.42 Ch. 509-513",
  },
  {
    id: "pws-kid-buu",
    rank: 33,
    sagaId: "majin-buu",
    name: "Kid Buu (Majin Buu Pur)",
    formLabel: "Forme originelle · Mal absolu",
    wikiSlug: "kid-buu-majin-buu-pur",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034150_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Plus imprévisible et destructeur que Super Buu (et doté d'une régénération incessante), mais inférieur en puissance brute à Super Buu et Gohan Ultime. Vaincu par le Genkidama universel.",
    source: "Manga Dragon Ball T.42 Ch. 508-516",
  },

  // ── 7. SAGA CYBORGS & CELL (MANGA ORIGINAL · TOMES 28-35) ──
  {
    id: "pws-gohan-ssj2",
    rank: 34,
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
      "Premier guerrier à franchir le mur du Super Saiyan. Surclasse aisément Cell Parfait et les Cell Jr., puis désintègre Super Perfect Cell malgré un bras blessé.",
    source: "Manga Dragon Ball T.34-T.35 (Ch. 408-416)",
  },
  {
    id: "pws-perfect-cell",
    rank: 35,
    sagaId: "cell",
    name: "Perfect Cell",
    formLabel: "Forme Parfaite & Super Parfait (Zenkai)",
    wikiSlug: "cell",
    variantHint: "Parfait",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034120_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    justification:
      "Domine Goku SSJ Maîtrisé, puis revient après son autodestruction avec un Zenkai lui donnant assez d'énergie pour déclarer pouvoir détruire tout le système solaire.",
    source: "Manga Dragon Ball T.33-T.35 (Ch. 398-415)",
  },
  {
    id: "pws-piccolo-kami",
    rank: 36,
    sagaId: "cell",
    name: "Piccolo (Fusion avec Kami)",
    formLabel: "Namek sans nom · Saga Cyborgs",
    wikiSlug: "piccolo",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1025590_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Sa réunification avec le Tout-Puissant le hisse brièvement au-dessus de tous les Super Saiyans du moment, faisant jeu égal avec C-17 avant l'apparition de Cell Semi-Parfait.",
    source: "Manga Dragon Ball T.30-T.31 (Ch. 360-368)",
  },
  {
    id: "pws-c17",
    rank: 37,
    sagaId: "cell",
    name: "C-17",
    formLabel: "Cyborg à énergie infinie · Dr. Gero",
    wikiSlug: "android-17",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032090_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    justification:
      "Surclasse les Super Saiyans du début de l'arc Cyborgs et rivalise à armes égales avec Piccolo fusionné grâce à son endurance inépuisable.",
    source: "Manga Dragon Ball T.30-T.31 (Ch. 354-368)",
  },

  // ── 8. SAGA NAMEK & FREEZER (MANGA ORIGINAL · TOMES 21-27) ──
  {
    id: "pws-goku-ssj-namek",
    rank: 38,
    sagaId: "namek",
    name: "Son Goku Super Saiyan",
    formLabel: "Éveil sur Namek · Tome 27",
    wikiSlug: "son-goku",
    variantHint: "Namek",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0680_GokuSS1_680.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "150 000 000 (Daizenshuu 7)",
    justification:
      "Multiplicateur ×50 officiel sur sa base de 3 000 000. Domine Freezer à 100 % et clôt l'ère des puissances chiffrées officielles du manga.",
    source: "Manga DB T.27 Ch. 317-327 · Daizenshuu 7 p. 83 · SEG",
  },
  {
    id: "pws-freezer-100",
    rank: 39,
    sagaId: "namek",
    name: "Freezer (100 % Forme Finale)",
    formLabel: "Empereur de l'Univers · Namek",
    wikiSlug: "freezer",
    variantHint: "100%",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1022750_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "120 000 000 (Daizenshuu 7)",
    justification:
      "Tyran galactique incontesté avant l'éveil du Super Saiyan. Sa pleine puissance à 100 % rivalise brièvement avec Goku SSJ avant de chuter rapidement par manque d'endurance.",
    source: "Manga DB T.27 Ch. 322-326 · Daizenshuu 7 p. 83",
  },

  // ── 9. SAGA SAIYAN (MANGA ORIGINAL · TOMES 17-20) ──
  {
    id: "pws-vegeta-saiyan",
    rank: 40,
    sagaId: "saiyan",
    name: "Vegeta (Saga Saiyan)",
    formLabel: "Prince des Saiyans · Arrivée sur Terre",
    wikiSlug: "vegeta",
    variantHint: "Saiyan",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0678_Vegeta_678.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "18 000 (Base) · ×10 en Oozaru",
    justification:
      "Guerrier d'élite dominant Goku en base. Même après le Kamehameha Kaioken ×4, sa transformation en Oozaru (Gorille Géant) décuple sa force et brise Goku.",
    source: "Manga DB T.19-T.20 (Ch. 228-237) · Daizenshuu 7",
  },
  {
    id: "pws-goku-kaioken",
    rank: 41,
    sagaId: "saiyan",
    name: "Son Goku (Kaioken)",
    formLabel: "Entraînement de Kaio du Nord",
    wikiSlug: "son-goku",
    variantHint: "Kaioken",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1014370_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    curated: true,
    officialPowerNote: "8 000+ (Base) · 24 000 (×3) · 32 000 (×4)",
    justification:
      "Neutralise Nappa en un éclair puis repousse le Canon Garric de Vegeta au prix de son corps grâce au Kaioken ×3 et ×4.",
    source: "Manga DB T.19 Ch. 224-231 · Daizenshuu 7",
  },
  {
    id: "pws-nappa",
    rank: 42,
    sagaId: "saiyan",
    name: "Nappa",
    formLabel: "Général Saiyan · Invasion de la Terre",
    wikiSlug: "nappa",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1024080_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    officialPowerNote: "4 000 (Daizenshuu 7)",
    justification:
      "Écrase à lui seul Ten Shin Han, Chaozu, Piccolo et Gohan grâce à sa robustesse exceptionnelle, avant d'être surclassé par Goku fraîchement revenu de chez Kaio.",
    source: "Manga DB T.18-T.19 (Ch. 214-227) · Daizenshuu 7",
  },
  {
    id: "pws-raditz",
    rank: 43,
    sagaId: "saiyan",
    name: "Raditz",
    formLabel: "Frère aîné de Goku · Scouter",
    wikiSlug: "raditz",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1024060_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    officialPowerNote: "1 500 (Daizenshuu 7)",
    justification:
      "Premier Saiyan à révéler les origines de Goku. Surclasse aisément Goku (416) et Piccolo (408) réunis, ne tombant que sous le Makankosappo après le sacrifice de Goku.",
    source: "Manga DB T.17 Ch. 195-204 · Daizenshuu 7",
  },

  // ── 10. DRAGON BALL CLASSIQUE (MANGA ORIGINAL · TOMES 1-16) ──
  {
    id: "pws-piccolo-daimao",
    rank: 44,
    sagaId: "db-classique",
    name: "Piccolo Daimaō (Jeune)",
    formLabel: "Roi Démon · Jeunesse retrouvée",
    wikiSlug: "roi-demon-piccolo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0673_PiccoloKing_673.webp",
    tempGameArtLabel: "DB Legends",
    curated: true,
    officialPowerNote: "260 (Daizenshuu 7)",
    justification:
      "Premier antagoniste d'envergure mondiale dans Dragon Ball, capable de raser une capitale d'un seul geste. Vaincu par Son Goku après l'éveil de la Chōshinsui.",
    source: "Manga DB T.13-T.14 (Ch. 151-161) · Daizenshuu 7 p. 82",
  },
  {
    id: "pws-roshi",
    rank: 45,
    sagaId: "db-classique",
    name: "Tortue Géniale / Jackie Chun",
    formLabel: "Maître de l'École de la Tortue · 21e-22e Tenkaichi",
    wikiSlug: "tortue-geniale",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1029140_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    curated: true,
    officialPowerNote: "139 (Scouter de Bulma · Tome 18)",
    justification:
      "Référence fondatrice des arts martiaux terriens. Détruit la Lune au 21e Tenkaichi Budōkai en forme Max Power et démontre encore une maîtrise martiale remarquable dans DBS.",
    source: "Manga DB T.5 Ch. 51 · T.18 Ch. 209 · Manga DBS Ch. 39",
  },
  // ── 11. SDBH & XENOVERSE ──
  {
    id: "pws-goku-cc",
    rank: 46,
    sagaId: "sdbh-xenoverse",
    name: "Son Goku CC (Capsule Corp)",
    formLabel: "Ultra Instinct Maîtrisé · Univers Arbre",
    wikiSlug: "son-goku-cc",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Version Super Dragon Ball Heroes de Goku ayant absorbé l'énergie de l'Arbre de l'Univers. Surclasse Fu Roi des Ténèbres et rivalise avec les menaces multiverselles de SDBH.",
    source: "Super Dragon Ball Heroes (Big Bang Mission / Ultra God Mission)",
  },
  {
    id: "pws-goku-xeno",
    rank: 47,
    sagaId: "sdbh-xenoverse",
    name: "Son Goku Xeno",
    formLabel: "Super Saiyan 4 Limit Breaker · Patrouille du Temps",
    wikiSlug: "son-goku-xeno",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Agent d'élite de la Patrouille du Temps maîtrisant le Super Saiyan 4 Limit Breaker, capable de tenir tête aux dieux démons et aux anomalies temporelles de SDBH / Xenoverse.",
    source: "Super Dragon Ball Heroes · Dragon Ball Xenoverse",
  },
  {
    id: "pws-broly-xeno",
    rank: 48,
    sagaId: "sdbh-xenoverse",
    name: "Broly (Xeno)",
    formLabel: "Super Saiyan 4 Limit Breaker",
    wikiSlug: "broly-xeno",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Évolution extrême de Broly dans SDBH, forçant l'intervention conjointe de Vegetto Blue et Vegetto Xeno SSJ4 Limit Breaker.",
    source: "Super Dragon Ball Heroes (Big Bang Mission)",
  },

  // ── 12. DRAGON BALL GT ──
  {
    id: "pws-gogeta-ssj4-gt",
    rank: 49,
    sagaId: "dbgt",
    name: "Gogeta Super Saiyan 4",
    formLabel: "Fusion Métamol · Dragon Ball GT",
    wikiSlug: "gogeta-dbz-gt",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Sommet absolu de Dragon Ball GT. Domine et ridiculise Oméga Shenron (les 7 Dragon Balls absorbées) sans combattre sérieusement jusqu'à la fin prématurée de la fusion.",
    source: "Dragon Ball GT (Ep. 60)",
  },
  {
    id: "pws-super-c17",
    rank: 50,
    sagaId: "dbgt",
    name: "Super C-17",
    formLabel: "Fusion C-17 × Hell Fighter 17",
    wikiSlug: "super-c-17",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Absorbe le Ki des attaques adverses dont le Kamehameha ×10 de Goku SSJ4. Vaincu uniquement grâce à la diversion de C-18 et au Poing du Dragon de Goku.",
    source: "Dragon Ball GT (Ep. 44-47)",
  },
  {
    id: "pws-baby-vegeta",
    rank: 51,
    sagaId: "dbgt",
    name: "Baby Vegeta",
    formLabel: "Super Baby 2 & Oozaru Doré",
    wikiSlug: "baby-vegeta",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Parasite Tsuful ayant pris possession du corps de Vegeta. Surclasse Goku SSJ3 et pousse ce dernier à éveiller le Super Saiyan 4 avant de riposter en Oozaru Doré.",
    source: "Dragon Ball GT (Ep. 29-39)",
  },

  // ── 13. FILMS DBZ & OAV ──
  {
    id: "pws-broly-dbz",
    rank: 52,
    sagaId: "films-dbz",
    name: "Broly (DBZ)",
    formLabel: "Super Saiyan Légendaire · Films 8 & 10",
    wikiSlug: "broly-dbz",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    curated: true,
    justification:
      "Force brute légendaire qui écrase Goku, Vegeta, Gohan, Trunks et Piccolo réunis dans le Film 8, puis revient encore plus fort face à Gohan adulte dans le Film 10.",
    source: "Films DBZ n°8 (Broly le Super Guerrier) & n°10 (Rivaux Dangereux)",
  },
] as const;

/** Maps a bot.db_sagas slug + series to one of the Consensus Saga strata */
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
  if (["black-frieza", "super-hero", "granolah", "broly"].includes(s)) return "granola-super-hero";
  if (["moro", "galactic-patrol", "tournament-of-power", "champa", "god", "golden-frieza"].includes(s))
    return "tdp-moro";
  if (s === "future-trunks") return "goku-black";
  if (s === "daima" || ser === "DB_DAIMA") return "daima";
  if (["buu", "great-saiyaman", "oav2008"].includes(s)) return "majin-buu";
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
  if (ser === "DBS_MANGA" || ser === "DBS_MOVIE") return "granola-super-hero";
  if (ser === "DBS") return "tdp-moro";
  return "hors-serie";
}

/** Infers the most accurate Saga stratum for a standalone Wiki character without saga variants */
function inferSagaForCharacter(row: {
  slug: string;
  name: string;
  race: string | null;
  affiliation: string | null;
  description: string | null;
}): PowerConsensusSagaId {
  const hay = `${row.slug} ${row.name} ${row.race ?? ""} ${row.affiliation ?? ""}`.toLowerCase();

  if (
    /\b(xeno|cc|heroes|sdbh|xenoverse|jump-force|demigra|towa|mira|fu|cumber|hearts|chronoa|karoly|aen|mechikabura|shroom|salsa|putine|gravy|lagss|oren|kamin|crimson-masked)\b/.test(
      hay,
    )
  ) {
    return "sdbh-xenoverse";
  }
  if (
    /\b(janemba|cooler|bojack|tapion|hirudegarn|slug|turles|thalès|thales|garlick|broly-dbz|android-13|android-14|android-15|c-13|bio-broly|wheelo|dr-willow|hatchiyack|pikkon|paikuhan)\b/.test(
      hay,
    )
  ) {
    return "films-dbz";
  }
  if (/\b(gt|baby|omega|li-shenron|syn-shenron|nova-shenron|eis-shenron|super-c-17|giru|riildo|majuub|uub-gt)\b/.test(hay)) {
    return "dbgt";
  }
  if (
    /\b(zeno|daishinkan|grand-pretre|ange|angel|whis|vados|marcarita|cus|awamo|sour|camparri|cognac|korn|mojito|martinu|beerus|champa|belmod|quitela|liquii?r|iwan|heles|mosco|arack|sidra|rumsshi|geene|kaio|kaioshin|dieu de la destruction|divinit)\b/.test(
      hay,
    )
  ) {
    return "divin";
  }
  if (/\b(daima|tamagami|gomah|arinsu|glorio|panzy|degasu|neva|majin-kuu|majin-duu|hybis)\b/.test(hay)) {
    return "daima";
  }
  if (/\b(granola|gas|elec|maki|oil|heater|gamma|hedo|magenta|carmine|cell-max|piccolo-orange|cheelai|lemo|paragus|broly-dbs|gogeta-dbs)\b/.test(hay)) {
    return "granola-super-hero";
  }
  if (/\b(moro|merus|saganbo|seven-three|7-3|jiren|toppo|dyspo|pride troopers|univers 11|univers 6|univers 2|univers 3|univers 4|univers 9|univers 10|hit|cabba|caulifla|kale|kafla|frost|botamo|magetta|ribrianne|bergamo|basil|lavender|anilaza|golden-freezer|sorbet|tagoma|shisami)\b/.test(hay)) {
    return "tdp-moro";
  }
  if (/\b(zamasu|goku-black|gowasu|mai-futur|trunks-du-futur)\b/.test(hay)) {
    return "goku-black";
  }
  if (/\b(buu|boo|babidi|bibidi|dabra|dabura|spopovitch|yamu|pui-pui|yakon|gotenks|vegetto|videl|mr-satan|hercule|uub|kibito|shin|great-saiyaman|pan|bra)\b/.test(hay)) {
    return "majin-buu";
  }
  if (/\b(cell|android|cyborg|c-16|c-17|c-18|c-19|c-20|gero|trunks-futur)\b/.test(hay)) {
    return "cell";
  }
  if (/\b(namek|freezer|frieza|ginyu|recoome|burter|jeice|guldo|zarbon|dodoria|cui|kiwi|nail|dende|guru|mouri|appule)\b/.test(hay)) {
    return "namek";
  }
  if (/\b(saiyan|bardock|raditz|nappa|saibaman|roi-vegeta|tarble|toma|fasha|shugesh|borgos)\b/.test(hay)) {
    return "saiyan";
  }
  if (
    /\b(pilaf|shu|mai|ruban rouge|red ribbon|tao-pai-pai|general-blue|commander-red|colonel|mercenary|tambourine|cymbal|drum|piano|roi-demon-piccolo|tortue-geniale|jackie-chun|yamcha|plume|oolong|bulma|krilin|krillin|ten-shin-han|chaozu|yajirobe|karin|popo|kami|chichi|gyumao|nam|giran|bacterian|ranfan|baba|akkuman|mira|upah|bora|launch|arale|senbei)\b/.test(
      hay,
    )
  ) {
    return "db-classique";
  }
  return "hors-serie";
}

interface WikiCharRow {
  id: number;
  slug: string;
  name: string;
  race: string | null;
  affiliation: string | null;
  ki: string | null;
  max_ki: string | null;
  image: string | null;
  description: string | null;
}

interface WikiVariantJoinedRow {
  id: number;
  character_id: number;
  slug: string | null;
  label: string;
  display_name: string | null;
  form: string | null;
  image: string | null;
  power_level: string | null;
  ki: string | null;
  max_ki: string | null;
  summary: string | null;
  saga_slug: string | null;
  saga_name: string | null;
  saga_series: string | null;
  saga_order: number | null;
  sort_order: number | null;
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
      if (typeof ov.name === "string" && ov.name.trim()) cleaned.name = ov.name.trim().slice(0, 120);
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
      if (Object.keys(cleaned).length > 0) cleanEntryOverrides[id] = cleaned;
    }
  }

  const cleanSagaMetaOverrides: Partial<Record<PowerConsensusSagaId, PowerConsensusSagaMetaOverride>> =
    {};
  if (config.sagaMetaOverrides && typeof config.sagaMetaOverrides === "object") {
    for (const [id, ov] of Object.entries(config.sagaMetaOverrides)) {
      if (!VALID_SAGA_IDS.has(id as PowerConsensusSagaId) || !ov || typeof ov !== "object") continue;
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
        justification: (ce.justification ?? "").trim().slice(0, 500) || "Entrée ajoutée par l'administrateur.",
        source: (ce.source ?? "").trim().slice(0, 180) || "Consensus DBFR",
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

interface MatchedTempArt {
  url: string;
  origin: "dokkan" | "legends";
  label: "Dokkan Battle" | "DB Legends";
}

/**
 * Matches a character + specific transformation/form against 100%-verified official
 * Dokkan Battle & DB Legends artworks (used ONLY temporarily when no custom Wiki form
 * portrait exists yet, and ONLY when both character and exact form match).
 */
function matchVerifiedTempGameArt(charName: string, formLabel: string): MatchedTempArt | null {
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

  // Son Goku forms (excluding Goku Black / Xeno / CC)
  if (/\bgoku\b/.test(c) && !/black|xeno|cc/.test(c)) {
    if (/ultra instinct|mui|\bui\b/.test(f)) return d("1020310");
    if (/ssj4|super saiyan 4/.test(f) && /daima/.test(full)) return d("1032550");
    if (/ssj4|super saiyan 4/.test(f)) return d("1009430");
    if (/blue|ssjb|ssgss/.test(f)) return d("1008630");
    if (/god|divin|ssjg/.test(f)) return d("1034460");
    if (/ssj3|super saiyan 3/.test(f)) return d("1034200");
    if (/ssj2|super saiyan 2/.test(f)) return d("1023460");
    if (/super saiyan|\bssj\b|ss1/.test(f)) return l("BChaIco_0680_GokuSS1_680.webp");
    if (/kaioken|kaïoken/.test(f)) return d("1014370");
  }

  // Vegeta forms (excluding Baby Vegeta)
  if (/\bvegeta\b/.test(c) && !/baby/.test(c)) {
    if (/blue.*(évolué|evolue|evolved)|ssjbe/.test(f)) return d("1030570");
    if (/blue|ssjb|ssgss/.test(f)) return d("1009590");
    if (/god|divin|ssjg/.test(f)) return d("1016050");
    if (/ssj4|super saiyan 4/.test(f)) return d("1009830");
    if (/ssj3|super saiyan 3/.test(f)) return d("1032580");
    if (/majin/.test(full)) return d("1023980");
    if (/super saiyan|\bssj\b|super vegeta/.test(f)) return d("1017960");
    if (/saiyan/.test(f)) return l("BChaIco_0678_Vegeta_678.webp");
  }

  // Son Gohan forms
  if (/\bgohan\b/.test(c) && !/black|baby|grand-p/.test(c)) {
    if (/beast/.test(f)) return d("1034340");
    if (/ultime|ultimate|mystic|potentiel/.test(f)) return d("1025560");
    if (/ssj2|super saiyan 2/.test(f)) return d("1032650");
  }

  // Fusions
  if (/\bgogeta\b/.test(c)) {
    if (/blue|ssjb|ssgss/.test(f)) return l("BChaIco_0729_GogetaSSGSS_729.webp");
    if (/ssj4|super saiyan 4/.test(f)) return d("1020990");
    if (/super saiyan|\bssj\b|super gogeta/.test(f)) return d("1005280");
  }
  if (/\bvegetto\b|\bvegito\b/.test(c)) {
    if (/blue|ssjb|ssgss/.test(f)) return d("1009330");
    if (/super saiyan|\bssj\b|super vegetto/.test(f)) return l("BChaIco_0717_VegitoSV_717.webp");
  }
  if (/\bgotenks\b/.test(c) && /ssj3|super saiyan 3/.test(f)) {
    return l("BChaIco_0639_GotenksSS3_639.webp");
  }

  // Freezer / Frieza
  if (/freezer|frieza/.test(c)) {
    if (/golden/.test(full)) return d("1024510");
    if (/100%|full power|pleine puissance/.test(f)) return d("1022750");
  }

  // Buu
  if (/\bbuu\b|\bboo\b/.test(c)) {
    if (/gohan|buuhan/.test(full)) return d("1008090");
    if (/gotenks|buutenks/.test(full)) return d("1012000");
    if (/kid|pur/.test(full)) return d("1034150");
    if (/super buu|super boo/.test(full)) return d("1026430");
    if (/gros|fat|bon|good/.test(full)) return d("1032660");
  }

  // Cell
  if (/\bcell\b/.test(c) && !/max|jr|junior/.test(c)) {
    if (/parfait|perfect/.test(f)) return d("1034120");
  }

  // Other iconic forms
  if (/goku black/.test(c) && /rosé|rose/.test(f)) return d("1028280");
  if (/zamasu/.test(c) && /fusion/.test(full)) return l("BChaIco_0704_ZamasMD_704.webp");
  if (/trunks/.test(c) && /super saiyan|\bssj\b/.test(f)) return d("1034590");
  if (/toppo/.test(c) && /dieu|destruction|god/.test(f)) return l("BChaIco_0739_ToppoGod_739.webp");
  if (/kefla|kafla/.test(c) && /ssj2|super saiyan 2/.test(f)) return l("BChaIco_0696_KeflaSS2_696.webp");
  if (/jiren/.test(c) && /pleine puissance|full power/.test(f)) return l("BChaIco_0683_JirenFP_683.webp");
  if (/broly/.test(c) && /dbs|super/.test(full)) return l("BChaIco_0519_BrolyBSS1MAX_519.webp");
  if (/broly/.test(c) && /légendaire|legendaire|dbz/.test(full)) return d("1010440");
  if (/gomah/.test(c)) return d("1032310");
  if (/janemba/.test(c)) return d("1005050");
  if (/cooler/.test(c) && /finale|final/.test(f)) return d("1024830");
  if (/omega|li shenron/.test(c)) return d("1008710");
  if (/baby/.test(c) && /vegeta/.test(c)) return d("1006520");
  if (/super c-17|super 17/.test(c)) return d("1022090");
  if (/bojack|boujack/.test(c)) return d("1010460");
  if (/dabra|dabura/.test(c)) return d("1033010");
  if (/ginyu/.test(c)) return d("1023770");
  if (/bardock/.test(c)) return d("1019140");
  if (/c-18|android.?18/.test(c)) return d("1027160");
  if (/c-16|android.?16/.test(c)) return d("1032070");
  if (/piccolo/.test(c) && /orange|potentiel/.test(full)) return l("BChaIco_0551_PiccoloSHAP_551.webp");

  return null;
}

/**
 * Loads ALL curated Consensus anchors + EVERY visible Wiki character (`bot.db_characters`)
 * + EVERY visible Wiki transformation/form (`bot.db_transformations`)
 * + EVERY Wiki saga version (`bot.db_character_variants`), applies verified temporary
 * Dokkan/Legends artworks for forms without custom Wiki form portraits, applies any saved
 * admin ordering/overrides, and returns the complete Saga-ordered & General-ranked payload.
 */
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
        .orderBy(asc(botCharacterVariants.characterId), asc(botCharacterVariants.sortOrder), asc(botCharacterVariants.id)),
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

  // 1. Resolve the 52 hand-curated sourced consensus anchors first
  for (const entry of POWER_CONSENSUS_ENTRIES) {
    const wikiChar = charBySlug.get(entry.wikiSlug);
    const wikiBaseImg = wikiChar?.image
      ? assetUrl(wikiChar.image)
      : wikiChar?.portraitXv2
        ? assetUrl(wikiChar.portraitXv2)
        : null;

    coveredCuratedKeys.add(`${entry.wikiSlug}::${entry.name.toLowerCase()}`);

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

    if (matchedVariantImg) {
      resolved.push({
        ...entry,
        imageUrl: matchedVariantImg,
        fallbackImageUrl: hasGameArt ? entry.tempGameArtUrl : wikiBaseImg,
        imageOrigin: "wiki",
        wikiTitle: wikiChar?.name ?? null,
      });
    } else if (entry.preferTempGameArt && hasGameArt) {
      resolved.push({
        ...entry,
        imageUrl: entry.tempGameArtUrl,
        fallbackImageUrl: wikiBaseImg,
        imageOrigin: gameOrigin,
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

  // 2. Append EVERY Wiki character transformation/form (bot.db_transformations) as its own entry
  for (const t of transfoRows) {
    if (!t.characterId) continue;
    const parent = charById.get(t.characterId);
    if (!parent || !parent.slug) continue;

    // Infer saga from transformation name or parent's debut saga
    const tLower = `${parent.name} ${t.name}`.toLowerCase();
    let sagaId: PowerConsensusSagaId;
    if (/xeno|cc|limit breaker|hearts|cumber|demigra|fu/.test(tLower)) {
      sagaId = "sdbh-xenoverse";
    } else if (/beast|orange|ultra ego|black freezer|black frieza/.test(tLower)) {
      sagaId = "granola-super-hero";
    } else if (/ultra instinct|blue evolved|ssjbe|golden/.test(tLower)) {
      sagaId = "tdp-moro";
    } else if (/rosé|rose/.test(tLower)) {
      sagaId = "goku-black";
    } else if (/daima/.test(tLower)) {
      sagaId = "daima";
    } else if (/ssj4|super saiyan 4|baby|omega|super c-17/.test(tLower)) {
      sagaId = "dbgt";
    } else if (/ssj3|super saiyan 3|ultime|ultimate|majin|buuhan|buutenks/.test(tLower)) {
      sagaId = "majin-buu";
    } else if (/ssj2|super saiyan 2|parfait|perfect|semi-parfait/.test(tLower)) {
      sagaId = "cell";
    } else if (/super saiyan|\bssj\b|100%|forme finale|forme 2|forme 3/.test(tLower)) {
      sagaId = "namek";
    } else if (/kaioken|oozaru|gorille/.test(tLower)) {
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

    const transfoImg = t.image ? assetUrl(t.image) : null;
    const parentImg = parent.image
      ? assetUrl(parent.image)
      : parent.portraitXv2
        ? assetUrl(parent.portraitXv2)
        : null;
    const tempArt = !transfoImg ? matchVerifiedTempGameArt(parent.name, t.name) : null;
    const powerNote = t.ki?.trim() && t.ki.trim() !== "0" ? t.ki.trim() : undefined;

    resolved.push({
      id: `wiki-transfo-${t.id}`,
      rank: nextRank++,
      sagaId,
      name: `${parent.name} (${t.name})`,
      formLabel: `Forme · ${t.name}`,
      wikiSlug: parent.slug,
      tempGameArtUrl: tempArt?.url ?? "",
      tempGameArtLabel: tempArt?.label ?? null,
      officialPowerNote: powerNote,
      justification: `Transformation ${t.name} de ${parent.name}, référencée sur la fiche personnage du Wiki Dragon Ball FR.`,
      source: "Wiki DBFR · Transformations",
      curated: false,
      isVariant: true,
      imageUrl: transfoImg ?? tempArt?.url ?? parentImg,
      fallbackImageUrl: parentImg,
      imageOrigin: transfoImg ? "wiki" : tempArt ? tempArt.origin : parentImg ? "wiki" : "none",
      wikiTitle: parent.name,
    });
  }

  // 3. Append EVERY Wiki character saga version (bot.db_character_variants)
  for (const v of varRows) {
    if (coveredVariantIds.has(v.id)) continue;
    const parent = charById.get(v.characterId);
    if (!parent || !parent.slug) continue;

    const sagaId = mapDbSagaToConsensusSaga(v.sagaSlug, v.sagaSeries);
    const varImg = v.image ? assetUrl(v.image) : null;
    const parentImg = parent.image
      ? assetUrl(parent.image)
      : parent.portraitXv2
        ? assetUrl(parent.portraitXv2)
        : null;
    const formStr = v.form?.trim() ? `${v.label} · ${v.form.trim()}` : v.label;
    const tempArt = !varImg ? matchVerifiedTempGameArt(parent.name, formStr) : null;
    const powerNote =
      v.powerLevel?.trim() || v.maxKi?.trim() || v.ki?.trim() || undefined;
    const cleanSummary =
      v.summary?.trim() ||
      `Version ${v.label} de ${parent.name}${v.sagaName ? ` durant ${v.sagaName}` : ""}.`;

    resolved.push({
      id: `wiki-var-${v.id}`,
      rank: nextRank++,
      sagaId,
      name: v.displayName?.trim() || parent.name,
      formLabel: formStr,
      wikiSlug: parent.slug,
      tempGameArtUrl: tempArt?.url ?? "",
      tempGameArtLabel: tempArt?.label ?? null,
      officialPowerNote: powerNote && powerNote !== "0" ? powerNote : undefined,
      justification:
        cleanSummary.length > 220 ? `${cleanSummary.slice(0, 217)}...` : cleanSummary,
      source: v.sagaName ? `Wiki DBFR · ${v.sagaName}` : "Wiki Personnages DBFR",
      curated: false,
      isVariant: true,
      imageUrl: varImg ?? tempArt?.url ?? parentImg,
      fallbackImageUrl: parentImg,
      imageOrigin: varImg ? "wiki" : tempArt ? tempArt.origin : parentImg ? "wiki" : "none",
      wikiTitle: parent.name,
    });
  }

  // 4. Append EVERY visible Wiki character (bot.db_characters) so NO character with a sheet is missing
  for (const c of charRows) {
    if (!c.slug) continue;
    if (coveredCuratedKeys.has(`${c.slug}::${c.name.toLowerCase()}`)) continue;

    const debutSaga = c.debutSagaId ? sagaById.get(c.debutSagaId) : undefined;
    const sagaId = debutSaga
      ? mapDbSagaToConsensusSaga(debutSaga.slug, debutSaga.series)
      : inferSagaForCharacter({
          slug: c.slug,
          name: c.name,
          race: c.race,
          affiliation: c.affiliation,
          description: c.description,
        });

    const img = c.image ? assetUrl(c.image) : c.portraitXv2 ? assetUrl(c.portraitXv2) : null;
    const tempArt = !img ? matchVerifiedTempGameArt(c.name, c.race ?? "") : null;
    const powerNote = c.maxKi?.trim() || c.ki?.trim() || undefined;
    const desc =
      c.description?.trim() ||
      [c.race, c.affiliation].filter(Boolean).join(" · ") ||
      "Personnage référencé dans l'encyclopédie Dragon Ball FR.";

    resolved.push({
      id: `wiki-char-${c.slug}`,
      rank: nextRank++,
      sagaId,
      name: c.name,
      formLabel: debutSaga?.name ? `Base · ${debutSaga.name}` : c.race?.trim() || "Fiche personnage Wiki",
      wikiSlug: c.slug,
      tempGameArtUrl: tempArt?.url ?? "",
      tempGameArtLabel: tempArt?.label ?? null,
      officialPowerNote: powerNote && powerNote !== "0" ? powerNote : undefined,
      justification: desc.length > 220 ? `${desc.slice(0, 217)}...` : desc,
      source: debutSaga?.name ? `Wiki DBFR · ${debutSaga.name}` : "Wiki Personnages DBFR",
      curated: false,
      isVariant: false,
      imageUrl: img ?? tempArt?.url ?? null,
      fallbackImageUrl: tempArt?.url ?? null,
      imageOrigin: img ? "wiki" : tempArt ? tempArt.origin : "none",
      wikiTitle: c.name,
    });
  }

  // 4. Append Admin custom entries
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

  // 5. Apply saved Admin saga order & per-saga metadata overrides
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

  // 6. Apply per-entry overrides (saga, name, form, power note, justification, source, image, hidden)
  const sagaOverrides = savedConfig?.sagaOverrides ?? {};
  const entryOverrides = savedConfig?.entryOverrides ?? {};
  const entriesWithOverrides = resolved.map((e) => {
    const sagaOv = sagaOverrides[e.id];
    const ov = entryOverrides[e.id];
    const nextSaga =
      ov?.sagaId && VALID_SAGA_IDS.has(ov.sagaId)
        ? ov.sagaId
        : sagaOv && VALID_SAGA_IDS.has(sagaOv)
          ? sagaOv
          : e.sagaId;

    if (!ov) {
      return nextSaga !== e.sagaId ? { ...e, sagaId: nextSaga } : e;
    }

    const nextImg = ov.imageUrl ? ov.imageUrl : e.imageUrl;
    return {
      ...e,
      sagaId: nextSaga,
      name: ov.name ?? e.name,
      formLabel: ov.formLabel ?? e.formLabel,
      officialPowerNote:
        ov.officialPowerNote !== undefined ? ov.officialPowerNote || undefined : e.officialPowerNote,
      justification: ov.justification ?? e.justification,
      source: ov.source ?? e.source,
      wikiSlug: ov.wikiSlug ?? e.wikiSlug,
      imageUrl: nextImg,
      imageOrigin: ov.imageUrl ? ("custom" as const) : e.imageOrigin,
      hidden: ov.hidden ?? false,
    };
  });

  // 7. Compute intelligent canonical default score for every non-curated Wiki character & version
  //    so the ENTIRE roster is coherently ranked from #1 down to civilians inside every Saga.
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

  function computeCanonicalWithinSagaScore(e: ResolvedPowerConsensusEntry): number {
    // Hand-curated anchors always stay at the top of their saga in exact curated rank order
    if (e.curated && !e.isCustom) {
      return 100_000 - e.rank * 100;
    }

    const hay = `${e.wikiSlug} ${e.name} ${e.formLabel}`.toLowerCase();
    let score = 5_000;

    // Transformation / form hierarchy bonus
    if (/ultra instinct|ultra ego|beast|black freezer|black frieza/.test(hay)) score += 3_200;
    else if (/super saiyan blue|ssjb|ssgss|rosé|rose|orange piccolo|god of destruction|dieu de la destruction/.test(hay))
      score += 2_600;
    else if (/super saiyan 4|ssj4|super saiyan god|ssjg|divin|golden/.test(hay)) score += 2_200;
    else if (/super saiyan 3|ssj3|ultime|ultimate|mystic|fusion|vegetto|gogeta|kefla|kafla|gotenks|zamasu fusion|omega|li shenron|super c-17|super 17|janemba|hirudegarn/.test(hay))
      score += 1_800;
    else if (/super saiyan 2|ssj2|super parfait|perfect cell|cell parfait|majin vegeta|dabra|dabura|super buu|kid buu|bojack|broly|cooler/.test(hay))
      score += 1_400;
    else if (/super saiyan|ssj|100%|forme finale|final form|full power|pleine puissance|c-16|c-17|c-18|android-16|android-17|android-18|piccolo.*kami/.test(hay))
      score += 1_050;
    else if (/oozaru|gorille|kaioken|ginyu|recoome|burter|jeice|zarbon|dodoria|nail|c-19|c-20|gero|bardock|slug|thalès|thales/.test(hay))
      score += 700;

    // Major fighter priors (ranks key canon fighters above minor background characters)
    const fighterPriors: [RegExp, number][] = [
      [/\b(zeno|daishinkan|grand-pretre)\b/, 4_000],
      [/\b(whis|vados|marcarita|cus|awamo|sour|camparri|cognac|korn|mojito|martinu|merus|ange)\b/, 3_400],
      [/\b(beerus|champa|belmod|quitela|liquiir|iwan|heles|mosco|arack|sidra|rumsshi|geene)\b/, 3_000],
      [/\b(vegetto|gogeta|goku|vegeta|gohan|broly|jiren|moro|granola|gas|freezer|frieza)\b/, 950],
      [/\b(piccolo|hit|toppo|kefla|kafla|zamasu|goku-black|gamma|cell-max|gomah|tamagami|majin-duu|majin-kuu|gotenks|buu|cell)\b/, 800],
      [/\b(trunks|goten|c-17|c-18|c-16|android-17|android-18|android-16|dabra|dabura|dyspo|cabba|caulifla|kale|frost|baby|omega|uub|majuub|pan)\b/, 620],
      [/\b(krilin|krillin|ten-shin-han|tenshinhan|yamcha|tortue-geniale|roshi|jackie-chun|kami|popo|nappa|raditz|ginyu|recoome|burter|jeice|guldo|zarbon|dodoria|nail|bardock)\b/, 420],
      [/\b(tao-pai-pai|general-blue|tambourine|cymbal|drum|saibaman|chaozu|yajirobe|videl|karin|glorio|arale)\b/, 240],
      [/\b(bulma|chichi|oolong|plume|puar|pilaf|shu|mai|mr-satan|hercule|marron|bra|brief|gyumao|launch|upah|bora|babidi|monaka|panzy|hybis|dend[eé]|cargo)\b/, -1_800],
    ];
    for (const [rx, pts] of fighterPriors) {
      if (rx.test(hay)) {
        score += pts;
        break;
      }
    }

    // Penalize kid/mini/civilian versions slightly relative to adult/combat versions of the same character
    if (/\b(enfant|kid|mini|bébé|bebe|jeune|base|civil)\b/.test(hay) && !/kid buu|buu pur/.test(hay)) {
      score -= 180;
    }

    // Official numeric battle power bonus (log10 scale so 150M > 18000 > 1500 > 260 > 139)
    const num = parseOfficialNumber(e.officialPowerNote);
    if (num > 0) {
      score += Math.round(Math.log10(num + 1) * 140);
    }

    // Variants with dedicated portraits & summaries rank slightly ahead of bare wiki stubs
    if (e.isVariant) score += 120;
    if (e.imageUrl) score += 60;

    return score;
  }

  // 8. Apply saved Admin general ranking order if present; otherwise use Saga order + canonical within-saga score
  const sagaIndexMap = new Map(orderedSagas.map((s, idx) => [s.id, idx]));
  const scoreMap = new Map(
    entriesWithOverrides.map((e) => [e.id, computeCanonicalWithinSagaScore(e)]),
  );

  let finalEntries: ResolvedPowerConsensusEntry[];
  if (savedConfig?.generalOrder && savedConfig.generalOrder.length > 0) {
    const rankPos = new Map(savedConfig.generalOrder.map((id, idx) => [id, idx]));
    finalEntries = [...entriesWithOverrides].sort((a, b) => {
      const pa = rankPos.get(a.id);
      const pb = rankPos.get(b.id);
      if (pa !== undefined && pb !== undefined) return pa - pb;
      if (pa !== undefined) return -1;
      if (pb !== undefined) return 1;
      const sa = sagaIndexMap.get(a.sagaId) ?? 99;
      const sb = sagaIndexMap.get(b.sagaId) ?? 99;
      if (sa !== sb) return sa - sb;
      return (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0);
    });
  } else {
    finalEntries = [...entriesWithOverrides].sort((a, b) => {
      const sa = sagaIndexMap.get(a.sagaId) ?? 99;
      const sb = sagaIndexMap.get(b.sagaId) ?? 99;
      if (sa !== sb) return sa - sb;
      return (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0);
    });
  }

  finalEntries = finalEntries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  return {
    entries: finalEntries,
    sagas: orderedSagas,
    savedConfig,
  };
}
