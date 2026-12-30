// SPDX-License-Identifier: Apache-2.0
import {
  BACK_FRAME_INDEX,
  BOOTS_FRAME_INDEX,
  BOTTOM_FRAME_INDEX,
  FACE_STYLE_FRAMES,
  FIGHTER_LAYER_EXCLUDED_FRAMES,
  FIGHTER_LAYER_FRAME_COUNTS,
  GLOVES_FRAME_INDEX,
  HAIR_FRAME_INDEX,
  MAP_ASSET_URLS,
  MASK_FRAME_INDEX,
  TOP_FRAME_MAP,
} from "./asset-manifest";
import type {
  AchievementDef,
  AchievementState,
  AiRole,
  AppearanceConfig,
  ArenaMapDef,
  AssistDefinition,
  AssistId,
  BattlePassState,
  BattlePassTierDef,
  BossRaidDef,
  ComputedStats,
  CosmeticItem,
  CustomAiFighterDef,
  DailyQuestKind,
  DailyQuestState,
  DailyShopOffer,
  MovesetLoadout,
  PassiveSkillId,
  PlatformRect,
  RarityTier,
  SkillSlotId,
  SpecialTechId,
  TournamentRoundDef,
  TransformationConfig,
  UltimateTechId,
  UnlockableWeaponId,
  WeaponDefinition,
  WeaponId,
} from "./types";

export const STARTING_ZENI = 100;
export const STARTING_RYOKI = STARTING_ZENI;
export const DAILY_LOGIN_REWARD = 100;
export const PVP_STAKE = 10;
export const PVP_WIN_GROSS_REWARD = 30;
export const PVP_WIN_NET_DELTA = PVP_WIN_GROSS_REWARD - PVP_STAKE; // +20 Zeni
export const PVP_LOSS_NET_DELTA = -PVP_STAKE; // -10 Zeni
export const BR_MINION_REWARD_ZENI = 15;
export const BR_MINION_REWARD_XP = 25;
export const BR_WORLD_BOSS_REWARD_ZENI = 150;
export const BR_WORLD_BOSS_REWARD_XP = 140;
export const BR_WORLD_BOSS_REWARD_PASS_XP = 160;
export const TORI_KYO_MIN_LEVEL = 80;

export const BATTLE_PASS_SEASON_ID = "s1_dragon_pixel";
export const BATTLE_PASS_SEASON_NAME = "Saison 1 : Éveil Dragon Pixel";
export const BATTLE_PASS_MAX_TIER = 20;
export const BATTLE_PASS_XP_PER_TIER = 150;
export const BATTLE_PASS_PREMIUM_PRICE = 1500;

export const RARITY_PRICES: Record<RarityTier, number> = {
  base: 0,
  commun: 250,
  rare: 750,
  ultra_rare: 2500,
  legendaire: 7500,
  tori_kyo: 25000,
};

export const RARITY_LABELS: Record<RarityTier, string> = {
  base: "Base",
  commun: "Commun",
  rare: "Rare",
  ultra_rare: "Ultra Rare",
  legendaire: "Légendaire",
  tori_kyo: "Tori-Kyo",
};

export const COSMETIC_SLOT_LABELS: Record<CosmeticItem["slot"], string> = {
  hair: "Cheveux",
  hat: "Chapeau / Casque",
  head: "Attributs Tête",
  mask: "Masque / Visière",
  top: "Haut / Armure",
  overtop: "Veste / Sur-armure",
  overall: "Combinaison / Manteau",
  design: "Emblème / Motif",
  belt: "Ceinture",
  bottom: "Pantalon",
  boots: "Bottes",
  gloves: "Gants",
  back: "Dos / Cape / Ailes",
  aura: "Aura",
  ki_color: "Couleur Ki",
};

export const RARITY_COLORS: Record<RarityTier, string> = {
  base: "#94a3b8",
  commun: "#cbd5e1",
  rare: "#38bdf8",
  ultra_rare: "#a855f7",
  legendaire: "#f59e0b",
  tori_kyo: "#f43f5e",
};

export function battleRoyaleKillReward(streak: number): number {
  const safe = Math.max(1, Math.floor(streak));
  return 10 + (safe - 1) * 5;
}

export function xpRequiredForLevel(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return 80 + (safe - 1) * 45;
}

export function skillPointPurchaseCost(totalAlreadyBought: number): number {
  const safe = Math.max(0, Math.floor(totalAlreadyBought));
  return 60 + safe * 25;
}

export const EVOLUTION_TITLES: readonly string[] = [
  "Recrue",
  "Guerrier Z",
  "Élite Martiale",
  "Super Combattant",
  "Maître du Ki",
  "Champion Arena",
  "Éveil Divin",
  "Souverain Cristal",
  "Légende Galactique",
  "Transcendant",
  "Tori-Kyo Absolu",
] as const;

export const MAX_EVOLUTION_RANK = EVOLUTION_TITLES.length - 1;

export function evolutionRankTitle(rank: number): string {
  const safe = Math.max(0, Math.min(MAX_EVOLUTION_RANK, Math.floor(rank)));
  return EVOLUTION_TITLES[safe] ?? "Recrue";
}

export function evolutionUpgradeCost(currentRank: number): number {
  const safe = Math.max(0, Math.floor(currentRank));
  return 150 + safe * 125;
}

export function evolutionMinLevel(currentRank: number): number {
  const safe = Math.max(0, Math.floor(currentRank));
  return Math.max(1, (safe + 1) * 2);
}

export const PASSIVE_SKILLS: readonly {
  id: PassiveSkillId;
  label: string;
  desc: string;
  maxLevel: number;
  accent: string;
}[] = [
  {
    id: "combo_mastery",
    label: "Maîtrise Combo",
    desc: "+6 % dégâts par niveau sur les enchaînements de 3+ coups",
    maxLevel: 10,
    accent: "#fb923c",
  },
  {
    id: "ki_regen",
    label: "Flux de Ki",
    desc: "+0,6 Ki/s passif en combat et charge accélérée",
    maxLevel: 10,
    accent: "#38bdf8",
  },
  {
    id: "perfect_parry",
    label: "Garde Parfaite",
    desc: "+4 Ki bonus et contre-étourdissement prolongé sur parade",
    maxLevel: 10,
    accent: "#22c55e",
  },
] as const;

export interface SpecialTechniqueDef {
  id: SpecialTechId;
  name: string;
  desc: string;
  kiCost: number;
  damageLabel: string;
  speedLabel: string;
  rangeLabel: string;
  effectTag: string;
  effectDetail: string;
  tacticalTip: string;
  guardBreak?: boolean;
  homing?: boolean;
  hits: number;
  accent: string;
}

export const SPECIAL_TECHNIQUES: readonly SpecialTechniqueDef[] = [
  {
    id: "ki_volley",
    name: "Salve Ki (x3)",
    desc: "Rafale de 3 tirs d'énergie rapides",
    kiCost: 8,
    damageLabel: "3 × 48 % (144 %)",
    speedLabel: "Rapide (680 px/s)",
    rangeLabel: "Moyenne-Longue",
    effectTag: "Multi-coups (3 projectiles)",
    effectDetail:
      "Tire 3 boules de Ki en léger éventail qui couvrent les sauts et appliquent le statut élémentaire de votre aura.",
    tacticalTip:
      "Idéal pour mettre la pression à mi-distance, empêcher une approche ou gratter la garde.",
    hits: 3,
    accent: "#38bdf8",
  },
  {
    id: "shuriken_seal",
    name: "Shuriken Sceau",
    desc: "Projectiles ultra-rapides à longue portée",
    kiCost: 7,
    damageLabel: "95 % (impact net)",
    speedLabel: "Ultra-rapide (900 px/s)",
    rangeLabel: "Très longue",
    effectTag: "Interruption éclair",
    effectDetail:
      "Projectile le plus rapide et le moins coûteux en Ki : traverse l'arène en ligne droite et applique le statut élémentaire de votre aura.",
    tacticalTip:
      "Parfait pour interrompre instantanément un ennemi qui charge son Ki ou prépare une technique.",
    hits: 1,
    accent: "#22d3ee",
  },
  {
    id: "rift_wave",
    name: "Onde de Faille",
    desc: "Large croissant d'énergie qui brise la garde",
    kiCost: 10,
    damageLabel: "115 % (perce-garde)",
    speedLabel: "Moyenne (600 px/s)",
    rangeLabel: "Large (rayon 24 px)",
    effectTag: "Brise-Garde garanti",
    effectDetail:
      "Envoie une large vague d'énergie qui ignore complètement la garde adverse, ouvre la défense et applique le statut élémentaire de votre aura.",
    tacticalTip:
      "Arme absolue contre les adversaires qui restent en garde ; enchaînez aussitôt au corps-à-corps.",
    guardBreak: true,
    hits: 1,
    accent: "#f43f5e",
  },
  {
    id: "spirit_orb",
    name: "Orbe Spirituel",
    desc: "Sphère d'énergie lourde à tête chercheuse lente",
    kiCost: 11,
    damageLabel: "125 % (impact lourd)",
    speedLabel: "Guidée (420 px/s)",
    rangeLabel: "Traque 3,1 s",
    effectTag: "Tête chercheuse",
    effectDetail:
      "Sphère puissante qui courbe sa trajectoire pour poursuivre automatiquement l'adversaire et applique le statut élémentaire de votre aura.",
    tacticalTip:
      "Lancez l'orbe puis foncez sur l'adversaire pour le piéger entre l'orbe et vos coups de mêlée.",
    homing: true,
    hits: 1,
    accent: "#a855f7",
  },
  {
    id: "fire_rush",
    name: "Ruée Poings de Feu",
    desc: "Charge fulgurante au corps-à-corps enflammé qui projette la cible",
    kiCost: 9,
    damageLabel: "135 % (corps-à-corps)",
    speedLabel: "Charge 780 px/s",
    rangeLabel: "Courte-Moyenne",
    effectTag: "Ruée Mêlée + Brûlure",
    effectDetail:
      "Propulse votre guerrier vers l'avant dans un déluge de coups enflammés qui perforent les hordes et projettent violemment la cible.",
    tacticalTip:
      "Parfait pour conclure un combo de mêlée ou traverser une vague d'ennemis groupés.",
    hits: 3,
    accent: "#fb923c",
  },
  {
    id: "ki_barrier",
    name: "Barrière Protectrice",
    desc: "Dôme d'énergie répulsif qui repousse tous les ennemis proches",
    kiCost: 10,
    damageLabel: "90 % (zone 360°)",
    speedLabel: "Instantané",
    rangeLabel: "Autour de soi (140 px)",
    effectTag: "Onde Évasive + Bouclier",
    effectDetail:
      "Déploie un bouclier sphérique (invulnérabilité courte) qui brise l'encerclement, repousse tous les ennemis autour et détruit les projectiles.",
    tacticalTip:
      "Indispensable en mode Vagues WOTU et Battle Royale pour s'extraire d'un encerclement.",
    guardBreak: true,
    hits: 1,
    accent: "#38bdf8",
  },
  {
    id: "wolf_claws",
    name: "Griffes Sauvages",
    desc: "Enchaînement lacérant multi-coups à portée moyenne",
    kiCost: 8,
    damageLabel: "4 × 35 % (140 %)",
    speedLabel: "Très rapide",
    rangeLabel: "Moyenne (135 px)",
    effectTag: "Lacération 4 coups",
    effectDetail:
      "Déchaîne 4 coups de griffes d'énergie consécutifs devant vous, faisant grimper le compteur de combo et brisant la posture ennemie.",
    tacticalTip:
      "Idéal pour enchaîner immédiatement après un Z-Vanish dans le dos de l'adversaire.",
    hits: 4,
    accent: "#f472b6",
  },
] as const;

export interface UltimateTechniqueDef {
  id: UltimateTechId;
  name: string;
  desc: string;
  kiCostLabel: string;
  damageLabel: string;
  speedLabel: string;
  effectTag: string;
  effectDetail: string;
  tacticalTip: string;
  guardBreak: boolean;
  homing?: boolean;
  hits: number;
  accent: string;
}

export const ULTIMATE_TECHNIQUES: readonly UltimateTechniqueDef[] = [
  {
    id: "hyper_beam",
    name: "Rayon Hyper Ki",
    desc: "Faisceau massif brise-garde à haute vitesse",
    kiCostLabel: "45 % Ki max (min. 15)",
    damageLabel: "10,5× Force",
    speedLabel: "Très rapide (840 px/s)",
    effectTag: "Faisceau géant + Brise-Garde",
    effectDetail:
      "Projette un rayon massif (rayon 34 px) à haute vitesse qui brise toute garde et déclenche une explosion à l'impact.",
    tacticalTip:
      "Le meilleur finisseur en ligne droite juste après un coup lourd ou une parade parfaite.",
    guardBreak: true,
    hits: 1,
    accent: "#facc15",
  },
  {
    id: "super_nova",
    name: "Super Nova",
    desc: "Orbe géante explosive à dégâts de zone massifs",
    kiCostLabel: "45 % Ki max (min. 15)",
    damageLabel: "12,1× Force (+15 %)",
    speedLabel: "Guidée (440 px/s)",
    effectTag: "Tête chercheuse + Zone + Brise-Garde",
    effectDetail:
      "Déploie une sphère titanesque (rayon 46 px) à tête chercheuse qui inflige les plus gros dégâts bruts des ultimes et pulvérise la garde.",
    tacticalTip:
      "Redoutable contre les cibles aériennes mobiles ou pour renverser un Battle Royale.",
    guardBreak: true,
    homing: true,
    hits: 1,
    accent: "#fb923c",
  },
  {
    id: "thunder_storm",
    name: "Tempête Météore",
    desc: "Salve de 5 rayons concentrés en éventail",
    kiCostLabel: "45 % Ki max (min. 15)",
    damageLabel: "5 × 3,8× Force (180 %)",
    speedLabel: "Rapide en éventail (760 px/s)",
    effectTag: "5 rayons éventail + Brise-Garde",
    effectDetail:
      "Tire 5 faisceaux en éventail qui balaient toute la hauteur de l'arène, chaque rayon brisant la garde. Dégâts cumulatifs dévastateurs à bout portant.",
    tacticalTip:
      "Déclenchez à courte portée pour que les 5 rayons touchent ensemble, ou contre plusieurs ennemis.",
    guardBreak: true,
    hits: 5,
    accent: "#38bdf8",
  },
  {
    id: "dragon_fist",
    name: "Poing du Dragon",
    desc: "Charge transperçante entourée d'un dragon d'énergie doré explosif",
    kiCostLabel: "45 % Ki max (min. 15)",
    damageLabel: "13,2× Force (+26 %)",
    speedLabel: "Ruée 980 px/s",
    effectTag: "Perforation + Méga-Explosion",
    effectDetail:
      "Votre guerrier fonce en invulnérabilité totale enveloppé d'un dragon d'énergie géant qui pulvérise la garde et déclenche une explosion de 18 frames.",
    tacticalTip:
      "Ultime de corps-à-corps ultime pour anéantir un Boss ou traverser toute une vague d'ennemis.",
    guardBreak: true,
    hits: 1,
    accent: "#f59e0b",
  },
] as const;

export function auraElementalEffectInfo(auraStyle: string): {
  status: "burn" | "shock" | "slow";
  label: string;
  color: string;
  effectText: string;
} {
  if (auraStyle.includes("flame") || auraStyle.includes("super")) {
    return {
      status: "burn",
      label: "Brûlure",
      color: "#f97316",
      effectText: "Inflige 4,5 dégâts/s pendant 4 s après vos attaques Spéciales et Ultimes.",
    };
  }
  if (auraStyle.includes("lightning") || auraStyle.includes("pulse")) {
    return {
      status: "shock",
      label: "Choc Électrique",
      color: "#facc15",
      effectText: "Paralyse et ralentit l'ennemi de 60 % pendant 1,4 s après vos Spéciales et Ultimes.",
    };
  }
  return {
    status: "slow",
    label: "Gel / Pression Ki",
    color: "#38bdf8",
    effectText: "Ralentit les déplacements adverses de 32 % pendant 3,5 s après vos Spéciales et Ultimes.",
  };
}

