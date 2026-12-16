// SPDX-License-Identifier: Apache-2.0
/**
 * Client-safe shared types, Tier metadata, Continuity definitions,
 * Feat tags, Official Multipliers, Snapshots, Audit Engine, Scaling Links
 * and Ex-aequo rank computation for Dragon Ball FR Power Scaling (/pws).
 */

import {
  comparePwsTiers,
  deriveCalibratedPwsTierFromLogPower,
  deriveDragonBallPwsTier,
  deriveDragonBallSpeed,
  DRAGON_BALL_COSMOLOGY_LAYERS,
  getPwsSpeedRankIndex,
  getPwsTierDefinition,
  getPwsTierDimensionLevel,
  getPwsTierRankIndex,
  normalizePwsTierCode,
  PWS_MAJOR_TIER_GROUPS,
  PWS_SPEED_TIERS,
  PWS_TIER_MAP,
  PWS_TIERING_CORE_RULES,
  PWS_TIERING_SYSTEM,
  VALID_PWS_TIER_CODES,
  type PwsMajorTierGroup,
  type PwsSpeedTier,
  type PwsTierCode,
  type PwsTierComparison,
  type PwsTierDefinition,
  type PwsTierGroupMeta,
} from "@/lib/pws-tiering-system";

export {
  comparePwsTiers,
  deriveCalibratedPwsTierFromLogPower,
  deriveDragonBallPwsTier,
  deriveDragonBallSpeed,
  DRAGON_BALL_COSMOLOGY_LAYERS,
  getPwsSpeedRankIndex,
  getPwsTierDefinition,
  getPwsTierDimensionLevel,
  getPwsTierRankIndex,
  normalizePwsTierCode,
  PWS_MAJOR_TIER_GROUPS,
  PWS_SPEED_TIERS,
  PWS_TIER_MAP,
  PWS_TIERING_CORE_RULES,
  PWS_TIERING_SYSTEM,
  VALID_PWS_TIER_CODES,
};
export type {
  PwsMajorTierGroup,
  PwsSpeedTier,
  PwsTierCode,
  PwsTierComparison,
  PwsTierDefinition,
  PwsTierGroupMeta,
};

export type PowerConsensusSagaId =
  | "sdbh-xenoverse"
  | "black-frieza-super-hero"
  | "granola"
  | "broly-dbs"
  | "moro"
  | "tdp"
  | "goku-black"
  | "champa"
  | "resurrection-f"
  | "battle-of-gods"
  | "dbgt"
  | "daima"
  | "majin-buu"
  | "films-dbz"
  | "cell"
  | "namek"
  | "saiyan"
  | "db-classique"
  | "hors-serie";

export type PowerConsensusTierId = PwsTierCode;

export type PowerConsensusScalingOp = ">" | ">=" | "≈" | "≫" | "one-shot";

export type PowerConsensusFeatTag =
  // Échelle & Capacité Destructrice
  | "multiversel"
  | "universel"
  | "galactique"
  | "solaire"
  | "stellaire"
  | "planetaire"
  | "lunaire"
  // Physiologie & Survie
  | "immortalite"
  | "regeneration"
  | "survie-espace"
  | "zenkai-adaptation"
  | "absorption"
  | "fusion"
  | "physiologie-abstraite"
  | "endurance-infinie"
  // Hax, Temps & Espace
  | "hax"
  | "hakai-effacement"
  | "manipulation-temps"
  | "bris-dimensionnel"
  | "teleportation"
  | "manipulation-realite"
  | "manipulation-lois"
  | "scellement"
  | "transmutation"
  | "bfr"
  // Combat, Ki & Esprit
  | "vitesse-mftl"
  | "esquive-reflexe-ui"
  | "puissance-degats-ue"
  | "copie-techniques"
  | "manipulation-ki"
  | "telekinesie"
  | "telepathie"
  | "manipulation-mentale"
  | "clonage-illusions"
  | "echange-corps"
  | "manipulation-ame"
  | "manipulation-mort"
  | "annulation-pouvoirs"
  | "evolution-reactive"
  | "toon-force";

export type PowerConsensusFeatCategory =
  | "Échelle & Destruction"
  | "Physiologie & Survie"
  | "Hax, Temps & Espace"
  | "Combat, Ki & Esprit";

export interface PowerConsensusFeatMeta {
  id: PowerConsensusFeatTag;
  category: PowerConsensusFeatCategory;
  label: string;
  shortLabel: string;
  cls: string;
}

export const POWER_CONSENSUS_FEATS: readonly PowerConsensusFeatMeta[] = [
  // ── Échelle & Destruction ──
  {
    id: "multiversel",
    category: "Échelle & Destruction",
    label: "Multiversel / Cosmique",
    shortLabel: "Multiversel",
    cls: "border-amber-300/60 bg-amber-400/20 text-amber-200",
  },
  {
    id: "universel",
    category: "Échelle & Destruction",
    label: "Destruction Universelle / Macrocosme",
    shortLabel: "Universel",
    cls: "border-cyan-400/55 bg-cyan-500/20 text-cyan-200",
  },
  {
    id: "galactique",
    category: "Échelle & Destruction",
    label: "Niveau Galactique",
    shortLabel: "Galactique",
    cls: "border-violet-400/55 bg-violet-500/20 text-violet-200",
  },
  {
    id: "solaire",
    category: "Échelle & Destruction",
    label: "Système Solaire",
    shortLabel: "Solaire",
    cls: "border-emerald-400/55 bg-emerald-500/20 text-emerald-200",
  },
  {
    id: "stellaire",
    category: "Échelle & Destruction",
    label: "Destruction Stellaire (Étoile)",
    shortLabel: "Stellaire",
    cls: "border-yellow-400/55 bg-yellow-500/20 text-yellow-200",
  },
  {
    id: "planetaire",
    category: "Échelle & Destruction",
    label: "Destruction Planétaire",
    shortLabel: "Planétaire",
    cls: "border-orange-400/55 bg-orange-500/20 text-orange-200",
  },
  {
    id: "lunaire",
    category: "Échelle & Destruction",
    label: "Destruction Lunaire",
    shortLabel: "Lunaire",
    cls: "border-amber-400/45 bg-amber-500/15 text-amber-200",
  },

  // ── Physiologie & Survie ──
  {
    id: "immortalite",
    category: "Physiologie & Survie",
    label: "Immortalité / Invulnérabilité",
    shortLabel: "Immortel",
    cls: "border-yellow-300/55 bg-yellow-400/20 text-yellow-200",
  },
  {
    id: "regeneration",
    category: "Physiologie & Survie",
    label: "Régénération (cellulaire / magique)",
    shortLabel: "Régén.",
    cls: "border-pink-400/55 bg-pink-500/20 text-pink-200",
  },
  {
    id: "survie-espace",
    category: "Physiologie & Survie",
    label: "Survie dans le vide spatial",
    shortLabel: "Vide spatial",
    cls: "border-indigo-400/55 bg-indigo-500/20 text-indigo-200",
  },
  {
    id: "zenkai-adaptation",
    category: "Physiologie & Survie",
    label: "Zenkai / Adaptation au combat",
    shortLabel: "Zenkai",
    cls: "border-rose-400/55 bg-rose-500/20 text-rose-200",
  },
  {
    id: "absorption",
    category: "Physiologie & Survie",
    label: "Absorption d'énergie / d'adversaires",
    shortLabel: "Absorption",
    cls: "border-purple-400/55 bg-purple-500/20 text-purple-200",
  },
  {
    id: "fusion",
    category: "Physiologie & Survie",
    label: "Fusion (Potara / Métamol / Assimilation)",
    shortLabel: "Fusion",
    cls: "border-cyan-400/50 bg-cyan-500/15 text-cyan-200",
  },
  {
    id: "physiologie-abstraite",
    category: "Physiologie & Survie",
    label: "Physiologie abstraite / non-existante",
    shortLabel: "Abstrait",
    cls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
  },
  {
    id: "endurance-infinie",
    category: "Physiologie & Survie",
    label: "Endurance illimitée (Cyborg / Magie)",
    shortLabel: "Endurance ∞",
    cls: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
  },

  // ── Hax, Temps & Espace ──
  {
    id: "hax",
    category: "Hax, Temps & Espace",
    label: "Hax / Pouvoir spécial hors force brute",
    shortLabel: "Hax",
    cls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
  },
  {
    id: "hakai-effacement",
    category: "Hax, Temps & Espace",
    label: "Hakai / Effacement d'existence",
    shortLabel: "Hakai",
    cls: "border-purple-400/65 bg-purple-500/25 text-purple-100",
  },
  {
    id: "manipulation-temps",
    category: "Hax, Temps & Espace",
    label: "Manipulation du Temps (Saut / Rembobinage)",
    shortLabel: "Temps",
    cls: "border-sky-400/55 bg-sky-500/20 text-sky-200",
  },
  {
    id: "bris-dimensionnel",
    category: "Hax, Temps & Espace",
    label: "Bris dimensionnel / Voyage interdimensionnel",
    shortLabel: "Dimensionnel",
    cls: "border-violet-400/55 bg-violet-500/20 text-violet-200",
  },
  {
    id: "teleportation",
    category: "Hax, Temps & Espace",
    label: "Téléportation (Shunkan Idō / Kai-Kai)",
    shortLabel: "Téléportation",
    cls: "border-cyan-400/50 bg-cyan-500/15 text-cyan-200",
  },
  {
    id: "manipulation-realite",
    category: "Hax, Temps & Espace",
    label: "Manipulation de la Réalité",
    shortLabel: "Réalité",
    cls: "border-amber-300/60 bg-amber-500/20 text-amber-200",
  },
  {
    id: "manipulation-lois",
    category: "Hax, Temps & Espace",
    label: "Manipulation des Lois / Concepts",
    shortLabel: "Lois",
    cls: "border-rose-400/55 bg-rose-500/20 text-rose-200",
  },
  {
    id: "scellement",
    category: "Hax, Temps & Espace",
    label: "Scellement (Mafuba / Épée Z / Magie)",
    shortLabel: "Scellement",
    cls: "border-teal-400/55 bg-teal-500/20 text-teal-200",
  },
  {
    id: "transmutation",
    category: "Hax, Temps & Espace",
    label: "Transmutation (Bonbon / Pétrification)",
    shortLabel: "Transmut.",
    cls: "border-pink-400/55 bg-pink-500/20 text-pink-200",
  },
  {
    id: "bfr",
    category: "Hax, Temps & Espace",
    label: "BFR (Bannissement hors champ de bataille)",
    shortLabel: "BFR",
    cls: "border-slate-300/50 bg-slate-500/20 text-slate-200",
  },

  // ── Combat, Ki & Esprit ──
  {
    id: "vitesse-mftl",
    category: "Combat, Ki & Esprit",
    label: "Vitesse MFTL+ / Réflexes extrêmes",
    shortLabel: "MFTL+",
    cls: "border-sky-400/55 bg-sky-500/20 text-sky-200",
  },
  {
    id: "esquive-reflexe-ui",
    category: "Combat, Ki & Esprit",
    label: "Esquive réflexe autonome (Ultra Instinct)",
    shortLabel: "Ultra Instinct",
    cls: "border-slate-200/65 bg-slate-300/20 text-white",
  },
  {
    id: "puissance-degats-ue",
    category: "Combat, Ki & Esprit",
    label: "Montée en puissance par les dégâts (Ultra Ego)",
    shortLabel: "Ultra Ego",
    cls: "border-purple-400/60 bg-purple-500/25 text-purple-200",
  },
  {
    id: "copie-techniques",
    category: "Combat, Ki & Esprit",
    label: "Copie instantanée de techniques / pouvoirs",
    shortLabel: "Copie",
    cls: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
  },
  {
    id: "manipulation-ki",
    category: "Combat, Ki & Esprit",
    label: "Maîtrise avancée du Ki / Barrières / Lames",
    shortLabel: "Ki avancé",
    cls: "border-amber-400/50 bg-amber-500/15 text-amber-200",
  },
  {
    id: "telekinesie",
    category: "Combat, Ki & Esprit",
    label: "Télékinésie / Paralysie",
    shortLabel: "Télékinésie",
    cls: "border-indigo-400/50 bg-indigo-500/15 text-indigo-200",
  },
  {
    id: "telepathie",
    category: "Combat, Ki & Esprit",
    label: "Télépathie / Lecture de pensées",
    shortLabel: "Télépathie",
    cls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
  },
  {
    id: "manipulation-mentale",
    category: "Combat, Ki & Esprit",
    label: "Manipulation mentale / Possession (Majin / Baby)",
    shortLabel: "Mental",
    cls: "border-rose-400/50 bg-rose-500/15 text-rose-200",
  },
  {
    id: "clonage-illusions",
    category: "Combat, Ki & Esprit",
    label: "Clonage / Images rémanentes / Illusions",
    shortLabel: "Clones",
    cls: "border-cyan-400/45 bg-cyan-500/15 text-cyan-200",
  },
  {
    id: "echange-corps",
    category: "Combat, Ki & Esprit",
    label: "Échange de corps (Body Change)",
    shortLabel: "Body Change",
    cls: "border-fuchsia-400/50 bg-fuchsia-500/15 text-fuchsia-200",
  },
  {
    id: "manipulation-ame",
    category: "Combat, Ki & Esprit",
    label: "Manipulation de l'âme / Esprit (Fission forcée)",
    shortLabel: "Âme / Fission",
    cls: "border-violet-400/55 bg-violet-500/20 text-violet-200",
  },
  {
    id: "manipulation-mort",
    category: "Combat, Ki & Esprit",
    label: "Manipulation de la mort / Poison / Malédiction",
    shortLabel: "Mort / Poison",
    cls: "border-red-400/55 bg-red-500/20 text-red-200",
  },
  {
    id: "annulation-pouvoirs",
    category: "Combat, Ki & Esprit",
    label: "Annulation / Neutralisation de pouvoirs",
    shortLabel: "Anti-Hax",
    cls: "border-orange-400/55 bg-orange-500/20 text-orange-200",
  },
  {
    id: "evolution-reactive",
    category: "Combat, Ki & Esprit",
    label: "Évolution réactive continue en combat (Broly / Hit)",
    shortLabel: "Évolution",
    cls: "border-lime-400/55 bg-lime-500/20 text-lime-200",
  },
  {
    id: "toon-force",
    category: "Combat, Ki & Esprit",
    label: "Toon Force / Logique Gag (Arale / DB début)",
    shortLabel: "Toon Force",
    cls: "border-yellow-300/60 bg-yellow-400/20 text-yellow-100",
  },
];

