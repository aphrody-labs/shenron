// SPDX-License-Identifier: Apache-2.0
/**
 * Dragon Ball Legends — Full Roster, Saga Vignettes, 3-Slot Equipment System,
 * Dynamic Star/Zenkai/ArtsBoost Stats Engine & AI Team Optimizer.
 */

export type LegendsRarity = "ULTRA" | "LL" | "SP" | "EX" | "HE";
export type LegendsElement = "RED" | "YEL" | "PUR" | "GRN" | "BLU";
export type LegendsRole = "Melee" | "Ranged" | "Defense" | "Support";
export type LegendsTier = "Z+" | "Z" | "S+" | "S" | "A" | "B";
export type LegendsEquipRank = "Godly" | "Z+" | "Z" | "S" | "A";

export interface LegendsEquipmentDef {
  id: string;
  name: string;
  grade: "Unique" | "Awakened" | "Gold";
  requirementLabel: string;
  iconUrl?: string;
  condGroups?: number[][];
  requiredTag?: string;
  requiredElement?: LegendsElement;
  requiredEpisode?: string;
  hpPct: number;
  strikeAtkPct: number;
  blastAtkPct: number;
  strikeDefPct: number;
  blastDefPct: number;
  specialDmgPct?: number;
}

export interface LegendsEquippedSlot {
  equipId: string;
  rank: LegendsEquipRank;
}

export interface LegendsUnit {
  id: string;
  numId?: number;
  dblCode?: string;
  name: string;
  subtitle: string;
  episode: string; // Vignette Saga officielle (ex. "Saga Boo (Z)", "Film : Broly")
  rarity: LegendsRarity;
  element: LegendsElement;
  tagElement?: LegendsElement;
  role: LegendsRole;
  tier: LegendsTier;
  basePower: number;
  releaseIndex?: number;
  tags: readonly string[];
  traits?: readonly string[];
  tagIds?: readonly number[];
  zAbilityTags: readonly string[];
  zAbilityBasePct: number;
  zenkaiEligible?: boolean;
  zenkaiBuffElement?: LegendsElement;
  zenkaiBuffTag?: string;
  wikiSlug?: string;
  imageUrl?: string;
  tagImageUrl?: string;
  isTagSwitch?: boolean;
  sourceUrl?: string;
}

export interface LegendsCropConfig {
  x: number;
  y: number;
  zoom: number;
  customUrl?: string;
  x2?: number;
  y2?: number;
  zoom2?: number;
  customUrl2?: string;
  swapped?: boolean;
}

export interface LegendsOwnedEntry {
  stars: number; // 1..14 (1-7 yellow, 8-14 red)
  zenkai: number; // 0..7
  artsBoost?: boolean;
  equipments?: (LegendsEquippedSlot | null)[]; // up to 3 equipment slots
}

export interface LegendsSavedTeam {
  id: string;
  name: string;
  slotIds: (string | null)[];
  updatedAt: number;
}

export interface LegendsBoxState {
  owned: Record<string, LegendsOwnedEntry>;
  teams: LegendsSavedTeam[];
  crops?: Record<string, LegendsCropConfig>;
}

export const LEGENDS_ELEMENTS: Record<
  LegendsElement,
  { label: string; color: string; bg: string; border: string; beats: LegendsElement }
> = {
  RED: {
    label: "RED",
    color: "#f87171",
    bg: "rgba(239,68,68,0.18)",
    border: "rgba(248,113,113,0.6)",
    beats: "YEL",
  },
  YEL: {
    label: "YEL",
    color: "#facc15",
    bg: "rgba(234,179,8,0.18)",
    border: "rgba(250,204,21,0.6)",
    beats: "PUR",
  },
  PUR: {
    label: "PUR",
    color: "#c084fc",
    bg: "rgba(168,85,247,0.18)",
    border: "rgba(192,132,252,0.6)",
    beats: "GRN",
  },
  GRN: {
    label: "GRN",
    color: "#4ade80",
    bg: "rgba(34,197,94,0.18)",
    border: "rgba(74,222,128,0.6)",
    beats: "BLU",
  },
  BLU: {
    label: "BLU",
    color: "#60a5fa",
    bg: "rgba(59,130,246,0.18)",
    border: "rgba(96,165,250,0.6)",
    beats: "RED",
  },
};

export const LEGENDS_EPISODES = [
  "Saga Boo (Z)",
  "Film : Broly",
  "Film : Super Hero",
  "Saga Survie de l'Univers",
  "Saga Futur (DBS)",
  "Dragon Ball GT",
  "Saga Cell (Z)",
  "Saga Freezer (Z)",
  "Saga Saiyan (Z)",
  "Films (Z)",
  "Dragon Ball (Origine)",
  "Dragon Ball Daima",
] as const;

export const LEGENDS_TAGS = [
  "Saiyan",
  "Fusion Warrior",
  "God Ki",
  "Son Family",
  "Vegeta Clan",
  "Future",
  "Hybrid Saiyan",
  "Lineage of Evil",
  "Powerful Opponent",
  "Majin Buu Saga",
  "Movies",
  "GT",
  "Universe Rep",
  "Regeneration",
  "Android",
  "Namekian",
  "DB",
] as const;

export const LEGENDS_EQUIP_RANK_MULT: Record<LegendsEquipRank, number> = {
  Godly: 1.0,
  "Z+": 0.94,
  Z: 0.88,
  S: 0.8,
  A: 0.7,
};

