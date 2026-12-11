#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Publishes the n3 server lanes to R2 for the pull deploy (`pull-server.ts`, shenron-pull.timer):
 *
 *   bun scripts/release/publish-server.ts [--lanes rust,bot] [--skip-build] [--dry-run]
 *                                         [--allow-dirty] [--bootstrap-url] [--json]
 *
 * Rust lane (built exactly as deploy-prd.yml did): `shenron` for x86_64-unknown-linux-gnu with
 * `RUSTFLAGS=-C target-cpu=x86-64-v3`, then `bump --check`, `deploy check`, `deploy stage-native`;
 * staged `shenron`, optional `shenron-mcp`, `native/{libshenron_ffi.so,koharu-sdk}`,
 * `infra/systemd/*`, the compiled puller `shenron-pull` and `.revision`.
 * Bot lane: `scripts/build/bot.ts --target linux-x64` + `--smoke`, the whole `dist/bot/linux-x64`
 * tree, `infra/systemd/shenron-bot.service` and `.revision`.
 *
 * Every file is hashed (Bun.CryptoHasher sha256) and uploaded with Bun.S3Client under
 * `server/<sha>/<lane>/<path>`; `server/latest.json` is written last. Credentials: SHENRON_S3_*,
 * otherwise a temporary credential scoped to `server/` issued under CLOUDFLARE_API_TOKEN.
 * `--dry-run` builds nothing unless asked, uploads nothing and only reads `server/latest.json`.
 */
import { $ } from "bun";
import { cp, mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_BUCKET, describeS3, resolveS3, s3Client, sha256File } from "./s3";
import {
  LANES,
  LATEST_KEY,
  SERVER_PREFIX,
  mergeManifest,
  objectKey,
  parseManifest,
  type Lane,
  type ServerFile,
  type ServerManifest,
} from "./server-manifest";

const ROOT = resolve(import.meta.dir, "../..");
const TRIPLE = "x86_64-unknown-linux-gnu";
const RUST_BIN = join(ROOT, "target", TRIPLE, "release", "shenron");
const NATIVE = join(ROOT, "dist/native");
const BOT_DIST = join(ROOT, "dist/bot/linux-x64");

export interface StagedFile {
  path: string;
  source: string;
  mode: number;
}

/** Walks a staged lane directory into lane-relative files (sorted, executables kept 0755). */
export async function walkStage(dir: string): Promise<StagedFile[]> {
  const files: StagedFile[] = [];
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const source = join(entry.parentPath, entry.name);
    const info = await stat(source);
    files.push({
      path: relative(dir, source).split("\\").join("/"),
      source,
      mode: info.mode & 0o111 ? 0o755 : 0o644,
    });
  }
  return files.toSorted((a, b) => a.path.localeCompare(b.path));
}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

async function buildRust(): Promise<void> {
  await $`cargo build --release --target ${TRIPLE} -p shenron-cli --features selfhost -p shenron-mcp -p shenron-ffi -p koharu-library`
    .cwd(ROOT)
    .env({ ...process.env, RUSTFLAGS: "-C target-cpu=x86-64-v3" });
  await $`${RUST_BIN} bump --check --json`.cwd(ROOT);
  await $`${RUST_BIN} deploy check --json`.cwd(ROOT);
  await $`${RUST_BIN} deploy stage-native --triple ${TRIPLE} --profile release --out-dir dist/native`.cwd(
    ROOT,
  );
}

async function buildBot(): Promise<void> {
  await $`bun scripts/build/bot.ts --target linux-x64`.cwd(ROOT);
  await $`${join(BOT_DIST, "shenron-bot")} --smoke`
    .cwd(ROOT)
    .env({ ...process.env, SHENRON_BOT_ASSETS_DIR: join(BOT_DIST, "share") });
}

