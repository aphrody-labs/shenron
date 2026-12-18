// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseInlineWikiLinks, warriorMonogram } from "../src/lib/power-level-links";

const SITE_DIR = join(import.meta.dir, "..");

function flattenKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      return flattenKeys(v as Record<string, unknown>, next);
    }
    return [next];
  });
}

describe("power-levels Ki encyclopedia", () => {
  test("has complete FR / EN / JA translation parity for wiki.kiEncyclopedia", () => {
    const fr = JSON.parse(readFileSync(join(SITE_DIR, "messages/fr.json"), "utf8")).wiki
      .kiEncyclopedia as Record<string, unknown>;
    const en = JSON.parse(readFileSync(join(SITE_DIR, "messages/en.json"), "utf8")).wiki
      .kiEncyclopedia as Record<string, unknown>;
    const ja = JSON.parse(readFileSync(join(SITE_DIR, "messages/ja.json"), "utf8")).wiki
      .kiEncyclopedia as Record<string, unknown>;

    const frKeys = new Set(flattenKeys(fr));
    const enKeys = new Set(flattenKeys(en));
    const jaKeys = new Set(flattenKeys(ja));

    expect([...frKeys].filter((k) => !enKeys.has(k))).toEqual([]);
    expect([...frKeys].filter((k) => !jaKeys.has(k))).toEqual([]);
    expect([...enKeys].filter((k) => !frKeys.has(k))).toEqual([]);
    expect([...jaKeys].filter((k) => !frKeys.has(k))).toEqual([]);
  });

  test("contains the 11 attested energy/magic forms (excluding techniques/units) and no fandom links", () => {
    const fr = JSON.parse(readFileSync(join(SITE_DIR, "messages/fr.json"), "utf8")).wiki
      .kiEncyclopedia as { energyExplorer: { entries: Record<string, unknown> } };
    const entryKeys = Object.keys(fr.energyExplorer.entries);
    expect(entryKeys).toHaveLength(11);
    expect(entryKeys).not.toContain("ultra-instinct");
    expect(entryKeys).not.toContain("kiri");

    for (const rel of [
      "src/app/wiki/power-levels/page.tsx",
      "src/components/wiki/KiComponentDiagram.tsx",
      "src/components/wiki/EnergyFormsExplorer.tsx",
      "src/components/wiki/PowerLevelsHubClient.tsx",
      "src/components/wiki/PowerLevelsTable.tsx",
    ]) {
      const content = readFileSync(join(SITE_DIR, rel), "utf8");
      expect(content).not.toMatch(/fandom\.com|wikia\.com/i);
    }
  });

  test("has complete FR / EN / JA translation parity for wikiPower.table", () => {
    const fr = JSON.parse(readFileSync(join(SITE_DIR, "messages/fr.json"), "utf8")).wikiPower
      .table as Record<string, unknown>;
    const en = JSON.parse(readFileSync(join(SITE_DIR, "messages/en.json"), "utf8")).wikiPower
      .table as Record<string, unknown>;
    const ja = JSON.parse(readFileSync(join(SITE_DIR, "messages/ja.json"), "utf8")).wikiPower
      .table as Record<string, unknown>;

    const frKeys = new Set(flattenKeys(fr));
    const enKeys = new Set(flattenKeys(en));
    const jaKeys = new Set(flattenKeys(ja));

    expect([...frKeys].filter((k) => !enKeys.has(k))).toEqual([]);
    expect([...frKeys].filter((k) => !jaKeys.has(k))).toEqual([]);
    expect([...enKeys].filter((k) => !frKeys.has(k))).toEqual([]);
    expect([...jaKeys].filter((k) => !frKeys.has(k))).toEqual([]);
  });

  test("parses raw inline wiki links in source_page and notes into structured link segments", () => {
    const raw =
      "Daizenshuu 7, P.82 • Dragon Ball Tome 20, chap. 229 (/wiki/manga/volume/101) & Daizenshuu 7";
    const segments = parseInlineWikiLinks(raw);
    expect(segments.map(({ key: _k, ...rest }) => rest)).toEqual([
      { kind: "text", text: "Daizenshuu 7, P.82 •" },
      { kind: "text", text: " " },
      { kind: "link", label: "Dragon Ball Tome 20, chap. 229", href: "/wiki/manga/volume/101" },
      { kind: "text", text: " & Daizenshuu 7" },
    ]);

    const databook = "Daizenshuu 7, p. 82 (/wiki/databooks/4#planche-76).";
    expect(parseInlineWikiLinks(databook).map(({ key: _k, ...rest }) => rest)).toEqual([
      { kind: "link", label: "Daizenshuu 7, p. 82", href: "/wiki/databooks/4#planche-76" },
      { kind: "text", text: "." },
    ]);

    expect(parseInlineWikiLinks("V-Jump (2004)").map(({ key: _k, ...rest }) => rest)).toEqual([
      { kind: "text", text: "V-Jump (2004)" },
    ]);
  });

  test("computes concise warrior monograms for rows without portrait assets", () => {
    expect(warriorMonogram("Super Li Shenron (Omega Shenron)")).toBe("SL");
    expect(warriorMonogram("Coola")).toBe("CO");
    expect(warriorMonogram("Méta-Rild")).toBe("MR");
  });
});
