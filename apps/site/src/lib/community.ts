// SPDX-License-Identifier: Apache-2.0
/**
 * Pure community retention catalog & deterministic rules for dragonballfr.com:
 * - Daily cross-platform quests (Site + Discord) with Zeni + XP rewards & streak bonuses
 * - Weekly 7 Dragon Balls Hunt with canonical clues & Shenron wishes
 * - Race War (Guerre des Races) metadata
 *
 * Client- & Workers-safe: no database or Node-only imports.
 */

export type DailyQuestId = "visit_sanctuary" | "give_ki" | "explore_wiki" | "discord_activity";

export interface DailyQuestDef {
  id: DailyQuestId;
  title: string;
  description: string;
  platform: "site" | "discord" | "both";
  rewardZeni: number;
  rewardXp: number;
  actionHref: string;
  actionLabel: string;
}

export const DAILY_QUESTS: readonly DailyQuestDef[] = [
  {
    id: "visit_sanctuary",
    title: "Présence au Sanctuaire",
    description: "Rejoins le Hub Communauté et valide ta présence quotidienne.",
    platform: "site",
    rewardZeni: 150,
    rewardXp: 250,
    actionHref: "/community",
    actionLabel: "Valider",
  },
  {
    id: "give_ki",
    title: "Partage ton Ki",
    description: "Envoie un ⚡ Respect / Ki à la carte d'un autre guerrier dans la galerie.",
    platform: "site",
    rewardZeni: 200,
    rewardXp: 300,
    actionHref: "/community#gallery",
    actionLabel: "Voir la galerie",
  },
  {
    id: "explore_wiki",
    title: "Étude des Archives",
    description: "Consulte une fiche du Wiki canon (techniques, personnages ou databooks).",
    platform: "site",
    rewardZeni: 200,
    rewardXp: 350,
    actionHref: "/wiki/techniques",
    actionLabel: "Ouvrir le Wiki",
  },
  {
    id: "discord_activity",
    title: "Entraînement sur Discord",
    description: "Participe sur le serveur Discord (messages, vocal ou /daily actif aujourd'hui).",
    platform: "discord",
    rewardZeni: 250,
    rewardXp: 400,
    actionHref: "/commands",
    actionLabel: "Commandes bot",
  },
] as const;

export const STREAK_MILESTONES: readonly { days: number; bonusZeni: number; label: string }[] = [
  { days: 3, bonusZeni: 300, label: "Flamme de 3 jours" },
  { days: 7, bonusZeni: 750, label: "Semaine Saiyan (7j)" },
  { days: 14, bonusZeni: 1_500, label: "Discipline Kaiō (14j)" },
  { days: 30, bonusZeni: 4_000, label: "Légende du Sanctuaire (30j)" },
] as const;

export interface DragonBallSpot {
  star: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  name: string;
  href: string;
  clue: string;
  zone: string;
}

const DRAGON_BALL_POOL: readonly Omit<DragonBallSpot, "star">[] = [
  {
    name: "Techniques légendaires",
    href: "/wiki/techniques",
    clue: "Là où le Kamehameha, le Genkidama et le Soul Punisher sont consignés.",
    zone: "Encyclopédie · Techniques",
  },
  {
    name: "Panthéon des Guerriers",
    href: "/leaderboard",
    clue: "Au sommet du classement des plus puissants combattants du serveur.",
    zone: "Communauté · Classement",
  },
  {
    name: "Comptoir Capsule Corp",
    href: "/shop",
    clue: "Là où les Zéni s'échangent contre bannières, titres et scènes d'épisodes.",
    zone: "Communauté · Boutique",
  },
  {
    name: "Archives des Databooks",
    href: "/wiki/databooks",
    clue: "Dans les ouvrages officiels Daizenshuu et Chōzenshū traduits.",
    zone: "Bibliothèque · Databooks",
  },
  {
    name: "Tier Lists des Fans",
    href: "/tierlists",
    clue: "Où la communauté classe arcs, personnages et transformations.",
    zone: "Communauté · Tier Lists",
  },
  {
    name: "Chronologie du Canon",
    href: "/timeline",
    clue: "Sur la ligne du temps de l'Âge 737 jusqu'aux tournois récents.",
    zone: "Encyclopédie · Chronologie",
  },
  {
    name: "Salle des Mini-Jeux",
    href: "/games",
    clue: "Là où les combattants s'entraînent sur les défis et quiz Dragon Ball.",
    zone: "Communauté · Jeux",
  },
  {
    name: "Bibliothèque Manga",
    href: "/wiki/manga",
    clue: "Au cœur des 42 tomes originaux dessinés par Akira Toriyama.",
    zone: "Bibliothèque · Manga",
  },
  {
    name: "Statistiques du Sanctuaire",
    href: "/stats",
    clue: "Où chaque chiffre du serveur et de l'archive est mesuré.",
    zone: "Communauté · Stats",
  },
  {
    name: "Commandes de Shenron",
    href: "/commands",
    clue: "Le grimoire complet des commandes slash du bot Discord.",
    zone: "Discord · Commandes",
  },
];

