// SPDX-License-Identifier: Apache-2.0
/**
 * 2026 Reference ML / RAG Runtime backed by `@huggingface/transformers` (ONNX Runtime / WebGPU / WASM).
 *
 * Replaces custom JS embedding and WASM classification code with the upstream
 * Hugging Face Transformers.js v4 pipeline:
 *  - Dense multilingual E5 embeddings (`Xenova/multilingual-e5-small`)
 *  - WebAssembly / WebGPU System 1 classification (`SYSTEM1_MODEL_CATALOG.wasm` -> `onnx-community/Qwen3-0.6B-ONNX`)
 */
import { SYSTEM1_MODEL_CATALOG } from "@aphrody/shenron-config/chat-model";
import type { DenseEmbedder } from "../dragon-ball/ml-classifier";

export const DEFAULT_LOCAL_ONNX_EMBED_MODEL = "Xenova/multilingual-e5-small";

/**
 * Create a local ONNX dense embedder powered by `@huggingface/transformers` v4
 * (runs on CPU/ONNX or WebGPU/WASM with zero custom tensor math).
 */
export function createTransformersOnnxEmbedder(
  modelId = DEFAULT_LOCAL_ONNX_EMBED_MODEL,
): DenseEmbedder {
  let extractorPromise: Promise<
    (input: string[], opts: Record<string, unknown>) => Promise<{ tolist(): number[][] }>
  > | null = null;

  const getExtractor = () => {
    if (!extractorPromise) {
      const moduleName = "@huggingface/transformers";
      extractorPromise = (
        import(moduleName) as Promise<{
          pipeline(
            task: string,
            model: string,
            opts: Record<string, unknown>,
          ): Promise<
            (input: string[], opts: Record<string, unknown>) => Promise<{ tolist(): number[][] }>
          >;
        }>
      ).then((mod) => mod.pipeline("feature-extraction", modelId, { dtype: "q8" }));
    }
    return extractorPromise;
  };

  return {
    model: `transformers-onnx:${modelId}`,
    async embed(texts: readonly string[]): Promise<number[][]> {
      const extractor = await getExtractor();
      const prefixed = texts.map((t) => `passage: ${t.slice(0, 1200)}`);
      const tensor = await extractor(prefixed, { pooling: "mean", normalize: true });
      return tensor.tolist();
    },
  };
}

/** Return the pinned 2026 WASM/WebGPU System 1 model descriptor for browser/edge execution. */
export function getWasmSystem1Descriptor() {
  return SYSTEM1_MODEL_CATALOG.wasm;
}
