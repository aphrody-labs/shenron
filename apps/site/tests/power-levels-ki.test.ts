// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

describe("power-levels Ki encyclopedia & backup", () => {
  test("preserves a backup of the previous power-levels page", () => {
    expect(existsSync(join(SITE_DIR, "src/app/wiki/power-levels/page.backup.tsx.bak"))).toBe(true);
  });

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
    ]) {
      const content = readFileSync(join(SITE_DIR, rel), "utf8");
      expect(content).not.toMatch(/fandom\.com|wikia\.com/i);
    }
  });
});
