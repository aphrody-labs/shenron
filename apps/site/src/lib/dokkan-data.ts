// SPDX-License-Identifier: Apache-2.0
/**
 * Dragon Ball Z: Dokkan Battle — Curated Roster, Box State, Link Matrix & AI Rotation Optimizer.
 * Pure client/server module (zero DB imports).
 */

export type DokkanType = "AGL" | "TEQ" | "INT" | "STR" | "PHY";
export type DokkanAlignment = "Super" | "Extreme";
export type DokkanRarity = "LR" | "TUR";
export type DokkanDupePct = 55 | 69 | 79 | 90 | 100;
export type DokkanTier = "Z+" | "Z" | "S+" | "S" | "A" | "B";
export type DokkanOrbTier = "bronze" | "silver" | "gold";

export interface DokkanSkillOrbDef {
  id: string;
  tier: DokkanOrbTier;
  name: string;
  hp: number;
  atk: number;
  def: number;
  crit: number;
  aa: number;
  dodge: number;
}

export interface DokkanSupportMemoryDef {
  id: string;
  name: string;
  targetCategory: string; // "ALL" or category name
  atkPct: number;
  defPct: number;
  hpPct: number;
  description: string;
}

export interface DokkanCropConfig {
  x: number;
  y: number;
  zoom: number;
  customUrl?: string;
}

export interface DokkanUnit {
  id: string;
  cardId?: number;
  name: string;
  subtitle: string;
  saga?: string;
  rarity: DokkanRarity;
  type: DokkanType;
  alignment: DokkanAlignment;
  tier: DokkanTier;
  basePower: number;
  /** 170% base Leader Skill categories */
  leaderCategories: readonly string[];
  /** +30% bonus categories (= 200% total) */
  bonusCategories: readonly string[];
  categories: readonly string[];
  links: readonly string[];
  banners?: ReadonlyArray<{ id: number; name: string; date?: string }>;
  ezaAvailable?: boolean;
  sezaAvailable?: boolean;
  wikiSlug?: string;
  imageUrl?: string;
  fallbackImageUrl?: string;
  sourceUrl?: string;
}

export interface DokkanOwnedEntry {
  dupePct: DokkanDupePct; // 55, 69, 79, 90, 100 (Rainbow)
  eza: boolean;
  seza?: boolean;
  linkLevel: number; // 1..10
  skillOrbs?: {
    bronze?: string | null;
    silver?: string | null;
    gold?: string | null;
  };
}

export interface DokkanSavedTeam {
  id: string;
  name: string;
  slotIds: (string | null)[]; // length 6: [leader, ...5 allies]
  supportMemoryId?: string | null;
  updatedAt: number;
}

export interface DokkanBoxState {
  owned: Record<string, DokkanOwnedEntry>;
  teams: DokkanSavedTeam[];
  crops?: Record<string, DokkanCropConfig>;
  supportMemoryId?: string | null;
}

export const DOKKAN_SAGAS = [
  "Film : Super Hero",
  "Saga Survie de l'Univers",
  "Film : Broly",
  "Saga Boo (Z)",
  "Saga Futur (DBS)",
  "Saga Cell (Z)",
  "Saga Freezer (Z)",
  "Saga Saiyan (Z)",
  "Films (Z)",
  "Dragon Ball GT",
  "Dragon Ball (Origine)",
  "Dragon Ball Daima",
] as const;

export const DOKKAN_SKILL_ORBS: readonly DokkanSkillOrbDef[] = [
  // Bronze
  {
    id: "orb-b-def700",
    tier: "bronze",
    name: "DÉF +700 (EX)",
    hp: 0,
    atk: 0,
    def: 700,
    crit: 0,
    aa: 0,
    dodge: 0,
  },
  {
    id: "orb-b-atk700",
    tier: "bronze",
    name: "ATQ +700 (EX)",
    hp: 0,
    atk: 700,
    def: 0,
    crit: 0,
    aa: 0,
    dodge: 0,
  },
  {
    id: "orb-b-hp1100",
    tier: "bronze",
    name: "PV +1 100 (EX)",
    hp: 1100,
    atk: 0,
    def: 0,
    crit: 0,
    aa: 0,
    dodge: 0,
  },
  {
    id: "orb-b-dodge2",
    tier: "bronze",
    name: "Esquive +2 · DÉF +400",
    hp: 0,
    atk: 0,
    def: 400,
    crit: 0,
    aa: 0,
    dodge: 2,
  },
  // Silver
  {
    id: "orb-s-aa5",
    tier: "silver",
    name: "Attaque Supp. +5 · DÉF +600",
    hp: 0,
    atk: 0,
    def: 600,
    crit: 0,
    aa: 5,
    dodge: 0,
  },
  {
    id: "orb-s-crit5",
    tier: "silver",
    name: "Critique +5 · ATQ +600",
    hp: 0,
    atk: 600,
    def: 0,
    crit: 5,
    aa: 0,
    dodge: 0,
  },
  {
    id: "orb-s-dodge5",
    tier: "silver",
    name: "Esquive +5 · DÉF +500",
    hp: 0,
    atk: 0,
    def: 500,
    crit: 0,
    aa: 0,
    dodge: 5,
  },
  {
    id: "orb-s-def900",
    tier: "silver",
    name: "DÉF +900 · PV +600",
    hp: 600,
    atk: 0,
    def: 900,
    crit: 0,
    aa: 0,
    dodge: 0,
  },
  // Gold
  {
    id: "orb-g-aa6-def",
    tier: "gold",
    name: "Attaque Supp. +6 · DÉF +800",
    hp: 0,
    atk: 0,
    def: 800,
    crit: 0,
    aa: 6,
    dodge: 0,
  },
  {
    id: "orb-g-crit6-atk",
    tier: "gold",
    name: "Critique +6 · ATQ +800",
    hp: 0,
    atk: 800,
    def: 0,
    crit: 6,
    aa: 0,
    dodge: 0,
  },
  {
    id: "orb-g-dodge6-def",
    tier: "gold",
    name: "Esquive +6 · DÉF +700",
    hp: 0,
    atk: 0,
    def: 700,
    crit: 0,
    aa: 0,
    dodge: 6,
  },
  {
    id: "orb-g-mix",
    tier: "gold",
    name: "ATQ Supp. +4 · Crit +4 · PV +800",
    hp: 800,
    atk: 400,
    def: 400,
    crit: 4,
    aa: 4,
    dodge: 0,
  },
];

export const DOKKAN_SKILL_ORB_MAP: Record<string, DokkanSkillOrbDef> = Object.fromEntries(
  DOKKAN_SKILL_ORBS.map((o) => [o.id, o]),
);

