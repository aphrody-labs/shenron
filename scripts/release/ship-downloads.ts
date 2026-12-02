#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Stages a release with publish-downloads.ts, then uploads it to R2 under `releases/`, served by
 * the `/releases/` route of the CDN Worker (.cloudflare/cdn-worker.ts):
 *
 *   bun scripts/release/ship-downloads.ts [--version X.Y.Z] [--dry-run] <file|dir>...
 *
 * Binaries (and their .sig) first, then SHA256SUMS, then latest.json last, so a reader never sees
 * a manifest pointing at a missing file; keys of an older release absent from SHA256SUMS are
 * deleted afterwards. Credentials: scripts/release/s3.ts (SHENRON_S3_*, else a temporary R2 credential
 * scoped to `releases/` issued under the Cloudflare API token).
 */
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { publish } from "./publish-downloads";
import { describeS3, resolveS3, s3Client } from "./s3";

export const RELEASES_PREFIX = "releases/";
const META = new Set(["latest.json", "SHA256SUMS"]);

/** The subset of Bun.S3Client the upload needs (a fake in tests). */
export interface ReleaseStore {
  write(key: string, data: Blob, options?: { type?: string }): Promise<number>;
  list(input?: {
    prefix?: string;
    startAfter?: string;
    maxKeys?: number;
  }): Promise<{ contents?: { key: string }[]; isTruncated?: boolean }>;
  delete(key: string): Promise<void>;
}

function contentType(name: string): string {
  if (name.endsWith(".json")) return "application/json; charset=utf-8";
  if (name === "SHA256SUMS" || name.endsWith(".sig")) return "text/plain; charset=utf-8";
  return "application/octet-stream";
}

/** Names published in a SHA256SUMS body (`<sha256>  <name>` lines). */
export function sumsNames(sums: string): Set<string> {
  return new Set(
    sums
      .split("\n")
      .map((line) => /^[0-9a-f]{64} {2}(.+)$/.exec(line.trim())?.[1])
      .filter((name): name is string => Boolean(name)),
  );
}

/** Ordered upload plan: assets, then SHA256SUMS, then latest.json. */
export function uploadOrder(names: string[]): string[] {
  const assets = names.filter((name) => !META.has(name)).toSorted();
  return [...assets, ...["SHA256SUMS", "latest.json"].filter((name) => names.includes(name))];
}

async function listKeys(store: ReleaseStore, prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let startAfter: string | undefined;
  for (;;) {
    const page = await store.list({ prefix, startAfter, maxKeys: 1000 });
    const contents = page.contents ?? [];
    keys.push(...contents.map((item) => item.key));
    if (!page.isTruncated || contents.length === 0) return keys;
    startAfter = contents.at(-1)?.key;
  }
}

export interface ShipResult {
  uploaded: string[];
  deleted: string[];
}

/** Uploads a staged release directory to `prefix` and prunes the keys of older releases. */
export async function shipToStore(
  stage: string,
  store: ReleaseStore | undefined,
  prefix = RELEASES_PREFIX,
): Promise<ShipResult> {
  const names = uploadOrder(await readdir(stage));
  const keep = sumsNames(await Bun.file(join(stage, "SHA256SUMS")).text());
  const uploaded: string[] = [];
  for (const name of names) {
    if (store)
      await store.write(prefix + name, Bun.file(join(stage, name)), { type: contentType(name) });
    uploaded.push(prefix + name);
  }
  const deleted: string[] = [];
  if (!store) return { uploaded, deleted };
  for (const key of await listKeys(store, prefix)) {
    const name = key.slice(prefix.length);
    if (name.includes("/") || META.has(name) || keep.has(name.replace(/\.sig$/, ""))) continue;
    await store.delete(key);
    deleted.push(key);
  }
  return { uploaded, deleted };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const take = (flag: string) => {
    const i = args.indexOf(flag);
    return i < 0 ? undefined : args.splice(i, 2)[1];
  };
  const dryRun = args.includes("--dry-run");
  if (dryRun) args.splice(args.indexOf("--dry-run"), 1);
  const version =
    take("--version") ??
    (
      (await Bun.file(resolve(import.meta.dir, "../../package.json")).json()) as {
        version?: string;
      }
    ).version;
  if (!version || args.length === 0)
    throw new Error(
      "Usage: bun scripts/release/ship-downloads.ts [--version v] [--dry-run] <file|dir>...",
    );
  // A dry run never mints or reads credentials: it only stages and prints the upload plan.
  const config = dryRun
    ? undefined
    : await resolveS3(process.env, {
        prefixes: [RELEASES_PREFIX],
        permission: "object-read-write",
      });
  if (!dryRun && !config)
    throw new Error(
      "R2 credentials missing: set SHENRON_S3_*, CLOUDFLARE_API_TOKEN(_FILE) or SHENRON_S3_PROFILE (or pass --dry-run)",
    );
  const stage = await mkdtemp(join(tmpdir(), "shenron-release-"));
  try {
    await publish(
      stage,
      version,
      args.map((a) => resolve(a)),
    );
    const result = await shipToStore(stage, config ? s3Client(config) : undefined);
    console.log(JSON.stringify({ version, dryRun, s3: describeS3(config), ...result }));
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}