export const POWER_CONSENSUS_FEAT_CATEGORIES: readonly PowerConsensusFeatCategory[] = [
  "Échelle & Destruction",
  "Physiologie & Survie",
  "Hax, Temps & Espace",
  "Combat, Ki & Esprit",
];

export const VALID_FEAT_TAGS = new Set<PowerConsensusFeatTag>(
  POWER_CONSENSUS_FEATS.map((f) => f.id),
);

export interface PowerConsensusScalingLink {
  id: string;
  fromId: string;
  toId: string;
  op: PowerConsensusScalingOp;
  source: string;
  note?: string;
  /** Optional internal link to a manga chapter, episode, databook or FAQ dossier on dragonballfr.com */
  evidenceUrl?: string;
}

export interface PowerConsensusSnapshot {
  id: string;
  label: string;
  createdAt: string;
  generalOrder: string[];
  tiedEntryIds: string[];
  entryCount: number;
}

export const VALID_TIER_IDS = VALID_PWS_TIER_CODES;

export const VALID_SCALING_OPS = new Set<PowerConsensusScalingOp>([
  ">",
  ">=",
  "≈",
  "≫",
  "one-shot",
]);

export const SCALING_OP_LABELS: Record<
  PowerConsensusScalingOp,
  { symbol: string; label: string; cls: string }
> = {
  "one-shot": {
    symbol: "ONE-SHOT",
    label: "One-shot net",
    cls: "border-rose-400/60 bg-rose-500/20 text-rose-200",
  },
  "≫": {
    symbol: "≫",
    label: "Très supérieur à",
    cls: "border-orange-400/60 bg-orange-500/20 text-orange-200",
  },
  ">": {
    symbol: ">",
    label: "Supérieur à",
    cls: "border-amber-400/60 bg-amber-500/20 text-amber-200",
  },
  ">=": {
    symbol: "≥",
    label: "Supérieur ou égal à",
    cls: "border-cyan-400/55 bg-cyan-500/20 text-cyan-200",
  },
  "≈": {
    symbol: "≈",
    label: "Égal / Ex-æquo à",
    cls: "border-emerald-400/60 bg-emerald-500/20 text-emerald-200",
  },
};

export interface OfficialMultiplierInfo {
  label: string;
  factor: string;
  source: string;
}

/**
 * Official Dragon Ball transformation multipliers (Manga, Daizenshuu 7, Super Exciting Guide).
 */
export function detectOfficialMultiplier(entry: {
  name: string;
  formLabel: string;
}): OfficialMultiplierInfo | null {
  const hay = `${entry.name} ${entry.formLabel}`.toLowerCase();
  if (/kai[oō]ken\s*(?:×|x)?\s*20/.test(hay)) {
    return { label: "Kaiōken ×20", factor: "×20", source: "Manga T.26 Ch. 313" };
  }
  if (/kai[oō]ken\s*(?:×|x)?\s*10/.test(hay)) {
    return { label: "Kaiōken ×10", factor: "×10", source: "Manga T.26 Ch. 312" };
  }
  if (/kai[oō]ken\s*(?:×|x)?\s*4/.test(hay)) {
    return { label: "Kaiōken ×4", factor: "×4", source: "Manga T.19 Ch. 231" };
  }
  if (/kai[oō]ken\s*(?:×|x)?\s*3/.test(hay)) {
    return { label: "Kaiōken ×3", factor: "×3", source: "Manga T.19 Ch. 229" };
  }
  if (/kai[oō]ken\s*(?:×|x)?\s*2/.test(hay)) {
    return { label: "Kaiōken ×2", factor: "×2", source: "Manga T.19 Ch. 227" };
  }
  if (/oozaru|singe g[eé]ant|gorille/.test(hay) && !/dor[eé]|golden/.test(hay)) {
    return { label: "Oozaru (Singe Géant)", factor: "×10", source: "Manga T.20 Ch. 233 (Vegeta)" };
  }
  if (/super saiyan 4|\bssj4\b/.test(hay)) {
    return {
      label: "Super Saiyan 4",
      factor: "Plus haut multiplicateur Saiyan",
      source: "Doctrine DBFR (SSJ4 > toutes formes Saiyan)",
    };
  }
  if (
    /super saiyan blue|ssgss|\bssjb\b|\bssb\b/.test(hay) &&
    !/evolu|[eé]volu|berserk|kai[oō]ken/.test(hay)
  ) {
    return {
      label: "Super Saiyan Blue (SSGSS)",
      factor: "×10 SSJG",
      source: "Doctrine DBFR (SSJB = SSJG ×10)",
    };
  }
  if (/super saiyan 3|\bssj3\b/.test(hay)) {
    return {
      label: "Super Saiyan 3",
      factor: "×400 (×4 SSJ2)",
      source: "Super Exciting Guide p. 62",
    };
  }
  if (/super saiyan 2|\bssj2\b/.test(hay)) {
    return {
      label: "Super Saiyan 2",
      factor: "×100 (×2 SSJ)",
      source: "Super Exciting Guide p. 62",
    };
  }
  if (
    /super saiyan\b|\bssj\b/.test(hay) &&
    !/blue|god|ros[eé]|ssjb|ssjg|ssj4|ssj3|ssj2|4/.test(hay)
  ) {
    return { label: "Super Saiyan", factor: "×50", source: "Daizenshuu 7 & SEG p. 62" };
  }
  if (/vegetto|vegito|kefla|kafla|zamasu fusion|kibito-shin/.test(hay)) {
    return {
      label: "Fusion Potara",
      factor: "((A+B)×10) × [rivalité ~×20]",
      source: "DBS Anime (Vados) · Doctrine DBFR (Potara > Métamol)",
    };
  }
  if (/gogeta|gotenks/.test(hay)) {
    return {
      label: "Fusion Métamol",
      factor: "(A + B) × 5",
      source: "GT Perfect Files · Doctrine DBFR",
    };
  }
  return null;
}

