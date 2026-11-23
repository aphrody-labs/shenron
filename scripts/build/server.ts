#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Build the autonomous `shenron-server` binary (Bun 1.4.5 Backend API + Real-Time CDN
 * Frame-Driven SSR + local APIs + static public assets) and its CDN tree.
 *
 *   bun scripts/build/server.ts [--target linux-x64|linux-x64-musl|windows-x64] [--flavor desktop|production]
 *                               [--skip-site | --site-only] [--no-embed] [--vfs FILE | --no-vfs]
 *                               [--no-bytecode] [--no-aot]
 *
 * Flavors: `desktop` (default; the desktop app and the public release) serves static assets from
 * the embedded binary payload, offline. `production` also emits `dist/cdn/site/` for the CDN origin
 * (`https://cdn.dragonballfr.com`), while the binary keeps serving static assets as fallback.
 *
 * 1. Static asset staging: sync `@aphrody/shenron-ui` assets into `apps/site/public` and verify
 *    the Koharu WebGPU wasm module. Zero Next.js build or child process.
 * 2. Release tree `dist/server/<target>/site/public`: self-hosted fonts, wasm, video assets, icons.
 * 3. Native library (`shenron-ffi`), public VFS (`dist/vfs/shenron-vfs.public.sqlite`), public
 *    agent home template (`templates/agent-home`), public editorial data (`data/`), and `plugin/`.
 * 4. One zstd payload embedded in a `bun build --compile` executable (unless `--no-embed`,
 *    which keeps `site/`, `native/`, `vfs/`, `home/`, `data/` and `plugin/` beside the binary).
 * 5. `dist/cdn/`: additive CDN tree (`site/` from `apps/site/public` + `BUILD_ID`).
 *
 * Every step is measured (`scripts/build/measure.ts` JSONL in `dist/server/measures.jsonl`).
 */
import type { BuildConfig, BunPlugin } from "bun";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { nextCommand } from "./next-host/run";
import { flattenStandaloneExternals } from "./standalone-externals";
import { getHlsPublicAssets } from "@aphrody/shenron-media/video/hls";
import { stageVideoPublic } from "./video-assets";

import { pack, publicVfsProblems } from "../../apps/server/src/payload";
import { releaseId, VERSION } from "../../apps/server/src/version";
import { requireProductionVfs } from "./server-vfs-policy";
import { nativeArtifact } from "@aphrody/shenron-config/wiki-artifacts";
import { findDbxv2Leaks } from "../../packages/dbxv2/src/guard.ts";
import { privateFiles, stagePublicData } from "./server-data.ts";
import { templateProblems } from "@aphrody/shenron-db/agent-homes/template";
import { AGENT_HOME_DOCUMENTS } from "@aphrody/shenron-db/agent-homes/types";
import { syncUiAssets } from "../../packages/ui/scripts/sync-assets";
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
export const SERVER_TARGETS = {
  "linux-x64": {
    bun: "bun-linux-x64",
    exe: "shenron-server",
    rust: "x86_64-unknown-linux-gnu",
    lib: "libshenron_ffi.so",
  },
  "linux-x64-musl": {
    bun: "bun-linux-x64-musl",
    exe: "shenron-server",
    rust: "x86_64-unknown-linux-musl",
    lib: "libshenron_ffi.so",
  },
  "windows-x64": {
    bun: "bun-windows-x64",
    exe: "shenron-server.exe",
    rust: "x86_64-pc-windows-msvc",
    lib: "shenron_ffi.dll",
  },
} as const;

export type ServerBuildTarget = keyof typeof SERVER_TARGETS;

export interface ServerBuildConfigOptions {
  entrypoint: string;
  outfile: string;
  target: ServerBuildTarget;
  mode: CompileMode;
  version?: string;
  sha?: string;
  builtAt?: string;
  compileBun?: string;
  bytecodeOrder?: string[];
}

/** Build the server-scoped `shenron-aot-plugin` instance for AOT and bytecode builds. */
export function createServerAotPlugin(
  options: Omit<ShenronAotPluginOptions, "target"> = {},
): BunPlugin {
  return shenronAotPlugin({
    target: "server",
    version: options.version ?? VERSION,
    sha: options.sha ?? releaseId() ?? undefined,
    mode: options.mode,
    builtAt: options.builtAt,
  });
}

