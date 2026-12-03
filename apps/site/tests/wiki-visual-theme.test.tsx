// SPDX-License-Identifier: Apache-2.0
import siteFr from "../messages/fr.json";
import siteEn from "../messages/en.json";
import siteJa from "../messages/ja.json";
import { afterEach, describe, expect, mock, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  wikiSourceSection,
  wikiVisualSection,
  wikiVisualTopic,
} from "../src/lib/wiki-visual-theme";
import { T } from "../src/components/T";
import { LocaleProvider } from "../src/lib/i18n/client";

const catalogueFr = siteFr.wikiCatalogue;
const catalogueEn = siteEn.wikiCatalogue;
const catalogueJa = siteJa.wikiCatalogue;

let pathname: string | null = "/wiki";
mock.module("next/navigation", () => ({ usePathname: () => pathname }));
const { WikiVisualFrame } = await import("../src/components/wiki/WikiVisualFrame");

afterEach(() => {
  pathname = "/wiki";
});

describe("wiki visual scope", () => {
  test("all wiki sections resolve to a consistent visual section", () => {
    expect(wikiVisualSection("/wiki/characters")).toBe("characters");
    expect(wikiVisualSection("/wiki/characters/goku")).toBe("characters");
    expect(wikiVisualSection("/wiki/techniques")).toBe("techniques");
    expect(wikiVisualSection("/wiki/techniques/kamehameha")).toBe("techniques");
    expect(wikiVisualSection("/wiki/characters-other")).toBe("characters-other");
    expect(wikiVisualSection("/wikimedia")).toBeNull();
    expect(wikiVisualSection(null)).toBeNull();
  });

  test("SSR emits the route's theme consistently across wiki sections", () => {
    pathname = "/wiki/locations/kame-house";
    let html = renderToStaticMarkup(
      <WikiVisualFrame>
        <p>Content</p>
      </WikiVisualFrame>,
    );
    expect(html).toContain('data-wiki-section="locations"');
    expect(html).toContain('data-wiki-topic="namek"');
    pathname = "/wiki/characters/goku";
    html = renderToStaticMarkup(
      <WikiVisualFrame>
        <p>Content</p>
      </WikiVisualFrame>,
    );
    expect(html).toContain('data-wiki-section="characters"');
    expect(html).toContain('data-wiki-topic="adventure"');
  });

  test("navigation between redesigned and excluded routes does not retain a theme", () => {
    for (const route of [
      "/wiki/items",
      "/wiki/techniques/kamehameha",
      "/wiki/manga/1",
      "/wiki/characters",
      "/wiki",
    ]) {
      pathname = route;
      const html = renderToStaticMarkup(
        <WikiVisualFrame>
          <p>Content</p>
        </WikiVisualFrame>,
      );
      const active = wikiVisualSection(route);
      expect(html.includes("data-wiki-topic=")).toBe(active !== null);
    }
  });

  test("all source tables and unknown public wiki pages have a stable topic", () => {
    expect(wikiSourceSection("db_locations")).toBe("locations");
    expect(wikiVisualTopic("locations")).toBe("namek");
    expect(wikiVisualTopic("databooks")).toBe("archive");
    expect(wikiVisualTopic("future-section")).toBe("adventure");
  });
});

test("cached wiki text uses the shell's reference language during SSR", () => {
  const html = renderToStaticMarkup(
    <LocaleProvider>
      <T k="wikiCatalogue.explore" />
    </LocaleProvider>,
  );
  expect(html).toBe(catalogueFr.explore);
  expect(html).not.toBe(catalogueEn.explore);
});

test("new catalogue controls have complete French, English and Japanese dictionaries", () => {
  expect(Object.keys(catalogueEn).toSorted()).toEqual(Object.keys(catalogueFr).toSorted());
  expect(Object.keys(catalogueJa).toSorted()).toEqual(Object.keys(catalogueFr).toSorted());
  for (const dictionary of [catalogueFr, catalogueEn, catalogueJa]) {
    for (const value of Object.values(dictionary)) expect(value.trim().length).toBeGreaterThan(0);
  }
});
