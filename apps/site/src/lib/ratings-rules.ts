/**
 * Règles de validation des notes — **client-safe**, sans `server-only`.
 *
 * Échelle unifiée sur 10 (5 étoiles par pas de demi-étoile : 1 = 0,5 ★ … 10 = 5 ★).
 * Les votes historiques déposés avant `RATING_SCALE_10_CUTOVER_ISO` sur l'ancienne
 * échelle 1..5 sont convertis à la lecture (`score * 2`) sans jamais altérer ni
 * perdre de lignes existantes en base.
 */
import { RATING_TARGET_TYPES, type RatingTargetType } from "@/db/schema";

export { RATING_TARGET_TYPES, type RatingTargetType };

export const RATING_COMMENT_MAX = 800;
export const RATING_SCORE_MIN = 1;
export const RATING_SCORE_MAX = 10;

/**
 * UTC instant when DBFR switched writes from legacy 1..5 integers to native 1..10
 * half-star integers. Rows with `updatedAt < cutover` and `score <= 5` are scaled `×2`.
 */
export const RATING_SCALE_10_CUTOVER_ISO = "2026-12-21T13:55:00.000Z";
export const RATING_SCALE_10_CUTOVER_MS = Date.parse(RATING_SCALE_10_CUTOVER_ISO);

export function isRatingTargetType(v: unknown): v is RatingTargetType {
  return typeof v === "string" && (RATING_TARGET_TYPES as readonly string[]).includes(v);
}

/** Ramène une note à un entier de 1 à 10 (demi-étoiles) ; `null` si inexploitable. */
export function clampScore(n: number): number | null {
  if (!Number.isFinite(n)) return null;
  const s = Math.round(n);
  if (s < RATING_SCORE_MIN || s > RATING_SCORE_MAX) return null;
  return s;
}

/**
 * Normalizes a persisted `site_ratings.score` to the unified 1..10 scale.
 * Legacy rows written before the cutover on 1..5 are doubled losslessly.
 */
export function normalizeStoredScore(rawScore: number, updatedAt: Date | string): number {
  const ts = updatedAt instanceof Date ? updatedAt.getTime() : Date.parse(updatedAt);
  if (Number.isFinite(ts) && ts < RATING_SCALE_10_CUTOVER_MS && rawScore >= 1 && rawScore <= 5) {
    return rawScore * 2;
  }
  return rawScore;
}

/**
 * Timestamp used when persisting a native 1..10 rating so it always sorts strictly
 * after `RATING_SCALE_10_CUTOVER_ISO`, even if deployed slightly ahead of the cutover.
 */
export function ratingWriteTimestamp(): Date {
  return new Date(Math.max(Date.now(), RATING_SCALE_10_CUTOVER_MS + 1000));
}