/**
 * Seeded scaling links used as initial reference before/alongside Admin edits.
 */
export const DEFAULT_POWER_SCALING_LINKS: readonly PowerConsensusScalingLink[] = [
  {
    id: "link-zeno-grand-pretre",
    fromId: "pws-zeno",
    toId: "pws-grand-pretre",
    op: "≫",
    source: "DBS Manga Ch. 18 & Anime Ep. 55",
    note: "Roi Suprême des 12 Univers, autorité absolue sur le Grand Prêtre.",
  },
  {
    id: "link-grand-pretre-whis",
    fromId: "pws-grand-pretre",
    toId: "pws-whis",
    op: "≫",
    source: "DBS Manga Ch. 18 (Whis)",
    note: "Whis déclare ne même pas arriver à la cheville du Grand Prêtre.",
  },
  {
    id: "link-whis-vados",
    fromId: "pws-whis",
    toId: "pws-vados",
    op: "≈",
    source: "DBS Manga Ch. 5 & Anime Ep. 28",
    note: "Les Anges des 12 Univers partagent un statut et un palier quasi équivalent.",
  },
  {
    id: "link-whis-beerus",
    fromId: "pws-whis",
    toId: "pws-beerus",
    op: "one-shot",
    source: "Film Battle of Gods & DBS Ep. 14",
    note: "Whis assomme Beerus d'un seul coup à la nuque.",
  },
  {
    id: "link-black-freezer-goku-tui",
    fromId: "pws-black-freezer",
    toId: "pws-goku-tui",
    op: "one-shot",
    source: "DBS Manga Ch. 87",
    note: "Black Freezer met K.O. Goku TUI et Vegeta UE en un seul coup simultané.",
  },
  {
    id: "link-black-freezer-vegeta-ue",
    fromId: "pws-black-freezer",
    toId: "pws-vegeta-ue",
    op: "one-shot",
    source: "DBS Manga Ch. 87",
    note: "Vegeta Ultra Ego est mis hors combat en un coup par Black Freezer.",
  },
  {
    id: "link-gohan-beast-goku-mui",
    fromId: "pws-gohan-beast",
    toId: "pws-goku-mui",
    op: "≈",
    source: "DBS Manga Ch. 102-103",
    note: "Duel sur la planète de Beerus où Gohan Beast tient tête à Goku MUI.",
  },
  {
    id: "link-kid-buu-super-buu",
    fromId: "pws-kid-buu",
    toId: "pws-super-buu-base",
    op: ">",
    source: "Manga T.42, Anime DBZ Ep. 277 & Daizenshuu / Chōzenshū",
    note: "Classement DBFR basé sur l'ensemble du corpus (manga, anime et databooks).",
  },
  {
    id: "link-goku-ssj-namek-freezer-100",
    fromId: "pws-goku-ssj-namek",
    toId: "pws-freezer-100",
    op: ">",
    source: "Manga T.27 Ch. 325 · Daizenshuu 7 (150M vs 120M)",
    note: "150 000 000 BP officiels contre 120 000 000 BP.",
  },
];

/**
 * Full Angels of the 12 Universes (excluding apprentice Merus) — pre-seeded as ex-aequo when adjacent.
 */
export const FULL_ANGEL_SLUG_RE =
  /\b(whis|vados|marcarita|cus|awamo|sour|campari|camparri|cognic|cognac|korn|mojito|martine|martinu|cacktail)\b/i;

export function isFullAngelEntry(entry: {
  wikiSlug: string;
  name: string;
  formLabel: string;
}): boolean {
  const slug = entry.wikiSlug.toLowerCase();
  if (/merus/.test(slug)) return false;
  return FULL_ANGEL_SLUG_RE.test(slug) || FULL_ANGEL_SLUG_RE.test(entry.name.toLowerCase());
}

/**
 * Automatically derives an exact PWS Tier (11-C to 1-C) from cosmology & multi-source feats.
 */
export function deriveDefaultTierId(entry: {
  rank: number;
  hidden?: boolean;
  sagaId: PowerConsensusSagaId;
  wikiSlug: string;
  name: string;
  formLabel: string;
  officialPowerNote?: string;
}): PowerConsensusTierId {
  return deriveDragonBallPwsTier(entry);
}

export function getTierMeta(tierId: PowerConsensusTierId): {
  id: PowerConsensusTierId;
  shortLabel: string;
  label: string;
  badgeCls: string;
  accentHex: string;
  group: PwsMajorTierGroup;
} {
  const def = getPwsTierDefinition(normalizePwsTierCode(tierId) ?? "8-C");
  return {
    id: def.code,
    shortLabel: def.code,
    label: `${def.code} · ${def.nameFr}`,
    badgeCls: def.badgeCls,
    accentHex: def.accentHex,
    group: def.group,
  };
}

/**
 * Characters start with NO auto-assigned feats/attributes so the admin can curate
 * them manually via the categorized checkbox list.
 */
export function deriveDefaultFeats(_entry: {
  tierId?: PowerConsensusTierId;
  wikiSlug: string;
  name: string;
  formLabel: string;
  justification: string;
}): PowerConsensusFeatTag[] {
  return [];
}

/**
 * Computes dense shared ranks across a list of entries:
 * - Hidden entries get rank = 0 and tiedWithPrev = false.
 * - First active (!hidden) entry gets rank = 1 and tiedWithPrev = false.
 * - Subsequent active entries: if tiedWithPrev is true, they share the exact same rank
 *   as the previous active entry; otherwise rank = prevRank + 1.
 */
export function applyDenseTiedRanks<
  T extends { rank: number; hidden?: boolean; tiedWithPrev?: boolean },
>(list: T[]): T[] {
  let currentRank = 0;
  let hasFirstActive = false;
  return list.map((item) => {
    if (item.hidden) {
      return { ...item, rank: 0, tiedWithPrev: false };
    }
    if (!hasFirstActive) {
      hasFirstActive = true;
      currentRank = 1;
      return { ...item, rank: currentRank, tiedWithPrev: false };
    }
    if (item.tiedWithPrev) {
      return { ...item, rank: currentRank, tiedWithPrev: true };
    }
    currentRank += 1;
    return { ...item, rank: currentRank, tiedWithPrev: false };
  });
}

export interface ScalingContradiction {
  link: PowerConsensusScalingLink;
  fromRank: number;
  toRank: number;
  reason: string;
}

export function detectScalingContradictions(
  links: readonly PowerConsensusScalingLink[],
  entryMap: ReadonlyMap<string, { rank: number; hidden?: boolean; name: string }>,
): ScalingContradiction[] {
  const contradictions: ScalingContradiction[] = [];
  for (const link of links) {
    const a = entryMap.get(link.fromId);
    const b = entryMap.get(link.toId);
    if (!a || !b || a.hidden || b.hidden || a.rank <= 0 || b.rank <= 0) continue;

    if (link.op === ">" || link.op === "≫" || link.op === "one-shot") {
      if (a.rank >= b.rank) {
        contradictions.push({
          link,
          fromRank: a.rank,
          toRank: b.rank,
          reason: `${a.name} (#${a.rank}) devrait être strictement devant ${b.name} (#${b.rank})`,
        });
      }
    } else if (link.op === ">=") {
      if (a.rank > b.rank) {
        contradictions.push({
          link,
          fromRank: a.rank,
          toRank: b.rank,
          reason: `${a.name} (#${a.rank}) devrait être devant ou ex-æquo avec ${b.name} (#${b.rank})`,
        });
      }
    } else if (link.op === "≈") {
      if (Math.abs(a.rank - b.rank) > 1) {
        contradictions.push({
          link,
          fromRank: a.rank,
          toRank: b.rank,
          reason: `${a.name} (#${a.rank}) et ${b.name} (#${b.rank}) sont trop éloignés pour un ex-æquo (≈)`,
        });
      }
    }
  }
  return contradictions;
}

export interface PowerGapPreset {
  id: string;
  ratio: number;
  shortLabel: string;
  label: string;
  desc: string;
  cls: string;
}

export type PowerGapDirection = "stronger" | "weaker";

export type PowerGapConfidence =
  | "certain"
  | "tres-probable"
  | "probable"
  | "pas-trop-sur"
  | "speculatif";

export interface PowerGapConfidenceMeta {
  id: PowerGapConfidence;
  label: string;
  shortLabel: string;
  desc: string;
  badgeCls: string;
  activeBtnCls: string;
  /** Relative spread used to derive automatic min/max uncertainty bands */
  spreadFactor: number;
}

export const POWER_GAP_CONFIDENCE_OPTIONS: readonly PowerGapConfidenceMeta[] = [
  {
    id: "certain",
    label: "Certain",
    shortLabel: "✓ Certain",
    desc: "Écart confirmé par le manga, l'anime ou les databooks officiels.",
    badgeCls: "border-emerald-400/55 bg-emerald-500/18 text-emerald-200",
    activeBtnCls: "border-emerald-300 bg-emerald-400 text-black",
    spreadFactor: 0,
  },
  {
    id: "tres-probable",
    label: "Très probable",
    shortLabel: "Très probable",
    desc: "Estimation très solide appuyée par des comparaisons directes.",
    badgeCls: "border-cyan-400/50 bg-cyan-500/15 text-cyan-200",
    activeBtnCls: "border-cyan-300 bg-cyan-400 text-black",
    spreadFactor: 0.1,
  },
  {
    id: "probable",
    label: "Probable",
    shortLabel: "Probable",
    desc: "Ordre de grandeur cohérent mais sans chiffre officiel exact.",
    badgeCls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
    activeBtnCls: "border-sky-300 bg-sky-400 text-black",
    spreadFactor: 0.25,
  },
  {
    id: "pas-trop-sur",
    label: "Pas trop sûr",
    shortLabel: "? Pas trop sûr",
    desc: "Estimation prudente : l'écart exact reste discutable.",
    badgeCls: "border-amber-400/60 bg-amber-500/20 text-amber-200",
    activeBtnCls: "border-amber-300 bg-amber-400 text-black",
    spreadFactor: 0.45,
  },
  {
    id: "speculatif",
    label: "Spéculatif",
    shortLabel: "~ Spéculatif",
    desc: "Hypothèse ouverte faute de confrontation directe.",
    badgeCls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
    activeBtnCls: "border-fuchsia-300 bg-fuchsia-400 text-black",
    spreadFactor: 0.85,
  },
];