export const ASSIST_ALLIES: readonly AssistDefinition[] = [
  {
    id: "neff",
    name: "Neff",
    attackName: "Salve Éclair",
    desc: "Apparaît en soutien et décoche une rafale de 3 tirs d'énergie rapides.",
    portraitKey: "neff",
    tech: "ki_volley",
    hairStyle: "spiky_base",
    hairColor: "#0f172a",
    topStyle: "gi_turtle",
    topColor: "#f97316",
    backStyle: "scarf_wind",
    backColor: "#ef4444",
    auraColor: "#38bdf8",
    weapon: "gants",
  },
  {
    id: "bushido",
    name: "Bushido",
    attackName: "Sceau Tranchant",
    desc: "Projette un shuriken de sceau ultra-rapide qui interrompt les charges adverses.",
    portraitKey: "bushido",
    tech: "shuriken_seal",
    hairStyle: "ponytail",
    hairColor: "#0f172a",
    topStyle: "vest_fusion",
    topColor: "#0f172a",
    backStyle: "sword_sheath",
    backColor: "#cbd5e1",
    auraColor: "#22d3ee",
    weapon: "katana",
  },
  {
    id: "inazuma",
    name: "Inazuma",
    attackName: "Orbe Foudroyant",
    desc: "Lance une sphère d'énergie à tête chercheuse qui presse l'ennemi en continu.",
    portraitKey: "inazuma",
    tech: "spirit_orb",
    hairStyle: "long_wild",
    hairColor: "#38bdf8",
    topStyle: "crystal_plate",
    topColor: "#0284c7",
    backStyle: "wings_energy",
    backColor: "#38bdf8",
    auraColor: "#60a5fa",
    weapon: "lance",
  },
  {
    id: "dark_neff",
    name: "Dark Neff",
    attackName: "Faille Écarlate",
    desc: "Envoie une onde de faille brise-garde qui ouvre la défense de l'adversaire.",
    portraitKey: "dark_neff",
    tech: "rift_wave",
    hairStyle: "spiky_ascended",
    hairColor: "#f43f5e",
    topStyle: "royal_cape",
    topColor: "#1e293b",
    backStyle: "cape_hero",
    backColor: "#991b1b",
    auraColor: "#a855f7",
    weapon: "epee",
  },
  {
    id: "black_crystal",
    name: "BlackCrystal",
    attackName: "Jugement Dimensionnel",
    desc: "Projette une onde cosmique brise-garde à forte puissance de recul.",
    portraitKey: "black_crystal",
    tech: "rift_wave",
    hairStyle: "divine_spike",
    hairColor: "#facc15",
    topStyle: "god_robe",
    topColor: "#312e81",
    backStyle: "wings_dragon",
    backColor: "#f59e0b",
    auraColor: "#ec4899",
    weapon: "faux",
  },
  {
    id: "ray",
    name: "Ray",
    attackName: "Tir de Couverture",
    desc: "Couvre tes déplacements avec une salve de tirs Ki de précision.",
    portraitKey: "ray",
    tech: "ki_volley",
    hairStyle: "widow",
    hairColor: "#e2e8f0",
    topStyle: "royal_cape",
    topColor: "#475569",
    backStyle: "none",
    backColor: "#475569",
    auraColor: "#facc15",
    weapon: "pistolet",
  },
] as const;

export const ASSIST_BY_ID = new Map(ASSIST_ALLIES.map((a) => [a.id, a]));

export const TOURNAMENT_ROUNDS: readonly TournamentRoundDef[] = [
  {
    round: 1,
    stageLabel: "Quart de finale",
    opponentId: "ray",
    name: "Ray",
    title: "Tireur d'Élite",
    mapId: "emerald_forest",
    hpMultiplier: 1.05,
    forceMultiplier: 0.92,
    rewardZeni: 40,
    rewardPassXp: 70,
  },
  {
    round: 2,
    stageLabel: "Demi-finale",
    opponentId: "bushido",
    name: "Bushido",
    title: "Sabreur de Bambou",
    mapId: "bamboo_forest",
    hpMultiplier: 1.25,
    forceMultiplier: 1.04,
    rewardZeni: 65,
    rewardPassXp: 95,
  },
  {
    round: 3,
    stageLabel: "Finale",
    opponentId: "inazuma",
    name: "Inazuma",
    title: "Foudre du Pic Glacé",
    mapId: "snow_peak",
    hpMultiplier: 1.45,
    forceMultiplier: 1.15,
    rewardZeni: 100,
    rewardPassXp: 130,
  },
  {
    round: 4,
    stageLabel: "Super Finale",
    opponentId: "black_crystal",
    name: "BlackCrystal",
    title: "Tenant du Titre Tenkaichi",
    mapId: "namek_violet",
    hpMultiplier: 1.75,
    forceMultiplier: 1.28,
    rewardZeni: 200,
    rewardPassXp: 220,
  },
] as const;

export const ACHIEVEMENTS_CATALOG: readonly AchievementDef[] = [
  {
    id: "ach_first_pvp",
    title: "Premier Sang",
    desc: "Remporter 1 victoire en duel PvP 1v1.",
    rewardTitle: "Duelliste",
    rewardZeni: 60,
    target: 1,
    metric: "pvp_wins",
  },
  {
    id: "ach_pvp_veteran",
    title: "Champion de l'Arène",
    desc: "Cumuler 10 victoires en duel PvP 1v1.",
    rewardTitle: "Gladiateur Z",
    rewardZeni: 180,
    target: 10,
    metric: "pvp_wins",
  },
  {
    id: "ach_br_hunter",
    title: "Chasseur Royale",
    desc: "Réussir 15 K.O. cumulés en Battle Royale.",
    rewardTitle: "Survivant",
    rewardZeni: 120,
    target: 15,
    metric: "br_kills",
  },
  {
    id: "ach_br_streak",
    title: "Inarrêtable",
    desc: "Atteindre une série de 5 K.O. d'affilée en Battle Royale.",
    rewardTitle: "Fureur Royale",
    rewardZeni: 150,
    target: 5,
    metric: "br_streak",
  },
  {
    id: "ach_boss_slayer",
    title: "Chasseur de Boss",
    desc: "Vaincre 1 Boss Raid en mode 2 phases.",
    rewardTitle: "Briseur de Boss",
    rewardZeni: 120,
    target: 1,
    metric: "boss_wins",
  },
  {
    id: "ach_boss_legend",
    title: "Fléau des Gardiens",
    desc: "Vaincre 5 Boss Raids au total.",
    rewardTitle: "Légende Raid",
    rewardZeni: 280,
    target: 5,
    metric: "boss_wins",
  },
  {
    id: "ach_tenkaichi",
    title: "Vainqueur Tenkaichi",
    desc: "Remporter les 4 manches d'un Tournoi Tenkaichi.",
    rewardTitle: "Champion Tenkaichi",
    rewardZeni: 300,
    target: 1,
    metric: "tournament_wins",
  },
  {
    id: "ach_combo_king",
    title: "Roi du Combo",
    desc: "Réaliser un enchaînement de 10+ hits en combat.",
    rewardTitle: "Maître Combo",
    rewardZeni: 140,
    target: 10,
    metric: "best_combo",
  },
  {
    id: "ach_parry_master",
    title: "Bouclier Parfait",
    desc: "Réussir 10 Parades Parfaites en carrière.",
    rewardTitle: "Instinct Parfait",
    rewardZeni: 160,
    target: 10,
    metric: "total_parries",
  },
  {
    id: "ach_collector",
    title: "Garde-Robe Z",
    desc: "Posséder 8 objets cosmétiques débloqués.",
    rewardTitle: "Icône Style",
    rewardZeni: 150,
    target: 8,
    metric: "owned_cosmetics",
  },
  {
    id: "ach_awakened",
    title: "Éveil Supérieur",
    desc: "Atteindre le Rang d'Évolution 3.",
    rewardTitle: "Super Éveillé",
    rewardZeni: 220,
    target: 3,
    metric: "evolution_rank",
  },
  {
    id: "ach_level_10",
    title: "Guerrier Confirmé",
    desc: "Atteindre le Niveau 10 dans Dragon Pixel.",
    rewardTitle: "Vétéran Pixel",
    rewardZeni: 200,
    target: 10,
    metric: "level",
  },
] as const;

export function computeAchievements(input: {
  pvpWins: number;
  brKills: number;
  brBestStreak: number;
  bossWins: number;
  tournamentWins: number;
  bestCombo: number;
  totalParries: number;
  ownedCosmeticsCount: number;
  evolutionRank: number;
  level: number;
  claimedIds: readonly string[];
}): { list: AchievementState[]; claimableCount: number } {
  const claimedSet = new Set(input.claimedIds);
  let claimableCount = 0;
  const list = ACHIEVEMENTS_CATALOG.map((ach) => {
    let progress = 0;
    switch (ach.metric) {
      case "pvp_wins":
        progress = input.pvpWins;
        break;
      case "br_kills":
        progress = input.brKills;
        break;
      case "br_streak":
        progress = input.brBestStreak;
        break;
      case "boss_wins":
        progress = input.bossWins;
        break;
      case "tournament_wins":
        progress = input.tournamentWins;
        break;
      case "best_combo":
        progress = input.bestCombo;
        break;
      case "total_parries":
        progress = input.totalParries;
        break;
      case "owned_cosmetics":
        progress = input.ownedCosmeticsCount;
        break;
      case "evolution_rank":
        progress = input.evolutionRank;
        break;
      case "level":
        progress = input.level;
        break;
    }
    const unlocked = progress >= ach.target;
    const claimed = claimedSet.has(ach.id);
    if (unlocked && !claimed) claimableCount++;
    return {
      ...ach,
      progress: Math.min(ach.target, progress),
      unlocked,
      claimed,
    };
  });
  return { list, claimableCount };
}

export const DEFAULT_LOADOUT: MovesetLoadout = {
  special1: "ki_volley",
  special2: "rift_wave",
  ultimate: "hyper_beam",
  assistId: "neff",
};

export function sanitizeLoadout(raw: unknown): MovesetLoadout {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<MovesetLoadout>;
  const validSpec = new Set<SpecialTechId>(SPECIAL_TECHNIQUES.map((s) => s.id));
  const validUlt = new Set<UltimateTechId>(ULTIMATE_TECHNIQUES.map((u) => u.id));
  const validAssist = new Set<AssistId>(ASSIST_ALLIES.map((a) => a.id));
  return {
    special1:
      obj.special1 && validSpec.has(obj.special1) ? obj.special1 : DEFAULT_LOADOUT.special1,
    special2:
      obj.special2 && validSpec.has(obj.special2) ? obj.special2 : DEFAULT_LOADOUT.special2,
    ultimate:
      obj.ultimate && validUlt.has(obj.ultimate) ? obj.ultimate : DEFAULT_LOADOUT.ultimate,
    assistId:
      obj.assistId && validAssist.has(obj.assistId) ? obj.assistId : DEFAULT_LOADOUT.assistId,
  };
}

export function sanitizeClanTag(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 6);
}

export const BASE_STATS = {
  hp: 100,
  force: 2,
  speed: 1,
  ki: 10,
  competence: 1,
} as const;

export const STAT_STEP = {
  hp: 10,
  force: 0.25,
  speed: 1,
  ki: 5,
  competence: 1,
} as const;

export function computeStats(input: {
  statHpUpgrades: number;
  statForceUpgrades: number;
  statSpeedUpgrades: number;
  statKiUpgrades: number;
  statCompetenceLevel: number;
  toriKyoLevel: number;
  evolutionRank?: number;
  passiveComboLevel?: number;
  passiveKiRegenLevel?: number;
  passiveParryLevel?: number;
}): ComputedStats {
  const evoRank = Math.max(0, Math.min(MAX_EVOLUTION_RANK, Math.floor(input.evolutionRank ?? 0)));
  const comboLvl = Math.max(0, Math.floor(input.passiveComboLevel ?? 0));
  const kiRegenLvl = Math.max(0, Math.floor(input.passiveKiRegenLevel ?? 0));
  const parryLvl = Math.max(0, Math.floor(input.passiveParryLevel ?? 0));

  const evoHpBonus = evoRank * 15;
  const evoForceBonus = evoRank * 0.4;
  const evoKiBonus = evoRank * 4;

  const hp = BASE_STATS.hp + Math.max(0, input.statHpUpgrades) * STAT_STEP.hp + evoHpBonus;
  const force = Number(
    (
      BASE_STATS.force +
      Math.max(0, input.statForceUpgrades) * STAT_STEP.force +
      evoForceBonus
    ).toFixed(2),
  );
  const speed = BASE_STATS.speed + Math.max(0, input.statSpeedUpgrades) * STAT_STEP.speed;
  const ki = BASE_STATS.ki + Math.max(0, input.statKiUpgrades) * STAT_STEP.ki + evoKiBonus;
  const competence = Math.max(BASE_STATS.competence, input.statCompetenceLevel);
  const toriKyo = Math.max(0, input.toriKyoLevel);
  const canMaxSprint = speed >= 2;

  return {
    hp,
    force,
    speed,
    ki,
    competence,
    toriKyo,
    evolutionRank: evoRank,
    evolutionTitle: evolutionRankTitle(evoRank),
    critChance: Number(Math.min(0.45, 0.06 + evoRank * 0.03 + toriKyo * 0.02).toFixed(2)),
    kiRegenPerSec: Number((1.2 + kiRegenLvl * 0.6 + evoRank * 0.25).toFixed(2)),
    parryBonusKi: 12 + parryLvl * 4,
    comboDamageBonusPct: comboLvl * 6,
    canMaxSprint,
    walkSpeedPx: 190,
    runSpeedPx: 295 + Math.min(speed - 1, 12) * 14,
    sprintSpeedPx: canMaxSprint ? 440 + Math.min(speed - 2, 12) * 18 : 295,
  };
}

export const SKIN_PALETTE = [
  "#fff1e6",
  "#fde4cf",
  "#fbd3b6",
  "#f1c27d",
  "#e0ac69",
  "#c68642",
  "#a66a38",
  "#8d5524",
  "#6b3e1b",
  "#4a2810",
  "#b4e1fa",
  "#60a5fa",
  "#38bdf8",
  "#22d3ee",
  "#a3e635",
  "#4ade80",
  "#15803d",
  "#c084fc",
  "#a855f7",
  "#f472b6",
  "#f87171",
  "#dc2626",
  "#e2e8f0",
  "#94a3b8",
] as const;

export const COLOR_PALETTE = [
  "#020617",
  "#0f172a",
  "#1e293b",
  "#334155",
  "#64748b",
  "#94a3b8",
  "#cbd5e1",
  "#f8fafc",
  "#7f1d1d",
  "#b91c1c",
  "#dc2626",
  "#ef4444",
  "#f87171",
  "#fb7185",
  "#f43f5e",
  "#be123c",
  "#7c2d12",
  "#c2410c",
  "#ea580c",
  "#f97316",
  "#fb923c",
  "#fdba74",
  "#b45309",
  "#f59e0b",
  "#facc15",
  "#fde047",
  "#fef08a",
  "#a3e635",
  "#84cc16",
  "#4d7c0f",
  "#14532d",
  "#16a34a",
  "#22c55e",
  "#4ade80",
  "#10b981",
  "#14b8a6",
  "#0d9488",
  "#06b6d4",
  "#22d3ee",
  "#38bdf8",
  "#0284c7",
  "#1d4ed8",
  "#3b82f6",
  "#6366f1",
  "#4338ca",
  "#7e22ce",
  "#a855f7",
  "#ec4899",
] as const;