export const LEGENDS_EQUIPMENTS: readonly LegendsEquipmentDef[] = [
  {
    id: "eq-defiant-gohan",
    name: "Éveillé · « Haaa !! » (Platine Saiyan)",
    grade: "Awakened",
    requirementLabel: "Saiyan",
    requiredTag: "Saiyan",
    hpPct: 12,
    strikeAtkPct: 28,
    blastAtkPct: 18,
    strikeDefPct: 18,
    blastDefPct: 18,
    specialDmgPct: 12,
  },
  {
    id: "eq-fusion-alright",
    name: "Platine · « Yosha !! » (Fusion Warrior)",
    grade: "Unique",
    requirementLabel: "Fusion Warrior",
    requiredTag: "Fusion Warrior",
    hpPct: 14,
    strikeAtkPct: 30,
    blastAtkPct: 24,
    strikeDefPct: 20,
    blastDefPct: 20,
    specialDmgPct: 15,
  },
  {
    id: "eq-godki-divine",
    name: "Éveillé · Aura des Dieux (God Ki)",
    grade: "Awakened",
    requirementLabel: "God Ki",
    requiredTag: "God Ki",
    hpPct: 10,
    strikeAtkPct: 24,
    blastAtkPct: 28,
    strikeDefPct: 22,
    blastDefPct: 22,
    specialDmgPct: 12,
  },
  {
    id: "eq-buu-saga-plat",
    name: "Platine · Combat Décisif Saga Boo",
    grade: "Unique",
    requirementLabel: "Saga Boo (Z)",
    requiredEpisode: "Saga Boo (Z)",
    hpPct: 15,
    strikeAtkPct: 26,
    blastAtkPct: 26,
    strikeDefPct: 22,
    blastDefPct: 22,
    specialDmgPct: 14,
  },
  {
    id: "eq-movies-plat",
    name: "Platine · Chocs des Films",
    grade: "Unique",
    requirementLabel: "Movies",
    requiredTag: "Movies",
    hpPct: 12,
    strikeAtkPct: 28,
    blastAtkPct: 24,
    strikeDefPct: 20,
    blastDefPct: 18,
    specialDmgPct: 12,
  },
  {
    id: "eq-gt-plat",
    name: "Platine · Grand Tour GT",
    grade: "Unique",
    requirementLabel: "GT",
    requiredTag: "GT",
    hpPct: 14,
    strikeAtkPct: 27,
    blastAtkPct: 27,
    strikeDefPct: 20,
    blastDefPct: 20,
    specialDmgPct: 12,
  },
  {
    id: "eq-po-plat",
    name: "Platine · Menace Absolue (Powerful Opponent)",
    grade: "Unique",
    requirementLabel: "Powerful Opponent",
    requiredTag: "Powerful Opponent",
    hpPct: 13,
    strikeAtkPct: 28,
    blastAtkPct: 26,
    strikeDefPct: 20,
    blastDefPct: 20,
    specialDmgPct: 14,
  },
  {
    id: "eq-son-family-plat",
    name: "Platine · Héritage Son Family",
    grade: "Unique",
    requirementLabel: "Son Family",
    requiredTag: "Son Family",
    hpPct: 12,
    strikeAtkPct: 24,
    blastAtkPct: 30,
    strikeDefPct: 18,
    blastDefPct: 22,
    specialDmgPct: 12,
  },
  {
    id: "eq-loe-plat",
    name: "Platine · Empereur de l'Univers (Clan Cold)",
    grade: "Unique",
    requirementLabel: "Lineage of Evil",
    requiredTag: "Lineage of Evil",
    hpPct: 14,
    strikeAtkPct: 22,
    blastAtkPct: 32,
    strikeDefPct: 20,
    blastDefPct: 22,
    specialDmgPct: 15,
  },
  {
    id: "eq-regen-plat",
    name: "Platine · Régénération Infinie",
    grade: "Unique",
    requirementLabel: "Regeneration",
    requiredTag: "Regeneration",
    hpPct: 18,
    strikeAtkPct: 22,
    blastAtkPct: 22,
    strikeDefPct: 26,
    blastDefPct: 26,
    specialDmgPct: 10,
  },
  {
    id: "eq-android-plat",
    name: "Platine · Énergie Éternelle (Cyborg)",
    grade: "Unique",
    requirementLabel: "Android",
    requiredTag: "Android",
    hpPct: 13,
    strikeAtkPct: 26,
    blastAtkPct: 26,
    strikeDefPct: 22,
    blastDefPct: 22,
    specialDmgPct: 12,
  },
  {
    id: "eq-future-plat",
    name: "Platine · Espoir du Futur",
    grade: "Unique",
    requirementLabel: "Future",
    requiredTag: "Future",
    hpPct: 12,
    strikeAtkPct: 27,
    blastAtkPct: 25,
    strikeDefPct: 20,
    blastDefPct: 20,
    specialDmgPct: 12,
  },
  {
    id: "eq-univrep-plat",
    name: "Platine · Survie de l'Univers",
    grade: "Unique",
    requirementLabel: "Universe Rep",
    requiredTag: "Universe Rep",
    hpPct: 12,
    strikeAtkPct: 26,
    blastAtkPct: 28,
    strikeDefPct: 20,
    blastDefPct: 20,
    specialDmgPct: 13,
  },
  {
    id: "eq-universal-strike",
    name: "Gold · Maîtrise Physique Universelle",
    grade: "Gold",
    requirementLabel: "Tous",
    hpPct: 8,
    strikeAtkPct: 22,
    blastAtkPct: 10,
    strikeDefPct: 16,
    blastDefPct: 14,
  },
  {
    id: "eq-universal-blast",
    name: "Gold · Concentration de Ki Universelle",
    grade: "Gold",
    requirementLabel: "Tous",
    hpPct: 8,
    strikeAtkPct: 10,
    blastAtkPct: 22,
    strikeDefPct: 14,
    blastDefPct: 16,
  },
  {
    id: "eq-universal-def",
    name: "Gold · Garde de Fer & PV",
    grade: "Gold",
    requirementLabel: "Tous",
    hpPct: 14,
    strikeAtkPct: 12,
    blastAtkPct: 12,
    strikeDefPct: 22,
    blastDefPct: 22,
  },
];

export const LEGENDS_EQUIP_MAP: Record<string, LegendsEquipmentDef> = Object.fromEntries(
  LEGENDS_EQUIPMENTS.map((e) => [e.id, e]),
);

export function isEquipmentCompatible(eq: LegendsEquipmentDef, unit: LegendsUnit): boolean {
  if (eq.condGroups && eq.condGroups.length > 0) {
    if (!unit.tagIds || unit.tagIds.length === 0) return false;
    return eq.condGroups.some((group) => group.every((tid) => unit.tagIds!.includes(tid)));
  }
  if (eq.requiredElement && unit.element !== eq.requiredElement) return false;
  if (eq.requiredEpisode && unit.episode !== eq.requiredEpisode) return false;
  if (eq.requiredTag && !unit.tags.includes(eq.requiredTag)) return false;
  return true;
}

export function recommendBestEquipmentsForUnit(
  unit: LegendsUnit,
  equipPool: readonly LegendsEquipmentDef[] = LEGENDS_EQUIPMENTS,
): LegendsEquippedSlot[] {
  const compat = equipPool.filter((eq) => isEquipmentCompatible(eq, unit));
  const pool =
    compat.length >= 3
      ? compat
      : LEGENDS_EQUIPMENTS.filter((eq) => isEquipmentCompatible(eq, unit));
  const scored = pool
    .map((eq) => {
      const atkScore =
        unit.role === "Melee"
          ? eq.strikeAtkPct * 1.4 + eq.blastAtkPct * 0.4
          : unit.role === "Ranged"
            ? eq.blastAtkPct * 1.4 + eq.strikeAtkPct * 0.4
            : (eq.strikeDefPct + eq.blastDefPct) * 0.9 + eq.hpPct * 1.5;
      const gradeBonus = eq.grade === "Unique" ? 25 : eq.grade === "Awakened" ? 18 : 0;
      return { eq, score: atkScore + eq.hpPct + (eq.specialDmgPct ?? 0) + gradeBonus };
    })
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((x) => ({ equipId: x.eq.id, rank: "Z+" as LegendsEquipRank }));
}

