// SPDX-License-Identifier: Apache-2.0
import {
  COSMETIC_BY_ID,
  COSMETIC_CATALOG,
  WEAPON_ORDER,
  sanitizeAppearance,
  sanitizeLoadout,
  sanitizeTransformation,
} from "./catalog";
import type {
  AdminLiveConfig,
  AiPersonality,
  BannerStyle,
  ChaosMutatorId,
  ColorblindMode,
  CosmeticSlot,
  DashTrailStyle,
  ElementalStatus,
  EmoteId,
  MapId,
  OutfitPreset,
  PlayerPreferences,
  PlayerV10State,
  RankedTierId,
  UnlockableWeaponId,
  VoiceTone,
  WeatherType,
} from "./types";

/** #9 Elemental status combat effects */
export const ELEMENTAL_STATUS_DEFS: Record<
  ElementalStatus,
  { label: string; color: string; durationSec: number; dps?: number; speedFactor?: number }
> = {
  burn: { label: "Brûlure", color: "#f97316", durationSec: 4, dps: 4.5 },
  slow: { label: "Gel", color: "#38bdf8", durationSec: 3.5, speedFactor: 0.68 },
  shock: { label: "Choc", color: "#facc15", durationSec: 1.4, speedFactor: 0.4 },
};

/** #14 Voice tone SFX pitch modifiers */
export const VOICE_TONE_OPTIONS: readonly { id: VoiceTone; label: string; pitch: number }[] = [
  { id: "normal", label: "Standard", pitch: 1.0 },
  { id: "deep", label: "Grave / Titan", pitch: 0.78 },
  { id: "high", label: "Aigu / Vif", pitch: 1.24 },
  { id: "robotic", label: "Cyborg / Synth", pitch: 0.92 },
];

/** #17 Dash trail VFX options */
export const DASH_TRAIL_OPTIONS: readonly { id: DashTrailStyle; label: string; color: string }[] = [
  { id: "none", label: "Aucune", color: "#64748b" },
  { id: "sparks", label: "Étincelles Dorées", color: "#facc15" },
  { id: "lightning", label: "Éclairs Bleus", color: "#38bdf8" },
  { id: "petals", label: "Pétales Sakura", color: "#f472b6" },
  { id: "flames", label: "Flammes Ardentes", color: "#f97316" },
  { id: "shadow", label: "Ombres Sombres", color: "#a855f7" },
];

/** #13 Emotes & Victory poses */
export const EMOTE_OPTIONS: readonly { id: EmoteId; label: string; cry: string }[] = [
  { id: "salute", label: "Salut Martial", cry: "Prêt au duel !" },
  { id: "flex", label: "Puissance Max", cry: "Sens mon énergie !" },
  { id: "charge_roar", label: "Cri d'Éveil", cry: "HAAA !" },
  { id: "arms_crossed", label: "Bras Croisés", cry: "Trop facile." },
  { id: "peace", label: "Signe Victoire", cry: "Bien joué !" },
  { id: "meditate", label: "Méditation", cry: "Esprit calme." },
];

/** #18 Profile banners */
export const BANNER_STYLE_OPTIONS: readonly {
  id: BannerStyle;
  label: string;
  gradient: string;
  border: string;
}[] = [
  {
    id: "classic",
    label: "Classique Bleu",
    gradient: "linear-gradient(135deg,#0f172a,#1e3a8a)",
    border: "#38bdf8",
  },
  {
    id: "saiyan_gold",
    label: "Or Légendaire",
    gradient: "linear-gradient(135deg,#451a03,#ca8a04)",
    border: "#fde047",
  },
  {
    id: "crimson_void",
    label: "Néant Pourpre",
    gradient: "linear-gradient(135deg,#4c0519,#881337)",
    border: "#fb7185",
  },
  {
    id: "emerald_dragon",
    label: "Dragon Sacré",
    gradient: "linear-gradient(135deg,#022c22,#047857)",
    border: "#34d399",
  },
  {
    id: "cyber_neon",
    label: "Néon Cyber",
    gradient: "linear-gradient(135deg,#1e1b4b,#581c87)",
    border: "#e879f9",
  },
  {
    id: "divine_halo",
    label: "Halo Divin",
    gradient: "linear-gradient(135deg,#0f172a,#4f46e5,#f59e0b)",
    border: "#fef08a",
  },
];

/** #25 Weather options */
export const WEATHER_OPTIONS: readonly { id: WeatherType; label: string }[] = [
  { id: "clear", label: "Ciel Clair" },
  { id: "sandstorm", label: "Tempête de Sable" },
  { id: "lightning", label: "Orage Électrique" },
  { id: "snow", label: "Chute de Neige" },
  { id: "eclipse", label: "Éclipse Sombre" },
];

/** #31 AI Personalities */
export const AI_PERSONALITY_OPTIONS: readonly {
  id: AiPersonality;
  label: string;
  desc: string;
}[] = [
  {
    id: "aggressive",
    label: "Agressif",
    desc: "Presse sans relâche au corps-à-corps et poursuit les combos.",
  },
  {
    id: "zoner",
    label: "Zoner (Distance)",
    desc: "Maintient ses distances, occupe les hauteurs et harcèle au Ki.",
  },
  {
    id: "counter",
    label: "Contre-Attaquant",
    desc: "Privilégie les parades parfaites, Z-Vanish et punitions.",
  },
  {
    id: "opportunist",
    label: "Opportuniste",
    desc: "Fuit vers les tremplins sous 40% PV pour recharger et surprendre.",
  },
  {
    id: "guardian",
    label: "Gardien",
    desc: "Tient le centre de l'arène, encaisse et lance de lourdes frappes.",
  },
];

/** #98 Colorblind & High-Contrast modes */
export const COLORBLIND_MODES: readonly { id: ColorblindMode; label: string; filter: string }[] = [
  { id: "none", label: "Standard", filter: "none" },
  { id: "protanopia", label: "Protanopie", filter: "contrast(1.08) saturate(0.85) hue-rotate(-12deg)" },
  { id: "deuteranopia", label: "Deutéranopie", filter: "contrast(1.08) saturate(0.88) hue-rotate(14deg)" },
  { id: "tritanopia", label: "Tritanopie", filter: "contrast(1.1) saturate(0.9) hue-rotate(28deg)" },
  { id: "high_contrast", label: "Contraste Élevé", filter: "contrast(1.28) brightness(1.06)" },
];

/** #51 Survival Tower roguelite perks */
export interface TowerPerkDef {
  id: string;
  title: string;
  desc: string;
  hpHealPct?: number;
  forceBonusPct?: number;
  kiRegenBonus?: number;
  speedBonusPct?: number;
}

export const SURVIVAL_TOWER_PERKS: readonly TowerPerkDef[] = [
  { id: "senzu_sip", title: "Élixir Senzu", desc: "+45% PV restaurés immédiatement", hpHealPct: 45 },
  { id: "zenkai_fury", title: "Fureur Zenkai", desc: "+18% Force pour le reste de la Tour", forceBonusPct: 18 },
  { id: "ki_fountain", title: "Source de Ki", desc: "+6 Ki/s régénération passive", kiRegenBonus: 6 },
  { id: "flash_step", title: "Pas Éclair", desc: "+15% Vitesse de déplacement", speedBonusPct: 15 },
];

/** #52 Story Campaign Chapters */
export interface StoryChapterDef {
  chapter: number;
  title: string;
  subtitle: string;
  mapId: MapId;
  enemyName: string;
  enemyTitle: string;
  introLine: string;
  victoryLine: string;
  aiLevel: number;
  hpMultiplier: number;
  forceMultiplier: number;
  rewardZeni: number;
  rewardCrystals: number;
  rewardPassXp: number;
}

