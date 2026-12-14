// SPDX-License-Identifier: Apache-2.0
/**
 * Complete Dragon Ball FR achievements catalog with 5 rarity tiers,
 * automatic activity milestones, default Zeni/XP rewards, and progress helpers.
 *
 * Regex triggers stored in `achievement_triggers` automatically appear under
 * the `"secret"` category (hidden until unlocked).
 */

export type AchievementRarity = "common" | "rare" | "epic" | "legendary" | "divine";

export type AchievementCategory =
  | "chat"
  | "voice"
  | "progression"
  | "streak"
  | "economy"
  | "community"
  | "secret";

export interface AchievementDef {
  code: string;
  name: string;
  description: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  icon: string;
  /** Default Zeni reward when unlocked (overridable via guild_settings `ach.reward.<rarity>`). */
  zeniReward: number;
  /** Optional stat metric & target for automatic unlocking + progress bar. */
  metric?:
    | "messageCount"
    | "voiceMinutes"
    | "level"
    | "dailyStreak"
    | "zeni"
    | "capsules"
    | "kiGiven"
    | "questsCompleted"
    | "shopOwned"
    | "booster"
    | "fusionActive"
    | "fusionDays"
    | "fusionVoiceMin"
    | "fusionComboDays"
    | "fusionRank";
  target?: number;
  /** Optional title label awarded conceptually on profile. */
  titleReward?: string;
}

export const RARITY_META: Record<
  AchievementRarity,
  { label: string; emoji: string; color: number; defaultZeni: number }
> = {
  common: { label: "Commun", emoji: "⚪", color: 0x9ca3af, defaultZeni: 250 },
  rare: { label: "Rare", emoji: "🔵", color: 0x3b82f6, defaultZeni: 750 },
  epic: { label: "Épique", emoji: "🟣", color: 0xa855f7, defaultZeni: 2_000 },
  legendary: { label: "Légendaire", emoji: "🟡", color: 0xf59e0b, defaultZeni: 6_000 },
  divine: { label: "Divin", emoji: "✨", color: 0xe2e8f0, defaultZeni: 15_000 },
};

export const CATEGORY_LABELS: Record<AchievementCategory, { label: string; emoji: string }> = {
  chat: { label: "Chat", emoji: "💬" },
  voice: { label: "Vocal", emoji: "🎙️" },
  progression: { label: "Progression", emoji: "⚡" },
  streak: { label: "Séries", emoji: "🔥" },
  economy: { label: "Économie", emoji: "💰" },
  community: { label: "Communauté", emoji: "🐉" },
  secret: { label: "Secrets", emoji: "🕵️" },
};

