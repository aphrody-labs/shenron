import { describe, expect, test } from "bun:test";
import { renderContextCardSvg, type AssetContextBundle } from "./compose";

const SAMPLE_BUNDLE: Pick<AssetContextBundle, "entity" | "assets"> = {
  entity: {
    type: "character",
    id: "son-goku",
    slug: "son-goku",
    title: "Son Goku",
    titleJa: "孫悟空",
    subtitle: "Saiyan raised on Earth",
    description: "Protagonist of Dragon Ball, martial artist trained by Master Roshi and Whis.",
    series: "Dragon Ball",
    saga: "Saiyan Saga",
    canon: "manga-canon",
    tags: ["saiyan", "earth"],
    facts: [
      { label: "Race", value: "Saiyan" },
      { label: "Origin", value: "Planet Vegeta" },
    ],
    webUrl: "https://dragonballfr.com/wiki/characters/son-goku",
    apiUrl: "https://dragonballfr.com/api/assets/context?type=character&slug=son-goku",
  },
  assets: {
    all: [
      {
        id: "img-1",
        kind: "image",
        role: "portrait",
        label: "Son Goku portrait",
        url: "https://cdn.dragonballfr.com/assets/wiki/characters/son-goku.webp",
        mimeType: "image/webp",
        source: "wiki",
        context: {
          entityType: "character",
          entityId: "son-goku",
          title: "Son Goku",
        },
      },
      {
        id: "svg-1",
        kind: "svg",
        role: "emblem",
        label: "Dragon Ball 4 stars",
        url: "https://dragonballfr.com/api/assets/toriyama-svg/dragon-ball?stars=4",
        mimeType: "image/svg+xml",
        source: "toriyama-svg",
        context: {
          entityType: "character",
          entityId: "son-goku",
          title: "Son Goku",
        },
      },
    ],
    byKind: {
      image: [
        {
          id: "img-1",
          kind: "image",
          role: "portrait",
          label: "Son Goku portrait",
          url: "https://cdn.dragonballfr.com/assets/wiki/characters/son-goku.webp",
          mimeType: "image/webp",
          source: "wiki",
          context: {
            entityType: "character",
            entityId: "son-goku",
            title: "Son Goku",
          },
        },
      ],
      video: [],
      svg: [
        {
          id: "svg-1",
          kind: "svg",
          role: "emblem",
          label: "Dragon Ball 4 stars",
          url: "https://dragonballfr.com/api/assets/toriyama-svg/dragon-ball?stars=4",
          mimeType: "image/svg+xml",
          source: "toriyama-svg",
          context: {
            entityType: "character",
            entityId: "son-goku",
            title: "Son Goku",
          },
        },
      ],
      audio: [],
    },
    counts: { image: 1, video: 0, svg: 1, audio: 0, total: 2 },
  },
};

describe("toriyama-svg context composer", () => {
  test("renders nuit card and jour sheet with linked entity context and asset counts", () => {
    const card = renderContextCardSvg(SAMPLE_BUNDLE, { theme: "nuit", layout: "card" });
    expect(card).toContain('viewBox="0 0 1200 630"');
    expect(card).toContain("Son Goku");
    expect(card).toContain("IMG 1");
    expect(card).toContain("SVG 1");
    expect(card).toContain("https://cdn.dragonballfr.com/assets/wiki/characters/son-goku.webp");

    const sheet = renderContextCardSvg(SAMPLE_BUNDLE, {
      theme: "jour",
      layout: "sheet",
      embeddedImageDataUri: "data:image/png;base64,iVBORw0KGgo=",
    });
    expect(sheet).toContain('viewBox="0 0 1200 900"');
    expect(sheet).toContain("LINKED ASSETS (2)");
    expect(sheet).toContain("data:image/png;base64,iVBORw0KGgo=");
  });
});