export const DEFAULT_APPEARANCE: AppearanceConfig = {
  fighterName: "Guerrier Z",
  bodyStyle: 0,
  stanceStyle: 0,
  faceStyle: 0,
  skinColor: "#f1c27d",
  irisColor: "#0f172a",
  hairStyle: "bald",
  hairColor: "#0f172a",
  hatStyle: "none",
  hatColor: "#ef4444",
  headStyle: "none",
  headColor: "#f1c27d",
  maskStyle: "none",
  maskColor: "#334155",
  topStyle: "none",
  topColor: "#f97316",
  overtopStyle: "none",
  overtopColor: "#f97316",
  overallStyle: "none",
  overallColor: "#1e293b",
  designStyle: "none",
  designColor: "#facc15",
  beltStyle: "none",
  beltColor: "#1d4ed8",
  bottomStyle: "none",
  bottomColor: "#f97316",
  bootsStyle: "none",
  bootsColor: "#1d4ed8",
  glovesStyle: "none",
  glovesColor: "#1d4ed8",
  backStyle: "none",
  backColor: "#ef4444",
  auraStyle: "aura_ki",
  auraColor: "#38bdf8",
  kiBlastColor: "#facc15",
};

export const DEFAULT_TRANSFORMATION: TransformationConfig = {
  name: "Super Éveil",
  hairStyle: "spiky_ascended",
  hairColor: "#facc15",
  irisColor: "#14b8a6",
  auraStyle: "aura_flame",
  auraColor: "#facc15",
  powerMultiplier: 1.35,
  speedMultiplier: 1.2,
  kiDrainPerSecond: 1.4,
};

export const WEAPON_ORDER: readonly UnlockableWeaponId[] = [
  "epee",
  "katana",
  "pistolet",
  "faux",
  "lance",
  "gants",
] as const;

export const WEAPONS: Record<UnlockableWeaponId, WeaponDefinition> = {
  epee: {
    id: "epee",
    name: "Épée",
    shortName: "Épée",
    description: "Lame lourde du futur : grands arcs tranchants et combo Brise-Garde.",
    comboName: "Tranche Céleste",
    range: 74,
    damageBonus: 1.5,
    speedBonus: 0,
    primaryColor: "#e2e8f0",
    accentColor: "#38bdf8",
  },
  katana: {
    id: "katana",
    name: "Katana, Shuriken & Kunai (Sceau)",
    shortName: "Katana",
    description: "Enchaînements rapides au sabre, shuriken et kunai à sceau d'énergie.",
    comboName: "Tempête de Sceaux",
    range: 68,
    damageBonus: 1.1,
    speedBonus: 22,
    primaryColor: "#cbd5e1",
    accentColor: "#f43f5e",
    hasProjectile: true,
    projectileLabel: "Shuriken / Kunai",
  },
  pistolet: {
    id: "pistolet",
    name: "Pistolet Ki",
    shortName: "Pistolet",
    description: "Tirs rapides concentrés en énergie à moyenne et longue portée.",
    comboName: "Salve Astrale",
    range: 56,
    damageBonus: 0.9,
    speedBonus: 16,
    primaryColor: "#475569",
    accentColor: "#22d3ee",
    hasProjectile: true,
    projectileLabel: "Tir Ki",
  },
  faux: {
    id: "faux",
    name: "Faux",
    shortName: "Faux",
    description: "Grande portée en croissant d'énergie et projection de faille dimensionnelle.",
    comboName: "Faille Rosée",
    range: 88,
    damageBonus: 2.0,
    speedBonus: -10,
    primaryColor: "#ec4899",
    accentColor: "#a855f7",
    hasProjectile: true,
    projectileLabel: "Onde de Faille",
  },
  lance: {
    id: "lance",
    name: "Lance",
    shortName: "Lance",
    description: "Estoc perforant et contrôle aérien longue distance.",
    comboName: "Percée Divine",
    range: 92,
    damageBonus: 1.6,
    speedBonus: 8,
    primaryColor: "#facc15",
    accentColor: "#fb923c",
  },
  gants: {
    id: "gants",
    name: "Gants de boxe",
    shortName: "Gants",
    description: "Rafale de coups rapprochés et multiplicateur de combo accéléré.",
    comboName: "Météore Poings",
    range: 54,
    damageBonus: 1.3,
    speedBonus: 28,
    primaryColor: "#ef4444",
    accentColor: "#facc15",
  },
};

