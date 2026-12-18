// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildCanonicalEscalationCurve,
  chronologicalSortKey,
  classifyPowerEra,
  comparePowerLevels,
  findClosestPowerReading,
} from "../src/lib/power-level-analytics";
import { parseInlineWikiLinks, warriorMonogram } from "../src/lib/power-level-links";
import { mergePowerLevels } from "../src/lib/power-levels-enrichment";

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
      "src/components/wiki/CanonicalEscalationChart.tsx",
      "src/components/wiki/PowerMultiplierSimulator.tsx",
      "src/components/wiki/PowerScouterOverlays.tsx",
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

  test("classifies sagas into narrative eras and orders manga milestones chronologically", () => {
    expect(classifyPowerEra("23e Tenkaichi Budōkai")).toBe("dragon-ball");
    expect(classifyPowerEra("Origines", "daizenshuu_7", "Son Goku Nouveau-né (Kakarot)")).toBe(
      "dragon-ball",
    );
    expect(classifyPowerEra("Saga Saiyans")).toBe("saiyans");
    expect(classifyPowerEra("Saga de Freeza")).toBe("namek");
    expect(classifyPowerEra("Saga des Cyborgs")).toBe("cell");
    expect(classifyPowerEra("Saga Majin Buu")).toBe("buu");
    expect(classifyPowerEra("Dragon Ball GT")).toBe("movies-gt");

    const powers = mergePowerLevels([]);
    const curve = buildCanonicalEscalationCurve(powers, 12);
    expect(curve.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < curve.length; i++) {
      expect(chronologicalSortKey(curve[i].row)).toBeGreaterThanOrEqual(
        chronologicalSortKey(curve[i - 1].row),
      );
      expect(curve[i].bp).toBeGreaterThan(curve[i - 1].bp);
    }
  });

  test("compares two power levels accurately across numeric, unfathomable, and mixed-scale cases", () => {
    const base = {
      id: 1,
      character_id: null,
      character_name: "Son Goku",
      form: "SSJ",
      saga_id: null,
      saga_name: "Saga Namek",
      battle_power: 150_000_000,
      battle_power_display: "150 000 000",
      scouter_device: "Daizenshuu 7",
      source_kind: "daizenshuu_7",
      source_page: null,
      canon: true,
      notes: null,
    };
    const freeza = {
      ...base,
      id: 2,
      character_name: "Freeza",
      battle_power: 120_000_000,
      battle_power_display: "120 000 000",
    };
    const duel = comparePowerLevels(base, freeza);
    expect(duel.kind).toBe("numeric");
    if (duel.kind === "numeric") {
      expect(duel.winner).toBe("a");
      expect(duel.ratio).toBeCloseTo(1.25, 3);
      expect(duel.diff).toBe(30_000_000);
    }

    const kidBuu = {
      ...base,
      id: 3,
      character_name: "Kid Buu",
      battle_power: null,
      battle_power_display: "Insondable (non mesurable)",
    };
    expect(comparePowerLevels(kidBuu, base)).toEqual({ kind: "unfathomable", winner: "a" });

    const kiri = {
      ...base,
      id: 4,
      source_kind: "kiri_babidi",
      battle_power: 3000,
      battle_power_display: "3 000 Kiri",
    };
    expect(comparePowerLevels(kiri, base)).toEqual({ kind: "mixed-scale" });

    const closest = findClosestPowerReading([base, freeza, kiri, kidBuu], 145_000_000);
    expect(closest?.id).toBe(1);
  });
});
