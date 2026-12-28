#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Build the autonomous `shenron-bot` binary (pure Discord Gateway client) with `bun build --compile`.
 *
 *   bun scripts/build/bot.ts [--target linux-x64|linux-x64-musl|windows-x64] [--no-aot]
 *                            [--aot-log-type-mismatches]
 *
 * Native targets compile ahead of time (`--aot`, see ./compile-mode.ts); a cross target,
 * `--no-aot` or `SHENRON_AOT=0` keeps a bytecode bundle, and a failed AOT compile falls back to it.
 *
 * The binary carries every command and event (static barrel src/_entries.ts) with zero direct
 * database access (enforced by `shenron-aot-plugin`); `shenron-bot --smoke` loads them all without
 * Discord or backend connectivity.
 */
import type { BuildConfig, BunPlugin } from "bun";
import { appendFileSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import botManifest from "../../apps/bot/package.json" with { type: "json" };
import { copyRuntimeFile, buildSourcePipelineAsset } from "./bot-runtime-assets";
import {
  aotBun,
  aotRequested,
  bytecodeOrderFiles,
  chooseCompileMode,
  compileModeFlags,
  compileTuning,
  supportsAot,
  type CompileMode,
} from "./compile-mode";
import { shenronAotPlugin, type ShenronAotPluginOptions } from "./plugins/shenron-aot-plugin";

const ROOT = resolve(import.meta.dir, "../..");
const BOT = join(ROOT, "apps/bot");

export const BOT_TARGETS = {
  "linux-x64": {
    bun: "bun-linux-x64",
    exe: "shenron-bot",
    canvasPlatform: "linux-x64-gnu",
  },
  "linux-x64-musl": {
    bun: "bun-linux-x64-musl",
    exe: "shenron-bot",
    canvasPlatform: "linux-x64-musl",
  },
  "windows-x64": {
    bun: "bun-windows-x64",
    exe: "shenron-bot.exe",
    canvasPlatform: "win32-x64-msvc",
  },
} as const;

export type BotBuildTarget = keyof typeof BOT_TARGETS;

export interface BotBuildConfigOptions {
  entrypoints: string[];
  root: string;
  outfile: string;
  target: BotBuildTarget;
  mode: CompileMode;
  version?: string;
  sha?: string;
  builtAt?: string;
  compileBun?: string;
  bytecodeOrder?: string[];
}

/** Build the bot-scoped `shenron-aot-plugin` instance enforcing zero-DB boundaries. */
export function createBotAotPlugin(
  options: Omit<ShenronAotPluginOptions, "target"> = {},
): BunPlugin {
  return shenronAotPlugin({
    target: "bot",
    version: options.version ?? botManifest.version,
    sha: options.sha,
    mode: options.mode,
    builtAt: options.builtAt,
  });
}

/** Native `Bun.build` compile configuration for `shenron-bot`, wired with `shenronAotPlugin`. */
export function createBotBuildConfig(options: BotBuildConfigOptions): BuildConfig {
  const spec = BOT_TARGETS[options.target];
  return {
    entrypoints: options.entrypoints,
    root: options.root,
    minify: { whitespace: true, syntax: true },
    naming: { asset: "[name].[ext]" },
    external: [`@napi-rs/canvas-${spec.canvasPlatform}`, `@snazzah/davey-${spec.canvasPlatform}`],
    ...(options.mode === "bytecode" ? { bytecode: true, format: "esm" as const } : {}),
    plugins: [
      createBotAotPlugin({
        mode: options.mode,
        version: options.version,
        sha: options.sha,
        builtAt: options.builtAt,
      }),
    ],
    compile: {
      target: spec.bun,
      outfile: options.outfile,
      ...(options.compileBun ? { executablePath: options.compileBun } : {}),
      ...(options.mode === "bytecode" && options.bytecodeOrder?.length
        ? { bytecodeOrder: options.bytecodeOrder }
        : {}),
    },
  };
}

async function runBotBuild(): Promise<void> {
  const args = process.argv.slice(2);
  const index = args.indexOf("--target");
  const target = (
    index >= 0 ? args[index + 1] : process.platform === "win32" ? "windows-x64" : "linux-x64"
  ) as BotBuildTarget;
  const spec = BOT_TARGETS[target];
  if (!spec) throw new Error("--target linux-x64|linux-x64-musl|windows-x64");
  const bunTarget = spec.bun;
  const out = join(ROOT, "dist/bot", target);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const exe = join(out, spec.exe);
  // The canvas loader uses dynamic require(), so Bun cannot discover its native addon.
  // Resolve from the package itself to respect the isolated dependency linker.
  const canvas = Bun.resolveSync("@napi-rs/canvas", BOT);
  const canvasPlatform = spec.canvasPlatform;
  const canvasBinding = Bun.resolveSync(`@napi-rs/canvas-${canvasPlatform}`, dirname(canvas));
  let davey: string | null = null;
  let daveyBinding: string | null = null;
  try {
    davey = Bun.resolveSync("@snazzah/davey", BOT);
    daveyBinding = Bun.resolveSync(`@snazzah/davey-${canvasPlatform}`, dirname(davey));
  } catch {
    // Optional on cross-targets where the target platform addon is not installed locally.
  }
  const workerEntries = ["src/workers/render.ts"].filter((worker) => existsSync(join(BOT, worker)));
  const measuresPath = join(ROOT, "dist/bot/measures.jsonl");
  async function compile(mode: CompileMode): Promise<number> {
    const compiler = aotBun(mode);
    const tuning = compileTuning({
      product: "bot",
      mode,
      bun: compiler,
      compileBun: process.env.SHENRON_COMPILE_BUN,
    });
    for (const note of tuning.notes)
      console.error(JSON.stringify({ label: "bot-compile-tuning", note }));
    const hasCliOnlyTuning = tuning.flags.some((f) => !f.startsWith("--bytecode-order="));
    if (mode !== "aot" && !hasCliOnlyTuning && compiler === process.execPath) {
      const label = `bot-compile-${target}-${mode}`;
      const started = performance.now();
      const order = bytecodeOrderFiles("bot", process.env, ROOT).found;
      const result = await Bun.build(
        createBotBuildConfig({
          entrypoints: [
            join(BOT, "src/entry-standalone.ts"),
            ...workerEntries.map((worker) => join(BOT, worker)),
            canvas,
            canvasBinding,
            ...(davey && daveyBinding ? [davey, daveyBinding] : []),
          ],
          root: BOT,
          outfile: exe,
          target,
          mode,
          compileBun: process.env.SHENRON_COMPILE_BUN,
          bytecodeOrder: order,
        }),
      );
      const record = {
        label,
        at: new Date().toISOString(),
        exitCode: result.success ? 0 : 1,
        wallMs: Math.round(performance.now() - started),
        maxRssMiB: null,
        userCpuMs: null,
        systemCpuMs: null,
      };
      console.error(JSON.stringify(record));
      appendFileSync(measuresPath, `${JSON.stringify(record)}\n`);
      if (!result.success) {
        for (const log of result.logs) console.error(log.message);
        return 1;
      }
      return 0;
    }
    const child = Bun.spawn(
      [
        process.execPath,
        join(ROOT, "scripts/build/measure.ts"),
        "--out",
        measuresPath,
        "--label",
        `bot-compile-${target}-${mode}`,
        "--",
        compiler,
        "build",
        "src/entry-standalone.ts",
        // Workers are extra entry points: new Worker() can only load modules embedded in the binary.
        // The embedded root is pinned to apps/bot (cwd): without `--root` Bun derives it from the
        // entries, and the canvas addon below lives outside apps/bot, so the workers' embedded path
        // moved with the checkout layout. They are at `src/workers/` (see src/lib/bundled-worker.ts).
        "--root",
        ".",
        ...workerEntries,
        canvas,
        canvasBinding,
        ...(davey && daveyBinding ? [davey, daveyBinding] : []),
        "--compile",
        // discordx, tsyringe and the workers run compiled; the canvas addon is a native require()
        // of NAPI_RS_NATIVE_LIBRARY_PATH beside the binary (src/lib/canvas-binding.ts): AOT must
        // allow that load from disk.
        ...compileModeFlags(mode, { codeFromDisk: true }),
        // SHENRON_TRIM=1 (opt-in): removes the Bun APIs the code never calls (-45 MiB on Linux) and the
        // locales the bot does not ship. --smoke does not exercise the gateway, so it is not the
        // default until a deploy has run it. SHENRON_BOT_BYTECODE_ORDER adds the order file.
        ...tuning.flags,
        ...(mode === "aot" && args.includes("--aot-log-type-mismatches")
          ? ["--aot-log-type-mismatches"]
          : []),
        "--asset-naming=[name].[ext]",
        `--target=${bunTarget}`,
        `--external=@napi-rs/canvas-${canvasPlatform}`,
        `--external=@snazzah/davey-${canvasPlatform}`,
        ...(process.env.SHENRON_COMPILE_BUN
          ? [`--compile-executable-path=${process.env.SHENRON_COMPILE_BUN}`]
          : []),
        "--minify-whitespace",
        "--minify-syntax",
        "--outfile",
        exe,
      ],
      { cwd: BOT, stdio: ["inherit", "inherit", "inherit"] },
    );
    return child.exited;
  }

  const choice = chooseCompileMode({
    target,
    aot: aotRequested(args),
    compileBun: process.env.SHENRON_COMPILE_BUN,
  });
  let mode = choice.mode;
  if (mode === "aot" && !supportsAot(aotBun(mode))) {
    mode = "bytecode";
    choice.reason = `${aotBun("aot")} has no --aot`;
  }
  if (choice.reason)
    console.error(JSON.stringify({ label: "bot-compile-mode", mode, reason: choice.reason }));

  const GIT_BIN =
    (process.platform === "win32" ? Bun.which("git.exe") : null) ?? Bun.which("git") ?? "git";

  async function gitHead(): Promise<string> {
    const revision = Bun.spawn([GIT_BIN, "rev-parse", "HEAD"], {
      cwd: ROOT,
      stdout: "pipe",
      stderr: "ignore",
    });
    const head = (await new Response(revision.stdout).text()).trim();
    if ((await revision.exited) !== 0) throw Error("Cannot pin bot source revision");
    return head;
  }

  const compileBot = async () => {
    if ((await compile(mode)) !== 0) {
      if (mode !== "aot") throw new Error("bot compile failed");
      // A dependency the AOT compiler rejects must not block a release: keep the bytecode build.
      console.error(
        JSON.stringify({ label: "bot-compile-mode", mode: "bytecode", reason: "aot failed" }),
      );
      mode = "bytecode";
      if ((await compile(mode)) !== 0) throw new Error("bot compile failed");
    }
  };

  const stageBotRuntimeAssets = async () => {
    // Bun's compiled loader keeps the napi binding as a relative native require.
    // Keep the platform package beside the binary so the release tree carries it
    // into the runtime filesystem; this is required by Bun 1.4.5 as well as Linux.
    copyRuntimeFile(canvasBinding, join(out, `skia.${canvasPlatform}.node`));
    if (daveyBinding) {
      copyRuntimeFile(daveyBinding, join(out, `davey.${canvasPlatform}.node`));
    }
    // Skia shapes the letter-spaced lettering of the cards with ICU data read next to the binary:
    // without `icudtl.dat` the first card drawn aborts the process (render workers included).
    const icuData = join(dirname(canvasBinding), "icudtl.dat");
    if (existsSync(icuData)) copyRuntimeFile(icuData, join(out, "icudtl.dat"));
  };

  const stageCanvasAssets = async () => {
    // Canvas fonts and banners: the deployed binary ships assets in `share/`.
    const canvasAssets = Bun.spawn(
      [process.execPath, "scripts/ship-canvas-assets.ts", join(out, "share")],
      { cwd: BOT, stdio: ["inherit", "inherit", "inherit"] },
    );
    if ((await canvasAssets.exited) !== 0) throw new Error("canvas assets copy failed");
  };

  const stagePipelineAsset = async () => {
    // A release worktree's `.git` points outside the build directory: the caller passes the commit.
    const sourceCommit = process.env.SHENRON_REVISION ?? (await gitHead());
    if (!/^[0-9a-f]{40}$/.test(sourceCommit)) throw Error("Cannot pin bot source revision");
    return buildSourcePipelineAsset(
      join(ROOT, "scripts/ops/bun-source-pipeline.ts"),
      out,
      sourceCommit,
    );
  };

  const [, , , pipeline] = await Promise.all([
    compileBot(),
    stageBotRuntimeAssets(),
    stageCanvasAssets(),
    stagePipelineAsset(),
  ]);
  console.log(
    JSON.stringify({
      target,
      binary: exe,
      mode,
      sizeMiB: Math.round(statSync(exe).size / 1048576),
      pipeline,
    }),
  );
}

if (import.meta.main) {
  await runBotBuild();
}
