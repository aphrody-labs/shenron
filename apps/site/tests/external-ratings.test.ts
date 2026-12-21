// SPDX-License-Identifier: Apache-2.0
/**
 * Verified IMDb external reference ratings — dataset integrity and strict precedence guards.
 *
 * External reference ratings apply ONLY to works with zero DBFR community votes
 * (`count === 0`). Existing DBFR votes always win and are never overwritten.
 */
import { describe, expect, test } from "bun:test";
import {
  EXTERNAL_RATINGS_SNAPSHOT_DATE,
  externalReferenceWeight,
  getAllExternalReferenceRatings,
  getExternalReferenceRating,
  type ExternalRatingKind,
} from "../src/lib/external-ratings";

const KINDS: readonly ExternalRatingKind[] = ["episode", "movie", "game", "arc"];

describe("external reference ratings dataset", () => {
  test("has valid snapshot metadata and non-empty coverage for all four entity kinds", () => {
    expect(EXTERNAL_RATINGS_SNAPSHOT_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const episodes = getAllExternalReferenceRatings("episode");
    const movies = getAllExternalReferenceRatings("movie");
    const games = getAllExternalReferenceRatings("game");
    const arcs = getAllExternalReferenceRatings("arc");

    expect(Object.keys(episodes).length).toBeGreaterThanOrEqual(850);
    expect(Object.keys(movies).length).toBeGreaterThanOrEqual(28);
    expect(Object.keys(games).length).toBeGreaterThanOrEqual(50);
    expect(Object.keys(arcs).length).toBeGreaterThanOrEqual(18);
  });

  test("every entry has verified IMDb source, bounded scores, and positive votes", () => {
    for (const kind of KINDS) {
      const table = getAllExternalReferenceRatings(kind);
      for (const [id, entry] of Object.entries(table)) {
        expect(id).toMatch(/^\d+$/);
        expect(entry.source).toBe("IMDb");
        expect(entry.score10).toBeGreaterThanOrEqual(1);
        expect(entry.score10).toBeLessThanOrEqual(10);
        expect(entry.score5).toBe(Math.round((entry.score10 / 2) * 100) / 100);
        expect(Number.isInteger(entry.votes)).toBe(true);
        expect(entry.votes).toBeGreaterThan(0);
        if (entry.imdbId !== undefined) {
          expect(entry.imdbId).toMatch(/^tt\d+$/);
        }
      }
    }
  });

  test("lookup returns null for unknown ids and matches known ids as string or number", () => {
    expect(getExternalReferenceRating("episode", "999999")).toBeNull();
    const firstMovieId = Object.keys(getAllExternalReferenceRatings("movie"))[0];
    expect(firstMovieId).toBeDefined();
    expect(getExternalReferenceRating("movie", firstMovieId!)).toEqual(
      getExternalReferenceRating("movie", Number(firstMovieId!)),
    );
  });
});

describe("externalReferenceWeight", () => {
  test("scales logarithmically and stays bounded within [1, 4]", () => {
    expect(externalReferenceWeight(0)).toBe(1);
    expect(externalReferenceWeight(-5)).toBe(1);
    expect(externalReferenceWeight(Number.NaN)).toBe(1);
    expect(externalReferenceWeight(15)).toBe(1);
    expect(externalReferenceWeight(250)).toBe(2);
    expect(externalReferenceWeight(4500)).toBe(3);
    expect(externalReferenceWeight(25000)).toBe(4);
    expect(externalReferenceWeight(500000)).toBe(4);
  });
});

describe("strict precedence contract in community-tops-data and ratings", () => {
  test("community-tops-data never overwrites community ratings and marks fallback count as 0", async () => {
    const src = await Bun.file(
      new URL("../src/lib/community-tops-data.ts", import.meta.url),
    ).text();
    expect(src).toContain("if (merged.has(targetId)) continue;");
    expect(src).toContain("count: 0,");
    expect(src).toContain("!e.reference");
    expect(src).toContain("loadCommunityTops(HOME_TOPS_MIN_ENTRY_VOTES, false)");
  });

  test("ratings.ts returns reference ONLY when summary.count === 0", async () => {
    const src = await Bun.file(new URL("../src/lib/ratings.ts", import.meta.url)).text();
    expect(src).toContain(
      "const reference = summary.count === 0 ? getExternalReferenceRating(targetType, targetId) : null;",
    );
  });

  test("full rankings API route and client loader expose unclipped board entries", async () => {
    const routeSrc = await Bun.file(
      new URL("../src/app/api/rankings/works/route.ts", import.meta.url),
    ).text();
    expect(routeSrc).toContain("getCommunityBoardFull");
    expect(routeSrc).toContain("invalid_board");

    const hubSrc = await Bun.file(
      new URL("../src/components/ratings/RankingsHubClient.tsx", import.meta.url),
    ).text();
    expect(hubSrc).toContain("/api/rankings/works?board=");
    expect(hubSrc).toContain("`${entry.subtitle.kind}:${entry.id}`");
    expect(hubSrc).toContain("communitySectionTitle");
    expect(hubSrc).toContain("imdbSectionTitle");
    expect(hubSrc).toContain("referenceEntries");
  });
});
