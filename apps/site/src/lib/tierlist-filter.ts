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

/**
 * Taxonomie canonique fermée des affiliations Dragon Ball (ordre d'affichage).
 * Aucune chaîne brute non normalisée de la base n'est laissée passer : cela
 * supprime définitivement les doublons FR/EN et les valeurs poubelle (« Other », « None »…).
 */
export const CANONICAL_AFFILIATION_ORDER = [
  "Guerriers Z",
  "Armée de Freezer",
  "Armée du Ruban Rouge",
  "Hiérarchie Divine & Anges",
  "Clan Majin & Babidi",
  "Royaume des Démons",
  "Clan Saiyan",
  "Terriens & Arts Martiaux",
  "Peuple Namek",
  "Patrouille Galactique",
  "Équipe Univers 7",
  "Univers 6",
  "Univers 11 (Pride Troopers)",
  "Autres Univers",
  "Bande de Pilaf",
  "Patrouille du Temps",
  "Antagonistes & Factions Hostiles",
] as const;

const IGNORED_AFFILIATIONS = new Set([
  "",
  "-",
  "—",
  "none",
  "aucune",
  "aucun",
  "other",
  "autre",
  "autres",
  "unknown",
  "inconnu",
  "inconnue",
  "n/a",
  "na",
  "independant",
  "independent",
  "freelancer",
  "solo",
  "neutral",
  "neutre",
]);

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

/**
 * Normalise une affiliation brute (FR/EN/mixte) vers l'une des factions
 * canoniques fermées de `CANONICAL_AFFILIATION_ORDER`, ou `null` si vide /
 * non pertinente (ex. « Other », « None », « Unknown »). Garantit zéro doublon.
 */