export const LEGENDS_ROSTER: readonly LegendsUnit[] = [
  // ULTRA
  {
    id: "ul-ssj4-gogeta",
    name: "Gogeta Super Saiyan 4",
    subtitle: "ULTRA · Guerrier Ultime",
    episode: "Dragon Ball GT",
    rarity: "ULTRA",
    element: "PUR",
    role: "Melee",
    tier: "Z+",
    basePower: 99,
    tags: ["Saiyan", "Fusion Warrior", "GT"],
    zAbilityTags: ["Fusion Warrior", "GT", "Saiyan"],
    zAbilityBasePct: 38,
    wikiSlug: "gogeta",
  },
  {
    id: "ul-majin-vegeta",
    name: "Majin Vegeta",
    subtitle: "ULTRA · Fierté Destructrice",
    episode: "Saga Boo (Z)",
    rarity: "ULTRA",
    element: "YEL",
    role: "Ranged",
    tier: "Z+",
    basePower: 99,
    tags: ["Saiyan", "Vegeta Clan", "Majin Buu Saga"],
    zAbilityTags: ["Vegeta Clan", "Majin Buu Saga", "Saiyan"],
    zAbilityBasePct: 38,
    wikiSlug: "vegeta",
  },
  {
    id: "ul-turles",
    name: "Thalès",
    subtitle: "ULTRA · Fruit de l'Arbre Sacré",
    episode: "Films (Z)",
    rarity: "ULTRA",
    element: "BLU",
    role: "Defense",
    tier: "Z+",
    basePower: 97,
    tags: ["Saiyan", "Movies", "Powerful Opponent"],
    zAbilityTags: ["Movies", "Powerful Opponent", "Saiyan"],
    zAbilityBasePct: 38,
  },
  {
    id: "ul-ssj2-gohan",
    name: "Son Gohan Super Saiyan 2",
    subtitle: "ULTRA · Réveil de la Colère",
    episode: "Saga Cell (Z)",
    rarity: "ULTRA",
    element: "GRN",
    role: "Ranged",
    tier: "Z+",
    basePower: 98,
    tags: ["Hybrid Saiyan", "Son Family"],
    zAbilityTags: ["Son Family", "Hybrid Saiyan"],
    zAbilityBasePct: 38,
    wikiSlug: "son-gohan",
  },
  {
    id: "ul-golden-frieza",
    name: "Golden Freezer",
    subtitle: "ULTRA · Empereur Ressuscité",
    episode: "Films (Z)",
    rarity: "ULTRA",
    element: "PUR",
    role: "Ranged",
    tier: "Z",
    basePower: 96,
    tags: ["Lineage of Evil", "Powerful Opponent", "Movies"],
    zAbilityTags: ["Lineage of Evil", "Powerful Opponent", "Movies"],
    zAbilityBasePct: 38,
    wikiSlug: "freezer",
  },
  {
    id: "ul-ui-sign-goku",
    name: "Son Goku Ultra Instinct -Signes-",
    subtitle: "ULTRA · Maîtrise Divine",
    episode: "Saga Survie de l'Univers",
    rarity: "ULTRA",
    element: "YEL",
    role: "Ranged",
    tier: "Z",
    basePower: 96,
    tags: ["Saiyan", "God Ki", "Son Family", "Universe Rep"],
    zAbilityTags: ["Universe Rep", "God Ki", "Saiyan"],
    zAbilityBasePct: 38,
    wikiSlug: "son-goku",
  },
  {
    id: "ul-vegito-blue",
    name: "Vegetto Super Saiyan Blue",
    subtitle: "ULTRA · Épée Spirituelle",
    episode: "Saga Futur (DBS)",
    rarity: "ULTRA",
    element: "RED",
    role: "Melee",
    tier: "Z",
    basePower: 95,
    tags: ["Saiyan", "Fusion Warrior", "God Ki", "Future"],
    zAbilityTags: ["Fusion Warrior", "Future", "God Ki"],
    zAbilityBasePct: 38,
    wikiSlug: "vegetto",
  },
  {
    id: "ul-gogeta-blue",
    name: "Gogeta Super Saiyan Blue",
    subtitle: "ULTRA · Briseur de Dimensions",
    episode: "Film : Broly",
    rarity: "ULTRA",
    element: "PUR",
    role: "Ranged",
    tier: "S+",
    basePower: 93,
    tags: ["Saiyan", "Fusion Warrior", "God Ki", "Movies"],
    zAbilityTags: ["Fusion Warrior", "Movies", "God Ki"],
    zAbilityBasePct: 38,
    wikiSlug: "gogeta",
  },
  {
    id: "ul-super-janemba",
    name: "Super Janemba",
    subtitle: "ULTRA · Mal Incarné",
    episode: "Films (Z)",
    rarity: "ULTRA",
    element: "BLU",
    role: "Melee",
    tier: "S+",
    basePower: 92,
    tags: ["Regeneration", "Powerful Opponent", "Movies"],
    zAbilityTags: ["Movies", "Powerful Opponent", "Regeneration"],
    zAbilityBasePct: 38,
  },
  {
    id: "ul-rose-goku-black",
    name: "Goku Black Super Saiyan Rosé",
    subtitle: "ULTRA · Jugement Divin",
    episode: "Saga Futur (DBS)",
    rarity: "ULTRA",
    element: "GRN",
    role: "Melee",
    tier: "S+",
    basePower: 91,
    tags: ["God Ki", "Future", "Powerful Opponent", "Saiyan"],
    zAbilityTags: ["Future", "Powerful Opponent", "God Ki"],
    zAbilityBasePct: 38,
    wikiSlug: "goku-black",
  },
  {
    id: "ul-kid-buu",
    name: "Boo (Pur)",
    subtitle: "ULTRA · Chaos Originel",
    episode: "Saga Boo (Z)",
    rarity: "ULTRA",
    element: "YEL",
    role: "Melee",
    tier: "S",
    basePower: 90,
    tags: ["Regeneration", "Powerful Opponent", "Majin Buu Saga"],
    zAbilityTags: ["Regeneration", "Powerful Opponent", "Majin Buu Saga"],
    zAbilityBasePct: 38,
    wikiSlug: "majin-buu",
  },
  {
    id: "ul-hit",
    name: "Hit",
    subtitle: "ULTRA · Saut Temporel",
    episode: "Saga Survie de l'Univers",
    rarity: "ULTRA",
    element: "RED",
    role: "Melee",
    tier: "S",
    basePower: 89,
    tags: ["Universe Rep", "Powerful Opponent"],
    zAbilityTags: ["Universe Rep", "Powerful Opponent"],
    zAbilityBasePct: 38,
    wikiSlug: "hit",
  },
  {
    id: "ul-beast-gohan",
    name: "Son Gohan (Beast) ULTRA",
    subtitle: "ULTRA · Canon Spécial Ultime",
    episode: "Film : Super Hero",
    rarity: "ULTRA",
    element: "YEL",
    role: "Melee",
    tier: "Z+",
    basePower: 100,
    tags: ["Hybrid Saiyan", "Son Family", "Movies"],
    zAbilityTags: ["Movies", "Son Family", "Hybrid Saiyan"],
    zAbilityBasePct: 38,
    wikiSlug: "son-gohan",
  },
  {
    id: "ul-super-vegito",
    name: "Super Vegetto",
    subtitle: "ULTRA · Fusion Invincible",
    episode: "Saga Boo (Z)",
    rarity: "ULTRA",
    element: "YEL",
    role: "Defense",
    tier: "S",
    basePower: 88,
    tags: ["Saiyan", "Fusion Warrior", "Majin Buu Saga"],
    zAbilityTags: ["Fusion Warrior", "Majin Buu Saga"],
    zAbilityBasePct: 38,
    wikiSlug: "vegetto",
  },
  {
    id: "ul-ssj-broly",
    name: "Broly Super Saiyan Légendaire",
    subtitle: "ULTRA · Démon de la Destruction",
    episode: "Films (Z)",
    rarity: "ULTRA",
    element: "PUR",
    role: "Defense",
    tier: "S",
    basePower: 88,
    tags: ["Saiyan", "Movies", "Powerful Opponent"],
    zAbilityTags: ["Movies", "Powerful Opponent"],
    zAbilityBasePct: 38,
    wikiSlug: "broly",
  },
  {
    id: "ul-ssbkk-goku",
    name: "Son Goku Blue Kaiō-ken",
    subtitle: "ULTRA · Vitesse Divine",
    episode: "Saga Survie de l'Univers",
    rarity: "ULTRA",
    element: "YEL",
    role: "Melee",
    tier: "S",
    basePower: 87,
    tags: ["Saiyan", "God Ki", "Universe Rep", "Son Family"],
    zAbilityTags: ["God Ki", "Universe Rep"],
    zAbilityBasePct: 38,
    wikiSlug: "son-goku",
  },

  // LEGENDS LIMITED (LL)
  {
    id: "ll-fusing-vegito",
    name: "Goku & Vegeta → Super Vegetto",
    subtitle: "LL · Fusion Potara en Combat",
    episode: "Saga Boo (Z)",
    rarity: "LL",
    element: "BLU",
    role: "Melee",
    tier: "Z+",
    basePower: 97,
    tags: ["Saiyan", "Fusion Warrior", "Majin Buu Saga", "Son Family", "Vegeta Clan"],
    zAbilityTags: ["Fusion Warrior", "Majin Buu Saga", "Saiyan"],
    zAbilityBasePct: 34,
    wikiSlug: "vegetto",
  },
  {
    id: "ll-fusing-gogeta",
    name: "Goku & Vegeta → Gogeta Blue",
    subtitle: "LL · Fusion Métamol en Combat",
    episode: "Film : Broly",
    rarity: "LL",
    element: "YEL",
    role: "Melee",
    tier: "Z+",
    basePower: 96,
    tags: ["Saiyan", "Fusion Warrior", "God Ki", "Movies"],
    zAbilityTags: ["Fusion Warrior", "Movies", "God Ki"],
    zAbilityBasePct: 34,
    wikiSlug: "gogeta",
  },
  {
    id: "ll-ultimate-gohan-pur",
    name: "Son Gohan Ultime",
    subtitle: "LL · Libération du Potentiel",
    episode: "Saga Boo (Z)",
    rarity: "LL",
    element: "PUR",
    role: "Ranged",
    tier: "Z+",
    basePower: 97,
    tags: ["Hybrid Saiyan", "Son Family", "Majin Buu Saga"],
    zAbilityTags: ["Son Family", "Hybrid Saiyan", "Majin Buu Saga"],
    zAbilityBasePct: 34,
    wikiSlug: "son-gohan",
  },
  {
    id: "ll-gotenks-ssj3",
    name: "Gotenks Super Saiyan 3",
    subtitle: "LL · Fantômes Kamikazes",
    episode: "Saga Boo (Z)",
    rarity: "LL",
    element: "RED",
    role: "Melee",
    tier: "Z+",
    basePower: 96,
    tags: ["Fusion Warrior", "Hybrid Saiyan", "Majin Buu Saga"],
    zAbilityTags: ["Fusion Warrior", "Majin Buu Saga", "Hybrid Saiyan"],
    zAbilityBasePct: 34,
    wikiSlug: "gotenks",
  },
  {
    id: "ll-treeku",
    name: "Son Goku (Arbre Sacré)",
    subtitle: "LL · Genkidama Terrestre",
    episode: "Films (Z)",
    rarity: "LL",
    element: "YEL",
    role: "Defense",
    tier: "Z",
    basePower: 95,
    tags: ["Saiyan", "Son Family", "Movies"],
    zAbilityTags: ["Son Family", "Movies", "Saiyan"],
    zAbilityBasePct: 34,
    wikiSlug: "son-goku",
  },
  {
    id: "ll-omega-shenron",
    name: "Li Shenron (Omega)",
    subtitle: "LL · Dragon Maléfique Ultime",
    episode: "Dragon Ball GT",
    rarity: "LL",
    element: "GRN",
    role: "Defense",
    tier: "Z",
    basePower: 95,
    tags: ["GT", "Regeneration", "Powerful Opponent"],
    zAbilityTags: ["GT", "Powerful Opponent", "Regeneration"],
    zAbilityBasePct: 34,
  },
  {
    id: "ll-god-goku",
    name: "Son Goku Super Saiyan God",
    subtitle: "LL · Rituel Divin",
    episode: "Films (Z)",
    rarity: "LL",
    element: "GRN",
    role: "Melee",
    tier: "Z",
    basePower: 94,
    tags: ["Saiyan", "God Ki", "Son Family", "Movies"],
    zAbilityTags: ["God Ki", "Movies", "Son Family"],
    zAbilityBasePct: 34,
    wikiSlug: "son-goku",
  },
  {
    id: "ll-beast-gohan-red",
    name: "Son Gohan (Beast)",
    subtitle: "LL · Makankōsappō Ultime",
    episode: "Film : Super Hero",
    rarity: "LL",
    element: "RED",
    role: "Melee",
    tier: "Z",
    basePower: 95,
    tags: ["Hybrid Saiyan", "Son Family", "Movies"],
    zAbilityTags: ["Movies", "Son Family", "Hybrid Saiyan"],
    zAbilityBasePct: 34,
    wikiSlug: "son-gohan",
  },
  {
    id: "ll-super-17",
    name: "Super C-17",
    subtitle: "LL · Absorption Énergétique",
    episode: "Dragon Ball GT",
    rarity: "LL",
    element: "RED",
    role: "Ranged",
    tier: "Z",
    basePower: 94,
    tags: ["Android", "GT", "Powerful Opponent"],
    zAbilityTags: ["Android", "GT", "Powerful Opponent"],
    zAbilityBasePct: 34,
  },
  {
    id: "ll-baby-vegeta",
    name: "Super Baby 2",
    subtitle: "LL · Vengeance des Tsufuls",
    episode: "Dragon Ball GT",
    rarity: "LL",
    element: "YEL",
    role: "Defense",
    tier: "Z",
    basePower: 94,
    tags: ["GT", "Regeneration", "Powerful Opponent"],
    zAbilityTags: ["GT", "Powerful Opponent", "Regeneration"],
    zAbilityBasePct: 34,
  },
  {
    id: "ll-goku-bardock",
    name: "Son Goku & Bardock",
    subtitle: "LL · Héritage Saiyan",
    episode: "Saga Freezer (Z)",
    rarity: "LL",
    element: "GRN",
    role: "Melee",
    tier: "S+",
    basePower: 93,
    tags: ["Saiyan", "Son Family"],
    zAbilityTags: ["Saiyan", "Son Family"],
    zAbilityBasePct: 34,
    wikiSlug: "son-goku",
  },
  {
    id: "ll-evoken",
    name: "Goku Blue Kaiō-ken & Vegeta Évolué",
    subtitle: "LL · Duo de l'Univers 7",
    episode: "Saga Survie de l'Univers",
    rarity: "LL",
    element: "GRN",
    role: "Ranged",
    tier: "S+",
    basePower: 92,
    tags: ["Saiyan", "God Ki", "Universe Rep", "Son Family", "Vegeta Clan"],
    zAbilityTags: ["Universe Rep", "God Ki", "Saiyan"],
    zAbilityBasePct: 34,
  },
  {
    id: "ll-goku-frieza",
    name: "Son Goku & Freezer",
    subtitle: "LL · Alliance Finale Univers 7",
    episode: "Saga Survie de l'Univers",
    rarity: "LL",
    element: "PUR",
    role: "Melee",
    tier: "S+",
    basePower: 92,
    tags: ["Saiyan", "Son Family", "Lineage of Evil", "Universe Rep"],
    zAbilityTags: ["Universe Rep", "Son Family", "Lineage of Evil"],
    zAbilityBasePct: 34,
  },
  {
    id: "ll-mvp-17",
    name: "C-17 (Survie de l'Univers)",
    subtitle: "LL · Barrière Protectrice",
    episode: "Saga Survie de l'Univers",
    rarity: "LL",
    element: "BLU",
    role: "Support",
    tier: "S+",
    basePower: 92,
    tags: ["Android", "Universe Rep"],
    zAbilityTags: ["Android", "Universe Rep"],
    zAbilityBasePct: 34,
    wikiSlug: "c-17",
  },
  {
    id: "ll-orange-piccolo",
    name: "Piccolo (Orange)",
    subtitle: "LL · Éveil Namek",
    episode: "Film : Super Hero",
    rarity: "LL",
    element: "GRN",
    role: "Defense",
    tier: "S+",
    basePower: 91,
    tags: ["Regeneration", "Movies", "Namekian"],
    zAbilityTags: ["Movies", "Regeneration"],
    zAbilityBasePct: 34,
    wikiSlug: "piccolo",
  },
  {
    id: "ll-broly-red",
    name: "Broly Super Saiyan (Z)",
    subtitle: "LL · Colère Légendaire",
    episode: "Films (Z)",
    rarity: "LL",
    element: "RED",
    role: "Melee",
    tier: "Z",
    basePower: 94,
    tags: ["Saiyan", "Movies", "Powerful Opponent"],
    zAbilityTags: ["Movies", "Powerful Opponent", "Saiyan"],
    zAbilityBasePct: 34,
    wikiSlug: "broly",
  },
  {
    id: "ll-zamasu-cmz",
    name: "Zamasu Fusionné (Corrompu)",
    subtitle: "LL · Zenkai · Colère Divine",
    episode: "Saga Futur (DBS)",
    rarity: "LL",
    element: "RED",
    role: "Melee",
    tier: "Z",
    basePower: 93,
    tags: ["God Ki", "Future", "Fusion Warrior", "Powerful Opponent", "Regeneration"],
    zAbilityTags: ["God Ki", "Future", "Powerful Opponent"],
    zAbilityBasePct: 34,
    zenkaiEligible: true,
    zenkaiBuffElement: "RED",
    zenkaiBuffTag: "Powerful Opponent",
    wikiSlug: "zamasu",
  },
  {
    id: "ll-kid-buu-blu",
    name: "Boo (Pur) · Zenkai",
    subtitle: "LL · Destruction Planétaire",
    episode: "Saga Boo (Z)",
    rarity: "LL",
    element: "BLU",
    role: "Ranged",
    tier: "Z",
    basePower: 93,
    tags: ["Regeneration", "Powerful Opponent", "Majin Buu Saga"],
    zAbilityTags: ["Regeneration", "Powerful Opponent"],
    zAbilityBasePct: 34,
    zenkaiEligible: true,
    zenkaiBuffElement: "BLU",
    zenkaiBuffTag: "Regeneration",
    wikiSlug: "majin-buu",
  },
  {
    id: "ll-ssj4-gogeta-grn",
    name: "Gogeta Super Saiyan 4 (GRN)",
    subtitle: "LL · Zenkai · Big Bang Kamehameha",
    episode: "Dragon Ball GT",
    rarity: "LL",
    element: "GRN",
    role: "Defense",
    tier: "S+",
    basePower: 91,
    tags: ["Saiyan", "Fusion Warrior", "GT"],
    zAbilityTags: ["Fusion Warrior", "GT", "Saiyan"],
    zAbilityBasePct: 34,
    zenkaiEligible: true,
    zenkaiBuffElement: "GRN",
    zenkaiBuffTag: "Fusion Warrior",
    wikiSlug: "gogeta",
  },
  {
    id: "ll-nameku-blu",
    name: "Son Goku Super Saiyan (Namek)",
    subtitle: "LL · Zenkai · Tu es un Idiot !",
    episode: "Saga Freezer (Z)",
    rarity: "LL",
    element: "BLU",
    role: "Ranged",
    tier: "S",
    basePower: 86,
    tags: ["Saiyan", "Son Family"],
    zAbilityTags: ["Saiyan", "Son Family"],
    zAbilityBasePct: 32,
    zenkaiEligible: true,
    zenkaiBuffElement: "BLU",
    zenkaiBuffTag: "Saiyan",
    wikiSlug: "son-goku",
  },
  {
    id: "ll-ssj3-goku-grn",
    name: "Son Goku Super Saiyan 3",
    subtitle: "LL · Zenkai · Genkidama Final",
    episode: "Saga Boo (Z)",
    rarity: "LL",
    element: "GRN",
    role: "Defense",
    tier: "S",
    basePower: 86,
    tags: ["Saiyan", "Son Family", "Majin Buu Saga"],
    zAbilityTags: ["Saiyan", "Son Family"],
    zAbilityBasePct: 32,
    zenkaiEligible: true,
    zenkaiBuffElement: "GRN",
    zenkaiBuffTag: "Saiyan",
    wikiSlug: "son-goku",
  },
  {
    id: "ll-first-form-frieza",
    name: "Freezer (1re Forme)",
    subtitle: "LL · Zenkai · Tyran Galactique",
    episode: "Saga Freezer (Z)",
    rarity: "LL",
    element: "PUR",
    role: "Support",
    tier: "S",
    basePower: 86,
    tags: ["Lineage of Evil", "Powerful Opponent"],
    zAbilityTags: ["Lineage of Evil", "Powerful Opponent"],
    zAbilityBasePct: 32,
    zenkaiEligible: true,
    zenkaiBuffElement: "PUR",
    zenkaiBuffTag: "Lineage of Evil",
    wikiSlug: "freezer",
  },
  {
    id: "ll-cooler-red",
    name: "Cooler (Forme Finale)",
    subtitle: "LL · Supernova Impériale",
    episode: "Films (Z)",
    rarity: "LL",
    element: "RED",
    role: "Melee",
    tier: "S",
    basePower: 88,
    tags: ["Lineage of Evil", "Powerful Opponent", "Movies"],
    zAbilityTags: ["Lineage of Evil", "Movies", "Powerful Opponent"],
    zAbilityBasePct: 34,
  },
  {
    id: "ll-perfect-cell-pur",
    name: "Cell Parfait (Auto-Destruction)",
    subtitle: "LL · Perfection Absolue",
    episode: "Saga Cell (Z)",
    rarity: "LL",
    element: "PUR",
    role: "Melee",
    tier: "S+",
    basePower: 91,
    tags: ["Android", "Regeneration", "Powerful Opponent", "Future"],
    zAbilityTags: ["Android", "Regeneration", "Powerful Opponent"],
    zAbilityBasePct: 34,
    wikiSlug: "cell",
  },
  {
    id: "ll-soh-trunks",
    name: "Trunks Super Saiyan (Épée de l'Espoir)",
    subtitle: "LL · Zenkai · Espoir de l'Humanité",
    episode: "Saga Futur (DBS)",
    rarity: "LL",
    element: "BLU",
    role: "Defense",
    tier: "S+",
    basePower: 90,
    tags: ["Hybrid Saiyan", "Future", "Vegeta Clan"],
    zAbilityTags: ["Future", "Hybrid Saiyan", "Vegeta Clan"],
    zAbilityBasePct: 34,
    zenkaiEligible: true,
    zenkaiBuffElement: "BLU",
    zenkaiBuffTag: "Future",
    wikiSlug: "trunks",
  },
  {
    id: "ll-tvb-grn",
    name: "Vegetto Blue (Transformation)",
    subtitle: "LL · Combos Infinis",
    episode: "Saga Futur (DBS)",
    rarity: "LL",
    element: "GRN",
    role: "Melee",
    tier: "Z+",
    basePower: 98,
    tags: ["Saiyan", "Fusion Warrior", "God Ki", "Future"],
    zAbilityTags: ["Fusion Warrior", "Future", "God Ki"],
    zAbilityBasePct: 34,
    wikiSlug: "vegetto",
  },
  {
    id: "ll-daima-goku",
    name: "Son Goku (Mini) Super Saiyan",
    subtitle: "LL · Dragon Ball Daima",
    episode: "Dragon Ball Daima",
    rarity: "LL",
    element: "RED",
    role: "Melee",
    tier: "Z+",
    basePower: 96,
    tags: ["Saiyan", "Son Family"],
    zAbilityTags: ["Saiyan", "Son Family"],
    zAbilityBasePct: 34,
    wikiSlug: "son-goku",
  },
  {
    id: "ll-ssj3-vegeta-daima",
    name: "Vegeta (Mini) Super Saiyan 3",
    subtitle: "LL · Dragon Ball Daima",
    episode: "Dragon Ball Daima",
    rarity: "LL",
    element: "GRN",
    role: "Ranged",
    tier: "Z+",
    basePower: 96,
    tags: ["Saiyan", "Vegeta Clan"],
    zAbilityTags: ["Vegeta Clan", "Saiyan"],
    zAbilityBasePct: 34,
    wikiSlug: "vegeta",
  },

  // SPARKING & ZENKAI STAPLES
  {
    id: "sp-evil-buu",
    name: "Boo (Mal incarné)",
    subtitle: "SP · Soutien Régénération",
    episode: "Saga Boo (Z)",
    rarity: "SP",
    element: "GRN",
    role: "Support",
    tier: "Z",
    basePower: 92,
    tags: ["Regeneration", "Powerful Opponent", "Majin Buu Saga"],
    zAbilityTags: ["Majin Buu Saga", "Regeneration", "Powerful Opponent"],
    zAbilityBasePct: 32,
  },
  {
    id: "sp-shin",
    name: "Kaiōshin (Shin)",
    subtitle: "SP · Verrouillage Tactique",
    episode: "Saga Boo (Z)",
    rarity: "SP",
    element: "RED",
    role: "Support",
    tier: "S+",
    basePower: 90,
    tags: ["God Ki", "Majin Buu Saga"],
    zAbilityTags: ["Majin Buu Saga", "God Ki"],
    zAbilityBasePct: 32,
  },
  {
    id: "sp-pan-red",
    name: "Pan (Super Hero)",
    subtitle: "SP · Support PV & Ki",
    episode: "Film : Super Hero",
    rarity: "SP",
    element: "RED",
    role: "Support",
    tier: "S+",
    basePower: 89,
    tags: ["Hybrid Saiyan", "Son Family", "Movies"],
    zAbilityTags: ["Movies", "Son Family", "Hybrid Saiyan"],
    zAbilityBasePct: 30,
  },
  {
    id: "sp-zenkai-bardock-yel",
    name: "Bardock Super Saiyan · Zenkai",
    subtitle: "SP · Banc Zenkai YEL Saiyan",
    episode: "Saga Freezer (Z)",
    rarity: "SP",
    element: "YEL",
    role: "Melee",
    tier: "S",
    basePower: 84,
    tags: ["Saiyan"],
    zAbilityTags: ["Saiyan"],
    zAbilityBasePct: 30,
    zenkaiEligible: true,
    zenkaiBuffElement: "YEL",
    zenkaiBuffTag: "Saiyan",
    wikiSlug: "bardock",
  },
  {
    id: "sp-zenkai-sv-pur",
    name: "Super Vegetto (PUR) · Zenkai",
    subtitle: "LL · Banc Zenkai PUR Saiyan & PV",
    episode: "Saga Boo (Z)",
    rarity: "LL",
    element: "PUR",
    role: "Melee",
    tier: "S",
    basePower: 85,
    tags: ["Saiyan", "Fusion Warrior", "Majin Buu Saga"],
    zAbilityTags: ["Fusion Warrior", "Saiyan"],
    zAbilityBasePct: 34,
    zenkaiEligible: true,
    zenkaiBuffElement: "PUR",
    zenkaiBuffTag: "Saiyan",
    wikiSlug: "vegetto",
  },
  {
    id: "sp-zenkai-kakarot-red",
    name: "Son Goku (Kakarot) · Zenkai",
    subtitle: "SP · Banc PV + Zenkai RED Saiyan",
    episode: "Saga Saiyan (Z)",
    rarity: "SP",
    element: "RED",
    role: "Melee",
    tier: "S",
    basePower: 82,
    tags: ["Saiyan", "Son Family"],
    zAbilityTags: ["Saiyan", "Son Family"],
    zAbilityBasePct: 30,
    zenkaiEligible: true,
    zenkaiBuffElement: "RED",
    zenkaiBuffTag: "Saiyan",
  },
  {
    id: "sp-zenkai-chilled-pur",
    name: "Chilled · Zenkai",
    subtitle: "SP · Banc PV + Zenkai PUR Clan Cold",
    episode: "Saga Freezer (Z)",
    rarity: "SP",
    element: "PUR",
    role: "Support",
    tier: "S",
    basePower: 82,
    tags: ["Lineage of Evil", "Powerful Opponent"],
    zAbilityTags: ["Lineage of Evil"],
    zAbilityBasePct: 30,
    zenkaiEligible: true,
    zenkaiBuffElement: "PUR",
    zenkaiBuffTag: "Lineage of Evil",
  },
  {
    id: "sp-zenkai-gotenks-yel",
    name: "Gotenks Super Saiyan 3 (YEL) · Zenkai",
    subtitle: "SP · Banc PV Fusion Warrior",
    episode: "Saga Boo (Z)",
    rarity: "SP",
    element: "YEL",
    role: "Defense",
    tier: "S",
    basePower: 82,
    tags: ["Fusion Warrior", "Hybrid Saiyan", "Majin Buu Saga"],
    zAbilityTags: ["Fusion Warrior"],
    zAbilityBasePct: 30,
    zenkaiEligible: true,
    zenkaiBuffElement: "YEL",
    zenkaiBuffTag: "Fusion Warrior",
  },
  {
    id: "sp-zenkai-mai-grn",
    name: "Mai (Futur) · Banc PV",
    subtitle: "SP · Bonus PV Futur (+25 %)",
    episode: "Saga Futur (DBS)",
    rarity: "SP",
    element: "GRN",
    role: "Support",
    tier: "A",
    basePower: 78,
    tags: ["Future"],
    zAbilityTags: ["Future"],
    zAbilityBasePct: 28,
  },
];

