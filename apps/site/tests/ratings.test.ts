/**
 * Règles de validation des notes (/10 par demi-étoiles) — testées SUR LE CODE RÉEL.
 */
import { describe, expect, test } from "bun:test";
import {
  RATING_SCALE_10_CUTOVER_ISO,
  RATING_TARGET_TYPES,
  clampScore,
  isRatingTargetType,
  normalizeStoredScore,
  ratingWriteTimestamp,
} from "../src/lib/ratings-rules";

const TYPES = RATING_TARGET_TYPES;

describe("rating target types", () => {
  test("accepte game/episode/movie/arc", () => {
    for (const t of TYPES) expect(isRatingTargetType(t)).toBe(true);
  });
  test("refuse tome/saga/personnage", () => {
    expect(isRatingTargetType("tome")).toBe(false);
    expect(isRatingTargetType("saga")).toBe(false);
    expect(isRatingTargetType("character")).toBe(false);
    expect(isRatingTargetType("")).toBe(false);
    expect(isRatingTargetType(null)).toBe(false);
  });
});

describe("rating score (1..10 half-star steps)", () => {
  test("1..10 valides", () => {
    expect(clampScore(1)).toBe(1);
    expect(clampScore(5)).toBe(5);
    expect(clampScore(9)).toBe(9);
    expect(clampScore(10)).toBe(10);
    expect(clampScore(7.4)).toBe(7);
    expect(clampScore(7.6)).toBe(8);
  });
  test("hors plage / NaN → null", () => {
    expect(clampScore(0)).toBeNull();
    expect(clampScore(11)).toBeNull();
    expect(clampScore(NaN)).toBeNull();
    expect(clampScore(Infinity)).toBeNull();
  });
});

describe("lossless legacy 1..5 to 1..10 normalization", () => {
  test("doubles legacy pre-cutover scores (1..5 -> 2..10)", () => {
    const before = new Date("2026-12-20T12:00:00.000Z");
    expect(normalizeStoredScore(1, before)).toBe(2);
    expect(normalizeStoredScore(3, before)).toBe(6);
    expect(normalizeStoredScore(4, before)).toBe(8);
    expect(normalizeStoredScore(5, before)).toBe(10);
  });

  test("preserves post-cutover scores (1..10) verbatim, including 1..5 half-stars", () => {
    const after = new Date("2026-12-22T00:00:00.000Z");
    expect(normalizeStoredScore(1, after)).toBe(1);
    expect(normalizeStoredScore(3, after)).toBe(3);
    expect(normalizeStoredScore(5, after)).toBe(5);
    expect(normalizeStoredScore(9, after)).toBe(9);
    expect(normalizeStoredScore(10, after)).toBe(10);
  });

  test("ratingWriteTimestamp is always strictly after cutover", () => {
    expect(ratingWriteTimestamp().getTime()).toBeGreaterThan(
      Date.parse(RATING_SCALE_10_CUTOVER_ISO),
    );
  });
});
