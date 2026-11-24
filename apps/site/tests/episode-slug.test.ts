// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { episodeSlug, parseEpisodeSlugOrId } from "../src/lib/episode-series-links";

describe("episodeSlug & parseEpisodeSlugOrId", () => {
  test("builds clean accent-stripped SEO slugs", () => {
    expect(episodeSlug({ id: 881, title: "La Résurrection de « F »" })).toBe(
      "881-la-resurrection-de-f",
    );
    expect(episodeSlug({ id: 880, title: "La Bataille des dieux" })).toBe(
      "880-la-bataille-des-dieux",
    );
    expect(episodeSlug({ id: 875, title: "" })).toBe("875");
  });

  test("parses both numeric IDs and canonical slugs while rejecting invalid formats", () => {
    expect(parseEpisodeSlugOrId("881")).toBe(881);
    expect(parseEpisodeSlugOrId("881-la-resurrection-de-f")).toBe(881);
    expect(parseEpisodeSlugOrId("007")).toBeNull();
    expect(parseEpisodeSlugOrId("not-an-id")).toBeNull();
    expect(parseEpisodeSlugOrId("881-Bad_Slug")).toBeNull();
  });
});
