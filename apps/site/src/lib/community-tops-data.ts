/**
 * community-tops-data — assemblage **server-only** des Top 3 communautaires.
 * Agrège `site_ratings` × entités wiki (épisodes / films / jeux / arcs).
 */
import { HOME_TOPS_MIN_ENTRY_VOTES } from "@/lib/home-tops";
import "server-only";
import { unstable_cache } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { siteRatings } from "@/db/schema";
import { botEpisodes, botMovies, botGames, botArcs } from "@/db/bot-schema";
import {
  COMMUNITY_TOP_BOARDS,
  COMMUNITY_TOP_LIMIT,
  bayesianScore,
  boardById,
  type CommunityBoardFullPayload,
  type CommunityRankInfo,
  type CommunityTopBoard,
  type CommunityTopBoardDef,
  type CommunityTopBoardId,
  type CommunityTopEntry,
  type CommunityTopKind,
  type CommunityTopReference,
  type CommunityTopsPayload,
} from "@/lib/community-tops";
import {
  externalReferenceWeight,
  getAllExternalReferenceRatings,
  type ExternalRatingKind,
} from "@/lib/external-ratings";
import { NORMALIZED_SCORE_SQL } from "@/lib/ratings";

type AggRow = {
  targetId: string;
  average: number;
  count: number;
  bayes: number;
  reference?: CommunityTopReference;
};

async function ratingAggs(
  targetType: "episode" | "movie" | "game" | "arc",
): Promise<Map<string, AggRow>> {
  const rows = await db
    .select({
      targetId: siteRatings.targetId,
      average: sql<string>`avg(${NORMALIZED_SCORE_SQL})::float8`,
      count: sql<string>`count(*)::int`,
    })
    .from(siteRatings)
    .where(eq(siteRatings.targetType, targetType))
    .groupBy(siteRatings.targetId);

  const map = new Map<string, AggRow>();
  for (const r of rows) {
    const count = Number(r.count ?? 0);
    if (count <= 0) continue;
    const average = Math.round(Number(r.average ?? 0) * 10) / 10;
    map.set(r.targetId, {
      targetId: r.targetId,
      average,
      count,
      bayes: bayesianScore(average, count),
    });
  }
  return map;
}

function rankAllEntries(candidates: Omit<CommunityTopEntry, "rank">[]): CommunityTopEntry[] {
  return candidates
    .slice()
    .toSorted((a, b) => {
      if (b.bayes !== a.bayes) return b.bayes - a.bayes;
      if (b.count !== a.count) return b.count - a.count;
      if (b.average !== a.average) return b.average - a.average;
      return a.title.localeCompare(b.title, "fr");
    })
    .map((e, i) => ({ ...e, rank: i + 1 }));
}

function rankEntries(candidates: Omit<CommunityTopEntry, "rank">[]): CommunityTopEntry[] {
  return rankAllEntries(candidates).slice(0, COMMUNITY_TOP_LIMIT);
}

type EpisodeCandidate = Omit<CommunityTopEntry, "rank"> & { series: string };

async function loadEpisodeCandidates(aggs: Map<string, AggRow>): Promise<EpisodeCandidate[]> {
  const ids = [...aggs.keys()].filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) return [];

  const rows = await db
    .select({
      id: botEpisodes.id,
      series: botEpisodes.series,
      numberInSeries: botEpisodes.numberInSeries,
      title: botEpisodes.title,
      image: botEpisodes.image,
    })
    .from(botEpisodes)
    .where(and(inArray(botEpisodes.id, ids.map(Number)), eq(botEpisodes.visible, true)));

  const candidates: EpisodeCandidate[] = [];
  for (const e of rows) {
    const agg = aggs.get(String(e.id));
    if (!agg) continue;
    candidates.push({
      id: String(e.id),
      series: e.series ?? "",
      title: e.title?.trim() ?? "",
      subtitle: {
        kind: "episode",
        series: (e.series ?? "").replace(/_/g, " "),
        number:
          e.numberInSeries != null && Number.isFinite(e.numberInSeries) ? e.numberInSeries : null,
      },
      image: e.image,
      href: `/wiki/episodes/${e.id}`,
      average: agg.average,
      count: agg.count,
      bayes: agg.bayes,
      ...(agg.reference ? { reference: agg.reference } : {}),
    });
  }
  return candidates;
}

function buildBoardFromCandidates(
  def: CommunityTopBoardDef,
  candidates: Omit<CommunityTopEntry, "rank">[],
): CommunityTopBoard {
  const communityOnly = candidates.filter((c) => !c.reference);
  const referenceOnly = candidates.filter((c) => Boolean(c.reference));
  const totalVotes = communityOnly.reduce((n, c) => n + c.count, 0);
  return {
    def,
    entries: rankEntries(candidates),
    communityEntries: rankEntries(communityOnly),
    referenceEntries: rankEntries(referenceOnly),
    totalVotes,
    ratedCount: communityOnly.length,
    referenceCount: referenceOnly.length,
  };
}