/** Stages the Rust lane exactly as deploy-prd.yml did, plus the compiled puller. */
async function stageRust(stage: string, sha: string, missing: string[]): Promise<void> {
  await mkdir(join(stage, "native"), { recursive: true });
  await mkdir(join(stage, "infra/systemd"), { recursive: true });
  if (await exists(RUST_BIN)) await cp(RUST_BIN, join(stage, "shenron"));
  else missing.push(relative(ROOT, RUST_BIN));
  if (await exists(join(NATIVE, "shenron-mcp")))
    await cp(join(NATIVE, "shenron-mcp"), join(stage, "shenron-mcp"));
  for (const lib of ["libshenron_ffi.so", "koharu-sdk"])
    if (await exists(join(NATIVE, lib))) await cp(join(NATIVE, lib), join(stage, "native", lib));
  await cp(join(ROOT, "infra/systemd"), join(stage, "infra/systemd"), { recursive: true });
  await $`bun build --compile --minify --target=bun-linux-x64 ${join(import.meta.dir, "pull-server.ts")} --outfile ${join(stage, "shenron-pull")}`
    .cwd(ROOT)
    .quiet();
  await Bun.write(join(stage, ".revision"), `${sha}\n`);
}

async function stageBot(stage: string, sha: string, missing: string[]): Promise<void> {
  await mkdir(join(stage, "infra/systemd"), { recursive: true });
  if (await exists(join(BOT_DIST, "shenron-bot"))) await cp(BOT_DIST, stage, { recursive: true });
  else missing.push(relative(ROOT, join(BOT_DIST, "shenron-bot")));
  await cp(
    join(ROOT, "infra/systemd/shenron-bot.service"),
    join(stage, "infra/systemd/shenron-bot.service"),
  );
  await Bun.write(join(stage, ".revision"), `${sha}\n`);
}

async function hashLane(
  lane: Lane,
  sha: string,
  stage: string,
): Promise<{ files: ServerFile[]; sources: Map<string, string> }> {
  const sources = new Map<string, string>();
  const files: ServerFile[] = [];
  for (const file of await walkStage(stage)) {
    const key = objectKey(sha, lane, file.path);
    sources.set(key, file.source);
    files.push({
      lane,
      path: file.path,
      key,
      sha256: await sha256File(file.source),
      size: (await stat(file.source)).size,
      mode: file.mode,
    });
  }
  return { files, sources };
}