/** Native `Bun.build` compile configuration for `shenron-server`, wired with `shenronAotPlugin`. */
export function createServerBuildConfig(options: ServerBuildConfigOptions): BuildConfig {
  const spec = SERVER_TARGETS[options.target];
  return {
    entrypoints: [options.entrypoint],
    minify: true,
    ...(options.mode === "bytecode" ? { bytecode: true, format: "esm" as const } : {}),
    plugins: [
      createServerAotPlugin({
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

async function runServerBuild(): Promise<void> {
  const videoAssets = await getHlsPublicAssets();
  const args = process.argv.slice(2);
  const flag = (name: string) => args.includes(name);
  const option = (name: string, fallback: string) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1]! : fallback;
  };
  const TARGETS = SERVER_TARGETS;
  type Target = ServerBuildTarget;
  const flavor = option("--flavor", "desktop");
  if (flavor !== "desktop" && flavor !== "production")
    throw new Error("--flavor desktop|production");
  const vfsSource = resolve(option("--vfs", join(ROOT, "dist/vfs/shenron-vfs.public.sqlite")));
  const siteOnly = flag("--site-only");
  if (siteOnly && flag("--skip-site"))
    throw new Error("--site-only and --skip-site exclude each other");
  if (flavor === "production" && !siteOnly) requireProductionVfs(vfsSource, flag("--no-vfs"));
  const target = option(
    "--target",
    process.platform === "win32" ? "windows-x64" : "linux-x64",
  ) as Target;
  const spec = TARGETS[target];
  if (!spec) throw new Error(`unknown --target ${target} (${Object.keys(TARGETS).join(", ")})`);

  const SITE = join(ROOT, "apps/site");
  const SITE_PUBLIC = join(SITE, "public");
  const DIST_DIR = ".next-standalone";
  const CDN_URL = "https://cdn.dragonballfr.com";
  const OUT = join(ROOT, "dist/server", target);
  const MEASURES = join(ROOT, "dist/server/measures.jsonl");
  mkdirSync(join(ROOT, "dist/server"), { recursive: true });

  /** `base` without its PATH (any case) when `env` sets one: Windows spells it `Path`. */
  function withoutPath(base: NodeJS.ProcessEnv, env: Record<string, string>) {
    if (!("PATH" in env)) return base;
    return Object.fromEntries(Object.entries(base).filter(([key]) => key.toUpperCase() !== "PATH"));
  }

  async function measured(
    label: string,
    command: string[],
    cwd: string,
    env: Record<string, string> = {},
  ) {
    const child = Bun.spawn(
      [
        process.execPath,
        join(ROOT, "scripts/build/measure.ts"),
        "--out",
        MEASURES,
        "--label",
        label,
        "--",
        ...command,
      ],
      {
        cwd,
        env: { ...withoutPath(process.env, env), ...env },
        stdio: ["inherit", "inherit", "inherit"],
      },
    );
    if ((await child.exited) !== 0) throw new Error(`${label} failed`);
  }

  /** The koharu-canvas WebGPU module is tracked in Git (synced from the wiki build). */
  const requireKoharuWasm = (): void => {
    const wasm = join(ROOT, "packages/koharu/src/wasm/koharu_canvas_bg.wasm");
    if (!existsSync(wasm))
      throw new Error(
        `${wasm} is missing: bun packages/koharu/scripts/sync-wasm.ts (built in aphrody-labs/wiki)`,
      );
  };

  // 1. Front app Next 16 standalone build (without editorial database).
  const keepNextCache = process.env.SHENRON_NEXT_BUILD_CACHE !== "0";
  if (!existsSync(SITE_PUBLIC)) {
    throw new Error(`missing static public directory: ${SITE_PUBLIC}`);
  }
  if (flag("--skip-site")) {
    await syncUiAssets(SITE_PUBLIC);
  } else {
    await Promise.all([
      syncUiAssets(SITE_PUBLIC),
      Promise.resolve().then(requireKoharuWasm),
      Promise.resolve().then(() => resetDistDir(join(SITE, DIST_DIR), keepNextCache)),
    ]);
    const siteBuild = nextCommand(
      ["build", "--turbopack", "--experimental-build-mode=compile"],
      SITE,
    );
    siteBuild.cmd.splice(1, 0, "--no-env-file");
    const defaultBuildCpus = String(Math.min(8, Math.max(2, navigator.hardwareConcurrency || 4)));
    await measured("site-build-standalone", siteBuild.cmd, SITE, {
      PATH: siteBuild.env.PATH!,
      NEXT_OUTPUT: "standalone",
      NEXT_DIST_DIR: DIST_DIR,
      NEXT_TELEMETRY_DISABLED: "1",
      ...(flavor === "production" ? {} : { SHENRON_IMAGES_UNOPTIMIZED: "1" }),
      SHENRON_SKIP_NEXT_TYPECHECK: process.env.SHENRON_SKIP_NEXT_TYPECHECK ?? "1",
      BUILD_CPUS: process.env.BUILD_CPUS ?? defaultBuildCpus,
      SHENRON_NEXT_BUILD_CACHE: process.env.SHENRON_NEXT_BUILD_CACHE ?? (keepNextCache ? "1" : "0"),
      ...(flavor === "production"
        ? { NEXT_PUBLIC_CDN_URL: CDN_URL, NEXT_PUBLIC_SHENRON_ASSETS_URL: CDN_URL }
        : { NEXT_PUBLIC_CDN_URL: "", NEXT_PUBLIC_SHENRON_ASSETS_URL: "" }),
    });
  }
  if (siteOnly) process.exit(0);
  const standalone = join(SITE, DIST_DIR, "standalone");
  if (!existsSync(join(standalone, "apps/site/server.js")))
    throw new Error(`no standalone build in ${standalone}`);

  // 2. Release tree & 3. Native, VFS, home, plugin, data, and CDN tree in parallel.
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const embed = !flag("--no-embed");
  const siteOut = join(OUT, "site");
  const nativeOut = join(OUT, "native");
  const vfsOut = join(OUT, "vfs");
  const homeOut = join(OUT, "home");
  const pluginOut = join(OUT, "plugin");
  const dataOut = join(OUT, "data");
  const cdn = join(ROOT, "dist/cdn");

  const stageSite = async () => {
    cpSync(standalone, siteOut, { recursive: true, verbatimSymlinks: true });
    console.error(
      JSON.stringify({ label: "flatten-node-modules", ...flattenStandaloneExternals(siteOut) }),
    );
    const publicOut = join(siteOut, "apps/site/public");
    mkdirSync(publicOut, { recursive: true });
    cpSync(SITE_PUBLIC, publicOut, {
      recursive: true,
      dereference: true,
    });
    stageVideoPublic(videoAssets, publicOut);
    cpSync(join(SITE, DIST_DIR, "static"), join(siteOut, "apps/site", DIST_DIR, "static"), {
      recursive: true,
    });
    for (const extra of new Bun.Glob("**/*.{map,d.ts,d.mts,d.cts}").scanSync({
      cwd: siteOut,
      dot: true,
    })) {
      rmSync(join(siteOut, extra), { force: true });
    }
    rmSync(join(siteOut, "dist"), { recursive: true, force: true });
    rmSync(join(siteOut, "packages/dbxv2"), { recursive: true, force: true });
    // Nothing private may ship: no database, env file or key.
    const leaks = privateFiles(siteOut);
    if (leaks.length)
      throw new Error(`private files in the release tree: ${leaks.slice(0, 10).join(", ")}`);
  };

  const stageNative = async (): Promise<string | undefined> => {
    // Built in aphrody-labs/wiki (SHENRON_NATIVE_DIR or SHENRON_WIKI_DIR, packages/config/src/wiki-artifacts.ts).
    const libCandidate = nativeArtifact(spec.rust, spec.lib);
    if (libCandidate && !embed) {
      mkdirSync(nativeOut, { recursive: true });
      cpSync(libCandidate, join(nativeOut, spec.lib));
    }
    return libCandidate;
  };

  const stageVfs = async (): Promise<boolean> => {
    if (flag("--no-vfs")) return false;
    if (existsSync(vfsSource)) {
      const problems = publicVfsProblems(vfsSource);
      if (problems.length)
        throw new Error(`${vfsSource} cannot ship in a public payload: ${problems.join("; ")}`);
      if (!embed) {
        mkdirSync(vfsOut, { recursive: true });
        cpSync(vfsSource, join(vfsOut, "shenron-vfs.sqlite"));
      }
      return true;
    }
    if (args.includes("--vfs")) {
      throw new Error(`--vfs ${vfsSource} does not exist`);
    }
    console.error(
      JSON.stringify({
        label: "vfs",
        missing: vfsSource,
        hint: "bun scripts/data/build-vfs.ts --profile public (the API VFS groups stay disabled)",
      }),
    );
    return false;
  };

  const stageHome = async () => {
    mkdirSync(homeOut, { recursive: true });
    const templateDir = join(ROOT, "templates/agent-home");
    const templateFiles: Record<string, string> = {};
    for (const name of AGENT_HOME_DOCUMENTS) {
      const src = join(templateDir, name);
      templateFiles[name] = readFileSync(src, "utf8");
      cpSync(src, join(homeOut, name));
    }
    const homeProblems = [
      ...templateProblems(
        templateFiles,
        readdirSync(templateDir, { recursive: true }).map((entry) =>
          String(entry).replaceAll("\\", "/"),
        ),
      ),
      ...privateFiles(homeOut).map((file) => `private file ${file}`),
    ];
    if (homeProblems.length)
      throw new Error(
        `templates/agent-home cannot ship in a public payload: ${homeProblems.join("; ")}`,
      );
  };

  const stagePlugin = async (): Promise<string> => {
    const pluginSrc = join(ROOT, "plugin");
    const pluginLeaks = privateFiles(pluginSrc);
    if (pluginLeaks.length)
      throw new Error(`private files in plugin/: ${pluginLeaks.slice(0, 10).join(", ")}`);
    if (!embed) {
      rmSync(pluginOut, { recursive: true, force: true });
      cpSync(pluginSrc, pluginOut, { recursive: true });
      return pluginOut;
    }
    return pluginSrc;
  };

  const stageCdn = async (): Promise<string> => {
    rmSync(cdn, { recursive: true, force: true });
    cpSync(SITE_PUBLIC, join(cdn, "site"), { recursive: true, dereference: true });
    stageVideoPublic(videoAssets, join(cdn, "site"));
    cpSync(join(SITE, DIST_DIR, "static"), join(cdn, "_next/static"), { recursive: true });
    const id = readFileSync(join(SITE, DIST_DIR, "BUILD_ID"), "utf8").trim();
    writeFileSync(join(cdn, "BUILD_ID"), `${id}\n`);
    return id;
  };

  const [, libCandidate, vfsShipped, , pluginSource, dataShipped, buildId] = await Promise.all([
    stageSite(),
    stageNative(),
    stageVfs(),
    stageHome(),
    stagePlugin(),
    Promise.resolve().then(() => stagePublicData(ROOT, dataOut)),
    stageCdn(),
  ]);

  // DBXV2 is private (Bandai Namco / Dimps): no generated module, declaration or marker may ship.
  const dbxv2Leaks = [...findDbxv2Leaks(OUT), ...(embed ? findDbxv2Leaks(pluginSource) : [])];
  if (dbxv2Leaks.length)
    throw new Error(
      `DBXV2 private modules in the release tree: ${dbxv2Leaks.slice(0, 10).join(", ")}`,
    );

  // 4. Binary.
  const buildDir = join(ROOT, "apps/server/.build");
  mkdirSync(buildDir, { recursive: true });
  const payloadFile = join(buildDir, "payload.pak.zst");
  if (embed) {
    const started = performance.now();
    const payload = pack(
      {
        site: siteOut,
        ...(libCandidate ? { [`native/${spec.lib}`]: libCandidate } : {}),
        ...(vfsShipped ? { "vfs/shenron-vfs.sqlite": vfsSource } : {}),
        home: homeOut,
        data: dataOut,
        plugin: pluginSource,
      },
      payloadLevel(),
    );
    writeFileSync(payloadFile, payload);
    writeFileSync(
      join(buildDir, "entry.ts"),
      `// Generated by scripts/build/server.ts\nimport payload from "./payload.pak.zst" with { type: "file" };\nimport { main } from "../src/main";\n\nawait main(process.argv.slice(2), { embeddedPayload: payload });\n`,
    );
    console.error(
      JSON.stringify({
        label: "payload",
        bytes: payload.byteLength,
        ms: Math.round(performance.now() - started),
      }),
    );
    for (const dir of [siteOut, nativeOut, vfsOut, homeOut, dataOut, pluginOut])
      rmSync(dir, { recursive: true, force: true });
  } else {
    writeFileSync(
      join(buildDir, "entry.ts"),
      `// Generated by scripts/build/server.ts\nimport { main } from "../src/main";\n\nawait main(process.argv.slice(2));\n`,
    );
  }

  // Compile apps/server into a standalone native binary (AOT when supported, else bytecode cache).
  let compileMode: CompileMode = flag("--no-bytecode")
    ? "bundle"
    : chooseCompileMode({
        target,
        aot: aotRequested(args),
        compileBun: process.env.SHENRON_COMPILE_BUN,
      }).mode;
  if (compileMode === "aot" && !supportsAot(aotBun(compileMode))) {
    console.error(
      JSON.stringify({
        label: "server-compile-mode",
        mode: "bytecode",
        reason: "bun has no --aot",
      }),
    );
    compileMode = "bytecode";
  }
  const compileServer = async (mode: CompileMode) => {
    const compiler = aotBun(mode);
    const tuning = compileTuning({
      product: "server",
      mode,
      bun: compiler,
      compileBun: process.env.SHENRON_COMPILE_BUN,
    });
    for (const note of tuning.notes)
      console.error(JSON.stringify({ label: "server-compile-tuning", note }));
    const hasCliOnlyTuning = tuning.flags.some((f) => !f.startsWith("--bytecode-order="));
    if (mode !== "aot" && !hasCliOnlyTuning && compiler === process.execPath) {
      const label = `server-compile-${target}-${mode}`;
      const started = performance.now();
      const order = bytecodeOrderFiles("server", process.env, ROOT).found;
      const result = await Bun.build(
        createServerBuildConfig({
          entrypoint: join(buildDir, "entry.ts"),
          outfile: join(OUT, spec.exe),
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
      appendFileSync(MEASURES, `${JSON.stringify(record)}\n`);
      if (!result.success) {
        const details = result.logs.map((log) => log.message).join("\n");
        throw new Error(`${label} failed${details ? `:\n${details}` : ""}`);
      }
      return;
    }
    return measured(
      `server-compile-${target}-${mode}`,
      [
        compiler,
        "build",
        join(buildDir, "entry.ts"),
        "--compile",
        `--target=${spec.bun}`,
        ...(process.env.SHENRON_COMPILE_BUN
          ? [`--compile-executable-path=${process.env.SHENRON_COMPILE_BUN}`]
          : []),
        "--minify",
        ...compileModeFlags(mode),
        ...tuning.flags,
        "--outfile",
        join(OUT, spec.exe),
      ],
      ROOT,
    );
  };
  try {
    await compileServer(compileMode);
  } catch (error) {
    if (compileMode !== "aot") throw error;
    console.error(
      JSON.stringify({ label: "server-compile-mode", mode: "bytecode", reason: "aot failed" }),
    );
    compileMode = "bytecode";
    await compileServer(compileMode);
  } finally {
    if (embed) rmSync(payloadFile, { force: true });
  }

  const runtimeDir = join(OUT, "runtime");
  rmSync(runtimeDir, { recursive: true, force: true });
  if (compileMode === "aot") {
    mkdirSync(runtimeDir, { recursive: true });
    cpSync(aotBun(compileMode), join(runtimeDir, target === "windows-x64" ? "bun.exe" : "bun"));
  }

  const size = statSync(join(OUT, spec.exe)).size;
  console.log(
    JSON.stringify({
      target,
      flavor,
      binary: join(OUT, spec.exe),
      compileMode,
      sizeMiB: Math.round(size / 1048576),
      embedded: embed,
      vfs: vfsShipped,
      data: dataShipped,
      buildId,
      cdn,
    }),
  );
}

function resetDistDir(dir: string, keepCache: boolean) {
  if (!keepCache || !existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    if (entry !== "cache") rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function payloadLevel(): number {
  const level = Number(process.env.SHENRON_PAYLOAD_ZSTD_LEVEL ?? 12);
  if (!Number.isInteger(level) || level < 1 || level > 22)
    throw new Error("SHENRON_PAYLOAD_ZSTD_LEVEL must be an integer from 1 to 22");
  return level;
}

if (import.meta.main) {
  await runServerBuild();
}