export const VALID_GAP_CONFIDENCE_LEVELS = new Set<PowerGapConfidence>(
  POWER_GAP_CONFIDENCE_OPTIONS.map((o) => o.id),
);

export function getGapConfidenceMeta(level?: PowerGapConfidence): PowerGapConfidenceMeta | null {
  if (!level) return null;
  return POWER_GAP_CONFIDENCE_OPTIONS.find((o) => o.id === level) ?? null;
}

/**
 * Derives automatic mathematical uncertainty bounds (gapMin / gapMax) from an intuitive
 * confidence button so the 1v1 chart stays calibrated without forcing manual min/max decimals.
 */
export function computeConfidenceBounds(
  ratio: number,
  confidence?: PowerGapConfidence,
): { gapMin: number; gapMax: number } {
  const safe = Math.max(1, ratio);
  const meta = getGapConfidenceMeta(confidence);
  if (!meta || meta.spreadFactor <= 0) {
    return { gapMin: safe, gapMax: safe };
  }
  if (safe <= 1.005) {
    return { gapMin: 1, gapMax: Number((1 + meta.spreadFactor * 0.25).toFixed(3)) };
  }
  const logR = Math.log10(safe);
  const delta = Math.max(0.02, logR * meta.spreadFactor);
  const minR = Math.max(1, 10 ** Math.max(0, logR - delta));
  const maxR = Math.min(1e9, 10 ** (logR + delta));
  return {
    gapMin: Math.round(minR * 1000) / 1000,
    gapMax: Math.round(maxR * 1000) / 1000,
  };
}

/**
 * Produces an intuitive, plain-French badge describing how much stronger OR weaker an entry is
 * compared to either the character directly below it or any explicitly referenced character.
 * Never truncates the target name so the comparison always stays 100% readable.
 */
export function formatIntuitiveGapBadge(
  ratio: number,
  targetEntryName?: string,
  gapNote?: string,
  direction: PowerGapDirection = "stronger",
): {
  label: string;
  compactLabel: string;
  tooltip: string;
  cls: string;
} {
  const cleanTarget = targetEntryName?.trim() || undefined;
  const fullTarget = cleanTarget
    ? `par rapport à ${cleanTarget}`
    : "par rapport au rang juste en dessous";
  const noteSuffix = gapNote ? ` — ${gapNote}` : "";

  if (ratio <= 1.005) {
    return {
      label: cleanTarget ? `= Même niveau que ${cleanTarget}` : "= Même niveau",
      compactLabel: cleanTarget ? `= Même niveau que ${cleanTarget}` : "= Même niveau",
      tooltip: `Même niveau (= 1×) ${fullTarget}${noteSuffix}`,
      cls: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
    };
  }

  if (direction === "weaker") {
    const pctLess = Math.round((1 - 1 / ratio) * 1000) / 10;
    const pctStr = `${Number.isInteger(pctLess) ? pctLess.toFixed(0) : pctLess.toFixed(1)}%`;
    const multStr = formatPowerGapRatio(ratio).replace(/^×/, "");

    if (ratio <= 1.08) {
      return {
        label: cleanTarget
          ? `▼ Quasi égal à ${cleanTarget} (-${pctStr})`
          : `▼ Quasi égal (-${pctStr})`,
        compactLabel: cleanTarget ? `▼ -${pctStr} vs ${cleanTarget}` : `▼ -${pctStr}`,
        tooltip: `Légèrement inférieur (-${pctStr}) ${fullTarget}${noteSuffix}`,
        cls: "border-teal-400/50 bg-teal-500/15 text-teal-200",
      };
    }
    if (ratio < 1.95) {
      return {
        label: cleanTarget ? `▼ ${pctStr} moins fort que ${cleanTarget}` : `▼ ${pctStr} moins fort`,
        compactLabel: cleanTarget ? `▼ -${pctStr} que ${cleanTarget}` : `▼ -${pctStr}`,
        tooltip: `${pctStr} moins fort (÷${ratio.toFixed(2).replace(/\.?0+$/, "")}) ${fullTarget}${noteSuffix}`,
        cls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
      };
    }
    if (ratio < 9.5) {
      return {
        label: cleanTarget
          ? `▼ ${multStr}× moins fort que ${cleanTarget}`
          : `▼ ${multStr}× moins fort`,
        compactLabel: cleanTarget ? `▼ ${multStr}× moins fort que ${cleanTarget}` : `▼ ÷${multStr}`,
        tooltip: `${multStr}× moins fort (-${pctStr}) ${fullTarget}${noteSuffix}`,
        cls: "border-indigo-400/55 bg-indigo-500/18 text-indigo-200",
      };
    }
    return {
      label: cleanTarget
        ? `▼ ${multStr}× moins fort que ${cleanTarget}`
        : `▼ Gouffre inférieur (÷${multStr})`,
      compactLabel: cleanTarget ? `▼ ${multStr}× moins fort que ${cleanTarget}` : `▼ ÷${multStr}`,
      tooltip: `${multStr}× moins fort ${fullTarget}${noteSuffix}`,
      cls: "border-purple-400/55 bg-purple-500/20 text-purple-200",
    };
  }

  const r = formatPowerGapRatio(ratio);

  if (ratio <= 1.08) {
    return {
      label: cleanTarget ? `▲ Quasi égal à ${cleanTarget} (${r})` : `▲ Quasi égal (${r})`,
      compactLabel: cleanTarget ? `▲ Quasi égal à ${cleanTarget} (${r})` : `▲ Quasi égal (${r})`,
      tooltip: `Quasi égal, micro-avantage (${r}) ${fullTarget}${noteSuffix}`,
      cls: "border-teal-400/50 bg-teal-500/15 text-teal-200",
    };
  }
  if (ratio <= 1.22) {
    return {
      label: cleanTarget
        ? `▲ Un peu plus fort que ${cleanTarget} (${r})`
        : `▲ Un peu plus fort (${r})`,
      compactLabel: cleanTarget
        ? `▲ Un peu + fort que ${cleanTarget} (${r})`
        : `▲ Un peu + fort (${r})`,
      tooltip: `Légèrement plus fort (${r}) ${fullTarget}${noteSuffix}`,
      cls: "border-cyan-400/50 bg-cyan-500/15 text-cyan-200",
    };
  }
  if (ratio <= 1.45) {
    return {
      label: cleanTarget ? `▲ Plus fort que ${cleanTarget} (${r})` : `▲ Plus fort (${r})`,
      compactLabel: cleanTarget ? `▲ Plus fort que ${cleanTarget} (${r})` : `▲ Plus fort (${r})`,
      tooltip: `Nettement plus fort (${r}) ${fullTarget}${noteSuffix}`,
      cls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
    };
  }
  if (ratio <= 1.85) {
    return {
      label: cleanTarget ? `▲ Domine ${cleanTarget} (${r})` : `▲ Domine (${r})`,
      compactLabel: cleanTarget ? `▲ Domine ${cleanTarget} (${r})` : `▲ Domine (${r})`,
      tooltip: `Domination franche (${r}) ${fullTarget}${noteSuffix}`,
      cls: "border-amber-400/55 bg-amber-500/18 text-amber-200",
    };
  }
  if (ratio <= 2.6) {
    return {
      label: cleanTarget ? `▲ ${r} plus fort que ${cleanTarget}` : `▲ ${r} plus fort`,
      compactLabel: cleanTarget ? `▲ ${r} plus fort que ${cleanTarget}` : `▲ ${r} + fort`,
      tooltip: `Écrase son adversaire (${r}) ${fullTarget}${noteSuffix}`,
      cls: "border-orange-400/55 bg-orange-500/18 text-orange-200",
    };
  }
  if (ratio < 9.5) {
    return {
      label: cleanTarget ? `▲ One-shot ${cleanTarget} (${r})` : `▲ One-shot (${r})`,
      compactLabel: cleanTarget ? `▲ One-shot ${cleanTarget} (${r})` : `▲ One-shot (${r})`,
      tooltip: `One-shot / Gouffre (${r}) ${fullTarget}${noteSuffix}`,
      cls: "border-rose-400/55 bg-rose-500/20 text-rose-200",
    };
  }
  return {
    label: cleanTarget ? `▲ Gouffre sur ${cleanTarget} (${r})` : `▲ Gouffre (${r})`,
    compactLabel: cleanTarget ? `▲ Gouffre sur ${cleanTarget} (${r})` : `▲ Gouffre (${r})`,
    tooltip: `Gouffre colossal (${r}) ${fullTarget}${noteSuffix}`,
    cls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
  };
}