export type ShenronWishId = "zeni" | "xp" | "badge";

export interface ShenronWishDef {
  id: ShenronWishId;
  title: string;
  description: string;
  rewardSummary: string;
}

export const SHENRON_WISHES: readonly ShenronWishDef[] = [
  {
    id: "zeni",
    title: "Fortune de Capsule Corp",
    description: "Reçois un coffre massif de Zéni directement sur ton compte Site & Discord.",
    rewardSummary: "+2 500 Ƶ",
  },
  {
    id: "xp",
    title: "Éveil du Potentiel",
    description: "Libère une vague de Ki pour grimper plus vite dans le classement serveur.",
    rewardSummary: "+5 000 XP",
  },
  {
    id: "badge",
    title: "Sceau d'Invocateur de Shenron",
    description: "Débloque le badge exclusif « 龍 Invocateur de Shenron » + 500 Ƶ bonus.",
    rewardSummary: "Badge exclusif + 500 Ƶ",
  },
] as const;

export interface RaceWarMeta {
  label: string;
  color: string;
  motto: string;
  emoji: string;
  perk: string;
  wikiHref: string;
}

/** Les 6 factions jouables officielles du serveur (alignées sur `packages/config/src/races.ts`). */
export const CORE_RACE_WAR_KEYS = [
  "saiyan",
  "frost_demon",
  "namek",
  "human",
  "android",
  "majin",
] as const;

export const RACE_WAR_META: Record<string, RaceWarMeta> = {
  saiyan: {
    label: "Saiyans",
    color: "#F59E0B",
    motto: "Plus forts après chaque combat.",
    emoji: "⚡",
    perk: "×1,25 XP + Zenkai (+50 % XP après palier)",
    wikiHref: "/wiki/races/saiyan",
  },
  frost_demon: {
    label: "Démons du Froid",
    color: "#A855F7",
    motto: "Puissance impériale absolue du Clan Cold.",
    emoji: "❄️",
    perk: "×1,4 XP écrit · Puissance brute impériale",
    wikiHref: "/wiki/races/demon-du-froid",
  },
  namek: {
    label: "Nameks",
    color: "#22C55E",
    motto: "Gardiens des Dragon Balls.",
    emoji: "🟢",
    perk: "×1,1 XP + Régén passive quotidienne",
    wikiHref: "/wiki/races/namekien",
  },
  human: {
    label: "Terriens",
    color: "#38BDF8",
    motto: "Courage et maîtrise martiale.",
    emoji: "🌍",
    perk: "+25 % Zéni sur tous les gains",
    wikiHref: "/wiki/races/terrien",
  },
  android: {
    label: "Cyborgs",
    color: "#14B8A6",
    motto: "Endurance et énergie sans limite.",
    emoji: "🤖",
    perk: "×1,4 XP en vocal · Présence infatigable",
    wikiHref: "/wiki/races/cyborg",
  },
  majin: {
    label: "Majins",
    color: "#EC4899",
    motto: "Énergie chaotique infinie.",
    emoji: "👹",
    perk: "+50 % Zéni aux mini-jeux",
    wikiHref: "/wiki/races/majin",
  },
  god: {
    label: "Divinités",
    color: "#EAB308",
    motto: "Au-delà des mortels.",
    emoji: "✨",
    perk: "Aura divine du Panthéon",
    wikiHref: "/wiki/races",
  },
  other: {
    label: "Guerriers Libres",
    color: "#94A3B8",
    motto: "Sans faction — choisis ta race via /race sur Discord.",
    emoji: "🥋",
    perk: "Aucune faction choisie",
    wikiHref: "/wiki/races",
  },
};

/** Returns UTC date key `YYYY-MM-DD`. */
export function utcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Returns previous UTC date key `YYYY-MM-DD`. */
export function prevUtcDayKey(now = new Date()): string {
  const prev = new Date(now.getTime() - 86_400_000);
  return prev.toISOString().slice(0, 10);
}

