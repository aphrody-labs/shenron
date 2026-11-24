// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { resolveSystem1ModelConfig, SYSTEM1_MODEL_CATALOG } from "../src/chat-model";

test("SYSTEM1_MODEL_CATALOG exposes RTX 4070, CPU, and WebAssembly modes", () => {
  expect(SYSTEM1_MODEL_CATALOG.rtx4070.gpuLayers).toBe(-1);
  expect(SYSTEM1_MODEL_CATALOG.rtx4070.hfRepo).toBe("unsloth/Qwen3-8B-GGUF");
  expect(SYSTEM1_MODEL_CATALOG.cpu.gpuLayers).toBe(0);
  expect(SYSTEM1_MODEL_CATALOG.cpu.hfRepo).toBe("HuggingFaceTB/SmolLM3-3B-GGUF");
  expect(SYSTEM1_MODEL_CATALOG.wasm.runtime).toBe("transformers-onnx-wasm");
  expect(SYSTEM1_MODEL_CATALOG.wasm.hfRepo).toBe("onnx-community/Qwen3-0.6B-ONNX");
});

test("resolveSystem1ModelConfig selects hardware mode from SHENRON_SYSTEM1_MODE", () => {
  expect(resolveSystem1ModelConfig({}).mode).toBe("cpu");
  expect(resolveSystem1ModelConfig({ SHENRON_SYSTEM1_MODE: "rtx4070" }).mode).toBe("rtx4070");
  expect(resolveSystem1ModelConfig({ SHENRON_SYSTEM1_MODE: "cuda" }).mode).toBe("rtx4070");
  expect(resolveSystem1ModelConfig({ SHENRON_SYSTEM1_MODE: "wasm" }).mode).toBe("wasm");
  expect(resolveSystem1ModelConfig({ SHENRON_SYSTEM1_MODE: "webgpu" }).mode).toBe("wasm");
});