export const POWER_GAP_WEAKER_PRESETS: readonly PowerGapPreset[] = [
  {
    id: "w-equal",
    ratio: 1.0,
    shortLabel: "= Même niveau",
    label: "Égal / Même niveau (=)",
    desc: "Strictement au même niveau (0 % d'écart)",
    cls: "border-emerald-400/55 bg-emerald-500/20 text-emerald-200",
  },
  {
    id: "w-5pct",
    ratio: 1 / 0.95,
    shortLabel: "-5% moins fort",
    label: "5 % moins fort",
    desc: "Quasi égal, 5 % en dessous",
    cls: "border-teal-400/55 bg-teal-500/20 text-teal-200",
  },
  {
    id: "w-15pct",
    ratio: 1 / 0.85,
    shortLabel: "-15% moins fort",
    label: "15 % moins fort",
    desc: "Légèrement moins fort (-15 %)",
    cls: "border-cyan-400/55 bg-cyan-500/20 text-cyan-200",
  },
  {
    id: "w-25pct",
    ratio: 1 / 0.75,
    shortLabel: "-25% moins fort",
    label: "25 % moins fort",
    desc: "Nettement inférieur (-25 %, soit 3/4 de sa force)",
    cls: "border-sky-400/55 bg-sky-500/20 text-sky-200",
  },
  {
    id: "w-33pct",
    ratio: 1.5,
    shortLabel: "-33% (÷1.5)",
    label: "33 % moins fort (÷1.5)",
    desc: "Un tiers plus faible (÷1.5)",
    cls: "border-blue-400/55 bg-blue-500/20 text-blue-200",
  },
  {
    id: "w-half",
    ratio: 2.0,
    shortLabel: "2× moins fort (-50%)",
    label: "Deux fois moins fort (÷2 / -50%)",
    desc: "Exactement la moitié de la puissance (ex. Freezer 50 % vs 100 %)",
    cls: "border-indigo-400/55 bg-indigo-500/20 text-indigo-200",
  },
  {
    id: "w-3x",
    ratio: 3.0,
    shortLabel: "3× moins fort (÷3)",
    label: "Trois fois moins fort (÷3)",
    desc: "En zone de one-shot face à la référence",
    cls: "border-violet-400/55 bg-violet-500/20 text-violet-200",
  },
  {
    id: "w-10x",
    ratio: 10.0,
    shortLabel: "10× moins fort (÷10)",
    label: "Dix fois moins fort (÷10)",
    desc: "Palier entier en dessous (ex. Base vs Oozaru)",
    cls: "border-purple-400/55 bg-purple-500/20 text-purple-200",
  },
  {
    id: "w-50x",
    ratio: 50.0,
    shortLabel: "50× moins fort (÷50)",
    label: "Cinquante fois moins fort (÷50)",
    desc: "Gouffre colossal en dessous (ex. Base vs Super Saiyan)",
    cls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
  },
];

export const POWER_GAP_PRESETS: readonly PowerGapPreset[] = [
  {
    id: "equal",
    ratio: 1.0,
    shortLabel: "= Même niveau",
    label: "Égal / Même niveau (=)",
    desc: "Strictement au même niveau (0 % d'écart)",
    cls: "border-emerald-400/55 bg-emerald-500/20 text-emerald-200",
  },
  {
    id: "micro",
    ratio: 1.05,
    shortLabel: "Quasi égal (+5%)",
    label: "Quasi égal · Micro-avantage (+5%)",
    desc: "Pratiquement égaux, très léger avantage technique ou d'endurance",
    cls: "border-teal-400/55 bg-teal-500/20 text-teal-200",
  },
  {
    id: "slight",
    ratio: 1.15,
    shortLabel: "Un peu + fort (+15%)",
    label: "Un peu plus fort (+15%)",
    desc: "Combat très serré, l'emporte de justesse",
    cls: "border-cyan-400/55 bg-cyan-500/20 text-cyan-200",
  },
  {
    id: "clear",
    ratio: 1.33,
    shortLabel: "Plus fort (+33%)",
    label: "Nettement plus fort (+33%)",
    desc: "Avantage clair et domination des échanges (réf. Vegeta 24k vs Kiwi 18k)",
    cls: "border-sky-400/55 bg-sky-500/20 text-sky-200",
  },
  {
    id: "dominant",
    ratio: 1.5,
    shortLabel: "Domine (×1.5)",
    label: "Domination franche (×1.5)",
    desc: "Domine nettement sans forcer",
    cls: "border-amber-400/55 bg-amber-500/20 text-amber-200",
  },
  {
    id: "double",
    ratio: 2.0,
    shortLabel: "2× plus fort",
    label: "Deux fois plus fort (×2)",
    desc: "Écrase facilement son adversaire",
    cls: "border-orange-400/55 bg-orange-500/20 text-orange-200",
  },
  {
    id: "oneshot",
    ratio: 3.0,
    shortLabel: "One-shot (×3)",
    label: "One-shot / Gouffre (×3)",
    desc: "Met hors combat en un seul coup",
    cls: "border-rose-400/55 bg-rose-500/20 text-rose-200",
  },
  {
    id: "tier-gap",
    ratio: 10.0,
    shortLabel: "Gouffre (×10)",
    label: "Gouffre / Dimension au-dessus (×10)",
    desc: "Écart de palier majeur (ex. Oozaru ×10, Ange vs GoD)",
    cls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
  },
  {
    id: "cosmic-gap",
    ratio: 50.0,
    shortLabel: "Colossal (×50)",
    label: "Gouffre colossal (×50)",
    desc: "Écart gigantesque (ex. Super Saiyan ×50, Grand Prêtre vs Ange)",
    cls: "border-purple-400/55 bg-purple-500/20 text-purple-200",
  },
];

/**
 * Formats a relative power ratio (>= 1) cleanly in French:
 * - 1.00 -> "= 1×"
 * - 1.01..1.49 -> "+5%", "+15%", "+33%"
 * - 1.50..999 -> "×1.5", "×2", "×50"
 * - >= 1000 -> "×1.2 × 10⁴"
 */
export function formatPowerGapRatio(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio <= 1.0005) return "= 1×";
  if (ratio < 1.5) {
    const pct = Math.round((ratio - 1) * 1000) / 10;
    return `+${Number.isInteger(pct) ? pct.toFixed(0) : pct.toFixed(1)}%`;
  }
  if (ratio < 10) {
    const rounded = Math.round(ratio * 100) / 100;
    return `×${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(2).replace(/0$/, "")}`;
  }
  if (ratio < 1000) {
    const rounded = Math.round(ratio * 10) / 10;
    return `×${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}`;
  }
  const exp = Math.floor(Math.log10(ratio));
  const mant = ratio / 10 ** exp;
  return `×${mant.toFixed(1)}×10^${exp}`;
}

/**
 * Parses user input like "+12%", "12%", "1.15", "x2.5", "×50" into a clamped ratio >= 1.
 */
export function parsePowerGapInput(raw: string): number | null {
  const res = parsePowerGapInputWithDirection(raw);
  return res ? res.ratio : null;
}

/**
 * Parses signed/directional power inputs:
 * - "+15%", "15%", "×2", "x50" -> { ratio, direction: "stronger" }
 * - "-25%", "÷2", "/3", "-×4", "0.5" -> { ratio, direction: "weaker" }
 */
export function parsePowerGapInputWithDirection(
  raw: string,
  defaultDirection: PowerGapDirection = "stronger",
): { ratio: number; direction: PowerGapDirection } | null {
  const s = raw.trim().replace(/,/g, ".").replace(/\s+/g, "");
  if (!s) return null;

  if (s.startsWith("-") && s.endsWith("%")) {
    const pct = Number.parseFloat(s.slice(1, -1));
    if (!Number.isFinite(pct) || pct < 0 || pct >= 99.99) return null;
    if (pct === 0) return { ratio: 1, direction: "weaker" };
    return {
      ratio: Math.min(1e9, Math.round((1 / (1 - pct / 100)) * 1000) / 1000),
      direction: "weaker",
    };
  }

  if (s.endsWith("%")) {
    const hasPlus = s.startsWith("+");
    const pct = Number.parseFloat(s.replace(/^[+]/, "").slice(0, -1));
    if (!Number.isFinite(pct) || pct < 0) return null;
    const dir: PowerGapDirection = hasPlus ? "stronger" : defaultDirection;
    if (dir === "weaker") {
      if (pct >= 99.99) return null;
      return {
        ratio: pct === 0 ? 1 : Math.min(1e9, Math.round((1 / (1 - pct / 100)) * 1000) / 1000),
        direction: "weaker",
      };
    }
    return { ratio: Math.min(1e9, Math.max(1, 1 + pct / 100)), direction: "stronger" };
  }

  if (/^(÷|\/|-x|-×)/i.test(s)) {
    const cleaned = s.replace(/^(÷|\/|-x|-×)/i, "");
    const val = Number.parseFloat(cleaned);
    if (!Number.isFinite(val) || val < 1) return null;
    return { ratio: Math.min(1e9, val), direction: "weaker" };
  }

  const hasExplicitMult = /^[+x×]/i.test(s);
  const cleaned = s.replace(/^[+x×]/i, "");
  const val = Number.parseFloat(cleaned);
  if (!Number.isFinite(val) || val <= 0) return null;
  if (val < 1 && !hasExplicitMult) {
    return {
      ratio: Math.min(1e9, Math.round((1 / val) * 1000) / 1000),
      direction: "weaker",
    };
  }
  if (val < 1) return null;
  return { ratio: Math.min(1e9, val), direction: defaultDirection };
}

