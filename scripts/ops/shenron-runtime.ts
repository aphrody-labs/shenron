#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Shenron Hardware Auto-Detector & AI Engine / Model Switcher CLI.
 *
 * Usage:
 *   bun scripts/ops/shenron-runtime.ts probe
 *   bun scripts/ops/shenron-runtime.ts switch --mode rtx4070|cpu|wasm|auto [--engine ...]
 */
import type { System1HardwareMode } from "@aphrody/shenron-config/chat-model";
import {
  ShenronRuntimeRouter,
  type AiEngineKind,
} from "../../packages/pipeline/src/ai/runtime-router";

const [cmd = "probe", ...rest] = process.argv.slice(2);
const arg = (name: string, fb = "") => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 && rest[i + 1] && !rest[i + 1]!.startsWith("--") ? rest[i + 1]! : fb;
};

const router = new ShenronRuntimeRouter({ env: process.env });

if (cmd === "probe") {
  console.log(
    JSON.stringify(
      {
        hardware: router.hardware(),
        selected: router.current(),
      },
      null,
      2,
    ),
  );
} else if (cmd === "switch") {
  const mode = arg("mode", "auto") as System1HardwareMode | "auto";
  const engine = arg("engine", "auto") as AiEngineKind | "auto";
  router.switchMode(mode);
  if (engine !== "auto") router.switchEngine(engine);
  console.log(
    JSON.stringify(
      {
        switched: true,
        hardware: router.hardware(),
        selected: router.current(),
      },
      null,
      2,
    ),
  );
} else {
  console.error(`Unknown runtime command: ${cmd} (expected: probe | switch)`);
  process.exit(2);
}
