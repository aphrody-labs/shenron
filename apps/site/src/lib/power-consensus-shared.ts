// SPDX-License-Identifier: Apache-2.0
/**
 * Client-safe shared types, Tier metadata, Continuity definitions,
 * Scaling Chain types/helpers and Ex-aequo rank computation for the
 * Dragon Ball FR Power Scaling Consensus Studio (/faq).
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

export interface PowerConsensusScalingLink {
  id: string;
  fromId: string;
  toId: string;
  op: PowerConsensusScalingOp;
  source: string;
  note?: string;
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
    label: "Manga Canon + Daima + DBS",
    shortLabel: "Manga Canon",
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

/**
 * Canonical seeded scaling links used as initial reference before/alongside Admin edits.
 * Only links whose both endpoints exist in the resolved entries are displayed.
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
    note: "Consensus DBFR basé sur l'ensemble du corpus (manga, anime et databooks).",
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
 * Automatically derives a canonical Power Tier from rank & metadata if no manual tierId override is set.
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

/**
 * Evaluates all scaling links against current active ranks and returns any violated links.
 */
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
