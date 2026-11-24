// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import {
  selectOptimalRuntime,
  ShenronRuntimeRouter,
  type DetectedHardware,
} from "../src/ai/runtime-router";

const baseEngines = {
  bun: true,
  rustFfi: false,
  llamaServer: false,
  fluxdown: true,
  kget: true,
  xh: true,
  lightpanda: false,
  hurl: true,
  python: true,
};

test("auto-detects RTX 4070 PC profile and selects Qwen3-8B GPU mode + high crawl concurrency", () => {
  const pcGpu: DetectedHardware = {
    profile: "pc-gpu",
    platform: "win32",
    arch: "x64",
    hostname: "workstation",
    cpuCores: 24,
    ramMb: 32768,
    gpu: { present: true, name: "NVIDIA GeForce RTX 4070", vramMb: 12282, backend: "cuda" },
    wasm: { webAssembly: true, webGpu: false, sharedArrayBuffer: true },
    engines: { ...baseEngines, llamaServer: true },
  };
  const sel = selectOptimalRuntime(pcGpu, { env: {} });
  expect(sel.mode).toBe("rtx4070");
  expect(sel.aiEngine).toBe("llama-server-gpu");
  expect(sel.model.hfRepo).toBe("unsloth/Qwen3-8B-GGUF");
  expect(sel.crawl.workers).toBe(24);
  expect(sel.crawl.tiers).toContain("webview");
});

test("auto-detects cluster VPS profile and selects CPU mode + rust-bun-ffi", () => {
  const vps: DetectedHardware = {
    profile: "cluster-vps",
    platform: "linux",
    arch: "x64",
    hostname: "prd",
    cpuCores: 12,
    ramMb: 16384,
    gpu: { present: false, name: null, vramMb: 0, backend: "none" },
    wasm: { webAssembly: true, webGpu: false, sharedArrayBuffer: true },
    engines: { ...baseEngines, rustFfi: true, lightpanda: true },
  };
  const sel = selectOptimalRuntime(vps, { env: { TYPESAFE_API_KEY: "test-key" } });
  expect(sel.mode).toBe("cpu");
  expect(sel.aiEngine).toBe("rust-bun-ffi");
  expect(sel.model.hfRepo).toBe("HuggingFaceTB/SmolLM3-3B-GGUF");
  expect(sel.crawl.workers).toBe(12);
  expect(sel.crawl.tiers).toContain("lightpanda");
});

test("auto-detects WebGPU/WASM profile and supports live mode & engine hot-switching", () => {
  const web: DetectedHardware = {
    profile: "webgpu-wasm",
    platform: "web",
    arch: "wasm32",
    hostname: "browser",
    cpuCores: 8,
    ramMb: 4096,
    gpu: { present: true, name: "WebGPU Adapter", vramMb: 2048, backend: "webgpu" },
    wasm: { webAssembly: true, webGpu: true, sharedArrayBuffer: true },
    engines: {
      ...baseEngines,
      bun: false,
      fluxdown: false,
      kget: false,
      xh: false,
      hurl: false,
      python: false,
    },
  };
  const router = new ShenronRuntimeRouter({ hardware: web, env: {} });
  expect(router.current().mode).toBe("wasm");
  expect(router.current().aiEngine).toBe("transformers-webgpu");
  expect(router.current().model.hfRepo).toBe("onnx-community/Qwen3-0.6B-ONNX");

  const switched = router.switchMode("rtx4070");
  expect(switched.mode).toBe("rtx4070");
  const engSwitched = router.switchEngine("rust-bun-ffi");
  expect(engSwitched.aiEngine).toBe("rust-bun-ffi");
});