export const STORY_CAMPAIGN_CHAPTERS: readonly StoryChapterDef[] = [
  {
    chapter: 1,
    title: "Chapitre 1 — L'Éveil au Dojo",
    subtitle: "Prouvez votre valeur face au Maître du Sanctuaire.",
    mapId: "dojo_celeste",
    enemyName: "Maître Gen",
    enemyTitle: "Gardien du Dojo",
    introLine: "Montre-moi la pureté de ton Ki, jeune guerrier !",
    victoryLine: "Impressionnant. Le monde extérieur t'attend.",
    aiLevel: 3,
    hpMultiplier: 1.0,
    forceMultiplier: 0.9,
    rewardZeni: 200,
    rewardCrystals: 2,
    rewardPassXp: 120,
  },
  {
    chapter: 2,
    title: "Chapitre 2 — Embuscade de Bambou",
    subtitle: "Un sabreur vagabond bloque la route de la forêt.",
    mapId: "bamboo_forest",
    enemyName: "Kaze le Ronin",
    enemyTitle: "Lame Silencieuse",
    introLine: "Personne ne traverse cette forêt sans croiser ma lame.",
    victoryLine: "Ta vitesse surpasse le vent lui-même.",
    aiLevel: 5,
    hpMultiplier: 1.25,
    forceMultiplier: 1.05,
    rewardZeni: 350,
    rewardCrystals: 3,
    rewardPassXp: 180,
  },
  {
    chapter: 3,
    title: "Chapitre 3 — Tempête sur les Dunes",
    subtitle: "Affrontez un chasseur de primes sous la tempête de sable.",
    mapId: "desert_dunes",
    enemyName: "Vex du Désert",
    enemyTitle: "Chasseur Galactique",
    introLine: "Ta tête vaut une fortune en Zeni !",
    victoryLine: "Impossible... mes capteurs ont explosé !",
    aiLevel: 6,
    hpMultiplier: 1.45,
    forceMultiplier: 1.15,
    rewardZeni: 500,
    rewardCrystals: 4,
    rewardPassXp: 240,
  },
  {
    chapter: 4,
    title: "Chapitre 4 — Le Cratère de Lave",
    subtitle: "Dominez le seigneur volcanique sur un sol instable.",
    mapId: "lava_cave",
    enemyName: "Ignis Rex",
    enemyTitle: "Titan de Magma",
    introLine: "La chaleur du noyau va te réduire en cendres !",
    victoryLine: "Ton aura brûle plus fort que le magma...",
    aiLevel: 7,
    hpMultiplier: 1.7,
    forceMultiplier: 1.25,
    rewardZeni: 750,
    rewardCrystals: 6,
    rewardPassXp: 320,
  },
  {
    chapter: 5,
    title: "Chapitre 5 — Ruines du Futur",
    subtitle: "Un double ténébreux venu d'une autre chronologie.",
    mapId: "ruins_city",
    enemyName: "Ombre Zéro",
    enemyTitle: "Écho du Futur",
    introLine: "Je suis ce que tu deviendras si tu cèdes à la colère.",
    victoryLine: "Ta volonté reste intacte... incroyable.",
    aiLevel: 8,
    hpMultiplier: 1.95,
    forceMultiplier: 1.35,
    rewardZeni: 1000,
    rewardCrystals: 8,
    rewardPassXp: 420,
  },
  {
    chapter: 6,
    title: "Chapitre 6 — Jugement Cosmique",
    subtitle: "Le duel final en gravité réduite face à l'Empereur Céleste.",
    mapId: "space_arena",
    enemyName: "Souverain Tori-Kyo",
    enemyTitle: "Divinité de l'Arène",
    introLine: "Voyons si un mortel peut rivaliser avec les étoiles !",
    victoryLine: "Tu as transcendé toutes les limites. Gloire au champion !",
    aiLevel: 10,
    hpMultiplier: 2.35,
    forceMultiplier: 1.5,
    rewardZeni: 1800,
    rewardCrystals: 12,
    rewardPassXp: 650,
  },
];

/** #53 Time Attack Trials */
export interface TimeAttackTrialDef {
  id: string;
  title: string;
  desc: string;
  mapId: MapId;
  targetKills: number;
  goldTimeSec: number;
  rewardZeni: number;
}

export const TIME_ATTACK_TRIALS: readonly TimeAttackTrialDef[] = [
  {
    id: "ta_dojo_sprint",
    title: "Sprint du Dojo",
    desc: "Éliminez 3 rivaux le plus vite possible au Dojo Céleste.",
    mapId: "dojo_celeste",
    targetKills: 3,
    goldTimeSec: 40,
    rewardZeni: 250,
  },
  {
    id: "ta_ruins_blitz",
    title: "Blitz des Ruines",
    desc: "Éliminez 5 combattants dans les Ruines Urbaines.",
    mapId: "ruins_city",
    targetKills: 5,
    goldTimeSec: 65,
    rewardZeni: 450,
  },
  {
    id: "ta_space_ace",
    title: "Éclair Spatial",
    desc: "Éliminez 4 gardiens en faible gravité dans l'Arène Spatiale.",
    mapId: "space_arena",
    targetKills: 4,
    goldTimeSec: 55,
    rewardZeni: 400,
  },
];

/** #56 Weekly Chaos Mutators */
export interface ChaosMutatorDef {
  id: ChaosMutatorId;
  title: string;
  desc: string;
  rewardZeni: number;
  speedMul: number;
  damageMul: number;
  gravityScale: number;
  kiRain: boolean;
  randomBoss: boolean;
}

export const WEEKLY_CHAOS_MUTATORS: readonly ChaosMutatorDef[] = [
  {
    id: "speed_15x",
    title: "Hyper Vitesse x1.5",
    desc: "Tous les déplacements et attaques sont accélérés de 50 %.",
    rewardZeni: 350,
    speedMul: 1.5,
    damageMul: 1.1,
    gravityScale: 1.0,
    kiRain: false,
    randomBoss: false,
  },
  {
    id: "one_hit_ko",
    title: "Mort Subite (1 Coup = KO)",
    desc: "La moindre frappe ou boule de Ki met K.O. instantanément !",
    rewardZeni: 450,
    speedMul: 1.15,
    damageMul: 99,
    gravityScale: 1.0,
    kiRain: false,
    randomBoss: false,
  },
  {
    id: "ki_rain",
    title: "Pluie d'Orbes & Ki Infini",
    desc: "Des sphères de Ki tombent du ciel et la régénération est triplée.",
    rewardZeni: 320,
    speedMul: 1.1,
    damageMul: 1.2,
    gravityScale: 0.9,
    kiRain: true,
    randomBoss: false,
  },
  {
    id: "low_gravity",
    title: "Zéro Gravité Cosmique",
    desc: "Combats aériens prolongés avec gravité réduite de moitié.",
    rewardZeni: 300,
    speedMul: 1.1,
    damageMul: 1.0,
    gravityScale: 0.5,
    kiRain: false,
    randomBoss: false,
  },
  {
    id: "random_boss",
    title: "Invasion Boss Aléatoire",
    desc: "Un boss de raid aléatoire surgit avec ses sbires dès la 15e seconde.",
    rewardZeni: 500,
    speedMul: 1.05,
    damageMul: 1.15,
    gravityScale: 1.0,
    kiRain: false,
    randomBoss: true,
  },
];

