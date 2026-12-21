// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import {
  cleanCardDisplayName,
  compareCardSetsChronologically,
  computeSequentialSetGaps,
  cycleCollectionStatus,
  extractReleaseYear,
  formatCardSetLabel,
  getRarityTheme,
  isLandscapeDimensions,
  isSquareDimensions,
  normalizeCardImageSrc,
  OFFICIAL_DRAGON_BALL_CARD_LINES,
} from "../src/components/wiki/card-catalog-theme";

test("isLandscapeDimensions flags horizontal card scans for 90-degree rotation", () => {
  expect(isLandscapeDimensions(800, 560)).toBe(true);
  expect(isLandscapeDimensions(590, 860)).toBe(false);
  expect(isLandscapeDimensions(600, 600)).toBe(false);
  expect(isLandscapeDimensions(null, 800)).toBe(false);
  expect(isLandscapeDimensions(800, null)).toBe(false);
  expect(isSquareDimensions(400, 400)).toBe(true);
  expect(isSquareDimensions(520, 500)).toBe(true);
  expect(isSquareDimensions(590, 860)).toBe(false);
  expect(isSquareDimensions(800, 560)).toBe(false);
});

test("normalizeCardImageSrc handles absolute, root-relative and dot-relative URLs", () => {
  expect(normalizeCardImageSrc(null)).toBeNull();
  expect(normalizeCardImageSrc("  ")).toBeNull();
  expect(normalizeCardImageSrc("https://cdn.dragonballfr.com/assets/fluxdown/cards/1.webp")).toBe(
    "https://cdn.dragonballfr.com/assets/fluxdown/cards/1.webp",
  );
  expect(normalizeCardImageSrc("./assets/wiki/cards/1.png")).toBe("/assets/wiki/cards/1.png");
  expect(normalizeCardImageSrc("assets/wiki/cards/1.png")).toBe("/assets/wiki/cards/1.png");
});

test("getRarityTheme maps card rarities to distinct Dragon Ball color tiers", () => {
  expect(getRarityTheme("LR").tier).toBe("gold");
  expect(getRarityTheme("PRISM").isPrism).toBe(true);
  expect(getRarityTheme("UR").tier).toBe("violet");
  expect(getRarityTheme("SR").tier).toBe("blue");
  expect(getRarityTheme("R").tier).toBe("orange");
  expect(getRarityTheme(null).tier).toBe("classic");
});

test("cycleCollectionStatus cycles owned -> duplicate -> wishlist -> none", () => {
  expect(cycleCollectionStatus(undefined)).toBe("owned");
  expect(cycleCollectionStatus("owned")).toBe("duplicate");
  expect(cycleCollectionStatus("duplicate")).toBe("wishlist");
  expect(cycleCollectionStatus("wishlist")).toBeUndefined();
});