export const DOKKAN_SUPPORT_MEMORIES: readonly DokkanSupportMemoryDef[] = [
  {
    id: "mem-u7-pride",
    name: "La fierté de l'Univers 7",
    targetCategory: "Representatives of Universe 7",
    atkPct: 15,
    defPct: 15,
    hpPct: 5,
    description: "ATQ & DÉF +15 % pour Représentants de l'Univers 7 (permanent).",
  },
  {
    id: "mem-super-hero",
    name: "Éveil du Super Héros",
    targetCategory: "Super Heroes",
    atkPct: 12,
    defPct: 18,
    hpPct: 5,
    description: "ATQ +12 % & DÉF +18 % pour Super Héros.",
  },
  {
    id: "mem-kakarot",
    name: "Kakarot ! (Héros des Films)",
    targetCategory: "Movie Heroes",
    atkPct: 15,
    defPct: 15,
    hpPct: 0,
    description: "ATQ & DÉF +15 % pour Héros des Films.",
  },
  {
    id: "mem-movie-bosses",
    name: "Fureur du Saiyan Légendaire",
    targetCategory: "Movie Bosses",
    atkPct: 18,
    defPct: 12,
    hpPct: 0,
    description: "ATQ +18 % & DÉF +12 % pour Boss des Films.",
  },
  {
    id: "mem-buu-genkidama",
    name: "Le Genkidama de la Terre",
    targetCategory: "Majin Buu Saga",
    atkPct: 15,
    defPct: 15,
    hpPct: 8,
    description: "ATQ & DÉF +15 %, PV +8 % pour Saga Boo.",
  },
  {
    id: "mem-zeno-button",
    name: "Bouton de Zen'ô (Universel)",
    targetCategory: "ALL",
    atkPct: 10,
    defPct: 10,
    hpPct: 5,
    description: "ATQ & DÉF +10 %, PV +5 % pour toute l'équipe.",
  },
];

export const DOKKAN_SUPPORT_MEMORY_MAP: Record<string, DokkanSupportMemoryDef> = Object.fromEntries(
  DOKKAN_SUPPORT_MEMORIES.map((m) => [m.id, m]),
);

export function getDokkanUnitSaga(unit: DokkanUnit): string {
  if (unit.saga) return unit.saga;
  const cats = new Set(unit.categories);
  const txt = `${unit.name} ${unit.subtitle}`.toLowerCase();
  if (txt.includes("beast") || txt.includes("gamma") || txt.includes("orange piccolo")) {
    return "Film : Super Hero";
  }
  if (
    cats.has("Representatives of Universe 7") ||
    txt.includes("ultra instinct") ||
    txt.includes("jiren")
  ) {
    return "Saga Survie de l'Univers";
  }
  if (
    txt.includes("broly") &&
    (txt.includes("blue") || txt.includes("9e") || txt.includes("super"))
  ) {
    return "Film : Broly";
  }
  if (cats.has("Majin Buu Saga")) return "Saga Boo (Z)";
  if (cats.has("Future Saga")) return "Saga Futur (DBS)";
  if (cats.has("Movie Heroes") || cats.has("Movie Bosses")) return "Films (Z)";
  if (cats.has("Wicked Bloodline") || txt.includes("freezer")) return "Saga Freezer (Z)";
  if (txt.includes("cell") || txt.includes("c-17") || txt.includes("c-18")) return "Saga Cell (Z)";
  if (txt.includes("gt") || txt.includes("ssj4") || txt.includes("omega")) return "Dragon Ball GT";
  if (txt.includes("23e") || txt.includes("tenkaichi")) return "Dragon Ball (Origine)";
  return "Saga Saiyan (Z)";
}

export const DOKKAN_TYPES: Record<
  DokkanType,
  { label: string; color: string; bg: string; border: string }
> = {
  AGL: {
    label: "AGI",
    color: "#60a5fa",
    bg: "rgba(59,130,246,0.16)",
    border: "rgba(96,165,250,0.55)",
  },
  TEQ: {
    label: "TEC",
    color: "#4ade80",
    bg: "rgba(34,197,94,0.16)",
    border: "rgba(74,222,128,0.55)",
  },
  INT: {
    label: "INT",
    color: "#c084fc",
    bg: "rgba(168,85,247,0.16)",
    border: "rgba(192,132,252,0.55)",
  },
  STR: {
    label: "PUI",
    color: "#f87171",
    bg: "rgba(239,68,68,0.16)",
    border: "rgba(248,113,113,0.55)",
  },
  PHY: {
    label: "END",
    color: "#facc15",
    bg: "rgba(234,179,8,0.16)",
    border: "rgba(250,204,21,0.55)",
  },
};

export const DOKKAN_CATEGORIES = [
  "Super Heroes",
  "Movie Heroes",
  "Movie Bosses",
  "Pure Saiyans",
  "Power Beyond Super Saiyan",
  "Representatives of Universe 7",
  "Realm of Gods",
  "Majin Buu Saga",
  "Future Saga",
  "Fusion",
  "Potara",
  "Kamehameha",
  "Earth-Bred Fighters",
  "Uncontrollable Power",
  "Wicked Bloodline",
  "Artificial Life Forms",
] as const;

