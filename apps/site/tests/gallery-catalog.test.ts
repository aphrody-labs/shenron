import { describe, expect, test } from "bun:test";
import {
  boundedLevenshtein,
  filterAndPaginateGallery,
  normalizeFuzzy,
  scoreGalleryItem,
  type GalleryItem,
} from "../src/lib/gallery-fuzzy";

const GOKU: GalleryItem = {
  id: "char-1",
  title: "Son Goku",
  titleJa: "孫悟空",
  kind: "image",
  entityType: "character",
  entityId: "son-goku",
  series: "DBZ",
  mimeType: "image/webp",
  thumbnailUrl: "https://cdn.dragonballfr.com/assets/wiki/son-goku.webp",
  url: "https://cdn.dragonballfr.com/assets/wiki/son-goku.webp",
  downloadUrl: "https://cdn.dragonballfr.com/assets/wiki/son-goku.webp",
  contextUrl: "https://dragonballfr.com/api/assets/context?type=character&slug=son-goku",
  composeUrl: "https://dragonballfr.com/api/assets/compose?type=character&slug=son-goku",
  tags: ["personnage", "saiyan"],
  linked: true,
  bucket: "wiki",
  createdAt: "2025-01-01T00:00:00.000Z",
};

const INTERVIEW: GalleryItem = {
  id: "interview-42",
  title: "Akira Toriyama Super Interview 1995",
  kind: "image",
  entityType: "interview",
  entityId: "42",
  series: "DB",
  mimeType: "image/webp",
  thumbnailUrl: "https://cdn.dragonballfr.com/assets/wiki/databooks/42.webp",
  url: "https://cdn.dragonballfr.com/assets/wiki/databooks/42.webp",
  downloadUrl: "https://cdn.dragonballfr.com/assets/wiki/databooks/42.webp",
  contextUrl: "https://dragonballfr.com/api/assets/context?type=databook&id=42",
  composeUrl: "https://dragonballfr.com/api/assets/compose?type=databook&id=42",
  tags: ["interview", "toriyama"],
  linked: true,
  bucket: "databooks",
  createdAt: "2025-02-01T00:00:00.000Z",
};

const ORPHAN: GalleryItem = {
  id: "asset-999",
  title: "Unused Namek Sky",
  kind: "image",
  entityType: "orphan",
  entityId: "999",
  series: "DB",
  mimeType: "image/png",
  thumbnailUrl: "https://cdn.dragonballfr.com/assets/orphan/namek-sky.png",
  url: "https://cdn.dragonballfr.com/assets/orphan/namek-sky.png",
  downloadUrl: "https://cdn.dragonballfr.com/assets/orphan/namek-sky.png",
  contextUrl: "https://dragonballfr.com/api/assets/context?src=namek-sky",
  composeUrl: "https://dragonballfr.com/api/assets/compose?src=namek-sky",
  tags: ["orphan", "non-lie"],
  linked: false,
  bucket: "orphan",
  createdAt: "2025-03-01T00:00:00.000Z",
};

describe("TV gallery fuzzy search", () => {
  test("normalizes accents and computes bounded Levenshtein distance", () => {
    expect(normalizeFuzzy("Épisode — Végéta!")).toBe("episode vegeta");
    expect(boundedLevenshtein("goku", "gokou", 2)).toBe(1);
    expect(boundedLevenshtein("goku", "freezer", 2)).toBeGreaterThan(2);
  });

  test("ranks exact, prefix, and fuzzy typos above unrelated queries", () => {
    const exact = scoreGalleryItem(GOKU, "Son Goku");
    const typo = scoreGalleryItem(GOKU, "gokou");
    const unrelated = scoreGalleryItem(GOKU, "freezer");
    expect(exact).toBeGreaterThan(typo);
    expect(typo).toBeGreaterThan(0);
    expect(unrelated).toBe(0);
  });

  test("computes dynamic facets, linked/orphan filters, sorting, and 1-based pagination", () => {
    const corpus = [GOKU, INTERVIEW, ORPHAN];

    const all = filterAndPaginateGallery(corpus, { limit: 2, page: 1, sort: "newest" });
    expect(all.total).toBe(3);
    expect(all.page).toBe(1);
    expect(all.totalPages).toBe(2);
    expect(all.hasMore).toBe(true);
    expect(all.items).toHaveLength(2);
    expect(all.facets.byLinked).toEqual({ all: 3, linked: 2, orphan: 1 });
    expect(all.facets.byEntity).toEqual({ character: 1, interview: 1, orphan: 1 });
    expect(all.facets.byBucket).toEqual({ wiki: 1, databooks: 1, orphan: 1 });

    const page2 = filterAndPaginateGallery(corpus, { limit: 2, page: 2, sort: "newest" });
    expect(page2.items).toHaveLength(1);
    expect(page2.hasMore).toBe(false);

    const orphansOnly = filterAndPaginateGallery(corpus, { linked: "orphan" });
    expect(orphansOnly.items.map((i) => i.id)).toEqual(["asset-999"]);

    const interviewsOnly = filterAndPaginateGallery(corpus, {
      entity: "interview",
      bucket: "databooks",
    });
    expect(interviewsOnly.items.map((i) => i.id)).toEqual(["interview-42"]);

    const bySeries = filterAndPaginateGallery(corpus, { sort: "series" });
    expect(bySeries.items.map((i) => i.series)).toEqual(["DB", "DB", "DBZ"]);
  });

  test("gallery-catalog uses sequential Hyperdrive queries (no Promise.all) and covers all DB media tables", async () => {
    const src = await Bun.file(new URL("../src/lib/gallery-catalog.ts", import.meta.url)).text();
    expect(src).not.toContain("Promise.all(");
    for (const sym of [
      "botPlanets",
      "botTechniques",
      "botBattles",
      "botContributors",
      "botCharacterVariants",
      "botCharacterVariantAppearances",
      "botCharacterRelations",
      "botCharacterArcs",
      "botMangaChapters",
      "botMediaVolumes",
      "botMediaPublications",
      "botDragonballcnVolumes",
      "cardCatalogCards",
      "posts",
      "portraitXv2",
      "scenePreview",
    ]) {
      expect(src).toContain(sym);
    }
  });
});