export function normalizeAffiliationLabel(raw: string | null | undefined): string | null {
  const a = (raw ?? "").trim();
  if (!a) return null;
  const low = normalizeSearchText(a);
  if (IGNORED_AFFILIATIONS.has(low)) return null;

  if (
    low.includes("z fighter") ||
    low.includes("z-fighter") ||
    low.includes("guerrier z") ||
    low.includes("guerriers z") ||
    low.includes("dragon team") ||
    low.includes("equipe dragon") ||
    low.includes("resistance de la terre")
  ) {
    return "Guerriers Z";
  }

  if (
    low.includes("freezer") ||
    low.includes("frieza") ||
    low.includes("freeza") ||
    low.includes("cold") ||
    low.includes("cooler") ||
    low.includes("ginyu")
  ) {
    return "Armée de Freezer";
  }

  if (
    low.includes("ruban rouge") ||
    low.includes("red ribbon") ||
    low.includes("gero") ||
    low.includes("hedo") ||
    low.includes("gamma")
  ) {
    return "Armée du Ruban Rouge";
  }

  if (
    low.includes("assistant of") ||
    low.includes("assistant de") ||
    low.includes("beerus") ||
    low.includes("vermoud") ||
    low.includes("belmod") ||
    low.includes("champa") ||
    low.includes("whis") ||
    low.includes("vados") ||
    low.includes("zeno") ||
    low.includes("grand pretre") ||
    low.includes("grand priest") ||
    low.includes("dieu") ||
    low.includes("god") ||
    low.includes("ange") ||
    low.includes("angel") ||
    low.includes("kaio") ||
    low.includes("divin") ||
    low.includes("hierarchie") ||
    low.includes("palais de dieu") ||
    low.includes("autre monde") ||
    low.includes("other world")
  ) {
    return "Hiérarchie Divine & Anges";
  }

  if (
    low.includes("babidi") ||
    low.includes("bibidi") ||
    low.includes("majin") ||
    low.includes("buu") ||
    low.includes("boo")
  ) {
    return "Clan Majin & Babidi";
  }

  if (
    low.includes("demon") ||
    low.includes("makai") ||
    low.includes("dabra") ||
    low.includes("dabura") ||
    low.includes("gomah") ||
    low.includes("tamagami") ||
    low.includes("time breaker") ||
    low.includes("towa") ||
    low.includes("mira") ||
    low.includes("glorio") ||
    low.includes("arinsu")
  ) {
    return "Royaume des Démons";
  }

  if (low.includes("galactique") || low.includes("galactic patrol") || low.includes("jaco")) {
    return "Patrouille Galactique";
  }

  if (
    low.includes("time patrol") ||
    low.includes("patrouille du temps") ||
    low.includes("xenoverse")
  ) {
    return "Patrouille du Temps";
  }

  if (
    low.includes("pride trooper") ||
    low.includes("univers 11") ||
    low.includes("universe 11") ||
    low.includes("jiren")
  ) {
    return "Univers 11 (Pride Troopers)";
  }

  if (low.includes("univers 6") || low.includes("universe 6")) {
    return "Univers 6";
  }

  if (low.includes("univers 7") || low.includes("universe 7")) {
    return "Équipe Univers 7";
  }

  if (/univers[e]?\s*(1|2|3|4|5|8|9|10|12)\b/.test(low) || low.includes("trio de dangers")) {
    return "Autres Univers";
  }

  if (low.includes("pilaf")) {
    return "Bande de Pilaf";
  }

  if (
    low.includes("saiyan") ||
    low.includes("planete vegeta") ||
    low.includes("planet vegeta") ||
    low.includes("bardock")
  ) {
    return "Clan Saiyan";
  }

  if (low.includes("namek")) {
    return "Peuple Namek";
  }

  if (
    low.includes("capsule") ||
    low.includes("terre") ||
    low.includes("terrien") ||
    low.includes("earth") ||
    low.includes("satan") ||
    low.includes("kame") ||
    low.includes("tortue") ||
    low.includes("tsuru") ||
    low.includes("grue") ||
    low.includes("famille son") ||
    low.includes("famille brief") ||
    low.includes("frypan") ||
    low.includes("tenkaichi") ||
    low.includes("arts martiaux") ||
    low.includes("martial") ||
    low.includes("karin") ||
    low.includes("korin")
  ) {
    return "Terriens & Arts Martiaux";
  }

  if (
    low.includes("villain") ||
    low.includes("antagoniste") ||
    low.includes("mechant") ||
    low.includes("heeter") ||
    low.includes("moro") ||
    low.includes("bojack") ||
    low.includes("turles") ||
    low.includes("thales") ||
    low.includes("slug") ||
    low.includes("shadow dragon") ||
    low.includes("dragon malefique") ||
    low.includes("machine mutant") ||
    low.includes("baby") ||
    low.includes("tsufur") ||
    low.includes("tuffle") ||
    low.includes("zamasu") ||
    low.includes("black") ||
    low.includes("crusher") ||
    low.includes("garlic") ||
    low.includes("boujack") ||
    low.includes("pirate") ||
    low.includes("mercen")
  ) {
    return "Antagonistes & Factions Hostiles";
  }

  // Ne jamais laisser fuiter une chaîne brute non normalisée dans la liste des filtres.
  return null;
}

/**
 * Résout la meilleure affiliation canonique à partir d'une liste de candidats
 * (affiliation principale du personnage + affiliations de ses variantes de saga).
 */
export function resolveAffiliationFromCandidates(
  candidates: ReadonlyArray<string | null | undefined>,
): string | null {
  for (const raw of candidates) {
    const norm = normalizeAffiliationLabel(raw);
    if (norm) return norm;
  }
  return null;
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
    .map(([value, count]) => ({ value, count }))
    .toSorted((a, b) => {
      const ia = CANONICAL_AFFILIATION_ORDER.indexOf(
        a.value as (typeof CANONICAL_AFFILIATION_ORDER)[number],
      );
      const ib = CANONICAL_AFFILIATION_ORDER.indexOf(
        b.value as (typeof CANONICAL_AFFILIATION_ORDER)[number],
      );
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b.count - a.count || a.value.localeCompare(b.value, "fr");
    });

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
