#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Pure Bun Web UI builder (`apps/site` standalone frontend + `dist/cdn/` static tree).
 *
 * Backend, API, MCP, subdomain routing and streaming media proxy live 100% in native Rust
 * (`crates/shenron-api` + `crates/shenron-cli`, binary `shenron serve`). This script builds ONLY
 * the `apps/site` frontend bundle served behind Rust on `127.0.0.1:3001`.
 *
 *   bun scripts/build/site.ts [--flavor desktop|production] [--skip-next]
 */
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { nextCommand } from "./next-host/run";
import { flattenStandaloneExternals } from "./standalone-externals";
import { getHlsPublicAssets } from "@aphrody/shenron-media/video/hls";
import { stageVideoPublic } from "./video-assets";
import { syncUiAssets } from "../../packages/ui/scripts/sync-assets";

const ROOT = resolve(import.meta.dir, "../..");

function resetDistDir(dir: string, keepCache: boolean): void {
  if (!existsSync(dir)) return;
  if (!keepCache) {
    rmSync(dir, { recursive: true, force: true });
    return;
  }
  for (const name of ["standalone", "static", "server", "types", "BUILD_ID"]) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

async function runSiteBuild(): Promise<void> {
  const args = process.argv.slice(2);
  const flag = (name: string) => args.includes(name);
  const option = (name: string, fallback: string) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1]! : fallback;
  };

  const flavor = option("--flavor", "production");
  if (flavor !== "desktop" && flavor !== "production") {
    throw new Error("--flavor desktop|production");
  }

  const SITE = join(ROOT, "apps/site");
  const SITE_PUBLIC = join(SITE, "public");
  const DIST_DIR = ".next-standalone";
  const CDN_URL = "https://cdn.dragonballfr.com";
  const OUT_SITE = join(ROOT, "dist/site");
  const OUT_CDN = join(ROOT, "dist/cdn/site");

  const videoAssets = await getHlsPublicAssets();
  await syncUiAssets(SITE_PUBLIC);
  await stageVideoPublic(SITE_PUBLIC, videoAssets);

  if (flag("--skip-next")) {
    console.log("apps/site static assets synchronized (--skip-next).");
    return;
  }

  const keepNextCache = process.env.SHENRON_NEXT_BUILD_CACHE !== "0";
  resetDistDir(join(SITE, DIST_DIR), keepNextCache);

  const siteBuild = nextCommand(
    ["build", "--turbopack", "--experimental-build-mode=compile"],
    SITE,
  );
  siteBuild.cmd.splice(1, 0, "--no-env-file");
  const defaultBuildCpus = String(Math.min(8, Math.max(2, navigator.hardwareConcurrency || 4)));

  const proc = Bun.spawn(siteBuild.cmd, {
    cwd: SITE,
    env: {
      ...process.env,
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
    },
    stdio: ["inherit", "inherit", "inherit"],
  });
  if ((await proc.exited) !== 0) {
    throw new Error("apps/site standalone build failed");
  }

  const standalone = join(SITE, DIST_DIR, "standalone");
  if (!existsSync(join(standalone, "apps/site/server.js"))) {
    throw new Error(`no standalone UI server in ${standalone}`);
  }
  flattenStandaloneExternals(standalone);

  rmSync(OUT_SITE, { recursive: true, force: true });
  mkdirSync(OUT_SITE, { recursive: true });
  cpSync(standalone, OUT_SITE, { recursive: true });
  const staticSrc = join(SITE, DIST_DIR, "static");
  if (existsSync(staticSrc)) {
    cpSync(staticSrc, join(OUT_SITE, "apps/site", DIST_DIR, "static"), { recursive: true });
  }
  cpSync(SITE_PUBLIC, join(OUT_SITE, "apps/site/public"), { recursive: true });

  if (flavor === "production") {
    rmSync(OUT_CDN, { recursive: true, force: true });
    mkdirSync(OUT_CDN, { recursive: true });
    cpSync(SITE_PUBLIC, OUT_CDN, { recursive: true });
    if (existsSync(staticSrc)) {
      cpSync(staticSrc, join(OUT_CDN, "_next/static"), { recursive: true });
    }
    writeFileSync(join(OUT_CDN, "BUILD_ID"), `${new Date().toISOString()}\n`);
  }

  console.log(`Built pure Bun UI standalone bundle -> ${OUT_SITE}`);
}

if (import.meta.main) {
  await runSiteBuild();
}
