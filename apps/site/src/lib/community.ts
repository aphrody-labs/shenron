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

export const RACE_WAR_META: Record<string, { label: string; color: string; motto: string }> = {
  saiyan: {
    label: "Saiyans",
    color: "#F59E0B",
    motto: "Plus forts après chaque combat.",
  },
  namek: {
    label: "Nameks",
    color: "#22C55E",
    motto: "Gardiens des Dragon Balls.",
  },
  human: {
    label: "Terriens",
    color: "#38BDF8",
    motto: "Courage et maîtrise martiale.",
  },
  frost_demon: {
    label: "Démons du Froid",
    color: "#A855F7",
    motto: "Puissance impériale absolue.",
  },
  majin: {
    label: "Majins",
    color: "#EC4899",
    motto: "Énergie chaotique infinie.",
  },
  android: {
    label: "Cyborgs",
    color: "#14B8A6",
    motto: "Endurance sans limite.",
  },
  god: {
    label: "Divinités",
    color: "#EAB308",
    motto: "Au-delà des mortels.",
  },
  other: {
    label: "Guerriers Libres",
    color: "#94A3B8",
    motto: "L'union fait la force.",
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
  const s = (raw ?? "").trim().toLowerCase();
  if (!s) return "other";
  if (s.includes("saiyan")) return "saiyan";
  if (s.includes("namek")) return "namek";
  if (s.includes("humain") || s.includes("human") || s.includes("terrien")) return "human";
  if (s.includes("froid") || s.includes("frost") || s.includes("freezer") || s.includes("frieza"))
    return "frost_demon";
  if (s.includes("majin") || s.includes("buu")) return "majin";
  if (s.includes("cyborg") || s.includes("android")) return "android";
  if (s.includes("dieu") || s.includes("god") || s.includes("kai") || s.includes("divin"))
    return "god";
  return "other";
}