export const LEGENDS_UNIT_MAP: Record<string, LegendsUnit> = Object.fromEntries(
  LEGENDS_ROSTER.map((u) => [u.id, u]),
);

/** Star multiplier reflecting DBL breakpoints (6★ Z-Ability III, 9★ +13% stat jump, 14★ max). */
export function starMultiplier(stars: number): number {
  const s = Math.max(1, Math.min(14, Math.round(stars)));
  if (s >= 14) return 1.38;
  if (s >= 12) return 1.33;
  if (s >= 10) return 1.28;
  if (s >= 9) return 1.24;
  if (s >= 7) return 1.15;
  if (s >= 6) return 1.11;
  if (s >= 5) return 1.06;
  if (s >= 3) return 1.0;
  return 0.91;
}

export interface ComputedLegendsStats {
  hp: number;
  strikeAtk: number;
  blastAtk: number;
  strikeDef: number;
  blastDef: number;
  power: number;
  equipBonusSummary: string;
}

/**
 * Computes live character stats (HP, Strike/Blast ATK & DEF) dynamically reacting to:
 * Stars (1★–14★), Zenkai (0–VII), Arts Boost 99, and all 3 equipped Equipments + their Rank (Godly..A).
 */
export function computeLegendsUnitStats(
  unit: LegendsUnit,
  entry?: LegendsOwnedEntry,
  equipLookup: Record<string, LegendsEquipmentDef> = LEGENDS_EQUIP_MAP,
): ComputedLegendsStats {
  const stars = entry?.stars ?? (unit.rarity === "ULTRA" ? 5 : 6);
  const zenkai = unit.zenkaiEligible ? (entry?.zenkai ?? 0) : 0;
  const arts = entry?.artsBoost ? 13_000 : 0;
  const mult = starMultiplier(stars);

  const rarityScale =
    unit.rarity === "ULTRA"
      ? 1.08
      : unit.rarity === "LL"
        ? 1.03
        : unit.rarity === "SP"
          ? 0.97
          : unit.rarity === "EX"
            ? 0.88
            : 0.78;
  const powerRatio = unit.basePower / 100;

  let hp = Math.round(2_350_000 * rarityScale * powerRatio * mult + zenkai * 42_000);
  let strikeAtk = Math.round(
    (unit.role === "Melee" ? 255_000 : unit.role === "Ranged" ? 215_000 : 225_000) *
      rarityScale *
      powerRatio *
      mult +
      zenkai * 6_200 +
      arts,
  );
  let blastAtk = Math.round(
    (unit.role === "Ranged" ? 258_000 : unit.role === "Melee" ? 216_000 : 225_000) *
      rarityScale *
      powerRatio *
      mult +
      zenkai * 6_200 +
      arts,
  );
  let strikeDef = Math.round(
    (unit.role === "Defense" ? 182_000 : 162_000) * rarityScale * powerRatio * mult +
      zenkai * 4_500 +
      arts * 0.5,
  );
  let blastDef = Math.round(
    (unit.role === "Defense" ? 182_000 : 161_000) * rarityScale * powerRatio * mult +
      zenkai * 4_500 +
      arts * 0.5,
  );

  let eqHp = 0;
  let eqSa = 0;
  let eqBa = 0;
  let eqSd = 0;
  let eqBd = 0;
  const equips = entry?.equipments ?? [];
  let eqCount = 0;
  for (const slot of equips) {
    if (!slot) continue;
    const def = equipLookup[slot.equipId] ?? LEGENDS_EQUIP_MAP[slot.equipId];
    if (!def) continue;
    const rMult = LEGENDS_EQUIP_RANK_MULT[slot.rank] ?? 0.85;
    eqHp += def.hpPct * rMult;
    eqSa += def.strikeAtkPct * rMult;
    eqBa += def.blastAtkPct * rMult;
    eqSd += def.strikeDefPct * rMult;
    eqBd += def.blastDefPct * rMult;
    eqCount++;
  }

  hp = Math.round(hp * (1 + eqHp / 100));
  strikeAtk = Math.round(strikeAtk * (1 + eqSa / 100));
  blastAtk = Math.round(blastAtk * (1 + eqBa / 100));
  strikeDef = Math.round(strikeDef * (1 + eqSd / 100));
  blastDef = Math.round(blastDef * (1 + eqBd / 100));

  const power = Math.round(
    hp / 22_000 + (strikeAtk + blastAtk) / 4_800 + (strikeDef + blastDef) / 3_600,
  );

  return {
    hp,
    strikeAtk,
    blastAtk,
    strikeDef,
    blastDef,
    power,
    equipBonusSummary:
      eqCount > 0
        ? `${eqCount}/3 Équip. (+${Math.round(eqHp)}% PV, +${Math.round(Math.max(eqSa, eqBa))}% ATK)`
        : "Aucun équipement",
  };
}

