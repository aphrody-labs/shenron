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
    label: "Tier 0 · Cosmique",
    badgeCls: "border-amber-300/60 bg-amber-400/20 text-amber-200",
    accentHex: "#fbbf24",
  },
  {
    id: "tier-1-divin",
    shortLabel: "T1",
    label: "Tier 1 · Divin",
    badgeCls: "border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200",
    accentHex: "#e879f9",
  },
  {
    id: "tier-2-universel",
    shortLabel: "T2",
    label: "Tier 2 · Universel",
    badgeCls: "border-cyan-400/55 bg-cyan-500/20 text-cyan-200",
    accentHex: "#22d3ee",
  },
  {
    id: "tier-3-galactique",
    shortLabel: "T3",
    label: "Tier 3 · Galactique",
    badgeCls: "border-violet-400/55 bg-violet-500/20 text-violet-200",
    accentHex: "#a78bfa",
  },
  {
    id: "tier-4-solaire",
    shortLabel: "T4",
    label: "Tier 4 · Solaire",
    badgeCls: "border-emerald-400/55 bg-emerald-500/20 text-emerald-200",
    accentHex: "#34d399",
  },
  {
    id: "tier-5-planetaire",
    shortLabel: "T5",
    label: "Tier 5 · Planétaire",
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
    if (entry.rank > 0 && entry.rank <= 520) return "tier-4-solaire";
  }
  if (entry.sagaId === "namek" || entry.sagaId === "saiyan") {
    if (entry.rank > 0 && entry.rank <= 680) return "tier-5-planetaire";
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
  else if (entry.tierId === "tier-1-divin" || entry.tierId === "tier-2-universel") tags.push("universel");
  else if (entry.tierId === "tier-3-galactique") tags.push("galactique");
  else if (entry.tierId === "tier-4-solaire") tags.push("solaire");
  else if (entry.tierId === "tier-5-planetaire") tags.push("planetaire");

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

export interface PwsAuditIssue {
  id: string;
  kind: "form_inversion" | "bp_inversion" | "missing_image" | "missing_source";
  severity: "high" | "medium" | "low";
  entryId: string;
  otherEntryId?: string;
  message: string;
}

function parseOfficialBpNumber(raw?: string): number | null {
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
