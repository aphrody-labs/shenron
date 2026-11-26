// SPDX-License-Identifier: Apache-2.0
/**
 * Hardware Auto-Detection, Engine & Model Switcher for Shenron AI & Crawl Pipelines.
 *
 * Dynamically probes the current runtime environment — PC (NVIDIA RTX 4070 / GPU),
 * Cluster VPS (`fr1`, `fr2`, `prd`), or WebGPU / WebAssembly (browser/edge) — and
 * computes optimal AI engine, System 1 model mode (`rtx4070 | cpu | wasm`), and
 * parallel crawl tuning with zero hardcoded hostnames or static catalogs.
 */
import { existsSync } from "node:fs";
import { cpus, hostname, totalmem } from "node:os";
import {
  resolveSystem1ModelConfig,
  SYSTEM1_MODEL_CATALOG,
  type System1CatalogEntry,
  type System1HardwareMode,
} from "@aphrody/shenron-config/chat-model";

export type NodeProfile = "pc-gpu" | "cluster-vps" | "pc-cpu" | "webgpu-wasm";

export type AiEngineKind =
  | "llama-server-gpu"
  | "rust-bun-ffi"
  | "llama-server-cpu"
  | "transformers-webgpu"
  | "transformers-wasm"
  | "typesafe-http";

export interface DetectedHardware {
  profile: NodeProfile;
  platform: string;
  arch: string;
  hostname: string;
  cpuCores: number;
  ramMb: number;
  gpu: {
    present: boolean;
    name: string | null;
    vramMb: number;
    backend: "cuda" | "vulkan" | "webgpu" | "none";
  };
  wasm: {
    webAssembly: boolean;
    webGpu: boolean;
    sharedArrayBuffer: boolean;
  };
  engines: {
    bun: boolean;
    rustFfi: boolean;
    llamaServer: boolean;
    fluxdown: boolean;
    kget: boolean;
    xh: boolean;
    lightpanda: boolean;
    hurl: boolean;
    python: boolean;
  };
}

export interface CrawlTuning {
  workers: number;
  perHost: number;
  hostDelayMs: number;
  maxDepth: number;
  tiers: readonly ("fetch-session" | "fetch" | "xh" | "lightpanda" | "obscura" | "webview")[];
  useFluxDown: boolean;
  enableSystem1: boolean;
}

export interface RuntimeSelection {
  mode: System1HardwareMode;
  profile: NodeProfile;
  aiEngine: AiEngineKind;
  model: System1CatalogEntry;
  crawl: CrawlTuning;
  reason: string;
}

/** Probe NVIDIA GPU via `nvidia-smi` when available (returns null if no NVIDIA GPU). */
export function probeNvidiaGpu(): { name: string; vramMb: number } | null {
  if (typeof Bun === "undefined" || !Bun.which("nvidia-smi")) return null;
  try {
    const proc = Bun.spawnSync(
      ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
      { stdout: "pipe", stderr: "ignore" },
    );
    if (proc.exitCode !== 0) return null;
    const line = new TextDecoder().decode(proc.stdout).trim().split(/\r?\n/)[0]?.trim();
    if (!line) return null;
    const [namePart, vramPart] = line.split(",").map((s) => s.trim());
    const vramMb = Number(vramPart);
    if (!namePart || !Number.isFinite(vramMb)) return null;
    return { name: namePart, vramMb };
  } catch {
    return null;
  }
}

