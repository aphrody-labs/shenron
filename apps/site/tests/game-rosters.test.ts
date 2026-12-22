// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  GAME_ROSTERS,
  getGamePlayableCount,
  getGameRosterDefinition,
} from "../src/data/games/game-rosters";

describe("game playable character rosters", () => {
  test("covers all 70 catalogue games with non-empty verified rosters (except unannounced Xenoverse 3)", () => {
    const slugs = Object.keys(GAME_ROSTERS);
    expect(slugs.length).toBe(70);
    for (const slug of slugs) {
      const def = getGameRosterDefinition(slug)!;
      if (slug === "xenoverse-3") {
        expect(def.unannounced).toBe(true);
        expect(def.entries.length).toBe(0);
        expect(getGamePlayableCount(slug)).toBe(0);
      } else {
        expect(def.entries.length).toBeGreaterThan(0);
        expect(getGamePlayableCount(slug)).toBeGreaterThan(0);
      }
    }
  });

  test("preserves exact flagship roster sizes and categories", () => {
    expect(getGamePlayableCount("fighterz")).toBe(44);
    expect(getGameRosterDefinition("fighterz")?.entries.length).toBe(44);
    expect(getGamePlayableCount("sparking-zero")).toBe(182);
    expect(getGamePlayableCount("tenkaichi-3")).toBe(161);
    expect(getGamePlayableCount("raging-blast-2")).toBe(100);
    expect(getGameRosterDefinition("legends")?.hubHref).toBe("/legends");
    expect(getGameRosterDefinition("dokkan-battle")?.hubHref).toBe("/dokkan");
    const breakersTags = new Set(
      getGameRosterDefinition("the-breakers")?.entries.map((e) => e.tag),
    );
    expect(breakersTags.has("raider")).toBe(true);
    expect(breakersTags.has("survivor")).toBe(true);
  });
});
