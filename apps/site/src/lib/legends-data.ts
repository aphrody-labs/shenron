// SPDX-License-Identifier: Apache-2.0
/**
 * Dragon Ball Legends — Curated Roster, Box State, Team Builder & AI Optimizer.
 * Pure client/server module (zero DB imports).
 */

export type LegendsRarity = "ULTRA" | "LL" | "SP";
export type LegendsElement = "RED" | "YEL" | "PUR" | "GRN" | "BLU";
export type LegendsRole = "Melee" | "Ranged" | "Defense" | "Support";
export type LegendsTier = "Z+" | "Z" | "S+" | "S" | "A";

export interface LegendsUnit {
  id: string;
  name: string;
  subtitle: string;
  rarity: LegendsRarity;
  element: LegendsElement;
  role: LegendsRole;
  tier: LegendsTier;
  basePower: number;
  tags: readonly string[];
  zAbilityTags: readonly string[];
  zAbilityBasePct: number;
  zenkaiEligible?: boolean;
  zenkaiBuffElement?: LegendsElement;
  zenkaiBuffTag?: string;
  wikiSlug?: string;
}

export interface LegendsOwnedEntry {
  stars: number; // 1..14 (1-7 yellow, 8-14 red)
  zenkai: number; // 0..7
  artsBoost?: boolean;
}

export interface LegendsSavedTeam {
  id: string;
  name: string;
  slotIds: (string | null)[]; // length 6: [leader, core2, core3, bench1, bench2, bench3]
  updatedAt: number;
}

export interface LegendsBoxState {
  owned: Record<string, LegendsOwnedEntry>;
  teams: LegendsSavedTeam[];
}

export const LEGENDS_ELEMENTS: Record<
  LegendsElement,
  { label: string; color: string; bg: string; border: string; beats: LegendsElement }
> = {
  RED: {
    label: "RED",
    color: "#f87171",
    bg: "rgba(239, 68, 68, 0.16)",
    border: "rgba(248, 113, 113, 0.55)",
    beats: "YEL",
  },
  YEL: {
    label: "YEL",
    color: "#facc15",
    bg: "rgba(234, 179, 8, 0.16)",
    border: "rgba(250, 204, 21, 0.55)",
    beats: "PUR",
  },
  PUR: {
    label: "PUR",
    color: "#c084fc",
    bg: "rgba(168, 85, 247, 0.16)",
    border: "rgba(192, 132, 252, 0.55)",
    beats: "GRN",
  },
  GRN: {
    label: "GRN",
    color: "#4ade80",
    bg: "rgba(34, 197, 94, 0.16)",
    border: "rgba(74, 222, 128, 0.55)",
    beats: "BLU",
  },
  BLU: {
    label: "BLU",
    color: "#60a5fa",
    bg: "rgba(59, 130, 246, 0.16)",
    border: "rgba(96, 165, 250, 0.55)",
    beats: "RED",
  },
};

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
] as const;

