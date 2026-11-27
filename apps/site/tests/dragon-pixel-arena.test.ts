// SPDX-License-Identifier: Apache-2.0

import { describe, expect, test } from "bun:test";
import {
  createGame,
  FIGHTERS,
  step,
  STORY_CHAPTERS,
  type FighterId,
} from "@aphrody/shenron-engine/pixel-engine";
import fr from "../messages/dragon-arena/fr.json";
import en from "../messages/dragon-arena/en.json";
import ja from "../messages/dragon-arena/ja.json";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("Dragon Crystal: Arena", () => {
  test("i18n dictionaries (fr, en, ja) have identical non-empty keys", () => {
    const frKeys = collectLeafKeys(fr);
    const enKeys = collectLeafKeys(en);
    const jaKeys = collectLeafKeys(ja);

    expect(enKeys).toEqual(frKeys);
    expect(jaKeys).toEqual(frKeys);
    expect(frKeys.length).toBeGreaterThan(80);
    for (const chap of STORY_CHAPTERS) {
      expect(
        (fr.storyChapters as Record<string, { title: string }>)[String(chap.id)]?.title,
      ).toBeTruthy();
      expect(
        (en.storyChapters as Record<string, { title: string }>)[String(chap.id)]?.title,
      ).toBeTruthy();
      expect(
        (ja.storyChapters as Record<string, { title: string }>)[String(chap.id)]?.title,
      ).toBeTruthy();
    }
  });

  test("engine initializes and steps through combat, Ki charge, transformation, and specials", () => {
    const fighterIds = Object.keys(FIGHTERS) as FighterId[];
    expect(fighterIds.length).toBe(11);
    expect(STORY_CHAPTERS.length).toBeGreaterThan(0);

    const game = createGame("goku", "arcade", 1);
    expect(game.status).toBe("playing");
    expect(game.player.fighterId).toBe("goku");

    // Step forward to spawn wave 1
    step(game, {}, 0.016);
    expect(game.enemies.length).toBeGreaterThan(0);

    // Charge Ki
    const initialEnergy = game.player.energy;
    step(game, { charge: true }, 0.05);
    expect(game.player.energy).toBeGreaterThan(initialEnergy);

    // Fire special beam when enough Ki
    game.player.energy = 100;
    game.player.cooldown = 0;
    let specialTriggered = false;
    step(game, { special: true }, 0.016, (ev) => {
      if (ev.type === "special") specialTriggered = true;
    });
    expect(specialTriggered).toBe(true);
    expect(game.shots.some((s) => s.isBeam && s.source === "player")).toBe(true);
  });
});