const NAMED_COSMETIC_CATALOG: readonly CosmeticItem[] = [
  // BASE (free at character creation by default — starts blank, configurable via Admin Studio)
  { id: "hair_bald", slot: "hair", name: "Sans Cheveux (Rasé)", rarity: "base", price: RARITY_PRICES.base, previewColor: "#f1c27d", styleKey: "bald" },
  { id: "hair_spiky_base", slot: "hair", name: "Pointes Classiques", rarity: "base", price: RARITY_PRICES.base, previewColor: "#0f172a", styleKey: "spiky_base" },
  { id: "hair_widow", slot: "hair", name: "Pointes Dressées", rarity: "base", price: RARITY_PRICES.base, previewColor: "#1e293b", styleKey: "widow" },
  { id: "hair_spiky_ascended", slot: "hair", name: "Longue Crinière Hérissée", rarity: "base", price: RARITY_PRICES.base, previewColor: "#facc15", styleKey: "spiky_ascended" },
  { id: "hat_none", slot: "hat", name: "Sans Chapeau", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "head_none", slot: "head", name: "Aucun Attribut", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "mask_none", slot: "mask", name: "Sans Masque", rarity: "base", price: RARITY_PRICES.base, previewColor: "#94a3b8", styleKey: "none" },
  { id: "mask_bandana", slot: "mask", name: "Masque Crâne Blanc", rarity: "base", price: RARITY_PRICES.base, previewColor: "#f8fafc", styleKey: "bandana" },
  { id: "top_none", slot: "top", name: "Torse Nu (Sans Haut)", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "top_gi_turtle", slot: "top", name: "Sous-Tenue Manches Longues", rarity: "base", price: RARITY_PRICES.base, previewColor: "#f97316", styleKey: "gi_turtle" },
  { id: "top_tunic_basic", slot: "top", name: "T-Shirt Manches Courtes", rarity: "base", price: RARITY_PRICES.base, previewColor: "#3b82f6", styleKey: "tunic" },
  { id: "overtop_none", slot: "overtop", name: "Sans Veste", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "overall_none", slot: "overall", name: "Sans Combinaison", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "design_none", slot: "design", name: "Sans Emblème", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "belt_none", slot: "belt", name: "Sans Ceinture", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "bottom_none", slot: "bottom", name: "Sans Pantalon", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "bottom_pants_gi", slot: "bottom", name: "Pantalon Arts Martiaux", rarity: "base", price: RARITY_PRICES.base, previewColor: "#f97316", styleKey: "pants_gi" },
  { id: "boots_none", slot: "boots", name: "Pieds Nus", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "boots_classic", slot: "boots", name: "Bottes de Combat", rarity: "base", price: RARITY_PRICES.base, previewColor: "#1d4ed8", styleKey: "boots_classic" },
  { id: "gloves_none", slot: "gloves", name: "Mains Nues", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "gloves_wrist", slot: "gloves", name: "Gants Courts", rarity: "base", price: RARITY_PRICES.base, previewColor: "#1d4ed8", styleKey: "wrist_bands" },
  { id: "back_none", slot: "back", name: "Aucun Accessoire", rarity: "base", price: RARITY_PRICES.base, previewColor: "#64748b", styleKey: "none" },
  { id: "aura_ki", slot: "aura", name: "Aura Ki Basique", rarity: "base", price: RARITY_PRICES.base, previewColor: "#38bdf8", styleKey: "aura_ki" },
  { id: "ki_gold", slot: "ki_color", name: "Énergie Dorée", rarity: "base", price: RARITY_PRICES.base, previewColor: "#facc15", styleKey: "#facc15" },

  // COMMUN (250 Zeni)
  { id: "hair_ponytail", slot: "hair", name: "Crinière Arrière Hérissée", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#334155", styleKey: "ponytail" },
  { id: "mask_scouter", slot: "mask", name: "Masque Renard Kitsune", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#f8fafc", styleKey: "scouter" },
  { id: "top_armor_scout", slot: "top", name: "Plastron Épaulé", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#e2e8f0", styleKey: "armor_saiyan" },
  { id: "bottom_pants_armor", slot: "bottom", name: "Pagne de Combat", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#f8fafc", styleKey: "pants_armor" },
  { id: "gloves_tape", slot: "gloves", name: "Bras Blindé Asymétrique", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#f8fafc", styleKey: "bandages" },
  { id: "back_scarf_wind", slot: "back", name: "Queue de Singe / Saiyan", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#8d5524", styleKey: "scarf_wind" },
  { id: "ki_azure", slot: "ki_color", name: "Énergie Azur", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#38bdf8", styleKey: "#38bdf8" },
  { id: "ki_emerald", slot: "ki_color", name: "Énergie Émeraude", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#22c55e", styleKey: "#22c55e" },
  { id: "ki_orange", slot: "ki_color", name: "Énergie Solaire", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#f97316", styleKey: "#f97316" },
  { id: "ki_lime", slot: "ki_color", name: "Énergie Lime", rarity: "commun", price: RARITY_PRICES.commun, previewColor: "#84cc16", styleKey: "#84cc16" },

  // RARE (750 Zeni)
  { id: "hair_long_wild", slot: "hair", name: "Cheveux Longs Décoiffés", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#0f172a", styleKey: "long_wild" },
  { id: "hair_cyber_crest", slot: "hair", name: "Coupe Courte Hérissée", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#22d3ee", styleKey: "cyber_crest" },
  { id: "mask_visor", slot: "mask", name: "Masque Spirale", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#f97316", styleKey: "visor" },
  { id: "top_vest_fusion", slot: "top", name: "Kimono Manches Longues", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#f8fafc", secondaryColor: "#facc15", styleKey: "vest_fusion" },
  { id: "top_crystal_plate", slot: "top", name: "Maillot Col Montant", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#38bdf8", secondaryColor: "#1e3a8a", styleKey: "crystal_plate" },
  { id: "bottom_pants_royal", slot: "bottom", name: "Pantalon Large Ceinturé", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#312e81", styleKey: "pants_royal" },
  { id: "boots_steel", slot: "boots", name: "Bottes Sombres Hautes", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#1e293b", styleKey: "boots_armor" },
  { id: "gloves_steel", slot: "gloves", name: "Gantelets Sombres", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#94a3b8", styleKey: "gauntlets_steel" },
  { id: "back_cape_hero", slot: "back", name: "Ailes de Démon", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#dc2626", styleKey: "cape_hero" },
  { id: "back_sword_sheath", slot: "back", name: "Ailes d'Ange", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#f8fafc", styleKey: "sword_sheath" },
  { id: "aura_flame", slot: "aura", name: "Aura Flamme Ardente", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#facc15", styleKey: "aura_flame" },
  { id: "aura_pulse", slot: "aura", name: "Aura Impulsion Ki", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#22d3ee", styleKey: "aura_pulse" },
  { id: "ki_violet", slot: "ki_color", name: "Énergie Namek Violet", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#a855f7", styleKey: "#a855f7" },
  { id: "ki_cyan", slot: "ki_color", name: "Énergie Cyan Glacé", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#22d3ee", styleKey: "#22d3ee" },
  { id: "ki_teal", slot: "ki_color", name: "Énergie Turquoise", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#14b8a6", styleKey: "#14b8a6" },
  { id: "ki_cobalt", slot: "ki_color", name: "Énergie Cobalt", rarity: "rare", price: RARITY_PRICES.rare, previewColor: "#3b82f6", styleKey: "#3b82f6" },

  // ULTRA RARE (2 500 Zeni)
  { id: "hair_ssj3", slot: "hair", name: "Coupe Courte Ébouriffée", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#facc15", styleKey: "cascade" },
  { id: "hair_flame_crown", slot: "hair", name: "Queue de Cheval Haute", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#f97316", styleKey: "flame_crown" },
  { id: "mask_shadow", slot: "mask", name: "Tête Citrouille", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#f97316", secondaryColor: "#16a34a", styleKey: "shadow_mask" },
  { id: "mask_dragon_fang", slot: "mask", name: "Masque Cyber-Crâne", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#e2e8f0", secondaryColor: "#38bdf8", styleKey: "dragon_fang" },
  { id: "top_royal_cape", slot: "top", name: "Plastron à Épaulières", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#f8fafc", secondaryColor: "#dc2626", styleKey: "royal_cape" },
  { id: "bottom_pants_shadow", slot: "bottom", name: "Queue de Serpent Naga", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#22c55e", styleKey: "pants_shadow" },
  { id: "boots_cyber", slot: "boots", name: "Jambières Blindées", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#06b6d4", styleKey: "boots_cyber" },
  { id: "back_wings_energy", slot: "back", name: "Grandes Ailes Blanches", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#f8fafc", secondaryColor: "#38bdf8", styleKey: "wings_energy" },
  { id: "aura_lightning", slot: "aura", name: "Aura Éclairs", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#60a5fa", styleKey: "aura_lightning" },
  { id: "ki_rose", slot: "ki_color", name: "Énergie Rosée", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#ec4899", styleKey: "#ec4899" },
  { id: "ki_indigo", slot: "ki_color", name: "Énergie Indigo", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#6366f1", styleKey: "#6366f1" },
  { id: "ki_shadow", slot: "ki_color", name: "Énergie Ténèbres", rarity: "ultra_rare", price: RARITY_PRICES.ultra_rare, previewColor: "#0f172a", styleKey: "#0f172a" },

  // LEGENDAIRE (7 500 Zeni)
  { id: "hair_divine_spike", slot: "hair", name: "Pointes Moyennes", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#f43f5e", styleKey: "divine_spike" },
  { id: "mask_oni", slot: "mask", name: "Casque Spartiate", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#f59e0b", secondaryColor: "#dc2626", styleKey: "oni_mask" },
  { id: "mask_cyber_helm", slot: "mask", name: "Casque Chevalier", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#f8fafc", secondaryColor: "#38bdf8", styleKey: "cyber_helm" },
  { id: "top_god_robe", slot: "top", name: "Tunique Manches Amples", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#312e81", secondaryColor: "#facc15", styleKey: "god_robe" },
  { id: "boots_divine", slot: "boots", name: "Bottes à Revers", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#facc15", styleKey: "boots_divine" },
  { id: "gloves_divine", slot: "gloves", name: "Gantelets à Pointes", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#facc15", styleKey: "gauntlets_divine" },
  { id: "back_wings_dragon", slot: "back", name: "Ailes de Dragon Géantes", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#f59e0b", secondaryColor: "#dc2626", styleKey: "wings_dragon" },
  { id: "back_halo_divine", slot: "back", name: "Cape de Guerrier", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#dc2626", styleKey: "halo_divine" },
  { id: "aura_galaxy", slot: "aura", name: "Aura Cosmique", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#c084fc", styleKey: "aura_galaxy" },
  { id: "aura_berserker", slot: "aura", name: "Aura Berserker Déchaînée", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#22c55e", styleKey: "aura_berserker" },
  { id: "aura_god", slot: "aura", name: "Aura Divinité Suprême", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#f43f5e", styleKey: "aura_god" },
  { id: "ki_crimson", slot: "ki_color", name: "Énergie Écarlate", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#ef4444", styleKey: "#ef4444" },
  { id: "ki_amethyst", slot: "ki_color", name: "Énergie Améthyste", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#c084fc", styleKey: "#c084fc" },
  { id: "ki_ruby", slot: "ki_color", name: "Énergie Rubis", rarity: "legendaire", price: RARITY_PRICES.legendaire, previewColor: "#f43f5e", styleKey: "#f43f5e" },

  // TORI-KYO (25 000 Zeni)
  { id: "hair_torikyo", slot: "hair", name: "Crête Arrière Tori-Kyo", rarity: "tori_kyo", price: RARITY_PRICES.tori_kyo, previewColor: "#f8fafc", secondaryColor: "#f43f5e", styleKey: "torikyo" },
  { id: "top_torikyo_mantle", slot: "top", name: "Pull Rayé Tori-Kyo", rarity: "tori_kyo", price: RARITY_PRICES.tori_kyo, previewColor: "#0f172a", secondaryColor: "#facc15", styleKey: "torikyo_mantle" },
  { id: "back_mantle_supreme", slot: "back", name: "Ailes de Flammes Suprêmes", rarity: "tori_kyo", price: RARITY_PRICES.tori_kyo, previewColor: "#f43f5e", secondaryColor: "#fde047", styleKey: "mantle_supreme" },
  { id: "aura_torikyo", slot: "aura", name: "Aura Tori-Kyo Suprême", rarity: "tori_kyo", price: RARITY_PRICES.tori_kyo, previewColor: "#f43f5e", styleKey: "aura_torikyo" },
  { id: "ki_torikyo", slot: "ki_color", name: "Énergie Tori-Kyo", rarity: "tori_kyo", price: RARITY_PRICES.tori_kyo, previewColor: "#f8fafc", styleKey: "#f8fafc" },
];

function buildFullSpriteCatalog(): readonly CosmeticItem[] {
  const items: CosmeticItem[] = [...NAMED_COSMETIC_CATALOG];

  const slotConfigs: readonly {
    slot: keyof typeof FIGHTER_LAYER_FRAME_COUNTS;
    prefix: string;
    labelPrefix: string;
    count: number;
    usedFrames: Set<number>;
    palette: readonly string[];
  }[] = [
    {
      slot: "hair",
      prefix: "hair_f",
      labelPrefix: "Coiffure",
      count: FIGHTER_LAYER_FRAME_COUNTS.hair,
      usedFrames: new Set(Object.values(HAIR_FRAME_INDEX)),
      palette: ["#0f172a", "#facc15", "#ef4444", "#38bdf8", "#a855f7", "#f8fafc", "#f97316", "#22c55e"],
    },
    {
      slot: "hat",
      prefix: "hat_f",
      labelPrefix: "Chapeau / Casque",
      count: FIGHTER_LAYER_FRAME_COUNTS.hat,
      usedFrames: new Set<number>(),
      palette: ["#dc2626", "#1e293b", "#facc15", "#38bdf8", "#f8fafc", "#7e22ce", "#16a34a", "#f97316"],
    },
    {
      slot: "head",
      prefix: "head_f",
      labelPrefix: "Attribut Tête",
      count: FIGHTER_LAYER_FRAME_COUNTS.head,
      usedFrames: new Set<number>(),
      palette: ["#f1c27d", "#a3e635", "#c084fc", "#facc15", "#ef4444", "#38bdf8", "#f8fafc", "#0f172a"],
    },
    {
      slot: "mask",
      prefix: "mask_f",
      labelPrefix: "Masque / Visière",
      count: FIGHTER_LAYER_FRAME_COUNTS.mask,
      usedFrames: new Set(Object.values(MASK_FRAME_INDEX)),
      palette: ["#334155", "#ef4444", "#22c55e", "#38bdf8", "#f59e0b", "#a855f7", "#f8fafc", "#ec4899"],
    },
    {
      slot: "top",
      prefix: "top_f",
      labelPrefix: "Tenue Haut",
      count: FIGHTER_LAYER_FRAME_COUNTS.top,
      usedFrames: new Set(Object.values(TOP_FRAME_MAP).map((t) => t.topFrame)),
      palette: ["#f97316", "#1d4ed8", "#1e293b", "#dc2626", "#16a34a", "#7e22ce", "#e2e8f0", "#f59e0b"],
    },
    {
      slot: "overtop",
      prefix: "overtop_f",
      labelPrefix: "Veste / Armure",
      count: FIGHTER_LAYER_FRAME_COUNTS.overtop,
      usedFrames: new Set<number>(),
      palette: ["#1e293b", "#f8fafc", "#dc2626", "#0284c7", "#f59e0b", "#7e22ce", "#16a34a", "#f97316"],
    },
    {
      slot: "overall",
      prefix: "overall_f",
      labelPrefix: "Combinaison / Manteau",
      count: FIGHTER_LAYER_FRAME_COUNTS.overall,
      usedFrames: new Set<number>(),
      palette: ["#1e293b", "#dc2626", "#f8fafc", "#312e81", "#f97316", "#14532d", "#0284c7", "#7e22ce"],
    },
    {
      slot: "design",
      prefix: "design_f",
      labelPrefix: "Emblème / Motif",
      count: FIGHTER_LAYER_FRAME_COUNTS.design,
      usedFrames: new Set<number>(),
      palette: ["#facc15", "#f8fafc", "#ef4444", "#38bdf8", "#0f172a", "#a855f7", "#22c55e", "#f97316"],
    },
    {
      slot: "belt",
      prefix: "belt_f",
      labelPrefix: "Ceinture",
      count: FIGHTER_LAYER_FRAME_COUNTS.belt,
      usedFrames: new Set<number>(),
      palette: ["#1d4ed8", "#facc15", "#dc2626", "#0f172a", "#f8fafc", "#a855f7", "#22c55e", "#f97316"],
    },
    {
      slot: "bottom",
      prefix: "bottom_f",
      labelPrefix: "Pantalon",
      count: FIGHTER_LAYER_FRAME_COUNTS.bottom,
      usedFrames: new Set(Object.values(BOTTOM_FRAME_INDEX)),
      palette: ["#1e293b", "#f97316", "#1d4ed8", "#312e81", "#dc2626", "#334155", "#14532d", "#f8fafc"],
    },
    {
      slot: "boots",
      prefix: "boots_f",
      labelPrefix: "Bottes",
      count: FIGHTER_LAYER_FRAME_COUNTS.boots,
      usedFrames: new Set(Object.values(BOOTS_FRAME_INDEX)),
      palette: ["#1d4ed8", "#f8fafc", "#0f172a", "#facc15", "#dc2626", "#06b6d4", "#a855f7", "#16a34a"],
    },
    {
      slot: "gloves",
      prefix: "gloves_f",
      labelPrefix: "Gants / Poignets",
      count: FIGHTER_LAYER_FRAME_COUNTS.gloves,
      usedFrames: new Set(Object.values(GLOVES_FRAME_INDEX)),
      palette: ["#1d4ed8", "#f8fafc", "#dc2626", "#facc15", "#334155", "#22c55e", "#a855f7", "#f97316"],
    },
    {
      slot: "back",
      prefix: "back_f",
      labelPrefix: "Accessoire Dos",
      count: FIGHTER_LAYER_FRAME_COUNTS.back,
      usedFrames: new Set(Object.values(BACK_FRAME_INDEX)),
      palette: ["#dc2626", "#38bdf8", "#facc15", "#a855f7", "#f8fafc", "#1e293b", "#f97316", "#22c55e"],
    },
  ];

  for (const cfg of slotConfigs) {
    const excluded = new Set(FIGHTER_LAYER_EXCLUDED_FRAMES[cfg.slot] ?? []);
    for (let frame = 1; frame <= cfg.count; frame++) {
      if (cfg.usedFrames.has(frame) || excluded.has(frame)) continue;
      const ratio = frame / cfg.count;
      let rarity: RarityTier = "commun";
      if (ratio > 0.88) rarity = "legendaire";
      else if (ratio > 0.65) rarity = "ultra_rare";
      else if (ratio > 0.35) rarity = "rare";
      items.push({
        id: `${cfg.prefix}${frame}`,
        slot: cfg.slot,
        name: `${cfg.labelPrefix} #${frame}`,
        rarity,
        price: RARITY_PRICES[rarity],
        previewColor: cfg.palette[frame % cfg.palette.length]!,
        styleKey: `frame_${frame}`,
      });
    }
  }

  return items;
}

export const COSMETIC_CATALOG: readonly CosmeticItem[] = buildFullSpriteCatalog();

export const COSMETIC_BY_ID = new Map(COSMETIC_CATALOG.map((c) => [c.id, c]));

export const DEFAULT_BASE_COSMETIC_IDS: readonly string[] = COSMETIC_CATALOG.filter(
  (c) => c.rarity === "base",
).map((c) => c.id);

export function effectiveCosmeticPrice(item: CosmeticItem, baseIdSet: ReadonlySet<string>): number {
  if (baseIdSet.has(item.id)) return 0;
  return item.price > 0 ? item.price : RARITY_PRICES.commun;
}

export const SKILL_SLOTS: readonly {
  id: SkillSlotId;
  label: string;
  shortDesc: string;
  accent: string;
  minLevel?: number;
}[] = [
  { id: "vitesse", label: "Vitesse", shortDesc: "+1 Vitesse (débloque le Sprint Max au niv. 2)", accent: "#38bdf8" },
  { id: "force", label: "Force", shortDesc: "+0,25 Force par achat (dégâts hors combo)", accent: "#f97316" },
  { id: "ki", label: "Ki", shortDesc: "+5 Ki max (spéciaux, vol & ultimes)", accent: "#facc15" },
  { id: "hp", label: "HP", shortDesc: "1 Rune de vie (+10 HP max)", accent: "#22c55e" },
  { id: "armes", label: "Armes", shortDesc: "Débloque & maîtrise les 6 armes et combos", accent: "#a855f7" },
  { id: "tori_kyo", label: "Tori-Kyo", shortDesc: "Éveil ultime (disponible au niv. 80)", accent: "#f43f5e", minLevel: TORI_KYO_MIN_LEVEL },
] as const;

const BASE_ARENA_MAPS: readonly ArenaMapDef[] = [
  {
    id: "namek_violet",
    name: "Namek Violet",
    subtitle: "Immense vallée cristalline (3200px) : 5 étages, tunnels latéraux, tremplins Ki et sommet céleste",
    rewardLabel: "Zeni x1",
    maxPlayers: 16,
    width: 3200,
    height: 1220,
    skyTop: "#1f0f3d",
    skyMid: "#5b21b6",
    skyBottom: "#c084fc",
    platformMain: "#3b1764",
    platformEdge: "#a855f7",
    accentColor: "#c084fc",
    bgAssetUrl: MAP_ASSET_URLS.namek_violet!.bg,
    bgmKey: "battle_3",
    platforms: [
      { x: 0, y: 1100, w: 3200, h: 120, hasCrystals: "purple" },
      // Solid flank bastions & cover pillars (escape & ambush cover)
      { x: 140, y: 960, w: 340, h: 140, hasCrystals: "purple" },
      { x: 2720, y: 960, w: 340, h: 140, hasCrystals: "blue" },
      { x: 1120, y: 990, w: 220, h: 110, hasCrystals: "purple" },
      { x: 1860, y: 990, w: 220, h: 110, hasCrystals: "blue" },
      // Bounce launch shafts
      { x: 660, y: 1070, w: 150, h: 24, isOneWay: true, isBounce: true },
      { x: 1525, y: 1070, w: 150, h: 24, isOneWay: true, isBounce: true },
      { x: 2390, y: 1070, w: 150, h: 24, isOneWay: true, isBounce: true },
      // Tier 2 mid-combat bridges
      { x: 520, y: 860, w: 460, h: 28, isOneWay: true, hasCrystals: "purple" },
      { x: 1360, y: 840, w: 480, h: 28, isOneWay: true },
      { x: 2220, y: 860, w: 460, h: 28, isOneWay: true, hasCrystals: "blue" },
      // Tier 3 flanking walkways
      { x: 160, y: 700, w: 420, h: 28, isOneWay: true },
      { x: 960, y: 670, w: 420, h: 28, isOneWay: true, hasCrystals: "purple" },
      { x: 1820, y: 670, w: 420, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 2620, y: 700, w: 420, h: 28, isOneWay: true },
      // Tier 4 high sanctuaries (for fleeing / charging Ki / aerial sniping)
      { x: 520, y: 500, w: 380, h: 26, isOneWay: true },
      { x: 1340, y: 460, w: 520, h: 28, isOneWay: true, hasCrystals: "purple" },
      { x: 2300, y: 500, w: 380, h: 26, isOneWay: true },
      // Tier 5 sky peak
      { x: 1410, y: 280, w: 380, h: 24, isOneWay: true, hasCrystals: "blue" },
    ],
  },
  {
    id: "lava_cave",
    name: "Caverne de Lave",
    subtitle: "Immense gouffre volcanique (3300px) : archipels de basalte, ponts suspendus et geysers thermiques",
    rewardLabel: "Zeni x1",
    maxPlayers: 16,
    width: 3300,
    height: 1260,
    hazardY: 1175,
    hazardType: "lava",
    skyTop: "#090f24",
    skyMid: "#132247",
    skyBottom: "#1e3a5f",
    platformMain: "#1e293b",
    platformEdge: "#475569",
    accentColor: "#f97316",
    bgAssetUrl: MAP_ASSET_URLS.lava_cave!.bg,
    tileAssetUrl: MAP_ASSET_URLS.lava_cave!.tile,
    bgmKey: "battle_2",
    platforms: [
      // 5 Solid basalt islands separated by lava channels with bounce escapes
      { x: 80, y: 1020, w: 480, h: 240, hasCrystals: "blue" },
      { x: 740, y: 980, w: 440, h: 280, hasCrystals: "red" },
      { x: 1400, y: 950, w: 500, h: 310, hasCrystals: "red" },
      { x: 2120, y: 980, w: 440, h: 280, hasCrystals: "red" },
      { x: 2740, y: 1020, w: 480, h: 240, hasCrystals: "blue" },
      // Thermal geyser bounce pads between islands
      { x: 585, y: 1090, w: 130, h: 22, isOneWay: true, isBounce: true },
      { x: 1220, y: 1070, w: 140, h: 22, isOneWay: true, isBounce: true },
      { x: 1940, y: 1070, w: 140, h: 22, isOneWay: true, isBounce: true },
      { x: 2585, y: 1090, w: 130, h: 22, isOneWay: true, isBounce: true },
      // Suspended lava bridges (Mid Tier)
      { x: 340, y: 810, w: 480, h: 28, isOneWay: true, hasCrystals: "red" },
      { x: 1080, y: 760, w: 420, h: 28, isOneWay: true },
      { x: 1800, y: 760, w: 420, h: 28, isOneWay: true },
      { x: 2480, y: 810, w: 480, h: 28, isOneWay: true, hasCrystals: "blue" },
      // Upper cavern balconies
      { x: 160, y: 600, w: 380, h: 26, isOneWay: true },
      { x: 840, y: 560, w: 460, h: 28, isOneWay: true, hasCrystals: "red" },
      { x: 2000, y: 560, w: 460, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 2760, y: 600, w: 380, h: 26, isOneWay: true },
      // High volcanic spire
      { x: 1360, y: 390, w: 580, h: 28, isOneWay: true, hasCrystals: "blue" },
    ],
  },
  {
    id: "dojo_celeste",
    name: "Forêt Crépuscule",
    subtitle: "Grande clairière nocturne (2960px) aux pagodes superposées et toits de repli",
    rewardLabel: "Zeni x1",
    maxPlayers: 14,
    width: 2960,
    height: 1180,
    skyTop: "#3b1d5a",
    skyMid: "#c084fc",
    skyBottom: "#fde2e4",
    platformMain: "#2b3d54",
    platformEdge: "#64748b",
    accentColor: "#fbbf24",
    bgAssetUrl: MAP_ASSET_URLS.dojo_celeste!.bg,
    bgmKey: "battle_1",
    platforms: [
      { x: 0, y: 1060, w: 2960, h: 120 },
      { x: 220, y: 900, w: 460, h: 28, isOneWay: true },
      { x: 1180, y: 880, w: 600, h: 28, isOneWay: true },
      { x: 2280, y: 900, w: 460, h: 28, isOneWay: true },
      { x: 640, y: 730, w: 440, h: 28, isOneWay: true },
      { x: 1880, y: 730, w: 440, h: 28, isOneWay: true },
      { x: 140, y: 580, w: 380, h: 26, isOneWay: true },
      { x: 1220, y: 570, w: 520, h: 28, isOneWay: true },
      { x: 2440, y: 580, w: 380, h: 26, isOneWay: true },
      { x: 740, y: 410, w: 380, h: 26, isOneWay: true },
      { x: 1840, y: 410, w: 380, h: 26, isOneWay: true },
      { x: 1300, y: 270, w: 360, h: 24, isOneWay: true },
    ],
  },
  {
    id: "bamboo_forest",
    name: "Forêt de Bambou",
    subtitle: "Vaste sanctuaire de bambou (3120px) : falaises, canopée haute et tremplins de fuite",
    rewardLabel: "Zeni x1",
    maxPlayers: 16,
    width: 3120,
    height: 1220,
    skyTop: "#064e3b",
    skyMid: "#047857",
    skyBottom: "#6ee7b7",
    platformMain: "#14532d",
    platformEdge: "#4ade80",
    accentColor: "#34d399",
    bgAssetUrl: MAP_ASSET_URLS.bamboo_forest!.bg,
    tileAssetUrl: MAP_ASSET_URLS.bamboo_forest!.tile,
    bgmKey: "battle_1",
    platforms: [
      { x: 0, y: 1100, w: 3120, h: 120 },
      { x: 100, y: 950, w: 340, h: 150 },
      { x: 2680, y: 950, w: 340, h: 150 },
      { x: 940, y: 1070, w: 140, h: 24, isOneWay: true, isBounce: true },
      { x: 2040, y: 1070, w: 140, h: 24, isOneWay: true, isBounce: true },
      { x: 540, y: 890, w: 420, h: 28, isOneWay: true },
      { x: 1320, y: 860, w: 480, h: 28, isOneWay: true },
      { x: 2160, y: 890, w: 420, h: 28, isOneWay: true },
      { x: 220, y: 710, w: 420, h: 28, isOneWay: true },
      { x: 980, y: 690, w: 460, h: 28, isOneWay: true },
      { x: 1680, y: 690, w: 460, h: 28, isOneWay: true },
      { x: 2480, y: 710, w: 420, h: 28, isOneWay: true },
      { x: 640, y: 510, w: 420, h: 26, isOneWay: true },
      { x: 2060, y: 510, w: 420, h: 26, isOneWay: true },
      { x: 1260, y: 360, w: 600, h: 26, isOneWay: true },
    ],
  },
  {
    id: "snow_peak",
    name: "Pic Glacé",
    subtitle: "Chaîne de sommets polaires (3080px) : escaliers glaciaires, crêtes hautes et cavernes",
    rewardLabel: "Zeni x1",
    maxPlayers: 14,
    width: 3080,
    height: 1240,
    skyTop: "#0c4a6e",
    skyMid: "#0284c7",
    skyBottom: "#e0f2fe",
    platformMain: "#1e3a5f",
    platformEdge: "#7dd3fc",
    accentColor: "#38bdf8",
    bgAssetUrl: MAP_ASSET_URLS.snow_peak!.bg,
    tileAssetUrl: MAP_ASSET_URLS.snow_peak!.tile,
    bgmKey: "battle_3",
    platforms: [
      { x: 0, y: 1120, w: 3080, h: 120 },
      { x: 140, y: 950, w: 420, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 880, y: 920, w: 500, h: 28, isOneWay: true },
      { x: 1700, y: 920, w: 500, h: 28, isOneWay: true },
      { x: 2520, y: 950, w: 420, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 460, y: 760, w: 440, h: 28, isOneWay: true },
      { x: 1320, y: 740, w: 440, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 2180, y: 760, w: 440, h: 28, isOneWay: true },
      { x: 180, y: 580, w: 380, h: 26, isOneWay: true },
      { x: 960, y: 550, w: 440, h: 26, isOneWay: true },
      { x: 1680, y: 550, w: 440, h: 26, isOneWay: true },
      { x: 2520, y: 580, w: 380, h: 26, isOneWay: true },
      { x: 1280, y: 360, w: 520, h: 26, isOneWay: true, hasCrystals: "blue" },
    ],
  },
  {
    id: "emerald_forest",
    name: "Vallée Émeraude",
    subtitle: "Vaste plaine ouverte (3000px) conçue pour les poursuites à haute vitesse et esquives aériennes",
    rewardLabel: "Zeni x1",
    maxPlayers: 16,
    width: 3000,
    height: 1160,
    skyTop: "#0f766e",
    skyMid: "#10b981",
    skyBottom: "#d1fae5",
    platformMain: "#1e293b",
    platformEdge: "#34d399",
    accentColor: "#a3e635",
    bgAssetUrl: MAP_ASSET_URLS.emerald_forest!.bg,
    bgmKey: "battle_2",
    platforms: [
      { x: 0, y: 1040, w: 3000, h: 120 },
      { x: 240, y: 860, w: 480, h: 28, isOneWay: true },
      { x: 1220, y: 840, w: 560, h: 28, isOneWay: true },
      { x: 2280, y: 860, w: 480, h: 28, isOneWay: true },
      { x: 720, y: 670, w: 440, h: 28, isOneWay: true },
      { x: 1840, y: 670, w: 440, h: 28, isOneWay: true },
      { x: 260, y: 500, w: 380, h: 26, isOneWay: true },
      { x: 1240, y: 470, w: 520, h: 26, isOneWay: true },
      { x: 2360, y: 500, w: 380, h: 26, isOneWay: true },
      { x: 1320, y: 290, w: 360, h: 24, isOneWay: true },
    ],
  },
  {
    id: "space_arena",
    name: "Station Spatiale",
    subtitle: "Méga-plateforme orbitale (3400px) : 4 ponts de combat, propulseurs anti-gravité et passerelles hautes",
    rewardLabel: "Zeni x1",
    maxPlayers: 16,
    width: 3400,
    height: 1300,
    hazardY: 1245,
    hazardType: "void",
    weather: "eclipse",
    gravityScale: 0.65,
    stageTransitionMapId: "martial_temple",
    skyTop: "#020617",
    skyMid: "#0f172a",
    skyBottom: "#1e1b4b",
    platformMain: "#1e293b",
    platformEdge: "#38bdf8",
    accentColor: "#22d3ee",
    bgAssetUrl: MAP_ASSET_URLS.space_arena!.bg,
    tileAssetUrl: MAP_ASSET_URLS.space_arena!.tile,
    bgmKey: "battle_3",
    platforms: [
      { x: 100, y: 1090, w: 660, h: 80, hasCrystals: "blue", isPortal: true, portalGroup: 1 },
      { x: 960, y: 1060, w: 620, h: 85, hasCrystals: "purple", isTrap: true },
      { x: 1820, y: 1060, w: 620, h: 85, hasCrystals: "purple" },
      { x: 2640, y: 1090, w: 660, h: 80, hasCrystals: "blue", isPortal: true, portalGroup: 1 },
      // Bounce launch pads across the orbital gaps
      { x: 785, y: 1120, w: 150, h: 22, isOneWay: true, isBounce: true },
      { x: 1625, y: 1110, w: 150, h: 22, isOneWay: true, isBounce: true, isWindZone: true },
      { x: 2465, y: 1120, w: 150, h: 22, isOneWay: true, isBounce: true },
      // Deck 2
      { x: 340, y: 860, w: 500, h: 28, isOneWay: true },
      { x: 1380, y: 830, w: 640, h: 28, isOneWay: true, isMoving: true, moveAxis: "x", moveRange: 220, moveSpeed: 0.7 },
      { x: 2560, y: 860, w: 500, h: 28, isOneWay: true },
      // Deck 3
      { x: 180, y: 640, w: 420, h: 26, isOneWay: true },
      { x: 960, y: 620, w: 460, h: 28, isOneWay: true, isDestructible: true },
      { x: 1980, y: 620, w: 460, h: 28, isOneWay: true, isDestructible: true },
      { x: 2800, y: 640, w: 420, h: 26, isOneWay: true },
      // Command Bridge Top Deck
      { x: 1380, y: 400, w: 640, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 640, y: 430, w: 360, h: 24, isOneWay: true },
      { x: 2400, y: 430, w: 360, h: 24, isOneWay: true },
    ],
  },
  {
    id: "ruins_city",
    name: "Cité en Ruines",
    subtitle: "Métropole dévastée (3240px) : immeubles destructibles, orage, ruelles furtives et toits de fuite",
    rewardLabel: "Zeni x1",
    maxPlayers: 16,
    width: 3240,
    height: 1240,
    weather: "lightning",
    stageTransitionMapId: "desert_dunes",
    skyTop: "#1c1917",
    skyMid: "#44403c",
    skyBottom: "#78716c",
    platformMain: "#292524",
    platformEdge: "#f59e0b",
    accentColor: "#fb923c",
    bgAssetUrl: MAP_ASSET_URLS.ruins_city!.bg,
    tileAssetUrl: MAP_ASSET_URLS.ruins_city!.tile,
    bgmKey: "battle_2",
    platforms: [
      { x: 0, y: 1120, w: 3240, h: 120 },
      // Solid ruined building bases
      { x: 120, y: 940, w: 380, h: 180, isDestructible: true },
      { x: 1380, y: 980, w: 480, h: 140, isDestructible: true },
      { x: 2740, y: 940, w: 380, h: 180, isDestructible: true },
      // Broken overpass walkways & stealth alleys
      { x: 620, y: 880, w: 480, h: 28, isOneWay: true, isStealthBrush: true },
      { x: 2140, y: 880, w: 480, h: 28, isOneWay: true, isStealthBrush: true },
      // Mid skyscrapers
      { x: 240, y: 710, w: 460, h: 28, isOneWay: true, isPortal: true, portalGroup: 1 },
      { x: 1240, y: 720, w: 760, h: 28, isOneWay: true },
      { x: 2540, y: 710, w: 460, h: 28, isOneWay: true, isPortal: true, portalGroup: 1 },
      // High roofs
      { x: 680, y: 520, w: 460, h: 26, isOneWay: true, isMoving: true, moveAxis: "y", moveRange: 90, moveSpeed: 0.8 },
      { x: 2100, y: 520, w: 460, h: 26, isOneWay: true, isMoving: true, moveAxis: "y", moveRange: 90, moveSpeed: 0.8 },
      { x: 1320, y: 360, w: 600, h: 26, isOneWay: true },
    ],
  },
  {
    id: "desert_dunes",
    name: "Désert Aride",
    subtitle: "Grand canyon rocheux (3160px) : tempête de sable, courants ascendants et mesas monumentales",
    rewardLabel: "Zeni x1",
    maxPlayers: 14,
    width: 3160,
    height: 1200,
    weather: "sandstorm",
    stageTransitionMapId: "lava_cave",
    skyTop: "#7c2d12",
    skyMid: "#ea580c",
    skyBottom: "#fde68a",
    platformMain: "#78350f",
    platformEdge: "#fbbf24",
    accentColor: "#f59e0b",
    bgAssetUrl: MAP_ASSET_URLS.desert_dunes!.bg,
    bgmKey: "battle_2",
    platforms: [
      { x: 0, y: 1080, w: 3160, h: 120 },
      { x: 160, y: 940, w: 420, h: 140, isDestructible: true },
      { x: 2580, y: 940, w: 420, h: 140, isDestructible: true },
      { x: 760, y: 880, w: 540, h: 28, isOneWay: true, isWindZone: true },
      { x: 1860, y: 880, w: 540, h: 28, isOneWay: true, isWindZone: true },
      { x: 340, y: 700, w: 460, h: 28, isOneWay: true },
      { x: 1240, y: 690, w: 680, h: 28, isOneWay: true, isTrap: true },
      { x: 2360, y: 700, w: 460, h: 28, isOneWay: true },
      { x: 760, y: 500, w: 420, h: 26, isOneWay: true },
      { x: 1980, y: 500, w: 420, h: 26, isOneWay: true },
      { x: 1320, y: 340, w: 520, h: 24, isOneWay: true },
    ],
  },
  {
    id: "martial_temple",
    name: "Temple Martial",
    subtitle: "Grande esplanade Tenkaichi (2920px) : gravité d'entraînement, ring spacieux et dômes aériens",
    rewardLabel: "Zeni x1",
    maxPlayers: 14,
    width: 2920,
    height: 1160,
    gravityScale: 1.2,
    stageTransitionMapId: "dojo_celeste",
    skyTop: "#1e1b4b",
    skyMid: "#4338ca",
    skyBottom: "#e0e7ff",
    platformMain: "#312e81",
    platformEdge: "#facc15",
    accentColor: "#fde047",
    bgAssetUrl: MAP_ASSET_URLS.martial_temple!.bg,
    tileAssetUrl: MAP_ASSET_URLS.martial_temple!.tile,
    bgmKey: "battle_1",
    platforms: [
      { x: 0, y: 1040, w: 2920, h: 120 },
      { x: 140, y: 920, w: 320, h: 120 },
      { x: 2460, y: 920, w: 320, h: 120 },
      { x: 560, y: 850, w: 440, h: 28, isOneWay: true },
      { x: 1920, y: 850, w: 440, h: 28, isOneWay: true },
      { x: 1120, y: 760, w: 680, h: 28, isOneWay: true },
      { x: 260, y: 650, w: 420, h: 26, isOneWay: true },
      { x: 2240, y: 650, w: 420, h: 26, isOneWay: true },
      { x: 820, y: 520, w: 420, h: 26, isOneWay: true },
      { x: 1680, y: 520, w: 420, h: 26, isOneWay: true },
      { x: 1240, y: 340, w: 440, h: 24, isOneWay: true },
    ],
  },
];

function expandToGrandBattlefield(m: ArenaMapDef): ArenaMapDef {
  const sx = 1.85;
  const skyHeadroom = 780;
  const newW = Math.round(m.width * sx);
  const newH = m.height + skyHeadroom;
  const scaledPlatforms: PlatformRect[] = m.platforms.map((p) => ({
    ...p,
    x: Math.round(p.x * sx),
    y: p.y + skyHeadroom,
    w: Math.round(p.w * sx),
    moveRange: p.moveRange ? Math.round(p.moveRange * sx) : undefined,
  }));
  // High-altitude flight & escape sky islands in the upper DBZ airspace
  const skyY1 = Math.round(skyHeadroom * 0.78);
  const skyY2 = Math.round(skyHeadroom * 0.44);
  scaledPlatforms.push(
    { x: Math.round(newW * 0.12), y: skyY1, w: 540, h: 26, isOneWay: true },
    { x: Math.round(newW * 0.44), y: skyY1 - 40, w: 680, h: 26, isOneWay: true },
    { x: Math.round(newW * 0.76), y: skyY1, w: 540, h: 26, isOneWay: true },
    { x: Math.round(newW * 0.28), y: skyY2, w: 520, h: 24, isOneWay: true, isWindZone: true },
    { x: Math.round(newW * 0.62), y: skyY2, w: 520, h: 24, isOneWay: true, isWindZone: true },
  );
  return {
    ...m,
    width: newW,
    height: newH,
    hazardY: m.hazardY ? m.hazardY + skyHeadroom : undefined,
    subtitle: m.subtitle.replace(/\(\d+px\)/, `(${newW}×${newH}px)`),
    platforms: scaledPlatforms,
  };
}

const GRAND_EXTRA_MAPS: readonly ArenaMapDef[] = [
  {
    id: "afterlife_realm",
    name: "Royaume de l'Au-Delà",
    subtitle: "Vaste désert spectral des enfers (5800×2100px) : collines sombres, courants célestes et îles astrales",
    rewardLabel: "Zeni x1.2",
    maxPlayers: 16,
    width: 5800,
    height: 2100,
    weather: "eclipse",
    skyTop: "#09090b",
    skyMid: "#27272a",
    skyBottom: "#52525b",
    platformMain: "#18181b",
    platformEdge: "#a855f7",
    accentColor: "#c084fc",
    bgAssetUrl: MAP_ASSET_URLS.afterlife_realm!.bg,
    tileAssetUrl: MAP_ASSET_URLS.afterlife_realm!.tile,
    bgmKey: "waves",
    platforms: [
      { x: 0, y: 1960, w: 5800, h: 140 },
      { x: 320, y: 1760, w: 720, h: 28, isOneWay: true },
      { x: 1480, y: 1720, w: 860, h: 28, isOneWay: true, hasCrystals: "purple" },
      { x: 2860, y: 1720, w: 860, h: 28, isOneWay: true },
      { x: 4220, y: 1760, w: 720, h: 28, isOneWay: true },
      { x: 960, y: 1920, w: 180, h: 24, isOneWay: true, isBounce: true },
      { x: 4620, y: 1920, w: 180, h: 24, isOneWay: true, isBounce: true },
      { x: 760, y: 1460, w: 780, h: 28, isOneWay: true },
      { x: 2480, y: 1420, w: 880, h: 28, isOneWay: true, hasCrystals: "purple" },
      { x: 4260, y: 1460, w: 780, h: 28, isOneWay: true },
      { x: 1580, y: 1120, w: 720, h: 26, isOneWay: true, isWindZone: true },
      { x: 3480, y: 1120, w: 720, h: 26, isOneWay: true, isWindZone: true },
      { x: 2460, y: 760, w: 880, h: 26, isOneWay: true, hasCrystals: "purple" },
      { x: 900, y: 680, w: 560, h: 24, isOneWay: true },
      { x: 4340, y: 680, w: 560, h: 24, isOneWay: true },
    ],
  },
  {
    id: "imperial_palace",
    name: "Palais Impérial",
    subtitle: "Immense sanctuaire martial impérial (5600×2000px) : esplanade de tournoi, pagodes et ciel ouvert",
    rewardLabel: "Zeni x1.1",
    maxPlayers: 16,
    width: 5600,
    height: 2000,
    skyTop: "#1e3a8a",
    skyMid: "#0284c7",
    skyBottom: "#bae6fd",
    platformMain: "#7c2d12",
    platformEdge: "#facc15",
    accentColor: "#fde047",
    bgAssetUrl: MAP_ASSET_URLS.imperial_palace!.bg,
    tileAssetUrl: MAP_ASSET_URLS.imperial_palace!.tile,
    bgmKey: "china",
    platforms: [
      { x: 0, y: 1860, w: 5600, h: 140 },
      { x: 240, y: 1680, w: 460, h: 180, isDestructible: true },
      { x: 4900, y: 1680, w: 460, h: 180, isDestructible: true },
      { x: 980, y: 1660, w: 820, h: 28, isOneWay: true },
      { x: 2320, y: 1620, w: 960, h: 28, isOneWay: true },
      { x: 3800, y: 1660, w: 820, h: 28, isOneWay: true },
      { x: 520, y: 1380, w: 720, h: 28, isOneWay: true },
      { x: 1960, y: 1340, w: 780, h: 28, isOneWay: true },
      { x: 3100, y: 1340, w: 780, h: 28, isOneWay: true },
      { x: 4360, y: 1380, w: 720, h: 28, isOneWay: true },
      { x: 1260, y: 1020, w: 760, h: 26, isOneWay: true },
      { x: 3580, y: 1020, w: 760, h: 26, isOneWay: true },
      { x: 2360, y: 680, w: 880, h: 26, isOneWay: true },
    ],
  },
  {
    id: "antarctica_glacier",
    name: "Glacier Antarctique",
    subtitle: "Banquise colossale (5800×2100px) : falaises de glace, blizzards et sommets pour combats aériens",
    rewardLabel: "Zeni x1.1",
    maxPlayers: 16,
    width: 5800,
    height: 2100,
    weather: "snow",
    skyTop: "#0c4a6e",
    skyMid: "#38bdf8",
    skyBottom: "#f0f9ff",
    platformMain: "#164e63",
    platformEdge: "#7dd3fc",
    accentColor: "#38bdf8",
    bgAssetUrl: MAP_ASSET_URLS.antarctica_glacier!.bg,
    tileAssetUrl: MAP_ASSET_URLS.antarctica_glacier!.tile,
    bgmKey: "space",
    platforms: [
      { x: 0, y: 1960, w: 5800, h: 140 },
      { x: 360, y: 1740, w: 760, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 1740, y: 1710, w: 920, h: 28, isOneWay: true },
      { x: 3180, y: 1710, w: 920, h: 28, isOneWay: true },
      { x: 4680, y: 1740, w: 760, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 960, y: 1440, w: 820, h: 28, isOneWay: true },
      { x: 2520, y: 1400, w: 760, h: 28, isOneWay: true, hasCrystals: "blue" },
      { x: 4020, y: 1440, w: 820, h: 28, isOneWay: true },
      { x: 1640, y: 1080, w: 740, h: 26, isOneWay: true },
      { x: 3420, y: 1080, w: 740, h: 26, isOneWay: true },
      { x: 2440, y: 720, w: 920, h: 26, isOneWay: true, hasCrystals: "blue" },
      { x: 760, y: 660, w: 560, h: 24, isOneWay: true },
      { x: 4480, y: 660, w: 560, h: 24, isOneWay: true },
    ],
  },
  {
    id: "burning_lakecity",
    name: "Cité du Lac en Flammes",
    subtitle: "Métropole assiégée (6000×2200px) : gratte-ciels destructibles, ponts suspendus et ciel incendié",
    rewardLabel: "Zeni x1.2",
    maxPlayers: 16,
    width: 6000,
    height: 2200,
    weather: "lightning",
    skyTop: "#450a0a",
    skyMid: "#991b1b",
    skyBottom: "#f97316",
    platformMain: "#292524",
    platformEdge: "#fb923c",
    accentColor: "#f97316",
    bgAssetUrl: MAP_ASSET_URLS.burning_lakecity!.bg,
    tileAssetUrl: MAP_ASSET_URLS.burning_lakecity!.tile,
    bgmKey: "battle_2",
    platforms: [
      { x: 0, y: 2060, w: 6000, h: 140 },
      { x: 240, y: 1860, w: 520, h: 200, isDestructible: true },
      { x: 2680, y: 1880, w: 640, h: 180, isDestructible: true },
      { x: 5240, y: 1860, w: 520, h: 200, isDestructible: true },
      { x: 1080, y: 1800, w: 960, h: 28, isOneWay: true },
      { x: 3960, y: 1800, w: 960, h: 28, isOneWay: true },
      { x: 580, y: 1500, w: 840, h: 28, isOneWay: true },
      { x: 2260, y: 1460, w: 1480, h: 28, isOneWay: true },
      { x: 4580, y: 1500, w: 840, h: 28, isOneWay: true },
      { x: 1420, y: 1140, w: 820, h: 26, isOneWay: true, isBounce: true },
      { x: 3760, y: 1140, w: 820, h: 26, isOneWay: true, isBounce: true },
      { x: 2480, y: 760, w: 1040, h: 26, isOneWay: true },
      { x: 880, y: 720, w: 620, h: 24, isOneWay: true },
      { x: 4500, y: 720, w: 620, h: 24, isOneWay: true },
    ],
  },
];

export const ARENA_MAPS: readonly ArenaMapDef[] = [
  ...BASE_ARENA_MAPS.map(expandToGrandBattlefield),
  ...GRAND_EXTRA_MAPS,
] as const;

export const MAP_BY_ID = new Map(ARENA_MAPS.map((m) => [m.id, m]));

export const BOSS_RAIDS: readonly BossRaidDef[] = [
  {
    id: "boss_neff",
    name: "Neff",
    title: "Gardien de la Vallée",
    difficulty: "Normal",
    portraitKey: "neff",
    mapId: "emerald_forest",
    hpMultiplier: 1.5,
    forceMultiplier: 1.0,
    rewardZeni: 80,
    rewardPassXp: 110,
    hairStyle: "spiky_base",
    hairColor: "#0f172a",
    topStyle: "gi_turtle",
    topColor: "#f97316",
    backStyle: "scarf_wind",
    backColor: "#ef4444",
    auraColor: "#38bdf8",
    weapon: "gants",
  },
  {
    id: "boss_bushido",
    name: "Bushido",
    title: "Sabreur de Bambou",
    difficulty: "Difficile",
    portraitKey: "bushido",
    mapId: "bamboo_forest",
    hpMultiplier: 1.85,
    forceMultiplier: 1.15,
    rewardZeni: 130,
    rewardPassXp: 140,
    hairStyle: "ponytail",
    hairColor: "#0f172a",
    topStyle: "vest_fusion",
    topColor: "#0f172a",
    backStyle: "sword_sheath",
    backColor: "#cbd5e1",
    auraColor: "#22d3ee",
    weapon: "katana",
  },
  {
    id: "boss_inazuma",
    name: "Inazuma",
    title: "Foudre du Pic Glacé",
    difficulty: "Extreme",
    portraitKey: "inazuma",
    mapId: "snow_peak",
    hpMultiplier: 2.2,
    forceMultiplier: 1.28,
    rewardZeni: 190,
    rewardPassXp: 170,
    hairStyle: "long_wild",
    hairColor: "#38bdf8",
    topStyle: "crystal_plate",
    topColor: "#0284c7",
    backStyle: "wings_energy",
    backColor: "#38bdf8",
    auraColor: "#60a5fa",
    weapon: "lance",
  },
  {
    id: "boss_dark_neff",
    name: "Dark Neff",
    title: "Seigneur de Lave",
    difficulty: "Divin",
    portraitKey: "dark_neff",
    mapId: "lava_cave",
    hpMultiplier: 2.6,
    forceMultiplier: 1.4,
    rewardZeni: 260,
    rewardPassXp: 210,
    hairStyle: "spiky_ascended",
    hairColor: "#f43f5e",
    topStyle: "royal_cape",
    topColor: "#1e293b",
    backStyle: "cape_hero",
    backColor: "#991b1b",
    auraColor: "#a855f7",
    weapon: "epee",
  },
  {
    id: "boss_black_crystal",
    name: "BlackCrystal",
    title: "Empereur Namek Violet",
    difficulty: "Mythique",
    portraitKey: "black_crystal",
    mapId: "namek_violet",
    hpMultiplier: 3.1,
    forceMultiplier: 1.55,
    rewardZeni: 380,
    rewardPassXp: 280,
    hairStyle: "divine_spike",
    hairColor: "#facc15",
    topStyle: "god_robe",
    topColor: "#312e81",
    backStyle: "wings_dragon",
    backColor: "#f59e0b",
    auraColor: "#ec4899",
    weapon: "faux",
  },
] as const;

export const BOSS_BY_ID = new Map(BOSS_RAIDS.map((b) => [b.id, b]));

export const BR_MINION_TEMPLATES: readonly {
  id: string;
  name: string;
  skinColor: string;
  hairStyle: string;
  hairColor: string;
  topStyle: string;
  topColor: string;
  auraColor: string;
}[] = [
  {
    id: "minion_crystal",
    name: "Sbire Cristal",
    skinColor: "#b4e1fa",
    hairStyle: "bald",
    hairColor: "#38bdf8",
    topStyle: "tunic",
    topColor: "#0284c7",
    auraColor: "#38bdf8",
  },
  {
    id: "minion_shadow",
    name: "Éclaireur Ombre",
    skinColor: "#c084fc",
    hairStyle: "spiky_base",
    hairColor: "#0f172a",
    topStyle: "armor_saiyan",
    topColor: "#312e81",
    auraColor: "#a855f7",
  },
  {
    id: "minion_saibaman",
    name: "Garde Émeraude",
    skinColor: "#a3e635",
    hairStyle: "bald",
    hairColor: "#a3e635",
    topStyle: "tunic",
    topColor: "#14532d",
    auraColor: "#4ade80",
  },
] as const;

export function getBrServerWorldClock(
  mapIndex: number,
  nowMs = Date.now(),
): {
  serverId: string;
  serverName: string;
  bossActive: boolean;
  activeBossName: string;
  nextBossInSec: number;
} {
  const cycleSec = 90;
  const bossWindowSec = 35;
  const offsetSec = mapIndex * 17;
  const secInCycle = (Math.floor(nowMs / 1000) + offsetSec) % cycleSec;
  const bossActive = secInCycle < bossWindowSec;
  const nextBossInSec = bossActive ? 0 : cycleSec - secInCycle;
  const bossDef = BOSS_RAIDS[mapIndex % BOSS_RAIDS.length]!;
  return {
    serverId: `br-eu-fr-${mapIndex + 1}`,
    serverName: `Serveur FR #${mapIndex + 1}`,
    bossActive,
    activeBossName: bossDef.name,
    nextBossInSec,
  };
}

export const BATTLE_PASS_TIERS: readonly BattlePassTierDef[] = [
  { tier: 1, xpRequired: 150, freeReward: { kind: "zeni", amount: 50, label: "+50 Zeni" }, premiumReward: { kind: "cosmetic", itemId: "back_scarf_wind", label: "Queue de Singe / Saiyan", portraitKey: "neff" } },
  { tier: 2, xpRequired: 300, freeReward: { kind: "skill_points", amount: 1, label: "+1 Pt Compétence" }, premiumReward: { kind: "zeni", amount: 100, label: "+100 Zeni" } },
  { tier: 3, xpRequired: 450, freeReward: { kind: "zeni", amount: 60, label: "+60 Zeni" }, premiumReward: { kind: "cosmetic", itemId: "mask_scouter", label: "Masque Renard Kitsune" } },
  { tier: 4, xpRequired: 600, freeReward: { kind: "zeni", amount: 75, label: "+75 Zeni" }, premiumReward: { kind: "skill_points", amount: 2, label: "+2 Pts Compétence" } },
  { tier: 5, xpRequired: 750, freeReward: { kind: "cosmetic", itemId: "back_cape_hero", label: "Ailes de Démon", portraitKey: "bushido" }, premiumReward: { kind: "cosmetic", itemId: "top_crystal_plate", label: "Tunique Manches Longues", portraitKey: "inazuma" } },
  { tier: 6, xpRequired: 900, freeReward: { kind: "zeni", amount: 80, label: "+80 Zeni" }, premiumReward: { kind: "zeni", amount: 140, label: "+140 Zeni" } },
  { tier: 7, xpRequired: 1050, freeReward: { kind: "skill_points", amount: 1, label: "+1 Pt Compétence" }, premiumReward: { kind: "cosmetic", itemId: "hair_cyber_crest", label: "Coupe Courte Hérissée" } },
  { tier: 8, xpRequired: 1200, freeReward: { kind: "zeni", amount: 100, label: "+100 Zeni" }, premiumReward: { kind: "cosmetic", itemId: "aura_flame", label: "Aura Flamme Ardente" } },
  { tier: 9, xpRequired: 1350, freeReward: { kind: "skill_points", amount: 1, label: "+1 Pt Compétence" }, premiumReward: { kind: "zeni", amount: 160, label: "+160 Zeni" } },
  { tier: 10, xpRequired: 1500, freeReward: { kind: "cosmetic", itemId: "back_sword_sheath", label: "Ailes d'Ange", portraitKey: "ray" }, premiumReward: { kind: "cosmetic", itemId: "back_wings_energy", label: "Grandes Ailes Blanches", portraitKey: "dark_neff" } },
  { tier: 11, xpRequired: 1650, freeReward: { kind: "zeni", amount: 100, label: "+100 Zeni" }, premiumReward: { kind: "skill_points", amount: 2, label: "+2 Pts Compétence" } },
  { tier: 12, xpRequired: 1800, freeReward: { kind: "skill_points", amount: 1, label: "+1 Pt Compétence" }, premiumReward: { kind: "cosmetic", itemId: "mask_dragon_fang", label: "Masque Cyber-Crâne" } },
  { tier: 13, xpRequired: 1950, freeReward: { kind: "zeni", amount: 120, label: "+120 Zeni" }, premiumReward: { kind: "zeni", amount: 200, label: "+200 Zeni" } },
  { tier: 14, xpRequired: 2100, freeReward: { kind: "skill_points", amount: 2, label: "+2 Pts Compétence" }, premiumReward: { kind: "cosmetic", itemId: "boots_cyber", label: "Jambières Blindées" } },
  { tier: 15, xpRequired: 2250, freeReward: { kind: "cosmetic", itemId: "aura_lightning", label: "Aura Éclairs" }, premiumReward: { kind: "cosmetic", itemId: "top_royal_cape", label: "Plastron à Épaulières" } },
  { tier: 16, xpRequired: 2400, freeReward: { kind: "zeni", amount: 150, label: "+150 Zeni" }, premiumReward: { kind: "skill_points", amount: 2, label: "+2 Pts Compétence" } },
  { tier: 17, xpRequired: 2550, freeReward: { kind: "skill_points", amount: 2, label: "+2 Pts Compétence" }, premiumReward: { kind: "cosmetic", itemId: "back_halo_divine", label: "Cape de Guerrier" } },
  { tier: 18, xpRequired: 2700, freeReward: { kind: "zeni", amount: 200, label: "+200 Zeni" }, premiumReward: { kind: "cosmetic", itemId: "aura_galaxy", label: "Aura Cosmique" } },
  { tier: 19, xpRequired: 2850, freeReward: { kind: "skill_points", amount: 2, label: "+2 Pts Compétence" }, premiumReward: { kind: "zeni", amount: 350, label: "+350 Zeni" } },
  { tier: 20, xpRequired: 3000, freeReward: { kind: "cosmetic", itemId: "top_god_robe", label: "Armure Lourde Intégrale", portraitKey: "black_crystal" }, premiumReward: { kind: "cosmetic", itemId: "back_wings_dragon", label: "Ailes de Dragon Géantes", portraitKey: "black_crystal" } },
] as const;

export function computeBattlePassState(input: {
  xp: number;
  premiumUnlocked: boolean;
  claimedFree: readonly number[];
  claimedPremium: readonly number[];
}): BattlePassState {
  const xp = Math.max(0, Math.floor(input.xp));
  const tier = Math.min(BATTLE_PASS_MAX_TIER, Math.floor(xp / BATTLE_PASS_XP_PER_TIER));
  const freeSet = new Set(input.claimedFree);
  const premSet = new Set(input.claimedPremium);
  let claimableCount = 0;
  for (let t = 1; t <= tier; t++) {
    if (!freeSet.has(t)) claimableCount++;
    if (input.premiumUnlocked && !premSet.has(t)) claimableCount++;
  }
  return {
    seasonId: BATTLE_PASS_SEASON_ID,
    seasonName: BATTLE_PASS_SEASON_NAME,
    xp,
    tier,
    maxTier: BATTLE_PASS_MAX_TIER,
    xpPerTier: BATTLE_PASS_XP_PER_TIER,
    premiumUnlocked: input.premiumUnlocked,
    premiumPrice: BATTLE_PASS_PREMIUM_PRICE,
    claimedFree: [...freeSet].sort((a, b) => a - b),
    claimedPremium: [...premSet].sort((a, b) => a - b),
    claimableCount,
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const DAILY_QUEST_TEMPLATES: readonly {
  kind: DailyQuestKind;
  title: string;
  target: number;
  rewardZeni: number;
  rewardPassXp: number;
}[] = [
  { kind: "pvp_wins", title: "Gagner 1 duel PvP", target: 1, rewardZeni: 75, rewardPassXp: 100 },
  { kind: "br_kills", title: "Réussir 3 K.O. en Battle Royale", target: 3, rewardZeni: 90, rewardPassXp: 110 },
  { kind: "boss_wins", title: "Vaincre 1 Boss Raid", target: 1, rewardZeni: 120, rewardPassXp: 130 },
  { kind: "perfect_parries", title: "Réussir 2 Parades Parfaites", target: 2, rewardZeni: 85, rewardPassXp: 100 },
  { kind: "max_combo", title: "Enchaîner un combo de 6+ hits", target: 6, rewardZeni: 80, rewardPassXp: 95 },
] as const;

export function buildDailyQuests(
  dateKey: string,
  storedProgress?: Record<string, { progress?: number; claimed?: boolean }>,
): DailyQuestState[] {
  const pool = [...DAILY_QUEST_TEMPLATES];
  let seed = hashSeed(`dragon-pixel-quests:${dateKey}`);
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  return pool.slice(0, 3).map((q) => {
    const questId = `quest:${dateKey}:${q.kind}`;
    const saved = storedProgress?.[questId];
    return {
      questId,
      kind: q.kind,
      title: q.title,
      target: q.target,
      progress: Math.min(q.target, Math.max(0, Math.floor(saved?.progress ?? 0))),
      rewardZeni: q.rewardZeni,
      rewardPassXp: q.rewardPassXp,
      claimed: Boolean(saved?.claimed),
    };
  });
}

export function buildDailyShopOffers(
  dateKey: string,
  ownedCosmetics: readonly string[],
  dailyClaimedOfferIds: readonly string[],
  baseCosmeticIds: readonly string[] = DEFAULT_BASE_COSMETIC_IDS,
): DailyShopOffer[] {
  const owned = new Set(ownedCosmetics);
  const claimed = new Set(dailyClaimedOfferIds);
  const baseSet = new Set(baseCosmeticIds);
  const pool = COSMETIC_CATALOG.filter((c) => !baseSet.has(c.id) && c.rarity !== "tori_kyo");

  const copy = [...pool];
  let seed = hashSeed(`dragon-pixel-daily:${dateKey}`);
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }

  const discounts = [25, 30, 20, 35];
  const offers: DailyShopOffer[] = copy.slice(0, 4).map((item, idx) => {
    const discountPct = discounts[idx] ?? 25;
    const basePrice = effectiveCosmeticPrice(item, baseSet);
    const discountedPrice = Math.max(15, Math.round((basePrice * (100 - discountPct)) / 100));
    const offerId = `daily:${dateKey}:cosmetic:${item.id}`;
    return {
      offerId,
      kind: "cosmetic",
      itemId: item.id,
      title: item.name,
      subtitle: `${RARITY_LABELS[item.rarity]} · ${COSMETIC_SLOT_LABELS[item.slot]}`,
      rarity: item.rarity,
      originalPrice: basePrice,
      price: discountedPrice,
      discountPct,
      purchased: owned.has(item.id) || claimed.has(offerId),
      previewSlot: item.slot,
      previewStyleKey: item.styleKey,
      previewColor: item.previewColor,
      secondaryColor: item.secondaryColor,
    };
  });

  const spPackId = `daily:${dateKey}:pack:skill_points_2`;
  offers.push({
    offerId: spPackId,
    kind: "skill_point_pack",
    title: "Pack +2 Pts Compétence",
    subtitle: "Offre quotidienne limitée (1/jour)",
    rarity: "rare",
    originalPrice: 450,
    price: 300,
    discountPct: 33,
    purchased: claimed.has(spPackId),
    previewColor: "#22c55e",
    secondaryColor: "#14532d",
  });

  const passPackId = `daily:${dateKey}:pack:pass_xp_300`;
  offers.push({
    offerId: passPackId,
    kind: "pass_xp_pack",
    title: "Boost Pass +300 XP (2 Paliers)",
    subtitle: "Accélère ta progression Saison 1 (1/jour)",
    rarity: "ultra_rare",
    originalPrice: 600,
    price: 400,
    discountPct: 33,
    purchased: claimed.has(passPackId),
    previewColor: "#a855f7",
    secondaryColor: "#f59e0b",
  });

  return offers;
}

export function sanitizeAppearance(
  input: unknown,
  ownedCosmetics: readonly string[],
  fallbackName: string,
  baseCosmeticIds: readonly string[] = DEFAULT_BASE_COSMETIC_IDS,
): AppearanceConfig {
  const owned = new Set(ownedCosmetics);
  const baseSet = new Set(baseCosmeticIds);
  const raw = (input && typeof input === "object" ? input : {}) as Partial<AppearanceConfig>;
  const isHex = (v: unknown, fb: string) =>
    typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : fb;

  const allowedBySlot = (slot: CosmeticItem["slot"], styleKey: string | undefined, fb: string) => {
    if (!styleKey) return fb;
    if (styleKey === "auto") return "none";
    const norm = slot === "ki_color" ? styleKey.toLowerCase() : styleKey;
    const item = COSMETIC_CATALOG.find(
      (c) =>
        c.slot === slot &&
        (slot === "ki_color" ? c.styleKey.toLowerCase() === norm : c.styleKey === norm),
    );
    if (!item) return fb;
    if (baseSet.has(item.id) || owned.has(item.id)) return item.styleKey;
    return fb;
  };

  const name =
    typeof raw.fighterName === "string" && raw.fighterName.trim().length > 0
      ? raw.fighterName.trim().slice(0, 22)
      : fallbackName.slice(0, 22) || DEFAULT_APPEARANCE.fighterName;

  const bodyNum = Number(raw.bodyStyle);
  const bodyStyle: 0 | 1 | 2 = bodyNum === 1 ? 1 : bodyNum === 2 ? 2 : 0;
  const stanceNum = Number(raw.stanceStyle);
  const stanceStyle: 0 | 1 | 2 | 3 =
    stanceNum === 1 ? 1 : stanceNum === 2 ? 2 : stanceNum === 3 ? 3 : 0;
  const faceNum = Number(raw.faceStyle);
  const faceStyle =
    Number.isInteger(faceNum) && faceNum >= 0 && faceNum < FACE_STYLE_FRAMES.length ? faceNum : 0;

  return {
    fighterName: name,
    bodyStyle,
    stanceStyle,
    faceStyle,
    skinColor: isHex(raw.skinColor, DEFAULT_APPEARANCE.skinColor),
    irisColor: isHex(raw.irisColor, DEFAULT_APPEARANCE.irisColor),
    hairStyle: allowedBySlot("hair", raw.hairStyle, DEFAULT_APPEARANCE.hairStyle),
    hairColor: isHex(raw.hairColor, DEFAULT_APPEARANCE.hairColor),
    hatStyle: allowedBySlot("hat", raw.hatStyle, DEFAULT_APPEARANCE.hatStyle),
    hatColor: isHex(raw.hatColor, DEFAULT_APPEARANCE.hatColor),
    headStyle: allowedBySlot("head", raw.headStyle, DEFAULT_APPEARANCE.headStyle),
    headColor: isHex(raw.headColor, DEFAULT_APPEARANCE.headColor),
    maskStyle: allowedBySlot("mask", raw.maskStyle, DEFAULT_APPEARANCE.maskStyle),
    maskColor: isHex(raw.maskColor, DEFAULT_APPEARANCE.maskColor),
    topStyle: allowedBySlot("top", raw.topStyle, DEFAULT_APPEARANCE.topStyle),
    topColor: isHex(raw.topColor, DEFAULT_APPEARANCE.topColor),
    overtopStyle: allowedBySlot("overtop", raw.overtopStyle, DEFAULT_APPEARANCE.overtopStyle),
    overtopColor: isHex(raw.overtopColor, DEFAULT_APPEARANCE.overtopColor),
    overallStyle: allowedBySlot("overall", raw.overallStyle, DEFAULT_APPEARANCE.overallStyle),
    overallColor: isHex(raw.overallColor, DEFAULT_APPEARANCE.overallColor),
    designStyle: allowedBySlot("design", raw.designStyle, DEFAULT_APPEARANCE.designStyle),
    designColor: isHex(raw.designColor, DEFAULT_APPEARANCE.designColor),
    beltStyle: allowedBySlot("belt", raw.beltStyle, DEFAULT_APPEARANCE.beltStyle),
    beltColor: isHex(raw.beltColor, DEFAULT_APPEARANCE.beltColor),
    bottomStyle: allowedBySlot("bottom", raw.bottomStyle, DEFAULT_APPEARANCE.bottomStyle),
    bottomColor: isHex(raw.bottomColor, DEFAULT_APPEARANCE.bottomColor),
    bootsStyle: allowedBySlot("boots", raw.bootsStyle, DEFAULT_APPEARANCE.bootsStyle),
    bootsColor: isHex(raw.bootsColor, DEFAULT_APPEARANCE.bootsColor),
    glovesStyle: allowedBySlot("gloves", raw.glovesStyle, DEFAULT_APPEARANCE.glovesStyle),
    glovesColor: isHex(raw.glovesColor, DEFAULT_APPEARANCE.glovesColor),
    backStyle: allowedBySlot("back", raw.backStyle, DEFAULT_APPEARANCE.backStyle),
    backColor: isHex(raw.backColor, DEFAULT_APPEARANCE.backColor),
    auraStyle: allowedBySlot("aura", raw.auraStyle, DEFAULT_APPEARANCE.auraStyle),
    auraColor: isHex(raw.auraColor, DEFAULT_APPEARANCE.auraColor),
    kiBlastColor: allowedBySlot("ki_color", raw.kiBlastColor, DEFAULT_APPEARANCE.kiBlastColor),
    topSecondaryColor:
      typeof raw.topSecondaryColor === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.topSecondaryColor)
        ? raw.topSecondaryColor
        : undefined,
    bottomSecondaryColor:
      typeof raw.bottomSecondaryColor === "string" &&
      /^#[0-9a-fA-F]{6}$/.test(raw.bottomSecondaryColor)
        ? raw.bottomSecondaryColor
        : undefined,
    bootsSecondaryColor:
      typeof raw.bootsSecondaryColor === "string" &&
      /^#[0-9a-fA-F]{6}$/.test(raw.bootsSecondaryColor)
        ? raw.bootsSecondaryColor
        : undefined,
    dashTrail:
      raw.dashTrail === "sparks" ||
      raw.dashTrail === "lightning" ||
      raw.dashTrail === "petals" ||
      raw.dashTrail === "flames" ||
      raw.dashTrail === "shadow"
        ? raw.dashTrail
        : "none",
    battleDamageEnabled: Boolean(raw.battleDamageEnabled),
    victoryEmote:
      raw.victoryEmote === "salute" ||
      raw.victoryEmote === "flex" ||
      raw.victoryEmote === "charge_roar" ||
      raw.victoryEmote === "arms_crossed" ||
      raw.victoryEmote === "peace" ||
      raw.victoryEmote === "meditate"
        ? raw.victoryEmote
        : "salute",
    tauntEmote:
      raw.tauntEmote === "salute" ||
      raw.tauntEmote === "flex" ||
      raw.tauntEmote === "charge_roar" ||
      raw.tauntEmote === "arms_crossed" ||
      raw.tauntEmote === "peace" ||
      raw.tauntEmote === "meditate"
        ? raw.tauntEmote
        : "flex",
    voiceTone:
      raw.voiceTone === "deep" || raw.voiceTone === "high" || raw.voiceTone === "robotic"
        ? raw.voiceTone
        : "normal",
    bannerStyle:
      raw.bannerStyle === "saiyan_gold" ||
      raw.bannerStyle === "crimson_void" ||
      raw.bannerStyle === "emerald_dragon" ||
      raw.bannerStyle === "cyber_neon" ||
      raw.bannerStyle === "divine_halo"
        ? raw.bannerStyle
        : "classic",
  };
}

export function sanitizeTransformation(
  input: unknown,
  ownedCosmetics: readonly string[],
  baseCosmeticIds: readonly string[] = DEFAULT_BASE_COSMETIC_IDS,
): TransformationConfig {
  const owned = new Set(ownedCosmetics);
  const baseSet = new Set(baseCosmeticIds);
  const raw = (input && typeof input === "object" ? input : {}) as Partial<TransformationConfig>;
  const isHex = (v: unknown, fb: string) =>
    typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb;
  const clamp = (v: unknown, min: number, max: number, fb: number) => {
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n)) return fb;
    return Number(Math.min(max, Math.max(min, n)).toFixed(2));
  };
  const allowedBySlot = (slot: CosmeticItem["slot"], styleKey: string | undefined, fb: string) => {
    if (!styleKey) return fb;
    const item = COSMETIC_CATALOG.find((c) => c.slot === slot && c.styleKey === styleKey);
    if (!item) return fb;
    if (baseSet.has(item.id) || owned.has(item.id)) return item.styleKey;
    return fb;
  };
  const name =
    typeof raw.name === "string" && raw.name.trim().length > 0
      ? raw.name.trim().slice(0, 26)
      : DEFAULT_TRANSFORMATION.name;

  return {
    name,
    hairStyle: allowedBySlot("hair", raw.hairStyle, DEFAULT_TRANSFORMATION.hairStyle),
    hairColor: isHex(raw.hairColor, DEFAULT_TRANSFORMATION.hairColor),
    irisColor: isHex(raw.irisColor, DEFAULT_TRANSFORMATION.irisColor),
    auraStyle: allowedBySlot("aura", raw.auraStyle, DEFAULT_TRANSFORMATION.auraStyle),
    auraColor: isHex(raw.auraColor, DEFAULT_TRANSFORMATION.auraColor),
    powerMultiplier: clamp(raw.powerMultiplier, 1.15, 1.8, DEFAULT_TRANSFORMATION.powerMultiplier),
    speedMultiplier: clamp(raw.speedMultiplier, 1.05, 1.4, DEFAULT_TRANSFORMATION.speedMultiplier),
    kiDrainPerSecond: clamp(raw.kiDrainPerSecond, 0.5, 4.0, DEFAULT_TRANSFORMATION.kiDrainPerSecond),
  };
}

export function emptyWeaponMastery(): Record<UnlockableWeaponId, number> {
  return { epee: 0, katana: 0, pistolet: 0, faux: 0, lance: 0, gants: 0 };
}

export function sanitizeWeaponMastery(raw: unknown): Record<UnlockableWeaponId, number> {
  const out = emptyWeaponMastery();
  if (!raw || typeof raw !== "object") return out;
  const obj = raw as Record<string, unknown>;
  for (const w of WEAPON_ORDER) {
    const val = Number(obj[w]);
    out[w] = Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Admin Studio: Map & Custom AI Sanitization Helpers
// ---------------------------------------------------------------------------

export const DEFAULT_CUSTOM_AIS: readonly CustomAiFighterDef[] = [
  {
    id: "ai_neff_rival",
    name: "Neff",
    title: "Rival Martial",
    role: "pvp_bot",
    aiLevel: 5,
    hp: 150,
    force: 3.0,
    speed: 3,
    ki: 30,
    weapon: "gants",
    appearance: {
      ...DEFAULT_APPEARANCE,
      fighterName: "Neff",
      bodyStyle: 0,
      stanceStyle: 1,
      hairStyle: "spiky_base",
      hairColor: "#0f172a",
      topStyle: "gi_turtle",
      topColor: "#f97316",
      backStyle: "scarf_wind",
      backColor: "#ef4444",
      auraColor: "#38bdf8",
    },
    transformation: { ...DEFAULT_TRANSFORMATION, name: "Super Neff" },
    loadout: { special1: "ki_volley", special2: "rift_wave", ultimate: "hyper_beam", assistId: "neff" },
    active: true,
  },
  {
    id: "ai_bushido_elite",
    name: "Bushido",
    title: "Maître du Sabre",
    role: "pvp_bot",
    aiLevel: 7,
    hp: 185,
    force: 3.6,
    speed: 4,
    ki: 35,
    weapon: "katana",
    appearance: {
      ...DEFAULT_APPEARANCE,
      fighterName: "Bushido",
      bodyStyle: 0,
      stanceStyle: 2,
      hairStyle: "ponytail",
      hairColor: "#0f172a",
      topStyle: "vest_fusion",
      topColor: "#0f172a",
      backStyle: "sword_sheath",
      backColor: "#cbd5e1",
      auraStyle: "aura_pulse",
      auraColor: "#22d3ee",
    },
    transformation: { ...DEFAULT_TRANSFORMATION, name: "Lame Éveillée", auraColor: "#22d3ee" },
    loadout: { special1: "shuriken_seal", special2: "rift_wave", ultimate: "thunder_storm", assistId: "bushido" },
    active: true,
  },
  {
    id: "ai_colosse_titan",
    name: "Brolax",
    title: "Colosse Berserker",
    role: "boss",
    aiLevel: 8,
    hp: 340,
    force: 4.5,
    speed: 3,
    ki: 45,
    weapon: "none",
    appearance: {
      ...DEFAULT_APPEARANCE,
      fighterName: "Brolax",
      bodyStyle: 1,
      stanceStyle: 1,
      hairStyle: "long_wild",
      hairColor: "#22c55e",
      topStyle: "armor_saiyan",
      topColor: "#14532d",
      auraStyle: "aura_berserker",
      auraColor: "#22c55e",
      kiBlastColor: "#22c55e",
    },
    transformation: {
      ...DEFAULT_TRANSFORMATION,
      name: "Fureur Légendaire",
      hairStyle: "spiky_ascended",
      hairColor: "#84cc16",
      auraStyle: "aura_berserker",
      auraColor: "#22c55e",
    },
    loadout: { special1: "spirit_orb", special2: "rift_wave", ultimate: "super_nova", assistId: "dark_neff" },
    mapId: "lava_cave",
    rewardZeni: 220,
    rewardPassXp: 190,
    active: true,
  },
  {
    id: "ai_kaleia_swift",
    name: "Kaleia",
    title: "Éclair Céleste",
    role: "br_bot",
    aiLevel: 6,
    hp: 165,
    force: 3.3,
    speed: 5,
    ki: 38,
    weapon: "lance",
    appearance: {
      ...DEFAULT_APPEARANCE,
      fighterName: "Kaleia",
      bodyStyle: 2,
      stanceStyle: 3,
      hairStyle: "ponytail",
      hairColor: "#ec4899",
      topStyle: "crystal_plate",
      topColor: "#7e22ce",
      bottomStyle: "pants_royal",
      bottomColor: "#1e293b",
      auraStyle: "aura_lightning",
      auraColor: "#ec4899",
      kiBlastColor: "#ec4899",
    },
    transformation: {
      ...DEFAULT_TRANSFORMATION,
      name: "Éveil Rosé",
      hairColor: "#f43f5e",
      auraStyle: "aura_god",
      auraColor: "#ec4899",
    },
    loadout: { special1: "ki_volley", special2: "spirit_orb", ultimate: "thunder_storm", assistId: "inazuma" },
    active: true,
  },
];

export function sanitizeArenaMap(input: unknown): ArenaMapDef | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<ArenaMapDef>;
  const id =
    typeof raw.id === "string"
      ? raw.id
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "_")
          .slice(0, 40)
      : "";
  if (id.length < 2) return null;

  const isHex = (v: unknown, fb: string) =>
    typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb;
  const width = Math.max(1280, Math.min(6800, Math.round(Number(raw.width) || 5600)));
  const height = Math.max(720, Math.min(2600, Math.round(Number(raw.height) || 2000)));
  const bgAssetUrl =
    typeof raw.bgAssetUrl === "string" && raw.bgAssetUrl.startsWith("/dragon-pixel/")
      ? raw.bgAssetUrl
      : MAP_ASSET_URLS.namek_violet!.bg;
  const tileAssetUrl =
    typeof raw.tileAssetUrl === "string" && raw.tileAssetUrl.startsWith("/dragon-pixel/")
      ? raw.tileAssetUrl
      : undefined;
  const bgmKey =
    raw.bgmKey === "battle_1" || raw.bgmKey === "battle_2" || raw.bgmKey === "battle_3"
      ? raw.bgmKey
      : "battle_1";
  const hazardType =
    raw.hazardType === "lava" || raw.hazardType === "void" ? raw.hazardType : undefined;
  const hazardY = hazardType
    ? Math.max(height - 240, Math.min(height - 20, Math.round(Number(raw.hazardY) || height - 70)))
    : undefined;

  const rawPlatforms = Array.isArray(raw.platforms) ? raw.platforms : [];
  const platforms: PlatformRect[] = rawPlatforms
    .slice(0, 60)
    .map((p): PlatformRect | null => {
      if (!p || typeof p !== "object") return null;
      const pr = p as Partial<PlatformRect>;
      const x = Math.max(0, Math.min(width - 40, Math.round(Number(pr.x) || 0)));
      const y = Math.max(60, Math.min(height - 20, Math.round(Number(pr.y) || 0)));
      const w = Math.max(40, Math.min(width - x, Math.round(Number(pr.w) || 200)));
      const h = Math.max(16, Math.min(height - y, Math.round(Number(pr.h) || 28)));
      const out: PlatformRect = { x, y, w, h };
      if (pr.isOneWay) out.isOneWay = true;
      if (pr.isBounce) out.isBounce = true;
      if (pr.isDestructible) out.isDestructible = true;
      if (pr.isMoving) {
        out.isMoving = true;
        out.moveAxis = pr.moveAxis === "y" ? "y" : "x";
        out.moveRange = Math.max(30, Math.min(480, Math.round(Number(pr.moveRange) || 140)));
        out.moveSpeed = Math.max(0.2, Math.min(3, Number(pr.moveSpeed) || 0.8));
      }
      if (pr.isPortal) {
        out.isPortal = true;
        out.portalGroup = Math.max(1, Math.min(4, Math.round(Number(pr.portalGroup) || 1)));
      }
      if (pr.isWindZone) out.isWindZone = true;
      if (pr.isStealthBrush) out.isStealthBrush = true;
      if (pr.isTrap) out.isTrap = true;
      if (pr.hasCrystals === "blue" || pr.hasCrystals === "red" || pr.hasCrystals === "purple") {
        out.hasCrystals = pr.hasCrystals;
      }
      return out;
    })
    .filter((p): p is PlatformRect => p !== null);

  if (platforms.length === 0) {
    platforms.push({ x: 0, y: height - 110, w: width, h: 110 });
  }

  const validWeather = ["clear", "sandstorm", "lightning", "snow", "eclipse"] as const;
  const weather = validWeather.includes(raw.weather as (typeof validWeather)[number])
    ? raw.weather
    : undefined;
  const gravityScale =
    typeof raw.gravityScale === "number" && Number.isFinite(raw.gravityScale)
      ? Number(Math.max(0.4, Math.min(2.2, raw.gravityScale)).toFixed(2))
      : undefined;

  return {
    id,
    name: (typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : id).slice(0, 44),
    subtitle: (typeof raw.subtitle === "string" ? raw.subtitle.trim() : "").slice(0, 120),
    rewardLabel: "Zeni x1",
    maxPlayers: Math.max(2, Math.min(20, Math.round(Number(raw.maxPlayers) || 12))),
    width,
    height,
    hazardType,
    hazardY,
    weather,
    gravityScale,
    stageTransitionMapId:
      typeof raw.stageTransitionMapId === "string" && raw.stageTransitionMapId.trim()
        ? raw.stageTransitionMapId.trim()
        : undefined,
    spawns: raw.spawns && typeof raw.spawns === "object" ? raw.spawns : undefined,
    skyTop: isHex(raw.skyTop, "#0f172a"),
    skyMid: isHex(raw.skyMid, "#1e293b"),
    skyBottom: isHex(raw.skyBottom, "#334155"),
    platformMain: isHex(raw.platformMain, "#1e293b"),
    platformEdge: isHex(raw.platformEdge, "#64748b"),
    accentColor: isHex(raw.accentColor, "#facc15"),
    bgAssetUrl,
    tileAssetUrl,
    bgmKey,
    platforms,
  };
}

export function sanitizeCustomAi(input: unknown): CustomAiFighterDef | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<CustomAiFighterDef>;
  const id =
    typeof raw.id === "string"
      ? raw.id
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "_")
          .slice(0, 40)
      : "";
  if (id.length < 2) return null;

  const validRoles: readonly AiRole[] = ["pvp_bot", "br_bot", "boss", "rival", "ally"];
  const role: AiRole = validRoles.includes(raw.role as AiRole) ? (raw.role as AiRole) : "pvp_bot";
  const allCosmeticIds = COSMETIC_CATALOG.map((c) => c.id);
  const name = (typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : id).slice(0, 26);
  const weapon: WeaponId =
    raw.weapon === "none" || WEAPON_ORDER.includes(raw.weapon as UnlockableWeaponId)
      ? (raw.weapon as WeaponId)
      : "none";
  const validPersonalities = ["aggressive", "zoner", "counter", "opportunist", "guardian"] as const;
  const personality = validPersonalities.includes(
    raw.personality as (typeof validPersonalities)[number],
  )
    ? raw.personality
    : "aggressive";

  return {
    id,
    name,
    title: (typeof raw.title === "string" ? raw.title.trim() : "Combattant IA").slice(0, 48),
    role,
    aiLevel: Math.max(1, Math.min(10, Math.round(Number(raw.aiLevel) || 5))),
    personality,
    hp: Math.max(60, Math.min(2500, Math.round(Number(raw.hp) || 150))),
    force: Number(Math.max(1, Math.min(25, Number(raw.force) || 3)).toFixed(2)),
    speed: Math.max(1, Math.min(15, Math.round(Number(raw.speed) || 3))),
    ki: Math.max(10, Math.min(200, Math.round(Number(raw.ki) || 30))),
    weapon,
    appearance: sanitizeAppearance(raw.appearance, allCosmeticIds, name, allCosmeticIds),
    transformation: sanitizeTransformation(raw.transformation, allCosmeticIds, allCosmeticIds),
    loadout: sanitizeLoadout(raw.loadout),
    mapId: typeof raw.mapId === "string" && raw.mapId.trim() ? raw.mapId.trim() : undefined,
    rewardZeni: Math.max(0, Math.min(5000, Math.round(Number(raw.rewardZeni) || 120))),
    rewardPassXp: Math.max(0, Math.min(2000, Math.round(Number(raw.rewardPassXp) || 120))),
    bossPhases: Array.isArray(raw.bossPhases) ? raw.bossPhases.slice(0, 3) : undefined,
    introDialogue:
      typeof raw.introDialogue === "string" ? raw.introDialogue.trim().slice(0, 120) : undefined,
    transformDialogue:
      typeof raw.transformDialogue === "string"
        ? raw.transformDialogue.trim().slice(0, 120)
        : undefined,
    customLoot: raw.customLoot && typeof raw.customLoot === "object" ? raw.customLoot : undefined,
    active: raw.active !== false,
  };
}

export function mergeArenaMaps(overrides: readonly ArenaMapDef[] = []): ArenaMapDef[] {
  const byId = new Map<string, ArenaMapDef>();
  for (const m of ARENA_MAPS) byId.set(m.id, m);
  for (const o of overrides) byId.set(o.id, o);
  return [...byId.values()];
}