export function getIsoWeekKey(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function getWeeklyChaosMutator(now = new Date()): ChaosMutatorDef {
  const wk = getIsoWeekKey(now);
  let hash = 0;
  for (let i = 0; i < wk.length; i++) hash = (hash * 31 + wk.charCodeAt(i)) >>> 0;
  return WEEKLY_CHAOS_MUTATORS[hash % WEEKLY_CHAOS_MUTATORS.length]!;
}

/** #62 Seasonal Themed Shop Bundles */
export interface SeasonalBundleDef {
  id: string;
  title: string;
  desc: string;
  itemIds: string[];
  originalPrice: number;
  bundlePrice: number;
  accentColor: string;
}

export const SEASONAL_BUNDLES: readonly SeasonalBundleDef[] = [
  {
    id: "bundle_galactic_warrior",
    title: "Pack Guerrier Galactique",
    desc: "Plastron Épaulé, Queue de Singe, Masque Kitsune et Aura Flamboyante.",
    itemIds: ["top_armor_scout", "back_scarf_wind", "mask_scouter", "aura_flame"],
    originalPrice: 1500,
    bundlePrice: 950,
    accentColor: "#f59e0b",
  },
  {
    id: "bundle_shadow_ninja",
    title: "Pack Ninja d'Ombre",
    desc: "Maillot Col Montant, Queue Naga, Gantelets Sombres et Aura Éclairs.",
    itemIds: ["top_crystal_plate", "bottom_pants_shadow", "gloves_steel", "aura_lightning"],
    originalPrice: 6500,
    bundlePrice: 3900,
    accentColor: "#a855f7",
  },
  {
    id: "bundle_celestial_master",
    title: "Pack Maître Céleste",
    desc: "Ailes d'Ange, Cape de Guerrier, Bottes à Revers et Aura Divinité Suprême.",
    itemIds: ["back_sword_sheath", "back_halo_divine", "boots_divine", "aura_god"],
    originalPrice: 23250,
    bundlePrice: 14500,
    accentColor: "#38bdf8",
  },
  {
    id: "bundle_dragon_emperor",
    title: "Pack Empereur Dragon",
    desc: "Ailes de Dragon Géantes, Pull Rayé Tori-Kyo, Aura Tori-Kyo et Énergie Tori-Kyo.",
    itemIds: ["back_wings_dragon", "top_torikyo_mantle", "aura_torikyo", "ki_torikyo"],
    originalPrice: 82500,
    bundlePrice: 49500,
    accentColor: "#ef4444",
  },
];

/** #63 Weapon Forge (+1 to +10) */
export const WEAPON_FORGE_MAX_LEVEL = 10;

export function weaponForgeCost(currentLevel: number): { zeni: number; crystals: number } {
  const next = Math.min(WEAPON_FORGE_MAX_LEVEL, currentLevel + 1);
  return {
    zeni: next * 180,
    crystals: Math.max(1, Math.ceil(next * 1.4)),
  };
}

export function weaponForgeDamageBonus(level: number): number {
  return Number((Math.max(0, Math.min(WEAPON_FORGE_MAX_LEVEL, level)) * 0.35).toFixed(2));
}

/** #65 30-Day Monthly Login Calendar */
export interface MonthlyRewardDef {
  day: number;
  kind: "zeni" | "crystals" | "shards" | "pass_xp" | "cosmetic";
  amount: number;
  itemId?: string;
  label: string;
}

export const MONTHLY_LOGIN_REWARDS: readonly MonthlyRewardDef[] = Array.from(
  { length: 30 },
  (_, i) => {
    const day = i + 1;
    if (day === 28) {
      return {
        day,
        kind: "cosmetic",
        amount: 1,
        itemId: "back_wings_dragon",
        label: "Ailes de Dragon (Exclusif J28)",
      };
    }
    if (day % 7 === 0) {
      return { day, kind: "crystals", amount: 5 + day / 7, label: `${5 + day / 7} Cristaux Forge` };
    }
    if (day % 5 === 0) {
      return { day, kind: "shards", amount: 40 + day * 2, label: `${40 + day * 2} Éclats` };
    }
    if (day % 3 === 0) {
      return { day, kind: "pass_xp", amount: 150, label: "+150 XP Pass" };
    }
    const zeni = 120 + day * 15;
    return { day, kind: "zeni", amount: zeni, label: `+${zeni} Zeni` };
  },
);

/** #67 Weekly & Seasonal Quests */
export interface WeeklyQuestDef {
  id: string;
  title: string;
  target: number;
  metric: "matches" | "parries" | "boss_wins" | "tower_floors" | "br_kills";
  rewardZeni: number;
  rewardCrystals: number;
  rewardPassXp: number;
}

export const WEEKLY_QUESTS_CATALOG: readonly WeeklyQuestDef[] = [
  {
    id: "wq_matches_15",
    title: "Combattant Assidu (15 combats)",
    target: 15,
    metric: "matches",
    rewardZeni: 800,
    rewardCrystals: 4,
    rewardPassXp: 350,
  },
  {
    id: "wq_parries_25",
    title: "Mur Impénétrable (25 parades parfaites)",
    target: 25,
    metric: "parries",
    rewardZeni: 950,
    rewardCrystals: 5,
    rewardPassXp: 400,
  },
  {
    id: "wq_boss_5",
    title: "Chasseur de Titans (5 victoires Boss)",
    target: 5,
    metric: "boss_wins",
    rewardZeni: 1200,
    rewardCrystals: 8,
    rewardPassXp: 500,
  },
  {
    id: "wq_br_20",
    title: "Seigneur du Battle Royale (20 éliminations)",
    target: 20,
    metric: "br_kills",
    rewardZeni: 1100,
    rewardCrystals: 6,
    rewardPassXp: 450,
  },
];

/** #69 Prestige / Reincarnation */
export const PRESTIGE_MIN_LEVEL = 100;

export function prestigeZeniBonusPct(prestigeLevel: number): number {
  return Math.max(0, Math.min(10, prestigeLevel)) * 10;
}

/** #70 Discord Cross-Missions */
export interface DiscordCrossMissionDef {
  id: string;
  title: string;
  desc: string;
  rewardZeni: number;
  rewardShards: number;
}

export const DISCORD_CROSS_MISSIONS: readonly DiscordCrossMissionDef[] = [
  {
    id: "dc_link_account",
    title: "Liaison Discord Shenron",
    desc: "Lier votre compte Discord pour synchroniser vos Zeni avec le serveur.",
    rewardZeni: 500,
    rewardShards: 50,
  },
  {
    id: "dc_first_pvp_sync",
    title: "Gloire sur le Serveur",
    desc: "Remporter au moins 3 duels PvP avec un compte synchronisé.",
    rewardZeni: 750,
    rewardShards: 80,
  },
  {
    id: "dc_clan_pride",
    title: "Bannière de Clan",
    desc: "Porter un tag de clan et atteindre le niveau 5.",
    rewardZeni: 600,
    rewardShards: 60,
  },
];

/** #71 Ranked PvP Seasons & Elo Tiers */
export interface RankedTierDef {
  id: RankedTierId;
  label: string;
  minElo: number;
  color: string;
  seasonRewardZeni: number;
}

export const RANKED_TIERS: readonly RankedTierDef[] = [
  { id: "bronze", label: "Bronze", minElo: 0, color: "#d97706", seasonRewardZeni: 300 },
  { id: "argent", label: "Argent", minElo: 1100, color: "#cbd5e1", seasonRewardZeni: 600 },
  { id: "or", label: "Or", minElo: 1300, color: "#facc15", seasonRewardZeni: 1200 },
  { id: "platine", label: "Platine", minElo: 1550, color: "#38bdf8", seasonRewardZeni: 2200 },
  { id: "diamant", label: "Diamant", minElo: 1850, color: "#a855f7", seasonRewardZeni: 3800 },
  { id: "divin", label: "Divin", minElo: 2200, color: "#fb7185", seasonRewardZeni: 7500 },
];

export function computeRankedTier(elo: number): RankedTierDef {
  let best = RANKED_TIERS[0]!;
  for (const tier of RANKED_TIERS) {
    if (elo >= tier.minElo) best = tier;
  }
  return best;
}

export function computeEloDelta(myElo: number, oppElo: number, won: boolean): number {
  const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
  const k = 32;
  return Math.round(k * ((won ? 1 : 0) - expected));
}

/** #78 Quick Chat Wheel Phrases (localized keys) */
export const QUICK_CHAT_PHRASES: readonly { id: string; text: string }[] = [
  { id: "gg", text: "Beau combat !" },
  { id: "rematch", text: "Revanche immédiate !" },
  { id: "help_boss", text: "À l'aide sur le Boss !" },
  { id: "charge_up", text: "Je charge mon Ki !" },
  { id: "nice_parry", text: "Parade magistrale !" },
  { id: "dragon_balls", text: "J'ai trouvé une Dragon Ball !" },
];

/** #100 Interactive 60s Dojo Tutorial Steps */
export const TUTORIAL_STEPS: readonly {
  id: string;
  label: string;
  hint: string;
}[] = [
  { id: "move", label: "1/5 — Déplacement & Saut", hint: "Déplacez-vous et sautez sur une plateforme" },
  { id: "charge", label: "2/5 — Charge de Ki", hint: "Maintenez U / RT pour charger votre Ki" },
  { id: "combo", label: "3/5 — Combo Rapide", hint: "Enchaînez 3 coups sur le mannequin (J / X)" },
  { id: "guard", label: "4/5 — Garde & Parade", hint: "Activez la Garde (Shift / LB)" },
  { id: "transform", label: "5/5 — Éveil / Transformation", hint: "Activez votre Transformation (T / Select)" },
];

export const DEFAULT_PLAYER_PREFERENCES: PlayerPreferences = {
  musicVolume: 0.25,
  sfxVolume: 0.55,
  voiceVolume: 0.65,
  favoriteHubBgm: "hub",
  colorblindMode: "none",
  hitstopEnabled: true,
  screenShakeEnabled: true,
  impactFlashEnabled: true,
  hapticsEnabled: true,
  touchControlsMode: "auto",
  showDojoHitboxes: false,
  showDojoFrameData: true,
};

export const DEFAULT_ADMIN_LIVE_CONFIG: AdminLiveConfig = {
  announcementBanner: "",
  announcementActive: false,
  damageMultiplier: 1.0,
  kiChargeMultiplier: 1.0,
  zeniMultiplier: 1.0,
  flashSaleItemIds: [],
  flashSaleDiscountPct: 30,
  rarityPriceOverrides: {},
};

export function createDefaultV10State(): PlayerV10State {
  const now = new Date();
  const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return {
    outfitPresets: [null, null, null, null, null, null],
    multiTransformStages: [],
    favoriteCosmetics: [],
    energyShards: 0,
    forgeCrystals: 3,
    weaponForgeLevels: {
      epee: 0,
      katana: 0,
      pistolet: 0,
      faux: 0,
      lance: 0,
      gants: 0,
    },
    monthlyLoginMonth: monthKey,
    monthlyLoginDays: [],
    weeklyQuestWeek: getIsoWeekKey(now),
    weeklyQuestProgress: {},
    weeklyQuestClaimed: [],
    discordMissionsClaimed: [],
    bonusPassCratesClaimed: 0,
    prestigeLevel: 0,
    eloRating: 1000,
    rankedWins: 0,
    rankedLosses: 0,
    placementMatches: 0,
    towerBestFloor: 0,
    storyChapterUnlocked: 1,
    timeAttackBestMs: {},
    gravityTrainingDate: null,
    tutorialCompleted: false,
    friends: [],
    mentorName: null,
    menteesCount: 0,
    rivalries: [],
    ghostProfile: {
      jumpRate: 0.25,
      kiRate: 0.25,
      guardRate: 0.2,
      aggression: 0.55,
      samples: 0,
    },
    preferences: { ...DEFAULT_PLAYER_PREFERENCES },
    frozen: false,
  };
}

export function sanitizePlayerPreferences(raw: unknown): PlayerPreferences {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<PlayerPreferences>;
  const clamp01 = (v: unknown, fb: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fb;
  const validBgm = ["hub", "battle_1", "battle_2", "battle_3"] as const;
  const validCb: ColorblindMode[] = [
    "none",
    "protanopia",
    "deuteranopia",
    "tritanopia",
    "high_contrast",
  ];
  const validTouch = ["auto", "on", "off"] as const;
  return {
    musicVolume: clamp01(o.musicVolume, DEFAULT_PLAYER_PREFERENCES.musicVolume),
    sfxVolume: clamp01(o.sfxVolume, DEFAULT_PLAYER_PREFERENCES.sfxVolume),
    voiceVolume: clamp01(o.voiceVolume, DEFAULT_PLAYER_PREFERENCES.voiceVolume),
    favoriteHubBgm: validBgm.includes(o.favoriteHubBgm as (typeof validBgm)[number])
      ? (o.favoriteHubBgm as PlayerPreferences["favoriteHubBgm"])
      : "hub",
    colorblindMode: validCb.includes(o.colorblindMode as ColorblindMode)
      ? (o.colorblindMode as ColorblindMode)
      : "none",
    hitstopEnabled: typeof o.hitstopEnabled === "boolean" ? o.hitstopEnabled : true,
    screenShakeEnabled: typeof o.screenShakeEnabled === "boolean" ? o.screenShakeEnabled : true,
    impactFlashEnabled: typeof o.impactFlashEnabled === "boolean" ? o.impactFlashEnabled : true,
    hapticsEnabled: typeof o.hapticsEnabled === "boolean" ? o.hapticsEnabled : true,
    touchControlsMode: validTouch.includes(o.touchControlsMode as (typeof validTouch)[number])
      ? (o.touchControlsMode as PlayerPreferences["touchControlsMode"])
      : "auto",
    showDojoHitboxes: typeof o.showDojoHitboxes === "boolean" ? o.showDojoHitboxes : false,
    showDojoFrameData: typeof o.showDojoFrameData === "boolean" ? o.showDojoFrameData : true,
  };
}

export function sanitizeAdminLiveConfig(raw: unknown): AdminLiveConfig {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<AdminLiveConfig>;
  const clamp = (v: unknown, min: number, max: number, fb: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fb;
  return {
    announcementBanner:
      typeof o.announcementBanner === "string" ? o.announcementBanner.trim().slice(0, 180) : "",
    announcementActive: Boolean(o.announcementActive),
    damageMultiplier: clamp(o.damageMultiplier, 0.5, 3.0, 1.0),
    kiChargeMultiplier: clamp(o.kiChargeMultiplier, 0.5, 4.0, 1.0),
    zeniMultiplier: clamp(o.zeniMultiplier, 0.5, 5.0, 1.0),
    flashSaleItemIds: Array.isArray(o.flashSaleItemIds)
      ? o.flashSaleItemIds.filter((x): x is string => typeof x === "string").slice(0, 24)
      : [],
    flashSaleDiscountPct: Math.round(clamp(o.flashSaleDiscountPct, 5, 80, 30)),
    rarityPriceOverrides:
      o.rarityPriceOverrides && typeof o.rarityPriceOverrides === "object"
        ? o.rarityPriceOverrides
        : {},
    passSeasonTitleOverride:
      typeof o.passSeasonTitleOverride === "string" && o.passSeasonTitleOverride.trim()
        ? o.passSeasonTitleOverride.trim().slice(0, 48)
        : undefined,
  };
}

export function sanitizeV10State(raw: unknown): PlayerV10State {
  const base = createDefaultV10State();
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Partial<PlayerV10State>;
  const weapons: UnlockableWeaponId[] = ["epee", "katana", "pistolet", "faux", "lance", "gants"];
  const weaponForgeLevels = { ...base.weaponForgeLevels };
  if (o.weaponForgeLevels && typeof o.weaponForgeLevels === "object") {
    for (const w of weapons) {
      const lv = Number(o.weaponForgeLevels[w]);
      if (Number.isFinite(lv)) {
        weaponForgeLevels[w] = Math.max(0, Math.min(WEAPON_FORGE_MAX_LEVEL, Math.floor(lv)));
      }
    }
  }
  const presets = Array.isArray(o.outfitPresets)
    ? Array.from({ length: 6 }, (_, i) => o.outfitPresets?.[i] ?? null)
    : base.outfitPresets;

  return {
    ...base,
    outfitPresets: presets,
    multiTransformStages: Array.isArray(o.multiTransformStages)
      ? o.multiTransformStages.slice(0, 3)
      : [],
    favoriteCosmetics: Array.isArray(o.favoriteCosmetics)
      ? o.favoriteCosmetics.filter((x): x is string => typeof x === "string").slice(0, 120)
      : [],
    energyShards: Math.max(0, Math.floor(Number(o.energyShards) || 0)),
    forgeCrystals: Math.max(0, Math.floor(Number(o.forgeCrystals) || base.forgeCrystals)),
    weaponForgeLevels,
    monthlyLoginMonth:
      typeof o.monthlyLoginMonth === "string" ? o.monthlyLoginMonth : base.monthlyLoginMonth,
    monthlyLoginDays: Array.isArray(o.monthlyLoginDays)
      ? o.monthlyLoginDays.filter((n): n is number => typeof n === "number" && n >= 1 && n <= 30)
      : [],
    weeklyQuestWeek:
      typeof o.weeklyQuestWeek === "string" ? o.weeklyQuestWeek : base.weeklyQuestWeek,
    weeklyQuestProgress:
      o.weeklyQuestProgress && typeof o.weeklyQuestProgress === "object"
        ? o.weeklyQuestProgress
        : {},
    weeklyQuestClaimed: Array.isArray(o.weeklyQuestClaimed)
      ? o.weeklyQuestClaimed.filter((x): x is string => typeof x === "string")
      : [],
    discordMissionsClaimed: Array.isArray(o.discordMissionsClaimed)
      ? o.discordMissionsClaimed.filter((x): x is string => typeof x === "string")
      : [],
    bonusPassCratesClaimed: Math.max(0, Math.floor(Number(o.bonusPassCratesClaimed) || 0)),
    prestigeLevel: Math.max(0, Math.min(10, Math.floor(Number(o.prestigeLevel) || 0))),
    eloRating: Math.max(100, Math.min(5000, Math.floor(Number(o.eloRating) || 1000))),
    rankedWins: Math.max(0, Math.floor(Number(o.rankedWins) || 0)),
    rankedLosses: Math.max(0, Math.floor(Number(o.rankedLosses) || 0)),
    placementMatches: Math.max(0, Math.min(5, Math.floor(Number(o.placementMatches) || 0))),
    towerBestFloor: Math.max(0, Math.floor(Number(o.towerBestFloor) || 0)),
    storyChapterUnlocked: Math.max(
      1,
      Math.min(STORY_CAMPAIGN_CHAPTERS.length, Math.floor(Number(o.storyChapterUnlocked) || 1)),
    ),
    timeAttackBestMs:
      o.timeAttackBestMs && typeof o.timeAttackBestMs === "object" ? o.timeAttackBestMs : {},
    gravityTrainingDate: typeof o.gravityTrainingDate === "string" ? o.gravityTrainingDate : null,
    tutorialCompleted: Boolean(o.tutorialCompleted),
    friends: Array.isArray(o.friends)
      ? o.friends.filter((x): x is string => typeof x === "string").slice(0, 50)
      : [],
    mentorName: typeof o.mentorName === "string" && o.mentorName.trim() ? o.mentorName.trim() : null,
    menteesCount: Math.max(0, Math.floor(Number(o.menteesCount) || 0)),
    rivalries: Array.isArray(o.rivalries) ? o.rivalries.slice(0, 30) : [],
    ghostProfile:
      o.ghostProfile && typeof o.ghostProfile === "object"
        ? {
            jumpRate: Number(o.ghostProfile.jumpRate) || 0.25,
            kiRate: Number(o.ghostProfile.kiRate) || 0.25,
            guardRate: Number(o.ghostProfile.guardRate) || 0.2,
            aggression: Number(o.ghostProfile.aggression) || 0.55,
            samples: Math.max(0, Math.floor(Number(o.ghostProfile.samples) || 0)),
          }
        : base.ghostProfile,
    preferences: sanitizePlayerPreferences(o.preferences),
    frozen: Boolean(o.frozen),
  };
}

/** Complete 100-feature implementation registry for audit & test verification */
export const DRAGON_PIXEL_100_FEATURES: readonly {
  id: number;
  category: string;
  key: string;
}[] = [
  // I. Combat (1-10)
  { id: 1, category: "combat", key: "beam_clash" },
  { id: 2, category: "combat", key: "z_vanish" },
  { id: 3, category: "combat", key: "dragon_chase" },
  { id: 4, category: "combat", key: "guard_break" },
  { id: 5, category: "combat", key: "wall_bounce_jump" },
  { id: 6, category: "combat", key: "tech_roll" },
  { id: 7, category: "combat", key: "ki_dash_cancel" },
  { id: 8, category: "combat", key: "charged_heavy" },
  { id: 9, category: "combat", key: "elemental_statuses" },
  { id: 10, category: "combat", key: "grab_throw" },
  // II. Customization (11-20)
  { id: 11, category: "custom", key: "bi_color_tint" },
  { id: 12, category: "custom", key: "server_outfit_presets" },
  { id: 13, category: "custom", key: "emotes_victory_taunt" },
  { id: 14, category: "custom", key: "voice_tones" },
  { id: 15, category: "custom", key: "battle_damage" },
  { id: 16, category: "custom", key: "multi_stage_transformations" },
  { id: 17, category: "custom", key: "custom_dash_trails" },
  { id: 18, category: "custom", key: "profile_banners_badges" },
  { id: 19, category: "custom", key: "wardrobe_favorites_filters" },
  { id: 20, category: "custom", key: "shop_fitting_room" },
  // III. Maps & Level Design (21-30)
  { id: 21, category: "maps", key: "destructible_platforms" },
  { id: 22, category: "maps", key: "moving_platforms" },
  { id: 23, category: "maps", key: "teleport_portals" },
  { id: 24, category: "maps", key: "wind_updraft_zones" },
  { id: 25, category: "maps", key: "dynamic_weather" },
  { id: 26, category: "maps", key: "stage_transition" },
  { id: 27, category: "maps", key: "arena_capsules_orbs" },
  { id: 28, category: "maps", key: "custom_gravity_zones" },
  { id: 29, category: "maps", key: "stealth_brush_zones" },
  { id: 30, category: "maps", key: "triggerable_crystal_traps" },
  // IV. AI & Bosses (31-40)
  { id: 31, category: "ai", key: "ai_personalities" },
  { id: 32, category: "ai", key: "multi_phase_bosses" },
  { id: 33, category: "ai", key: "telegraphed_boss_aoe" },
  { id: 34, category: "ai", key: "terrain_aware_ai" },
  { id: 35, category: "ai", key: "anti_spam_adaptive_ai" },
  { id: 36, category: "ai", key: "ally_support_bots" },
  { id: 37, category: "ai", key: "coordinated_minion_squads" },
  { id: 38, category: "ai", key: "ghost_player_ai" },
  { id: 39, category: "ai", key: "ai_intro_transform_dialogues" },
  { id: 40, category: "ai", key: "custom_boss_loot_table" },
  // V. Battle Royale & World Events (41-50)
  { id: 41, category: "br", key: "shrinking_storm_ring" },
  { id: 42, category: "br", key: "live_br_room_sync" },
  { id: 43, category: "br", key: "seven_dragon_balls_wish" },
  { id: 44, category: "br", key: "sky_supply_drops" },
  { id: 45, category: "br", key: "leader_bounty_2x" },
  { id: 46, category: "br", key: "hourly_shared_world_raid" },
  { id: 47, category: "br", key: "koth_capture_zone" },
  { id: 48, category: "br", key: "duo_ally_revive" },
  { id: 49, category: "br", key: "live_kill_feed" },
  { id: 50, category: "br", key: "private_custom_rooms" },
  // VI. Game Modes (51-60)
  { id: 51, category: "modes", key: "survival_tower_roguelite" },
  { id: 52, category: "modes", key: "story_campaign_chapters" },
  { id: 53, category: "modes", key: "time_attack_trials" },
  { id: 54, category: "modes", key: "advanced_dojo_frame_hitbox" },
  { id: 55, category: "modes", key: "team_tag_2v2_3v3" },
  { id: 56, category: "modes", key: "weekly_chaos_mutators" },
  { id: 57, category: "modes", key: "gravity_drone_minigame" },
  { id: 58, category: "modes", key: "spectator_replays_json" },
  { id: 59, category: "modes", key: "balanced_no_stats_pvp" },
  { id: 60, category: "modes", key: "coop_4p_boss_raid" },
  // VII. Economy, Crafting & Pass (61-70)
  { id: 61, category: "economy", key: "crates_shard_recycling" },
  { id: 62, category: "economy", key: "seasonal_themed_bundles" },
  { id: 63, category: "economy", key: "weapon_forge_plus_10" },
  { id: 64, category: "economy", key: "player_trading_market" },
  { id: 65, category: "economy", key: "monthly_30day_calendar" },
  { id: 66, category: "economy", key: "infinite_post_tier20_crates" },
  { id: 67, category: "economy", key: "weekly_seasonal_quests" },
  { id: 68, category: "economy", key: "cosmetic_gifting" },
  { id: 69, category: "economy", key: "prestige_reincarnation_100" },
  { id: 70, category: "economy", key: "discord_bot_cross_missions" },
  // VIII. Social, Clans & Competitive (71-80)
  { id: 71, category: "social", key: "ranked_pvp_elo_tiers" },
  { id: 72, category: "social", key: "clans_bank_level_emblem" },
  { id: 73, category: "social", key: "weekly_clan_wars" },
  { id: 74, category: "social", key: "daily_bracket_tournament" },
  { id: 75, category: "social", key: "friends_direct_challenge" },
  { id: 76, category: "social", key: "public_fighter_profile_page" },
  { id: 77, category: "social", key: "head_to_head_rivalries" },
  { id: 78, category: "social", key: "quick_chat_wheel" },
  { id: 79, category: "social", key: "mentorship_rewards" },
  { id: 80, category: "social", key: "png_fighter_card_export" },
  // IX. Admin Studio (81-90)
  { id: 81, category: "admin", key: "json_import_export_maps_ai" },
  { id: 82, category: "admin", key: "admin_live_test_map_ai" },
  { id: 83, category: "admin", key: "visual_spawn_point_editor" },
  { id: 84, category: "admin", key: "map_editor_grid_undo_dup" },
  { id: 85, category: "admin", key: "admin_flash_sales_prices" },
  { id: 86, category: "admin", key: "admin_pass_quest_overrides" },
  { id: 87, category: "admin", key: "admin_live_balance_tuning" },
  { id: 88, category: "admin", key: "match_audit_anticheat_freeze" },
  { id: 89, category: "admin", key: "live_announcement_banner" },
  { id: 90, category: "admin", key: "clone_player_as_boss" },
  // X. UI, Audio, Gamepad & Tech (91-100)
  { id: 91, category: "tech", key: "gamepad_haptics_rumble" },
  { id: 92, category: "tech", key: "right_stick_ki_aim_camera" },
  { id: 93, category: "tech", key: "mobile_floating_touch_controls" },
  { id: 94, category: "tech", key: "offscreen_target_arrows" },
  { id: 95, category: "tech", key: "smart_dynamic_camera_zoom" },
  { id: 96, category: "tech", key: "configurable_hitstop_shake_flash" },
  { id: 97, category: "tech", key: "three_channel_audio_mixer" },
  { id: 98, category: "tech", key: "colorblind_high_contrast" },
  { id: 99, category: "tech", key: "sprite_offscreen_layer_cache" },
  { id: 100, category: "tech", key: "interactive_dojo_tutorial" },
];

export const SHARD_CRAFT_SLOT_COST: Record<CosmeticSlot, number> = {
  hair: 120,
  hat: 120,
  head: 120,
  mask: 140,
  top: 160,
  overtop: 160,
  overall: 180,
  design: 100,
  belt: 100,
  bottom: 140,
  boots: 120,
  gloves: 120,
  back: 220,
  aura: 250,
  ki_color: 90,
};

/** Pure V10 player action state machine (Forge, Crates, Bundles, Calendar, Weekly Quests, Prestige, Tutorial, Modes, Social) */
export function computeV10ActionMutations(
  v10: PlayerV10State,
  action: string,
  payload: Record<string, unknown>,
  ctx: {
    userId: string;
    username: string;
    level: number;
    zeni: number;
    ownedCosmetics: string[];
    discordLinked: boolean;
    pvpWins: number;
    clanTag: string;
    passTier: number;
    passMaxTier: number;
  },
): {
  ok: boolean;
  error?: string;
  nextV10?: PlayerV10State;
  zeniDelta?: number;
  passXpDelta?: number;
  skillPointsDelta?: number;
  grantCosmetics?: string[];
  resetLevelForPrestige?: boolean;
  message?: string;
} {
  const next: PlayerV10State = structuredClone(v10);
  const owned = new Set(ctx.ownedCosmetics);

  switch (action) {
    case "save_preferences": {
      next.preferences = sanitizePlayerPreferences(payload.preferences);
      return { ok: true, nextV10: next };
    }
    case "save_outfit_preset": {
      const slot = Math.max(0, Math.min(5, Math.floor(Number(payload.slot) || 0)));
      while (next.outfitPresets.length < 6) next.outfitPresets.push(null);
      const preset = payload.preset as OutfitPreset | null;
      next.outfitPresets[slot] = preset
        ? {
            slot,
            label: String(preset.label || `Tenue ${slot + 1}`).slice(0, 22),
            appearance: sanitizeAppearance(preset.appearance, ctx.ownedCosmetics, ctx.username),
            transformation: sanitizeTransformation(preset.transformation, ctx.ownedCosmetics),
            loadout: sanitizeLoadout(preset.loadout),
          }
        : null;
      return { ok: true, nextV10: next };
    }
    case "save_multi_transform": {
      const stages = Array.isArray(payload.stages) ? payload.stages.slice(0, 3) : [];
      next.multiTransformStages = stages.map((st) =>
        sanitizeTransformation(st, ctx.ownedCosmetics),
      );
      return { ok: true, nextV10: next };
    }
    case "toggle_favorite": {
      const itemId = String(payload.itemId || "");
      if (!itemId) return { ok: false, error: "invalid_item" };
      const idx = next.favoriteCosmetics.indexOf(itemId);
      if (idx >= 0) next.favoriteCosmetics.splice(idx, 1);
      else next.favoriteCosmetics.push(itemId);
      return { ok: true, nextV10: next };
    }
    case "forge_weapon": {
      const w = String(payload.weaponId || "") as UnlockableWeaponId;
      if (!WEAPON_ORDER.includes(w)) return { ok: false, error: "invalid_weapon" };
      const curLv = next.weaponForgeLevels[w] ?? 0;
      if (curLv >= WEAPON_FORGE_MAX_LEVEL) return { ok: false, error: "forge_maxed" };
      const cost = weaponForgeCost(curLv);
      if (ctx.zeni < cost.zeni) return { ok: false, error: "insufficient_zeni" };
      if (next.forgeCrystals < cost.crystals) return { ok: false, error: "insufficient_crystals" };
      next.forgeCrystals -= cost.crystals;
      next.weaponForgeLevels[w] = curLv + 1;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: -cost.zeni,
        message: `${w} forgée au niveau +${curLv + 1}`,
      };
    }
    case "open_shard_crate": {
      const crateCost = 400;
      if (ctx.zeni < crateCost) return { ok: false, error: "insufficient_zeni" };
      const pool = COSMETIC_CATALOG.filter((c) => c.rarity !== "base");
      const pick = pool[Math.floor(Math.random() * pool.length)]!;
      if (owned.has(pick.id)) {
        const shardsGain = pick.rarity === "tori_kyo" ? 180 : pick.rarity === "legendaire" ? 100 : 45;
        next.energyShards += shardsGain;
        return {
          ok: true,
          nextV10: next,
          zeniDelta: -crateCost,
          message: `Doublon (${pick.name}) recyclé en +${shardsGain} Éclats !`,
        };
      }
      return {
        ok: true,
        nextV10: next,
        zeniDelta: -crateCost,
        grantCosmetics: [pick.id],
        message: `Coffre ouvert : ${pick.name} débloqué !`,
      };
    }
    case "craft_shard_cosmetic": {
      const itemId = String(payload.itemId || "");
      const item = COSMETIC_BY_ID.get(itemId);
      if (!item || item.rarity === "base") return { ok: false, error: "invalid_item" };
      if (owned.has(item.id)) return { ok: false, error: "already_owned" };
      const cost = SHARD_CRAFT_SLOT_COST[item.slot] ?? 150;
      if (next.energyShards < cost) return { ok: false, error: "insufficient_shards" };
      next.energyShards -= cost;
      return {
        ok: true,
        nextV10: next,
        grantCosmetics: [item.id],
        message: `${item.name} forgé avec ${cost} Éclats !`,
      };
    }
    case "buy_bundle": {
      const bundle = SEASONAL_BUNDLES.find((b) => b.id === String(payload.bundleId || ""));
      if (!bundle) return { ok: false, error: "invalid_bundle" };
      if (ctx.zeni < bundle.bundlePrice) return { ok: false, error: "insufficient_zeni" };
      const toGrant: string[] = [];
      let duplicateShards = 0;
      for (const id of bundle.itemIds) {
        if (owned.has(id)) duplicateShards += 50;
        else toGrant.push(id);
      }
      next.energyShards += duplicateShards;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: -bundle.bundlePrice,
        grantCosmetics: toGrant,
        message: `${bundle.title} acquis${duplicateShards > 0 ? ` (+${duplicateShards} Éclats)` : ""} !`,
      };
    }
    case "claim_monthly_day": {
      const now = new Date();
      const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
      if (next.monthlyLoginMonth !== monthKey) {
        next.monthlyLoginMonth = monthKey;
        next.monthlyLoginDays = [];
      }
      const nextDay = Math.min(30, next.monthlyLoginDays.length + 1);
      const todayDom = Math.min(30, now.getUTCDate());
      if (next.monthlyLoginDays.includes(todayDom) || nextDay > todayDom) {
        return { ok: false, error: "monthly_already_claimed" };
      }
      const rew = MONTHLY_LOGIN_REWARDS[nextDay - 1]!;
      next.monthlyLoginDays.push(nextDay);
      if (rew.kind === "crystals") next.forgeCrystals += rew.amount;
      if (rew.kind === "shards") next.energyShards += rew.amount;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: rew.kind === "zeni" ? rew.amount : 0,
        passXpDelta: rew.kind === "pass_xp" ? rew.amount : 0,
        grantCosmetics: rew.kind === "cosmetic" && rew.itemId ? [rew.itemId] : [],
        message: `Jour ${nextDay} réclamé : ${rew.label}`,
      };
    }
    case "claim_weekly_quest": {
      const wk = getIsoWeekKey();
      if (next.weeklyQuestWeek !== wk) {
        next.weeklyQuestWeek = wk;
        next.weeklyQuestProgress = {};
        next.weeklyQuestClaimed = [];
      }
      const q = WEEKLY_QUESTS_CATALOG.find((x) => x.id === String(payload.questId || ""));
      if (!q) return { ok: false, error: "invalid_quest" };
      if (next.weeklyQuestClaimed.includes(q.id)) return { ok: false, error: "already_claimed" };
      const prog = next.weeklyQuestProgress[q.metric] ?? 0;
      if (prog < q.target) return { ok: false, error: "quest_incomplete" };
      next.weeklyQuestClaimed.push(q.id);
      next.forgeCrystals += q.rewardCrystals;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: q.rewardZeni,
        passXpDelta: q.rewardPassXp,
        message: `${q.title} réclamée !`,
      };
    }
    case "claim_discord_mission": {
      const m = DISCORD_CROSS_MISSIONS.find((x) => x.id === String(payload.missionId || ""));
      if (!m) return { ok: false, error: "invalid_mission" };
      if (next.discordMissionsClaimed.includes(m.id)) return { ok: false, error: "already_claimed" };
      const okCond =
        (m.id === "dc_link_account" && ctx.discordLinked) ||
        (m.id === "dc_first_pvp_sync" && ctx.discordLinked && ctx.pvpWins >= 3) ||
        (m.id === "dc_clan_pride" && ctx.clanTag.length >= 2 && ctx.level >= 5);
      if (!okCond) return { ok: false, error: "mission_requirements_not_met" };
      next.discordMissionsClaimed.push(m.id);
      next.energyShards += m.rewardShards;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: m.rewardZeni,
        message: `${m.title} réclamée (+${m.rewardZeni} Zeni, +${m.rewardShards} Éclats) !`,
      };
    }
    case "claim_bonus_pass_crate": {
      if (ctx.passTier < ctx.passMaxTier) return { ok: false, error: "pass_not_maxed" };
      next.bonusPassCratesClaimed += 1;
      next.forgeCrystals += 2;
      next.energyShards += 35;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: 300,
        skillPointsDelta: 1,
        message: `Caisse Bonus #${next.bonusPassCratesClaimed} ouverte (+300 Zeni, +1 PC, +2 Cristaux) !`,
      };
    }
    case "prestige": {
      if (ctx.level < PRESTIGE_MIN_LEVEL) return { ok: false, error: "level_100_required" };
      if (next.prestigeLevel >= 10) return { ok: false, error: "prestige_maxed" };
      next.prestigeLevel += 1;
      next.forgeCrystals += 10;
      next.energyShards += 250;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: 2500,
        resetLevelForPrestige: true,
        message: `Réincarnation réussie ! Prestige ${next.prestigeLevel} (+${next.prestigeLevel * 10}% Zeni permanent)`,
      };
    }
    case "complete_tutorial": {
      if (next.tutorialCompleted) return { ok: true, nextV10: next };
      next.tutorialCompleted = true;
      next.forgeCrystals += 2;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: 250,
        passXpDelta: 150,
        message: "Tutoriel terminé ! +250 Zeni et +2 Cristaux offerts.",
      };
    }
    case "record_mode_run": {
      const mode = String(payload.mode || "");
      const won = Boolean(payload.won);
      const opponentName = String(payload.opponentName || "Rival").slice(0, 24);
      const wk = getIsoWeekKey();
      if (next.weeklyQuestWeek !== wk) {
        next.weeklyQuestWeek = wk;
        next.weeklyQuestProgress = {};
        next.weeklyQuestClaimed = [];
      }
      next.weeklyQuestProgress.matches = (next.weeklyQuestProgress.matches ?? 0) + 1;
      next.weeklyQuestProgress.parries =
        (next.weeklyQuestProgress.parries ?? 0) + Math.max(0, Number(payload.parries) || 0);

      let zeniDelta = 0;
      let passXpDelta = 60;
      let skillPointsDelta = 0;

      if (mode === "wave_survival") {
        const wave = Math.max(1, Math.floor(Number(payload.wave) || Number(payload.floor) || 1));
        if (wave > next.towerBestFloor) next.towerBestFloor = wave;
        next.weeklyQuestProgress.tower_floors =
          (next.weeklyQuestProgress.tower_floors ?? 0) + wave;
        next.forgeCrystals += Math.max(1, Math.floor(wave / 2));
        zeniDelta = Math.min(2500, Math.max(wave * 55, Math.floor(Number(payload.zeniEarned) || 0)));
        passXpDelta = Math.min(600, wave * 45);
      } else if (mode === "survival_tower") {
        const floor = Math.max(1, Math.floor(Number(payload.floor) || 1));
        if (floor > next.towerBestFloor) next.towerBestFloor = floor;
        next.weeklyQuestProgress.tower_floors =
          (next.weeklyQuestProgress.tower_floors ?? 0) + floor;
        next.forgeCrystals += Math.max(1, Math.floor(floor / 2));
        zeniDelta = floor * 75;
        passXpDelta = floor * 40;
      } else if (mode === "story_campaign" && won) {
        const ch = Math.max(1, Math.min(STORY_CAMPAIGN_CHAPTERS.length, Math.floor(Number(payload.chapter) || 1)));
        const def = STORY_CAMPAIGN_CHAPTERS[ch - 1]!;
        if (ch >= next.storyChapterUnlocked && ch < STORY_CAMPAIGN_CHAPTERS.length) {
          next.storyChapterUnlocked = ch + 1;
        }
        next.forgeCrystals += def.rewardCrystals;
        zeniDelta = def.rewardZeni;
        passXpDelta = def.rewardPassXp;
      } else if (mode === "time_attack" && won) {
        const trialId = String(payload.trialId || "ta_dojo_sprint");
        const ms = Math.max(1000, Math.floor(Number(payload.elapsedMs) || 30000));
        const prev = next.timeAttackBestMs[trialId];
        if (!prev || ms < prev) next.timeAttackBestMs[trialId] = ms;
        zeniDelta = 260;
        passXpDelta = 120;
      } else if (mode === "gravity_training" && won) {
        const today = new Date().toISOString().slice(0, 10);
        if (next.gravityTrainingDate !== today) {
          next.gravityTrainingDate = today;
          skillPointsDelta = 1;
          zeniDelta = 180;
        }
      } else if (mode === "chaos_weekly" && won) {
        zeniDelta = 360;
        next.forgeCrystals += 2;
        passXpDelta = 180;
      } else if ((mode === "team_tag" || mode === "coop_raid" || mode === "balanced_pvp") && won) {
        zeniDelta = mode === "coop_raid" ? 420 : 240;
        if (mode === "coop_raid") next.forgeCrystals += 3;
        passXpDelta = 160;
      }

      if (payload.ranked) {
        const oppElo = Math.max(500, Math.min(3500, Math.floor(Number(payload.oppElo) || next.eloRating)));
        const delta = computeEloDelta(next.eloRating, oppElo, won);
        next.eloRating = Math.max(100, next.eloRating + delta);
        if (won) next.rankedWins += 1;
        else next.rankedLosses += 1;
        if (next.placementMatches < 5) next.placementMatches += 1;
      }

      const existingRiv = next.rivalries.find((r) => r.opponentName === opponentName);
      if (existingRiv) {
        if (won) existingRiv.wins += 1;
        else existingRiv.losses += 1;
        existingRiv.lastPlayedAt = new Date().toISOString();
      } else {
        next.rivalries.unshift({
          opponentName,
          wins: won ? 1 : 0,
          losses: won ? 0 : 1,
          lastPlayedAt: new Date().toISOString(),
        });
        if (next.rivalries.length > 20) next.rivalries.length = 20;
      }

      if (payload.ghostSample && typeof payload.ghostSample === "object") {
        const gs = payload.ghostSample as Record<string, number>;
        const n = Math.min(20, next.ghostProfile.samples);
        next.ghostProfile = {
          jumpRate: Number(((next.ghostProfile.jumpRate * n + (gs.jumpRate || 0.25)) / (n + 1)).toFixed(2)),
          kiRate: Number(((next.ghostProfile.kiRate * n + (gs.kiRate || 0.25)) / (n + 1)).toFixed(2)),
          guardRate: Number(((next.ghostProfile.guardRate * n + (gs.guardRate || 0.2)) / (n + 1)).toFixed(2)),
          aggression: Number(((next.ghostProfile.aggression * n + (gs.aggression || 0.55)) / (n + 1)).toFixed(2)),
          samples: next.ghostProfile.samples + 1,
        };
      }

      return { ok: true, nextV10: next, zeniDelta, passXpDelta, skillPointsDelta };
    }
    case "add_friend": {
      const target = String(payload.username || "").trim().slice(0, 24);
      if (!target || target.toLowerCase() === ctx.username.toLowerCase()) {
        return { ok: false, error: "invalid_friend" };
      }
      if (!next.friends.includes(target)) next.friends.push(target);
      return { ok: true, nextV10: next, message: `${target} ajouté à vos amis.` };
    }
    case "remove_friend": {
      const target = String(payload.username || "").trim();
      next.friends = next.friends.filter((f) => f !== target);
      return { ok: true, nextV10: next };
    }
    case "set_mentor": {
      const mentor = String(payload.mentorName || "").trim().slice(0, 24);
      if (!mentor || mentor.toLowerCase() === ctx.username.toLowerCase()) {
        return { ok: false, error: "invalid_mentor" };
      }
      if (next.mentorName) return { ok: false, error: "mentor_already_set" };
      next.mentorName = mentor;
      return {
        ok: true,
        nextV10: next,
        zeniDelta: 200,
        message: `Mentor ${mentor} lié ! +200 Zeni de bienvenue.`,
      };
    }
    default:
      return { ok: false, error: "unknown_v10_action" };
  }
}
