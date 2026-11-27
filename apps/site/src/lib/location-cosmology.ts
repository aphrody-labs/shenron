// SPDX-License-Identifier: Apache-2.0
/**
 * Cosmologie & repérage dimensionnel des lieux Dragon Ball.
 *
 * Modélise les 7 plans d'échelle (du plan humain 3D sur Terre jusqu'au sommet
 * multiversel et au Monde du Vide) de manière cohérente avec l'ensemble des
 * fiches `bot.db_locations`, `CosmologyAtlas` et les repères VSBW / Daizenshuu.
 */

export type DimensionalStratumId =
  | "terrestrial"
  | "living-universe"
  | "other-universe"
  | "sub-dimensions"
  | "afterlife"
  | "divine-macrocosm"
  | "multiverse-peak";

export interface DimensionalStratum {
  id: DimensionalStratumId;
  level: number; // 0 (échelle humaine 3D) -> 6 (sommet multiversel / transcendance)
  code: string;
  label: string;
  shortLabel: string;
  dimensionTag: string;
  humanComparison: string;
  physicsNote: string;
  accentHex: string;
  badgeClass: string;
  dotClass: string;
  ringClass: string;
}

export const DIMENSIONAL_STRATA: readonly DimensionalStratum[] = [
  {
    id: "terrestrial",
    level: 0,
    code: "LVL 0 · 3D LOCAL",
    label: "Plan Terrestre (Échelle Humaine 3D)",
    shortLabel: "Terre (3D)",
    dimensionTag: "3D · Espace-temps humain ordinaire",
    humanComparison:
      "Point de référence 1:1 des humains en 3D : gravité 1 G, temps linéaire continu et secteurs géographiques terrestres (A-1 à C-4).",
    physicsNote:
      "Accessible à pied, en véhicule ou par vol (Bukūjutsu). Même le Sanctuaire de Dieu reste ancré dans la haute stratosphère terrestre.",
    accentHex: "#10b981",
    badgeClass: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
    ringClass: "ring-emerald-400/50",
  },
  {
    id: "living-universe",
    level: 1,
    code: "LVL 1 · 3D COSMIQUE",
    label: "Monde des Vivants · Univers 7",
    shortLabel: "Univers 7 (3D)",
    dimensionTag: "3D · Quatre Galaxies & Planètes",
    humanComparison:
      "Même plan 3D que les humains sur Terre, mais à l'échelle stellaire et galactique (années-lumière, quatre galaxies de l'Univers 7).",
    physicsNote:
      "Relié à la Terre par vaisseaux spatiaux, pods Saiyans ou Téléportation Instantanée (Shunkan Idō). Forme l'hémisphère inférieur du Macrocosme.",
    accentHex: "#38bdf8",
    badgeClass: "border-sky-400/45 bg-sky-500/15 text-sky-300",
    dotClass: "bg-sky-400",
    ringClass: "ring-sky-400/50",
  },
  {
    id: "other-universe",
    level: 2,
    code: "LVL 2 · AUTRE UNIVERS",
    label: "Univers Jumeau (ex. Univers 6)",
    shortLabel: "Autre Univers",
    dimensionTag: "3D · Espace-temps distinct (12 Univers)",
    humanComparison:
      "Espace-temps 3D complet mais totalement séparé de l'Univers 7 par la paroi inter-universelle : inaccessible aux vaisseaux humains.",
    physicsNote:
      "Chaque univers possède sa propre Terre/Sadala et son propre Macrocosme. Seuls les Anges, Kaiōshin ou les Super Dragon Balls franchissent cette frontière.",
    accentHex: "#06b6d4",
    badgeClass: "border-cyan-400/45 bg-cyan-500/15 text-cyan-300",
    dotClass: "bg-cyan-400",
    ringClass: "ring-cyan-400/50",
  },
  {
    id: "sub-dimensions",
    level: 3,
    code: "LVL 3 · SOUS-DIMENSIONS",
    label: "Dimensions Parallèles, Poches & Makai",
    shortLabel: "Dimensions & Makai",
    dimensionTag: "3D+ / Axes décalés · Poches isolées",
    humanComparison:
      "Enclaves situées hors de la carte spatiale des humains : le temps y coule différemment (1 an = 1 jour) ou l'espace obéit à des lois occultes.",
    physicsNote:
      "Inclut les poches dimensionnelles (Salle de l'Esprit et du Temps, Dead Zone, Espace Sugoroku) et le Royaume des Démons (Dai Makai).",
    accentHex: "#f43f5e",
    badgeClass: "border-rose-400/45 bg-rose-500/15 text-rose-300",
    dotClass: "bg-rose-400",
    ringClass: "ring-rose-400/50",
  },
  {
    id: "afterlife",
    level: 4,
    code: "LVL 4 · 4D TRANSCENDANT",
    label: "L'Autre Monde (Ano Yo)",
    shortLabel: "Autre Monde (4D)",
    dimensionTag: "4D · Transcende la dimension des vivants",
    humanComparison:
      "Plan supérieur inaccessible aux humains vivants en 3D : l'Autre Monde transcende l'espace-temps mortel (sans vieillissement conventionnel).",
    physicsNote:
      "Occupe l'hémisphère supérieur du Macrocosme (Palais d'Enma, Route du Serpent, Planète Kaiō, Paradis, Enfer). Étendu à l'infini selon le Daizenshuu 7.",
    accentHex: "#818cf8",
    badgeClass: "border-indigo-400/45 bg-indigo-500/15 text-indigo-300",
    dotClass: "bg-indigo-400",
    ringClass: "ring-indigo-400/50",
  },
  {
    id: "divine-macrocosm",
    level: 5,
    code: "LVL 5 · SPHÈRE DIVINE & MACROCOSME",
    label: "Domaine Divin & Macrocosme Global",
    shortLabel: "Kaiōshinkai & Macrocosme",
    dimensionTag: "5D / Structure englobante · Hors sphère",
    humanComparison:
      "Dépasse l'ensemble de l'Univers 7 et de l'Autre Monde réunis : le Kaiōshinkai orbite à l'extérieur même du globe macrocosmique.",
    physicsNote:
      "Seul le Kai Kai des Kaiōshin ou le trajet des Anges (Whis) permet d'y accéder depuis le monde des mortels. Le Macrocosme englobe strates 0, 1 et 4.",
    accentHex: "#f59e0b",
    badgeClass: "border-amber-400/45 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400",
    ringClass: "ring-amber-400/50",
  },
  {
    id: "multiverse-peak",
    level: 6,
    code: "LVL 6 · SOMMET MULTIVERSEL",
    label: "Palais de Zeno & Monde du Vide",
    shortLabel: "Sommet & Néant",
    dimensionTag: "6D+ / Hors espace-temps · 12 Univers",
    humanComparison:
      "Au sommet absolu au-dessus des 12 Macrocosmes ou dans le Néant pur dénué de temps et d'espace : les humains 3D y sont infiniment inférieurs en échelle.",
    physicsNote:
      "Le Palais de Zeno surplombe les 12 Univers ; le Monde du Vide (Tournoi du Pouvoir) existe en dehors de tout univers, sans temps ni matière.",
    accentHex: "#c084fc",
    badgeClass: "border-purple-400/45 bg-purple-500/15 text-purple-300",
    dotClass: "bg-purple-400",
    ringClass: "ring-purple-400/50",
  },
] as const;

