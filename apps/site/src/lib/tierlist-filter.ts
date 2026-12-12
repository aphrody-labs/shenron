import type { TierlistItem } from "@/db/schema";

export const TIERLIST_FILTER_ALL = "__all__";
export const TIERLIST_CUSTOM_CATEGORY = "Mes ajouts";
export const TIERLIST_OTHER_CATEGORY = "Autres";

export type TierlistSortMode = "canonical" | "alpha-asc" | "alpha-desc";

export interface FacetOption {
  value: string;
  count: number;
}

export interface TierlistPoolFilters {
  search: string;
  race: string;
  saga: string;
  series: string;
  affiliation: string;
  onlyWithImage?: boolean;
  sort: TierlistSortMode;
}

export interface TierlistPoolFacets {
  races: FacetOption[];
  series: FacetOption[];
  sagas: FacetOption[];
  affiliations: FacetOption[];
}

const SERIES_ORDER = [
  "Dragon Ball",
  "Dragon Ball Z",
  "Dragon Ball Super",
  "Dragon Ball Daima",
  "Dragon Ball GT",
  "Films & OAV",
];

/** Normalise une chaîne pour une recherche insensible à la casse et aux accents. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Normalise un nom de série DB (depuis `bot_sagas.series`) en libellé cohérent. */
export function normalizeSeriesLabel(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim().toLowerCase();
  if (!s) return null;
  if (s === "db" || s === "dragon ball" || s === "dragonball") return "Dragon Ball";
  if (s === "dbz" || s === "dragon ball z" || s === "z" || s === "kai" || s === "dbz kai") {
    return "Dragon Ball Z";
  }
  if (s === "dbs" || s === "dragon ball super" || s === "super") return "Dragon Ball Super";
  if (s === "daima" || s === "dragon ball daima") return "Dragon Ball Daima";
  if (s === "gt" || s === "dbgt" || s === "dragon ball gt") return "Dragon Ball GT";
  if (s.includes("film") || s.includes("movie") || s.includes("oav") || s.includes("special")) {
    return "Films & OAV";
  }
  return raw!.trim();
}

/** Normalise une affiliation brute en groupe lisible pour les filtres. */
export function normalizeAffiliationLabel(raw: string | null | undefined): string | null {
  const a = (raw ?? "").trim();
  if (!a) return null;
  const low = normalizeSearchText(a);
  if (
    low.includes("z fighter") ||
    low.includes("z-fighter") ||
    low.includes("guerrier z") ||
    low.includes("dragon team") ||
    low.includes("equipe dragon")
  ) {
    return "Z-Fighters";
  }
  if (
    low.includes("freezer") ||
    low.includes("frieza") ||
    low.includes("cold") ||
    low.includes("ginyu")
  ) {
    return "Armée de Freezer";
  }
  if (low.includes("ruban rouge") || low.includes("red ribbon") || low.includes("gero")) {
    return "Armée du Ruban Rouge";
  }
  if (low.includes("pride trooper") || low.includes("univers 11") || low.includes("universe 11")) {
    return "Univers 11";
  }
  if (low.includes("univers 6") || low.includes("universe 6")) return "Univers 6";
  if (low.includes("univers 7") || low.includes("universe 7")) return "Univers 7";
  if (
    low.includes("dieu") ||
    low.includes("god") ||
    low.includes("ange") ||
    low.includes("angel") ||
    low.includes("kaio") ||
    low.includes("zeno")
  ) {
    return "Divinités & Anges";
  }
  if (
    low.includes("babidi") ||
    low.includes("majin") ||
    low.includes("buu") ||
    low.includes("boo")
  ) {
    return "Clan Majin & Babidi";
  }
  if (low.includes("saiyan") || low.includes("vegeta") || low.includes("bardock")) {
    return "Clan Saiyan";
  }
  if (low.includes("namek")) return "Nameks";
  if (low.includes("capsule") || low.includes("terre") || low.includes("earth")) {
    return "Terriens & Capsule Corp";
  }
  if (low.includes("pilaf")) return "Bande de Pilaf";
  if (low.includes("time patrol") || low.includes("patrouille")) return "Patrouille du Temps";
  if (low.includes("villain") || low.includes("antagoniste") || low.includes("mechant")) {
    return "Antagonistes";
  }
  return a.length <= 32 ? a : null;
}

/**
 * Calcule les facettes (races, séries, sagas, affiliations) présentes dans un
 * pool de cartes avec leur effectif, triées dans un ordre naturel.
 */