export const ACHIEVEMENT_CATALOG: readonly AchievementDef[] = [
  // ── Chat ─────────────────────────────────────────────────────────────
  {
    code: "FIRST_MESSAGE",
    name: "Premier Pas sur Terre",
    description: "Envoyer son tout premier message sur le serveur.",
    category: "chat",
    rarity: "common",
    icon: "👋",
    zeniReward: 250,
    metric: "messageCount",
    target: 1,
  },
  {
    code: "CHAT_100",
    name: "Disciple de Tortue Géniale",
    description: "Envoyer 100 messages dans les salons.",
    category: "chat",
    rarity: "common",
    icon: "🐢",
    zeniReward: 400,
    metric: "messageCount",
    target: 100,
  },
  {
    code: "CHAT_1000",
    name: "Guerrier Bavard",
    description: "Atteindre 1 000 messages envoyés.",
    category: "chat",
    rarity: "rare",
    icon: "💬",
    zeniReward: 1_000,
    metric: "messageCount",
    target: 1_000,
  },
  {
    code: "CHAT_10000",
    name: "Voix de Namek",
    description: "Envoyer 10 000 messages sur le serveur.",
    category: "chat",
    rarity: "epic",
    icon: "📣",
    zeniReward: 3_000,
    metric: "messageCount",
    target: 10_000,
    titleReward: "Orateur Z",
  },
  {
    code: "CHAT_50000",
    name: "Légende du Sanctuaire",
    description: "Franchir la barre mythique des 50 000 messages.",
    category: "chat",
    rarity: "divine",
    icon: "👑",
    zeniReward: 15_000,
    metric: "messageCount",
    target: 50_000,
    titleReward: "Voix de Shenron",
  },

  // ── Vocal ────────────────────────────────────────────────────────────
  {
    code: "VOICE_1H",
    name: "Échauffement Vocal",
    description: "Cumuler 1 heure en salon vocal.",
    category: "voice",
    rarity: "common",
    icon: "🎧",
    zeniReward: 300,
    metric: "voiceMinutes",
    target: 60,
  },
  {
    code: "VOICE_24H",
    name: "Salle de l'Esprit et du Temps",
    description: "Cumuler 24 heures en salon vocal.",
    category: "voice",
    rarity: "rare",
    icon: "⏳",
    zeniReward: 1_200,
    metric: "voiceMinutes",
    target: 1_440,
  },
  {
    code: "VOICE_100H",
    name: "Maître de la Gravité ×100",
    description: "Cumuler 100 heures en salon vocal.",
    category: "voice",
    rarity: "epic",
    icon: "🌌",
    zeniReward: 4_000,
    metric: "voiceMinutes",
    target: 6_000,
  },
  {
    code: "VOICE_500H",
    name: "Gardien du Palais Divin",
    description: "Cumuler 500 heures en salon vocal.",
    category: "voice",
    rarity: "legendary",
    icon: "🏯",
    zeniReward: 10_000,
    metric: "voiceMinutes",
    target: 30_000,
  },

  // ── Progression ──────────────────────────────────────────────────────
  {
    code: "LVL_10",
    name: "Éveil du Ki",
    description: "Atteindre le niveau 10.",
    category: "progression",
    rarity: "common",
    icon: "⚡",
    zeniReward: 500,
    metric: "level",
    target: 10,
  },
  {
    code: "LVL_20",
    name: "Puissance Transcendée",
    description: "Atteindre le niveau 20.",
    category: "progression",
    rarity: "rare",
    icon: "🔥",
    zeniReward: 1_500,
    metric: "level",
    target: 20,
  },
  {
    code: "LVL_30",
    name: "Seuil Divin",
    description: "Atteindre le niveau 30.",
    category: "progression",
    rarity: "epic",
    icon: "🌟",
    zeniReward: 4_000,
    metric: "level",
    target: 30,
  },
  {
    code: "LVL_40",
    name: "Au-delà des Dieux",
    description: "Atteindre le niveau 40.",
    category: "progression",
    rarity: "legendary",
    icon: "💠",
    zeniReward: 8_000,
    metric: "level",
    target: 40,
  },
  {
    code: "LVL_50",
    name: "Sommet de l'Univers",
    description: "Atteindre le niveau ultime 50.",
    category: "progression",
    rarity: "divine",
    icon: "🐉",
    zeniReward: 20_000,
    metric: "level",
    target: 50,
    titleReward: "Divinité Suprême",
  },

  // ── Séries (Streaks) ─────────────────────────────────────────────────
  {
    code: "STREAK_7",
    name: "Discipline de 7 Jours",
    description: "Maintenir une série quotidienne de 7 jours d'affilée.",
    category: "streak",
    rarity: "common",
    icon: "📅",
    zeniReward: 500,
    metric: "dailyStreak",
    target: 7,
  },
  {
    code: "STREAK_30",
    name: "Entraînement Ininterrompu",
    description: "Maintenir une série quotidienne de 30 jours d'affilée.",
    category: "streak",
    rarity: "epic",
    icon: "🔥",
    zeniReward: 3_500,
    metric: "dailyStreak",
    target: 30,
    titleReward: "Assidu Z",
  },
  {
    code: "STREAK_100",
    name: "Volonté Indestructible",
    description: "Maintenir une série quotidienne de 100 jours d'affilée.",
    category: "streak",
    rarity: "divine",
    icon: "🏆",
    zeniReward: 15_000,
    metric: "dailyStreak",
    target: 100,
    titleReward: "Immortel du Sanctuaire",
  },

  // ── Économie ─────────────────────────────────────────────────────────
  {
    code: "ZENI_10K",
    name: "Bourse de Bulma",
    description: "Détenir au moins 10 000 Zénis.",
    category: "economy",
    rarity: "common",
    icon: "💰",
    zeniReward: 400,
    metric: "zeni",
    target: 10_000,
  },
  {
    code: "ZENI_1M",
    name: "Héritier de Capsule Corp",
    description: "Détenir au moins 1 000 000 de Zénis.",
    category: "economy",
    rarity: "legendary",
    icon: "💎",
    zeniReward: 10_000,
    metric: "zeni",
    target: 1_000_000,
  },
  {
    code: "SHOP_COLLECTOR_5",
    name: "Collectionneur du Sanctuaire",
    description: "Posséder 5 articles cosmétiques dans son inventaire.",
    category: "economy",
    rarity: "rare",
    icon: "🛍️",
    zeniReward: 1_000,
    metric: "shopOwned",
    target: 5,
  },

  // ── Communauté ───────────────────────────────────────────────────────
  {
    code: "CAPSULE_HUNTER_5",
    name: "Chasseur de Capsules",
    description: "Attraper 5 Capsules Corp dans les salons.",
    category: "community",
    rarity: "rare",
    icon: "💊",
    zeniReward: 1_000,
    metric: "capsules",
    target: 5,
  },
  {
    code: "KI_SUPPORTER_10",
    name: "Donneur de Genkidama",
    description: "Féliciter 10 guerriers via le bouton +Ki.",
    category: "community",
    rarity: "rare",
    icon: "🙌",
    zeniReward: 1_000,
    metric: "kiGiven",
    target: 10,
  },
  {
    code: "QUEST_MASTER_7",
    name: "Maître des Quêtes",
    description: "Compléter 7 journées entières de quêtes (3/3).",
    category: "community",
    rarity: "epic",
    icon: "📜",
    zeniReward: 3_000,
    metric: "questsCompleted",
    target: 7,
  },
  {
    code: "SERVER_BOOSTER",
    name: "Héros du Peuple",
    description: "Soutenir le serveur avec un Boost Discord.",
    category: "community",
    rarity: "legendary",
    icon: "🚀",
    zeniReward: 5_000,
    metric: "booster",
    target: 1,
  },
  {
    code: "FUSION_FIRST",
    name: "FUSIOOON-HA !",
    description: "Fusionner avec un partenaire de combat.",
    category: "community",
    rarity: "common",
    icon: "🤝",
    zeniReward: 500,
    metric: "fusionActive",
    target: 1,
  },
  {
    code: "FUSION_30D",
    name: "Duo Inséparable",
    description: "Rester fusionné pendant 30 jours.",
    category: "community",
    rarity: "epic",
    icon: "💞",
    zeniReward: 3_500,
    metric: "fusionDays",
    target: 30,
    titleReward: "Âmes Liées",
  },
  {
    code: "FUSION_VOICE_10H",
    name: "Harmonie Vocale",
    description: "Cumuler 10 heures en salon vocal avec son partenaire de fusion.",
    category: "voice",
    rarity: "epic",
    icon: "🎙️",
    zeniReward: 3_000,
    metric: "fusionVoiceMin",
    target: 600,
  },
  {
    code: "FUSION_DAILY_COMBO_7",
    name: "Synchro Parfaite",
    description: "Réaliser 7 jours consécutifs de Combo /daily en duo.",
    category: "streak",
    rarity: "legendary",
    icon: "🌟",
    zeniReward: 6_000,
    metric: "fusionComboDays",
    target: 7,
  },
  {
    code: "FUSION_RANK_5",
    name: "Fusion Légendaire",
    description: "Atteindre le Rang 5 de Synergie de Fusion (15 000 pts).",
    category: "community",
    rarity: "divine",
    icon: "👑",
    zeniReward: 15_000,
    metric: "fusionRank",
    target: 5,
    titleReward: "Fusion Suprême",
  },
];