async function loadMovieCandidates(
  aggs: Map<string, AggRow>,
): Promise<Omit<CommunityTopEntry, "rank">[]> {
  const ids = [...aggs.keys()].filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) return [];

  const rows = await db
    .select({
      id: botMovies.id,
      slug: botMovies.slug,
      title: botMovies.title,
      series: botMovies.series,
      poster: botMovies.poster,
    })
    .from(botMovies)
    .where(and(inArray(botMovies.id, ids.map(Number)), eq(botMovies.visible, true)));

  const candidates: Omit<CommunityTopEntry, "rank">[] = [];
  for (const m of rows) {
    const agg = aggs.get(String(m.id));
    if (!agg) continue;
    candidates.push({
      id: String(m.id),
      title: m.title,
      subtitle: { kind: "movie", series: m.series?.replace(/_/g, " ") ?? null },
      image: m.poster,
      href: `/wiki/movies/${m.slug}`,
      average: agg.average,
      count: agg.count,
      bayes: agg.bayes,
      ...(agg.reference ? { reference: agg.reference } : {}),
    });
  }
  return candidates;
}

async function loadGameCandidates(
  aggs: Map<string, AggRow>,
): Promise<Omit<CommunityTopEntry, "rank">[]> {
  const ids = [...aggs.keys()].filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) return [];

  const rows = await db
    .select({
      id: botGames.id,
      slug: botGames.slug,
      title: botGames.title,
      cover: botGames.cover,
      platforms: botGames.platforms,
    })
    .from(botGames)
    .where(and(inArray(botGames.id, ids.map(Number)), eq(botGames.visible, true)));

  const candidates: Omit<CommunityTopEntry, "rank">[] = [];
  for (const g of rows) {
    const agg = aggs.get(String(g.id));
    if (!agg) continue;
    candidates.push({
      id: String(g.id),
      title: g.title,
      subtitle: { kind: "game", platforms: g.platforms?.trim() || null },
      image: g.cover,
      href: `/wiki/games/${g.slug}`,
      average: agg.average,
      count: agg.count,
      bayes: agg.bayes,
      ...(agg.reference ? { reference: agg.reference } : {}),
    });
  }
  return candidates;
}

async function loadArcCandidates(
  aggs: Map<string, AggRow>,
): Promise<Omit<CommunityTopEntry, "rank">[]> {
  const ids = [...aggs.keys()].filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) return [];

  const rows = await db
    .select({
      id: botArcs.id,
      slug: botArcs.slug,
      name: botArcs.name,
      nameJa: botArcs.nameJa,
      orderIdx: botArcs.orderIdx,
    })
    .from(botArcs)
    .where(and(inArray(botArcs.id, ids.map(Number)), eq(botArcs.visible, true)));

  const candidates: Omit<CommunityTopEntry, "rank">[] = [];
  for (const a of rows) {
    const agg = aggs.get(String(a.id));
    if (!agg) continue;
    candidates.push({
      id: String(a.id),
      title: a.name,
      subtitle: { kind: "arc", order: a.orderIdx ?? null, nameJa: a.nameJa ?? null },
      image: null,
      href: `/wiki/arcs/${a.slug}`,
      average: agg.average,
      count: agg.count,
      bayes: agg.bayes,
      ...(agg.reference ? { reference: agg.reference } : {}),
    });
  }
  return candidates;
}

/** Keep only the entries with at least `min` votes (0: every rated entry). */
function withMinVotes(aggs: Map<string, AggRow>, min: number): Map<string, AggRow> {
  if (min <= 0) return aggs;
  return new Map([...aggs].filter(([, agg]) => agg.count >= min));
}

/**
 * Supplement ONLY unrated entries (`!aggs.has(id)`) with verified external reference ratings
 * (IMDb dataset). Existing community ratings in `site_ratings` are NEVER overwritten or modified.
 */
function mergeExternalFallbacks(
  kind: ExternalRatingKind,
  communityAggs: Map<string, AggRow>,
): Map<string, AggRow> {
  const merged = new Map(communityAggs);
  const refs = getAllExternalReferenceRatings(kind);
  for (const [targetId, ref] of Object.entries(refs)) {
    if (merged.has(targetId)) continue;
    const weight = externalReferenceWeight(ref.votes);
    merged.set(targetId, {
      targetId,
      average: ref.score10,
      count: 0,
      bayes: bayesianScore(ref.score10, weight),
      reference: {
        source: ref.source,
        score10: ref.score10,
        votes: ref.votes,
        ...(ref.imdbId ? { imdbId: ref.imdbId } : {}),
      },
    });
  }
  return merged;
}