export function describeCombatGap(
  ratio: number,
  tierComp?: PwsTierComparison | null,
): {
  label: string;
  detail: string;
  cls: string;
  isChasm: boolean;
} {
  if (tierComp?.isInfiniteDimensionalGap) {
    return {
      label: "Gouffre dimensionnel (∞×)",
      detail: `${tierComp.chasmLabel ?? "Écart dimensionnel"} : aucune attaque conventionnelle ne peut combler ce fossé qualitatif.`,
      cls: "border-fuchsia-400/65 bg-fuchsia-500/20 text-fuchsia-100",
      isChasm: true,
    };
  }
  if (!Number.isFinite(ratio) || ratio >= 100) {
    return {
      label: "Gouffre abyssal",
      detail:
        "Écart de plusieurs ordres de grandeur : victoire instantanée, aucune chance pour le plus faible.",
      cls: "border-rose-400/70 bg-rose-600/25 text-rose-100",
      isChasm: true,
    };
  }
  if (ratio >= 4.0 || (tierComp && tierComp.stepDiff >= 3)) {
    return {
      label: "Gouffre / One-shot absolu",
      detail:
        "Écart insurmontable : le plus faible est mis hors combat en un seul coup sans pouvoir résister.",
      cls: "border-rose-400/60 bg-rose-500/20 text-rose-200",
      isChasm: true,
    };
  }
  if (ratio <= 1.01 && (!tierComp || tierComp.stepDiff <= 0)) {
    return {
      label: "Égalité parfaite (50 / 50)",
      detail:
        "Aucun avantage chiffré : le combat se joue à la technique, à l'endurance ou au terrain.",
      cls: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
      isChasm: false,
    };
  }
  if (ratio <= 1.08) {
    return {
      label: "Quasi égaux · Micro-avantage",
      detail: "Combat extrêmement serré ; le mieux classé conserve une très légère marge.",
      cls: "border-teal-400/50 bg-teal-500/15 text-teal-200",
      isChasm: false,
    };
  }
  if (ratio <= 1.22) {
    return {
      label: "Légèrement supérieur",
      detail: "Duel disputé, victoire méritée après un affrontement intense.",
      cls: "border-cyan-400/50 bg-cyan-500/15 text-cyan-200",
      isChasm: false,
    };
  }
  if (ratio <= 1.45) {
    return {
      label: "Avantage net",
      detail: "Domination claire dans les échanges directs (réf. Vegeta 24k vs Kiwi 18k).",
      cls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
      isChasm: false,
    };
  }
  if (ratio <= 2.2) {
    return {
      label: "Domination écrasante",
      detail: "Écart majeur : le plus faible peine à infliger des dégâts sérieux.",
      cls: "border-amber-400/50 bg-amber-500/15 text-amber-200",
      isChasm: false,
    };
  }
  return {
    label: "Écrasement / One-shot",
    detail: "Supériorité massive : l'issue est quasi immédiate sans retenue.",
    cls: "border-rose-400/55 bg-rose-500/15 text-rose-200",
    isChasm: true,
  };
}

/**
 * Formats a hypothetical estimated power index (derived from official BP anchors)
 * clearly in scientific/human notation so it is readable across all 800+ entries.
 */
export function formatHypotheticalBp(log10Power: number): string {
  if (!Number.isFinite(log10Power)) return "—";
  if (log10Power < 6) {
    return Math.round(10 ** log10Power).toLocaleString("fr-FR");
  }
  if (log10Power < 9) {
    return `${(10 ** (log10Power - 6)).toFixed(1).replace(/\.0$/, "")} M`;
  }
  if (log10Power < 12) {
    return `${(10 ** (log10Power - 9)).toFixed(1).replace(/\.0$/, "")} Md`;
  }
  const exp = Math.floor(log10Power);
  const mant = 10 ** (log10Power - exp);
  return `${mant.toFixed(1)}×10^${exp}`;
}

export function hasOfficialNumericBp(officialPowerNote?: string): boolean {
  return parseOfficialBpNumber(officialPowerNote) !== null;
}

/**
 * Computes a log10 hypothetical power index (with min/max uncertainty band) for every
 * active (!hidden) entry:
 * - Entries WITH an official numeric BP are LOCKED as exact anchors (`log10(bp)`).
 * - Entries WITHOUT an official numeric BP chain `gapOverNext` (and optional `gapMin`/`gapMax`)
 *   upward from the nearest official BP anchor below.
 */
export function computeHypotheticalLogPowers(
  entries: ReadonlyArray<{
    id: string;
    rank: number;
    hidden?: boolean;
    tiedWithPrev?: boolean;
    tierId?: PowerConsensusTierId;
    gapOverNext?: number;
    gapTargetId?: string;
    gapDirection?: PowerGapDirection;
    gapConfidence?: PowerGapConfidence;
    gapMin?: number;
    gapMax?: number;
    officialPowerNote?: string;
  }>,
): {
  logPowerById: Map<string, number>;
  logMinById: Map<string, number>;
  logMaxById: Map<string, number>;
  effectiveGapById: Map<string, number>;
  isOfficialAnchorById: Map<string, boolean>;
} {
  const active = entries.filter((e) => !e.hidden && e.rank > 0);
  const logPowerById = new Map<string, number>();
  const logMinById = new Map<string, number>();
  const logMaxById = new Map<string, number>();
  const effectiveGapById = new Map<string, number>();
  const isOfficialAnchorById = new Map<string, boolean>();
  if (active.length === 0) {
    return { logPowerById, logMinById, logMaxById, effectiveGapById, isOfficialAnchorById };
  }

  const bottom = active[active.length - 1]!;
  const bottomBp = parseOfficialBpNumber(bottom.officialPowerNote);
  // Start unanchored bottom entries at ~2 BP (e.g. Puerh / small non-combatants) so they sit cleanly below 5 BP / 10 BP anchors
  let currentLog = bottomBp !== null ? Math.log10(bottomBp) : Math.log10(2);
  let currentLogMin = currentLog;
  let currentLogMax = currentLog;
  logPowerById.set(bottom.id, currentLog);
  logMinById.set(bottom.id, currentLogMin);
  logMaxById.set(bottom.id, currentLogMax);
  effectiveGapById.set(bottom.id, 1.0);
  isOfficialAnchorById.set(bottom.id, bottomBp !== null);

  // Precompute official BP anchors so unanchored entries between two official BP figures
  // interpolate monotonically instead of overshooting or collapsing flat.
  const officialBpByIdx = active.map((e) => parseOfficialBpNumber(e.officialPowerNote));
  const nextAnchorIdxAbove: number[] = Array.from({ length: active.length }, () => -1);
  let lastSeenAnchorIdx = -1;
  for (let idx = 0; idx < active.length; idx++) {
    nextAnchorIdxAbove[idx] = lastSeenAnchorIdx;
    if (officialBpByIdx[idx] !== null) {
      lastSeenAnchorIdx = idx;
    }
  }

  for (let i = active.length - 2; i >= 0; i--) {
    const cur = active[i]!;
    const below = active[i + 1]!;
    const curBp = officialBpByIdx[i]!;
    const belowBp = officialBpByIdx[i + 1]!;

    if (curBp !== null) {
      // Official numeric BP strictly locks the anchor (never inflated by lower unanchored entries)
      const targetLog = Math.log10(curBp);
      const stepRatio =
        belowBp !== null && curBp >= belowBp
          ? curBp / belowBp
          : targetLog >= currentLog
            ? Math.min(1e12, 10 ** (targetLog - currentLog))
            : 1.0;
      currentLog = targetLog;
      currentLogMin = currentLog;
      currentLogMax = currentLog;
      logPowerById.set(cur.id, currentLog);
      logMinById.set(cur.id, currentLogMin);
      logMaxById.set(cur.id, currentLogMax);
      effectiveGapById.set(cur.id, stepRatio);
      isOfficialAnchorById.set(cur.id, true);
      continue;
    }

    isOfficialAnchorById.set(cur.id, false);
    let ratio = 1.12;
    let ratioMin = 1.05;
    let ratioMax = 1.22;

    const anchorAboveIdx = nextAnchorIdxAbove[i]!;
    const anchorAboveBp = anchorAboveIdx >= 0 ? officialBpByIdx[anchorAboveIdx]! : null;
    const anchorAboveLog = anchorAboveBp !== null ? Math.log10(anchorAboveBp) : null;

    if (below.tiedWithPrev || cur.rank === below.rank) {
      ratio = 1.0;
      ratioMin = 1.0;
      ratioMax = 1.0;
    } else if (
      !cur.gapTargetId &&
      typeof cur.gapOverNext === "number" &&
      Number.isFinite(cur.gapOverNext) &&
      cur.gapOverNext >= 1
    ) {
      ratio = cur.gapDirection === "weaker" ? 1 : cur.gapOverNext;
      if (cur.gapConfidence) {
        const bounds = computeConfidenceBounds(ratio, cur.gapConfidence);
        ratioMin = bounds.gapMin;
        ratioMax = bounds.gapMax;
      } else {
        ratioMin =
          typeof cur.gapMin === "number" && Number.isFinite(cur.gapMin) && cur.gapMin >= 1
            ? Math.min(ratio, cur.gapMin)
            : ratio;
        ratioMax =
          typeof cur.gapMax === "number" && Number.isFinite(cur.gapMax) && cur.gapMax >= ratio
            ? cur.gapMax
            : ratio;
      }
    } else if (anchorAboveLog !== null) {
      // Stay strictly calibrated below the next locked official BP anchor above (never fire huge unanchored tier jumps below a known BP)
      if (anchorAboveLog > currentLog) {
        let remainingSteps = 1;
        for (let k = i; k > anchorAboveIdx; k--) {
          const a = active[k]!;
          const b = active[k - 1]!;
          if (a.rank !== b.rank && !a.tiedWithPrev) remainingSteps += 1;
        }
        const stepLog = Math.max(
          0.005,
          Math.min(0.6, (anchorAboveLog - currentLog) / remainingSteps),
        );
        ratio = 10 ** stepLog;
        ratioMin = 10 ** (stepLog * 0.8);
        ratioMax = 10 ** (stepLog * 1.2);
      } else {
        ratio = 1.0;
        ratioMin = 1.0;
        ratioMax = 1.0;
      }
    } else if (cur.tierId && below.tierId && cur.tierId !== below.tierId) {
      const tc = comparePwsTiers(cur.tierId, below.tierId);
      if (tc.isInfiniteDimensionalGap) {
        // Dimensional / infinite qualitative leap (e.g. 3-A -> Low 2-C, 2-C -> Low 1-C, Low 1-C -> 1-C)
        ratio = 1000;
        ratioMin = 100;
        ratioMax = 10000;
      } else if (tc.stepDiff >= 2) {
        // Multi-subtier / major cosmological boundary (e.g. Planet -> Star, Solar -> Galaxy)
        ratio = 25;
        ratioMin = 10;
        ratioMax = 100;
      } else {
        // Adjacent sub-tier boundary
        ratio = 3.5;
        ratioMin = 2.0;
        ratioMax = 8.0;
      }
    } else {
      ratio = 1.12;
      ratioMin = 1.05;
      ratioMax = 1.25;
    }

    currentLog += Math.log10(Math.max(1, ratio));
    currentLogMin += Math.log10(Math.max(1, ratioMin));
    currentLogMax += Math.log10(Math.max(1, ratioMax));
    logPowerById.set(cur.id, currentLog);
    logMinById.set(cur.id, currentLogMin);
    logMaxById.set(cur.id, currentLogMax);
    effectiveGapById.set(cur.id, ratio);
  }

  // Pass 2: Resolve explicit direct character mentions (gapTargetId + gapDirection "stronger" | "weaker")
  // Iteratively propagate chained mentions (e.g. Base -> SSJ x50 -> SSJ2 x2 -> SSJ3 x4, or 50% = ÷2 of 100%)
  // while NEVER overriding locked official BP anchors.
  const directRefs = active.filter(
    (e) =>
      !isOfficialAnchorById.get(e.id) &&
      Boolean(e.gapTargetId) &&
      e.gapTargetId !== e.id &&
      typeof e.gapOverNext === "number" &&
      Number.isFinite(e.gapOverNext) &&
      e.gapOverNext >= 1,
  );
  // Iterate bottom-to-top (stronger entries typically reference weaker anchors) then top-to-bottom,
  // up to 64 passes with early exit when converged — handles deep multi-saga DAG chains in ~2-4 passes.
  for (let pass = 0; pass < 64 && directRefs.length > 0; pass++) {
    let changed = false;
    const orderedRefs = pass % 2 === 0 ? [...directRefs].reverse() : directRefs;
    for (const cur of orderedRefs) {
      const targetId = cur.gapTargetId!;
      const tLog = logPowerById.get(targetId);
      if (tLog === undefined) continue;
      const tMin = logMinById.get(targetId) ?? tLog;
      const tMax = logMaxById.get(targetId) ?? tLog;

      const r = cur.gapOverNext!;
      const bounds = cur.gapConfidence
        ? computeConfidenceBounds(r, cur.gapConfidence)
        : {
            gapMin: typeof cur.gapMin === "number" && cur.gapMin >= 1 ? Math.min(r, cur.gapMin) : r,
            gapMax: typeof cur.gapMax === "number" && cur.gapMax >= r ? cur.gapMax : r,
          };

      const isWeaker = cur.gapDirection === "weaker";
      const nextLog = isWeaker ? tLog - Math.log10(r) : tLog + Math.log10(r);
      const nextMin = isWeaker
        ? tMin - Math.log10(bounds.gapMax)
        : tMin + Math.log10(bounds.gapMin);
      const nextMax = isWeaker
        ? tMax - Math.log10(bounds.gapMin)
        : tMax + Math.log10(bounds.gapMax);

      if (Math.abs((logPowerById.get(cur.id) ?? 0) - nextLog) > 1e-6) {
        logPowerById.set(cur.id, nextLog);
        logMinById.set(cur.id, nextMin);
        logMaxById.set(cur.id, nextMax);
        effectiveGapById.set(cur.id, r);
        changed = true;
      }
    }
    if (!changed) break;
  }

  return { logPowerById, logMinById, logMaxById, effectiveGapById, isOfficialAnchorById };
}

