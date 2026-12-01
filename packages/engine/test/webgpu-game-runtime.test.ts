// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  computeSpriteSheetUv,
  resolveArenaWsEndpoint,
  SHENRON_GAME_WGSL,
} from "../src/webgpu-game-runtime";

describe("WebGPU game runtime", () => {
  test("computes sprite-sheet UV rects across rows and wraps frames cleanly", () => {
    expect(computeSpriteSheetUv(undefined, 0, 0)).toEqual([0, 0, 1, 1]);
    expect(computeSpriteSheetUv({ cols: 4, rows: 4, fps: 8 }, 0, 0)).toEqual([0, 0, 0.25, 0.25]);
    expect(computeSpriteSheetUv({ cols: 4, rows: 4, fps: 8 }, 2, 5)).toEqual([
      0.25, 0.5, 0.5, 0.75,
    ]);
    expect(computeSpriteSheetUv({ cols: 4, rows: 4, fps: 8 }, 99, 3)).toEqual([0.75, 0.75, 1, 1]);
  });

  test("resolves relative and absolute arena-ws endpoints to ws/wss", () => {
    expect(resolveArenaWsEndpoint(undefined)).toBeNull();
    expect(resolveArenaWsEndpoint("/arena-ws", "https://dragonballfr.com")).toBe(
      "wss://dragonballfr.com/arena-ws",
    );
    expect(resolveArenaWsEndpoint("/arena-ws", "http://127.0.0.1:3001")).toBe(
      "ws://127.0.0.1:3001/arena-ws",
    );
    expect(resolveArenaWsEndpoint("wss://api.dragonballfr.com/arena-ws")).toBe(
      "wss://api.dragonballfr.com/arena-ws",
    );
  });

  test("WGSL shader exposes vertex and fragment entry points for backdrop, sprites and GPU HUD", () => {
    expect(SHENRON_GAME_WGSL).toContain("fn vs_main");
    expect(SHENRON_GAME_WGSL).toContain("fn fs_main");
    expect(SHENRON_GAME_WGSL).toContain("textureSample");
  });
});
