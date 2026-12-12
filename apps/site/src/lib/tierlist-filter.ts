import type { TierlistItem } from "@/db/schema";

export const TIERLIST_FILTER_ALL = "__all__";
export const TIERLIST_CUSTOM_CATEGORY = "Mes ajouts";
export const TIERLIST_OTHER_CATEGORY = "Autres";

export type TierlistSortMode = "canonical" | "alpha-asc" | "alpha-desc";
export type AffiliationMatchMode = "all" | "any";

export interface FacetOption {
  value: string;
  count: number;
}

export interface TierlistPoolFilters {
  search: string;
  race: string;
  saga: string;
  series: string;
  /** Liste d'affiliations cochées (multi-sélection). Vide = toutes. */
  affiliations: string[];
  /** `"all"` = possède TOUTES les affiliations cochées (ET) ; `"any"` = au moins une (OU). */
  affiliationMatchMode?: AffiliationMatchMode;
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
 * Taxonomie canonique dédoublonnée des races Dragon Ball pour l'index
 * `/wiki/characters` (fusionne les ~115 variantes brutes en 14 familles propres).
 */
export const CANONICAL_RACE_ORDER = [
  "Saiyans",
  "Terriens",
  "Nameks",
  "Androïdes & Cyborgs",
  "Race de Freezer",
  "Majins",
  "Glinds & Kaïos",
  "Dieux de la Destruction",
  "Anges",
  "Démons",
  "Dragons",
  "Animaux anthropomorphes",
  "Machines & Robots",
  "Extraterrestres",
] as const;

export function normalizeRaceLabel(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  const low = normalizeSearchText(s);
  if (
    low === "inconnue" ||
    low === "inconnu" ||
    low === "unknown" ||
    low === "autre" ||
    low === "other"
  ) {
    return null;
  }
  if (low.includes("saiyan") || low.includes("saien") || low.includes("saiyen")) return "Saiyans";
  if (
    low.includes("androide") ||
    low.includes("android") ||
    low.includes("cyborg") ||
    low.includes("humain artificiel") ||
    low.includes("humaine modifiee") ||
    low.includes("bio-warrior") ||
    low.includes("creature artificielle")
  ) {
    return "Androïdes & Cyborgs";
  }
  if (low.includes("namek")) return "Nameks";
  if (
    low.includes("freezer") ||
    low.includes("frieza") ||
    low.includes("freeza") ||
    low.includes("frost")
  ) {
    return "Race de Freezer";
  }
  if (low.includes("majin")) return "Majins";
  if (low.includes("dieu de la destruction") || low.includes("god of destruction")) {
    return "Dieux de la Destruction";
  }
  if (low.includes("ange") || low.includes("angel")) return "Anges";
  if (
    low.includes("glind") ||
    low.includes("shinjin") ||
    low.includes("kaio") ||
    low.includes("nucleico") ||
    low.includes("entite omnisciente") ||
    low.includes("genie divin") ||
    low.includes("deite")
  ) {
    return "Glinds & Kaïos";
  }
  if (
    low.includes("demon") ||
    low.includes("diable") ||
    low.includes("makai") ||
    low.includes("makyan") ||
    low.includes("ogre")
  ) {
    return "Démons";
  }
  if (low.includes("dragon")) return "Dragons";
  if (
    low.includes("machine") ||
    low.includes("robot") ||
    low.includes("metalman") ||
    low.includes("bionique")
  ) {
    return "Machines & Robots";
  }
  if (
    low.includes("animal") ||
    low.includes("chat") ||
    low.includes("loup") ||
    low.includes("leopard") ||
    low.includes("senbyo") ||
    low.includes("criquet") ||
    low.includes("bete sauvage")
  ) {
    return "Animaux anthropomorphes";
  }
  if (low.includes("terrien") || low.includes("humain") || low.includes("earthling")) {
    return "Terriens";
  }
  return "Extraterrestres";
}

/**
 * Résout TOUJOURS une pastille de race canonique pour un personnage :
 * 1) normalise `race` si renseignée ;
 * 2) sinon déduit la race canonique établie depuis le nom (ex. Zabon, Ginyu, Jeice…) ;
 * 3) sinon renvoie « Non établie » afin qu'aucune carte ne soit privée de pastille.
 */
export function resolveCharacterRaceBadge(
  race: string | null | undefined,
  name?: string | null,
): string {
  const fromField = normalizeRaceLabel(race);
  if (fromField) return fromField;

  const n = normalizeSearchText(name ?? "");
  if (n) {
    if (
      /\b(goku|vegeta|gohan|goten|trunks|bardock|baddack|broly|raditz|nappa|paragus|turles|thales|tarble|cabba|kyabe|caulifla|kale|kefla|vegetto|vegito|gogeta|gotenks|shallot|giblet|cumber|gine|fasha|toma|shugesh|borgos)\b/.test(
        n,
      )
    ) {
      return "Saiyans";
    }
    if (
      /\b(piccolo|dende|nail|kami|tout-puissant|slug|moori|saonel|pirina|tambourine|cymbal|drum|piano|katas|guru|neva)\b/.test(
        n,
      )
    ) {
      return "Nameks";
    }
    if (/\b(freezer|frieza|cooler|cold|frost|chilled|kuriza)\b/.test(n)) {
      return "Race de Freezer";
    }
    if (
      /\b(c-8|c-13|c-14|c-15|c-16|c-17|c-18|c-19|c-20|c-21|android|androide|cell|gamma 1|gamma 2|super 17|hatchiyack|eighter|arale)\b/.test(
        n,
      )
    ) {
      return "Androïdes & Cyborgs";
    }
    if (/\b(buu|boo|uub|majuub|bibidi|babidi|majin kuu|majin duu)\b/.test(n)) {
      return "Majins";
    }
    if (
      /\b(beerus|bills|champa|vermoud|belmod|sidra|quitela|liquiir|iwan|heles|mosco|arak|rumsshi|geene)\b/.test(
        n,
      )
    ) {
      return "Dieux de la Destruction";
    }
    if (
      /\b(whis|vados|merus|marcarita|cus|korn|awamo|sour|camparri|cognac|mojito|martinu|grand pretre|daishinkan)\b/.test(
        n,
      )
    ) {
      return "Anges";
    }
    if (
      /\b(kaio|kaioshin|shin|kibito|zamasu|gowasu|chronoa|degesu|arinsu|zeno|grand kaio|roi kaio)\b/.test(
        n,
      )
    ) {
      return "Glinds & Kaïos";
    }
    if (
      /\b(dabra|dabura|janemba|gomah|towa|mira|garlic|demigra|mechikabura|fu|glorio|pansy|spopovich|yamu|akkuman|ackman)\b/.test(
        n,
      )
    ) {
      return "Démons";
    }
    if (
      /\b(shenron|polunga|porunga|toronbo|omega|syn|nuova|eis|oceanus|haze|rage|naturon|li shenron|suu shenron)\b/.test(
        n,
      )
    ) {
      return "Dragons";
    }
    if (
      /\b(oolong|puar|puerh|karin|korin|shu|shuu|bubbles|gregory|bee|umigame|scratch|icarus|hirudegarn)\b/.test(
        n,
      )
    ) {
      return "Animaux anthropomorphes";
    }
    if (
      /\b(zabon|zarbon|dodoria|ginyu|jeice|jeece|burter|butta|recoome|reacum|guldo|ghourdo|cui|kiwi|appule|raspberry|banan|sui|tagoma|shisami|sorbet|cheelai|lemo|kikono|berryblue|monaka|jaco|hit|jiren|toppo|dyspo|tapion|bojack|boujack|pikkon|paikuhan|granolah|granola|moro|gas|elec|maki|oil|seven-three|botamo|magetta|bergamo|basil|lavender|ribrianne|pui pui|yakon|salza|sauzer|dore|neiz)\b/.test(
        n,
      )
    ) {
      return "Extraterrestres";
    }
    if (
      /\b(bulma|krilin|krillin|yamcha|tenshinhan|ten shin han|tien|chaozu|chiaotzu|videl|chichi|chi-chi|satan|roshi|tortue geniale|kame sennin|yajirobe|lunch|launch|mai|pan|bra|bulla|tao pai pai|gyumao|upa|bora|nam|giran|ranfan|bacterian|baba|pilaf|brief|tights|marron|hedo|magenta|carmine|general blue|general red|general white|colonel silver|murasaki|dr\.?\s*gero|tsuru|shen|chapa|pamput|man-wolf|king furry)\b/.test(
        n,
      )
    ) {
      return "Terriens";
    }
  }

  return "Non établie";
}

export type CharacterCanonStatus =
  | "Canon Manga"
  | "Canon Super & Daima"
  | "Dérivé (Films / GT / Jeux)";

export const CANON_STATUS_ORDER: readonly CharacterCanonStatus[] = [
  "Canon Manga",
  "Canon Super & Daima",
  "Dérivé (Films / GT / Jeux)",
];

/**
 * Classe un personnage selon la doctrine canonique DBFR (Canon Manga 42 tomes,
 * Canon Super & Daima supervisé par Toriyama, ou Dérivé : Films Toei 1986-1995,
 * GT, SDBH, jeux vidéo).
 */
export function resolveCharacterCanonStatus(input: {
  name?: string | null;
  series?: ReadonlyArray<string>;
  sagas?: ReadonlyArray<string>;
}): CharacterCanonStatus {
  const n = normalizeSearchText(input.name ?? "");
  const seriesSet = new Set((input.series ?? []).map((s) => normalizeSearchText(s)));

  // Indices explicites de dérivés (jeux vidéo, GT, films Toei 1986-1995, SDBH)
  if (
    /\b(jump force|xenoverse|heroes|sdb[h]|gt|shallot|giblet|cumber|fu|demigra|towa|mira|chronoa|mechikabura|hatchiyack|cooler|bojack|boujack|janemba|tapion|hirudegarn|turles|thales|slug|garlic|android 13|c-13|android 14|c-14|android 15|c-15|super 17|baby|omega shenron|syn shenron|nuova shenron|eis shenron|oceanus|naturon|haze shenron|rage shenron|ledgic|rilldo|rild|general rild|pikkon|paikuhan|salza|sauzer|bio-broly|dr\.?\s*wheelo|wheelo|android 21|c-21|bulla gt|pan gt)\b/.test(
      n,
    ) ||
    (seriesSet.size > 0 &&
      !seriesSet.has("dragon ball") &&
      !seriesSet.has("dragon ball z") &&
      !seriesSet.has("dragon ball super") &&
      !seriesSet.has("dragon ball daima") &&
      (seriesSet.has("dragon ball gt") || seriesSet.has("films & oav")))
  ) {
    return "Dérivé (Films / GT / Jeux)";
  }

  // Personnages introduits dans Dragon Ball Super ou Dragon Ball Daima
  if (
    /\b(beerus|bills|whis|champa|vados|hit|cabba|kyabe|caulifla|kale|kefla|frost|magetta|botamo|jiren|toppo|dyspo|vermoud|belmod|marcarita|zeno|grand pretre|daishinkan|zamasu|goku black|gowasu|jaco|merus|moro|granolah|granola|elec|gas|maki|oil|seven-three|monaka|tagoma|shisami|sorbet|cheelai|lemo|kikono|berryblue|gamma 1|gamma 2|dr\.?\s*hedo|magenta|carmine|bergamo|basil|lavender|ribrianne|saonel|pirina|gomah|glorio|pansy|arinsu|degesu|majin kuu|majin duu|tamagami|neva|hybis)\b/.test(
      n,
    ) ||
    (seriesSet.size > 0 &&
      !seriesSet.has("dragon ball") &&
      !seriesSet.has("dragon ball z") &&
      (seriesSet.has("dragon ball super") || seriesSet.has("dragon ball daima")))
  ) {
    return "Canon Super & Daima";
  }

  return "Canon Manga";
}

/**
 * Taxonomie canonique complète des affiliations Dragon Ball (ordre d'affichage).
 * Un même personnage peut appartenir à PLUSIEURS affiliations simultanément
 * (ex. Son Gokû : Guerriers Z, Clan Saiyan, Famille Son, École de la Tortue,
 * Équipe Univers 7, Patrouille Galactique). Zéro chaîne brute non normalisée.
 */
export const CANONICAL_AFFILIATION_ORDER = [
  // Héros, familles & écoles
  "Guerriers Z",
  "Famille Son",
  "Famille Vegeta & Capsule Corp",
  "École de la Tortue (Kame-Sen)",
  "École de la Grue (Tsuru-Sen)",
  "Terriens & Arts Martiaux",
  "Peuple Namek",
  "Résistance du Futur",
  // Clans & armées
  "Clan Saiyan",
  "Clan du Froid (Freezer)",
  "Armée de Freezer",
  "Commando Ginyu",
  "Armée du Ruban Rouge",
  "Patrouille Galactique",
  "Patrouille du Temps",
  "Bande de Pilaf",
  // Univers & Tournoi du Pouvoir
  "Équipe Univers 7",
  "Univers 6",
  "Univers 11 (Pride Troopers)",
  "Autres Univers (Tournoi)",
  // Divinités & royaumes
  "Hiérarchie Divine & Anges",
  "Dieux de la Destruction",
  "Kaïos & Kaïoshins",
  "Royaume des Démons (Makai)",
  // Antagonistes & factions hostiles
  "Clan Majin & Babidi",
  "Armée de Moro",
  "Clan Heeter",
  "Dragons Maléfiques",
  "Time Breakers",
  "Antagonistes & Mercenaires",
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
 * Extrait TOUTES les affiliations canoniques présentes dans une chaîne brute
 * (une chaîne composite comme « Patrouille Galactique / Guerriers Z » renvoie
 * les deux factions). Zéro doublon, zéro valeur parasite.
 */
export function extractAffiliationsFromText(raw: string | null | undefined): string[] {
  const a = (raw ?? "").trim();
  if (!a) return [];
  const low = normalizeSearchText(a);
  if (IGNORED_AFFILIATIONS.has(low)) return [];

  const found = new Set<string>();

  if (
    low.includes("z fighter") ||
    low.includes("z-fighter") ||
    low.includes("guerrier z") ||
    low.includes("guerriers z") ||
    low.includes("dragon team") ||
    low.includes("equipe dragon")
  ) {
    found.add("Guerriers Z");
  }

  if (low.includes("famille son") || low.includes("son family")) {
    found.add("Famille Son");
  }

  if (
    low.includes("capsule") ||
    low.includes("famille brief") ||
    low.includes("famille vegeta") ||
    low.includes("brief family")
  ) {
    found.add("Famille Vegeta & Capsule Corp");
  }

  if (low.includes("kame") || low.includes("ecole de la tortue") || low.includes("turtle school")) {
    found.add("École de la Tortue (Kame-Sen)");
  }

  if (low.includes("tsuru") || low.includes("ecole de la grue") || low.includes("crane school")) {
    found.add("École de la Grue (Tsuru-Sen)");
  }

  if (low.includes("resistance de la terre") || low.includes("futur") || low.includes("future")) {
    found.add("Résistance du Futur");
  }

  if (low.includes("ginyu") || low.includes("commando ginyu") || low.includes("ginyu force")) {
    found.add("Commando Ginyu");
    found.add("Armée de Freezer");
  }

  if (
    low.includes("freezer") ||
    low.includes("frieza") ||
    low.includes("freeza") ||
    low.includes("cold") ||
    low.includes("cooler")
  ) {
    found.add("Armée de Freezer");
    if (low.includes("clan") || low.includes("cold") || low.includes("cooler")) {
      found.add("Clan du Froid (Freezer)");
    }
  }

  if (
    low.includes("ruban rouge") ||
    low.includes("red ribbon") ||
    low.includes("gero") ||
    low.includes("hedo") ||
    low.includes("gamma")
  ) {
    found.add("Armée du Ruban Rouge");
  }

  if (low.includes("galactique") || low.includes("galactic patrol") || low.includes("jaco")) {
    found.add("Patrouille Galactique");
  }

  if (
    low.includes("time patrol") ||
    low.includes("patrouille du temps") ||
    low.includes("xenoverse")
  ) {
    found.add("Patrouille du Temps");
  }

  if (low.includes("pilaf")) {
    found.add("Bande de Pilaf");
  }

  if (
    low.includes("dieu de la destruction") ||
    low.includes("god of destruction") ||
    low.includes("beerus") ||
    low.includes("champa") ||
    low.includes("vermoud") ||
    low.includes("belmod")
  ) {
    found.add("Dieux de la Destruction");
    found.add("Hiérarchie Divine & Anges");
  }

  if (low.includes("kaio") || low.includes("shinjin")) {
    found.add("Kaïos & Kaïoshins");
    found.add("Hiérarchie Divine & Anges");
  }

  if (
    low.includes("assistant of") ||
    low.includes("assistant de") ||
    low.includes("whis") ||
    low.includes("vados") ||
    low.includes("zeno") ||
    low.includes("grand pretre") ||
    low.includes("grand priest") ||
    low.includes("dieu") ||
    low.includes("god") ||
    low.includes("ange") ||
    low.includes("angel") ||
    low.includes("divin") ||
    low.includes("hierarchie") ||
    low.includes("palais de dieu") ||
    low.includes("autre monde") ||
    low.includes("other world")
  ) {
    found.add("Hiérarchie Divine & Anges");
  }

  if (
    low.includes("babidi") ||
    low.includes("bibidi") ||
    low.includes("majin") ||
    low.includes("buu") ||
    low.includes("boo")
  ) {
    found.add("Clan Majin & Babidi");
  }

  if (low.includes("time breaker") || low.includes("towa") || low.includes("mira")) {
    found.add("Time Breakers");
    found.add("Royaume des Démons (Makai)");
  }

  if (
    low.includes("demon") ||
    low.includes("makai") ||
    low.includes("dabra") ||
    low.includes("dabura") ||
    low.includes("gomah") ||
    low.includes("tamagami") ||
    low.includes("glorio") ||
    low.includes("arinsu")
  ) {
    found.add("Royaume des Démons (Makai)");
  }

  if (low.includes("moro")) {
    found.add("Armée de Moro");
  }

  if (low.includes("heeter")) {
    found.add("Clan Heeter");
  }

  if (low.includes("shadow dragon") || low.includes("dragon malefique")) {
    found.add("Dragons Maléfiques");
  }

  if (
    low.includes("pride trooper") ||
    low.includes("univers 11") ||
    low.includes("universe 11") ||
    low.includes("jiren")
  ) {
    found.add("Univers 11 (Pride Troopers)");
  }

  if (low.includes("univers 6") || low.includes("universe 6")) {
    found.add("Univers 6");
  }

  if (low.includes("univers 7") || low.includes("universe 7")) {
    found.add("Équipe Univers 7");
  }

  if (/univers[e]?\s*(1|2|3|4|5|8|9|10|12)\b/.test(low) || low.includes("trio de dangers")) {
    found.add("Autres Univers (Tournoi)");
  }

  if (
    low.includes("saiyan") ||
    low.includes("planete vegeta") ||
    low.includes("planet vegeta") ||
    low.includes("bardock")
  ) {
    found.add("Clan Saiyan");
  }

  if (low.includes("namek")) {
    found.add("Peuple Namek");
  }

  if (
    low.includes("terre") ||
    low.includes("terrien") ||
    low.includes("earth") ||
    low.includes("satan") ||
    low.includes("frypan") ||
    low.includes("tenkaichi") ||
    low.includes("arts martiaux") ||
    low.includes("martial") ||
    low.includes("karin") ||
    low.includes("korin")
  ) {
    found.add("Terriens & Arts Martiaux");
  }

  if (
    low.includes("villain") ||
    low.includes("antagoniste") ||
    low.includes("mechant") ||
    low.includes("bojack") ||
    low.includes("boujack") ||
    low.includes("turles") ||
    low.includes("thales") ||
    low.includes("slug") ||
    low.includes("machine mutant") ||
    low.includes("baby") ||
    low.includes("tsufur") ||
    low.includes("tuffle") ||
    low.includes("zamasu") ||
    low.includes("black") ||
    low.includes("crusher") ||
    low.includes("garlic") ||
    low.includes("pirate") ||
    low.includes("mercen")
  ) {
    found.add("Antagonistes & Mercenaires");
  }

  return sortAffiliations([...found]);
}

/** Rétro-compatibilité : première affiliation canonique d'une chaîne brute. */
export function normalizeAffiliationLabel(raw: string | null | undefined): string | null {
  return extractAffiliationsFromText(raw)[0] ?? null;
}

function sortAffiliations(list: string[]): string[] {
  return list.toSorted((a, b) => {
    const ia = CANONICAL_AFFILIATION_ORDER.indexOf(
      a as (typeof CANONICAL_AFFILIATION_ORDER)[number],
    );
    const ib = CANONICAL_AFFILIATION_ORDER.indexOf(
      b as (typeof CANONICAL_AFFILIATION_ORDER)[number],
    );
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, "fr");
  });
}

/**
 * Calcule l'ensemble complet des affiliations canoniques d'un personnage en
 * croisant son affiliation principale, toutes les affiliations de ses variantes
 * de saga, sa race, son nom et ses sagas d'apparition.
 */
export function resolveAllCharacterAffiliations(input: {
  name?: string | null;
  race?: string | null;
  affiliation?: string | null;
  variantAffiliations?: ReadonlyArray<string | null | undefined>;
  sagas?: ReadonlyArray<string>;
}): string[] {
  const found = new Set<string>();

  for (const a of extractAffiliationsFromText(input.affiliation)) found.add(a);
  if (input.variantAffiliations) {
    for (const raw of input.variantAffiliations) {
      for (const a of extractAffiliationsFromText(raw)) found.add(a);
    }
  }

  // Enrichissement canonique depuis la race
  const raceLow = normalizeSearchText(input.race ?? "");
  if (raceLow.includes("saiyan") || raceLow.includes("saien") || raceLow.includes("saiyen")) {
    found.add("Clan Saiyan");
  }
  if (raceLow.includes("namek")) {
    found.add("Peuple Namek");
  }
  if (raceLow.includes("frieza") || raceLow.includes("freezer") || raceLow.includes("frost")) {
    found.add("Clan du Froid (Freezer)");
  }
  if (raceLow.includes("angel") || raceLow.includes("ange")) {
    found.add("Hiérarchie Divine & Anges");
  }
  if (raceLow.includes("kaio") || raceLow.includes("shinjin") || raceLow.includes("nucleico")) {
    found.add("Kaïos & Kaïoshins");
    found.add("Hiérarchie Divine & Anges");
  }
  if (raceLow.includes("demon") || raceLow.includes("makai")) {
    found.add("Royaume des Démons (Makai)");
  }
  if (raceLow.includes("majin")) {
    found.add("Clan Majin & Babidi");
  }

  // Enrichissement canonique par personnage / famille / factions majeures établies
  const nameLow = normalizeSearchText(input.name ?? "");
  const sagasLow = (input.sagas ?? []).map((s) => normalizeSearchText(s));
  const inTop = sagasLow.some(
    (s) => s.includes("survie") || s.includes("pouvoir") || s.includes("tournoi du pouvoir"),
  );
  const inMoro = sagasLow.some((s) => s.includes("moro") || s.includes("patrouille galactique"));

  // Famille Son
  if (
    /\b(goku|gohan|goten|chichi|chi-chi|pan|bardock|baddack|gyumao|raditz|son goku)\b/.test(
      nameLow,
    ) &&
    !nameLow.includes("black") &&
    !nameLow.includes("ginyu")
  ) {
    found.add("Famille Son");
  }

  // Famille Vegeta & Capsule Corp
  if (/\b(vegeta|bulma|trunks|bra|bulla|dr\.?\s*brief|tights|tarble)\b/.test(nameLow)) {
    found.add("Famille Vegeta & Capsule Corp");
  }

  // École de la Tortue (Kame-Sen)
  if (
    /\b(goku|krilin|krillin|yamcha|tortue geniale|muten roshi|roshi|kame sennin|gyumao|son gohan)\b/.test(
      nameLow,
    ) &&
    !nameLow.includes("black")
  ) {
    found.add("École de la Tortue (Kame-Sen)");
  }

  // École de la Grue (Tsuru-Sen)
  if (/\b(ten shin han|tenshinhan|tien|chaozu|chiaotzu|tao pai pai|tsuru sennin)\b/.test(nameLow)) {
    found.add("École de la Grue (Tsuru-Sen)");
  }

  // Commando Ginyu
  if (/\b(ginyu|recoome|reacum|burter|butta|jeice|jeece|guldo|gHourdo)\b/i.test(nameLow)) {
    found.add("Commando Ginyu");
    found.add("Armée de Freezer");
  }

  // Équipe Univers 7 (les 10 représentants du Tournoi du Pouvoir)
  if (
    /\b(goku|vegeta|gohan|piccolo|krilin|krillin|c-17|c-18|android 17|android 18|tortue geniale|muten roshi|roshi|ten shin han|tenshinhan|freezer|frieza)\b/.test(
      nameLow,
    ) &&
    !nameLow.includes("black") &&
    !nameLow.includes("future") &&
    !nameLow.includes("gt")
  ) {
    found.add("Équipe Univers 7");
  }

  // Patrouille Galactique (Goku & Vegeta pendant l'arc Moro, Jaco, Merus, Roi Galactique)
  if (
    /\b(jaco|merus|roi galactique|galactic king)\b/.test(nameLow) ||
    (/\b(goku|vegeta)\b/.test(nameLow) &&
      !nameLow.includes("black") &&
      !nameLow.includes("gt") &&
      (inMoro || found.has("Guerriers Z")))
  ) {
    found.add("Patrouille Galactique");
  }

  // Univers 6 (Hit, Cabba, Caulifla, Kale, Kefla, Frost, Magetta, Botamo, Champa, Vados)
  if (
    /\b(hit|cabba|kyabe|caulifla|kale|kefla|frost|magetta|botamo|champa|vados|saonel|pirina)\b/.test(
      nameLow,
    )
  ) {
    found.add("Univers 6");
  }

  // Univers 11 (Pride Troopers)
  if (
    /\b(jiren|toppo|dyspo|kahseral|cocotte|kunshi|tupper|zoiray|kettle|vuon|vermoud|belmod|marcarita)\b/.test(
      nameLow,
    )
  ) {
    found.add("Univers 11 (Pride Troopers)");
  }

  // Bande de Pilaf
  if (/\b(pilaf|mai|shu|shuu)\b/.test(nameLow)) {
    found.add("Bande de Pilaf");
  }

  // Armée du Ruban Rouge
  if (
    /\b(red|black|blue|white|silver|murazaki|violet|tao pai pai|dr\.?\s*gero|dr\.?\s*hedo|c-8|c-16|c-17|c-18|c-19|c-20|cell|gamma 1|gamma 2|magenta|carmine)\b/.test(
      nameLow,
    ) &&
    !nameLow.includes("goku black")
  ) {
    found.add("Armée du Ruban Rouge");
  }

  // Clan Heeter
  if (/\b(elec|gas|maki|oil)\b/.test(nameLow)) {
    found.add("Clan Heeter");
  }

  // Si un personnage est dans le Tournoi du Pouvoir et n'a pas encore d'univers, rien n'est inventé.
  void inTop;

  return sortAffiliations([...found]);
}

/** Retourne toutes les affiliations d'un item (gère `affiliations[]` et `affiliation` legacy). */
export function getItemAffiliations(item: TierlistItem): string[] {
  if (Array.isArray(item.affiliations) && item.affiliations.length > 0) {
    return item.affiliations;
  }
  return item.affiliation ? [item.affiliation] : [];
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

    for (const aff of getItemAffiliations(item)) {
      affiliationCounts.set(aff, (affiliationCounts.get(aff) ?? 0) + 1);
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
 * Filtre et trie un pool de cartes selon les facettes actives (y compris
 * multi-affiliations en mode ET ou OU) et la recherche.
 */
export function filterAndSortPool(
  pool: TierlistItem[],
  filters: TierlistPoolFilters,
): TierlistItem[] {
  const q = normalizeSearchText(filters.search);
  const matchMode = filters.affiliationMatchMode ?? "all";
  const selectedAffs = filters.affiliations ?? [];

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
    if (selectedAffs.length > 0) {
      const itemAffs = getItemAffiliations(item);
      if (matchMode === "all") {
        if (!selectedAffs.every((a) => itemAffs.includes(a))) return false;
      } else if (!selectedAffs.some((a) => itemAffs.includes(a))) {
        return false;
      }
    }
    if (q) {
      const labelNorm = normalizeSearchText(item.label);
      const jaNorm = item.nameJa ? normalizeSearchText(item.nameJa) : "";
      const raceNorm = item.category ? normalizeSearchText(item.category) : "";
      const affNorm = getItemAffiliations(item).map(normalizeSearchText).join(" ");
      if (
        !labelNorm.includes(q) &&
        !jaNorm.includes(q) &&
        !raceNorm.includes(q) &&
        !affNorm.includes(q)
      ) {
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