async function pool<T>(items: T[], limit: number, run: (item: T) => Promise<void>): Promise<void> {
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) await run(items[cursor++]!);
    }),
  );
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      lanes: { type: "string", default: LANES.join(",") },
      sha: { type: "string" },
      "skip-build": { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      "allow-dirty": { type: "boolean", default: false },
      "bootstrap-url": { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });
  const dryRun = values["dry-run"]!;
  const lanes = values
    .lanes!.split(",")
    .map((lane) => lane.trim())
    .filter(Boolean) as Lane[];
  for (const lane of lanes) if (!LANES.includes(lane)) throw new Error(`unknown lane ${lane}`);
  const sha = values.sha ?? (await $`git rev-parse HEAD`.cwd(ROOT).text()).trim();
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("--sha must be a full git commit");
  const dirty = (await $`git status --porcelain --untracked-files=no`.cwd(ROOT).text()).trim();
  if (dirty && !dryRun && !values["allow-dirty"])
    throw new Error(
      "tracked changes are not committed: the published sha would lie (--allow-dirty)",
    );

  let credentialError: string | undefined;
  const config = await resolveS3(process.env, {
    prefixes: [SERVER_PREFIX],
    permission: "object-read-write",
  }).catch((error: unknown) => {
    // A dry-run still stages and hashes without R2; the reason is reported, never a value.
    if (!dryRun) throw error;
    credentialError = error instanceof Error ? error.message : String(error);
    return undefined;
  });
  if (!config && !dryRun)
    throw new Error("R2 credentials missing (SHENRON_S3_* or CLOUDFLARE_API_TOKEN + account)");
  const client = config ? s3Client(config) : undefined;

  if (!values["skip-build"] && !dryRun) {
    if (lanes.includes("rust")) await buildRust();
    if (lanes.includes("bot")) await buildBot();
  }

  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const cfAccount = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfBucket = process.env.SHENRON_S3_BUCKET?.trim() || DEFAULT_BUCKET;
  const r2RestUrl = (key: string) =>
    `https://api.cloudflare.com/client/v4/accounts/${cfAccount}/r2/buckets/${cfBucket}/objects/${key
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;

  async function r2ReadLatest(): Promise<ServerManifest | undefined> {
    if (client) {
      try {
        const f = client.file(LATEST_KEY);
        if (await f.exists()) return parseManifest(await f.json());
        return undefined;
      } catch {
        // Fall through to Cloudflare R2 REST API v4 when S3 credentials lack permission.
      }
    }
    if (!cfToken || !cfAccount) return undefined;
    const res = await fetch(r2RestUrl(LATEST_KEY), {
      headers: { Authorization: `Bearer ${cfToken}` },
    });
    if (res.status === 404) return undefined;
    if (!res.ok) throw new Error(`R2 REST read failed (${res.status}) for ${LATEST_KEY}`);
    return parseManifest(await res.json());
  }

  let useRestApi = false;
  async function r2Write(
    key: string,
    body: ReturnType<typeof Bun.file> | string,
    contentType: string,
  ): Promise<void> {
    if (client && !useRestApi) {
      try {
        await client.write(key, body, { type: contentType });
        return;
      } catch (err) {
        if (!cfToken || !cfAccount) throw err;
        useRestApi = true;
      }
    }
    if (!cfToken || !cfAccount)
      throw new Error("R2 upload failed and Cloudflare REST credentials are missing");
    const res = await fetch(r2RestUrl(key), {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${cfToken}`,
        "Content-Type": contentType,
      },
      body: typeof body === "string" ? body : await body.arrayBuffer(),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      const hint =
        res.status === 403
          ? " (CLOUDFLARE_API_TOKEN needs 'Workers R2 Storage:Edit' permission, or provide SHENRON_S3_ACCESS_KEY_ID/SHENRON_S3_SECRET_ACCESS_KEY)"
          : "";
      throw new Error(
        `R2 REST write failed (${res.status}) for ${key}${hint}: ${detail.slice(0, 200)}`,
      );
    }
  }

  const previous: ServerManifest | undefined = await r2ReadLatest();

  const work = await mkdtemp(join(tmpdir(), "shenron-publish-"));
  const missing: string[] = [];
  const built: Partial<Record<Lane, ServerFile[]>> = {};
  const sources = new Map<string, string>();
  try {
    for (const lane of lanes) {
      const stage = join(work, lane);
      await mkdir(stage, { recursive: true });
      if (lane === "rust") await stageRust(stage, sha, missing);
      else await stageBot(stage, sha, missing);
      const hashed = await hashLane(lane, sha, stage);
      built[lane] = hashed.files;
      for (const [key, source] of hashed.sources) sources.set(key, source);
    }
    if (missing.length && !dryRun) throw new Error(`missing build outputs: ${missing.join(", ")}`);
    let manifest = mergeManifest(previous, sha, built);
    const fresh = manifest.files.filter((file) => sources.has(file.key));

    let uploaded = 0;
    if (!dryRun && (client || (cfToken && cfAccount))) {
      await pool(fresh, 8, async (file) => {
        await r2Write(file.key, Bun.file(sources.get(file.key)!), "application/octet-stream");
        uploaded++;
      });
      // Re-read just before the switch so a lane published meanwhile is not dropped.
      const now = await r2ReadLatest();
      manifest = mergeManifest(now, sha, built);
      await r2Write(LATEST_KEY, `${JSON.stringify(manifest, null, 2)}\n`, "application/json");
    }

    const pullKey = manifest.files.find((f) => f.lane === "rust" && f.path === "shenron-pull")?.key;
    const report = {
      mode: dryRun ? "dry-run" : "published",
      sha,
      dirty: Boolean(dirty),
      credentials: credentialError ? `unavailable (${credentialError})` : describeS3(config),
      previous: previous ? { sha: previous.sha, lanes: previous.lanes } : null,
      lanes: manifest.lanes,
      files: fresh.length,
      bytes: fresh.reduce((sum, file) => sum + file.size, 0),
      uploaded,
      missing,
      latest: LATEST_KEY,
      ...(values["bootstrap-url"] && client && pullKey && !dryRun
        ? { bootstrapUrl: client.presign(pullKey, { expiresIn: 3600 }) }
        : {}),
    };
    console.log(values.json ? JSON.stringify(report, null, 2) : JSON.stringify(report));
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

if (import.meta.main) await main();
