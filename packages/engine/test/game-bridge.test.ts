// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { DragonPixelEngine } from "../src/game";
import { createTypeScriptGameEngine } from "../src/wasm";
import type { FighterInput } from "../src/types";

const idle: FighterInput = {
  left: false,
  right: false,
  up: false,
  down: false,
  lightAttack: false,
  heavyAttack: false,
  special: false,
  ultimate: false,
  block: false,
  dash: false,
};

describe("explicit TypeScript game bridge", () => {
  test("the bridge preserves movement, attacks and match state of the real TypeScript engine", async () => {
    const direct = new DragonPixelEngine("goku", "vegeta", "cell_games", "versus");
    const explicit = await createTypeScriptGameEngine("goku", "vegeta", "cell_games", "versus");
    for (let frame = 0; frame < 180; frame++) {
      const p1 = frame < 43 ? { ...idle, right: true } : { ...idle, lightAttack: frame % 20 === 0 };
      const p2 = frame < 43 ? { ...idle, left: true } : idle;
      direct.tick(p1, p2);
      explicit.tick(p1, p2);
    }
    const expected = direct.getRenderPacket();
    const actual = explicit.getRenderPacket();
    expect(
      actual.fighters.map(({ x, y, hpRatio, stateLabel }) => ({ x, y, hpRatio, stateLabel })),
    ).toEqual(
      expected.fighters.map(({ x, y, hpRatio, stateLabel }) => ({ x, y, hpRatio, stateLabel })),
    );
    expect(actual.ui.matchFrame).toBe(expected.ui.matchFrame);
    expect(explicit.isMatchOver()).toBe(direct.winner !== undefined);
    expect(explicit.getWinner()).toBe(direct.winner);
    expect(expected.ui.matchFrame).toBe(180);
    expect(expected.fighters.some((fighter) => fighter.hpRatio < 1)).toBe(true);
  });

  test("the default match starts without a winner", async () => {
    const explicit = await createTypeScriptGameEngine();
    expect(explicit.isMatchOver()).toBe(false);
    expect(explicit.getWinner()).toBeUndefined();
  });
});