export interface DuelWinProbabilityResult {
  leftPct: number;
  rightPct: number;
  /** Non-null when the weaker fighter has strictly 0% chance of winning */
  noChanceSide: "left" | "right" | null;
  /** Short authoritative verdict (e.g. "Victoire certaine (100 %) · Aucune chance pour X") */
  verdictLabel: string;
  /** Explicit explanation when a fighter has 0% chance */
  noChanceReason: string | null;
  isDimensionalGap: boolean;
  tierGapSteps: number;
  factors: string[];
}

export interface DuelWinFighterInput {
  name: string;
  formLabel: string;
  rank?: number;
  tierId?: PowerConsensusTierId;
  speedTier?: PwsSpeedTier;
  feats?: PowerConsensusFeatTag[];
}

/**
 * Estimates 1v1 combat win probability (%) in visual order [left vs right] from:
 * 1. Exact relative power ratio (locked official BP anchors + calibrated gap chain)
 * 2. Dimensional / Tier hierarchy (Tier 1-C vs 2-C, 2-C vs 3-A, etc.)
 * 3. Speed tier blitz differential
 * 4. Non-raw-power combat factors (Immortality, Regeneration, Hax, UI, Fusion time limit)
 *
 * Explicitly outputs 100 % / 0 % ("Aucune chance") whenever the power, tier, or dimensional
 * gap is insurmountable instead of capping artificially at 99 % / 1 %.
 */
export function computeDuelWinProbability(
  left: DuelWinFighterInput,
  right: DuelWinFighterInput,
  leftOverRightRatio: number,
): DuelWinProbabilityResult {
  const safeRatio = !Number.isFinite(leftOverRightRatio)
    ? leftOverRightRatio > 0
      ? 1e12
      : 1e-12
    : Math.max(1e-12, Math.min(1e12, leftOverRightRatio));

  const leftFavored =
    safeRatio > 1.0005 ||
    (Math.abs(safeRatio - 1) <= 0.0005 && (left.rank ?? 9999) < (right.rank ?? 9999));
  const rightFavored =
    safeRatio < 0.9995 ||
    (Math.abs(safeRatio - 1) <= 0.0005 && (right.rank ?? 9999) < (left.rank ?? 9999));

  const absRatio = leftFavored ? safeRatio : rightFavored ? 1 / safeRatio : 1;
  const strong = leftFavored ? left : right;
  const weak = leftFavored ? right : left;
  const strongSide: "left" | "right" = leftFavored ? "left" : "right";
  const weakSide: "left" | "right" = leftFavored ? "right" : "left";

  const tierComp =
    strong.tierId && weak.tierId ? comparePwsTiers(strong.tierId, weak.tierId) : null;
  const isDimensionalGap = Boolean(tierComp?.isInfiniteDimensionalGap);
  const tierGapSteps = Math.max(0, tierComp?.stepDiff ?? 0);

  const strongSpeedIdx = getPwsSpeedRankIndex(strong.speedTier);
  const weakSpeedIdx = getPwsSpeedRankIndex(weak.speedTier);
  // Positive speedAdvantage means the stronger fighter is also faster
  const speedAdvantage = weakSpeedIdx - strongSpeedIdx;

  const strongFeats = strong.feats ?? [];
  const weakFeats = weak.feats ?? [];
  const weakHasImmortality = weakFeats.includes("immortalite");
  const weakHasHax = weakFeats.includes("hax");
  const strongHasHax = strongFeats.includes("hax");

  const factors: string[] = [];
  if (tierComp?.chasmLabel) {
    factors.push(tierComp.chasmLabel);
  }
  if (Math.abs(speedAdvantage) >= 2 && strong.speedTier && weak.speedTier) {
    if (speedAdvantage >= 2) {
      factors.push(`Blitz de vitesse (${strong.name} ${strong.speedTier} vs ${weak.speedTier})`);
    } else {
      factors.push(`Avantage vitesse (${weak.name} ${weak.speedTier} vs ${strong.speedTier})`);
    }
  }

  // ── HARD 100 % / 0 % ("AUCUNE CHANCE") GATES ──
  const buildNoChance = (reason: string): DuelWinProbabilityResult => ({
    leftPct: strongSide === "left" ? 100 : 0,
    rightPct: strongSide === "right" ? 100 : 0,
    noChanceSide: weakSide,
    verdictLabel: `Victoire certaine (100 %) · Aucune chance pour ${weak.name}`,
    noChanceReason: reason,
    isDimensionalGap,
    tierGapSteps,
    factors: factors.slice(0, 4),
  });

  if (leftFavored || rightFavored) {
    // 1. Higher-dimensional / infinite qualitative chasm -> strictly 0% chance
    if (isDimensionalGap) {
      return buildNoChance(
        `${tierComp?.chasmLabel ?? "Gouffre dimensionnel"} — aucune attaque de ${weak.name} ne peut affecter ${strong.name}.`,
      );
    }

    // 2. Multi-tier cosmological chasm (>= 3 subtiers apart, e.g. 4-B vs 5-B or 3-A vs 5-A)
    if (tierGapSteps >= 3 && !(weakHasImmortality && !strongHasHax && absRatio < 10)) {
      return buildNoChance(
        `Écart de Tier insurmontable (${strong.tierId} vs ${weak.tierId}, +${tierGapSteps} paliers) — ${weak.name} est totalement dépassé.`,
      );
    }

    // 3. Overwhelming numerical power ratio (>= x15 even with traits, or >= x4 without immortality/hax)
    if (absRatio >= 15) {
      return buildNoChance(
        `Gouffre de puissance écrasant (${formatPowerGapRatio(absRatio)}) — dans Dragon Ball, un tel écart de Ki neutralise tout recours et conclut en un coup.`,
      );
    }
    if (absRatio >= 4.0 && !weakHasImmortality && !weakHasHax) {
      return buildNoChance(
        `Rapport de force insurmontable (${formatPowerGapRatio(absRatio)}) — one-shot instantané sans contre-mesure viable pour ${weak.name}.`,
      );
    }

    // 4. One-shot ratio (>= x2.5) compounded by a decisive speed blitz (>= 2 speed tiers) or higher Tier
    if (absRatio >= 2.5 && (speedAdvantage >= 2 || tierGapSteps >= 2) && !weakHasImmortality) {
      return buildNoChance(
        `Supériorité combinée (${formatPowerGapRatio(absRatio)}${speedAdvantage >= 2 ? ` + blitz ${strong.speedTier}` : ""}${tierGapSteps >= 2 ? ` + Tier ${strong.tierId}` : ""}) — ${weak.name} n'a aucune ouverture.`,
      );
    }
  }

  // ── CALIBRATED LOGISTIC PROBABILITY FOR COMPETITIVE / CLOSE FIGHTS ──
  // log10(1.00)=0 -> 50%, 1.05 -> 57%, 1.15 -> 70%, 1.25 -> 79%, 1.33 -> 84%, 1.50 -> 92%, 2.0 -> 98%, 3.0 -> 99%
  const logR = Math.log10(safeRatio);
  let probLeft = 1 / (1 + Math.exp(-13.5 * logR));

  // Speed modifier for competitive fights
  if (Math.abs(speedAdvantage) >= 2 && absRatio < 4) {
    const speedShift = Math.min(0.08, Math.abs(speedAdvantage) * 0.025);
    const speedDir =
      speedAdvantage > 0 ? (strongSide === "left" ? 1 : -1) : strongSide === "left" ? -1 : 1;
    probLeft += speedShift * speedDir;
  }

  // Trait modifiers (matter most when raw power gap is < x2.5)
  const closeness = Math.max(0, 1 - Math.abs(logR) / 0.4);
  if (closeness > 0.08) {
    const scoreTraits = (e: DuelWinFighterInput) => {
      let delta = 0;
      const feats = e.feats ?? [];
      const hay = `${e.name} ${e.formLabel}`.toLowerCase();
      if (feats.includes("immortalite")) {
        delta += 0.09 * closeness;
        factors.push(`${e.name} : Immortalité`);
      }
      if (feats.includes("regeneration")) {
        delta += 0.04 * closeness;
        factors.push(`${e.name} : Régénération`);
      }
      if (feats.includes("hax")) {
        delta += 0.05 * closeness;
        factors.push(`${e.name} : Hax / Technique spéciale`);
      }
      if (/\b(vegetto|vegito|gogeta|gotenks|kefla)\b/.test(hay) && !/100 ans/.test(hay)) {
        delta -= 0.04 * closeness;
        factors.push(`${e.name} : Limite de temps de fusion`);
      }
      if (/ultra instinct/.test(hay)) {
        delta += 0.03 * closeness;
        factors.push(`${e.name} : Esquive réflexe (Ultra Instinct)`);
      }
      return delta;
    };
    probLeft += scoreTraits(left) - scoreTraits(right);
  }

  const leftPct = Math.max(0, Math.min(100, Math.round(probLeft * 100)));
  const rightPct = 100 - leftPct;
  const noChanceSide = leftPct === 0 ? "left" : rightPct === 0 ? "right" : null;

  let verdictLabel = "Combat équilibré (50 / 50)";
  if (noChanceSide) {
    const loser = noChanceSide === "left" ? left.name : right.name;
    verdictLabel = `Victoire certaine (100 %) · Aucune chance pour ${loser}`;
  } else if (Math.abs(leftPct - rightPct) <= 6) {
    verdictLabel = "Duel indécis · Extrêmement serré";
  } else if (Math.abs(leftPct - rightPct) <= 24) {
    verdictLabel = `Léger avantage pour ${leftPct > rightPct ? left.name : right.name}`;
  } else if (Math.abs(leftPct - rightPct) <= 64) {
    verdictLabel = `Avantage net pour ${leftPct > rightPct ? left.name : right.name}`;
  } else {
    verdictLabel = `Domination écrasante de ${leftPct > rightPct ? left.name : right.name}`;
  }

  return {
    leftPct,
    rightPct,
    noChanceSide,
    verdictLabel,
    noChanceReason: noChanceSide
      ? `Écart trop important (${formatPowerGapRatio(absRatio)}) pour laisser une ouverture réaliste.`
      : null,
    isDimensionalGap,
    tierGapSteps,
    factors: factors.slice(0, 4),
  };
}

