// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  listToriyamaSvgCatalog,
  parseCropBox,
  renderCroppedPanelSvg,
  renderToriyamaSvgAsset,
  resolveApprovedMediaUrl,
} from "./render";

describe("@aphrody/shenron-ui/toriyama-svg/render", () => {
  test("renders measured Toriyama SVGs on the fly", () => {
    const catalog = listToriyamaSvgCatalog();
    expect(catalog.assets.length).toBeGreaterThanOrEqual(6);
    expect(catalog.iconCount).toBeGreaterThanOrEqual(48);

    for (const [asset, query] of [
      ["wordmark", ""],
      ["dragon-ball", "stars=4&size=256"],
      ["kinto-un", "variant=icon&size=128"],
      ["senzu", "variant=illustration&size=400"],
      ["potara", "variant=icon&size=256"],
      ["emblem", "name=kame&size=128"],
      ["dragon-radar", "size=64&variant=duotone&stroke=1.75"],
      ["kamehameha", "size=64&variant=ink"],
    ] as const) {
      const rendered = renderToriyamaSvgAsset(asset, new URLSearchParams(query));
      expect(rendered).not.toBeNull();
      expect(rendered!.svg).toContain("<svg");
      expect(rendered!.svg).toContain("</svg>");
    }
    expect(renderToriyamaSvgAsset("unknown-asset", new URLSearchParams())).toBeNull();

    const iconBox = parseCropBox(
      new URLSearchParams("x=0.1&y=0.1&w=0.4&h=0.4&style=icon&width=128"),
    );
    expect(iconBox?.style).toBe("icon");
    expect(iconBox?.height).toBe(128);
    expect(iconBox?.inkBorder).toBe(true);
    const iconCrop = renderCroppedPanelSvg(
      "https://cdn.dragonballfr.com/assets/wiki/goku.webp",
      iconBox!,
    );
    expect(iconCrop).toContain("Dragon Ball manga panel icon");
  });

  test("validates normalized crop boxes, rejects SSRF hosts, and renders clipped panel SVG", () => {
    const opts = {
      siteOrigin: "https://dragonballfr.com",
      cdnOrigin: "https://cdn.dragonballfr.com",
      allowedHosts: new Set(["cdn.dragonballfr.com", "dragonballfr.com"]),
    };
    expect(resolveApprovedMediaUrl("https://evil.example/x.png", opts)).toBeNull();
    expect(resolveApprovedMediaUrl("/assets/wiki/goku.webp", opts)).toBe(
      "https://cdn.dragonballfr.com/assets/wiki/goku.webp",
    );

    const box = parseCropBox(
      new URLSearchParams("x=0.1&y=0.2&w=0.5&h=0.5&width=400&inkBorder=1&radius=8"),
    );
    expect(box).not.toBeNull();
    expect(box!.width).toBe(400);
    expect(box!.inkBorder).toBe(true);

    const svg = renderCroppedPanelSvg("https://cdn.dragonballfr.com/assets/wiki/goku.webp", box!);
    expect(svg).toContain('clip-path="url(#panel-crop-clip)"');
    expect(svg).toContain('stroke="#131b08"');
    expect(parseCropBox(new URLSearchParams("x=0.8&w=0.5"))).toBeNull();
  });
});