export const DOKKAN_ROSTER: readonly DokkanUnit[] = [
  {
    id: "lr-str-beast-gohan",
    name: "Son Gohan (Beast)",
    subtitle: "LR Dokkan Fest · 9e Anniversaire",
    rarity: "LR",
    type: "STR",
    alignment: "Super",
    tier: "Z+",
    basePower: 100,
    leaderCategories: ["Super Heroes", "Bond of Master and Disciple", "Miraculous Awakening"],
    bonusCategories: ["Movie Heroes", "Hybrid Saiyans"],
    categories: [
      "Super Heroes",
      "Movie Heroes",
      "Earth-Bred Fighters",
      "Hybrid Saiyans",
      "Miraculous Awakening",
    ],
    links: [
      "Cold Judgment",
      "Shocking Speed",
      "Prepared for Battle",
      "Infighter",
      "All in the Family",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "son-gohan",
  },
  {
    id: "lr-teq-ui-goku",
    name: "Son Goku Ultra Instinct -Signes- → Maîtrisé",
    subtitle: "LR Dokkan Fest · Domaine Divin",
    rarity: "LR",
    type: "TEQ",
    alignment: "Super",
    tier: "Z+",
    basePower: 99,
    leaderCategories: ["Representatives of Universe 7", "Realm of Gods"],
    bonusCategories: ["Super Heroes", "Pure Saiyans"],
    categories: [
      "Super Heroes",
      "Representatives of Universe 7",
      "Realm of Gods",
      "Pure Saiyans",
      "Earth-Bred Fighters",
      "Kamehameha",
    ],
    links: [
      "Godly Power",
      "Kamehameha",
      "Prepared for Battle",
      "Over in a Flash",
      "Tournament of Power",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "son-goku",
  },
  {
    id: "lr-agl-mui-goku",
    name: "Son Goku (Ultra Instinct) · ZLR",
    subtitle: "LR 6e Anniv · EZA Indispensable",
    rarity: "LR",
    type: "AGL",
    alignment: "Super",
    tier: "Z+",
    basePower: 98,
    leaderCategories: ["Representatives of Universe 7", "Miraculous Awakening"],
    bonusCategories: ["Realm of Gods"],
    categories: [
      "Super Heroes",
      "Representatives of Universe 7",
      "Realm of Gods",
      "Pure Saiyans",
      "Earth-Bred Fighters",
      "Kamehameha",
      "Miraculous Awakening",
    ],
    links: [
      "Godly Power",
      "Kamehameha",
      "Prepared for Battle",
      "Over in a Flash",
      "Tournament of Power",
      "Fierce Battle",
      "Legendary Power",
    ],
    ezaAvailable: true,
    wikiSlug: "son-goku",
  },
  {
    id: "lr-int-ssbe-vegeta",
    name: "Vegeta Super Saiyan Blue Évolué · ZLR",
    subtitle: "LR 6e Anniv · EZA Tank & Revive",
    rarity: "LR",
    type: "INT",
    alignment: "Super",
    tier: "Z+",
    basePower: 98,
    leaderCategories: ["Representatives of Universe 7", "Powerful Comeback"],
    bonusCategories: ["Pure Saiyans"],
    categories: [
      "Super Heroes",
      "Representatives of Universe 7",
      "Realm of Gods",
      "Pure Saiyans",
      "Power Beyond Super Saiyan",
    ],
    links: [
      "Super Saiyan",
      "Royal Lineage",
      "Prodigies",
      "Godly Power",
      "Prepared for Battle",
      "Tournament of Power",
      "Fierce Battle",
      "Legendary Power",
    ],
    ezaAvailable: true,
    wikiSlug: "vegeta",
  },
  {
    id: "lr-phy-ssj-trio",
    name: "Goku, Gohan & Trunks Super Saiyan",
    subtitle: "LR Dokkan Fest · Support Défense Absolu",
    rarity: "LR",
    type: "PHY",
    alignment: "Super",
    tier: "Z+",
    basePower: 99,
    leaderCategories: ["Movie Heroes", "All-Out Struggle"],
    bonusCategories: ["Pure Saiyans", "Hybrid Saiyans"],
    categories: ["Movie Heroes", "Power Beyond Super Saiyan", "Earth-Bred Fighters", "Kamehameha"],
    links: [
      "Super Saiyan",
      "Golden Warrior",
      "Prepared for Battle",
      "Experienced Fighters",
      "Shocking Speed",
      "Fierce Battle",
      "Legendary Power",
    ],
  },
  {
    id: "lr-str-family-gohan",
    name: "Son Gohan Super Saiyan (Kamehameha Familial)",
    subtitle: "LR Carnival · Standby Nucléaire",
    rarity: "LR",
    type: "STR",
    alignment: "Super",
    tier: "Z+",
    basePower: 98,
    leaderCategories: ["Kamehameha"],
    bonusCategories: ["Movie Heroes", "Earth-Bred Fighters"],
    categories: ["Movie Heroes", "Kamehameha", "Earth-Bred Fighters", "Hybrid Saiyans"],
    links: [
      "Super Saiyan",
      "Golden Warrior",
      "Kamehameha",
      "Prepared for Battle",
      "All in the Family",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "son-gohan",
  },
  {
    id: "lr-phy-gogeta-blue",
    name: "Gogeta Super Saiyan → Blue",
    subtitle: "LR Carnival · 9e Anniversaire",
    rarity: "LR",
    type: "PHY",
    alignment: "Super",
    tier: "Z+",
    basePower: 97,
    leaderCategories: ["Movie Heroes"],
    bonusCategories: ["Fusion", "Super Heroes"],
    categories: [
      "Super Heroes",
      "Movie Heroes",
      "Fusion",
      "Power Beyond Super Saiyan",
      "Realm of Gods",
      "Kamehameha",
    ],
    links: [
      "Super Saiyan",
      "Warrior Gods",
      "Prepared for Battle",
      "Over in a Flash",
      "Fused Fighter",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "gogeta",
  },
  {
    id: "lr-int-gammas",
    name: "Gamma 1 & Gamma 2",
    subtitle: "LR Carnival · Super Héros Support",
    rarity: "LR",
    type: "INT",
    alignment: "Super",
    tier: "Z",
    basePower: 96,
    leaderCategories: ["Super Heroes"],
    bonusCategories: ["Movie Heroes", "Artificial Life Forms"],
    categories: ["Super Heroes", "Movie Heroes", "Artificial Life Forms"],
    links: [
      "Android Assault",
      "Signature Pose",
      "Shocking Speed",
      "Hero of Justice",
      "Infighter",
      "Fierce Battle",
      "Legendary Power",
    ],
  },
  {
    id: "lr-teq-broly-carnival",
    name: "Broly (Base → Super Saiyan Légendaire)",
    subtitle: "LR Carnival · Mur Défensif Tour 1",
    rarity: "LR",
    type: "TEQ",
    alignment: "Extreme",
    tier: "Z+",
    basePower: 99,
    leaderCategories: ["Movie Bosses"],
    bonusCategories: ["Uncontrollable Power", "Pure Saiyans"],
    categories: [
      "Movie Bosses",
      "Uncontrollable Power",
      "Pure Saiyans",
      "Power Beyond Super Saiyan",
    ],
    links: [
      "Saiyan Warrior Race",
      "The Saiyan Lineage",
      "Berserker",
      "Prepared for Battle",
      "Super Saiyan",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "broly",
  },
  {
    id: "lr-int-broly-dfe",
    name: "Broly Super Saiyan Légendaire (Domaine)",
    subtitle: "LR Dokkan Fest · Revive & Support Extrême",
    rarity: "LR",
    type: "INT",
    alignment: "Extreme",
    tier: "Z+",
    basePower: 98,
    leaderCategories: ["Uncontrollable Power", "Movie Bosses"],
    bonusCategories: ["Pure Saiyans"],
    categories: ["Movie Bosses", "Uncontrollable Power", "Pure Saiyans"],
    links: [
      "Super Saiyan",
      "Hardened Grudge",
      "Saiyan Warrior Race",
      "Berserker",
      "Prepared for Battle",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "broly",
  },
  {
    id: "lr-agl-broly-super",
    name: "Broly Super Saiyan (DBS)",
    subtitle: "LR Dokkan Fest · 9e Anniv Domaine",
    rarity: "LR",
    type: "AGL",
    alignment: "Extreme",
    tier: "Z+",
    basePower: 97,
    leaderCategories: ["Super Bosses", "Transformation Boost", "Full Power"],
    bonusCategories: ["Movie Bosses", "Pure Saiyans"],
    categories: [
      "Movie Bosses",
      "Uncontrollable Power",
      "Pure Saiyans",
      "Power Beyond Super Saiyan",
    ],
    links: [
      "Super Saiyan",
      "Saiyan Warrior Race",
      "Prodigies",
      "Berserker",
      "Prepared for Battle",
      "Shocking Speed",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "broly",
  },
  {
    id: "lr-str-cell-max",
    name: "Cell Max",
    subtitle: "LR Carnival · Provocation & Carnage",
    rarity: "LR",
    type: "STR",
    alignment: "Extreme",
    tier: "Z+",
    basePower: 97,
    leaderCategories: ["Artificial Life Forms"],
    bonusCategories: ["Movie Bosses", "Uncontrollable Power"],
    categories: ["Movie Bosses", "Uncontrollable Power", "Artificial Life Forms"],
    links: ["Big Bad Bosses", "Shocking Speed", "Nightmare", "Fierce Battle", "Legendary Power"],
  },
  {
    id: "lr-phy-janemba",
    name: "Super Janemba · ZLR",
    subtitle: "LR EZA · Garde & Rage",
    rarity: "LR",
    type: "PHY",
    alignment: "Extreme",
    tier: "Z",
    basePower: 95,
    leaderCategories: ["Movie Bosses"],
    bonusCategories: ["Uncontrollable Power"],
    categories: ["Movie Bosses", "Uncontrollable Power"],
    links: [
      "Big Bad Bosses",
      "Shocking Speed",
      "Brutal Beatdown",
      "Metamorphosis",
      "Fierce Battle",
      "Legendary Power",
    ],
    ezaAvailable: true,
  },
  {
    id: "lr-teq-broly-z-eza",
    name: "Broly Super Saiyan (Z) · ZLR",
    subtitle: "LR EZA · Dégâts Colossaux",
    rarity: "LR",
    type: "TEQ",
    alignment: "Extreme",
    tier: "Z",
    basePower: 95,
    leaderCategories: ["Resurrected Warriors"],
    bonusCategories: ["Movie Bosses"],
    categories: ["Movie Bosses", "Uncontrollable Power", "Pure Saiyans"],
    links: [
      "Super Saiyan",
      "Saiyan Warrior Race",
      "Prepared for Battle",
      "Berserker",
      "Fierce Battle",
      "Legendary Power",
    ],
    ezaAvailable: true,
    wikiSlug: "broly",
  },
  {
    id: "lr-phy-evoken",
    name: "Goku Blue Kaiō-ken & Vegeta Évolué · ZLR",
    subtitle: "LR EZA · Attaques Additionnelles Infinies",
    rarity: "LR",
    type: "PHY",
    alignment: "Super",
    tier: "Z",
    basePower: 95,
    leaderCategories: ["Joined Forces"],
    bonusCategories: ["Representatives of Universe 7"],
    categories: [
      "Super Heroes",
      "Representatives of Universe 7",
      "Realm of Gods",
      "Pure Saiyans",
      "Power Beyond Super Saiyan",
      "Kamehameha",
    ],
    links: [
      "Super Saiyan",
      "Warrior Gods",
      "Godly Power",
      "Prepared for Battle",
      "Tournament of Power",
      "Fierce Battle",
      "Legendary Power",
    ],
    ezaAvailable: true,
  },
  {
    id: "lr-int-u7-team",
    name: "C-17 (Équipe Univers 7) · ZLR",
    subtitle: "LR EZA · Support Univers 7",
    rarity: "LR",
    type: "INT",
    alignment: "Super",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["Representatives of Universe 7"],
    bonusCategories: ["Super Heroes"],
    categories: ["Super Heroes", "Representatives of Universe 7"],
    links: ["Tournament of Power", "Shocking Speed", "Fierce Battle", "Legendary Power"],
    ezaAvailable: true,
  },
  {
    id: "lr-teq-orange-piccolo",
    name: "Piccolo (Éveil du Potentiel → Orange)",
    subtitle: "LR Dokkan Fest · Forme Géante Tactique",
    rarity: "LR",
    type: "TEQ",
    alignment: "Super",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["Super Heroes", "Battle of Wits"],
    bonusCategories: ["Movie Heroes"],
    categories: ["Super Heroes", "Movie Heroes", "Earth-Bred Fighters"],
    links: ["Brainiacs", "Cold Judgment", "Shocking Speed", "Fierce Battle", "Legendary Power"],
    wikiSlug: "piccolo",
  },
  {
    id: "lr-str-future-gohan",
    name: "Son Gohan (Futur) Super Saiyan",
    subtitle: "LR Carnival · Domaine & Réduction",
    rarity: "LR",
    type: "STR",
    alignment: "Super",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["Future Saga"],
    bonusCategories: ["Earth-Bred Fighters"],
    categories: ["Future Saga", "Earth-Bred Fighters", "Kamehameha"],
    links: [
      "Super Saiyan",
      "Golden Warrior",
      "Prepared for Battle",
      "Kamehameha",
      "Fierce Battle",
      "Legendary Power",
    ],
  },
  {
    id: "lr-teq-fusion-zamasu",
    name: "Zamasu Fusionné",
    subtitle: "LR Dokkan Fest · Domaine Infini",
    rarity: "LR",
    type: "TEQ",
    alignment: "Extreme",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["Realm of Gods", "Future Saga", "Worldwide Chaos"],
    bonusCategories: ["Potara"],
    categories: ["Realm of Gods", "Future Saga", "Potara", "Uncontrollable Power"],
    links: [
      "Godly Power",
      "Big Bad Bosses",
      "Fused Fighter",
      "Nightmare",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "zamasu",
  },
  {
    id: "lr-agl-vegito-blue",
    name: "Goku & Vegeta Blue → Vegetto Blue",
    subtitle: "LR Dokkan Fest · Leader Universel Super",
    rarity: "LR",
    type: "AGL",
    alignment: "Super",
    tier: "S+",
    basePower: 92,
    leaderCategories: ["Future Saga", "Realm of Gods", "Power Beyond Super Saiyan"],
    bonusCategories: ["Potara", "Pure Saiyans"],
    categories: [
      "Super Heroes",
      "Future Saga",
      "Realm of Gods",
      "Potara",
      "Pure Saiyans",
      "Power Beyond Super Saiyan",
      "Kamehameha",
    ],
    links: [
      "Super Saiyan",
      "Warrior Gods",
      "Godly Power",
      "Prepared for Battle",
      "Over in a Flash",
      "Fused Fighter",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "vegetto",
  },
  {
    id: "lr-str-super-vegito-eza",
    name: "Goku & Vegeta → Super Vegetto · ZLR",
    subtitle: "LR EZA · Contre-Attaques & Détecteur",
    rarity: "LR",
    type: "STR",
    alignment: "Super",
    tier: "Z",
    basePower: 95,
    leaderCategories: ["Majin Buu Saga", "Potara"],
    bonusCategories: ["Kamehameha"],
    categories: ["Majin Buu Saga", "Potara", "Pure Saiyans", "Kamehameha"],
    links: [
      "Super Saiyan",
      "Prepared for Battle",
      "Fused Fighter",
      "Kamehameha",
      "Fierce Battle",
      "Legendary Power",
    ],
    ezaAvailable: true,
    wikiSlug: "vegetto",
  },
  {
    id: "lr-phy-buutenks-eza",
    name: "Boo (Gotenks) → Boo (Gohan) · ZLR",
    subtitle: "LR EZA · Régénération & Stack Infini",
    rarity: "LR",
    type: "PHY",
    alignment: "Extreme",
    tier: "Z",
    basePower: 96,
    leaderCategories: ["Majin Power", "Power Absorption"],
    bonusCategories: ["Majin Buu Saga"],
    categories: ["Majin Buu Saga", "Uncontrollable Power", "Artificial Life Forms", "Kamehameha"],
    links: [
      "Majin",
      "Big Bad Bosses",
      "Metamorphosis",
      "Shocking Speed",
      "Fierce Battle",
      "Legendary Power",
    ],
    ezaAvailable: true,
    wikiSlug: "majin-buu",
  },
  {
    id: "lr-agl-ult-gohan-buu",
    name: "Son Gohan Ultime (Saga Boo)",
    subtitle: "LR · Frappeur Majin Buu Saga",
    rarity: "LR",
    type: "AGL",
    alignment: "Super",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["Majin Buu Saga"],
    bonusCategories: ["Earth-Bred Fighters"],
    categories: ["Majin Buu Saga", "Earth-Bred Fighters", "Kamehameha"],
    links: ["Shocking Speed", "All in the Family", "Infighter", "Fierce Battle", "Legendary Power"],
    wikiSlug: "son-gohan",
  },
  {
    id: "lr-str-bulma",
    name: "Bulma (Enfant)",
    subtitle: "LR Carnival · Support Universel & Soin",
    rarity: "LR",
    type: "STR",
    alignment: "Super",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["DB Saga"],
    bonusCategories: ["Earth-Bred Fighters"],
    categories: ["Earth-Bred Fighters"],
    links: [
      "The Incredible Adventure",
      "Guidance of the Dragon Balls",
      "Solid Support",
      "Legendary Power",
    ],
    wikiSlug: "bulma",
  },
  {
    id: "lr-str-cooler",
    name: "Cooler (Forme Finale)",
    subtitle: "LR Dokkan Fest · Lignée Diabolique",
    rarity: "LR",
    type: "STR",
    alignment: "Extreme",
    tier: "S+",
    basePower: 91,
    leaderCategories: ["Wicked Bloodline", "Movie Bosses"],
    bonusCategories: ["Transformation Boost"],
    categories: ["Wicked Bloodline", "Movie Bosses"],
    links: [
      "Strongest Clan in Space",
      "Thirst for Conquest",
      "Big Bad Bosses",
      "Metamorphosis",
      "Fierce Battle",
      "Legendary Power",
    ],
  },
  {
    id: "lr-agl-golden-frieza",
    name: "Golden Freezer (LR)",
    subtitle: "LR · Réduction 90 % Tour 1",
    rarity: "LR",
    type: "AGL",
    alignment: "Extreme",
    tier: "S+",
    basePower: 92,
    leaderCategories: ["Wicked Bloodline"],
    bonusCategories: ["Movie Bosses"],
    categories: ["Wicked Bloodline", "Movie Bosses"],
    links: [
      "Strongest Clan in Space",
      "Universe's Most Malevolent",
      "Prodigies",
      "Shocking Speed",
      "Fierce Battle",
      "Legendary Power",
    ],
    wikiSlug: "freezer",
  },
  {
    id: "tur-teq-vegeta-saiyan",
    name: "Vegeta → Super Saiyan (Saiyan Day)",
    subtitle: "TUR Dokkan Fest · Garde & Stack DEF",
    rarity: "TUR",
    type: "TEQ",
    alignment: "Super",
    tier: "Z+",
    basePower: 96,
    leaderCategories: ["Pure Saiyans", "Super Saiyans"],
    bonusCategories: ["Power Beyond Super Saiyan"],
    categories: ["Pure Saiyans", "Power Beyond Super Saiyan"],
    links: ["Super Saiyan", "Royal Lineage", "Prepared for Battle", "Prodigies", "Fierce Battle"],
    wikiSlug: "vegeta",
  },
  {
    id: "tur-agl-ssj3-goku",
    name: "Son Goku Super Saiyan 3 (Ange)",
    subtitle: "TUR Dokkan Fest · Tank Majin Buu Saga",
    rarity: "TUR",
    type: "AGL",
    alignment: "Super",
    tier: "Z+",
    basePower: 96,
    leaderCategories: ["Majin Buu Saga", "Otherworld Warriors"],
    bonusCategories: ["Power Beyond Super Saiyan", "Pure Saiyans"],
    categories: [
      "Majin Buu Saga",
      "Pure Saiyans",
      "Power Beyond Super Saiyan",
      "Earth-Bred Fighters",
      "Kamehameha",
    ],
    links: ["Super Saiyan", "Golden Warrior", "Over in a Flash", "Kamehameha", "Fierce Battle"],
    wikiSlug: "son-goku",
  },
  {
    id: "tur-int-fat-buu",
    name: "Majin Boo (Bon)",
    subtitle: "TUR Dokkan Fest · Revive & Tour Gratuit",
    rarity: "TUR",
    type: "INT",
    alignment: "Extreme",
    tier: "Z+",
    basePower: 96,
    leaderCategories: ["Majin Buu Saga", "Majin Power"],
    bonusCategories: ["Artificial Life Forms", "Uncontrollable Power"],
    categories: ["Majin Buu Saga", "Uncontrollable Power", "Artificial Life Forms"],
    links: ["Majin", "Infinite Regeneration", "Revival", "Fierce Battle"],
    wikiSlug: "majin-buu",
  },
  {
    id: "tur-phy-kid-buu-seza",
    name: "Boo (Pur) · Super EZA",
    subtitle: "TUR SEZA · Support +70 % ATK/DEF",
    rarity: "TUR",
    type: "PHY",
    alignment: "Extreme",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["Majin Buu Saga"],
    bonusCategories: ["Uncontrollable Power"],
    categories: ["Majin Buu Saga", "Uncontrollable Power", "Artificial Life Forms"],
    links: ["Majin", "Big Bad Bosses", "Infinite Regeneration", "Fierce Battle"],
    ezaAvailable: true,
    sezaAvailable: true,
    wikiSlug: "majin-buu",
  },
  {
    id: "tur-teq-ssj3-gotenks-seza",
    name: "Gotenks Super Saiyan 3 · Super EZA",
    subtitle: "TUR SEZA · Esquive & Critiques",
    rarity: "TUR",
    type: "TEQ",
    alignment: "Super",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["Fusion"],
    bonusCategories: ["Majin Buu Saga"],
    categories: ["Fusion", "Majin Buu Saga", "Power Beyond Super Saiyan", "Earth-Bred Fighters"],
    links: ["Super Saiyan", "Fused Fighter", "Over in a Flash", "Fierce Battle"],
    ezaAvailable: true,
    sezaAvailable: true,
    wikiSlug: "gotenks",
  },
  {
    id: "tur-str-broly-seza",
    name: "Broly Super Saiyan Légendaire · Super EZA",
    subtitle: "TUR SEZA · Support Movie Bosses",
    rarity: "TUR",
    type: "STR",
    alignment: "Extreme",
    tier: "Z",
    basePower: 94,
    leaderCategories: ["Movie Bosses"],
    bonusCategories: ["Uncontrollable Power"],
    categories: ["Movie Bosses", "Uncontrollable Power", "Pure Saiyans"],
    links: ["Super Saiyan", "Saiyan Warrior Race", "Berserker", "Fierce Battle"],
    ezaAvailable: true,
    sezaAvailable: true,
    wikiSlug: "broly",
  },
  {
    id: "tur-teq-wt-goku",
    name: "Son Goku (23e Tenkaichi Budōkai)",
    subtitle: "TUR Dokkan Fest · Leader Earth-Bred",
    rarity: "TUR",
    type: "TEQ",
    alignment: "Super",
    tier: "S+",
    basePower: 92,
    leaderCategories: ["Earth-Bred Fighters", "Powerful Comeback"],
    bonusCategories: ["Pure Saiyans"],
    categories: ["Earth-Bred Fighters", "Pure Saiyans", "Kamehameha"],
    links: [
      "All in the Family",
      "Kamehameha",
      "Shocking Speed",
      "Prepared for Battle",
      "Fierce Battle",
    ],
    wikiSlug: "son-goku",
  },
];

export const DOKKAN_UNIT_MAP: Record<string, DokkanUnit> = Object.fromEntries(
  DOKKAN_ROSTER.map((u) => [u.id, u]),
);

export function sharedLinksBetween(a: DokkanUnit, b: DokkanUnit): string[] {
  if (a.id === b.id) return [];
  const setB = new Set(b.links);
  return a.links.filter((l) => setB.has(l));
}

export function leaderBoostPct(leader: DokkanUnit, unit: DokkanUnit): 200 | 170 | 0 {
  const hasBase = leader.leaderCategories.some((c) => unit.categories.includes(c));
  if (!hasBase) return 0;
  const hasBonus = leader.bonusCategories.some((c) => unit.categories.includes(c));
  return hasBonus ? 200 : 170;
}

export interface DokkanComputedStats {
  hp: number;
  atk: number;
  def: number;
  crit: number;
  aa: number;
  dodge: number;
  power: number;
}

export function computeDokkanUnitStats(
  unit: DokkanUnit,
  entry?: DokkanOwnedEntry,
  leaderPct: 0 | 170 | 200 = 200,
  supportMemory?: DokkanSupportMemoryDef | null,
): DokkanComputedStats {
  const dupe = entry?.dupePct ?? 55;
  const dupeAdd =
    dupe === 100 ? 5000 : dupe === 90 ? 4100 : dupe === 79 ? 3300 : dupe === 69 ? 2500 : 2000;
  const rarityBase = unit.rarity === "LR" ? 1.18 : 0.94;
  const pScale = 0.72 + (unit.basePower / 100) * 0.36;

  let hp = Math.round(14800 * rarityBase * pScale + dupeAdd);
  let atk = Math.round(15600 * rarityBase * pScale + dupeAdd);
  let def = Math.round(9800 * rarityBase * pScale + Math.round(dupeAdd * 0.85));

  if ((unit.ezaAvailable || unit.sezaAvailable) && entry?.eza) {
    hp = Math.round(hp * 1.12);
    atk = Math.round(atk * 1.15);
    def = Math.round(def * 1.18);
  }
  if (unit.sezaAvailable && entry?.seza) {
    atk = Math.round(atk * 1.12);
    def = Math.round(def * 1.15);
  }

  let crit = dupe >= 79 ? 11 : dupe >= 69 ? 6 : 5;
  let aa = dupe >= 90 ? 14 : dupe >= 69 ? 9 : 5;
  let dodge = dupe === 100 ? 5 : 3;

  const orbs = entry?.skillOrbs;
  for (const orbId of [orbs?.bronze, orbs?.silver, orbs?.gold]) {
    if (!orbId) continue;
    const defOrb = DOKKAN_SKILL_ORB_MAP[orbId];
    if (!defOrb) continue;
    hp += defOrb.hp;
    atk += defOrb.atk;
    def += defOrb.def;
    crit += defOrb.crit;
    aa += defOrb.aa;
    dodge += defOrb.dodge;
  }

  // Link levels (LL 1..10) add up to +18% effective ATK/DEF
  const ll = Math.max(1, Math.min(10, entry?.linkLevel ?? 5));
  const llMult = 1 + (ll - 1) * 0.02;

  // Double Leader Skill multiplier (e.g. 200% x 2 = +400% -> x5.0)
  const leadMult = 1 + (leaderPct * 2) / 100;

  // Support memory bonus if matching category or ALL
  const memApplies =
    supportMemory &&
    (supportMemory.targetCategory === "ALL" ||
      unit.categories.includes(supportMemory.targetCategory));
  const memHpMult = memApplies ? 1 + supportMemory.hpPct / 100 : 1;
  const memAtkMult = memApplies ? 1 + supportMemory.atkPct / 100 : 1;
  const memDefMult = memApplies ? 1 + supportMemory.defPct / 100 : 1;

  const finalHp = Math.round(hp * leadMult * memHpMult);
  const finalAtk = Math.round(atk * leadMult * llMult * memAtkMult);
  const finalDef = Math.round(def * leadMult * llMult * memDefMult);
  const power = Math.round(
    (finalHp * 0.12 + finalAtk * 0.48 + finalDef * 0.4) / 1000 + (crit + aa + dodge) * 1.5,
  );

  return { hp: finalHp, atk: finalAtk, def: finalDef, crit, aa, dodge, power };
}

export function effectiveDokkanPower(unit: DokkanUnit, entry?: DokkanOwnedEntry): number {
  const dupe = entry?.dupePct ?? 55;
  const dupeMult =
    dupe === 100 ? 1.28 : dupe === 90 ? 1.22 : dupe === 79 ? 1.16 : dupe === 69 ? 1.09 : 1.0;
  const ezaBonus = (unit.ezaAvailable || unit.sezaAvailable) && entry?.eza ? 6 : 0;
  const sezaBonus = unit.sezaAvailable && entry?.seza ? 5 : 0;
  const llBonus = ((entry?.linkLevel ?? 5) - 1) * 0.7;
  const orbs = entry?.skillOrbs;
  const orbBonus = (orbs?.bronze ? 1.5 : 0) + (orbs?.silver ? 2.5 : 0) + (orbs?.gold ? 3.5 : 0);
  return Math.round(unit.basePower * dupeMult + ezaBonus + sezaBonus + llBonus + orbBonus);
}

export interface DokkanRotationPlan {
  rotation1: [DokkanUnit, DokkanUnit];
  rot1Links: string[];
  rotation2: [DokkanUnit, DokkanUnit];
  rot2Links: string[];
  floaters: DokkanUnit[];
}

export interface DokkanTeamAnalysis {
  leader: DokkanUnit | null;
  covered200: number;
  covered170: number;
  uncovered: DokkanUnit[];
  avgLinksPerPair: number;
  typeCounts: Record<DokkanType, number>;
  rotations: DokkanRotationPlan | null;
  totalTeamHp: number;
  avgUnitAtk: number;
  avgUnitDef: number;
  supportMemory: DokkanSupportMemoryDef | null;
  totalScore: number;
  warnings: string[];
  strengths: string[];
}

export function analyzeDokkanTeam(
  slotIds: (string | null)[],
  owned: Record<string, DokkanOwnedEntry>,
  unitLookup?: Record<string, DokkanUnit>,
  supportMemoryId?: string | null,
): DokkanTeamAnalysis {
  const map = unitLookup ?? DOKKAN_UNIT_MAP;
  const units = slotIds.map((id) => (id ? (map[id] ?? null) : null));
  const present = units.filter((u): u is DokkanUnit => u !== null);
  const leader = units[0];
  const supportMemory = supportMemoryId
    ? (DOKKAN_SUPPORT_MEMORY_MAP[supportMemoryId] ?? null)
    : null;

  const typeCounts: Record<DokkanType, number> = { AGL: 0, TEQ: 0, INT: 0, STR: 0, PHY: 0 };
  for (const u of present) typeCounts[u.type] += 1;

  if (!leader || present.length === 0) {
    return {
      leader: null,
      covered200: 0,
      covered170: 0,
      uncovered: [],
      avgLinksPerPair: 0,
      typeCounts,
      rotations: null,
      totalTeamHp: 0,
      avgUnitAtk: 0,
      avgUnitDef: 0,
      supportMemory,
      totalScore: 0,
      warnings: ["Place un Leader en Emplacement #1 pour activer l'aptitude leader."],
      strengths: [],
    };
  }

  let covered200 = 0;
  let covered170 = 0;
  const uncovered: DokkanUnit[] = [];
  let totalTeamHp = 0;
  let totalAtk = 0;
  let totalDef = 0;

  for (const u of present) {
    const pct = leaderBoostPct(leader, u);
    if (pct === 200) covered200++;
    else if (pct === 170) covered170++;
    else uncovered.push(u);

    const stats = computeDokkanUnitStats(u, owned[u.id], pct, supportMemory);
    totalTeamHp += stats.hp;
    totalAtk += stats.atk;
    totalDef += stats.def;
  }
  // Friend Leader also contributes HP to the team pool (7th member)
  const friendStats = computeDokkanUnitStats(leader, owned[leader.id], 200, supportMemory);
  totalTeamHp += friendStats.hp;

  const avgUnitAtk = Math.round(totalAtk / Math.max(1, present.length));
  const avgUnitDef = Math.round(totalDef / Math.max(1, present.length));

  // Pairwise link score
  let pairCount = 0;
  let linkSum = 0;
  for (let i = 0; i < present.length; i++) {
    for (let j = i + 1; j < present.length; j++) {
      pairCount++;
      linkSum += sharedLinksBetween(present[i]!, present[j]!).length;
    }
  }
  const avgLinksPerPair = pairCount > 0 ? Math.round((linkSum / pairCount) * 10) / 10 : 0;

  // Build optimal 2 rotations if >= 4 units
  let rotations: DokkanRotationPlan | null = null;
  if (present.length >= 4) {
    const remaining = [...present];
    let bestP1: [DokkanUnit, DokkanUnit] = [remaining[0]!, remaining[1]!];
    let bestP1Links = sharedLinksBetween(bestP1[0], bestP1[1]);
    for (let i = 0; i < remaining.length; i++) {
      for (let j = i + 1; j < remaining.length; j++) {
        const l = sharedLinksBetween(remaining[i]!, remaining[j]!);
        if (l.length > bestP1Links.length) {
          bestP1 = [remaining[i]!, remaining[j]!];
          bestP1Links = l;
        }
      }
    }
    const rest2 = remaining.filter((u) => u.id !== bestP1[0].id && u.id !== bestP1[1].id);
    let bestP2: [DokkanUnit, DokkanUnit] = [rest2[0]!, rest2[1]!];
    let bestP2Links = sharedLinksBetween(bestP2[0], bestP2[1]);
    for (let i = 0; i < rest2.length; i++) {
      for (let j = i + 1; j < rest2.length; j++) {
        const l = sharedLinksBetween(rest2[i]!, rest2[j]!);
        if (l.length > bestP2Links.length) {
          bestP2 = [rest2[i]!, rest2[j]!];
          bestP2Links = l;
        }
      }
    }
    const floaters = rest2.filter((u) => u.id !== bestP2[0].id && u.id !== bestP2[1].id);
    rotations = {
      rotation1: bestP1,
      rot1Links: bestP1Links,
      rotation2: bestP2,
      rot2Links: bestP2Links,
      floaters,
    };
  }

  const warnings: string[] = [];
  const strengths: string[] = [];
  if (uncovered.length > 0) {
    warnings.push(
      `${uncovered.length} unité${uncovered.length > 1 ? "s" : ""} hors Leader Skill : ${uncovered.map((u) => u.name).join(", ")}.`,
    );
  } else if (present.length === 6) {
    strengths.push(
      `100 % de l'équipe sous Leader Skill (${covered200} à 200 %, ${covered170} à 170 %).`,
    );
  }
  if (rotations && rotations.rot1Links.length >= 4) {
    strengths.push(
      `Rotation 1 explosive : ${rotations.rotation1[0].name} + ${rotations.rotation1[1].name} (${rotations.rot1Links.length} liens communs).`,
    );
  }
  if (avgLinksPerPair >= 3.0) {
    strengths.push(`Excellente fluidité de liens (${avgLinksPerPair} liens/duo en moyenne).`);
  }
  if (supportMemory) {
    strengths.push(`Mémoire de Soutien active : ${supportMemory.name}.`);
  }

  const avgPower =
    present.reduce((acc, u) => acc + effectiveDokkanPower(u, owned[u.id]), 0) /
    Math.max(1, present.length);
  const totalScore = Math.round(
    avgPower * 4.5 +
      covered200 * 55 +
      covered170 * 35 -
      uncovered.length * 140 +
      avgLinksPerPair * 45 +
      (supportMemory ? 35 : 0) +
      (rotations ? (rotations.rot1Links.length + rotations.rot2Links.length) * 18 : 0),
  );

  return {
    leader,
    covered200,
    covered170,
    uncovered,
    avgLinksPerPair,
    typeCounts,
    rotations,
    totalTeamHp,
    avgUnitAtk,
    avgUnitDef,
    supportMemory,
    totalScore,
    warnings,
    strengths,
  };
}

export type DokkanOptimizerMode = "best_200" | "links" | "super" | "extreme" | "leader";

export function recommendSupportMemory(units: DokkanUnit[]): DokkanSupportMemoryDef {
  let best = DOKKAN_SUPPORT_MEMORIES[DOKKAN_SUPPORT_MEMORIES.length - 1]!;
  let bestCount = 0;
  for (const m of DOKKAN_SUPPORT_MEMORIES) {
    if (m.targetCategory === "ALL") continue;
    const count = units.filter((u) => u.categories.includes(m.targetCategory)).length;
    if (count > bestCount && count >= 4) {
      bestCount = count;
      best = m;
    }
  }
  return best;
}

export function optimizeDokkanTeam(
  owned: Record<string, DokkanOwnedEntry>,
  mode: DokkanOptimizerMode,
  forcedLeaderId?: string | null,
  roster?: readonly DokkanUnit[],
): {
  slotIds: string[];
  recommendedMemoryId: string;
  analysis: DokkanTeamAnalysis;
  reasons: string[];
  usedFullRosterFallback: boolean;
} {
  const fullRoster = roster && roster.length > 0 ? roster : DOKKAN_ROSTER;
  const unitMap: Record<string, DokkanUnit> = Object.fromEntries(fullRoster.map((u) => [u.id, u]));

  const ownedUnits = fullRoster.filter((u) => Boolean(owned[u.id]));
  const usedFullRosterFallback = ownedUnits.length < 6;
  const basePool = usedFullRosterFallback ? [...fullRoster].slice(0, 60) : ownedUnits;
  const pool =
    mode === "super"
      ? basePool.filter((u) => u.alignment === "Super")
      : mode === "extreme"
        ? basePool.filter((u) => u.alignment === "Extreme")
        : basePool;
  const effectivePool = pool.length >= 6 ? pool : basePool;

  // Cap leader search to top 35 strongest candidates for instant execution even with 600+ box units
  const candidateLeaders =
    mode === "leader" && forcedLeaderId && unitMap[forcedLeaderId]
      ? [unitMap[forcedLeaderId]!]
      : [...effectivePool]
          .sort(
            (a, b) => effectiveDokkanPower(b, owned[b.id]) - effectiveDokkanPower(a, owned[a.id]),
          )
          .slice(0, 35);

  let bestSlots = effectivePool.slice(0, 6).map((u) => u.id);
  let bestObj = -1e9;
  let bestMem = recommendSupportMemory(effectivePool.slice(0, 6));
  let bestAnalysis = analyzeDokkanTeam(bestSlots, owned, unitMap, bestMem.id);

  for (const leader of candidateLeaders) {
    const eligible = effectivePool
      .filter((u) => u.id !== leader.id)
      .map((u) => {
        const boost = leaderBoostPct(leader, u);
        const linkWithLead = sharedLinksBetween(leader, u).length;
        const pwr = effectiveDokkanPower(u, owned[u.id]);
        const score =
          boost * (mode === "best_200" ? 2.6 : 1.8) +
          pwr * 2.2 +
          linkWithLead * (mode === "links" ? 45 : 22);
        return { u, boost, score };
      })
      .sort((a, b) => b.score - a.score);

    const picked = [leader, ...eligible.slice(0, 5).map((x) => x.u)];
    if (picked.length < 6) continue;
    const slots = picked.map((u) => u.id);
    const mem = recommendSupportMemory(picked);
    const analysis = analyzeDokkanTeam(slots, owned, unitMap, mem.id);
    const obj =
      mode === "links" ? analysis.totalScore + analysis.avgLinksPerPair * 90 : analysis.totalScore;
    if (obj > bestObj) {
      bestObj = obj;
      bestSlots = slots;
      bestMem = mem;
      bestAnalysis = analysis;
    }
  }

  const lead = unitMap[bestSlots[0]!] ?? fullRoster[0]!;
  const reasons: string[] = [
    `Leader optimal : ${lead.name} (${lead.rarity} ${DOKKAN_TYPES[lead.type].label}) — couvre ${bestAnalysis.covered200} unités à 200 % et ${bestAnalysis.covered170} à 170 %.`,
    `Ami Leader recommandé : un second ${lead.name} · PV totaux estimés : ${bestAnalysis.totalTeamHp.toLocaleString("fr-FR")}.`,
    `Mémoire de Soutien conseillée : ${bestMem.name} (${bestMem.description})`,
    ...bestAnalysis.strengths.slice(0, 2),
  ];

  return {
    slotIds: bestSlots,
    recommendedMemoryId: bestMem.id,
    analysis: bestAnalysis,
    reasons,
    usedFullRosterFallback,
  };
}
