// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CardCatalogArtwork,
  normalizeCardImageSrc,
} from "../src/components/wiki/CardCatalogArtwork";

test("normalizeCardImageSrc normalizes relative and absolute paths", () => {
  expect(normalizeCardImageSrc(null)).toBeNull();
  expect(normalizeCardImageSrc("   ")).toBeNull();
  expect(normalizeCardImageSrc("https://cdn.dragonballfr.com/assets/cards/1.webp")).toBe(
    "https://cdn.dragonballfr.com/assets/cards/1.webp",
  );
  expect(normalizeCardImageSrc("./assets/wiki/cards/1.png")).toBe("/assets/wiki/cards/1.png");
  expect(normalizeCardImageSrc("assets/wiki/cards/1.png")).toBe("/assets/wiki/cards/1.png");
});

test("CardCatalogArtwork renders collectible fallback when image is missing", () => {
  const html = renderToStaticMarkup(
    <CardCatalogArtwork src={null} alt="Son Goku — Recto" cardNumber="FB01-001" rarity="LR" />,
  );
  expect(html).not.toContain("<img");
  expect(html).toContain("FB01-001");
  expect(html).toContain("LR");
  expect(html).toContain('aria-label="Son Goku — Recto"');
});

test("CardCatalogArtwork switches to fallback frame when image fails to load", async () => {
  const globals = globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previous = globals.IS_REACT_ACT_ENVIRONMENT;
  globals.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        <CardCatalogArtwork
          src="https://cdn.dragonballfr.com/assets/fluxdown/cards/missing.webp"
          alt="Shenron — Recto"
          cardNumber="DB-004"
          rarity="SR"
        />,
      );
    });

    const img = container.querySelector("img");
    expect(img).not.toBeNull();

    await act(async () => {
      img!.dispatchEvent(new Event("error"));
    });

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("DB-004");
    expect(container.textContent).toContain("SR");
  } finally {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    globals.IS_REACT_ACT_ENVIRONMENT = previous;
  }
});

test("wiki cards page configures 7 cards per desktop row and wide shell", async () => {
  const source = await Bun.file(new URL("../src/app/wiki/cards/page.tsx", import.meta.url)).text();
  expect(source).toContain("xl:grid-cols-7");
  expect(source).toContain('width="wide"');
});
