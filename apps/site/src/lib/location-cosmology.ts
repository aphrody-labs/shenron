// SPDX-License-Identifier: Apache-2.0
/**
 * Cosmologie & repérage dimensionnel des lieux Dragon Ball.
 *
 * Modélise :
 *  1) Les 7 strates cosmologiques globales (`DIMENSIONAL_STRATA`) pour classer
 *     l'ensemble des 42 fiches `bot.db_locations` de manière cohérente.
 *  2) Un plan de carte GPS focalisé par fiche (`buildLocationScaleBlueprint`) :
 *     chaque lieu reçoit une géométrie, des zones de zoom, un diaporama explicatif
 *     centré sur son propre scale et sa propre comparaison aux humains en 3D,
 *     ainsi qu'une légende sur mesure.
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

/* -------------------------------------------------------------------------- */
/*  Cartes GPS focalisées par fiche (scale spécifique de chaque lieu)          */
/* -------------------------------------------------------------------------- */

export type LocationSceneKind =
  | "terrestrial-island"
  | "terrestrial-city"
  | "terrestrial-snow"
  | "terrestrial-mountain"
  | "terrestrial-vertical"
  | "living-planet"
  | "living-galaxies"
  | "other-universe"
  | "pocket-time-chamber"
  | "pocket-dead-zone"
  | "pocket-sugoroku"
  | "pocket-makai"
  | "afterlife-overview"
  | "afterlife-enma"
  | "afterlife-serpent"
  | "afterlife-kaio"
  | "afterlife-heaven"
  | "afterlife-hell"
  | "divine-kaioshin"
  | "divine-beerus"
  | "divine-macrocosm"
  | "multiverse-zeno"
  | "multiverse-void";

export interface ScaleFocusZone {
  id: string;
  stepLabel: string;
  title: string;
  humanComparison: string;
  detail: string;
  anchor: { x: number; y: number; zoom: number };
}

export interface ScaleLegendItem {
  shape: "beacon" | "human" | "circle" | "ring" | "hex" | "portal" | "barrier";
  color: string;
  label: string;
  description: string;
}

export interface LocationScaleMode {
  id: string;
  label: string;
  tierTag: string;
  colorHex: string;
  visualStyle: "local" | "planetary" | "pocket" | "4d" | "macrocosm" | "low-outer";
  summary: string;
  visualCue: string;
}

export interface LocationScaleBlueprint {
  sceneKind: LocationSceneKind;
  stratum: DimensionalStratum;
  mapTitle: string;
  scaleBadge: string;
  gravityLabel: string;
  accessLabel: string;
  humanRatioLabel: string;
  sectorCode: string;
  terrainTag: string;
  secondaryTag: string;
  scaleModes: readonly LocationScaleMode[];
  focusZones: readonly ScaleFocusZone[];
  legendItems: readonly ScaleLegendItem[];
}

interface TerrestrialProfile {
  sceneKind:
    | "terrestrial-island"
    | "terrestrial-city"
    | "terrestrial-snow"
    | "terrestrial-mountain"
    | "terrestrial-vertical";
  sectorCode: string;
  terrainTag: string;
  secondaryTag: string;
  localRadius: string;
  accessLabel: string;
  focusTitle: string;
  focusDetail: string;
}

const TERRESTRIAL_PROFILES: Record<string, TerrestrialProfile> = {
  "kame-house": {
    sceneKind: "terrestrial-island",
    sectorCode: "SECTEUR SUD · OCÉAN",
    terrainTag: "Îlot isolé (≈ 40 m)",
    secondaryTag: "Niveau mer · 0 m",
    localRadius: "Rayon local ~100 m sur océan ouvert",
    accessLabel: "Bateau, Nuage Magique ou Vol",
    focusTitle: "Îlot de Kamé Sennin — Repère 1:1 en mer",
    focusDetail:
      "Un îlot minuscule au milieu de l'océan : idéal pour visualiser l'échelle humaine 3D pure (maison, palmier, plage de quelques dizaines de mètres) avant toute montée cosmique.",
  },
  "ile-entrainement-kame": {
    sceneKind: "terrestrial-island",
    sectorCode: "SECTEUR SUD · ARCHIPEL",
    terrainTag: "Île d'entraînement",
    secondaryTag: "Pistes & falaises",
    localRadius: "Périmètre côtier ~8 km",
    accessLabel: "Vol ou traversée maritime",
    focusTitle: "Île d'entraînement — Terrain de conditionnement 3D",
    focusDetail:
      "Zone insulaire complète dédiée à l'entraînement physique sous gravité 1 G (courses, livraisons, labours à main nue) dans les lois terrestres ordinaires.",
  },
  "arene-tenkaichi-budokai": {
    sceneKind: "terrestrial-island",
    sectorCode: "ÎLE PAPAYA · SUD",
    terrainTag: "Enceinte Tenkaichi",
    secondaryTag: "Tatami 30×30 m",
    localRadius: "Île Papaya (~12 km) · Ring central",
    accessLabel: "Avion / Bateau civil",
    focusTitle: "Tatami & Île Papaya — Échelle de duel réglementée",
    focusDetail:
      "À l'échelle humaine, un ring carré de pierre entouré de gradins : la destruction du ring ou de la lune depuis l'arène sert de mètre-étalon aux exploits précoces.",
  },
  "village-pingouin": {
    sceneKind: "terrestrial-island",
    sectorCode: "ÎLE PENGUIN · SUD",
    terrainTag: "Bourgade côtière",
    secondaryTag: "Zone gag-manga",
    localRadius: "Secteur insulaire ~6 km",
    accessLabel: "Route / Voie aérienne",
    focusTitle: "Village Pingouin — Échelle locale côtière",
    focusDetail:
      "Bourgade terrestre à échelle humaine 1:1 abritant le laboratoire Norimaki, intégrée au globe terrestre de Dragon Ball.",
  },
  "capitale-de-l-ouest": {
    sceneKind: "terrestrial-city",
    sectorCode: "SECTEUR OUEST · B-2",
    terrainTag: "Mégalopole à dômes",
    secondaryTag: "Grille urbaine 3D",
    localRadius: "Aire métropolitaine ~45 km",
    accessLabel: "Aéroglisseur / Métro / Vol",
    focusTitle: "Capitale de l'Ouest — Grille urbaine 3D",
    focusDetail:
      "Cité technologique majeure de la Terre : permet de calibrer les attaques de niveau quartier, ville (City) ou métropole face aux bâtiments à dômes Capsule.",
  },
  "capsule-corporation": {
    sceneKind: "terrestrial-city",
    sectorCode: "OUEST · C-2",
    terrainTag: "Complexe Capsule",
    secondaryTag: "Salles gravité 100–400 G",
    localRadius: "Campus privé ~1,2 km",
    accessLabel: "Rue urbaine / Piste privée",
    focusTitle: "Complexe Capsule Corp — Gravité artificielle locale",
    focusDetail:
      "Ancrée en pleine Capitale de l'Ouest (1 G), l'enceinte renferme des salles d'entraînement artificielles allant jusqu'à 300–450 G sans altérer l'espace-temps.",
  },
  "king-castle": {
    sceneKind: "terrestrial-city",
    sectorCode: "CAPITALE CENTRALE",
    terrainTag: "Citadelle royale",
    secondaryTag: "Centre politique mondial",
    localRadius: "Quartier impérial ~4 km",
    accessLabel: "Aviation / Routes royales",
    focusTitle: "King Castle — Cœur de la Capitale Centrale",
    focusDetail:
      "Siège du Roi de la Terre : point de référence urbain lorsque Piccolo Daimaō détruit des secteurs entiers de la capitale (échelle ville / multi-blocs).",
  },
  "ginger-town": {
    sceneKind: "terrestrial-city",
    sectorCode: "SECTEUR B-3 · BANLIEUE",
    terrainTag: "Ville vidée (Cell)",
    secondaryTag: "Échelle City-Block",
    localRadius: "Ville moyenne ~5 km",
    accessLabel: "Voie routière / Vol",
    focusTitle: "Ginger Town — Ville moyenne terrestre",
    focusDetail:
      "Ville de taille humaine servant d'étalon lors de l'apparition de Cell imparfait (absorption de 15 000 habitants, duel contre Piccolo).",
  },
  "arene-cell-game": {
    sceneKind: "terrestrial-city",
    sectorCode: "PROVINCE NORD-CENTRE",
    terrainTag: "Plateau & Ring 40 m",
    secondaryTag: "Cratère d'impact",
    localRadius: "Dalle rocheuse + rayon de souffle",
    accessLabel: "Vol (Z-Fighters) / Hélico",
    focusTitle: "Ring du Cell Game — Dalle rocheuse en plaine",
    focusDetail:
      "Dalle taillée à échelle humaine avant d'être pulvérisée : les ondes de choc de Goku, Cell et Gohan menacent la croûte terrestre entière sous leurs pieds.",
  },
  "village-jingle": {
    sceneKind: "terrestrial-snow",
    sectorCode: "GRAND NORD · POLAIRE",
    terrainTag: "Toundra enneigée",
    secondaryTag: "Froid extrême (-30 °C)",
    localRadius: "Vallée polaire ~5 km",
    accessLabel: "Traîneau / Avion / Vol",
    focusTitle: "Village Jingle — Avant-poste polaire humain",
    focusDetail:
      "Petit village humain enneigé au pied de la Muscle Tower : environnement terrestre hostile uniquement par son climat 3D.",
  },
  "muscle-tower": {
    sceneKind: "terrestrial-snow",
    sectorCode: "GRAND NORD · BASTION",
    terrainTag: "Tour fortifiée (6 étages)",
    secondaryTag: "Hauteur ~80 m",
    localRadius: "Forteresse verticale locale",
    accessLabel: "Approche terrestre / Ascenseurs",
    focusTitle: "Muscle Tower — Bastion vertical 6 étages",
    focusDetail:
      "Structure humaine à 6 niveaux (labyrinthe, Buyon, sergent Metallic) permettant de jauger les prouesses de niveau bâtiment (Building).",
  },
  "mont-paozu": {
    sceneKind: "terrestrial-mountain",
    sectorCode: "EST · CHAÎNE PAOZU",
    terrainTag: "Massif montagneux",
    secondaryTag: "Faune géante locale",
    localRadius: "Vallée et sommets ~25 km",
    accessLabel: "Sentiers / Nuage Magique",
    focusTitle: "Mont Paozu — Vallée rurale & crêtes 3D",
    focusDetail:
      "Zone montagneuse sauvage où vivent Son Goku et sa famille : référence naturelle 1:1 (rivières, forêts, rochers et dinosaures terrestres).",
  },
  "mont-frypan": {
    sceneKind: "terrestrial-mountain",
    sectorCode: "SUD-EST · VOLCAN",
    terrainTag: "Montagne embrasée",
    secondaryTag: "Rayon Kamehameha",
    localRadius: "Massif ~3 km",
    accessLabel: "Véhicule / Nuage Magique",
    focusTitle: "Mont Frypan — Étalon du 1er Kamehameha de Roshi",
    focusDetail:
      "Massif rocheux pulvérisé d'un seul Kamehameha par Kamé Sennin : premier saut clair de l'échelle humaine à l'échelle montagne (Mountain).",
  },
  "qg-armee-red-ribbon": {
    sceneKind: "terrestrial-mountain",
    sectorCode: "SECTEUR OUEST · BASE",
    terrainTag: "Complexe militaire",
    secondaryTag: "Bunkers & pistes",
    localRadius: "Base fortifiée ~4 km",
    accessLabel: "Aviation militaire / Nuage",
    focusTitle: "QG Red Ribbon — Base militaire terrestre",
    focusDetail:
      "Complexe armé conventionnel (chars, missiles, gardes) démontrant qu'un combattant de niveau mur/bâtiment surclasse toute armée humaine 3D.",
  },
  "laboratoire-dr-gero": {
    sceneKind: "terrestrial-mountain",
    sectorCode: "NORD · CANYON C-20",
    terrainTag: "Bunker souterrain",
    secondaryTag: "Porte blindée",
    localRadius: "Grotte & sous-sol ~500 m",
    accessLabel: "Coordonnées cachées / Vol",
    focusTitle: "Laboratoire du Dr. Gero — Enclave souterraine",
    focusDetail:
      "Bunker encastré dans la roche montagneuse : à l'échelle bâtiment, abritant pourtant des cyborgs capables de briser des planètes.",
  },
  "palais-uranai-baba": {
    sceneKind: "terrestrial-mountain",
    sectorCode: "DÉSERT OCCIDENTAL",
    terrainTag: "Palais isolé & arènes",
    secondaryTag: "Accès 24h des morts",
    localRadius: "Domaine désertique ~2 km",
    accessLabel: "Désert / Permission d'Enma",
    focusTitle: "Palais d'Uranai Baba — Relais terrestre vers les âmes",
    focusDetail:
      "Édifice bien terrestre en plein désert (échelle humaine), mais servant de point de transit officiel aux défunts autorisés pour 24 heures.",
  },
  "terre-sacree-karin": {
    sceneKind: "terrestrial-mountain",
    sectorCode: "SOL · BASE DE LA TOUR",
    terrainTag: "Forêt sacrée (0 m)",
    secondaryTag: "Pied de la Tour Karin",
    localRadius: "Plaine forestière ~10 km",
    accessLabel: "Route / Nuage Magique",
    focusTitle: "Terre Sacrée de Karin — Base au sol (0 m)",
    focusDetail:
      "Forêt de niveau terrestre (0 m) où vit Upa : point d'ancrage au sol de la colonne verticale menant vers la Tour Karin et le Sanctuaire.",
  },
  "tour-karin": {
    sceneKind: "terrestrial-vertical",
    sectorCode: "AXE VERTICAL · 8 000 M",
    terrainTag: "Pilier stratosphérique",
    secondaryTag: "Relie sol -> ciel",
    localRadius: "Colonne verticale de plusieurs km",
    accessLabel: "Escalade à mains nues / Nuage",
    focusTitle: "Tour Karin — Pilier intermédiaire de la colonne sacrée",
    focusDetail:
      "Colonne verticale dépassant les nuages : sépare le niveau humain au sol de la haute atmosphère tout en restant sous le Sanctuaire de Dieu.",
  },
  "sanctuaire-de-dieu": {
    sceneKind: "terrestrial-vertical",
    sectorCode: "STRATOSPHÈRE · SOMMET",
    terrainTag: "Plateforme flottante",
    secondaryTag: "Porte Salle Esprit/Temps",
    localRadius: "Disque céleste (~300 m) au sommet",
    accessLabel: "Bâton Nyoibō / Vol rapide",
    focusTitle: "Sanctuaire de Dieu — Sommet atmosphérique & Portail",
    focusDetail:
      "Plateforme suspendue tout en haut de l'atmosphère terrestre (toujours en 3D et ~1 G), abritant la porte vers la poche dimensionnelle du Temps.",
  },
};

