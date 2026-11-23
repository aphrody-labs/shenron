// SPDX-License-Identifier: Apache-2.0
/**
 * Static-asset verification for the Dragon Pixel WebAssembly build staged under
 * `apps/site/public/wasm/dragon-pixel/`.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { SITE_PUBLIC_DIR } from "../src/index";

const STAGE_DIR = join(SITE_PUBLIC_DIR, "wasm", "dragon-pixel");
const STRICT = process.env.DRAGON_PIXEL_WASM_STRICT === "1";

describe("dragon-pixel staged wasm assets", () => {
  const entries = existsSync(STAGE_DIR) ? readdirSync(STAGE_DIR) : [];
  const wasmFiles = entries.filter((name) => /^dragon_pixel_bg\.[a-f0-9]{16}\.wasm$/.test(name));
  const jsFiles = entries.filter((name) => /^dragon_pixel\.[a-f0-9]{16}\.js$/.test(name));
  const staged = wasmFiles.length > 0 && jsFiles.length > 0;

  test("staged directory and hashed artifacts exist when strict", () => {
    if (STRICT) {
      expect(existsSync(STAGE_DIR)).toBe(true);
      expect(wasmFiles.length).toBeGreaterThan(0);
      expect(jsFiles.length).toBeGreaterThan(0);
    }
  });

  test.skipIf(!staged)("staged wasm binary is non-empty and referenced by its JS glue", () => {
    const wasmName = wasmFiles[0]!;
    const jsName = jsFiles[0]!;
    expect(statSync(join(STAGE_DIR, wasmName)).size).toBeGreaterThan(1_000_000);
    const glue = readFileSync(join(STAGE_DIR, jsName), "utf8");
    expect(glue).toContain(wasmName);
  });
});
