/**
 * Top 10 communautaires basés sur le système de notes (1–5 ★).
 * Client-safe : catalogue des classements + types de view-model.
 * Les requêtes Postgres vivent dans `community-tops-data.ts` (server-only).
 */

export const COMMUNITY_TOP_LIMIT = 10;

/** Confiance bayésienne (échelle /10) : lisse les moyennes avec peu de votes. */
const COMMUNITY_TOP_PRIOR_VOTES = 2;
const COMMUNITY_TOP_PRIOR_MEAN = 7.0;

export type CommunityTopKind = "episode" | "movie" | "game" | "arc";
export type CommunityTopBoardKind = CommunityTopKind | "global";

export type CommunityTopBoardId =
  | "global"
  | "episodes-db"
  | "episodes-dbz"
  | "episodes-dbs"
  | "episodes-dbs-beerus"
  | "episodes-gt"
  | "episodes-daima"
  | "episodes-kai"
  | "arcs"
  | "games"
  | "movies";

/**
 * A board; its short label (tabs), full title and teaser live in
 * `communaute.classements.boards.<id>.{label,title,teaser}`.
 */
export type CommunityTopBoardDef = {
  id: CommunityTopBoardId;
  kind: CommunityTopBoardKind;
  /** Codes `db_episodes.series` (vide = tous / N/A pour global-game-movie-arc). */
  series: readonly string[];
  /** Lien « voir tout / noter ». */
  browseHref: string;
  /** Accent CSS (oklch ou token). */
  accent: string;
  /** Kanji décoratif. */
  kanji: string;
};

/**
 * Classements communautaires — ordre d'affichage fixe.
 * Global en tête (meilleures notes de tout le site), suivi des séries, arcs, jeux et films.
 * Kai = DBZ_KAI + DBZ_KAI_FINAL (The Final Chapters).
 */
export const COMMUNITY_TOP_BOARDS: readonly CommunityTopBoardDef[] = [
  {
    id: "global",
    kind: "global",
    series: [],
    browseHref: "/wiki",
    accent: "oklch(0.82 0.19 85)",
    kanji: "全",
  },
  {
    id: "episodes-db",
    kind: "episode",
    series: ["DB"],
    browseHref: "/wiki/episodes/series/DB",
    accent: "oklch(0.78 0.17 65)",
    kanji: "球",
  },
  {
    id: "episodes-dbz",
    kind: "episode",
    series: ["DBZ"],
    browseHref: "/wiki/episodes/series/DBZ",
    accent: "oklch(0.72 0.2 35)",
    kanji: "Z",
  },
  {
    id: "episodes-dbs",
    kind: "episode",
    series: ["DBS"],
    browseHref: "/wiki/episodes/series/DBS",
    accent: "oklch(0.75 0.17 300)",
    kanji: "超",
  },
  {
    id: "episodes-dbs-beerus",
    kind: "episode",
    series: ["DBS_BEERUS"],
    browseHref: "/wiki/episodes/series/DBS_BEERUS",
    accent: "oklch(0.75 0.17 300)",
    kanji: "破壊",
  },
  {
    id: "episodes-gt",
    kind: "episode",
    series: ["DBGT"],
    browseHref: "/wiki/episodes/series/DBGT",
    accent: "oklch(0.7 0.18 145)",
    kanji: "GT",
  },
  {
    id: "episodes-daima",
    kind: "episode",
    series: ["DB_DAIMA"],
    browseHref: "/wiki/episodes/series/DB_DAIMA",
    accent: "oklch(0.78 0.17 65)",
    kanji: "大",
  },
  {
    id: "episodes-kai",
    kind: "episode",
    series: ["DBZ_KAI", "DBZ_KAI_FINAL"],
    browseHref: "/wiki/episodes/series/DBZ_KAI",
    accent: "oklch(0.72 0.16 250)",
    kanji: "改",
  },
  {
    id: "arcs",
    kind: "arc",
    series: [],
    browseHref: "/wiki/sagas",
    accent: "oklch(0.72 0.18 25)",
    kanji: "弧",
  },
  {
    id: "games",
    kind: "game",
    series: [],
    browseHref: "/wiki/games",
    accent: "oklch(0.8 0.18 150)",
    kanji: "遊",
  },
  {
    id: "movies",
    kind: "movie",
    series: [],
    browseHref: "/wiki/movies",
    accent: "oklch(0.7 0.22 350)",
    kanji: "映",
  },
] as const;