export function effectiveLegendsPower(unit: LegendsUnit, entry?: LegendsOwnedEntry): number {
  return computeLegendsUnitStats(unit, entry).power;
}

export interface LegendsTeamAnalysis {
  abilityBonusPct: number;
  zenkaiBuffCount: number;
  elementCounts: Record<LegendsElement, number>;
  dominantTag: string | null;
  dominantEpisode: string | null;
  avgCoreHp: number;
  avgCoreAtk: number;
  corePower: number;
  totalScore: number;
  warnings: string[];
  strengths: string[];
}

export function analyzeLegendsTeam(
  slotIds: (string | null)[],
  owned: Record<string, LegendsOwnedEntry>,
  unitLookup: Record<string, LegendsUnit> = LEGENDS_UNIT_MAP,
  equipLookup: Record<string, LegendsEquipmentDef> = LEGENDS_EQUIP_MAP,
): LegendsTeamAnalysis {
  const units = slotIds.map((id) => (id ? (unitLookup[id] ?? null) : null));
  const present = units.filter((u): u is LegendsUnit => u !== null);
  const elementCounts: Record<LegendsElement, number> = {
    RED: 0,
    YEL: 0,
    PUR: 0,
    GRN: 0,
    BLU: 0,
  };
  for (const u of present) elementCounts[u.element] += 1;

  if (present.length === 0) {
    return {
      abilityBonusPct: 0,
      zenkaiBuffCount: 0,
      elementCounts,
      dominantTag: null,
      dominantEpisode: null,
      avgCoreHp: 0,
      avgCoreAtk: 0,
      corePower: 0,
      totalScore: 0,
      warnings: ["Ajoute jusqu'à 6 personnages (1 Leader + 2 Core + 3 Banc)."],
      strengths: [],
    };
  }

  let zBonus = 0;
  let zenkaiBuffCount = 0;
  const tagFreq = new Map<string, number>();
  const epFreq = new Map<string, number>();

  for (const u of present) {
    for (const tag of u.tags) tagFreq.set(tag, (tagFreq.get(tag) ?? 0) + 1);
    epFreq.set(u.episode, (epFreq.get(u.episode) ?? 0) + 1);
  }

  let dominantTag: string | null = null;
  let maxTagCount = 0;
  for (const [tag, count] of tagFreq.entries()) {
    if (count > maxTagCount) {
      maxTagCount = count;
      dominantTag = tag;
    }
  }
  let dominantEpisode: string | null = null;
  let maxEpCount = 0;
  for (const [ep, count] of epFreq.entries()) {
    if (count > maxEpCount) {
      maxEpCount = count;
      dominantEpisode = ep;
    }
  }

  for (let i = 0; i < units.length; i++) {
    const giver = units[i];
    if (!giver) continue;
    const giverOwned = owned[giver.id];
    const stars = giverOwned?.stars ?? 6;
    const zPct = giver.zAbilityBasePct * (stars >= 14 ? 1.25 : stars >= 6 ? 1.12 : 0.95);
    const giverZenkai = giver.zenkaiEligible ? (giverOwned?.zenkai ?? 0) : 0;

    for (let j = 0; j < units.length; j++) {
      const receiver = units[j];
      if (!receiver) continue;
      const leaderBypass = i === 0 || j === 0;
      const tagMatch = giver.zAbilityTags.some((t) => receiver.tags.includes(t));
      if (leaderBypass || tagMatch) zBonus += zPct * 2.15;
      if (
        i !== j &&
        giverZenkai > 0 &&
        giver.zenkaiBuffElement === receiver.element &&
        giver.zenkaiBuffTag &&
        receiver.tags.includes(giver.zenkaiBuffTag)
      ) {
        zenkaiBuffCount += 1;
        zBonus += giverZenkai * 18;
      }
    }
  }

  const coreUnits = units.slice(0, 3).filter((u): u is LegendsUnit => u !== null);
  const coreStats = coreUnits.map((u) => computeLegendsUnitStats(u, owned[u.id], equipLookup));
  const avgCoreHp = Math.round(
    coreStats.reduce((s, st) => s + st.hp, 0) / Math.max(1, coreStats.length),
  );
  const avgCoreAtk = Math.round(
    coreStats.reduce((s, st) => s + Math.max(st.strikeAtk, st.blastAtk), 0) /
      Math.max(1, coreStats.length),
  );
  const corePower = Math.round(
    coreStats.reduce((s, st) => s + st.power, 0) / Math.max(1, coreStats.length),
  );
  const distinctCoreElements = new Set(coreUnits.map((u) => u.element)).size;

  const warnings: string[] = [];
  const strengths: string[] = [];
  if (units[0]?.rarity === "ULTRA") {
    strengths.push(`Leader ULTRA (${units[0].name}) : Ultra Ability 100 % active.`);
  }
  if (distinctCoreElements >= 3) {
    strengths.push("Couverture tricolore complète sur le trio principal (Core).");
  } else if (coreUnits.length === 3) {
    warnings.push("Deux unités Core partagent la même couleur : attention aux contre-couleurs.");
  }
  if (zenkaiBuffCount > 0) {
    strengths.push(
      `${zenkaiBuffCount} buff${zenkaiBuffCount > 1 ? "s" : ""} Zenkai actif${zenkaiBuffCount > 1 ? "s" : ""}.`,
    );
  }
  if (dominantTag && maxTagCount >= 4) {
    strengths.push(`Synergie majeure sur le tag « ${dominantTag} » (${maxTagCount}/6).`);
  }
  if (dominantEpisode && maxEpCount >= 3) {
    strengths.push(
      `Synergie Saga « ${dominantEpisode} » (${maxEpCount}/6) — équipements Platine Saga éligibles !`,
    );
  }

  const abilityBonusPct = Math.round(zBonus);
  const totalScore = Math.round(
    corePower * 3.2 + abilityBonusPct * 0.14 + distinctCoreElements * 35 + zenkaiBuffCount * 28,
  );

  return {
    abilityBonusPct,
    zenkaiBuffCount,
    elementCounts,
    dominantTag,
    dominantEpisode,
    avgCoreHp,
    avgCoreAtk,
    corePower,
    totalScore,
    warnings,
    strengths,
  };
}