export function extractPoolFacets(pool: TierlistItem[]): TierlistPoolFacets {
  const raceCounts = new Map<string, number>();
  const seriesCounts = new Map<string, number>();
  const sagaCounts = new Map<string, number>();
  const sagaFirstIndex = new Map<string, number>();
  const affiliationCounts = new Map<string, number>();

  let sagaSeq = 0;
  for (const item of pool) {
    const race = item.category || TIERLIST_OTHER_CATEGORY;
    raceCounts.set(race, (raceCounts.get(race) ?? 0) + 1);

    if (Array.isArray(item.series)) {
      for (const s of item.series) {
        if (!s) continue;
        seriesCounts.set(s, (seriesCounts.get(s) ?? 0) + 1);
      }
    }

    if (Array.isArray(item.sagas)) {
      for (const sg of item.sagas) {
        if (!sg) continue;
        if (!sagaFirstIndex.has(sg)) sagaFirstIndex.set(sg, sagaSeq++);
        sagaCounts.set(sg, (sagaCounts.get(sg) ?? 0) + 1);
      }
    }

    if (item.affiliation) {
      affiliationCounts.set(item.affiliation, (affiliationCounts.get(item.affiliation) ?? 0) + 1);
    }
  }

  const races: FacetOption[] = [...raceCounts.entries()]
    .map(([value, count]) => ({ value, count }))
    .toSorted((a, b) => {
      if (a.value === TIERLIST_CUSTOM_CATEGORY) return -1;
      if (b.value === TIERLIST_CUSTOM_CATEGORY) return 1;
      if (a.value === TIERLIST_OTHER_CATEGORY) return 1;
      if (b.value === TIERLIST_OTHER_CATEGORY) return -1;
      return b.count - a.count || a.value.localeCompare(b.value, "fr");
    });

  const series: FacetOption[] = [...seriesCounts.entries()]
    .map(([value, count]) => ({ value, count }))
    .toSorted((a, b) => {
      const ia = SERIES_ORDER.indexOf(a.value);
      const ib = SERIES_ORDER.indexOf(b.value);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b.count - a.count || a.value.localeCompare(b.value, "fr");
    });

  const sagas: FacetOption[] = [...sagaCounts.entries()]
    .map(([value, count]) => ({ value, count }))
    .toSorted((a, b) => (sagaFirstIndex.get(a.value) ?? 0) - (sagaFirstIndex.get(b.value) ?? 0));

  const affiliations: FacetOption[] = [...affiliationCounts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([value, count]) => ({ value, count }))
    .toSorted((a, b) => b.count - a.count || a.value.localeCompare(b.value, "fr"));

  return { races, series, sagas, affiliations };
}

/**
 * Filtre et trie un pool de cartes selon les facettes actives et la recherche.
 */
export function filterAndSortPool(
  pool: TierlistItem[],
  filters: TierlistPoolFilters,
): TierlistItem[] {
  const q = normalizeSearchText(filters.search);
  const filtered = pool.filter((item) => {
    if (filters.onlyWithImage && !item.image) return false;
    if (
      filters.race !== TIERLIST_FILTER_ALL &&
      (item.category || TIERLIST_OTHER_CATEGORY) !== filters.race
    ) {
      return false;
    }
    if (
      filters.series !== TIERLIST_FILTER_ALL &&
      !(item.series && item.series.includes(filters.series))
    ) {
      return false;
    }
    if (
      filters.saga !== TIERLIST_FILTER_ALL &&
      !(item.sagas && item.sagas.includes(filters.saga))
    ) {
      return false;
    }
    if (filters.affiliation !== TIERLIST_FILTER_ALL && item.affiliation !== filters.affiliation) {
      return false;
    }
    if (q) {
      const labelNorm = normalizeSearchText(item.label);
      const jaNorm = item.nameJa ? normalizeSearchText(item.nameJa) : "";
      const raceNorm = item.category ? normalizeSearchText(item.category) : "";
      if (!labelNorm.includes(q) && !jaNorm.includes(q) && !raceNorm.includes(q)) {
        return false;
      }
    }
    return true;
  });

  if (filters.sort === "alpha-asc") {
    return filtered.toSorted((a, b) =>
      a.label.localeCompare(b.label, "fr", { sensitivity: "base" }),
    );
  }
  if (filters.sort === "alpha-desc") {
    return filtered.toSorted((a, b) =>
      b.label.localeCompare(a.label, "fr", { sensitivity: "base" }),
    );
  }
  return filtered;
}
