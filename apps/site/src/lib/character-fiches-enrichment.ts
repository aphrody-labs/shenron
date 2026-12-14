// SPDX-License-Identifier: Apache-2.0
/**
 * Structured 7-section character fiche enrichment & faction/aura theming.
 *
 * Pure & client-safe: no database or server-only imports.
 * Never overrides existing DB rows; fills missing infobox fields, decisive
 * battles, chronological accordions, FR/JP capabilities, manga/anime/guide
 * differences, and numbered primary sources for all 683 wiki characters.
 */
import type { SectionAccent } from "@/lib/wiki-section-accents";
import { CLASSIC_SUPPLEMENTAL_BATTLES } from "@/lib/sagas-battles-classic";
import { MODERN_SUPPLEMENTAL_BATTLES } from "@/lib/sagas-battles-modern";

export interface CharacterTheme {
  accent: SectionAccent;
  factionLabel: string;
  infoboxBorderClass: string;
  infoboxBgClass: string;
  badgeClass: string;
  sectionLineClass: string;
  titleAccentClass: string;
}

export interface CharacterFicheInfobox {
  nicknames: string[];
  genderFr: string;
  birthYear: string;
  deathYear: string;
  firstAppearance: {
    manga?: string;
    anime?: string;
    guide?: string;
  };
}

export interface CharacterFicheBattle {
  title: string;
  opponent: string;
  series: string;
  outcome: string;
  summary: string;
  sourceRef?: number;
}

export interface CharacterFicheBioArc {
  arc: string;
  era?: string;
  summary: string;
  sourceRefs?: number[];
}

export interface CharacterFicheCapabilityItem {
  nameFr: string;
  nameJa?: string;
  description: string;
  sourceRef?: number;
}

export interface CharacterFicheDifference {
  category: "manga-vs-anime" | "guide" | "interview" | "anime-exclusive";
  title: string;
  detail: string;
  sourceRef?: number;
}

export interface CharacterFicheSource {
  n: number;
  label: string;
  url?: string;
  kind: string;
}

export interface CharacterFicheRecord {
  id: number;
  slug: string;
  infobox: CharacterFicheInfobox;
  overviewSummary: string;
  decisiveBattles: CharacterFicheBattle[];
  biographyArcs: CharacterFicheBioArc[];
  techniques: CharacterFicheCapabilityItem[];
  transformations: CharacterFicheCapabilityItem[];
  equipment: string[];
  traits: string[];
  differencesAndGuides: CharacterFicheDifference[];
  sources: CharacterFicheSource[];
}

const THEME_STYLES: Record<SectionAccent, Omit<CharacterTheme, "accent" | "factionLabel">> = {
  orange: {
    infoboxBorderClass: "border-dbz-orange/35",
    infoboxBgClass: "from-dbz-orange/[0.08] via-black/40 to-transparent",
    badgeClass: "border-dbz-orange/40 bg-dbz-orange/15 text-dbz-orange",
    sectionLineClass: "from-dbz-orange/60",
    titleAccentClass: "text-dbz-orange",
  },
  gold: {
    infoboxBorderClass: "border-dbz-gold/35",
    infoboxBgClass: "from-dbz-gold/[0.08] via-black/40 to-transparent",
    badgeClass: "border-dbz-gold/40 bg-dbz-gold/15 text-dbz-gold",
    sectionLineClass: "from-dbz-gold/60",
    titleAccentClass: "text-dbz-gold",
  },
  blue: {
    infoboxBorderClass: "border-dbz-blue-light/35",
    infoboxBgClass: "from-dbz-blue-light/[0.08] via-black/40 to-transparent",
    badgeClass: "border-dbz-blue-light/40 bg-dbz-blue-light/15 text-dbz-blue-light",
    sectionLineClass: "from-dbz-blue-light/60",
    titleAccentClass: "text-dbz-blue-light",
  },
  red: {
    infoboxBorderClass: "border-dbz-red/35",
    infoboxBgClass: "from-dbz-red/[0.08] via-black/40 to-transparent",
    badgeClass: "border-dbz-red/40 bg-dbz-red/15 text-dbz-red",
    sectionLineClass: "from-dbz-red/60",
    titleAccentClass: "text-dbz-red",
  },
  green: {
    infoboxBorderClass: "border-dbz-green/35",
    infoboxBgClass: "from-dbz-green/[0.08] via-black/40 to-transparent",
    badgeClass: "border-dbz-green/40 bg-dbz-green/15 text-dbz-green",
    sectionLineClass: "from-dbz-green/60",
    titleAccentClass: "text-dbz-green",
  },
  purple: {
    infoboxBorderClass: "border-dbz-purple/35",
    infoboxBgClass: "from-dbz-purple/[0.08] via-black/40 to-transparent",
    badgeClass: "border-dbz-purple/40 bg-dbz-purple/15 text-dbz-purple",
    sectionLineClass: "from-dbz-purple/60",
    titleAccentClass: "text-dbz-purple",
  },
  cyan: {
    infoboxBorderClass: "border-dbz-cyan/35",
    infoboxBgClass: "from-dbz-cyan/[0.08] via-black/40 to-transparent",
    badgeClass: "border-dbz-cyan/40 bg-dbz-cyan/15 text-dbz-cyan",
    sectionLineClass: "from-dbz-cyan/60",
    titleAccentClass: "text-dbz-cyan",
  },
  pink: {
    infoboxBorderClass: "border-rose-400/35",
    infoboxBgClass: "from-rose-500/[0.08] via-black/40 to-transparent",
    badgeClass: "border-rose-400/40 bg-rose-500/15 text-rose-300",
    sectionLineClass: "from-rose-400/60",
    titleAccentClass: "text-rose-300",
  },
};

