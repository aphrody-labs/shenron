import { describe, expect, test } from "bun:test";
import {
  databookVariantUrl,
  isPublicDatabookImage,
  publicDatabookImage,
} from "../src/lib/databook-media";

describe("public databook media", () => {
  test("accepts public dragonballcn reader references", () => {
    const page =
      "https://comic.dragonballcn.com/list/0.Dragon_Ball-buyao_daolian_ya/9.11.zongji/01/195-nJmh3.jpg";
    expect(isPublicDatabookImage(page)).toBe(true);
    expect(publicDatabookImage(page)).toBe(page);
  });

  test("accepts the http form of the public reader", () => {
    expect(publicDatabookImage("http://comic.dragonballcn.com/list/book/001.jpg")).toBe(
      "http://comic.dragonballcn.com/list/book/001.jpg",
    );
  });

  test("keeps local assets and unrelated remote images", () => {
    expect(publicDatabookImage(" ./assets/wiki/databooks/page.jpg ")).toBe(
      "./assets/wiki/databooks/page.jpg",
    );
    expect(publicDatabookImage("/wiki/databooks/page.webp")).toBe("/wiki/databooks/page.webp");
    expect(publicDatabookImage("https://comic.dragonballcn.com/images/cover/book.gif")).toBe(
      "https://comic.dragonballcn.com/images/cover/book.gif",
    );
    expect(publicDatabookImage("https://images.google.com/book.webp")).toBe(
      "https://images.google.com/book.webp",
    );
  });

  test("rejects empty values", () => {
    expect(isPublicDatabookImage(null)).toBe(false);
    expect(publicDatabookImage(undefined)).toBeNull();
    expect(publicDatabookImage("   ")).toBeNull();
  });

  test("rejects malformed or unsafe absolute references", () => {
    expect(publicDatabookImage("https://")).toBeNull();
    expect(publicDatabookImage("javascript:alert(1)")).toBeNull();
    expect(publicDatabookImage("//comic.dragonballcn.com/list/book/001.jpg")).toBeNull();
  });
});

describe("databookVariantUrl", () => {
  test("maps wiki-asset paths and CDN URLs to edge-resized WebP variants", () => {
    expect(databookVariantUrl("/api/wiki-assets/databooks/cover.jpg", 360)).toBe(
      "/api/wiki-assets/databooks/cover.jpg?w=360",
    );
    expect(databookVariantUrl("./assets/wiki/databooks/page-1.png", 1400)).toBe(
      "/api/wiki-assets/databooks/page-1.png?w=1400",
    );
    expect(
      databookVariantUrl("https://cdn.dragonballfr.com/assets/wiki/databooks/scan.jpeg", 160),
    ).toBe("/api/wiki-assets/databooks/scan.jpeg?w=160");
  });

  test("returns direct untouched CDN HD URL when width is null", () => {
    expect(databookVariantUrl("/api/wiki-assets/databooks/cover.jpg", null)).toBe(
      "https://cdn.dbmedia.fun/assets/wiki/databooks/cover.jpg",
    );
    expect(databookVariantUrl("assets/wiki/databooks/page.jpg", null)).toBe(
      "https://cdn.dbmedia.fun/assets/wiki/databooks/page.jpg",
    );
    expect(
      databookVariantUrl("https://cdn.dragonballfr.com/assets/wiki/databooks/scan.jpeg", null),
    ).toBe("https://cdn.dbmedia.fun/assets/wiki/databooks/scan.jpeg");
  });

  test("leaves external URLs untouched and rejects invalid inputs", () => {
    const ext = "https://comic.dragonballcn.com/list/book/001.jpg";
    expect(databookVariantUrl(ext, 720)).toBe(ext);
    expect(databookVariantUrl(ext, null)).toBe(ext);
    expect(databookVariantUrl(null, 360)).toBeNull();
    expect(databookVariantUrl("javascript:alert(1)", 360)).toBeNull();
  });
});
