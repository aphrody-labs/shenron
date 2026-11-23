#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Cloudflare Worker config verifier and deploy wrapper for deploy/cloudflare.
 * Zero bunx/npx: validates wrangler.jsonc, bundles cdn-worker.ts with Bun.build,
 * and invokes the installed wrangler binary when deploying.
 */
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export interface WranglerConfig {
  name?: string;
  main?: string;
  compatibility_date?: string;
  keep_vars?: boolean;
  routes?: Array<{ pattern: string; zone_name?: string; zone_id?: string }>;
  r2_buckets?: Array<{ binding: string; bucket_name: string }>;
  vars?: Record<string, unknown>;
}

/** Parse JSONC (line/block comments and trailing commas) without external packages. */
export function parseJsonc(text: string): unknown {
  let out = "";
  let inString = false;
  let escape = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const next = text[i + 1];
    if (inString) {
      out += ch;
      if (escape) escape = false;
      else if (ch === "\\") escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i++;
      continue;
    }
    out += ch;
  }
  const stripped = out.replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(stripped);
}

export function validateWranglerConfig(config: WranglerConfig): void {
  if (config.name !== "shenron-cdn") throw new Error(`Unexpected Worker name: ${config.name}`);
  if (config.main !== "cdn-worker.ts") throw new Error(`Unexpected Worker entry: ${config.main}`);
  if (config.keep_vars !== true) {
    throw new Error("wrangler.jsonc must set keep_vars: true to preserve MANIFEST_SHARD_HASHES_*");
  }
  const hasCdnBucket = config.r2_buckets?.some(
    (b) => b.binding === "CDN" && b.bucket_name === "shenron-cdn",
  );
  if (!hasCdnBucket) throw new Error("wrangler.jsonc missing CDN -> shenron-cdn R2 binding");
  const hasCdnRoute = config.routes?.some(
    (r) => r.pattern === "cdn.dragonballfr.com/*" && r.zone_name === "dragonballfr.com",
  );
  if (!hasCdnRoute) {
    throw new Error("wrangler.jsonc missing cdn.dragonballfr.com/* route on dragonballfr.com");
  }
}

export async function verifyWorkerBundle(cloudflareDir: string): Promise<{
  config: WranglerConfig;
  bundleBytes: number;
}> {
  const configPath = join(cloudflareDir, "wrangler.jsonc");
  const config = parseJsonc(await Bun.file(configPath).text()) as WranglerConfig;
  validateWranglerConfig(config);
  const entry = join(cloudflareDir, config.main ?? "cdn-worker.ts");
  const built = await Bun.build({
    entrypoints: [entry],
    target: "browser",
    format: "esm",
    minify: false,
  });
  if (!built.success || built.outputs.length === 0) {
    const messages = built.logs.map((l) => l.message).join("; ");
    throw new Error(`Worker bundle build failed: ${messages}`);
  }
  const bundleBytes = (await built.outputs[0]!.arrayBuffer()).byteLength;
  return { config, bundleBytes };
}

function findWranglerBinary(): string | null {
  const explicit = process.env.CLOUDFLARE_WRANGLER;
  if (explicit) return explicit;
  const fromPath = Bun.which("wrangler");
  if (fromPath) return fromPath;
  const localCandidate = join(
    homedir(),
    ".local",
    "bin",
    process.platform === "win32" ? "wrangler.exe" : "wrangler",
  );
  return Bun.file(localCandidate).size > 0 ? localCandidate : null;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const checkOnly = args.includes("--check");
  const dryRun = args.includes("--dry-run") || !args.includes("--apply");
  const cloudflareDir = resolve(import.meta.dir, "..");
  const { config, bundleBytes } = await verifyWorkerBundle(cloudflareDir);
  console.log(
    JSON.stringify({
      worker: config.name,
      compatibilityDate: config.compatibility_date,
      keepVars: config.keep_vars,
      routes: config.routes?.map((r) => r.pattern),
      buckets: config.r2_buckets?.map((b) => `${b.binding}:${b.bucket_name}`),
      bundleBytes,
      mode: checkOnly ? "check" : dryRun ? "dry-run" : "apply",
    }),
  );
  if (checkOnly) process.exit(0);

  const wrangler = findWranglerBinary();
  if (!wrangler) {
    if (dryRun) {
      console.log(
        "wrangler binary not installed locally; Bun Worker bundle verification succeeded (use CI edge.yml or install wrangler locally for remote deploy).",
      );
      process.exit(0);
    }
    throw new Error(
      "wrangler binary not found on PATH or CLOUDFLARE_WRANGLER; install wrangler locally or deploy via GitHub Actions (.github/workflows/edge.yml).",
    );
  }
  const cmd = [
    wrangler,
    "deploy",
    "--config",
    join(cloudflareDir, "wrangler.jsonc"),
    "--keep-vars",
    ...(dryRun ? ["--dry-run"] : []),
  ];
  const proc = Bun.spawn(cmd, {
    cwd: cloudflareDir,
    stdout: "inherit",
    stderr: "inherit",
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
  });
  process.exit(await proc.exited);
}
