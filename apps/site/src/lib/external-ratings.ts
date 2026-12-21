// SPDX-License-Identifier: Apache-2.0
/**
 * Verified external reference ratings (IMDb official dataset snapshot) used ONLY
 * as a transparent fallback when an episode, movie, game, or arc has zero DBFR
 * community ratings in `site_ratings`.
 *
 * Strict precedence rule: the moment at least 1 DBFR member rates an item, its
 * community rating completely replaces this reference score.
 */
import rawData from "@/data/external-reference-ratings.json";

export type ExternalRatingKind = "episode" | "movie" | "game" | "arc";

export interface ExternalReferenceRating {
  source: "IMDb";
  /** Official IMDb average rating on the 0..10 scale. */
  score10: number;
  /** Equivalent score scaled to 0..5 stars for DBFR ranking alignment. */
  score5: number;
  /** Official IMDb vote count from the dataset snapshot. */
  votes: number;
  /** IMDb title identifier (`tt...`), when tied to a single IMDb entry. */
  imdbId?: string;
}

interface ExternalRatingsDataset {
  schema: string;
  snapshotDate: string;
  sourceName: "IMDb";
  sourceDataset: string;
  episodes: Record<string, ExternalReferenceRating>;
  movies: Record<string, ExternalReferenceRating>;
  games: Record<string, ExternalReferenceRating>;
  arcs: Record<string, ExternalReferenceRating>;
}

const dataset = rawData as ExternalRatingsDataset;

export const EXTERNAL_RATINGS_SNAPSHOT_DATE = dataset.snapshotDate;

const KIND_TABLES: Record<ExternalRatingKind, Readonly<Record<string, ExternalReferenceRating>>> = {
  episode: dataset.episodes,
  movie: dataset.movies,
  game: dataset.games,
  arc: dataset.arcs,
};

/** Returns the verified external reference rating for a single entity, or `null` if unavailable. */
export function getExternalReferenceRating(
  kind: ExternalRatingKind,
  id: string | number,
): ExternalReferenceRating | null {
  return KIND_TABLES[kind][String(id)] ?? null;
}

/** Returns the full reference table for a given entity kind. */
export function getAllExternalReferenceRatings(
  kind: ExternalRatingKind,
): Readonly<Record<string, ExternalReferenceRating>> {
  return KIND_TABLES[kind];
}

/**
 * Effective Bayesian weight for an external reference rating so it competes fairly
 * with real DBFR member votes without burying community-rated podium winners.
 * Scales logarithmically with IMDb vote count, capped at 4.
 */
export function externalReferenceWeight(votes: number): number {
  if (!Number.isFinite(votes) || votes <= 0) return 1;
  return Math.max(1, Math.min(4, Math.floor(Math.log10(Math.max(10, votes)))));
}