export type LegendsOptimizerMode = "balanced" | "synergy" | "zenkai" | "leader";

export function optimizeLegendsTeam(
  owned: Record<string, LegendsOwnedEntry>,
  mode: LegendsOptimizerMode,
  forcedLeaderId?: string | null,
  roster: readonly LegendsUnit[] = LEGENDS_ROSTER,
  equipPool: readonly LegendsEquipmentDef[] = LEGENDS_EQUIPMENTS,
): {
  slotIds: string[];
  analysis: LegendsTeamAnalysis;
  reasons: string[];
  recommendedEquips: Record<string, LegendsEquippedSlot[]>;
  usedFullRosterFallback: boolean;
} {
  const unitLookup: Record<string, LegendsUnit> = Object.fromEntries(roster.map((u) => [u.id, u]));
  const equipLookup: Record<string, LegendsEquipmentDef> = Object.fromEntries(
    equipPool.map((e) => [e.id, e]),
  );
  const ownedUnits = roster.filter((u) => Boolean(owned[u.id]));
  const usedFullRosterFallback = ownedUnits.length < 6;
  const pool = usedFullRosterFallback ? [...roster].slice(0, 80) : ownedUnits;

  const rankedPool = [...pool].sort(
    (a, b) => effectiveLegendsPower(b, owned[b.id]) - effectiveLegendsPower(a, owned[a.id]),
  );

  const tagCounts = new Map<string, number>();
  for (const u of pool) {
    for (const t of u.tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  }
  const candidateTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag]) => tag);

  let bestSlots: string[] = rankedPool.slice(0, 6).map((u) => u.id);
  let bestObj = -1;
  let bestAnalysis = analyzeLegendsTeam(bestSlots, owned, unitLookup);

  const leadersToTry: LegendsUnit[] =
    mode === "leader" && forcedLeaderId && unitLookup[forcedLeaderId]
      ? [unitLookup[forcedLeaderId]!]
      : rankedPool.slice(0, 5);

  for (const leader of leadersToTry) {
    for (const focusTag of candidateTags) {
      const rest = rankedPool.filter((u) => u.id !== leader.id);
      const onTag = rest.filter((u) => u.tags.includes(focusTag));
      const offTag = rest.filter((u) => !u.tags.includes(focusTag));

      const core: LegendsUnit[] = [leader];
      const coreCandidates = [...onTag, ...offTag];
      for (const cand of coreCandidates) {
        if (core.length >= 3) break;
        if (mode === "balanced" && core.some((c) => c.element === cand.element)) {
          const alt = coreCandidates.find(
            (x) =>
              !core.includes(x) &&
              !core.some((c) => c.element === x.element) &&
              x.tags.includes(focusTag),
          );
          if (alt) {
            core.push(alt);
            continue;
          }
        }
        if (!core.includes(cand)) core.push(cand);
      }

      const remaining = rest.filter((u) => !core.includes(u));
      const scoredBench = remaining
        .map((u) => {
          const entry = owned[u.id];
          const zenkai = u.zenkaiEligible ? (entry?.zenkai ?? (usedFullRosterFallback ? 7 : 0)) : 0;
          const buffsCoreZenkai =
            zenkai > 0 &&
            core.some(
              (c) =>
                u.zenkaiBuffElement === c.element &&
                u.zenkaiBuffTag &&
                c.tags.includes(u.zenkaiBuffTag),
            );
          const buffsTag = u.zAbilityTags.includes(focusTag);
          let score = (buffsTag ? 120 : 20) + (entry?.stars ?? 6) * 5;
          if (buffsCoreZenkai) score += mode === "zenkai" ? 260 : 140;
          if (u.subtitle.includes("PV")) score += 65;
          return { u, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map((x) => x.u);

      const slots = [...core, ...scoredBench].slice(0, 6).map((u) => u.id);
      if (slots.length < 6) continue;
      const analysis = analyzeLegendsTeam(slots, owned, unitLookup, equipLookup);
      const obj =
        mode === "synergy"
          ? analysis.abilityBonusPct * 1.4 + analysis.corePower * 2
          : mode === "zenkai"
            ? analysis.zenkaiBuffCount * 350 + analysis.abilityBonusPct + analysis.corePower * 3
            : analysis.totalScore;

      if (obj > bestObj) {
        bestObj = obj;
        bestSlots = slots;
        bestAnalysis = analysis;
      }
    }
  }

  const recommendedEquips: Record<string, LegendsEquippedSlot[]> = {};
  for (const id of bestSlots) {
    const u = unitLookup[id];
    if (u) recommendedEquips[id] = recommendBestEquipmentsForUnit(u, equipPool);
  }

  const leader = unitLookup[bestSlots[0]!]!;
  const reasons: string[] = [
    `Leader optimal : ${leader.name} (${leader.rarity} ${leader.element} · ${leader.episode}) maximise le Leader Slot.`,
    `Bonus de Capacité : ${bestAnalysis.abilityBonusPct.toLocaleString("fr-FR")} % · Moy. Core : ${bestAnalysis.avgCoreHp.toLocaleString("fr-FR")} PV / ${bestAnalysis.avgCoreAtk.toLocaleString("fr-FR")} ATK.`,
    ...bestAnalysis.strengths.slice(0, 2),
  ];

  return {
    slotIds: bestSlots,
    analysis: bestAnalysis,
    reasons,
    recommendedEquips,
    usedFullRosterFallback,
  };
}

export function getMultiZPowerTips(
  owned: Record<string, LegendsOwnedEntry>,
  unitLookup: Record<string, LegendsUnit> = LEGENDS_UNIT_MAP,
): Array<{ unit: LegendsUnit; stars: number; targetStars: number; tip: string }> {
  const tips: Array<{ unit: LegendsUnit; stars: number; targetStars: number; tip: string }> = [];
  for (const [id, entry] of Object.entries(owned)) {
    const unit = unitLookup[id];
    if (!unit || unit.rarity === "ULTRA") continue;
    if (entry.stars === 5) {
      tips.push({
        unit,
        stars: 5,
        targetStars: 6,
        tip: "À 1★ de la Capacité Z III (6★) : plus gros saut de synergie !",
      });
    } else if (entry.stars === 8) {
      tips.push({
        unit,
        stars: 8,
        targetStars: 9,
        tip: "À 1★ du palier 9★ (2★ rouges) : pic majeur de statistiques (+13 %).",
      });
    } else if (entry.stars === 6 && unit.zenkaiEligible && entry.zenkai === 0) {
      tips.push({
        unit,
        stars: 6,
        targetStars: 7,
        tip: "À 1★ du 7★ requis pour débloquer son Éveil Zenkai !",
      });
    }
  }
  return tips.sort((a, b) => b.unit.basePower - a.unit.basePower).slice(0, 4);
}