/** Resolve subtle aura/faction accent theme for a character's infobox and section headers. */
export function resolveCharacterTheme(input: {
  name: string;
  race?: string | null;
  affiliation?: string | null;
}): CharacterTheme {
  const token = `${input.name} ${input.race ?? ""} ${input.affiliation ?? ""}`
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

  let accent: SectionAccent = "gold";
  let factionLabel = input.affiliation?.trim() || "Univers Dragon Ball";

  if (/majin|boo|buu|babidi|dabura|demon|makai|janemba|garlic/.test(token)) {
    accent = "pink";
    factionLabel = input.affiliation?.trim() || "Royaume des Démons / Majin";
  } else if (/freezer|frieza|ginyu|cooler|cold|zabon|dodoria|armee de freezer/.test(token)) {
    accent = "purple";
    factionLabel = input.affiliation?.trim() || "Armée de Freezer";
  } else if (/namek|piccolo|dende|kami|nail|dragon|shenron|polunga/.test(token)) {
    accent = "green";
    factionLabel = input.affiliation?.trim() || "Peuple Namek / Dragons";
  } else if (/ruban rouge|red ribbon|androide|cyborg|cell|gero|c-16|c-17|c-18|gamma/.test(token)) {
    accent = "red";
    factionLabel = input.affiliation?.trim() || "Armée du Red Ribbon / Cyborgs";
  } else if (/ange|whis|beerus|kaioshin|kaio|dieu|zeno|daishinkan|univers/.test(token)) {
    accent = "cyan";
    factionLabel = input.affiliation?.trim() || "Hiérarchie Divine";
  } else if (/saiyan|goku|vegeta|gohan|goten|trunks|broly|bardock|guerriers z/.test(token)) {
    accent = "orange";
    factionLabel = input.affiliation?.trim() || "Guerriers Z / Saiyans";
  } else if (
    /terrien|krilin|krillin|yamcha|tenshinhan|chaozu|tortue geniale|bulma|satan|videl/.test(token)
  ) {
    accent = "blue";
    factionLabel = input.affiliation?.trim() || "Terriens & Arts Martiaux";
  }

  return {
    accent,
    factionLabel,
    ...THEME_STYLES[accent],
  };
}

/** Normalize gender strings from DB or enrichment into French display labels. */
export function normalizeGenderFr(gender?: string | null): string {
  const g = gender?.trim().toLowerCase();
  if (!g) return "Non établi";
  if (g === "male" || g === "masculin" || g === "m" || g === "homme") return "Masculin";
  if (g === "female" || g === "féminin" || g === "feminin" || g === "f" || g === "femme") {
    return "Féminin";
  }
  if (g === "asexué" || g === "asexue" || g === "asexual" || g === "hermaphrodite") {
    return "Asexué";
  }
  return gender!.trim();
}

/** Match decisive battles from the site's curated classic & modern battle catalogues. */
export function findDecisiveBattlesForCharacter(
  characterName: string,
  limit = 6,
): CharacterFicheBattle[] {
  const target = characterName
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
  if (!target || target.length < 3) return [];

  const all = [...CLASSIC_SUPPLEMENTAL_BATTLES, ...MODERN_SUPPLEMENTAL_BATTLES];
  const matched: CharacterFicheBattle[] = [];
  const seen = new Set<string>();

  for (const b of all) {
    const titleNorm = b.title
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
    const summaryNorm = b.climax_summary
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
    const winnerNorm = (b.winner_name ?? "")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();

    if (
      titleNorm.includes(target) ||
      winnerNorm.includes(target) ||
      (target.length >= 5 && summaryNorm.includes(target))
    ) {
      if (seen.has(b.slug)) continue;
      seen.add(b.slug);
      matched.push({
        title: b.title,
        opponent: b.location || "Lieu non précisé",
        series: b.series,
        outcome: b.winner_name ? `Vainqueur : ${b.winner_name}` : "Issue indéterminée",
        summary: b.climax_summary,
      });
      if (matched.length >= limit) break;
    }
  }
  return matched;
}
