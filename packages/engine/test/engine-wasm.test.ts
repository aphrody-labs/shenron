// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { assertWebGpu, loadEngine } from "../src/engine-wasm";

const wasmDir = join(import.meta.dir, "../src/wasm");
const wasmPath = join(wasmDir, "shenron_engine_bg.wasm");
const gluePath = join(wasmDir, "shenron_engine.js");
const built = existsSync(wasmPath) && existsSync(gluePath);
const withWasm = test.skipIf(!built);

const REQUIRED_EXPORTS = [
  "default",
  "inspectXv2StageLayout",
  "inspectXv2Animations",
  "createGlbModel",
  "createXv2World",
  "createXv2Character",
  "createXv2Duel",
  "createToriyamaModel",
  "createMangaScene",
] as const;

describe("shenron-engine WASM loader", () => {
  test("assertWebGpu throws a descriptive error when navigator.gpu is absent", () => {
    expect(() => assertWebGpu()).toThrow("WebGPU is unavailable: navigator.gpu is missing");
  });

  withWasm("validates and compiles shenron_engine_bg.wasm", async () => {
    const bytes = await Bun.file(wasmPath).bytes();
    expect(WebAssembly.validate(bytes)).toBe(true);
    const module = await WebAssembly.compile(bytes);
    const exports = new Set(WebAssembly.Module.exports(module).map((entry) => entry.name));
    expect(exports.has("memory")).toBe(true);
  });

  withWasm("loadEngine instantiates via streaming and exposes all EngineGlue exports", async () => {
    const glue = await loadEngine();
    for (const key of REQUIRED_EXPORTS) {
      expect(typeof glue[key]).toBe("function");
    }
    // Cached singleton returns the same module handle on subsequent calls.
    expect(await loadEngine()).toBe(glue);
  });

  withWasm(
    "falls back to ArrayBuffer instantiation when content-type is not application/wasm",
    async () => {
      const moduleUrl = new URL("../src/engine-wasm.ts", import.meta.url).href;
      const script = `
        const bytes = await Bun.file(${JSON.stringify(wasmPath)}).bytes();
        let streamingCalls = 0;
        const origStreaming = WebAssembly.instantiateStreaming;
        WebAssembly.instantiateStreaming = (...args) => {
          streamingCalls += 1;
          return origStreaming.apply(WebAssembly, args);
        };
        globalThis.fetch = async () => new Response(bytes, {
          headers: { "content-type": "application/octet-stream" },
        });
        const { loadEngine } = await import(${JSON.stringify(moduleUrl)});
        const glue = await loadEngine();
        console.log(JSON.stringify({ streamingCalls, hasCreateGlb: typeof glue.createGlbModel === "function" }));
      `;
      const result = Bun.spawnSync([process.execPath, "--eval", script], {
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15_000,
      });
      expect(result.exitCode).toBe(0);
      const parsed = JSON.parse(result.stdout.toString().trim()) as {
        streamingCalls: number;
        hasCreateGlb: boolean;
      };
      expect(parsed.streamingCalls).toBe(0);
      expect(parsed.hasCreateGlb).toBe(true);
    },
  );

  withWasm("surfaces clean HTTP errors and allows retry after failure", async () => {
    const moduleUrl = new URL("../src/engine-wasm.ts", import.meta.url).href;
    const script = `
      const bytes = await Bun.file(${JSON.stringify(wasmPath)}).bytes();
      let attempts = 0;
      globalThis.fetch = async () => {
        attempts += 1;
        if (attempts === 1) return new Response("missing", { status: 404 });
        return new Response(bytes, { headers: { "content-type": "application/wasm" } });
      };
      const { loadEngine } = await import(${JSON.stringify(moduleUrl)});
      let firstError = "";
      try {
        await loadEngine();
      } catch (err) {
        firstError = err instanceof Error ? err.message : String(err);
      }
      const glue = await loadEngine();
      console.log(JSON.stringify({ attempts, firstError, loaded: typeof glue.createMangaScene === "function" }));
    `;
    const result = Bun.spawnSync([process.execPath, "--eval", script], {
      stdout: "pipe",
      stderr: "pipe",
      timeout: 15_000,
    });
    expect(result.exitCode).toBe(0);
    const parsed = JSON.parse(result.stdout.toString().trim()) as {
      attempts: number;
      firstError: string;
      loaded: boolean;
    };
    expect(parsed.attempts).toBe(2);
    expect(parsed.firstError).toContain("HTTP 404");
    expect(parsed.loaded).toBe(true);
  });
});