async function loadCommunityTops(
  minEntryVotes = 0,
  includeExternalFallback = true,
): Promise<CommunityTopsPayload> {
  try {
    // Run Hyperdrive queries sequentially (never concurrent Promise.all on one pg client).
    const rawEpAggs = withMinVotes(await ratingAggs("episode"), minEntryVotes);
    const rawMovieAggs = withMinVotes(await ratingAggs("movie"), minEntryVotes);
    const rawGameAggs = withMinVotes(await ratingAggs("game"), minEntryVotes);
    const rawArcAggs = withMinVotes(await ratingAggs("arc"), minEntryVotes);

    const epAggs = includeExternalFallback
      ? mergeExternalFallbacks("episode", rawEpAggs)
      : rawEpAggs;
    const movieAggs = includeExternalFallback
      ? mergeExternalFallbacks("movie", rawMovieAggs)
      : rawMovieAggs;
    const gameAggs = includeExternalFallback
      ? mergeExternalFallbacks("game", rawGameAggs)
      : rawGameAggs;
    const arcAggs = includeExternalFallback
      ? mergeExternalFallbacks("arc", rawArcAggs)
      : rawArcAggs;

    const epCandidates = await loadEpisodeCandidates(epAggs);
    const movieCandidates = await loadMovieCandidates(movieAggs);
    const gameCandidates = await loadGameCandidates(gameAggs);
    const arcCandidates = await loadArcCandidates(arcAggs);

    const allGlobalCandidates: Omit<CommunityTopEntry, "rank">[] = [
      ...epCandidates.map(({ series: _series, ...rest }) => rest),
      ...movieCandidates,
      ...gameCandidates,
      ...arcCandidates,
    ];

    const boards: CommunityTopBoard[] = COMMUNITY_TOP_BOARDS.map((def) => {
      if (def.kind === "global") {
        return buildBoardFromCandidates(def, allGlobalCandidates);
      }
      if (def.kind === "episode") {
        const seriesSet = new Set(def.series);
        const filtered = epCandidates
          .filter((c) => seriesSet.has(c.series))
          .map(({ series: _series, ...rest }) => rest);
        return buildBoardFromCandidates(def, filtered);
      }
      if (def.kind === "movie") {
        return buildBoardFromCandidates(def, movieCandidates);
      }
      if (def.kind === "game") {
        return buildBoardFromCandidates(def, gameCandidates);
      }
      return buildBoardFromCandidates(def, arcCandidates);
    });

    const globalVotes = allGlobalCandidates.reduce((n, c) => n + (c.reference ? 0 : c.count), 0);
    return {
      boards,
      globalVotes,
      generatedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.error("[community-tops] lecture échouée :", e);
    return {
      boards: COMMUNITY_TOP_BOARDS.map((def) => ({
        def,
        entries: [],
        communityEntries: [],
        referenceEntries: [],
        totalVotes: 0,
        ratedCount: 0,
        referenceCount: 0,
      })),
      globalVotes: 0,
      generatedAt: new Date().toISOString(),
    };
  }
}

/**
 * Charge tous les boards Top 10 — partagé home / classements / badges.
 *
 * **5 minutes et non 1.** Le `revalidate` d'un `unstable_cache` remonte au
 * niveau de la ROUTE, exactement comme celui d'un `fetch` : ces 60 secondes
 * plafonnaient à elles seules la revalidation de la page d'accueil, quels que
 * soient les 900 secondes qu'elle déclare. Un top communautaire bouge quand
 * quelqu'un vote ; à l'échelle de trafic du site, une minute de fraîcheur était
 * un réglage sans objet payé par une régénération de page toutes les minutes.
 *
 * Le tag `community-tops` est posé mais **n'est appelé par aucun
 * `revalidateTag`** à ce jour : la seule fraîcheur est donc l'expiration. Le
 * jour où un vote devra se voir immédiatement, c'est le tag qu'il faudra
 * invalider — pas ce délai qu'il faudra raccourcir.
 *
 * Ne throw jamais.
 */
export const getCommunityTops = unstable_cache(
  () => loadCommunityTops(0, true),
  ["community-tops-v7"],
  {
    revalidate: 300,
    tags: ["community-tops"],
  },
);

/**
 * Rang podium d'une fiche (si elle est dans le top 3 d'un board).
 * Prefère le meilleur rang si plusieurs boards matchent (ex. rare).
 */
export async function getCommunityRankFor(
  kind: CommunityTopKind,
  targetId: string | number,
): Promise<CommunityRankInfo | null> {
  const id = String(targetId);
  const data = await getCommunityTops();
  let best: CommunityRankInfo | null = null;

  for (const board of data.boards) {
    if (board.def.kind !== kind) continue;
    const entry = board.entries.find((e) => e.id === id && !e.reference);
    if (!entry || entry.rank > 3) continue;
    const info: CommunityRankInfo = {
      rank: entry.rank as 1 | 2 | 3,
      boardId: board.def.id,
      average: entry.average,
      count: entry.count,
      href: `/rankings#${board.def.id}`,
    };
    if (!best || info.rank < best.rank) best = info;
  }
  return best;
}

/**
 * The home « best of »: the same boards, ranked among entries with at least
 * `HOME_TOPS_MIN_ENTRY_VOTES` votes, so a podium is never built on one or two 5.0 votes.
 * `/rankings` keeps `getCommunityTops` and every vote.
 */
export const getHomeCommunityTops = unstable_cache(
  () => loadCommunityTops(HOME_TOPS_MIN_ENTRY_VOTES, false),
  ["community-tops-home-v4"],
  { revalidate: 300, tags: ["community-tops"] },
);

type AllRankedWorksSnapshot = {
  episodes: EpisodeCandidate[];
  movies: Omit<CommunityTopEntry, "rank">[];
  games: Omit<CommunityTopEntry, "rank">[];
  arcs: Omit<CommunityTopEntry, "rank">[];
  generatedAt: string;
};

/**
 * Loads all rated works (DBFR community ratings + verified IMDb fallback for unrated items)
 * once without board duplication so `unstable_cache` stays compact (~215 KB).
 */
async function loadAllRankedWorks(): Promise<AllRankedWorksSnapshot> {
  try {
    const rawEpAggs = await ratingAggs("episode");
    const rawMovieAggs = await ratingAggs("movie");
    const rawGameAggs = await ratingAggs("game");
    const rawArcAggs = await ratingAggs("arc");

    const epAggs = mergeExternalFallbacks("episode", rawEpAggs);
    const movieAggs = mergeExternalFallbacks("movie", rawMovieAggs);
    const gameAggs = mergeExternalFallbacks("game", rawGameAggs);
    const arcAggs = mergeExternalFallbacks("arc", rawArcAggs);

    const episodes = await loadEpisodeCandidates(epAggs);
    const movies = await loadMovieCandidates(movieAggs);
    const games = await loadGameCandidates(gameAggs);
    const arcs = await loadArcCandidates(arcAggs);

    return {
      episodes,
      movies,
      games,
      arcs,
      generatedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.error("[community-tops] full works load failed:", e);
    return {
      episodes: [],
      movies: [],
      games: [],
      arcs: [],
      generatedAt: new Date().toISOString(),
    };
  }
}

const getAllRankedWorks = unstable_cache(() => loadAllRankedWorks(), ["community-tops-all-v3"], {
  revalidate: 300,
  tags: ["community-tops"],
});

/**
 * Returns the complete, unclipped ranking for a single `/rankings` works board,
 * including both DBFR + IMDb reference entries and the strict DBFR-only slice.
 */
export async function getCommunityBoardFull(
  boardId: CommunityTopBoardId,
): Promise<CommunityBoardFullPayload> {
  const def = boardById(boardId) ?? COMMUNITY_TOP_BOARDS[0];
  const snap = await getAllRankedWorks();

  let candidates: Omit<CommunityTopEntry, "rank">[];
  if (def.kind === "global") {
    candidates = [
      ...snap.episodes.map(({ series: _series, ...rest }) => rest),
      ...snap.movies,
      ...snap.games,
      ...snap.arcs,
    ];
  } else if (def.kind === "episode") {
    const seriesSet = new Set(def.series);
    candidates = snap.episodes
      .filter((c) => seriesSet.has(c.series))
      .map(({ series: _series, ...rest }) => rest);
  } else if (def.kind === "movie") {
    candidates = snap.movies;
  } else if (def.kind === "game") {
    candidates = snap.games;
  } else {
    candidates = snap.arcs;
  }

  const communityOnly = candidates.filter((c) => !c.reference);
  const referenceOnly = candidates.filter((c) => Boolean(c.reference));
  const totalVotes = communityOnly.reduce((n, c) => n + c.count, 0);

  return {
    boardId: def.id,
    entries: rankAllEntries(candidates),
    communityEntries: rankAllEntries(communityOnly),
    referenceEntries: rankAllEntries(referenceOnly),
    totalVotes,
    ratedCount: communityOnly.length,
    referenceCount: referenceOnly.length,
    generatedAt: snap.generatedAt,
  };
}
