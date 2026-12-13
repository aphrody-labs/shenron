// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import {
  buildMarketLinks,
  cycleCollectionStatus,
  extractReleaseYear,
  getRarityTheme,
  isLandscapeDimensions,
  normalizeCardImageSrc,
} from "../src/components/wiki/card-catalog-theme";

test("isLandscapeDimensions flags horizontal card scans for 90-degree rotation", () => {
  expect(isLandscapeDimensions(800, 560)).toBe(true);
  expect(isLandscapeDimensions(590, 860)).toBe(false);
  expect(isLandscapeDimensions(600, 600)).toBe(false);
  expect(isLandscapeDimensions(null, 800)).toBe(false);
  expect(isLandscapeDimensions(800, null)).toBe(false);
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
  expect(gridSource).toContain("dbfr-card-img-rotated");
  expect(catalogSource).toContain("CARD_CATALOG_PAGE_SIZE = 49");
  // Postgres rejects SELECT DISTINCT when ORDER BY uses expressions outside the select list.
  expect(catalogSource).not.toMatch(/selectDistinct\([\s\S]*?orderBy\([\s\S]*?substring\(/);
  // releaseDate is a Postgres DATE column: never COALESCE it with empty string '' or raw v.card_id.
  expect(catalogSource).not.toContain("releaseDate}, '')");
  expect(catalogSource).not.toContain("v.card_id");
});

test("extractReleaseYear and buildMarketLinks build valid collector market URLs", () => {
  expect(extractReleaseYear("1988-11-01")).toBe("1988");
  expect(extractReleaseYear("1995")).toBe("1995");
  expect(extractReleaseYear(null)).toBeNull();

  const links = buildMarketLinks({
    seriesName: "Dragon Ball Carddass",
    cardNumber: "1",
    displayName: "Son Goku",
    japaneseName: "孫悟空",
  });
  expect(links.map((l) => l.id)).toEqual(["ebay", "mercari", "yahoo", "cardmarket"]);
  expect(links[0]!.href).toContain("LH_Sold=1");
  expect(links[1]!.href).toContain("jp.mercari.com");
});