/** Subtitle parts; the view composes the text (`communaute.classements.entry.*`). */
export type CommunityTopSubtitle =
  | { kind: "episode"; series: string; number: number | null }
  | { kind: "movie"; series: string | null }
  | { kind: "game"; platforms: string | null }
  | { kind: "arc"; order: number | null; nameJa: string | null };

export type CommunityTopReference = {
  source: "IMDb";
  score10: number;
  votes: number;
  imdbId?: string;
};

export type CommunityTopEntry = {
  rank: number;
  id: string;
  /** Empty for an untitled episode: the view shows its number. */
  title: string;
  subtitle: CommunityTopSubtitle;
  image: string | null;
  href: string;
  average: number;
  /** Real DBFR community votes (`0` when this entry uses an external reference fallback). */
  count: number;
  /** Score bayésien utilisé pour le tri (exposé pour debug/tests). */
  bayes: number;
  /** Present ONLY when `count === 0` (not yet rated by DBFR members). */
  reference?: CommunityTopReference;
};

export type CommunityTopBoard = {
  def: CommunityTopBoardDef;
  entries: CommunityTopEntry[];
  /** Entries rated exclusively by DBFR members (always excludes external reference fallbacks). */
  communityEntries?: CommunityTopEntry[];
  /** Unrated entries supplemented exclusively by external reference ratings (e.g. IMDb). */
  referenceEntries?: CommunityTopEntry[];
  /** Total de notes DBFR dans ce board (tous les items notés par la communauté). */
  totalVotes: number;
  /** Nombre d'items ayant au moins 1 note DBFR. */
  ratedCount: number;
  /** Nombre d'items non encore notés sur DBFR couverts par une note de référence externe. */
  referenceCount?: number;
};

export type CommunityTopsPayload = {
  boards: CommunityTopBoard[];
  /** Notes totales sur le site (tous types confondus dans les boards). */
  globalVotes: number;
  generatedAt: string;
};

/** Full unclipped ranking payload for a single board (`GET /api/rankings/works`). */
export type CommunityBoardFullPayload = {
  boardId: CommunityTopBoardId;
  entries: CommunityTopEntry[];
  communityEntries: CommunityTopEntry[];
  referenceEntries: CommunityTopEntry[];
  totalVotes: number;
  ratedCount: number;
  referenceCount: number;
  generatedAt: string;
};

/** Badge podium pour une fiche (serveur). */
export type CommunityRankInfo = {
  rank: 1 | 2 | 3;
  boardId: CommunityTopBoardId;
  average: number;
  count: number;
  href: string;
};

/** Score bayésien : (v·R + C·m) / (v + C). */
export function bayesianScore(
  average: number,
  count: number,
  priorMean = COMMUNITY_TOP_PRIOR_MEAN,
  priorVotes = COMMUNITY_TOP_PRIOR_VOTES,
): number {
  if (count <= 0) return 0;
  return (count * average + priorVotes * priorMean) / (count + priorVotes);
}

export function boardById(id: string): CommunityTopBoardDef | undefined {
  return COMMUNITY_TOP_BOARDS.find((b) => b.id === id);
}

/** Médaille visuelle selon le rang. */
export function rankMedal(rank: 1 | 2 | 3): { emoji: string; label: string; className: string } {
  if (rank === 1) {
    return {
      emoji: "🥇",
      label: "#1",
      className: "border-amber-400/50 bg-amber-400/15 text-amber-200",
    };
  }
  if (rank === 2) {
    return {
      emoji: "🥈",
      label: "#2",
      className: "border-slate-300/40 bg-slate-300/10 text-slate-200",
    };
  }
  return {
    emoji: "🥉",
    label: "#3",
    className: "border-orange-400/40 bg-orange-400/10 text-orange-300",
  };
}