/** Dynamically detect hardware, WebGPU/WASM support, and installed engines on the current host. */
export function detectRuntimeHardware(
  envOverride?: Readonly<Record<string, string | undefined>>,
): DetectedHardware {
  const env = envOverride ?? (typeof process !== "undefined" ? process.env : {});
  const isBrowserLike = typeof window !== "undefined" && typeof Bun === "undefined";
  const g = globalThis as Record<string, unknown>;
  const nav = g.navigator as { gpu?: unknown } | undefined;
  const hasWebAssembly = typeof WebAssembly === "object";
  const hasWebGpu = Boolean(nav && "gpu" in nav && nav.gpu);
  const hasSab = typeof SharedArrayBuffer === "function";

  if (isBrowserLike) {
    return {
      profile: "webgpu-wasm",
      platform: "web",
      arch: "wasm32",
      hostname: "browser",
      cpuCores: typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4,
      ramMb: 4096,
      gpu: {
        present: hasWebGpu,
        name: hasWebGpu ? "WebGPU Adapter" : null,
        vramMb: hasWebGpu ? 2048 : 0,
        backend: hasWebGpu ? "webgpu" : "none",
      },
      wasm: { webAssembly: hasWebAssembly, webGpu: hasWebGpu, sharedArrayBuffer: hasSab },
      engines: {
        bun: false,
        rustFfi: false,
        llamaServer: false,
        fluxdown: false,
        kget: false,
        xh: false,
        lightpanda: false,
        hurl: false,
        python: false,
      },
    };
  }

  const cpuCores = Math.max(1, cpus().length);
  const ramMb = Math.round(totalmem() / (1024 * 1024));
  const host = hostname();
  const nvidia = probeNvidiaGpu();
  const hasRustFfi = Boolean(
    env.SHENRON_FFI_LIB?.trim() ||
    (process.platform === "linux" && existsSync("/opt/shenron/current/native/libshenron_ffi.so")),
  );

  const hasBin = (name: string) => Boolean(typeof Bun !== "undefined" && Bun.which(name));
  const engines = {
    bun: typeof Bun !== "undefined",
    rustFfi: hasRustFfi,
    llamaServer: Boolean(env.SHENRON_LLAMA_BIN?.trim() || hasBin("llama-server")),
    fluxdown: hasBin("fluxdown"),
    kget: hasBin("kget"),
    xh: hasBin("xh"),
    lightpanda: hasBin("lightpanda"),
    hurl: hasBin("hurl"),
    python: hasBin("python3") || hasBin("python"),
  };

  let profile: NodeProfile = "pc-cpu";
  if (nvidia && nvidia.vramMb >= 6000) {
    profile = "pc-gpu";
  } else if (
    process.platform === "linux" &&
    (hasRustFfi || existsSync("/etc/shenron") || existsSync("/srv/xbuild"))
  ) {
    profile = "cluster-vps";
  }

  return {
    profile,
    platform: process.platform,
    arch: process.arch,
    hostname: host,
    cpuCores,
    ramMb,
    gpu: {
      present: Boolean(nvidia),
      name: nvidia?.name ?? null,
      vramMb: nvidia?.vramMb ?? 0,
      backend: nvidia ? "cuda" : "none",
    },
    wasm: { webAssembly: hasWebAssembly, webGpu: hasWebGpu, sharedArrayBuffer: hasSab },
    engines,
  };
}

/**
 * Compute optimal AI engine, System 1 model mode, and crawl worker tuning for the detected hardware.
 * Honors explicit overrides (`modeOverride` or `SHENRON_SYSTEM1_MODE`).
 */
