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

  test("rejects javascript: and data:image/svg+xml hrefs and XML-escapes metadata", () => {
    const unsafe: Pick<AssetContextBundle, "entity" | "assets"> = {
      ...SAMPLE_BUNDLE,
      entity: {
        ...SAMPLE_BUNDLE.entity,
        title: 'Goku <script>alert("x")</script>',
      },
      assets: {
        ...SAMPLE_BUNDLE.assets,
        byKind: {
          ...SAMPLE_BUNDLE.assets.byKind,
          image: [
            {
              ...SAMPLE_BUNDLE.assets.byKind.image[0]!,
              url: "javascript:alert(1)",
            },
          ],
        },
      },
    };
    const svg = renderContextCardSvg(unsafe, {
      embeddedImageDataUri: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
    });
    expect(svg).not.toContain("javascript:");
    expect(svg).not.toContain("data:image/svg+xml");
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
  });
});
