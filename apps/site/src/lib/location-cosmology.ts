// SPDX-License-Identifier: Apache-2.0
/**
 * Cosmology and dimensional positioning of Dragon Ball locations.
 *
 * Models:
 *  1) The 7 global cosmological strata (`DIMENSIONAL_STRATA`) that classify every
 *     `bot.db_locations` record consistently.
 *  2) A focused GPS map per record (`buildLocationScaleBlueprint`): each location gets a
 *     geometry, focus zones, a slideshow centred on its own scale and its comparison with
 *     3D humans, and a dedicated legend.
 *
 * The module keeps the stable ids and geometry; every text comes from the
 * `wiki.locationDetail.gps` catalogue namespace through the translator passed by the caller.
 */

/** Translator scoped to the `wiki.locationDetail.gps` namespace. */
export type GpsTranslate = (key: string, values?: Record<string, string | number>) => string;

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
  level: number; // 0 (3D human scale) -> 6 (multiverse peak / transcendence)
  /** Catalogue key of the short label: `strata.<labelKey>`. */
  labelKey: string;
  badgeClass: string;
}

export const DIMENSIONAL_STRATA: readonly DimensionalStratum[] = [
  {
    id: "terrestrial",
    level: 0,
    labelKey: "terrestrial",
    badgeClass: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300",
  },
  {
    id: "living-universe",
    level: 1,
    labelKey: "livingUniverse",
    badgeClass: "border-sky-400/45 bg-sky-500/15 text-sky-300",
  },
  {
    id: "other-universe",
    level: 2,
    labelKey: "otherUniverse",
    badgeClass: "border-cyan-400/45 bg-cyan-500/15 text-cyan-300",
  },
  {
    id: "sub-dimensions",
    level: 3,
    labelKey: "subDimensions",
    badgeClass: "border-rose-400/45 bg-rose-500/15 text-rose-300",
  },
  {
    id: "afterlife",
    level: 4,
    labelKey: "afterlife",
    badgeClass: "border-indigo-400/45 bg-indigo-500/15 text-indigo-300",
  },
  {
    id: "divine-macrocosm",
    level: 5,
    labelKey: "divineMacrocosm",
    badgeClass: "border-amber-400/45 bg-amber-500/15 text-amber-300",
  },
  {
    id: "multiverse-peak",
    level: 6,
    labelKey: "multiversePeak",
    badgeClass: "border-purple-400/45 bg-purple-500/15 text-purple-300",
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
 * Resolves the dimensional plane of a location from its slug, its realm (`realm_type`)
 * and its sector/planet (`planet`). The matched words are the stored French data values.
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
/*  Focused GPS maps per record (each location's own scale)                    */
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

type LegendShape = "beacon" | "human" | "circle" | "ring" | "hex" | "portal" | "barrier";

interface Anchor {
  x: number;
  y: number;
  zoom: number;
}

export interface ScaleFocusZone {
  id: string;
  stepLabel: string;
  title: string;
  humanComparison: string;
  detail: string;
  anchor: Anchor;
}

export interface ScaleLegendItem {
  shape: LegendShape;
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
  scaleModes: readonly LocationScaleMode[];
  focusZones: readonly ScaleFocusZone[];
  legendItems: readonly ScaleLegendItem[];
  visual?: Location3dVisualOverride;
  geometryMode?: Location3dGeometryMode;
  customShapes?: readonly Location3dShape[];
}

type Values = Record<string, string | number>;

/** Number of universes (and Macrocosms) in the multiverse; the hologram draws one orb each. */
export const UNIVERSE_COUNT = 12;

/** Canon figures quoted in the GPS texts, passed to every message as ICU arguments. */
const COSMOLOGY_FIGURES: Values = {
  universes: UNIVERSE_COUNT,
  homeUniverse: 7,
  gravityFactor: 10,
  snakeWayLaps: 25,
  whisMinutes: 35,
  tournamentMinutes: 48,
  gingerTownVictims: 15_000,
  pairSum: UNIVERSE_COUNT + 1,
  pairs: `1+${UNIVERSE_COUNT}, 2+${UNIVERSE_COUNT - 1} … ${UNIVERSE_COUNT / 2}+${UNIVERSE_COUNT / 2 + 1}`,
};

/** A focus zone whose texts live under `<prefix>.{step,title,human,detail}`. */
function zone(t: GpsTranslate, prefix: string, id: string, anchor: Anchor, values?: Values) {
  return {
    id,
    stepLabel: t(`${prefix}.${id}.step`, values),
    title: t(`${prefix}.${id}.title`, values),
    humanComparison: t(`${prefix}.${id}.human`, values),
    detail: t(`${prefix}.${id}.detail`, values),
    anchor,
  } satisfies ScaleFocusZone;
}

/** A legend item whose texts live under `<prefix>.{label,description}`. */
function legend(
  t: GpsTranslate,
  prefix: string,
  id: string,
  shape: LegendShape,
  color: string,
  values?: Values,
) {
  return {
    shape,
    color,
    label: t(`${prefix}.${id}.label`, values),
    description: t(`${prefix}.${id}.description`, values),
  } satisfies ScaleLegendItem;
}

/* ------------------------------- Scale modes ------------------------------ */

interface ScaleModeSpec {
  id: string;
  /** Catalogue key: `modes.<key>.{label,tierTag,summary,visualCue}`. */
  key: string;
  colorHex: string;
  visualStyle: LocationScaleMode["visualStyle"];
}

const SCALE_MODES_BY_LEVEL: Record<number, readonly ScaleModeSpec[]> = {
  0: [
    { id: "human-1-1", key: "human", colorHex: "#10b981", visualStyle: "local" },
    {
      id: "sector-destruction",
      key: "sectorDestruction",
      colorHex: "#f59e0b",
      visualStyle: "planetary",
    },
    { id: "planet-anchor", key: "planetAnchor", colorHex: "#38bdf8", visualStyle: "macrocosm" },
  ],
  1: [
    { id: "planetary-3d", key: "planetary", colorHex: "#38bdf8", visualStyle: "planetary" },
    { id: "high-3a-infinite", key: "infiniteSpace", colorHex: "#fb923c", visualStyle: "macrocosm" },
    { id: "low-2c-spacetime", key: "spacetime", colorHex: "#818cf8", visualStyle: "4d" },
  ],
  2: [
    { id: "twin-3d", key: "twinPlanet", colorHex: "#06b6d4", visualStyle: "planetary" },
    { id: "inter-universal", key: "interUniversal", colorHex: "#f59e0b", visualStyle: "macrocosm" },
  ],
  3: [
    { id: "pocket-3d", key: "pocket", colorHex: "#f43f5e", visualStyle: "pocket" },
    { id: "separate-spacetime", key: "separateSpacetime", colorHex: "#fb923c", visualStyle: "4d" },
  ],
  4: [
    { id: "afterlife-sobre", key: "afterlifeSober", colorHex: "#38bdf8", visualStyle: "macrocosm" },
    {
      id: "afterlife-daizenshuu",
      key: "afterlifeDaizenshuu",
      colorHex: "#818cf8",
      visualStyle: "4d",
    },
    {
      id: "afterlife-koyama",
      key: "afterlifeKoyama",
      colorHex: "#c084fc",
      visualStyle: "low-outer",
    },
  ],
  5: [
    {
      id: "macrocosm-2c",
      key: "macrocosmContinuums",
      colorHex: "#38bdf8",
      visualStyle: "planetary",
    },
    { id: "divine-5d-6d", key: "divine5d6d", colorHex: "#f59e0b", visualStyle: "4d" },
    { id: "divine-koyama", key: "divineKoyama", colorHex: "#c084fc", visualStyle: "low-outer" },
  ],
  6: [
    { id: "multiverse-12u", key: "multiverse12", colorHex: "#38bdf8", visualStyle: "macrocosm" },
    {
      id: "multiverse-daizenshuu",
      key: "multiverseDaizenshuu",
      colorHex: "#f59e0b",
      visualStyle: "4d",
    },
    { id: "void-koyama", key: "voidKoyama", colorHex: "#c084fc", visualStyle: "low-outer" },
  ],
};

const MAKAI_SCALE_MODES: readonly ScaleModeSpec[] = [
  { id: "pocket-3d", key: "makaiReverse", colorHex: "#f43f5e", visualStyle: "pocket" },
  { id: "rymus-daizenshuu", key: "rymusCosmogony", colorHex: "#fb923c", visualStyle: "4d" },
  { id: "rymus-koyama", key: "rymusKoyama", colorHex: "#c084fc", visualStyle: "low-outer" },
];

function scaleModeSpecs(level: number, slug: string): readonly ScaleModeSpec[] {
  if (level === 3 && slug === "royaume-des-demons") return MAKAI_SCALE_MODES;
  return SCALE_MODES_BY_LEVEL[level] ?? SCALE_MODES_BY_LEVEL[0]!;
}

/** Summary key of a mode whose summary depends on the location. */
function summaryKey(modeKey: string, slug: string): string {
  if (modeKey === "pocket" && slug === "salle-esprit-temps") return "summaryTimeChamber";
  if (modeKey === "multiverse12" || modeKey === "voidKoyama") {
    return slug === "palais-zeno" ? "summaryZeno" : "summaryVoid";
  }
  return "summary";
}

function buildScaleModes(
  t: GpsTranslate,
  level: number,
  slug: string,
  name: string,
): readonly LocationScaleMode[] {
  return scaleModeSpecs(level, slug).map((spec) => ({
    id: spec.id,
    label: t(`modes.${spec.key}.label`),
    tierTag: t(`modes.${spec.key}.tierTag`),
    colorHex: spec.colorHex,
    visualStyle: spec.visualStyle,
    summary: t(`modes.${spec.key}.${summaryKey(spec.key, slug)}`, { name }),
    visualCue: t(`modes.${spec.key}.visualCue`),
  }));
}

/* --------------------------- Terrestrial profiles -------------------------- */

type TerrestrialSceneKind =
  | "terrestrial-island"
  | "terrestrial-city"
  | "terrestrial-snow"
  | "terrestrial-mountain"
  | "terrestrial-vertical";

/** Texts under `terrestrial.<key>.{sectorCode,terrain,localRadius,access,focusTitle,focusDetail}`. */
const TERRESTRIAL_PROFILES: Record<string, { sceneKind: TerrestrialSceneKind; key: string }> = {
  "kame-house": { sceneKind: "terrestrial-island", key: "kameHouse" },
  "ile-entrainement-kame": { sceneKind: "terrestrial-island", key: "kameTrainingIsland" },
  "arene-tenkaichi-budokai": { sceneKind: "terrestrial-island", key: "tenkaichiArena" },
  "village-pingouin": { sceneKind: "terrestrial-island", key: "penguinVillage" },
  "capitale-de-l-ouest": { sceneKind: "terrestrial-city", key: "westCity" },
  "capsule-corporation": { sceneKind: "terrestrial-city", key: "capsuleCorp" },
  "king-castle": { sceneKind: "terrestrial-city", key: "kingCastle" },
  "ginger-town": { sceneKind: "terrestrial-city", key: "gingerTown" },
  "arene-cell-game": { sceneKind: "terrestrial-city", key: "cellGameArena" },
  "village-jingle": { sceneKind: "terrestrial-snow", key: "jingleVillage" },
  "muscle-tower": { sceneKind: "terrestrial-snow", key: "muscleTower" },
  "mont-paozu": { sceneKind: "terrestrial-mountain", key: "mountPaozu" },
  "mont-frypan": { sceneKind: "terrestrial-mountain", key: "mountFrypan" },
  "qg-armee-red-ribbon": { sceneKind: "terrestrial-mountain", key: "redRibbonHq" },
  "laboratoire-dr-gero": { sceneKind: "terrestrial-mountain", key: "drGeroLab" },
  "palais-uranai-baba": { sceneKind: "terrestrial-mountain", key: "uranaiBabaPalace" },
  "terre-sacree-karin": { sceneKind: "terrestrial-mountain", key: "karinHolyLand" },
  "tour-karin": { sceneKind: "terrestrial-vertical", key: "karinTower" },
  "sanctuaire-de-dieu": { sceneKind: "terrestrial-vertical", key: "kamiLookout" },
};

/** Texts under `planets.<key>.{sectorCode,gravity,terrain,secondary,access,spec}`. */
const PLANET_KEYS: Record<string, string> = {
  "planete-namek": "namek",
  "nouvelle-planete-namek": "newNamek",
  "planete-vegeta": "vegeta",
  "planete-yardrat": "yardrat",
  "planete-vampa": "vampa",
};

/** Texts under `afterlife.<key>.{mapTitle,badge,sectorCode,gravity,access,terrain,coreTitle,coreHuman,coreDetail}`. */
const AFTERLIFE_SCENES: Record<
  string,
  { sceneKind: LocationSceneKind; key: string; anchor: Anchor }
> = {
  "autre-monde": {
    sceneKind: "afterlife-overview",
    key: "overview",
    anchor: { x: 320, y: 225, zoom: 1.05 },
  },
  "palais-enma": {
    sceneKind: "afterlife-enma",
    key: "enma",
    anchor: { x: 320, y: 250, zoom: 1.4 },
  },
  "chemin-du-serpent": {
    sceneKind: "afterlife-serpent",
    key: "snakeWay",
    anchor: { x: 330, y: 245, zoom: 1.35 },
  },
  "planete-kaio": {
    sceneKind: "afterlife-kaio",
    key: "kaio",
    anchor: { x: 350, y: 235, zoom: 1.55 },
  },
  "paradis-et-planete-grand-kaio": {
    sceneKind: "afterlife-heaven",
    key: "heaven",
    anchor: { x: 320, y: 175, zoom: 1.35 },
  },
  enfer: { sceneKind: "afterlife-hell", key: "hell", anchor: { x: 320, y: 340, zoom: 1.35 } },
};

/** Header texts of a scene whose labels all live under `scenes.<scene>`. */
function sceneHeader(t: GpsTranslate, scene: string, values: Values) {
  const p = `scenes.${scene}`;
  return {
    mapTitle: t(`${p}.mapTitle`, values),
    scaleBadge: t(`${p}.scaleBadge`, values),
    gravityLabel: t(`${p}.gravity`, values),
    accessLabel: t(`${p}.access`, values),
    humanRatioLabel: t(`${p}.humanRatio`, values),
    sectorCode: t(`${p}.sectorCode`, values),
    terrainTag: t(`${p}.terrain`, values),
  };
}

export function buildLocationScaleBlueprint(
  loc: {
    slug: string;
    name: string;
    realm_type?: string | null;
    planet?: string | null;
  },
  translate: GpsTranslate,
): LocationScaleBlueprint {
  const t: GpsTranslate = (key, values) => translate(key, { ...COSMOLOGY_FIGURES, ...values });
  const stratum = resolveLocationStratum(loc);
  const scaleModes = buildScaleModes(t, stratum.level, loc.slug, loc.name);
  const raw = buildRawLocationScaleBlueprint(loc, stratum, t);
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
  t: GpsTranslate,
): Omit<LocationScaleBlueprint, "scaleModes"> {
  const name = loc.name;
  const values: Values = { name };

  // 1) Terrestrial locations (LVL 0) — dedicated profile per location
  if (stratum.level === 0) {
    const profile = TERRESTRIAL_PROFILES[loc.slug] ?? {
      sceneKind: "terrestrial-mountain",
      key: "fallback",
    };
    const tp = `terrestrial.${profile.key}`;
    const terrainTag =
      profile.key === "fallback" && loc.planet ? loc.planet : t(`${tp}.terrain`, values);

    if (profile.sceneKind === "terrestrial-vertical") {
      const isSanctuary = loc.slug === "sanctuaire-de-dieu";
      const zp = "scenes.vertical.zones";
      const lp = "scenes.vertical.legend";
      return {
        sceneKind: "terrestrial-vertical",
        stratum,
        mapTitle: t("scenes.vertical.mapTitle", values),
        scaleBadge: t("scenes.vertical.scaleBadge"),
        gravityLabel: t("scenes.vertical.gravity"),
        accessLabel: t(`${tp}.access`),
        humanRatioLabel: t("scenes.vertical.humanRatio"),
        sectorCode: t(`${tp}.sectorCode`),
        terrainTag,
        focusZones: [
          zone(t, zp, "ground", { x: 320, y: 410, zoom: 1.45 }),
          zone(t, zp, "karin", { x: 320, y: 265, zoom: 1.45 }),
          {
            id: "sanctuary",
            stepLabel: t(isSanctuary ? `${zp}.sanctuary.stepHere` : `${zp}.sanctuary.step`),
            title: t(isSanctuary ? `${zp}.sanctuary.titleHere` : `${zp}.sanctuary.title`),
            humanComparison: t(`${zp}.sanctuary.human`),
            detail: t(`${zp}.sanctuary.detail`),
            anchor: { x: 320, y: 122, zoom: 1.45 },
          },
        ],
        legendItems: [
          legend(t, lp, "position", "beacon", "#fb923c", values),
          legend(t, lp, "human", "human", "#10b981"),
          legend(t, lp, "portal", "portal", "#f43f5e"),
        ],
      };
    }

    const zp = "scenes.terrestrial.zones";
    const lp = "scenes.terrestrial.legend";
    return {
      sceneKind: profile.sceneKind,
      stratum,
      mapTitle: t("scenes.terrestrial.mapTitle", values),
      scaleBadge: t("scenes.terrestrial.scaleBadge"),
      gravityLabel: t("scenes.terrestrial.gravity"),
      accessLabel: t(`${tp}.access`),
      humanRatioLabel: t("scenes.terrestrial.humanRatio"),
      sectorCode: t(`${tp}.sectorCode`),
      terrainTag,
      focusZones: [
        zone(t, zp, "human", { x: 320, y: 255, zoom: 1.6 }),
        {
          id: "sector",
          stepLabel: t(`${zp}.sector.step`),
          title: t(`${tp}.focusTitle`, values),
          humanComparison: t(`${tp}.localRadius`),
          detail: t(`${tp}.focusDetail`),
          anchor: { x: 320, y: 250, zoom: 1.2 },
        },
        zone(t, zp, "globe", { x: 320, y: 250, zoom: 0.95 }),
      ],
      legendItems: [
        legend(t, lp, "target", "beacon", "#fb923c", values),
        legend(t, lp, "human", "human", "#10b981"),
        legend(t, lp, "rings", "ring", "#34d399"),
      ],
    };
  }

  // 2) Living World & U7 planets (LVL 1)
  if (stratum.level === 1) {
    if (loc.slug === "monde-des-vivants") {
      const zp = "scenes.livingGalaxies.zones";
      const lp = "scenes.livingGalaxies.legend";
      return {
        sceneKind: "living-galaxies",
        stratum,
        ...sceneHeader(t, "livingGalaxies", values),
        focusZones: [
          zone(t, zp, "earthRef", { x: 235, y: 185, zoom: 1.5 }),
          zone(t, zp, "fourGalaxies", { x: 320, y: 250, zoom: 1.05 }),
          zone(t, zp, "scale", { x: 320, y: 250, zoom: 0.9 }),
        ],
        legendItems: [
          legend(t, lp, "here", "beacon", "#fb923c"),
          legend(t, lp, "earth", "human", "#10b981"),
          legend(t, lp, "planets", "circle", "#38bdf8"),
        ],
      };
    }

    const planetKey = PLANET_KEYS[loc.slug] ?? "fallback";
    const pp = `planets.${planetKey}`;
    const planet = {
      sectorCode: t(`${pp}.sectorCode`),
      gravity: t(`${pp}.gravity`),
      terrain: planetKey === "fallback" && loc.planet ? loc.planet : t(`${pp}.terrain`),
      secondary: t(`${pp}.secondary`),
      access: t(`${pp}.access`),
      spec: t(`${pp}.spec`),
    };
    const planetValues: Values = { name, ...planet };
    const zp = "scenes.livingPlanet.zones";
    const lp = "scenes.livingPlanet.legend";

    return {
      sceneKind: "living-planet",
      stratum,
      mapTitle: t("scenes.livingPlanet.mapTitle", values),
      scaleBadge: t("scenes.livingPlanet.scaleBadge"),
      gravityLabel: planet.gravity,
      accessLabel: planet.access,
      humanRatioLabel: t("scenes.livingPlanet.humanRatio", planetValues),
      sectorCode: planet.sectorCode,
      terrainTag: planet.terrain,
      focusZones: [
        zone(t, zp, "humanEarth", { x: 165, y: 315, zoom: 1.45 }, planetValues),
        {
          id: "planetCore",
          stepLabel: t(`${zp}.planetCore.step`, planetValues),
          title: t(`${zp}.planetCore.title`, planetValues),
          humanComparison: planet.spec,
          detail: t(`${zp}.planetCore.detail`, planetValues),
          anchor: { x: 430, y: 215, zoom: 1.45 },
        },
        zone(t, zp, "quadrant", { x: 320, y: 250, zoom: 0.95 }),
      ],
      legendItems: [
        legend(t, lp, "here", "beacon", "#fb923c", planetValues),
        legend(t, lp, "earth", "human", "#10b981"),
        legend(t, lp, "route", "ring", "#38bdf8"),
      ],
    };
  }

  // 3) Other Universe (LVL 2 — Planet Sadala U6)
  if (stratum.level === 2) {
    const zp = "scenes.otherUniverse.zones";
    const lp = "scenes.otherUniverse.legend";
    return {
      sceneKind: "other-universe",
      stratum,
      ...sceneHeader(t, "otherUniverse", values),
      focusZones: [
        zone(t, zp, "u7Earth", { x: 160, y: 250, zoom: 1.35 }),
        zone(t, zp, "barrier", { x: 320, y: 250, zoom: 1.4 }),
        zone(t, zp, "sadala", { x: 485, y: 250, zoom: 1.45 }),
      ],
      legendItems: [
        legend(t, lp, "here", "beacon", "#fb923c", values),
        legend(t, lp, "earth", "human", "#10b981"),
        legend(t, lp, "barrier", "barrier", "#06b6d4"),
      ],
    };
  }

  // 4) Sub-dimensions, pockets & Makai (LVL 3)
  if (stratum.level === 3) {
    if (loc.slug === "salle-esprit-temps") {
      const zp = "scenes.timeChamber.zones";
      const lp = "scenes.timeChamber.legend";
      return {
        sceneKind: "pocket-time-chamber",
        stratum,
        ...sceneHeader(t, "timeChamber", values),
        focusZones: [
          zone(t, zp, "sanctuaryDoor", { x: 155, y: 250, zoom: 1.4 }),
          zone(t, zp, "portal", { x: 300, y: 250, zoom: 1.5 }),
          zone(t, zp, "whiteVoid", { x: 465, y: 250, zoom: 1.35 }),
        ],
        legendItems: [
          legend(t, lp, "here", "beacon", "#fb923c"),
          legend(t, lp, "sanctuary", "human", "#10b981"),
          legend(t, lp, "portal", "portal", "#f43f5e"),
        ],
      };
    }

    if (loc.slug === "dead-zone") {
      const zp = "scenes.deadZone.zones";
      const lp = "scenes.deadZone.legend";
      return {
        sceneKind: "pocket-dead-zone",
        stratum,
        ...sceneHeader(t, "deadZone", values),
        focusZones: [
          zone(t, zp, "earthSky", { x: 165, y: 250, zoom: 1.35 }),
          zone(t, zp, "vortex", { x: 425, y: 250, zoom: 1.4 }),
        ],
        legendItems: [
          legend(t, lp, "core", "beacon", "#fb923c"),
          legend(t, lp, "earth", "human", "#10b981"),
          legend(t, lp, "abyss", "portal", "#f43f5e"),
        ],
      };
    }

    if (loc.slug === "sugoroku-space") {
      const zp = "scenes.sugoroku.zones";
      const lp = "scenes.sugoroku.legend";
      return {
        sceneKind: "pocket-sugoroku",
        stratum,
        ...sceneHeader(t, "sugoroku", values),
        focusZones: [
          zone(t, zp, "drift", { x: 195, y: 250, zoom: 1.35 }),
          zone(t, zp, "board", { x: 430, y: 250, zoom: 1.4 }),
        ],
        legendItems: [
          legend(t, lp, "here", "beacon", "#fb923c"),
          legend(t, lp, "plane", "human", "#10b981"),
          legend(t, lp, "rift", "portal", "#f43f5e"),
        ],
      };
    }

    // Demon Realm (Makai)
    const zp = "scenes.makai.zones";
    const lp = "scenes.makai.legend";
    return {
      sceneKind: "pocket-makai",
      stratum,
      ...sceneHeader(t, "makai", values),
      focusZones: [
        zone(t, zp, "upper", { x: 320, y: 155, zoom: 1.3 }),
        zone(t, zp, "seal", { x: 320, y: 250, zoom: 1.45 }),
        zone(t, zp, "makai", { x: 320, y: 355, zoom: 1.35 }),
      ],
      legendItems: [
        legend(t, lp, "here", "beacon", "#fb923c"),
        legend(t, lp, "living", "human", "#10b981"),
        legend(t, lp, "border", "barrier", "#f43f5e"),
      ],
    };
  }

  // 5) Other World 4D (LVL 4)
  if (stratum.level === 4) {
    const meta = AFTERLIFE_SCENES[loc.slug] ?? AFTERLIFE_SCENES["autre-monde"]!;
    const ap = `afterlife.${meta.key}`;
    const zp = "scenes.afterlife.zones";
    const lp = "scenes.afterlife.legend";
    return {
      sceneKind: meta.sceneKind,
      stratum,
      mapTitle: t(`${ap}.mapTitle`),
      scaleBadge: t(`${ap}.badge`),
      gravityLabel: t(`${ap}.gravity`),
      accessLabel: t(`${ap}.access`),
      humanRatioLabel: t("scenes.afterlife.humanRatio"),
      sectorCode: t(`${ap}.sectorCode`),
      terrainTag: t(`${ap}.terrain`),
      focusZones: [
        zone(t, zp, "mortalVeil", { x: 320, y: 405, zoom: 1.35 }),
        {
          id: "core",
          stepLabel: t(`${zp}.core.step`, values),
          title: t(`${ap}.coreTitle`),
          humanComparison: t(`${ap}.coreHuman`),
          detail: t(`${ap}.coreDetail`),
          anchor: meta.anchor,
        },
        zone(t, zp, "macroContext", { x: 320, y: 230, zoom: 0.95 }),
      ],
      legendItems: [
        legend(t, lp, "here", "beacon", "#fb923c", values),
        legend(t, lp, "humans", "human", "#10b981"),
        legend(t, lp, "veil", "barrier", "#818cf8"),
      ],
    };
  }

  // 6) Divine Domain & Macrocosm (LVL 5)
  if (stratum.level === 5) {
    if (loc.slug === "domaine-kaioshin") {
      const zp = "scenes.kaioshin.zones";
      const lp = "scenes.kaioshin.legend";
      return {
        sceneKind: "divine-kaioshin",
        stratum,
        ...sceneHeader(t, "kaioshin", values),
        focusZones: [
          zone(t, zp, "globe", { x: 225, y: 265, zoom: 1.25 }),
          zone(t, zp, "orbit", { x: 475, y: 175, zoom: 1.45 }),
        ],
        legendItems: [
          legend(t, lp, "here", "beacon", "#fb923c"),
          legend(t, lp, "globe", "ring", "#38bdf8"),
          legend(t, lp, "earth", "human", "#10b981"),
        ],
      };
    }

    if (loc.slug === "planete-beerus") {
      const zp = "scenes.beerus.zones";
      const lp = "scenes.beerus.legend";
      return {
        sceneKind: "divine-beerus",
        stratum,
        ...sceneHeader(t, "beerus", values),
        focusZones: [
          zone(t, zp, "earthDistance", { x: 175, y: 315, zoom: 1.35 }),
          zone(t, zp, "treePlanet", { x: 435, y: 205, zoom: 1.45 }),
        ],
        legendItems: [
          legend(t, lp, "here", "beacon", "#fb923c"),
          legend(t, lp, "earth", "human", "#10b981"),
          legend(t, lp, "warp", "ring", "#f59e0b"),
        ],
      };
    }

    // Universe 7 Macrocosm
    const zp = "scenes.macrocosm.zones";
    const lp = "scenes.macrocosm.legend";
    return {
      sceneKind: "divine-macrocosm",
      stratum,
      ...sceneHeader(t, "macrocosm", values),
      focusZones: [
        zone(t, zp, "humanGrain", { x: 320, y: 345, zoom: 1.5 }),
        zone(t, zp, "twoHalves", { x: 320, y: 245, zoom: 1.05 }),
      ],
      legendItems: [
        legend(t, lp, "here", "beacon", "#fb923c"),
        legend(t, lp, "hemispheres", "ring", "#818cf8"),
        legend(t, lp, "earth", "human", "#10b981"),
      ],
    };
  }

  // 7) Multiverse Peak & World of Void (LVL 6)
  if (loc.slug === "palais-zeno") {
    const zp = "scenes.zeno.zones";
    const lp = "scenes.zeno.legend";
    return {
      sceneKind: "multiverse-zeno",
      stratum,
      ...sceneHeader(t, "zeno", values),
      focusZones: [
        zone(t, zp, "twelveOrbs", { x: 320, y: 355, zoom: 1.25 }),
        zone(t, zp, "jellyfish", { x: 320, y: 125, zoom: 1.45 }),
      ],
      legendItems: [
        legend(t, lp, "here", "beacon", "#fb923c"),
        legend(t, lp, "macrocosms", "circle", "#c084fc"),
        legend(t, lp, "earth", "human", "#10b981"),
      ],
    };
  }

  // World of Void arena / World of Void
  const zp = "scenes.void.zones";
  const lp = "scenes.void.legend";
  return {
    sceneKind: "multiverse-void",
    stratum,
    ...sceneHeader(t, "void", values),
    focusZones: [
      zone(t, zp, "outsideUniverses", { x: 165, y: 250, zoom: 1.3 }),
      zone(t, zp, "arena", { x: 400, y: 245, zoom: 1.4 }),
    ],
    legendItems: [
      legend(t, lp, "here", "beacon", "#fb923c"),
      legend(t, lp, "pillar", "hex", "#c084fc"),
      legend(t, lp, "universes", "human", "#10b981"),
    ],
  };
}

export const COSMOLOGY_3D_SECTION_KEY = "__cosmology_3d_config__" as const;

export const LOCATION_SCENE_OPTIONS: ReadonlyArray<{
  value: LocationSceneKind;
  label: string;
  category:
    | "Terrestre"
    | "Monde des Vivants"
    | "Dimensions"
    | "Autre Monde"
    | "Divin"
    | "Multivers";
}> = [
  { value: "terrestrial-island", label: "Île (Kame House)", category: "Terrestre" },
  { value: "terrestrial-city", label: "Ville & Métropole", category: "Terrestre" },
  { value: "terrestrial-snow", label: "Montagnes enneigées", category: "Terrestre" },
  { value: "terrestrial-mountain", label: "Montagnes & Plateaux", category: "Terrestre" },
  { value: "terrestrial-vertical", label: "Sanctuaire / Tour Karin", category: "Terrestre" },
  { value: "living-planet", label: "Planète", category: "Monde des Vivants" },
  { value: "living-galaxies", label: "4 Galaxies", category: "Monde des Vivants" },
  { value: "other-universe", label: "Autre Univers (U6 / Jumeaux)", category: "Monde des Vivants" },
  { value: "pocket-time-chamber", label: "Salle de l'Esprit et du Temps", category: "Dimensions" },
  { value: "pocket-dead-zone", label: "Dead Zone", category: "Dimensions" },
  { value: "pocket-sugoroku", label: "Espace Sugoroku", category: "Dimensions" },
  { value: "pocket-makai", label: "Royaume des Démons (Makai)", category: "Dimensions" },
  { value: "afterlife-overview", label: "Vue globale (Ano Yo)", category: "Autre Monde" },
  { value: "afterlife-enma", label: "Palais du Roi Enma", category: "Autre Monde" },
  { value: "afterlife-serpent", label: "Route du Serpent", category: "Autre Monde" },
  { value: "afterlife-kaio", label: "Planète de Kaiō", category: "Autre Monde" },
  { value: "afterlife-heaven", label: "Paradis & Grand Kaiō", category: "Autre Monde" },
  { value: "afterlife-hell", label: "Enfer (Jigoku)", category: "Autre Monde" },
  { value: "divine-kaioshin", label: "Domaine Sacré des Kaiōshin", category: "Divin" },
  { value: "divine-beerus", label: "Planète de Beerus", category: "Divin" },
  { value: "divine-macrocosm", label: "Macrocosme (Univers 7)", category: "Divin" },
  { value: "multiverse-zeno", label: "Palais du Roi Zeno (12 Univers)", category: "Multivers" },
  { value: "multiverse-void", label: "Monde du Vide (Tournoi)", category: "Multivers" },
];

export interface Location3dCameraOverride {
  yaw?: number;
  pitch?: number;
  zoom?: number;
  autoRotate?: boolean;
  rotationSpeed?: number;
}

export interface Location3dVisualOverride {
  /** Couleur du centre du fond radial 3D (ex. #071422). */
  bgColor?: string;
  /** Couleur d'accent pour les particules et le halo ambiant (surcharge colorHex). */
  accentColor?: string;
  /** Nombre de particules d'ambiance (0 à 80). */
  particleCount?: number;
  /** Intensité du halo central (0 à 1). */
  glowIntensity?: number;
  /** Afficher les étiquettes/pilules 3D flottantes. */
  showLabels?: boolean;
  /** Afficher les grilles filaires sur les plans 3D. */
  showGrid?: boolean;
  /** Multiplicateur d'échelle globale du modèle 3D (0.65 à 1.5). */
  scaleMultiplier?: number;
}

export type Location3dShapeType =
  | "sphere"
  | "plane"
  | "cube"
  | "ring"
  | "pyramid"
  | "beam"
  | "beacon";

export type Location3dGeometryMode = "preset" | "overlay" | "custom";

export interface Location3dShape {
  id: string;
  type: Location3dShapeType;
  label?: string;
  x: number;
  y: number;
  z: number;
  /** Rayon pour sphere, ring, pyramid. */
  radius?: number;
  /** Dimensions pour plane, cube, pyramid. */
  width?: number;
  height?: number;
  depth?: number;
  /** Point d'arrivée pour beam. */
  x2?: number;
  y2?: number;
  z2?: number;
  /** Inclinaison (radians) pour ring. */
  tiltX?: number;
  /** Style pointillé pour beam. */
  dashed?: boolean;
  /** Nombre de lignes de grille pour plane. */
  gridLines?: number;
  /** Couleur hexadécimale principale. */
  color: string;
  /** Opacité du remplissage (0 à 0.65). */
  fillOpacity?: number;
  visible?: boolean;
}

export interface Location3dOverride {
  sceneKind?: LocationSceneKind;
  stratumId?: DimensionalStratumId;
  mapTitle?: string;
  scaleBadge?: string;
  gravityLabel?: string;
  accessLabel?: string;
  humanRatioLabel?: string;
  sectorCode?: string;
  terrainTag?: string;
  camera?: Location3dCameraOverride;
  visual?: Location3dVisualOverride;
  geometryMode?: Location3dGeometryMode;
  customShapes?: Location3dShape[];
  scaleModes?: LocationScaleMode[];
  focusZones?: ScaleFocusZone[];
}

export const COSMOLOGY_3D_SHAPE_TEMPLATES: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  shapes: readonly Location3dShape[];
}> = [
  {
    id: "macrocosm-u7",
    label: "Macrocosme Univers 7",
    description: "Sphère cosmique + Autre Monde + Monde des Vivants + Enfer + Kaiōshinkai",
    shapes: [
      {
        id: "u7-outer",
        type: "sphere",
        label: "Macrocosme (Univers 7)",
        x: 0,
        y: 0,
        z: 0,
        radius: 135,
        color: "#818cf8",
        fillOpacity: 0.16,
        visible: true,
      },
      {
        id: "u7-afterlife",
        type: "plane",
        label: "Autre Monde (Ano Yo)",
        x: 0,
        y: 55,
        z: 0,
        width: 170,
        depth: 170,
        gridLines: 6,
        color: "#38bdf8",
        fillOpacity: 0.18,
        visible: true,
      },
      {
        id: "u7-living",
        type: "plane",
        label: "Monde des Vivants",
        x: 0,
        y: -45,
        z: 0,
        width: 175,
        depth: 175,
        gridLines: 6,
        color: "#10b981",
        fillOpacity: 0.18,
        visible: true,
      },
      {
        id: "u7-kaioshin",
        type: "sphere",
        label: "Domaine des Kaiōshin",
        x: 155,
        y: 85,
        z: -30,
        radius: 36,
        color: "#f59e0b",
        fillOpacity: 0.25,
        visible: true,
      },
      {
        id: "u7-ring",
        type: "ring",
        label: "Orbite Kaiōshinkai",
        x: 0,
        y: 45,
        z: 0,
        radius: 168,
        tiltX: 0.25,
        color: "#fbbf24",
        fillOpacity: 0.2,
        visible: true,
      },
      {
        id: "u7-axis",
        type: "beam",
        label: "Axe dimensionnel",
        x: 0,
        y: -110,
        z: 0,
        x2: 0,
        y2: 115,
        z2: 0,
        dashed: true,
        color: "#f97316",
        visible: true,
      },
      {
        id: "u7-beacon",
        type: "beacon",
        label: "Terre / Repère",
        x: -35,
        y: -45,
        z: 20,
        color: "#fb923c",
        visible: true,
      },
    ],
  },
  {
    id: "dimensional-stack",
    label: "Hiérarchie (5 Plans)",
    description: "5 plans empilés de D3 à D∞ reliés par un axe vertical",
    shapes: [
      {
        id: "st-1",
        type: "plane",
        label: "Plan 3-D (Monde des Vivants)",
        x: 0,
        y: -100,
        z: 0,
        width: 190,
        depth: 190,
        gridLines: 6,
        color: "#10b981",
        fillOpacity: 0.2,
        visible: true,
      },
      {
        id: "st-2",
        type: "plane",
        label: "Plan 4-D (Dimensions parallèles)",
        x: 0,
        y: -50,
        z: 0,
        width: 175,
        depth: 175,
        gridLines: 6,
        color: "#38bdf8",
        fillOpacity: 0.18,
        visible: true,
      },
      {
        id: "st-3",
        type: "plane",
        label: "Plan 5-D (Autre Monde)",
        x: 0,
        y: 0,
        z: 0,
        width: 165,
        depth: 165,
        gridLines: 6,
        color: "#818cf8",
        fillOpacity: 0.18,
        visible: true,
      },
      {
        id: "st-4",
        type: "plane",
        label: "Plan 6-D (Domaine Divin)",
        x: 0,
        y: 50,
        z: 0,
        width: 155,
        depth: 155,
        gridLines: 5,
        color: "#f59e0b",
        fillOpacity: 0.18,
        visible: true,
      },
      {
        id: "st-5",
        type: "plane",
        label: "Sommet Multiversel",
        x: 0,
        y: 100,
        z: 0,
        width: 145,
        depth: 145,
        gridLines: 5,
        color: "#c084fc",
        fillOpacity: 0.22,
        visible: true,
      },
      {
        id: "st-beam",
        type: "beam",
        label: "Transcendance",
        x: 0,
        y: -100,
        z: 0,
        x2: 0,
        y2: 115,
        z2: 0,
        dashed: false,
        color: "#fbbf24",
        visible: true,
      },
    ],
  },
  {
    id: "multiverse-12",
    label: "Multivers & Palais Zeno",
    description: "Anneau des 12 Univers, Palais au sommet et faisceaux cosmiques",
    shapes: [
      {
        id: "mv-palace",
        type: "pyramid",
        label: "Palais du Roi Zeno",
        x: 0,
        y: 95,
        z: 0,
        radius: 52,
        height: 65,
        color: "#c084fc",
        fillOpacity: 0.24,
        visible: true,
      },
      {
        id: "mv-ring",
        type: "ring",
        label: "Couronne des 12 Univers",
        x: 0,
        y: -25,
        z: 0,
        radius: 135,
        tiltX: 0,
        color: "#a855f7",
        fillOpacity: 0.2,
        visible: true,
      },
      {
        id: "mv-u7",
        type: "sphere",
        label: "Univers 7",
        x: 135,
        y: -25,
        z: 0,
        radius: 26,
        color: "#fb923c",
        fillOpacity: 0.3,
        visible: true,
      },
      {
        id: "mv-u6",
        type: "sphere",
        label: "Univers 6",
        x: -135,
        y: -25,
        z: 0,
        radius: 26,
        color: "#38bdf8",
        fillOpacity: 0.3,
        visible: true,
      },
      {
        id: "mv-u11",
        type: "sphere",
        label: "Univers 11",
        x: 0,
        y: -25,
        z: 135,
        radius: 24,
        color: "#f43f5e",
        fillOpacity: 0.25,
        visible: true,
      },
      {
        id: "mv-u1",
        type: "sphere",
        label: "Univers 1",
        x: 0,
        y: -25,
        z: -135,
        radius: 24,
        color: "#10b981",
        fillOpacity: 0.25,
        visible: true,
      },
      {
        id: "mv-beam",
        type: "beam",
        label: "Souveraineté",
        x: 0,
        y: -25,
        z: 0,
        x2: 0,
        y2: 95,
        z2: 0,
        dashed: true,
        color: "#e879f9",
        visible: true,
      },
    ],
  },
  {
    id: "planet-orbit",
    label: "Planète & Orbites",
    description: "Sphère planétaire centrale + 2 anneaux orbitaux + satellite + balise",
    shapes: [
      {
        id: "pl-main",
        type: "sphere",
        label: "Planète centrale",
        x: 0,
        y: 0,
        z: 0,
        radius: 75,
        color: "#10b981",
        fillOpacity: 0.25,
        visible: true,
      },
      {
        id: "pl-ring1",
        type: "ring",
        label: "Orbite intérieure",
        x: 0,
        y: 0,
        z: 0,
        radius: 120,
        tiltX: 0.35,
        color: "#38bdf8",
        visible: true,
      },
      {
        id: "pl-ring2",
        type: "ring",
        label: "Orbite extérieure",
        x: 0,
        y: 0,
        z: 0,
        radius: 160,
        tiltX: -0.25,
        color: "#f59e0b",
        visible: true,
      },
      {
        id: "pl-sat",
        type: "sphere",
        label: "Satellite / Lune",
        x: 120,
        y: 25,
        z: -20,
        radius: 20,
        color: "#e2e8f0",
        fillOpacity: 0.28,
        visible: true,
      },
      {
        id: "pl-beacon",
        type: "beacon",
        label: "Point d'intérêt",
        x: 0,
        y: 78,
        z: 0,
        color: "#fb923c",
        visible: true,
      },
    ],
  },
  {
    id: "blank",
    label: "Feuille blanche",
    description: "Repartir de zéro avec une seule balise au centre",
    shapes: [
      {
        id: "blank-beacon",
        type: "beacon",
        label: "Centre 3D",
        x: 0,
        y: 0,
        z: 0,
        color: "#fb923c",
        visible: true,
      },
    ],
  },
];

/**
 * Fusionne une configuration 3D personnalisée (enregistrée par l'admin)
 * par-dessus le blueprint cosmologique calculé par défaut.
 */
export function applyLocation3dOverride(
  base: LocationScaleBlueprint,
  override?: Location3dOverride | null,
): LocationScaleBlueprint {
  if (!override) return base;
  const resolvedStratum =
    (override.stratumId && DIMENSIONAL_STRATA.find((s) => s.id === override.stratumId)) ||
    base.stratum;
  return {
    ...base,
    sceneKind: override.sceneKind ?? base.sceneKind,
    stratum: resolvedStratum,
    mapTitle: override.mapTitle?.trim() ? override.mapTitle : base.mapTitle,
    scaleBadge: override.scaleBadge?.trim() ? override.scaleBadge : base.scaleBadge,
    gravityLabel: override.gravityLabel?.trim() ? override.gravityLabel : base.gravityLabel,
    accessLabel: override.accessLabel?.trim() ? override.accessLabel : base.accessLabel,
    humanRatioLabel: override.humanRatioLabel?.trim()
      ? override.humanRatioLabel
      : base.humanRatioLabel,
    sectorCode: override.sectorCode?.trim() ? override.sectorCode : base.sectorCode,
    terrainTag: override.terrainTag?.trim() ? override.terrainTag : base.terrainTag,
    visual: override.visual ? { ...override.visual } : undefined,
    geometryMode: override.geometryMode ?? "preset",
    customShapes: Array.isArray(override.customShapes) ? override.customShapes : undefined,
    scaleModes:
      Array.isArray(override.scaleModes) && override.scaleModes.length > 0
        ? override.scaleModes
        : base.scaleModes,
    focusZones:
      Array.isArray(override.focusZones) && override.focusZones.length > 0
        ? override.focusZones
        : base.focusZones,
  };
}