const SLUG_STRATUM_OVERRIDES: Record<string, DimensionalStratumId> = {
  // Level 6 — Multiverse Peak & Void
  "palais-zeno": "multiverse-peak",
  "arene-monde-du-vide": "multiverse-peak",
  "monde-du-vide": "multiverse-peak",
  // Level 5 — Sovereign Divine & Macrocosm
  "domaine-kaioshin": "divine-macrocosm",
  "planete-beerus": "divine-macrocosm",
  "macrocosme-univers-7": "divine-macrocosm",
  // Level 4 — Afterlife (4D transcendent over living world)
  "autre-monde": "afterlife",
  enfer: "afterlife",
  "chemin-du-serpent": "afterlife",
  "paradis-et-planete-grand-kaio": "afterlife",
  "planete-kaio": "afterlife",
  "palais-enma": "afterlife",
  // Level 3 — Parallel / Pocket Dimensions & Demon Realm
  "salle-esprit-temps": "sub-dimensions",
  "dead-zone": "sub-dimensions",
  "sugoroku-space": "sub-dimensions",
  "royaume-des-demons": "sub-dimensions",
  // Level 2 — Other Universe
  "planete-sadala": "other-universe",
  // Level 1 — Living World (Planets & Galaxies in U7)
  "monde-des-vivants": "living-universe",
  "planete-namek": "living-universe",
  "nouvelle-planete-namek": "living-universe",
  "planete-vegeta": "living-universe",
  "planete-yardrat": "living-universe",
  "planete-vampa": "living-universe",
};

/**
 * Détermine le plan dimensionnel d'un lieu à partir de son slug, son domaine
 * (`realm_type`) et son secteur/planète (`planet`). Cohérent avec l'ensemble des 42 fiches.
 */
export function resolveLocationStratum(loc: {
  slug: string;
  realm_type?: string | null;
  planet?: string | null;
}): DimensionalStratum {
  const override = SLUG_STRATUM_OVERRIDES[loc.slug];
  if (override) {
    return DIMENSIONAL_STRATA.find((s) => s.id === override)!;
  }

  const realm = (loc.realm_type ?? "").toLowerCase();
  const planet = (loc.planet ?? "").toLowerCase();

  if (realm.includes("sommet") || planet.includes("zeno") || planet.includes("néant")) {
    return DIMENSIONAL_STRATA[6]!;
  }
  if (realm.includes("divin") || planet.includes("kaiōshin") || planet.includes("beerus")) {
    return DIMENSIONAL_STRATA[5]!;
  }
  if (realm.includes("morts") || planet.includes("autre monde")) {
    return DIMENSIONAL_STRATA[4]!;
  }
  if (realm.includes("dimension") || realm.includes("démon") || planet.includes("makai")) {
    return DIMENSIONAL_STRATA[3]!;
  }
  if (realm.includes("univers 6") || planet.includes("univers 6")) {
    return DIMENSIONAL_STRATA[2]!;
  }
  if (realm.includes("univers") || realm.includes("cosmologie")) {
    return DIMENSIONAL_STRATA[1]!;
  }
  return DIMENSIONAL_STRATA[0]!;
}
