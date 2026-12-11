import { describe, expect, test } from "bun:test";
import {
  boundedLevenshtein,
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
  createdAt: "2025-01-01T00:00:00.000Z",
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
});