function buildScaleModesForLocation(
  level: number,
  slug: string,
  name: string,
): readonly LocationScaleMode[] {
  if (level === 0) {
    return [
      {
        id: "human-1-1",
        label: "Humain 3D (1:1)",
        tierTag: "10-B · 1 G",
        colorHex: "#10b981",
        visualStyle: "local",
        summary: `${name} à échelle humaine directe : gravité 1 G, temps linéaire et distances en mètres/kilomètres.`,
        visualCue: "Cercles métriques 10 m -> 10 km centrés sur la cible.",
      },
      {
        id: "sector-destruction",
        label: "Ville / Montagne",
        tierTag: "8-A -> 7-A",
        colorHex: "#f59e0b",
        visualStyle: "planetary",
        summary:
          "Calibrage des destructions régionales (Kamehameha sur Mont Frypan, King Castle, Cell Game).",
        visualCue: "Onde de choc Ki étendue à l'horizon régional.",
      },
      {
        id: "planet-anchor",
        label: "Ancrage Planète Terre",
        tierTag: "5-B · Globe 3D",
        colorHex: "#38bdf8",
        visualStyle: "macrocosm",
        summary: "Reste contenu à la surface d'une seule planète 3D dans la Galaxie Nord.",
        visualCue: "Anneau global du globe terrestre englobant le secteur.",
      },
    ];
  }

  if (level === 1) {
    return [
      {
        id: "planetary-3d",
        label: "Planétaire / Galactique",
        tierTag: "5-B -> 3-C",
        colorHex: "#38bdf8",
        visualStyle: "planetary",
        summary: `${name} dans l'espace 3D mortel : comparaison directe avec la Terre (1 G) et les 4 quadrants galactiques.`,
        visualCue: "Échelle finie Terre (12 742 km) -> Galaxies.",
      },
      {
        id: "high-3a-infinite",
        label: "Espace Infini (Daizenshuu)",
        tierTag: "High 3-A (∞)",
        colorHex: "#fb923c",
        visualStyle: "macrocosm",
        summary:
          "Daizenshuu 4 (pl. 19–20, 53) & Daizenshuu 7 (pl. 42) : « espace infini de lumière et de ténèbres » contenant un nombre infini de galaxies.",
        visualCue: "Expansion infinie ∞ sans bordure physique.",
      },
      {
        id: "low-2c-spacetime",
        label: "Continuum 3D+1",
        tierTag: "Low 2-C",
        colorHex: "#818cf8",
        visualStyle: "4d",
        summary:
          "L'Univers mortel complet = Espace infini (∞) + axe temporel propre T₁, sous la cloison de l'Autre Monde.",
        visualCue: "Espace ∞ + Temps T₁ sous le voile de l'Au-delà.",
      },
    ];
  }

  if (level === 2) {
    return [
      {
        id: "twin-3d",
        label: "Planète U6 (3D)",
        tierTag: "5-B · Espace U6",
        colorHex: "#06b6d4",
        visualStyle: "planetary",
        summary: "Sur place, gravité et échelle humaine 3D similaires à la Terre de l'Univers 7.",
        visualCue: "Focus local sur Sadala (Univers 6).",
      },
      {
        id: "inter-universal",
        label: "2 Macrocosmes (2-C)",
        tierTag: "2-C · U7 ↔ U6",
        colorHex: "#f59e0b",
        visualStyle: "macrocosm",
        summary:
          "Deux espace-temps jumeaux complets et infinis (∞) séparés par la paroi inter-universelle : seuls les Anges/Kai Kai passent.",
        visualCue: "Deux sphères macrocosmiques séparées par paroi.",
      },
    ];
  }

  if (level === 3) {
    if (slug === "royaume-des-demons") {
      return [
        {
          id: "pocket-3d",
          label: "Revers Occulte (Makai)",
          tierTag: "3-A -> Low 2-C",
          colorHex: "#f43f5e",
          visualStyle: "pocket",
          summary:
            "Chōzenshū 4 (pl. 35) : « au revers de l'univers », dimension tripartite (3 Mondes Démoniaques) étanche aux Kaiō.",
          visualCue: "3 strates démoniaques au revers de l'Univers.",
        },
        {
          id: "rymus-daizenshuu",
          label: "Cosmogonie Rymus (5-D/6-D)",
          tierTag: "Low 1-C -> 1-C",
          colorHex: "#fb923c",
          visualStyle: "4d",
          summary:
            "Dragon Ball Daima (ép. 10) : le Dai Makai préexiste aux 12 Univers créés par le Seigneur Rymus (reliés par Warp-sama).",
          visualCue: "Origine primordiale générant les 12 Macrocosmes.",
        },
        {
          id: "rymus-koyama",
          label: "Lecture Koyama (1-A)",
          tierTag: "1-A Supérieur",
          colorHex: "#c084fc",
          visualStyle: "low-outer",
          summary:
            "Sous la grille de Takao Koyama, créer l'ensemble des 12 Macrocosmes place la cosmogonie de Rymus au-delà des hiérarchies infinies.",
          visualCue: "Source primordiale hors hiérarchies dimensionnelles.",
        },
      ];
    }

    return [
      {
        id: "pocket-3d",
        label: "Poche Dimensionnelle",
        tierTag: "3D+ · Isolée",
        colorHex: "#f43f5e",
        visualStyle: "pocket",
        summary:
          slug === "salle-esprit-temps"
            ? "Poche séparée à dilatation temporelle 365× (1 jour Terre = 1 an interne), gravité 10 G et étendue infinie."
            : `${name} constitue une enclave séparée des cartes spatiales humaines.`,
        visualCue: "Portail / faille isolant la poche du plan humain 3D.",
      },
      {
        id: "separate-spacetime",
        label: "Espace-temps distinct",
        tierTag: "Low 2-C",
        colorHex: "#fb923c",
        visualStyle: "4d",
        summary:
          "Briser ou détruire cette dimension (cri de Super Buu / Sugoroku) affecte un axe spatio-temporel propre.",
        visualCue: "Bulle spatio-temporelle autonome brisée par Ki.",
      },
    ];
  }

  if (level === 4) {
    return [
      {
        id: "afterlife-sobre",
        label: "Taille Infinie (Sobre)",
        tierTag: "High 3-A / Low 2-C",
        colorHex: "#38bdf8",
        visualStyle: "macrocosm",
        summary:
          "Univers mortel = ∞. Paradis & Enfer = chacun taille de l'Univers (Daizenshuu 7 pl. 222, DBZ ép. 269) → l'Autre Monde qui les contient est nécessairement INFINI (∞).",
        visualCue: "Comparaison directe : Univers ∞ = Paradis ∞ = Enfer ∞ ⊂ Autre Monde ∞.",
      },
      {
        id: "afterlife-daizenshuu",
        label: "Supérieur 5-D (Daizenshuu)",
        tierTag: "Low 1-C · 4D/5D",
        colorHex: "#818cf8",
        visualStyle: "4d",
        summary:
          "Daizenshuu 4 pl. 17 (« transcende les dimensions ») & SEG pl. 59 (« sans concept de temps ») : plan dimensionnel supérieur englobant l'espace-temps 3D+1.",
        visualCue: "Projection R>F : l'espace infini 3D+1 devient une tranche sous le plan 5-D.",
      },
      {
        id: "afterlife-koyama",
        label: "Hiérarchie Infinie (Koyama)",
        tierTag: "1-A / Low Outer",
        colorHex: "#c084fc",
        visualStyle: "low-outer",
        summary:
          "Takao Koyama : une hiérarchie INFINIE de dimensions (無限の階層 : D₃ → D₄ → … → D∞) sépare les vivants de l'Au-delà ; l'Autre Monde trône AU-DESSUS de toute cette infinité.",
        visualCue: "Échelle D₃ → D₄ → … → D∞ franchie : Autre Monde au sommet absolu.",
      },
    ];
  }

  if (level === 5) {
    return [
      {
        id: "macrocosm-2c",
        label: "Continuums (Sobre)",
        tierTag: "2-C · Multi-∞",
        colorHex: "#38bdf8",
        visualStyle: "planetary",
        summary:
          "Macrocosme réunissant 3 ensembles infinis/distincts : Monde Vivant (∞), Autre Monde (∞) et Orbite Kaiōshinkai (1/10e du globe).",
        visualCue: "Globe complet : hémisphère Vivant ∞ + hémisphère Au-delà ∞ + Orbite externe.",
      },
      {
        id: "divine-5d-6d",
        label: "5-D / 6-D (Daizenshuu)",
        tierTag: "Low 1-C -> 1-C",
        colorHex: "#f59e0b",
        visualStyle: "4d",
        summary:
          "Le Kaiōshinkai orbite à l'extérieur même du globe contenant l'Autre Monde (déjà transcendant) : un degré dimensionnel encore supérieur (5-D / 6-D).",
        visualCue: "Strates empilées : 3D+1 → Autre Monde (5-D) → Orbite Kaiōshinkai (6-D).",
      },
      {
        id: "divine-koyama",
        label: "Lecture Koyama (1-A+)",
        tierTag: "1-A Supérieur",
        colorHex: "#c084fc",
        visualStyle: "low-outer",
        summary:
          "Si l'Autre Monde trône déjà au-dessus de la hiérarchie infinie (D∞), l'orbite externe du Kaiōshinkai (inaccessible même aux Kaiō) le surplombe d'un cran qualitatif de plus.",
        visualCue: "Hiérarchie D∞ → Autre Monde (1-A) → Kaiōshinkai externe (1-A+).",
      },
    ];
  }

  return [
    {
      id: "multiverse-12u",
      label: "12 Macrocosmes / Vide ∞",
      tierTag: "2-C / High 3-A",
      colorHex: "#38bdf8",
      visualStyle: "macrocosm",
      summary:
        slug === "palais-zeno"
          ? "Le Palais de Zeno surplombe les 12 Macrocosmes infinis (6 paires jumelles)."
          : "Le Monde du Vide (Mu no Kai) est une étendue infinie (∞) sans temps ni matière hors des 12 Univers.",
      visualCue: "12 sphères macrocosmiques vs Néant infini sans horloge.",
    },
    {
      id: "multiverse-daizenshuu",
      label: "6-D / 7-D (Daizenshuu)",
      tierTag: "1-C · Sommet",
      colorHex: "#f59e0b",
      visualStyle: "4d",
      summary:
        "Surplombe ou englobe 12 Macrocosmes multi-dimensionnels complets (chacun incluant 3D+1, Autre Monde 5-D et Kaiōshinkai 6-D).",
      visualCue: "Architecture complète à 7 strates dimensionnelles.",
    },
    {
      id: "void-koyama",
      label: "Lecture Koyama (1-A+)",
      tierTag: "1-A+ / Hors Réalité",
      colorHex: "#c084fc",
      visualStyle: "low-outer",
      summary:
        slug === "palais-zeno"
          ? "Trône au sommet absolu au-dessus de 12 hiérarchies dimensionnelles infinies (Koyama)."
          : "Néant ontologique sans temps ni espace, extérieur aux 12 hiérarchies infinies.",
      visualCue: "Sommet absolu au-dessus des 12 hiérarchies D∞.",
    },
  ];
}

