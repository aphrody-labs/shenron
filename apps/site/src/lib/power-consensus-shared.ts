// SPDX-License-Identifier: Apache-2.0
/**
 * Client-safe shared types, Tier metadata, Continuity definitions,
 * Feat tags, Official Multipliers, Snapshots, Audit Engine, Scaling Links
 * and Ex-aequo rank computation for Dragon Ball FR Power Scaling (/pws).
 */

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

export type PowerConsensusTierId =
  | "tier-0-cosmique"
  | "tier-1-divin"
  | "tier-2-universel"
  | "tier-3-galactique"
  | "tier-4-solaire"
  | "tier-5-planetaire"
  | "tier-6-martial";

export type PowerConsensusContinuityId =
  | "all"
  | "manga-canon"
  | "anime-toei"
  | "dbgt"
  | "sdbh-jeux";

export type PowerConsensusScalingOp = ">" | ">=" | "≈" | "≫" | "one-shot";

export type PowerConsensusFeatTag =
  | "multiversel"
  | "universel"
  | "galactique"
  | "solaire"
  | "planetaire"
  | "hax"
  | "immortalite"
  | "regeneration"
  | "vitesse-mftl";

export interface PowerConsensusFeatMeta {
  id: PowerConsensusFeatTag;
  label: string;
  shortLabel: string;
  cls: string;
}