test("wiki cards catalog configures 7-column desktop grid, uniform 59/86 thumbnails and wide shell", async () => {
  const pageSource = await Bun.file(
    new URL("../src/app/wiki/cards/page.tsx", import.meta.url),
  ).text();
  const gridSource = await Bun.file(
    new URL("../src/components/wiki/CardCatalogGridClient.tsx", import.meta.url),
  ).text();
  const catalogSource = await Bun.file(
    new URL("../src/lib/card-catalog.ts", import.meta.url),
  ).text();

  expect(pageSource).toContain('width="wide"');
  expect(gridSource).toContain("xl:grid-cols-7");
  expect(gridSource).toContain("aspect-[59/86]");
  expect(gridSource).toContain("object-cover");
  expect(gridSource).toContain("isLandscapeDimensions(");
  expect(gridSource).not.toContain("object-fill");
  expect(gridSource).toContain("dbfr-album-cover");
  expect(gridSource).toContain("dbfr-album-spine");
  expect(gridSource).toContain("dbfr-card-img-rotated");
  expect(gridSource).toContain("/api/cards/catalog");
  expect(gridSource).toContain("turnNextSpread");
  expect(gridSource).toContain("IntersectionObserver");
  expect(gridSource).toContain("spreadFlipped");
  expect(gridSource).toContain("pickWeightedBooster");
  expect(catalogSource).toContain("CARD_CATALOG_PAGE_SIZE = 49");
  // Postgres rejects SELECT DISTINCT when ORDER BY uses expressions outside the select list.
  expect(catalogSource).not.toMatch(/selectDistinct\([\s\S]*?orderBy\([\s\S]*?substring\(/);
  // releaseDate is a Postgres DATE column: never COALESCE it with empty string '' or raw v.card_id.
  expect(catalogSource).not.toContain("releaseDate}, '')");
  expect(catalogSource).not.toContain("v.card_id");
});

test("extractReleaseYear and official card lines directory cover all eras with no external buy links", async () => {
  expect(extractReleaseYear("1988-11-01")).toBe("1988");
  expect(extractReleaseYear("1995")).toBe("1995");
  expect(extractReleaseYear(null)).toBeNull();

  const ids = OFFICIAL_DRAGON_BALL_CARD_LINES.map((line) => line.id);
  expect(ids).toContain("carddass-hondan");
  expect(ids).toContain("carddass-fr");
  expect(ids).toContain("super-battle");
  expect(ids).toContain("visual-adventure");
  expect(ids).toContain("pp-cards");
  expect(ids).toContain("db-heroes");
  expect(ids).toContain("sdbh");
  expect(ids).toContain("dbs-masters");
  expect(ids).toContain("dbs-fusion-world");
  expect(ids).toContain("super-divers");
  expect(ids).toContain("hero-collection");
  expect(ids).toContain("trading-collection");
  expect(ids).toContain("dbz-cardgame-jcc");
  expect(ids).toContain("morinaga-wafer");
  expect(ids).toContain("meiji-promo");
  expect(ids).toContain("gumica");
  expect(ids).toContain("seal-wafer");
  expect(ids).toContain("itajaga");
  expect(ids).toContain("lamincards-diramix");
  expect(OFFICIAL_DRAGON_BALL_CARD_LINES.length).toBeGreaterThanOrEqual(28);

  const detailSource = await Bun.file(
    new URL("../src/app/wiki/cards/[slug]/page.tsx", import.meta.url),
  ).text();
  expect(detailSource).not.toContain("ebay.com");
  expect(detailSource).not.toContain("mercari.com");
  expect(detailSource).not.toContain("cardmarket.com");
});

test("compareCardSetsChronologically orders Carddass Parts 1..4 before Part 5+, FR Serie 0 first, and DBH H -> GM -> JM -> GDM -> Promos", () => {
  const hondan = [
    { name: "Dragon Ball Carddass Hondan Part 10" },
    { name: "Dragon Ball Carddass Hondan Part 5" },
    { name: "第2弾・天下一武道会" },
    { name: "第1弾・格闘技大決戦" },
  ].toSorted(compareCardSetsChronologically);
  expect(hondan.map((s) => s.name)).toEqual([
    "第1弾・格闘技大決戦",
    "第2弾・天下一武道会",
    "Dragon Ball Carddass Hondan Part 5",
    "Dragon Ball Carddass Hondan Part 10",
  ]);

  const dbh = [
    { name: "Dragon Ball Heroes GDM1" },
    { name: "Dragon Ball Heroes Promotional Cards (GDM)" },
    { name: "Dragon Ball Heroes JM1" },
    { name: "第1弾" },
    { name: "Dragon Ball Heroes GM1" },
    { name: "Dragon Ball Heroes Promotional Cards (Pre-GM)" },
  ].toSorted(compareCardSetsChronologically);
  expect(dbh.map((s) => s.name)).toEqual([
    "第1弾",
    "Dragon Ball Heroes GM1",
    "Dragon Ball Heroes JM1",
    "Dragon Ball Heroes GDM1",
    "Dragon Ball Heroes Promotional Cards (Pre-GM)",
    "Dragon Ball Heroes Promotional Cards (GDM)",
  ]);

  expect(formatCardSetLabel("第1弾・格闘技大決戦", "Dragon Ball Carddass")).toBe(
    "Hondan Part 1 · 第1弾・格闘技大決戦",
  );
  expect(formatCardSetLabel("第1弾", "Dragon Ball Heroes")).toBe("DBH H1 · 第1弾");
  expect(cleanCardDisplayName("Carddass FR #1 (Partie 1 (Le Grand Combat))")).toBe(
    "Carddass FR #1",
  );

  const modern = [
    { name: "Super Dragon Ball Heroes Meteor Mission 2" },
    { name: "Super Dragon Ball Heroes Ultra God Mission 1" },
    { name: "Super Dragon Ball Heroes Big Bang Mission 1" },
    { name: "Super Dragon Ball Heroes Universe Mission 1" },
  ].toSorted(compareCardSetsChronologically);
  expect(modern.map((s) => s.name)).toEqual([
    "Super Dragon Ball Heroes Universe Mission 1",
    "Super Dragon Ball Heroes Big Bang Mission 1",
    "Super Dragon Ball Heroes Ultra God Mission 1",
    "Super Dragon Ball Heroes Meteor Mission 2",
  ]);
});

test("computeSequentialSetGaps detects missing numbered slots without flagging Bandai Part 6 #216 quirk", () => {
  const frPart6 = Array.from({ length: 42 }, (_, idx) => String(211 + idx)).filter(
    (n) => n !== "248",
  );
  const gap = computeSequentialSetGaps(frPart6, "Partie 6 (Le Grand Combat)");
  expect(gap).not.toBeNull();
  expect(gap?.missingNumbers).toEqual(["248"]);
  expect(gap?.archivedCount).toBe(41);
  expect(gap?.expectedCount).toBe(42);

  const hondanPart6 = Array.from({ length: 42 }, (_, idx) => String(211 + idx)).filter(
    (n) => n !== "216",
  );
  const noFalseGap = computeSequentialSetGaps(hondanPart6, "Hondan Part 6");
  expect(noFalseGap?.missingNumbers).toEqual([]);
});