export function buildLocationScaleBlueprint(loc: {
  slug: string;
  name: string;
  realm_type?: string | null;
  planet?: string | null;
}): LocationScaleBlueprint {
  const stratum = resolveLocationStratum(loc);
  const scaleModes = buildScaleModesForLocation(stratum.level, loc.slug, loc.name);
  const raw = buildRawLocationScaleBlueprint(loc, stratum);
  return { ...raw, scaleModes };
}

function buildRawLocationScaleBlueprint(
  loc: {
    slug: string;
    name: string;
    realm_type?: string | null;
    planet?: string | null;
  },
  stratum: DimensionalStratum,
): Omit<LocationScaleBlueprint, "scaleModes"> {
  // 1) Lieux terrestres (LVL 0) — profil sur mesure par lieu
  if (stratum.level === 0) {
    const profile: TerrestrialProfile = TERRESTRIAL_PROFILES[loc.slug] ?? {
      sceneKind: "terrestrial-mountain",
      sectorCode: "TERRE · 3D LOCAL",
      terrainTag: loc.planet ?? "Secteur terrestre",
      secondaryTag: "Gravité 1 G",
      localRadius: "Échelle locale 1:1 (mètres à kilomètres)",
      accessLabel: "Transport humain ou Vol",
      focusTitle: `${loc.name} — Secteur terrestre 3D`,
      focusDetail:
        "Situé directement sur le plan terrestre ordinaire : toutes les mesures de distance, de gravité (1 G) et de temps sont à l'échelle 1:1 des humains.",
    };

    if (profile.sceneKind === "terrestrial-vertical") {
      const isSanctuary = loc.slug === "sanctuaire-de-dieu";
      return {
        sceneKind: "terrestrial-vertical",
        stratum,
        mapTitle: `Coupe Verticale GPS · ${loc.name}`,
        scaleBadge: "LVL 0 · AXE VERTICAL TERRESTRE",
        gravityLabel: "1 G (air raréfié en altitude)",
        accessLabel: profile.accessLabel,
        humanRatioLabel: "1:1 (3D) · Étage atmosphérique élevé",
        sectorCode: profile.sectorCode,
        terrainTag: profile.terrainTag,
        secondaryTag: profile.secondaryTag,
        focusZones: [
          {
            id: "ground",
            stepLabel: "1. Sol humain (0 m)",
            title: "Terre Sacrée de Karin — Base humaine 3D",
            humanComparison:
              "Au niveau 0 m vivent les humains ordinaires (Upa, Bora) sous atmosphère dense et gravité 1 G.",
            detail:
              "Sans escalade surhumaine ni Bâton Nyoibō, cette colonne verticale est inaccessible aux humains sans aviation.",
            anchor: { x: 320, y: 410, zoom: 1.45 },
          },
          {
            id: "karin",
            stepLabel: "2. Tour Karin",
            title: "Tour Karin — Mi-hauteur au-dessus des nuages",
            humanComparison:
              "Gravir la tour à la force des bras constitue la première épreuve surhumaine (plusieurs jours d'ascension).",
            detail:
              "Relie le sol à la couche nuageuse et sert de relais vers le Sanctuaire de Dieu via le Nyoibō.",
            anchor: { x: 320, y: 265, zoom: 1.45 },
          },
          {
            id: "sanctuary",
            stepLabel: isSanctuary ? "3. Sanctuaire (ICI)" : "3. Sanctuaire & Portail",
            title: isSanctuary
              ? "Sanctuaire de Dieu — Plateforme stratosphérique"
              : "Sommet — Sanctuaire & accès dimensionnel",
            humanComparison:
              "Toujours dans l'espace-temps 3D terrestre (non transcendant), mais perché à la frontière de l'espace.",
            detail:
              "Abrite la porte vers la Salle de l'Esprit et du Temps (poche 3D+ à dilatation 365×).",
            anchor: { x: 320, y: 122, zoom: 1.45 },
          },
        ],
        legendItems: [
          {
            shape: "beacon",
            color: "#fb923c",
            label: "Position exacte (ICI)",
            description: `Hauteur précise de ${loc.name} sur l'axe vertical`,
          },
          {
            shape: "human",
            color: "#10b981",
            label: "Humain 3D (Sol 0 m)",
            description: "Point de départ terrestre au pied de la colonne",
          },
          {
            shape: "portal",
            color: "#f43f5e",
            label: "Porte Esprit/Temps",
            description: "Relais au sommet vers une poche dimensionnelle",
          },
        ],
      };
    }

    return {
      sceneKind: profile.sceneKind,
      stratum,
      mapTitle: `Carte GPS Locale · ${loc.name}`,
      scaleBadge: "LVL 0 · ÉCHELLE HUMAINE 1:1 (3D)",
      gravityLabel: "1 G (Terre)",
      accessLabel: profile.accessLabel,
      humanRatioLabel: "1:1 · Référence humaine directe",
      sectorCode: profile.sectorCode,
      terrainTag: profile.terrainTag,
      secondaryTag: profile.secondaryTag,
      focusZones: [
        {
          id: "human",
          stepLabel: "1. Repère 1:1 (Humain 3D)",
          title: "Cercle métrique humain (1 m -> 100 m)",
          humanComparison:
            "Un humain en 3D mesure ~1,7 m : toute la scène est à l'échelle exacte de son corps, de sa vue et de ses pas.",
          detail:
            "Temps linéaire normal (1 seconde = 1 seconde sur tout le globe) et gravité terrestre constante de 1 G.",
          anchor: { x: 320, y: 255, zoom: 1.6 },
        },
        {
          id: "sector",
          stepLabel: "2. Secteur & Terrain",
          title: profile.focusTitle,
          humanComparison: profile.localRadius,
          detail: profile.focusDetail,
          anchor: { x: 320, y: 250, zoom: 1.2 },
        },
        {
          id: "globe",
          stepLabel: "3. Horizon Terrestre",
          title: "Ancrage dans le Globe Terrestre (12 742 km)",
          humanComparison:
            "Malgré sa portée narrative, ce lieu reste contenu à la surface d'une seule planète 3D dans la Galaxie Nord.",
          detail:
            "Sert d'étalon pour distinguer les exploits Mur / Bâtiment / Ville / Montagne / Planète.",
          anchor: { x: 320, y: 250, zoom: 0.95 },
        },
      ],
      legendItems: [
        {
          shape: "beacon",
          color: "#fb923c",
          label: "Cible GPS (ICI)",
          description: `Emplacement exact de ${loc.name} dans son secteur`,
        },
        {
          shape: "human",
          color: "#10b981",
          label: "Étalon Humain 3D (1:1)",
          description: "Référence physique 1 G / temps linéaire",
        },
        {
          shape: "ring",
          color: "#34d399",
          label: "Cercles métriques",
          description: "Échelles emboîtées : 100 m · 10 km · Horizon Terre",
        },
      ],
    };
  }

  // 2) Monde des Vivants & Planètes U7 (LVL 1)
  if (stratum.level === 1) {
    if (loc.slug === "monde-des-vivants") {
      return {
        sceneKind: "living-galaxies",
        stratum,
        mapTitle: "Carte GPS Galactique · Les 4 Galaxies (Univers 7)",
        scaleBadge: "LVL 1 · 3D COSMIQUE (HÉMISPHÈRE INFÉRIEUR)",
        gravityLabel: "Variable selon planète (1 G à 10 G+)",
        accessLabel: "Vaisseau spatial / Pods / Shunkan Idō",
        humanRatioLabel: "Même espace 3D · ~10²¹× la taille humaine",
        sectorCode: "U7 · 4 GALAXIES",
        terrainTag: "Espace-temps mortel",
        secondaryTag: "Hémisphère inférieur",
        focusZones: [
          {
            id: "earth-ref",
            stepLabel: "1. Terre (Galaxie Nord)",
            title: "Planète Terre — Point minuscule en Galaxie Nord",
            humanComparison:
              "La Terre des humains 3D n'est qu'une poussière en bordure de la Galaxie Nord, mais partage exactement les mêmes 3 dimensions d'espace.",
            detail:
              "Toutes les planètes du Monde des Vivants coexistent dans le même continuum espace-temps 3D+1.",
            anchor: { x: 235, y: 185, zoom: 1.5 },
          },
          {
            id: "four-galaxies",
            stepLabel: "2. 4 Quadrants Galactiques",
            title: "Galaxies Nord, Sud, Est et Ouest",
            humanComparison:
              "Les distances se comptent en milliers d'années-lumière : totalement hors de portée d'un humain sans vaisseau supraluminique.",
            detail:
              "Chaque quadrant est supervisé par un Kaiō (Nord, Sud, Est, Ouest). Inclut Namek, Vegeta, Yardrat et Vampa.",
            anchor: { x: 320, y: 250, zoom: 1.05 },
          },
          {
            id: "scale",
            stepLabel: "3. Frontière du Globe",
            title: "Paroi inférieure du Macrocosme U7",
            humanComparison:
              "Étendu à l'infini ou quasi-infini dans sa bulle 3D, mais strictement en dessous du plan transcendant 4D de l'Autre Monde.",
            detail:
              "Détruire cet hémisphère complet constitue le seuil Universel 3-A (vs Low 2-C pour l'espace-temps global).",
            anchor: { x: 320, y: 250, zoom: 0.9 },
          },
        ],
        legendItems: [
          {
            shape: "beacon",
            color: "#fb923c",
            label: "Monde des Vivants (ICI)",
            description: "Disque cosmique regroupant les 4 galaxies U7",
          },
          {
            shape: "human",
            color: "#10b981",
            label: "Repère Terre (Humains 3D)",
            description: "Planète d'origine des humains dans la Galaxie Nord",
          },
          {
            shape: "circle",
            color: "#38bdf8",
            label: "Planètes clés U7",
            description: "Namek, Vegeta, Yardrat, Vampa réparties par quadrant",
          },
        ],
      };
    }

    const planetDetails: Record<
      string,
      {
        sectorCode: string;
        gravity: string;
        terrainTag: string;
        secondaryTag: string;
        access: string;
        planetSpec: string;
      }
    > = {
      "planete-namek": {
        sectorCode: "COORD. 9045-XY · U7",
        gravity: "≈ 1 G (3 soleils)",
        terrainTag: "3 soleils · Sans nuit",
        secondaryTag: "Eaux vertes · Ajissa",
        access: "Vaisseau Namek (34 j) / Capsule (6 j)",
        planetSpec:
          "Éclairée en permanence par 3 soleils : gravité proche de la Terre 3D mais située à des années-lumière hors portée des fusées humaines.",
      },
      "nouvelle-planete-namek": {
        sectorCode: "SECTEUR EXILÉ · U7",
        gravity: "≈ 1 G",
        terrainTag: "Refuge Namek (Porunga)",
        secondaryTag: "Hors cartes impériales",
        access: "Shunkan Idō (via Kaiō) / Vaisseau",
        planetSpec:
          "Monde de remplacement recréé par Porunga loin des routes de Freezer : si éloignée que Goku doit passer par Kaiō pour la localiser au ki.",
      },
      "planete-vegeta": {
        sectorCode: "ORBE SAIYAN · 10 G",
        gravity: "10 G (10× Terre)",
        terrainTag: "Gravité 10× humaine",
        secondaryTag: "Lune pleine périodique",
        access: "Pods Saiyans / Vaisseau de Freezer",
        planetSpec:
          "Gravité 10 fois supérieure à la Terre : un humain 3D ordinaire y serait écrasé sous son propre poids sans entraînement intense.",
      },
      "planete-yardrat": {
        sectorCode: "SECTEUR LOINTAIN · U7",
        gravity: "≈ 1 G",
        terrainTag: "Foyer du Shunkan Idō",
        secondaryTag: "Maîtrise du Contrôle Spirituel",
        access: "Pod Ginyū / Shunkan Idō",
        planetSpec:
          "Planète lointaine où Goku apprend la Téléportation Instantanée, permettant ensuite de traverser instantanément les années-lumière 3D.",
      },
      "planete-vampa": {
        sectorCode: "FRONTIÈRE ASTÉROÏDES · U7",
        gravity: "Hostile (> 1 G)",
        terrainTag: "Astéroïde désertique",
        secondaryTag: "Faune géante & acide",
        access: "Pod spatial (trajet de secours)",
        planetSpec:
          "Planète-astéroïde isolée aux confins de l'Univers 7 : ni eau douce ni civilisation, survivance extrême pour Broly et Paragus.",
      },
    };

    const pInfo = planetDetails[loc.slug] ?? {
      sectorCode: "SECTEUR GALACTIQUE U7",
      gravity: "Planétaire (3D)",
      terrainTag: loc.planet ?? "Planète U7",
      secondaryTag: "Univers 7",
      access: "Vaisseau / Shunkan Idō",
      planetSpec:
        "Planète située dans le même espace 3D que la Terre, mais séparée par des distances interstellaires.",
    };

    return {
      sceneKind: "living-planet",
      stratum,
      mapTitle: `Carte GPS Planétaire & Galactique · ${loc.name}`,
      scaleBadge: "LVL 1 · ÉCHELLE PLANÉTAIRE (U7 3D)",
      gravityLabel: pInfo.gravity,
      accessLabel: pInfo.access,
      humanRatioLabel: `Même 3D que la Terre · ${pInfo.gravity}`,
      sectorCode: pInfo.sectorCode,
      terrainTag: pInfo.terrainTag,
      secondaryTag: pInfo.secondaryTag,
      focusZones: [
        {
          id: "human-earth",
          stepLabel: "1. Distance vs Terre 3D",
          title: "Écart interstellaire depuis la Terre des humains",
          humanComparison:
            "Sur le même plan 3D que les humains, mais à des milliers d'années-lumière : un avion ou une fusée humaine mettrait des millénaires.",
          detail: `Accès canonique : ${pInfo.access}.`,
          anchor: { x: 165, y: 315, zoom: 1.45 },
        },
        {
          id: "planet-core",
          stepLabel: `2. ${loc.name}`,
          title: `${loc.name} — Physique & Gravité (${pInfo.gravity})`,
          humanComparison: pInfo.planetSpec,
          detail: `Conditions locales : ${pInfo.terrainTag} (${pInfo.secondaryTag}).`,
          anchor: { x: 430, y: 215, zoom: 1.45 },
        },
        {
          id: "quadrant",
          stepLabel: "3. Portée Planétaire / Stellaire",
          title: "Ancrage dans le quadrant de l'Univers 7",
          humanComparison:
            "Détruire cette planète équivaut à un exploit Planétaire (5-B) ou Large Planète selon la gravité et le diamètre.",
          detail: "Reste contenue dans l'hémisphère inférieur 3D du Macrocosme.",
          anchor: { x: 320, y: 250, zoom: 0.95 },
        },
      ],
      legendItems: [
        {
          shape: "beacon",
          color: "#fb923c",
          label: `${loc.name} (ICI)`,
          description: `Planète cible (${pInfo.gravity})`,
        },
        {
          shape: "human",
          color: "#10b981",
          label: "Terre (Référence 1 G)",
          description: "Point de départ des humains en 3D",
        },
        {
          shape: "ring",
          color: "#38bdf8",
          label: "Trajet spatial / Ki",
          description: "Couloir vaisseau ou saut Shunkan Idō",
        },
      ],
    };
  }

  // 3) Autre Univers (LVL 2 — Planète Sadala U6)
  if (stratum.level === 2) {
    return {
      sceneKind: "other-universe",
      stratum,
      mapTitle: `Carte GPS Inter-Universelle · ${loc.name} (U6)`,
      scaleBadge: "LVL 2 · UNIVERS JUMEAU (HORS U7)",
      gravityLabel: "≈ 1 G (Planète d'origine Saiyan U6)",
      accessLabel: "Cube des Anges / Kai Kai / Super Dragon Balls",
      humanRatioLabel: "3D jumeau · Séparé par paroi inter-universelle",
      sectorCode: "UNIVERS 6 · JUMEAU",
      terrainTag: "Berceau Saiyan U6",
      secondaryTag: "Paroi U7 ↔ U6",
      focusZones: [
        {
          id: "u7-earth",
          stepLabel: "1. Univers 7 (Humains 3D)",
          title: "Univers 7 — Côté humain enfermé",
          humanComparison:
            "Les humains 3D de l'Univers 7 ne peuvent ni voir ni atteindre l'Univers 6, même avec les meilleurs vaisseaux ou le Shunkan Idō.",
          detail:
            "Chaque univers forme un espace-temps hermétique distinct avec son propre axe temporel.",
          anchor: { x: 160, y: 250, zoom: 1.35 },
        },
        {
          id: "barrier",
          stepLabel: "2. Paroi Inter-Universelle",
          title: "Frontière hermétique entre deux Macrocosmes",
          humanComparison:
            "Franchir cette paroi exige un transport divin (Cube de Whis/Vados) ou une distorsion dimensionnelle majeure.",
          detail:
            "Les Univers 6 et 7 sont jumeaux : mêmes races originelles (Saiyans, Nameks) mais histoires distinctes.",
          anchor: { x: 320, y: 250, zoom: 1.4 },
        },
        {
          id: "sadala",
          stepLabel: "3. Planète Sadala (ICI)",
          title: "Planète Sadala — Côté Univers 6",
          humanComparison:
            "À la surface, la gravité et l'échelle restent 3D humaines, mais le saut cosmologique jusqu'ici est d'ordre inter-universel.",
          detail:
            "Contrairement à l'U7 où Sadala a été détruite, la Sadala de l'Univers 6 est restée prospère.",
          anchor: { x: 485, y: 250, zoom: 1.45 },
        },
      ],
      legendItems: [
        {
          shape: "beacon",
          color: "#fb923c",
          label: `${loc.name} (ICI)`,
          description: "Planète cible située dans l'Univers 6",
        },
        {
          shape: "human",
          color: "#10b981",
          label: "Terre (Univers 7)",
          description: "Espace-temps humain 3D d'origine",
        },
        {
          shape: "barrier",
          color: "#06b6d4",
          label: "Paroi Inter-Universelle",
          description: "Barrière séparant les deux espace-temps",
        },
      ],
    };
  }

  // 4) Sous-dimensions, poches & Makai (LVL 3)
  if (stratum.level === 3) {
    if (loc.slug === "salle-esprit-temps") {
      return {
        sceneKind: "pocket-time-chamber",
        stratum,
        mapTitle: "Carte GPS Dimensionnelle · Salle de l'Esprit et du Temps",
        scaleBadge: "LVL 3 · POCHE 3D+ (DILATATION 365×)",
        gravityLabel: "10 G · Température -40 °C à +50 °C",
        accessLabel: "Porte du Sanctuaire de Dieu",
        humanRatioLabel: "1 jour Terre (3D) = 1 an interne (365,25×)",
        sectorCode: "POCHE TEMPORELLE",
        terrainTag: "Néant blanc infini",
        secondaryTag: "Porte unique Terre <-> Poche",
        focusZones: [
          {
            id: "sanctuary-door",
            stepLabel: "1. Porte au Sanctuaire (3D)",
            title: "Côté Terre — Sanctuaire de Dieu (1 G, temps 1×)",
            humanComparison:
              "Depuis le point de vue humain au Sanctuaire, un combattant entré dans la salle n'est absent que quelques heures.",
            detail:
              "Si la porte est détruite de l'intérieur, la poche est isolée à jamais sauf déchirure dimensionnelle (Cri de Super Buu / Gotenks).",
            anchor: { x: 155, y: 250, zoom: 1.4 },
          },
          {
            id: "portal",
            stepLabel: "2. Sas Dimensionnel",
            title: "Frontière de dilatation temporelle (365×)",
            humanComparison:
              "Franchir le seuil fait basculer le temps biologique : 1 minute dehors = ~6 heures dedans ; 1 jour dehors = 1 an dedans.",
            detail:
              "Preuve directe d'un espace-temps séparé à axe temporel indépendant de l'Univers 7.",
            anchor: { x: 300, y: 250, zoom: 1.5 },
          },
          {
            id: "white-void",
            stepLabel: "3. Étendue Blanche (ICI)",
            title: "Salle de l'Esprit et du Temps — Étendue infinie (10 G)",
            humanComparison:
              "Au-delà de la zone habitable (gravité 1 G), l'espace blanc s'étend à une taille planétaire voire infinie sous 10 G et air raréfié.",
            detail:
              "Échelle de destruction de poche dimensionnelle (Pocket Reality) lorsque Buu ou Vegeta font éclater la salle.",
            anchor: { x: 465, y: 250, zoom: 1.35 },
          },
        ],
        legendItems: [
          {
            shape: "beacon",
            color: "#fb923c",
            label: "Salle Esprit & Temps (ICI)",
            description: "Poche temporelle isolée (10 G, 365×)",
          },
          {
            shape: "human",
            color: "#10b981",
            label: "Sanctuaire (Temps 1×)",
            description: "Point d'ancrage humain 3D avant la porte",
          },
          {
            shape: "portal",
            color: "#f43f5e",
            label: "Porte Dimensionnelle",
            description: "Transition unique pouvant être brisée par cri spatial",
          },
        ],
      };
    }

    if (loc.slug === "dead-zone") {
      return {
        sceneKind: "pocket-dead-zone",
        stratum,
        mapTitle: "Carte GPS Dimensionnelle · Dead Zone (Vortex)",
        scaleBadge: "LVL 3 · VORTEX D'OBSCURITÉ ISOLÉ",
        gravityLabel: "Aspiration gravitationnelle extrême",
        accessLabel: "Ouverture de brèche (Garlic Jr.)",
        humanRatioLabel: "Poche abyssale hors espace-temps humain",
        sectorCode: "VORTEX · DEAD ZONE",
        terrainTag: "Trou noir dimensionnel",
        secondaryTag: "Prison sans retour",
        focusZones: [
          {
            id: "earth-sky",
            stepLabel: "1. Brèche depuis la Terre",
            title: "Ciel du Palais / Terre 3D aspirée",
            humanComparison:
              "Pour un humain 3D, elle apparaît comme un vortex noir déchirant le ciel au-dessus du Sanctuaire ou du Palais.",
            detail:
              "Attire la matière et les corps 3D vers l'intérieur comme un gouffre gravitationnel.",
            anchor: { x: 165, y: 250, zoom: 1.35 },
          },
          {
            id: "vortex",
            stepLabel: "2. Spirale d'absorption (ICI)",
            title: "Cœur de la Dead Zone — Poche obscure",
            humanComparison:
              "Espace sombre détaché de la géométrie terrestre normale, dont personne ne ressort par vol ou nage conventionnelle.",
            detail:
              "Seule une puissance explosive supérieure à la stabilité du portail ou le retrait de son invocateur le referme.",
            anchor: { x: 425, y: 250, zoom: 1.4 },
          },
        ],
        legendItems: [
          {
            shape: "beacon",
            color: "#fb923c",
            label: "Cœur de la Dead Zone",
            description: "Poche gravitationnelle scellée",
          },
          {
            shape: "human",
            color: "#10b981",
            label: "Plan Terrestre 3D",
            description: "Surface menacée d'aspiration",
          },
          {
            shape: "portal",
            color: "#f43f5e",
            label: "Gouffre dimensionnel",
            description: "Frontière d'aspiration à sens unique",
          },
        ],
      };
    }

    if (loc.slug === "sugoroku-space") {
      return {
        sceneKind: "pocket-sugoroku",
        stratum,
        mapTitle: "Carte GPS Dimensionnelle · Espace Sugoroku",
        scaleBadge: "LVL 3 · INTERSTICE HORS DIMENSIONS",
        gravityLabel: "Variable / Règles de jeu",
        accessLabel: "Déviation de Téléportation (Shunkan Idō / Kai Kai)",
        humanRatioLabel: "Flotte entre les dimensions · Hors carte 3D",
        sectorCode: "INTERSTICE · DBGT",
        terrainTag: "Plateau cosmique flottant",
        secondaryTag: "Hors trajectoire U7",
        focusZones: [
          {
            id: "drift",
            stepLabel: "1. Dérive hors U7",
            title: "Erreur de téléportation interdimensionnelle",
            humanComparison:
              "Lieu inexistant sur n'importe quelle carte 3D : on y tombe lorsque le Ki ou un Kai Kai dévie entre deux plans.",
            detail:
              "Suspendu dans le vide interstitiel entre Univers, Autre Monde et Dimensions parallèles.",
            anchor: { x: 195, y: 250, zoom: 1.35 },
          },
          {
            id: "board",
            stepLabel: "2. Plateau Sugoroku (ICI)",
            title: "Plateau de jeu cosmique & destruction par Kamehameha",
            humanComparison:
              "Plateforme finie entourée de néant dimensionnel : Goku Super Saiyan détruit l'espace-jeu lui-même pour s'en échapper.",
            detail: "Référence notable d'exploit de destruction d'espace interdimensionnel.",
            anchor: { x: 430, y: 250, zoom: 1.4 },
          },
        ],
        legendItems: [
          {
            shape: "beacon",
            color: "#fb923c",
            label: "Espace Sugoroku (ICI)",
            description: "Zone de dérive hors espace-temps normal",
          },
          {
            shape: "human",
            color: "#10b981",
            label: "Plan 3D normal",
            description: "Trajectoire initiale de téléportation",
          },
          {
            shape: "portal",
            color: "#f43f5e",
            label: "Faille de sortie",
            description: "Brèche ouverte par surcharge de Ki",
          },
        ],
      };
    }

    // Royaume des Démons (Makai)
    return {
      sceneKind: "pocket-makai",
      stratum,
      mapTitle: "Carte GPS Occulte · Royaume des Démons (Dai Makai)",
      scaleBadge: "LVL 3 · VERSANT OCCULTE INVERSÉ",
      gravityLabel: "Magie démoniaque & lois occultes",
      accessLabel: "Portes démoniaques / Magie (Dabra, Babidi, Warp)",
      humanRatioLabel: "Envers occulte du cosmos · Inaccessible aux humains",
      sectorCode: "DAI MAKAI · ENVERS",
      terrainTag: "Royaume occulte inversé",
      secondaryTag: "Magie > Science 3D",
      focusZones: [
        {
          id: "upper",
          stepLabel: "1. Monde des Vivants (3D)",
          title: "Face supérieure lumineuse (Terre & Univers)",
          humanComparison:
            "Les humains 3D évoluent sur la face matérielle de l'Univers, sans jamais percevoir son revers occulte.",
          detail: "Même un détecteur de Ki classique peine à sonder le Makai depuis l'extérieur.",
          anchor: { x: 320, y: 155, zoom: 1.3 },
        },
        {
          id: "seal",
          stepLabel: "2. Sceau & Frontière Magique",
          title: "Barrière occulte séparant les deux plans",
          humanComparison:
            "Seuls les mages, rois démons (Dabra) ou portails spécifiques franchissent ce plan inversé.",
          detail:
            "Dans Daima et les guides officiels, le Makai constitue un domaine à part régi par la magie.",
          anchor: { x: 320, y: 250, zoom: 1.45 },
        },
        {
          id: "makai",
          stepLabel: "3. Dai Makai (ICI)",
          title: "Royaume des Démons — Plan inversé",
          humanComparison:
            "Contient planètes, strates et citadelles démoniaques sous des lois occultes étrangères à la physique terrestre.",
          detail:
            "Domaine souverain de Dabra (Roi du Makai) et source des pouvoirs magiques majeurs.",
          anchor: { x: 320, y: 355, zoom: 1.35 },
        },
      ],
      legendItems: [
        {
          shape: "beacon",
          color: "#fb923c",
          label: "Royaume des Démons (ICI)",
          description: "Versant occulte inférieur / parallèle",
        },
        {
          shape: "human",
          color: "#10b981",
          label: "Monde Vivant 3D",
          description: "Plan matériel au-dessus du Makai",
        },
        {
          shape: "barrier",
          color: "#f43f5e",
          label: "Frontière Occulte",
          description: "Passage réservé à la magie ou aux portails",
        },
      ],
    };
  }

  // 5) L'Autre Monde 4D (LVL 4)
  if (stratum.level === 4) {
    const afterlifeSceneMap: Record<
      string,
      {
        sceneKind: LocationSceneKind;
        title: string;
        badge: string;
        sectorCode: string;
        gravity: string;
        access: string;
        terrain: string;
        secondary: string;
        anchor: { x: number; y: number; zoom: number };
        coreTitle: string;
        coreHuman: string;
        coreDetail: string;
      }
    > = {
      "autre-monde": {
        sceneKind: "afterlife-overview",
        title: "Coupe GPS 4D · L'Autre Monde (Ano Yo)",
        badge: "LVL 4 · 4D TRANSCENDANT (HÉMISPHÈRE SUPÉRIEUR)",
        sectorCode: "ANO YO · 4D INFINI",
        gravity: "Sans vieillissement (4D)",
        access: "Mort physique / Kai Kai / Ange",
        terrain: "Hémisphère supérieur 4D",
        secondary: "Transcende la 3D",
        anchor: { x: 320, y: 225, zoom: 1.05 },
        coreTitle: "Architecture complète de l'Autre Monde (4D)",
        coreHuman:
          "Transcende le plan 3D des vivants : les humains ordinaires n'y entrent qu'à leur mort sous forme d'âme.",
        coreDetail:
          "Regroupe le Palais d'Enma, l'Enfer en dessous, la Route du Serpent (1 000 000 km), les 4 planètes Kaiō et le Paradis.",
      },
      "palais-enma": {
        sceneKind: "afterlife-enma",
        title: "Carte GPS Frontière 4D · Palais d'Enma",
        badge: "LVL 4 · POSTE FRONTIÈRE 3D -> 4D",
        sectorCode: "DOUANE · ANO YO",
        gravity: "1 G (Bureau du Jugement)",
        access: "Trépas / Permission divine",
        terrain: "Station de tri des âmes",
        secondary: "Porte Enfer / Chemin Serpent",
        anchor: { x: 320, y: 250, zoom: 1.4 },
        coreTitle: "Poste-frontière d'Enma — Sas entre 3D et 4D",
        coreHuman:
          "Premier point d'arrivée de toute âme humaine après la mort : Enma décide du Paradis, de l'Enfer ou de l'accès à la Route du Serpent.",
        coreDetail:
          "Relie directement la Terre des vivants (via Baba/Kami) au Chemin du Serpent et à l'Enfer sous le plateau.",
      },
      "chemin-du-serpent": {
        sceneKind: "afterlife-serpent",
        title: "Carte GPS Itinéraire 4D · Chemin du Serpent (1 000 000 km)",
        badge: "LVL 4 · TRAJET 4D DE 1 000 000 KM",
        sectorCode: "ROUTE · 10⁶ KM",
        gravity: "≈ 1 G (chute -> Enfer)",
        access: "Départ du Palais d'Enma",
        terrain: "Chaussée sinueuse 1M km",
        secondary: "Mer de nuages -> Enfer",
        anchor: { x: 330, y: 245, zoom: 1.35 },
        coreTitle: "Route sinueuse de 1 000 000 km au-dessus des nuages",
        coreHuman:
          "Soit ~25 fois le tour complet de la Terre : Goku met ~6 mois à la parcourir en courant/volant au début de DBZ.",
        coreDetail:
          "Une chute hors du chemin à travers les nuages jaunes mène directement en Enfer sans retour possible.",
      },
      "planete-kaio": {
        sceneKind: "afterlife-kaio",
        title: "Carte GPS Locale 4D · Planète du Roi Kaiō (10 G)",
        badge: "LVL 4 · MICRO-PLANÈTE 10 G EN 4D",
        sectorCode: "KAIŌ NORD · 10 G",
        gravity: "10 G (10× Terre)",
        access: "Bout du Chemin du Serpent / Shunkan Idō",
        terrain: "Sphère ~100 m de rayon",
        secondary: "Piste circulaire + Bubbles",
        anchor: { x: 350, y: 235, zoom: 1.55 },
        coreTitle: "Planète minuscule (~100 m) à gravité 10 G en 4D",
        coreHuman:
          "Un humain 3D en ferait le tour à pied en 2 minutes si la gravité n'y était pas 10 fois plus forte que sur Terre.",
        coreDetail:
          "Malgré sa petite taille physique, elle flotte dans l'Autre Monde 4D, au bout du million de kilomètres du Serpent.",
      },
      "paradis-et-planete-grand-kaio": {
        sceneKind: "afterlife-heaven",
        title: "Carte GPS Sommet 4D · Paradis & Planète Grand Kaiō",
        badge: "LVL 4 · SOMMET DE L'AUTRE MONDE",
        sectorCode: "PARADIS · GRAND KAIŌ",
        gravity: "Douce / Céleste (4D)",
        access: "Âmes vertueuses / Combattants élus",
        terrain: "Monde fleuri géant",
        secondary: "Équivalent taille Univers",
        anchor: { x: 320, y: 175, zoom: 1.35 },
        coreTitle: "Paradis — Planète-continent de la taille d'un Univers",
        coreHuman:
          "Selon les guides officiels, le Paradis seul est vaste comme l'Univers des vivants et flotte tout en haut du dôme de l'Autre Monde.",
        coreDetail:
          "Surplombé par la Planète du Grand Kaiō où s'entraînent les plus grands héros défunts à travers les âges.",
      },
      enfer: {
        sceneKind: "afterlife-hell",
        title: "Carte GPS Abyssale 4D · L'Enfer (Jigoku)",
        badge: "LVL 4 · BAS-FONDS DE L'AUTRE MONDE",
        sectorCode: "JIGOKU · SOUS NUAGES",
        gravity: "4D · Sans sortie",
        access: "Sentence d'Enma / Chute du Serpent",
        terrain: "Mer de sang & pics",
        secondary: "Sous le plateau 4D",
        anchor: { x: 320, y: 340, zoom: 1.35 },
        coreTitle: "Enfer — Bassin inférieur sous la mer de nuages",
        coreHuman:
          "Invisible et inaccessible aux humains vivants en 3D : les âmes damnées y sont retenues sous les nuages jaunes sans pouvoir remonter.",
        coreDetail:
          "Situé à l'extrême base de l'hémisphère supérieur 4D, juste au-dessus du voile séparant le Monde des Vivants.",
      },
    };

    const meta = afterlifeSceneMap[loc.slug] ?? afterlifeSceneMap["autre-monde"]!;
    return {
      sceneKind: meta.sceneKind,
      stratum,
      mapTitle: meta.title,
      scaleBadge: meta.badge,
      gravityLabel: meta.gravity,
      accessLabel: meta.access,
      humanRatioLabel: "4D · Au-delà du plan mortel 3D",
      sectorCode: meta.sectorCode,
      terrainTag: meta.terrain,
      secondaryTag: meta.secondary,
      focusZones: [
        {
          id: "mortal-veil",
          stepLabel: "1. Voile 3D -> 4D",
          title: "Frontière dimensionnelle au-dessus des humains 3D",
          humanComparison:
            "Les humains vivants en 3D sont sous ce voile : ni fusée ni voyage spatial ne permet de passer du Monde Vivant à l'Autre Monde.",
          detail:
            "Le temps mortel n'y agit pas de la même façon (les corps conservés ne vieillissent pas).",
          anchor: { x: 320, y: 405, zoom: 1.35 },
        },
        {
          id: "core",
          stepLabel: `2. ${loc.name} (ICI)`,
          title: meta.coreTitle,
          humanComparison: meta.coreHuman,
          detail: meta.coreDetail,
          anchor: meta.anchor,
        },
        {
          id: "macro-context",
          stepLabel: "3. Portée 4D",
          title: "Place dans l'Hémisphère Supérieur 4D",
          humanComparison:
            "L'Autre Monde est décrit comme infini et supérieur en dimensionnalité au plan des vivants (seuil 4D / Low 2-C).",
          detail:
            "Une onde de choc traversant ce voile depuis le plan 3D (ex. Goku SSJ3 / Beerus vs Goku) est un marqueur majeur de powerscaling.",
          anchor: { x: 320, y: 230, zoom: 0.95 },
        },
      ],
      legendItems: [
        {
          shape: "beacon",
          color: "#fb923c",
          label: `${loc.name} (ICI)`,
          description: "Emplacement exact dans l'Autre Monde 4D",
        },
        {
          shape: "human",
          color: "#10b981",
          label: "Humains 3D (sous le voile)",
          description: "Plan inférieur des vivants inaccessible sans mort/téléportation",
        },
        {
          shape: "barrier",
          color: "#818cf8",
          label: "Voile 3D / 4D",
          description: "Séparation dimensionnelle mortel <-> au-delà",
        },
      ],
    };
  }

  // 6) Domaine Divin & Macrocosme (LVL 5)
  if (stratum.level === 5) {
    if (loc.slug === "domaine-kaioshin") {
      return {
        sceneKind: "divine-kaioshin",
        stratum,
        mapTitle: "Carte GPS Divine · Domaine des Kaiōshin (Orbite Externe)",
        scaleBadge: "LVL 5 · ORBITE HORS DU MACROCOSME",
        gravityLabel: "1 G divin (Monde Sacré)",
        accessLabel: "Kai Kai (Kaiōshin) / Anges uniquement",
        humanRatioLabel: "Hors du globe complet contenant Terre + 4D",
        sectorCode: "KAIŌSHINKAI · 5D",
        terrainTag: "Sphère dorée externe",
        secondaryTag: "Orbite hors U7",
        focusZones: [
          {
            id: "globe",
            stepLabel: "1. Globe Macrocosme (3D+4D)",
            title: "Le globe complet de l'Univers 7 + Autre Monde",
            humanComparison:
              "Tout ce que connaissent les humains 3D (Terre, galaxies) ET même tout l'Autre Monde 4D tiennent à l'intérieur de ce globe.",
            detail: "Pour un humain 3D, sortir de cette sphère est littéralement impensable.",
            anchor: { x: 225, y: 265, zoom: 1.25 },
          },
          {
            id: "orbit",
            stepLabel: "2. Orbite Externe (ICI)",
            title: "Kaiōshinkai — Satellisé à l'extérieur du Macrocosme",
            humanComparison:
              "Le Domaine Kaiōshin orbite autour du globe entier comme une lune sacrée : même le Shunkan Idō normal peine sans verrouillage divin.",
            detail:
              "Représente environ 1/10e du volume du globe macrocosmique sur les schémas du Daizenshuu 7.",
            anchor: { x: 475, y: 175, zoom: 1.45 },
          },
        ],
        legendItems: [
          {
            shape: "beacon",
            color: "#fb923c",
            label: "Domaine Kaiōshin (ICI)",
            description: "Orbite externe dorée hors du globe U7",
          },
          {
            shape: "ring",
            color: "#38bdf8",
            label: "Globe Macrocosme",
            description: "Contient Monde Vivant (3D) + Autre Monde (4D)",
          },
          {
            shape: "human",
            color: "#10b981",
            label: "Terre (Humains 3D)",
            description: "Point infime au fond de l'hémisphère inférieur",
          },
        ],
      };
    }

    if (loc.slug === "planete-beerus") {
      return {
        sceneKind: "divine-beerus",
        stratum,
        mapTitle: "Carte GPS Divine · Planète du Dieu de la Destruction",
        scaleBadge: "LVL 5 · SANCTUAIRE DE DESTRUCTION",
        gravityLabel: "≈ 1 G divin",
        accessLabel: "Bâton de Whis (Warp) / Shunkan Idō divin",
        humanRatioLabel: "Espace divin profond · Trajet Whis (~35 min vs Terre)",
        sectorCode: "NEBULA · BEERUS",
        terrainTag: "Arbre-palais en nébuleuse",
        secondaryTag: "Domaine Hakaishin",
        focusZones: [
          {
            id: "earth-dist",
            stepLabel: "1. Distance depuis la Terre 3D",
            title: "Trajet cosmique de Whis (35 min à vitesse divine)",
            humanComparison:
              "Même à la vitesse la plus rapide de l'univers (le bâton d'Ange de Whis), rejoindre la Terre prend ~35 minutes : inaccessible à toute technologie humaine.",
            detail: "Située dans une nébuleuse isolée à l'échelle divine du Macrocosme.",
            anchor: { x: 175, y: 315, zoom: 1.35 },
          },
          {
            id: "tree-planet",
            stepLabel: "2. Planète de Beerus (ICI)",
            title: "Temple de l'Arbre Géant & Bassins d'Eau",
            humanComparison:
              "Lieu d'entraînement des Dieux Super Saiyan : les ondes de choc de Beerus menacent l'ensemble du Macrocosme.",
            detail: "Résidence du Hakaishin et de l'Ange Whis de l'Univers 7.",
            anchor: { x: 435, y: 205, zoom: 1.45 },
          },
        ],
        legendItems: [
          {
            shape: "beacon",
            color: "#fb923c",
            label: "Planète de Beerus (ICI)",
            description: "Astéroïde-temple dans sa nébuleuse divine",
          },
          {
            shape: "human",
            color: "#10b981",
            label: "Terre (Humains 3D)",
            description: "Origine lointaine dans la Galaxie Nord",
          },
          {
            shape: "ring",
            color: "#f59e0b",
            label: "Trajet Warp (Whis)",
            description: "Couloir divin à vitesse supra-galactique",
          },
        ],
      };
    }

    // Macrocosme Univers 7
    return {
      sceneKind: "divine-macrocosm",
      stratum,
      mapTitle: "Carte GPS Structurelle · Macrocosme de l'Univers 7",
      scaleBadge: "LVL 5 · CONTENANT GLOBAL (3D + 4D + 5D)",
      gravityLabel: "Multi-strates (1 G -> transcendant)",
      accessLabel: "Contient tout l'Univers 7",
      humanRatioLabel: "Contient 100% des strates 0, 1, 3, 4 et orbite 5",
      sectorCode: "MACROCOSME U7",
      terrainTag: "Sphère emboîtée complète",
      secondaryTag: "Seuil Low 2-C / 2-C",
      focusZones: [
        {
          id: "human-grain",
          stepLabel: "1. Grain Humain 3D",
          title: "Terre 3D tout en bas du globe",
          humanComparison:
            "Les humains 3D ne représentent qu'un point infinitésimal à l'intérieur du demi-globe inférieur.",
          detail:
            "Leur échelle est dépassée successivement par les 4 Galaxies, puis le voile 4D, puis la sphère entière.",
          anchor: { x: 320, y: 345, zoom: 1.5 },
        },
        {
          id: "two-halves",
          stepLabel: "2. 2 Hémisphères + Orbite",
          title: "Monde Vivant (3D) + Autre Monde (4D) + Kaiōshinkai",
          humanComparison:
            "Un seul Macrocosme réunit plusieurs continums espace-temps distincts dans un globe unique.",
          detail:
            "C'est cette architecture entière que le choc des poings de Goku SSG et Beerus menace de détruire.",
          anchor: { x: 320, y: 245, zoom: 1.05 },
        },
      ],
      legendItems: [
        {
          shape: "beacon",
          color: "#fb923c",
          label: "Macrocosme U7 (ICI)",
          description: "Enveloppe globale de tous les plans de l'U7",
        },
        {
          shape: "ring",
          color: "#818cf8",
          label: "Hémisphères emboîtés",
          description: "Bas = Vivants 3D · Haut = Autre Monde 4D · Orbite = Kaiōshin",
        },
        {
          shape: "human",
          color: "#10b981",
          label: "Terre (Humains 3D)",
          description: "Étalon microscopique en base inférieure",
        },
      ],
    };
  }

  // 7) Sommet Multiversel & Monde du Vide (LVL 6)
  if (loc.slug === "palais-zeno") {
    return {
      sceneKind: "multiverse-zeno",
      stratum,
      mapTitle: "Carte GPS Multiverselle · Palais de Zeno (12 Univers)",
      scaleBadge: "LVL 6 · SOMMET ABSOLU DES 12 UNIVERS",
      gravityLabel: "Souveraine / Hors Univers",
      accessLabel: "Bouton de Zeno / Kai Kai / Whis + Shin",
      humanRatioLabel: "Surplombe les 12 Macrocosmes réunis",
      sectorCode: "SOMMET · 12 UNIVERS",
      terrainTag: "Palais-Méduse & 12 Orbes",
      secondaryTag: "Trône du Roi de Tout",
      focusZones: [
        {
          id: "twelve-orbs",
          stepLabel: "1. Les 12 Univers-Orbes",
          title: "12 Macrocosmes en orbite en contrebas",
          humanComparison:
            "Chaque sphère en bas contient déjà un Macrocosme entier (Terre 3D + Galaxies + Autre Monde 4D + Kaiōshinkai) : un humain y est invisible.",
          detail: "Les univers forment 6 paires jumelles dont la somme vaut 13 (1+12, 2+11 … 6+7).",
          anchor: { x: 320, y: 355, zoom: 1.25 },
        },
        {
          id: "jellyfish",
          stepLabel: "2. Palais de Zeno (ICI)",
          title: "Palais-Méduse au sommet de toute la hiérarchie",
          humanComparison:
            "Au-dessus des 12 réalités : depuis ce trône, Zeno peut effacer un univers entier ou la totalité du multivers d'un geste.",
          detail:
            "Le trajet normal y est impossible : même Whis doit passer par le Kai Kai de Shin ou le bouton sacré.",
          anchor: { x: 320, y: 125, zoom: 1.45 },
        },
      ],
      legendItems: [
        {
          shape: "beacon",
          color: "#fb923c",
          label: "Palais de Zeno (ICI)",
          description: "Sommet multiversel au-dessus des 12 orbes",
        },
        {
          shape: "circle",
          color: "#c084fc",
          label: "12 Macrocosmes",
          description: "Chacun contient un Univers entier (U1 à U12)",
        },
        {
          shape: "human",
          color: "#10b981",
          label: "Terre (dans U7)",
          description: "Minuscule point à l'intérieur d'un seul des 12 orbes",
        },
      ],
    };
  }

  // Arène du Monde du Vide / Monde du Vide
  return {
    sceneKind: "multiverse-void",
    stratum,
    mapTitle: "Carte GPS Hors-Réalité · Monde du Vide & Arène du Tournoi",
    scaleBadge: "LVL 6 · NÉANT ATEMPOREL (HORS 12 UNIVERS)",
    gravityLabel: "Gravité adaptée par combattant",
    accessLabel: "Téléportation du Grand Prêtre uniquement",
    humanRatioLabel: "Hors temps et espace · Néant infini sans 3D",
    sectorCode: "NÉANT · HORS U1–U12",
    terrainTag: "Arène flottante + Pilier",
    secondaryTag: "0 temps · 0 espace",
    focusZones: [
      {
        id: "outside-universes",
        stepLabel: "1. Hors des 12 Univers",
        title: "Extérieur absolu à toute carte spatiale",
        humanComparison:
          "Les humains 3D vivent dans l'espace et le temps : le Monde du Vide n'a ni temps ni espace propre, à l'écart des 12 Univers.",
        detail:
          "Créé/choisi pour que les Dieux et combattants puissent libérer toute leur puissance sans briser les univers.",
        anchor: { x: 165, y: 250, zoom: 1.3 },
      },
      {
        id: "arena",
        stepLabel: "2. Arène & Pilier Central (ICI)",
        title: "Arène en Kachi Katchin dans le Néant Infini",
        humanComparison:
          "Seule la plateforme artificielle fournit un sol et un repère temporel (48 takks / minutes) au milieu d'un vide infini.",
        detail:
          "Ébranler ce néant infini (ex. Goku Ultra Instinct) constitue un exploit d'échelle multiverselle/atemporelle.",
        anchor: { x: 400, y: 245, zoom: 1.4 },
      },
    ],
    legendItems: [
      {
        shape: "beacon",
        color: "#fb923c",
        label: "Arène du Monde du Vide (ICI)",
        description: "Plateforme de combat au cœur du Néant infini",
      },
      {
        shape: "hex",
        color: "#c084fc",
        label: "Pilier du Temps",
        description: "Compte les 48 minutes dans un monde sans temps",
      },
      {
        shape: "human",
        color: "#10b981",
        label: "12 Univers (lointains)",
        description: "Réalités 3D/4D laissées complètement à l'extérieur",
      },
    ],
  };
}