export const POWER_CONSENSUS_FEATS: readonly PowerConsensusFeatMeta[] = [
  {
    id: "multiversel",
    label: "Multiversel / Cosmique",
    shortLabel: "Multiversel",
    cls: "border-amber-300/60 bg-amber-400/20 text-amber-200",
  },
  {
    id: "universel",
    label: "Destruction Universelle",
    shortLabel: "Universel",
    cls: "border-cyan-400/55 bg-cyan-500/20 text-cyan-200",
  },
  {
    id: "galactique",
    label: "Niveau Galactique",
    shortLabel: "Galactique",
    cls: "border-violet-400/55 bg-violet-500/20 text-violet-200",
  },
  {
    id: "solaire",
    label: "Système Solaire",
    shortLabel: "Solaire",
    cls: "border-emerald-400/55 bg-emerald-500/20 text-emerald-200",
  },
  {
    id: "planetaire",
    label: "Planétaire / Stellaire",
    shortLabel: "Planétaire",
    cls: "border-orange-400/55 bg-orange-500/20 text-orange-200",
  },
  {
    id: "hax",
    label: "Hax / Hakai / Magie / Temps",
    shortLabel: "Hax",
    cls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
  },
  {
    id: "immortalite",
    label: "Immortalité / Invulnérabilité",
    shortLabel: "Immortel",
    cls: "border-yellow-300/55 bg-yellow-400/20 text-yellow-200",
  },
  {
    id: "regeneration",
    label: "Régénération cellulaire / magique",
    shortLabel: "Régén.",
    cls: "border-pink-400/55 bg-pink-500/20 text-pink-200",
  },
  {
    id: "vitesse-mftl",
    label: "Vitesse MFTL+ / Téléportation",
    shortLabel: "MFTL+",
    cls: "border-sky-400/55 bg-sky-500/20 text-sky-200",
  },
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

export interface PowerConsensusTierMeta {
  id: PowerConsensusTierId;
  shortLabel: string;
  label: string;
  badgeCls: string;
  accentHex: string;
}

export const POWER_CONSENSUS_TIERS: readonly PowerConsensusTierMeta[] = [
  {
    id: "tier-0-cosmique",
    shortLabel: "T0",
    label: "Tier 0 · Multiversel (12 Univers)",
    badgeCls: "border-amber-300/60 bg-amber-400/20 text-amber-200",
    accentHex: "#fbbf24",
  },
  {
    id: "tier-1-divin",
    shortLabel: "T1",
    label: "Tier 1 · Divin / Macrocosme+",
    badgeCls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
    accentHex: "#e879f9",
  },
  {
    id: "tier-2-universel",
    shortLabel: "T2",
    label: "Tier 2 · Macrocosme (Univers 7)",
    badgeCls: "border-cyan-400/55 bg-cyan-500/20 text-cyan-200",
    accentHex: "#22d3ee",
  },
  {
    id: "tier-3-galactique",
    shortLabel: "T3",
    label: "Tier 3 · Universel+ / Autre Monde",
    badgeCls: "border-violet-400/55 bg-violet-500/20 text-violet-200",
    accentHex: "#a78bfa",
  },
  {
    id: "tier-4-solaire",
    shortLabel: "T4",
    label: "Tier 4 · Univers Mortel (Fini · JGS 5)",
    badgeCls: "border-emerald-400/55 bg-emerald-500/20 text-emerald-200",
    accentHex: "#34d399",
  },
  {
    id: "tier-5-planetaire",
    shortLabel: "T5",
    label: "Tier 5 · Planétaire / Stellaire",
    badgeCls: "border-orange-400/55 bg-orange-500/20 text-orange-200",
    accentHex: "#fb923c",
  },
  {
    id: "tier-6-martial",
    shortLabel: "T6",
    label: "Tier 6 · Martial / Terrien",
    badgeCls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
    accentHex: "#38bdf8",
  },
];

export const VALID_TIER_IDS = new Set<PowerConsensusTierId>(
  POWER_CONSENSUS_TIERS.map((t) => t.id),
);

export const VALID_SCALING_OPS = new Set<PowerConsensusScalingOp>([
  ">",
  ">=",
  "≈",
  "≫",
  "one-shot",
]);

export interface PowerConsensusContinuityMeta {
  id: PowerConsensusContinuityId;
  label: string;
  shortLabel: string;
  sagas: readonly PowerConsensusSagaId[] | null;
}

export const POWER_CONSENSUS_CONTINUITIES: readonly PowerConsensusContinuityMeta[] = [
  {
    id: "all",
    label: "Global (Toute l'œuvre)",
    shortLabel: "Global",
    sagas: null,
  },
  {
    id: "manga-canon",
    label: "Manga + Daima + DBS",
    shortLabel: "Manga & DBS",
    sagas: [
      "db-classique",
      "saiyan",
      "namek",
      "cell",
      "majin-buu",
      "daima",
      "battle-of-gods",
      "resurrection-f",
      "champa",
      "goku-black",
      "tdp",
      "broly-dbs",
      "moro",
      "granola",
      "black-frieza-super-hero",
    ],
  },
  {
    id: "anime-toei",
    label: "Anime & Films DBZ",
    shortLabel: "Anime Toei",
    sagas: [
      "db-classique",
      "saiyan",
      "namek",
      "cell",
      "majin-buu",
      "films-dbz",
      "battle-of-gods",
      "resurrection-f",
      "champa",
      "goku-black",
      "tdp",
      "broly-dbs",
    ],
  },
  {
    id: "dbgt",
    label: "Dragon Ball GT",
    shortLabel: "DBGT",
    sagas: ["dbgt"],
  },
  {
    id: "sdbh-jeux",
    label: "SDBH, Xenoverse & Hors-série",
    shortLabel: "SDBH & Jeux",
    sagas: ["sdbh-xenoverse", "hors-serie"],
  },
];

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
  if (/super saiyan 3|\bssj3\b/.test(hay)) {
    return { label: "Super Saiyan 3", factor: "×400 (×4 SSJ2)", source: "Super Exciting Guide p. 62" };
  }
  if (/super saiyan 2|\bssj2\b/.test(hay)) {
    return { label: "Super Saiyan 2", factor: "×100 (×2 SSJ)", source: "Super Exciting Guide p. 62" };
  }
  if (
    /super saiyan\b|\bssj\b/.test(hay) &&
    !/blue|god|ros[eé]|ssjb|ssjg|ssj4|ssj3|ssj2|4/.test(hay)
  ) {
    return { label: "Super Saiyan", factor: "×50", source: "Daizenshuu 7 & SEG p. 62" };
  }
  if (/vegetto|vegito|kefla|kafla|zamasu fusion/.test(hay)) {
    return { label: "Fusion Potara", factor: "A × B (SEG)", source: "Super Exciting Guide p. 63" };
  }
  if (/gogeta|gotenks/.test(hay)) {
    return { label: "Fusion Métamol", factor: "Somme × dizaines", source: "DBS : Broly & SEG" };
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

export function isFullAngelEntry(entry: { wikiSlug: string; name: string; formLabel: string }): boolean {
  const slug = entry.wikiSlug.toLowerCase();
  if (/merus/.test(slug)) return false;
  return FULL_ANGEL_SLUG_RE.test(slug) || FULL_ANGEL_SLUG_RE.test(entry.name.toLowerCase());
}

/**
 * Automatically derives a Power Tier from rank & metadata if no manual tierId override is set.
 */
export function deriveDefaultTierId(entry: {
  rank: number;
  hidden?: boolean;
  sagaId: PowerConsensusSagaId;
  wikiSlug: string;
  name: string;
  formLabel: string;
}): PowerConsensusTierId {
  const hay = `${entry.wikiSlug} ${entry.name} ${entry.formLabel}`.toLowerCase();
  if (
    /\b(zeno|zen-o|daishinkan|grand-pretre|super-shenron|zalama)\b/.test(hay) ||
    isFullAngelEntry(entry)
  ) {
    return "tier-0-cosmique";
  }
  if (
    /\b(beerus|bills|champa|vermoudh|belmod|quitela|liquir|iwan|heles|moscow|mosco|arak|sidra|rhumush|rumsshi|geene|merus|black-freezer|black freezer|gohan beast|ultra instinct|ultra ego|moro|granola|gas|jiren|broly)\b/.test(
      hay,
    ) ||
    (entry.rank > 0 && entry.rank <= 45)
  ) {
    return "tier-1-divin";
  }
  if (
    entry.sagaId === "sdbh-xenoverse" ||
    entry.sagaId === "black-frieza-super-hero" ||
    entry.sagaId === "granola" ||
    entry.sagaId === "broly-dbs" ||
    entry.sagaId === "moro" ||
    entry.sagaId === "tdp" ||
    entry.sagaId === "goku-black" ||
    entry.sagaId === "champa" ||
    entry.sagaId === "resurrection-f" ||
    entry.sagaId === "battle-of-gods" ||
    entry.sagaId === "dbgt" ||
    entry.sagaId === "daima"
  ) {
    if (entry.rank > 0 && entry.rank <= 260) return "tier-2-universel";
  }
  if (entry.sagaId === "majin-buu" || entry.sagaId === "films-dbz") {
    if (entry.rank > 0 && entry.rank <= 420) return "tier-3-galactique";
  }
  if (entry.sagaId === "cell") {
    if (entry.rank > 0 && entry.rank <= 560) return "tier-4-solaire";
  }
  // Namek: Freezer 2nd Form (>= 1M BP) & above are cited as threatening the finite Living Universe (DBZ Ep. 82 & Jump Gold Selection 5)
  if (entry.sagaId === "namek") {
    if (
      /\b(freezer|frieza|goku.*ssj|super saiyan|piccolo.*nail|vegeta.*zenkai final)\b/.test(hay) &&
      !/1[eè]re forme|premi[eè]re forme|530/.test(hay)
    ) {
      return "tier-4-solaire";
    }
    if (entry.rank > 0 && entry.rank <= 700) return "tier-5-planetaire";
  }
  if (entry.sagaId === "saiyan") {
    if (entry.rank > 0 && entry.rank <= 700) return "tier-5-planetaire";
  }
  if (entry.rank > 0 && entry.rank <= 180) return "tier-2-universel";
  if (entry.rank > 0 && entry.rank <= 340) return "tier-3-galactique";
  if (entry.rank > 0 && entry.rank <= 480) return "tier-4-solaire";
  if (entry.rank > 0 && entry.rank <= 640) return "tier-5-planetaire";
  return "tier-6-martial";
}

export function getTierMeta(tierId: PowerConsensusTierId): PowerConsensusTierMeta {
  return (
    POWER_CONSENSUS_TIERS.find((t) => t.id === tierId) ??
    POWER_CONSENSUS_TIERS[POWER_CONSENSUS_TIERS.length - 1]!
  );
}

export function deriveDefaultFeats(entry: {
  tierId?: PowerConsensusTierId;
  wikiSlug: string;
  name: string;
  formLabel: string;
  justification: string;
}): PowerConsensusFeatTag[] {
  const hay = `${entry.wikiSlug} ${entry.name} ${entry.formLabel} ${entry.justification}`.toLowerCase();
  const tags: PowerConsensusFeatTag[] = [];
  if (entry.tierId === "tier-0-cosmique") tags.push("multiversel");
  else if (
    entry.tierId === "tier-1-divin" ||
    entry.tierId === "tier-2-universel" ||
    entry.tierId === "tier-3-galactique" ||
    entry.tierId === "tier-4-solaire"
  ) {
    tags.push("universel");
  } else if (entry.tierId === "tier-5-planetaire") {
    tags.push("planetaire");
  }

  if (/\b(hakai|destruction|temps|hit|guldo|babidi|buu|moro|zeno|ange|whis|vados|mafuba|dabra|janemba)\b/.test(hay)) {
    tags.push("hax");
  }
  if (/\b(immortel|zamasu|garlic)\b/.test(hay)) {
    tags.push("immortalite");
  }
  if (/\b(buu|boo|cell|piccolo|namek|zamasu|moro|metal-cooler)\b/.test(hay)) {
    tags.push("regeneration");
  }
  if (
    entry.tierId === "tier-0-cosmique" ||
    entry.tierId === "tier-1-divin" ||
    /\b(dyspo|whis|vados|instant|t[eé]l[eé]portation|ultra instinct)\b/.test(hay)
  ) {
    tags.push("vitesse-mftl");
  }
  return tags.slice(0, 3);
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

export const POWER_GAP_PRESETS: readonly PowerGapPreset[] = [
  {
    id: "equal",
    ratio: 1.0,
    shortLabel: "= 1×",
    label: "Égal / Ex-æquo (=)",
    desc: "Strictement au même niveau (0 % d'écart)",
    cls: "border-emerald-400/55 bg-emerald-500/20 text-emerald-200",
  },
  {
    id: "micro",
    ratio: 1.05,
    shortLabel: "+5%",
    label: "Quasi égal · Micro-avantage (+5%)",
    desc: "Pratiquement égaux, très léger avantage technique ou d'endurance",
    cls: "border-teal-400/55 bg-teal-500/20 text-teal-200",
  },
  {
    id: "slight",
    ratio: 1.15,
    shortLabel: "+15%",
    label: "Légèrement supérieur (+15%)",
    desc: "Combat très serré, l'emporte de justesse",
    cls: "border-cyan-400/55 bg-cyan-500/20 text-cyan-200",
  },
  {
    id: "clear",
    ratio: 1.33,
    shortLabel: "+33%",
    label: "Nettement supérieur (+33%)",
    desc: "Avantage clair et domination des échanges (réf. Vegeta 24k vs Kiwi 18k)",
    cls: "border-sky-400/55 bg-sky-500/20 text-sky-200",
  },
  {
    id: "dominant",
    ratio: 1.5,
    shortLabel: "×1.5",
    label: "Domination franche (×1.5)",
    desc: "Domine nettement sans forcer",
    cls: "border-amber-400/55 bg-amber-500/20 text-amber-200",
  },
  {
    id: "double",
    ratio: 2.0,
    shortLabel: "×2",
    label: "Deux fois plus fort (×2)",
    desc: "Écrase facilement son adversaire",
    cls: "border-orange-400/55 bg-orange-500/20 text-orange-200",
  },
  {
    id: "oneshot",
    ratio: 3.0,
    shortLabel: "×3",
    label: "One-shot / Gouffre (×3)",
    desc: "Met hors combat en un seul coup",
    cls: "border-rose-400/55 bg-rose-500/20 text-rose-200",
  },
  {
    id: "tier-gap",
    ratio: 10.0,
    shortLabel: "×10",
    label: "Dimension au-dessus (×10)",
    desc: "Écart de palier majeur (ex. Oozaru ×10, Ange vs GoD)",
    cls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
  },
  {
    id: "cosmic-gap",
    ratio: 50.0,
    shortLabel: "×50",
    label: "Palier colossal (×50)",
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
  const s = raw.trim().replace(/,/g, ".").replace(/\s+/g, "");
  if (!s) return null;
  if (s.endsWith("%")) {
    const pct = Number.parseFloat(s.replace(/^[+]/, "").slice(0, -1));
    if (!Number.isFinite(pct) || pct < 0) return null;
    return Math.min(1e9, Math.max(1, 1 + pct / 100));
  }
  const cleaned = s.replace(/^[x×]/i, "");
  const val = Number.parseFloat(cleaned);
  if (!Number.isFinite(val) || val < 1) return null;
  return Math.min(1e9, val);
}

export function describeCombatGap(ratio: number): {
  label: string;
  detail: string;
  cls: string;
} {
  if (ratio <= 1.01) {
    return {
      label: "Égalité parfaite (50 / 50)",
      detail: "Aucun avantage chiffré : le combat se joue à la stratégie ou au terrain.",
      cls: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
    };
  }
  if (ratio <= 1.08) {
    return {
      label: "Quasi égaux · Micro-avantage",
      detail: "Combat extrêmement serré ; le mieux classé a une très légère marge.",
      cls: "border-teal-400/50 bg-teal-500/15 text-teal-200",
    };
  }
  if (ratio <= 1.22) {
    return {
      label: "Légèrement supérieur",
      detail: "Duel disputé, victoire méritée après un affrontement intense.",
      cls: "border-cyan-400/50 bg-cyan-500/15 text-cyan-200",
    };
  }
  if (ratio <= 1.45) {
    return {
      label: "Avantage net",
      detail: "Domination claire dans les échanges directs.",
      cls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
    };
  }
  if (ratio <= 2.2) {
    return {
      label: "Domination écrasante",
      detail: "Écart majeur : le plus faible peine à infliger des dégâts sérieux.",
      cls: "border-amber-400/50 bg-amber-500/15 text-amber-200",
    };
  }
  return {
    label: "Gouffre / One-shot",
    detail: "Différence de dimension : l'issue est immédiate sans retenue.",
    cls: "border-rose-400/50 bg-rose-500/15 text-rose-200",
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
  let currentLog = bottomBp !== null ? Math.log10(bottomBp) : 1.0;
  let currentLogMin = currentLog;
  let currentLogMax = currentLog;
  logPowerById.set(bottom.id, currentLog);
  logMinById.set(bottom.id, currentLogMin);
  logMaxById.set(bottom.id, currentLogMax);
  effectiveGapById.set(bottom.id, 1.0);
  isOfficialAnchorById.set(bottom.id, bottomBp !== null);

  for (let i = active.length - 2; i >= 0; i--) {
    const cur = active[i]!;
    const below = active[i + 1]!;
    const curBp = parseOfficialBpNumber(cur.officialPowerNote);
    const belowBp = parseOfficialBpNumber(below.officialPowerNote);

    if (curBp !== null) {
      // Official numeric BP locks the anchor directly (never overridden by gapOverNext)
      const targetLog = Math.log10(curBp);
      const stepRatio = belowBp !== null && curBp >= belowBp
        ? curBp / belowBp
        : targetLog >= currentLog
          ? Math.min(1e9, 10 ** (targetLog - currentLog))
          : 1.0;
      currentLog = Math.max(currentLog, targetLog);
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
    let ratio = 1.05;
    let ratioMin = 1.05;
    let ratioMax = 1.05;

    if (below.tiedWithPrev || cur.rank === below.rank) {
      ratio = 1.0;
      ratioMin = 1.0;
      ratioMax = 1.0;
    } else if (typeof cur.gapOverNext === "number" && Number.isFinite(cur.gapOverNext) && cur.gapOverNext >= 1) {
      ratio = cur.gapOverNext;
      ratioMin =
        typeof cur.gapMin === "number" && Number.isFinite(cur.gapMin) && cur.gapMin >= 1
          ? Math.min(ratio, cur.gapMin)
          : ratio;
      ratioMax =
        typeof cur.gapMax === "number" && Number.isFinite(cur.gapMax) && cur.gapMax >= ratio
          ? cur.gapMax
          : ratio;
    } else if (cur.tierId && below.tierId && cur.tierId !== below.tierId) {
      ratio = 1.35;
      ratioMin = 1.2;
      ratioMax = 1.5;
    } else {
      ratio = 1.05;
      ratioMin = 1.02;
      ratioMax = 1.1;
    }

    currentLog += Math.log10(Math.max(1, ratio));
    currentLogMin += Math.log10(Math.max(1, ratioMin));
    currentLogMax += Math.log10(Math.max(1, ratioMax));
    logPowerById.set(cur.id, currentLog);
    logMinById.set(cur.id, currentLogMin);
    logMaxById.set(cur.id, currentLogMax);
    effectiveGapById.set(cur.id, ratio);
  }

  return { logPowerById, logMinById, logMaxById, effectiveGapById, isOfficialAnchorById };
}

export interface DuelWinProbabilityResult {
  leftPct: number;
  rightPct: number;
  factors: string[];
}

/**
 * Estimates 1v1 combat win probability (%) from relative power ratio + non-raw-power
 * combat factors (Regeneration, Immortality, Hax/Hakai, Fusion time limit, MFTL+ / UI).
 */
export function computeDuelWinProbability(
  left: { name: string; formLabel: string; feats?: PowerConsensusFeatTag[] },
  right: { name: string; formLabel: string; feats?: PowerConsensusFeatTag[] },
  leftOverRightRatio: number,
): DuelWinProbabilityResult {
  // Logistic curve on log10(ratio): ratio=1 -> 50%, 1.15 -> ~67%, 1.33 -> ~81%, 2.0 -> ~96%
  const logR = Math.log10(Math.max(1e-9, Math.min(1e9, leftOverRightRatio)));
  let prob = 1 / (1 + Math.exp(-11.5 * logR));
  const factors: string[] = [];

  // Non-raw-power modifiers matter most when the power gap is close (< ×1.6)
  const closeness = Math.max(0, 1 - Math.abs(logR) / 0.22);
  if (closeness > 0.1) {
    const scoreTraits = (e: { name: string; formLabel: string; feats?: PowerConsensusFeatTag[] }) => {
      let delta = 0;
      const feats = e.feats ?? [];
      const hay = `${e.name} ${e.formLabel}`.toLowerCase();
      if (feats.includes("immortalite")) {
        delta += 0.08 * closeness;
        factors.push(`${e.name} : Immortalité`);
      }
      if (feats.includes("regeneration")) {
        delta += 0.04 * closeness;
        factors.push(`${e.name} : Régénération`);
      }
      if (feats.includes("hax")) {
        delta += 0.04 * closeness;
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
    prob += scoreTraits(left) - scoreTraits(right);
  }

  const leftPct = Math.max(1, Math.min(99, Math.round(prob * 100)));
  return { leftPct, rightPct: 100 - leftPct, factors: factors.slice(0, 4) };
}

export interface PwsAuditIssue {
  id: string;
  kind: "form_inversion" | "bp_inversion" | "multiplier_violation" | "missing_image" | "missing_source";
  severity: "high" | "medium" | "low";
  entryId: string;
  otherEntryId?: string;
  message: string;
}

export function parseOfficialBpNumber(raw?: string): number | null {
  if (!raw) return null;
  if (/kili/i.test(raw)) return null; // Kili is a different unit than BP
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