export function selectOptimalRuntime(
  hw: DetectedHardware,
  options: {
    modeOverride?: System1HardwareMode | "auto";
    engineOverride?: AiEngineKind | "auto";
    env?: Readonly<Record<string, string | undefined>>;
  } = {},
): RuntimeSelection {
  const env = options.env ?? (typeof process !== "undefined" ? process.env : {});
  const envMode = env.SHENRON_SYSTEM1_MODE?.trim().toLowerCase();

  let mode: System1HardwareMode;
  let reason: string;

  if (options.modeOverride && options.modeOverride !== "auto") {
    mode = options.modeOverride;
    reason = `explicit mode override (${mode})`;
  } else if (envMode && envMode !== "auto") {
    mode = resolveSystem1ModelConfig(env).mode;
    reason = `SHENRON_SYSTEM1_MODE=${envMode}`;
  } else if (hw.profile === "webgpu-wasm") {
    mode = "wasm";
    reason = "browser/edge WebAssembly runtime detected";
  } else if (hw.profile === "pc-gpu" && hw.gpu.vramMb >= 8000) {
    mode = "rtx4070";
    reason = `GPU detected (${hw.gpu.name ?? "NVIDIA"}, ${hw.gpu.vramMb} MB VRAM)`;
  } else {
    mode = "cpu";
    reason = `${hw.profile} (${hw.cpuCores} cores, ${Math.round(hw.ramMb / 1024)} GB RAM)`;
  }

  const model = SYSTEM1_MODEL_CATALOG[mode];

  let aiEngine: AiEngineKind;
  if (options.engineOverride && options.engineOverride !== "auto") {
    aiEngine = options.engineOverride;
  } else if (mode === "wasm") {
    aiEngine = hw.wasm.webGpu ? "transformers-webgpu" : "transformers-wasm";
  } else if (mode === "rtx4070" && hw.engines.llamaServer) {
    aiEngine = "llama-server-gpu";
  } else if (
    hw.engines.rustFfi &&
    (env.TYPESAFE_API_KEY?.trim() || env.SHENRON_LLAMA_URL?.trim())
  ) {
    aiEngine = "rust-bun-ffi";
  } else if (hw.engines.llamaServer) {
    aiEngine = "llama-server-cpu";
  } else if (env.TYPESAFE_API_KEY?.trim()) {
    aiEngine = "typesafe-http";
  } else {
    aiEngine = hw.wasm.webGpu ? "transformers-webgpu" : "transformers-wasm";
  }

  const crawl: CrawlTuning =
    hw.profile === "webgpu-wasm"
      ? {
          workers: 4,
          perHost: 2,
          hostDelayMs: 150,
          maxDepth: 1,
          tiers: ["fetch"],
          useFluxDown: false,
          enableSystem1: true,
        }
      : hw.profile === "pc-gpu"
        ? {
            workers: Math.min(24, Math.max(8, hw.cpuCores)),
            perHost: 4,
            hostDelayMs: 80,
            maxDepth: 2,
            tiers: [
              "fetch-session",
              "fetch",
              ...(hw.engines.xh ? (["xh"] as const) : []),
              "webview",
            ],
            useFluxDown: hw.engines.fluxdown,
            enableSystem1: true,
          }
        : {
            workers: Math.min(12, Math.max(4, hw.cpuCores)),
            perHost: 3,
            hostDelayMs: 120,
            maxDepth: 2,
            tiers: [
              "fetch-session",
              "fetch",
              ...(hw.engines.xh ? (["xh"] as const) : []),
              ...(hw.engines.lightpanda ? (["lightpanda"] as const) : []),
            ],
            useFluxDown: hw.engines.fluxdown,
            enableSystem1: Boolean(hw.engines.rustFfi || env.TYPESAFE_API_KEY?.trim()),
          };

  return { mode, profile: hw.profile, aiEngine, model, crawl, reason };
}

/** Stateful runtime router allowing live hot-switching of mode (`rtx4070 | cpu | wasm | auto`) and AI engine. */
export class ShenronRuntimeRouter {
  private readonly hw: DetectedHardware;
  private modeOverride: System1HardwareMode | "auto" = "auto";
  private engineOverride: AiEngineKind | "auto" = "auto";
  private readonly env: Readonly<Record<string, string | undefined>>;

  constructor(
    options: {
      hardware?: DetectedHardware;
      env?: Readonly<Record<string, string | undefined>>;
    } = {},
  ) {
    this.env = options.env ?? (typeof process !== "undefined" ? process.env : {});
    this.hw = options.hardware ?? detectRuntimeHardware(this.env);
  }

  hardware(): DetectedHardware {
    return this.hw;
  }

  current(): RuntimeSelection {
    return selectOptimalRuntime(this.hw, {
      modeOverride: this.modeOverride,
      engineOverride: this.engineOverride,
      env: this.env,
    });
  }

  switchMode(mode: System1HardwareMode | "auto"): RuntimeSelection {
    this.modeOverride = mode;
    return this.current();
  }

  switchEngine(engine: AiEngineKind | "auto"): RuntimeSelection {
    this.engineOverride = engine;
    return this.current();
  }
}