/** Returns deterministic ISO week key `YYYY-Www`. */
export function utcWeekKey(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/** Deterministically assigns 7 Dragon Balls across site pages for the given ISO week. */
export function weeklyDragonBallSpots(weekKey = utcWeekKey()): DragonBallSpot[] {
  let seed = 0;
  for (let i = 0; i < weekKey.length; i++) {
    seed = (seed * 31 + weekKey.charCodeAt(i)) >>> 0;
  }
  const indices = DRAGON_BALL_POOL.map((_, idx) => idx);
  for (let i = indices.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = tmp;
  }
  return indices.slice(0, 7).map((poolIdx, idx) => ({
    star: (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7,
    ...DRAGON_BALL_POOL[poolIdx]!,
  }));
}

export function normalizeRaceKey(raw: string | null | undefined): string {
  const s = (raw ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  if (!s) return "other";
  if (s.includes("saiyan")) return "saiyan";
  if (s.includes("namek")) return "namek";
  if (s.includes("humain") || s.includes("human") || s.includes("terrien")) return "human";
  if (
    s.includes("froid") ||
    s.includes("frost") ||
    s.includes("freezer") ||
    s.includes("frieza") ||
    s.includes("mutant") ||
    s.includes("cold") ||
    s.includes("cooler") ||
    s.includes("arcosian") ||
    s.includes("changeling")
  )
    return "frost_demon";
  if (s.includes("majin") || s.includes("buu") || s.includes("boo")) return "majin";
  if (s.includes("cyborg") || s.includes("android")) return "android";
  if (s.includes("dieu") || s.includes("god") || s.includes("kai") || s.includes("divin"))
    return "god";
  return "other";
}

export interface CommunityQuestConfig extends DailyQuestDef {
  enabled: boolean;
}

export interface CommunityConfig {
  bannerAnnouncement: string;
  seasonLabel: string;
  nightBoostStartHour: number;
  nightBoostEndHour: number;
  features: {
    questsEnabled: boolean;
    dragonBallsEnabled: boolean;
    galleryEnabled: boolean;
    raceWarEnabled: boolean;
    fusionWallEnabled: boolean;
    activityFeedEnabled: boolean;
    giftingEnabled: boolean;
    profileCompareEnabled: boolean;
  };
  quests: CommunityQuestConfig[];
  streakMilestones: Array<{ days: number; bonusZeni: number; label: string }>;
  dragonBalls: {
    useCustomSpots: boolean;
    customSpots: DragonBallSpot[];
    wishZeniAmount: number;
    wishXpAmount: number;
    wishBadgeBonusZeni: number;
    wishBadgeKey: string;
  };
}

export const DEFAULT_COMMUNITY_CONFIG: CommunityConfig = {
  bannerAnnouncement: "",
  seasonLabel: "",
  nightBoostStartHour: 22,
  nightBoostEndHour: 6,
  features: {
    questsEnabled: true,
    dragonBallsEnabled: true,
    galleryEnabled: true,
    raceWarEnabled: true,
    fusionWallEnabled: true,
    activityFeedEnabled: true,
    giftingEnabled: true,
    profileCompareEnabled: true,
  },
  quests: DAILY_QUESTS.map((q) => ({ ...q, enabled: true })),
  streakMilestones: STREAK_MILESTONES.map((m) => ({ ...m })),
  dragonBalls: {
    useCustomSpots: false,
    customSpots: weeklyDragonBallSpots("default"),
    wishZeniAmount: 2_500,
    wishXpAmount: 5_000,
    wishBadgeBonusZeni: 500,
    wishBadgeKey: "badge_shenron_invoker",
  },
};

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeCommunityConfig(raw: unknown): CommunityConfig {
  const r = raw && typeof raw === "object" ? (raw as Partial<CommunityConfig>) : {};
  const rf: Partial<CommunityConfig["features"]> =
    r.features && typeof r.features === "object" ? r.features : {};
  const rd: Partial<CommunityConfig["dragonBalls"]> =
    r.dragonBalls && typeof r.dragonBalls === "object" ? r.dragonBalls : {};

  const quests: CommunityQuestConfig[] = DAILY_QUESTS.map((def) => {
    const found = Array.isArray(r.quests) ? r.quests.find((q) => q && q.id === def.id) : undefined;
    return {
      ...def,
      enabled: typeof found?.enabled === "boolean" ? found.enabled : true,
      title:
        typeof found?.title === "string" && found.title.trim()
          ? found.title.trim().slice(0, 80)
          : def.title,
      description:
        typeof found?.description === "string" && found.description.trim()
          ? found.description.trim().slice(0, 200)
          : def.description,
      rewardZeni: clampInt(found?.rewardZeni, 0, 50_000, def.rewardZeni),
      rewardXp: clampInt(found?.rewardXp, 0, 100_000, def.rewardXp),
      actionHref:
        typeof found?.actionHref === "string" && found.actionHref.startsWith("/")
          ? found.actionHref.trim().slice(0, 120)
          : def.actionHref,
      actionLabel:
        typeof found?.actionLabel === "string" && found.actionLabel.trim()
          ? found.actionLabel.trim().slice(0, 40)
          : def.actionLabel,
    };
  });

  const streakMilestones =
    Array.isArray(r.streakMilestones) && r.streakMilestones.length > 0
      ? r.streakMilestones.slice(0, 8).map((m, idx) => ({
          days: clampInt(m?.days, 1, 365, STREAK_MILESTONES[idx]?.days ?? (idx + 1) * 7),
          bonusZeni: clampInt(m?.bonusZeni, 0, 100_000, STREAK_MILESTONES[idx]?.bonusZeni ?? 500),
          label:
            typeof m?.label === "string" && m.label.trim()
              ? m.label.trim().slice(0, 60)
              : (STREAK_MILESTONES[idx]?.label ?? `Palier ${idx + 1}`),
        }))
      : DEFAULT_COMMUNITY_CONFIG.streakMilestones.map((m) => ({ ...m }));

  const defaultSpots = DEFAULT_COMMUNITY_CONFIG.dragonBalls.customSpots;
  const customSpots: DragonBallSpot[] = ([1, 2, 3, 4, 5, 6, 7] as const).map((star, idx) => {
    const found = Array.isArray(rd.customSpots)
      ? rd.customSpots.find((s) => s && Number(s.star) === star)
      : undefined;
    const def = defaultSpots[idx]!;
    return {
      star,
      name:
        typeof found?.name === "string" && found.name.trim()
          ? found.name.trim().slice(0, 80)
          : def.name,
      href:
        typeof found?.href === "string" && found.href.startsWith("/")
          ? found.href.trim().slice(0, 120)
          : def.href,
      clue:
        typeof found?.clue === "string" && found.clue.trim()
          ? found.clue.trim().slice(0, 220)
          : def.clue,
      zone:
        typeof found?.zone === "string" && found.zone.trim()
          ? found.zone.trim().slice(0, 80)
          : def.zone,
    };
  });

  return {
    bannerAnnouncement:
      typeof r.bannerAnnouncement === "string" ? r.bannerAnnouncement.trim().slice(0, 280) : "",
    seasonLabel: typeof r.seasonLabel === "string" ? r.seasonLabel.trim().slice(0, 60) : "",
    nightBoostStartHour: clampInt(r.nightBoostStartHour, 0, 23, 22),
    nightBoostEndHour: clampInt(r.nightBoostEndHour, 0, 23, 6),
    features: {
      questsEnabled: typeof rf.questsEnabled === "boolean" ? rf.questsEnabled : true,
      dragonBallsEnabled: typeof rf.dragonBallsEnabled === "boolean" ? rf.dragonBallsEnabled : true,
      galleryEnabled: typeof rf.galleryEnabled === "boolean" ? rf.galleryEnabled : true,
      raceWarEnabled: typeof rf.raceWarEnabled === "boolean" ? rf.raceWarEnabled : true,
      fusionWallEnabled: typeof rf.fusionWallEnabled === "boolean" ? rf.fusionWallEnabled : true,
      activityFeedEnabled:
        typeof rf.activityFeedEnabled === "boolean" ? rf.activityFeedEnabled : true,
      giftingEnabled: typeof rf.giftingEnabled === "boolean" ? rf.giftingEnabled : true,
      profileCompareEnabled:
        typeof rf.profileCompareEnabled === "boolean" ? rf.profileCompareEnabled : true,
    },
    quests,
    streakMilestones,
    dragonBalls: {
      useCustomSpots: Boolean(rd.useCustomSpots),
      customSpots,
      wishZeniAmount: clampInt(rd.wishZeniAmount, 0, 100_000, 2_500),
      wishXpAmount: clampInt(rd.wishXpAmount, 0, 250_000, 5_000),
      wishBadgeBonusZeni: clampInt(rd.wishBadgeBonusZeni, 0, 50_000, 500),
      wishBadgeKey:
        typeof rd.wishBadgeKey === "string" && /^[a-z0-9_-]{3,60}$/i.test(rd.wishBadgeKey.trim())
          ? rd.wishBadgeKey.trim()
          : "badge_shenron_invoker",
    },
  };
}