const CATALOG_MAP = new Map<string, AchievementDef>(ACHIEVEMENT_CATALOG.map((a) => [a.code, a]));

export function findAchievementDef(code: string): AchievementDef | undefined {
  return CATALOG_MAP.get(code);
}

export interface UserActivityMetrics {
  messageCount: number;
  voiceMinutes: number;
  level: number;
  dailyStreak: number;
  zeni: number;
  capsules?: number;
  kiGiven?: number;
  questsCompleted?: number;
  shopOwned?: number;
  booster?: number;
  fusionActive?: number;
  fusionDays?: number;
  fusionVoiceMin?: number;
  fusionComboDays?: number;
  fusionRank?: number;
}

/** Returns catalog achievements whose metric threshold is reached and not yet unlocked. */
export function evaluateActivityAchievements(
  metrics: UserActivityMetrics,
  alreadyUnlocked: ReadonlySet<string>,
): AchievementDef[] {
  const unlocked: AchievementDef[] = [];
  for (const def of ACHIEVEMENT_CATALOG) {
    if (!def.metric || def.target === undefined) continue;
    if (alreadyUnlocked.has(def.code)) continue;
    const current = metrics[def.metric] ?? 0;
    if (current >= def.target) unlocked.push(def);
  }
  return unlocked;
}

/** Formats a compact Unicode progress bar (`████░░ 65%`). */
export function renderProgressBar(current: number, target: number, width = 10): string {
  const safeTarget = Math.max(1, target);
  const ratio = Math.max(0, Math.min(1, current / safeTarget));
  const filled = Math.round(ratio * width);
  return `${"█".repeat(filled)}${"░".repeat(width - filled)}`;
}