export const LEGENDS_ROSTER: readonly LegendsUnit[] = [
  // ULTRA
  {
    id: "ul-ssj4-gogeta",
    name: "Gogeta Super Saiyan 4",
    subtitle: "ULTRA · Guerrier Ultime",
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

  // LEGENDS LIMITED (LL)
  {
    id: "ll-fusing-vegito",
    name: "Goku & Vegeta → Super Vegetto",
    subtitle: "LL · Fusion Potara en Combat",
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
    rarity: "LL",
    element: "GRN",
    role: "Defense",
    tier: "S+",
    basePower: 91,
    tags: ["Regeneration", "Movies"],
    zAbilityTags: ["Movies", "Regeneration"],
    zAbilityBasePct: 34,
    wikiSlug: "piccolo",
  },
  {
    id: "ll-broly-red",
    name: "Broly Super Saiyan (Z)",
    subtitle: "LL · Colère Légendaire",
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
    id: "ll-nappa-vegeta",
    name: "Nappa (Renaissance Vegeta)",
    subtitle: "LL · Invasion Saiyan",
    rarity: "LL",
    element: "PUR",
    role: "Melee",
    tier: "S+",
    basePower: 92,
    tags: ["Saiyan", "Powerful Opponent", "Vegeta Clan"],
    zAbilityTags: ["Saiyan", "Powerful Opponent", "Vegeta Clan"],
    zAbilityBasePct: 34,
  },
  {
    id: "ll-zamasu-cmz",
    name: "Zamasu Fusionné (Corrompu)",
    subtitle: "LL · Zenkai · Colère Divine",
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

  // SPARKING & ZENKAI BENCH STAPLES
  {
    id: "sp-evil-buu",
    name: "Boo (Mal incarné)",
    subtitle: "SP · Soutien Régénération",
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
    id: "sp-rage-shenron",
    name: "Suu / San Shenron (Rage)",
    subtitle: "SP · Paralysie Électrique",
    rarity: "SP",
    element: "YEL",
    role: "Defense",
    tier: "S+",
    basePower: 90,
    tags: ["GT", "Regeneration", "Powerful Opponent"],
    zAbilityTags: ["GT", "Regeneration"],
    zAbilityBasePct: 32,
  },
  {
    id: "sp-pan-red",
    name: "Pan (Super Hero)",
    subtitle: "SP · Support PV & Ki",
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
    subtitle: "SP/LL · Banc Zenkai PUR Saiyan & PV",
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

/** Star multiplier reflecting DBL breakpoints (6★ Z-Ability III, 9★ stat jump, 14★ max). */
export function starMultiplier(stars: number): number {
  const s = Math.max(1, Math.min(14, Math.round(stars)));
  if (s >= 14) return 1.38;
  if (s >= 11) return 1.3;
  if (s >= 9) return 1.24;
  if (s >= 7) return 1.16;
  if (s >= 6) return 1.12;
  if (s >= 5) return 1.06;
  if (s >= 3) return 1.0;
  return 0.92;
}

export function effectiveLegendsPower(unit: LegendsUnit, entry?: LegendsOwnedEntry): number {
  const stars = entry?.stars ?? (unit.rarity === "ULTRA" ? 5 : 6);
  const zenkai = unit.zenkaiEligible ? (entry?.zenkai ?? 0) : 0;
  const arts = entry?.artsBoost ? 4 : 0;
  return Math.round(unit.basePower * starMultiplier(stars) + zenkai * 1.9 + arts);
}

export interface LegendsTeamAnalysis {
  abilityBonusPct: number;
  zenkaiBuffCount: number;
  elementCounts: Record<LegendsElement, number>;
  dominantTag: string | null;
  corePower: number;
  totalScore: number;
  warnings: string[];
  strengths: string[];
}

export function analyzeLegendsTeam(
  slotIds: (string | null)[],
  owned: Record<string, LegendsOwnedEntry>,
): LegendsTeamAnalysis {
  const units = slotIds.map((id) => (id ? (LEGENDS_UNIT_MAP[id] ?? null) : null));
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
      corePower: 0,
      totalScore: 0,
      warnings: ["Ajoute jusqu'à 6 personnages (1 Leader + 2 Core + 3 Banc)."],
      strengths: [],
    };
  }

  // Official Leader Slot rule: index 0 gives its Z-ability to all 5 allies and receives all 5 Z-abilities.
  let zBonus = 0;
  let zenkaiBuffCount = 0;
  const tagFreq = new Map<string, number>();

  for (const u of present) {
    for (const tag of u.tags) tagFreq.set(tag, (tagFreq.get(tag) ?? 0) + 1);
  }

  let dominantTag: string | null = null;
  let maxTagCount = 0;
  for (const [tag, count] of tagFreq.entries()) {
    if (count > maxTagCount) {
      maxTagCount = count;
      dominantTag = tag;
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
      if (leaderBypass || tagMatch) {
        zBonus += zPct * 2.15;
      }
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
  const corePower = Math.round(
    coreUnits.reduce((sum, u) => sum + effectiveLegendsPower(u, owned[u.id]), 0) /
      Math.max(1, coreUnits.length),
  );
  const distinctCoreElements = new Set(coreUnits.map((u) => u.element)).size;

  const warnings: string[] = [];
  const strengths: string[] = [];
  if (units[0] && units[0].rarity === "ULTRA") {
    strengths.push(`Leader ULTRA (${units[0].name}) : Ultra Ability 100 % active.`);
  }
  if (distinctCoreElements >= 3) {
    strengths.push("Couverture tricolore complète sur le trio principal (Core).");
  } else if (coreUnits.length === 3) {
    warnings.push("Deux unités Core partagent la même couleur : attention aux contre-couleurs.");
  }
  if (zenkaiBuffCount > 0) {
    strengths.push(
      `${zenkaiBuffCount} buff${zenkaiBuffCount > 1 ? "s" : ""} Zenkai actif${zenkaiBuffCount > 1 ? "s" : ""} sur l'équipe.`,
    );
  }
  if (dominantTag && maxTagCount >= 4) {
    strengths.push(`Synergie majeure autour du tag « ${dominantTag} » (${maxTagCount}/6).`);
  }

  const abilityBonusPct = Math.round(zBonus);
  const totalScore = Math.round(
    corePower * 4.2 + abilityBonusPct * 0.14 + distinctCoreElements * 35 + zenkaiBuffCount * 28,
  );

  return {
    abilityBonusPct,
    zenkaiBuffCount,
    elementCounts,
    dominantTag,
    corePower,
    totalScore,
    warnings,
    strengths,
  };
}

export type LegendsOptimizerMode = "balanced" | "synergy" | "zenkai" | "leader";

export interface LegendsOptimizeResult {
  slotIds: string[];
  analysis: LegendsTeamAnalysis;
  reasons: string[];
  usedFullRosterFallback: boolean;
}

/**
 * Deterministic AI Team Optimizer for Dragon Ball Legends.
 * Evaluates owned box (with exact stars + Zenkai) and builds the optimal 1 Leader + 2 Core + 3 Bench team.
 */
export function optimizeLegendsTeam(
  owned: Record<string, LegendsOwnedEntry>,
  mode: LegendsOptimizerMode,
  forcedLeaderId?: string | null,
): LegendsOptimizeResult {
  const ownedUnits = LEGENDS_ROSTER.filter((u) => Boolean(owned[u.id]));
  const usedFullRosterFallback = ownedUnits.length < 6;
  const pool = usedFullRosterFallback ? [...LEGENDS_ROSTER] : ownedUnits;

  const rankedPool = [...pool].sort(
    (a, b) => effectiveLegendsPower(b, owned[b.id]) - effectiveLegendsPower(a, owned[a.id]),
  );

  // Pick candidate dominant tags present in pool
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
  let bestAnalysis = analyzeLegendsTeam(bestSlots, owned);

  const leadersToTry: LegendsUnit[] =
    mode === "leader" && forcedLeaderId && LEGENDS_UNIT_MAP[forcedLeaderId]
      ? [LEGENDS_UNIT_MAP[forcedLeaderId]!]
      : rankedPool.slice(0, 5);

  for (const leader of leadersToTry) {
    for (const focusTag of candidateTags) {
      const rest = rankedPool.filter((u) => u.id !== leader.id);
      const onTag = rest.filter((u) => u.tags.includes(focusTag));
      const offTag = rest.filter((u) => !u.tags.includes(focusTag));

      // Pick 2 best Core fighters (prefer onTag + distinct elements for balanced mode)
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

      // Pick 3 best Bench buffers (prioritize Zenkai buffs matching core + Z-Ability matching focusTag)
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
      const analysis = analyzeLegendsTeam(slots, owned);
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

  const leader = LEGENDS_UNIT_MAP[bestSlots[0]!]!;
  const reasons: string[] = [
    `Leader optimal : ${leader.name} (${leader.rarity} ${leader.element}) maximise la règle du Leader Slot.`,
    `Bonus de Capacité estimé à ${bestAnalysis.abilityBonusPct.toLocaleString("fr-FR")} % autour du tag « ${bestAnalysis.dominantTag ?? "Mixte"} ».`,
    ...bestAnalysis.strengths.slice(0, 2),
  ];

  return {
    slotIds: bestSlots,
    analysis: bestAnalysis,
    reasons,
    usedFullRosterFallback,
  };
}

export function getMultiZPowerTips(
  owned: Record<string, LegendsOwnedEntry>,
): Array<{ unit: LegendsUnit; stars: number; targetStars: number; tip: string }> {
  const tips: Array<{ unit: LegendsUnit; stars: number; targetStars: number; tip: string }> = [];
  for (const [id, entry] of Object.entries(owned)) {
    const unit = LEGENDS_UNIT_MAP[id];
    if (!unit || unit.rarity === "ULTRA") continue; // ULTRA cannot use Multi-Z Power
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
        tip: "À 1★ du palier 9★ (2★ rouges) : pic majeur de statistiques de base.",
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