export interface PwsAuditIssue {
  id: string;
  kind:
    | "form_inversion"
    | "bp_inversion"
    | "multiplier_violation"
    | "missing_image"
    | "missing_source";
  severity: "high" | "medium" | "low";
  entryId: string;
  otherEntryId?: string;
  message: string;
}

export function parseOfficialBpNumber(raw?: string): number | null {
  if (!raw) return null;
  if (/ki[lr]i/i.test(raw)) return null; // Kili / Kiri is Babidi's unit, not Scouter BP
  const cleaned = raw.replace(/\s+/g, "").replace(/,/g, ".");
  const m = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  let val = Number(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const lower = raw.toLowerCase();
  if (lower.includes("milliard") || lower.includes("billion")) val *= 1e9;
  else if (lower.includes("million")) val *= 1e6;
  return val;
}

function formLadderLevel(formLabel: string, name: string): number | null {
  const hay = `${name} ${formLabel}`.toLowerCase();
  if (/ultra instinct|ultra ego|beast/.test(hay)) return 7;
  if (/super saiyan blue|ssjb|ssgss|\bros[eé]\b/.test(hay)) return 6;
  if (/super saiyan god|ssjg/.test(hay)) return 5;
  if (/super saiyan 4|\bssj4\b/.test(hay)) return 5;
  if (/super saiyan 3|\bssj3\b/.test(hay)) return 4;
  if (/super saiyan 2|\bssj2\b/.test(hay)) return 3;
  if (/super saiyan|\bssj\b/.test(hay)) return 2;
  if (/forme de base|base\b|normal/.test(hay)) return 1;
  return null;
}

/**
 * Automated PWS consistency audit: detects form inversions in the same saga,
 * official Battle Power inversions, missing portraits, and missing sources.
 */
export function runPwsConsistencyAudit(
  entries: ReadonlyArray<{
    id: string;
    rank: number;
    hidden?: boolean;
    sagaId: PowerConsensusSagaId;
    wikiSlug: string;
    name: string;
    formLabel: string;
    officialPowerNote?: string;
    imageUrl: string | null;
    source: string;
  }>,
): PwsAuditIssue[] {
  const issues: PwsAuditIssue[] = [];
  const active = entries.filter((e) => !e.hidden && e.rank > 0);

  // 1. Form ladder inversions for the same character in the same saga
  const byCharSaga = new Map<string, typeof active>();
  for (const e of active) {
    const key = `${e.wikiSlug}::${e.sagaId}`;
    const arr = byCharSaga.get(key) ?? [];
    arr.push(e);
    byCharSaga.set(key, arr);
  }
  for (const group of byCharSaga.values()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i]!;
        const b = group[j]!;
        const la = formLadderLevel(a.formLabel, a.name);
        const lb = formLadderLevel(b.formLabel, b.name);
        if (la !== null && lb !== null && la !== lb) {
          const higher = la > lb ? a : b;
          const lower = la > lb ? b : a;
          if (higher.rank > lower.rank) {
            issues.push({
              id: `form-${higher.id}-${lower.id}`,
              kind: "form_inversion",
              severity: "high",
              entryId: higher.id,
              otherEntryId: lower.id,
              message: `${higher.name} (${higher.formLabel}, #${higher.rank}) est classé sous ${lower.name} (${lower.formLabel}, #${lower.rank}) dans la même saga.`,
            });
          }
        }
      }
    }
  }

  // 2. Official BP inversions within the same saga
  const bySaga = new Map<string, Array<{ entry: (typeof active)[number]; bp: number }>>();
  for (const e of active) {
    const bp = parseOfficialBpNumber(e.officialPowerNote);
    if (bp !== null) {
      const arr = bySaga.get(e.sagaId) ?? [];
      arr.push({ entry: e, bp });
      bySaga.set(e.sagaId, arr);
    }
  }
  for (const group of bySaga.values()) {
    const sortedByRank = [...group].sort((a, b) => a.entry.rank - b.entry.rank);
    for (let i = 0; i < sortedByRank.length - 1; i++) {
      const cur = sortedByRank[i]!;
      const next = sortedByRank[i + 1]!;
      if (next.bp > cur.bp * 1.15 && next.entry.rank > cur.entry.rank) {
        issues.push({
          id: `bp-${next.entry.id}-${cur.entry.id}`,
          kind: "bp_inversion",
          severity: "medium",
          entryId: next.entry.id,
          otherEntryId: cur.entry.id,
          message: `${next.entry.name} (${next.entry.officialPowerNote}, #${next.entry.rank}) a un BP officiel supérieur à ${cur.entry.name} (${cur.entry.officialPowerNote}, #${cur.entry.rank}).`,
        });
      }
    }
  }

  // 2b. Official transformation multiplier checks (e.g. Base -> SSJ >= ×50, SSJ -> SSJ2 >= ×2, SSJ2 -> SSJ3 >= ×4)
  const { logPowerById } = computeHypotheticalLogPowers(active);
  for (const group of byCharSaga.values()) {
    if (group.length < 2) continue;
    const base = group.find((e) => formLadderLevel(e.formLabel, e.name) === 1);
    const ssj = group.find((e) => formLadderLevel(e.formLabel, e.name) === 2);
    const ssj2 = group.find((e) => formLadderLevel(e.formLabel, e.name) === 3);
    const ssj3 = group.find((e) => formLadderLevel(e.formLabel, e.name) === 4);
    const checkMult = (
      low: (typeof active)[number] | undefined,
      high: (typeof active)[number] | undefined,
      minRatio: number,
      label: string,
    ) => {
      if (!low || !high || high.rank >= low.rank) return;
      const ratio = 10 ** ((logPowerById.get(high.id) ?? 1) - (logPowerById.get(low.id) ?? 1));
      if (ratio < minRatio * 0.85) {
        issues.push({
          id: `mult-${high.id}-${low.id}`,
          kind: "multiplier_violation",
          severity: "medium",
          entryId: high.id,
          otherEntryId: low.id,
          message: `${high.name} (${high.formLabel}) n'est qu'à ${formatPowerGapRatio(ratio)} de ${low.formLabel} (multiplicateur officiel ${label}).`,
        });
      }
    };
    checkMult(base, ssj, 50, "SSJ ×50 · Daizenshuu 7 / SEG");
    checkMult(ssj, ssj2, 2, "SSJ2 ×2 SSJ · SEG");
    checkMult(ssj2, ssj3, 4, "SSJ3 ×4 SSJ2 · SEG");
  }

  // 3. Missing image or source
  for (const e of active) {
    if (!e.imageUrl) {
      issues.push({
        id: `img-${e.id}`,
        kind: "missing_image",
        severity: "low",
        entryId: e.id,
        message: `${e.name} (#${e.rank}) n'a pas encore d'illustration.`,
      });
    }
    if (!e.source || e.source.trim().length < 3) {
      issues.push({
        id: `src-${e.id}`,
        kind: "missing_source",
        severity: "low",
        entryId: e.id,
        message: `${e.name} (#${e.rank}) n'a pas de source renseignée.`,
      });
    }
  }

  return issues.slice(0, 120);
}
