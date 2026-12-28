#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Pull deploy of n3 (shenron-pull.service every minute through shenron-pull.timer, as root,
 * compiled with `bun build --compile` and shipped in the Rust lane as `shenron-pull`):
 *
 *   shenron-pull [--once] [--json]
 *
 * Under /run/lock/shenron-deploy.lock it reads `server/latest.json` from R2 (Bun.S3Client) and, for
 * each lane whose sha differs from `/opt/shenron/lanes/<lane>/current`, downloads every file into
 * `/opt/shenron/lanes/<lane>/<sha>`, verifies its sha256, swaps `current` (old one kept as
 * `previous`) and the composite `/opt/shenron/current/*` links, installs the lane units, restarts
 * them and health-checks locally. A failed check restores `previous`, restarts again and records the
 * sha in `lanes/<lane>/failed` so the same release is not retried every minute.
 *
 * Credentials: SHENRON_S3_* (EnvironmentFile /etc/shenron/pull.env) or a read-only temporary
 * credential scoped to `server/` issued under the Cloudflare API token already on n3
 * (LoadCredential, CLOUDFLARE_MANIFEST from /etc/shenron/cloudflare/s3-renew.env).
 */
import { $ } from "bun";
import {
  chmod,
  lstat,
  mkdir,
  readdir,
  readlink,
  rename,
  rm,
  stat,
  symlink,
} from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { resolveS3, s3Client, sha256File } from "./s3";
import {
  DEPLOY_LOCK,
  LANES,
  LATEST_KEY,
  RELEASE_ROOT,
  SERVER_PREFIX,
  parseManifest,
  type Lane,
  type ServerFile,
  type ServerManifest,
} from "./server-manifest";

/** Remote objects: the R2 bucket in production, a directory in tests. */
export interface Store {
  latest(): Promise<unknown | undefined>;
  download(key: string, destination: string): Promise<void>;
}

/** Host side effects: systemd and local health, faked in tests. */
export interface Host {
  systemctl(args: string[], options?: { optional?: boolean }): Promise<void>;
  healthy(lane: Lane): Promise<boolean>;
}

export interface PullOptions {
  root: string;
  unitDir: string;
  store: Store;
  host: Host;
  log?: (event: Record<string, unknown>) => void;
}

/** Units each lane installs from its `infra/systemd` (same lists as the retired SSH workflow). */
export const LANE_UNITS: Record<Lane, string[]> = {
  rust: [
    "shenron.service",
    "shenron-control.service",
    "shenron-edge.service",
    "shenron-postgres-backup.service",
    "shenron-postgres-backup.timer",
    "shenron-pull.service",
    "shenron-pull.timer",
  ],
  bot: ["shenron-bot.service"],
};

/** Entries of a legacy monolithic `/opt/shenron/current` kept when it becomes a composite dir. */
const LEGACY_KEEP = [
  "shenron",
  "shenron-mcp",
  "native",
  "deploy",
  "shenron-bot",
  "share",
  "skia.linux-x64-gnu.node",
  "davey.linux-x64-gnu.node",
  "icudtl.dat",
];
const KEEP_RELEASES = 6;

async function exists(path: string): Promise<boolean> {
  return lstat(path).then(
    () => true,
    () => false,
  );
}

/** `ln -sfn target link` made atomic: a temporary link renamed over the old one. */
export async function swapLink(target: string, link: string): Promise<void> {
  await mkdir(dirname(link), { recursive: true });
  const tmp = `${link}.next-${process.pid}`;
  await rm(tmp, { force: true });
  await symlink(target, tmp);
  await rename(tmp, link);
}

async function linkTarget(link: string): Promise<string | undefined> {
  try {
    return await readlink(link);
  } catch {
    return undefined;
  }
}

/** Sha of the release a lane `current` link points to. */
export async function currentSha(root: string, lane: Lane): Promise<string | undefined> {
  const target = await linkTarget(join(root, "lanes", lane, "current"));
  return target ? basename(target) : undefined;
}

/** Turns a legacy `/opt/shenron/current` symlink into the composite directory of lane links. */
async function ensureComposite(root: string): Promise<void> {
  const current = join(root, "current");
  const legacy = await linkTarget(current);
  if (legacy === undefined) {
    await mkdir(current, { recursive: true });
    return;
  }
  const resolved = legacy.startsWith("/") ? legacy : join(root, legacy);
  await rm(current);
  await mkdir(current, { recursive: true });
  for (const keep of LEGACY_KEEP)
    if (await exists(join(resolved, keep)))
      await swapLink(join(resolved, keep), join(current, keep));
}

/** Composite links of a lane, relative to `lanes/<lane>/current` (only those present). */
async function compositeLinks(root: string, lane: Lane): Promise<void> {
  const laneCurrent = join(root, "lanes", lane, "current");
  const current = join(root, "current");
  const names =
    lane === "rust"
      ? ["shenron", "shenron-mcp", "shenron-pull", "native"]
      : [
          "shenron-bot",
          "share",
          "skia.linux-x64-gnu.node",
          "davey.linux-x64-gnu.node",
          "icudtl.dat",
        ];
  for (const name of names)
    if (await exists(join(laneCurrent, name)))
      await swapLink(join(laneCurrent, name), join(current, name));
  if (lane === "rust")
    await swapLink(join(laneCurrent, "infra/systemd"), join(current, "infra/systemd"));
}

async function download(files: ServerFile[], dir: string, store: Store): Promise<void> {
  await rm(dir, { recursive: true, force: true });
  for (const file of files) {
    const destination = join(dir, file.path);
    await mkdir(dirname(destination), { recursive: true });
    await store.download(file.key, destination);
    const actual = await sha256File(destination);
    const size = (await stat(destination)).size;
    if (actual !== file.sha256 || size !== file.size)
      throw new Error(`${file.lane}/${file.path}: sha256 or size mismatch`);
    await chmod(destination, file.mode);
  }
  await chmod(dir, 0o755);
}

async function installUnits(root: string, lane: Lane, unitDir: string): Promise<void> {
  const source = join(root, "lanes", lane, "current", "infra/systemd");
  for (const unit of LANE_UNITS[lane]) {
    if (!(await exists(join(source, unit)))) continue;
    await Bun.write(join(unitDir, unit), Bun.file(join(source, unit)));
    await chmod(join(unitDir, unit), 0o644);
  }
}

async function restartLane(lane: Lane, host: Host): Promise<void> {
  await host.systemctl(["daemon-reload"]);
  if (lane === "rust") {
    await host.systemctl(
      ["disable", "--now", "shenron-server.service", "shenron-api.service", "shenron-site.service"],
      { optional: true },
    );
    await host.systemctl(["enable", "--now", "shenron-postgres-backup.timer"]);
    await host.systemctl(["enable", "--now", "shenron-pull.timer"], { optional: true });
    await host.systemctl(["restart", "shenron.service"]);
    await host.systemctl(["restart", "shenron-control.service"], { optional: true });
  } else {
    await host.systemctl(["restart", "shenron-bot.service"]);
  }
}

async function prune(root: string, lane: Lane): Promise<void> {
  const laneDir = join(root, "lanes", lane);
  const keep = new Set(
    [await linkTarget(join(laneDir, "current")), await linkTarget(join(laneDir, "previous"))]
      .filter(Boolean)
      .map((target) => basename(target!)),
  );
  const releases: { name: string; mtime: number }[] = [];
  for (const entry of await readdir(laneDir, { withFileTypes: true }))
    if (entry.isDirectory() && /^[0-9a-f]{40}$/.test(entry.name))
      releases.push({ name: entry.name, mtime: (await stat(join(laneDir, entry.name))).mtimeMs });
  const stale = releases
    .toSorted((a, b) => b.mtime - a.mtime)
    .slice(KEEP_RELEASES)
    .filter((release) => !keep.has(release.name));
  for (const release of stale)
    await rm(join(laneDir, release.name), { recursive: true, force: true });
}

export type LaneResult =
  | { lane: Lane; status: "current" | "absent" | "skipped-failed"; sha?: string }
  | { lane: Lane; status: "activated"; sha: string; from?: string }
  | { lane: Lane; status: "rolled-back"; sha: string; to?: string };

/** Activates one lane of the manifest; throws only when the download or a swap itself fails. */
export async function activateLane(
  manifest: ServerManifest,
  lane: Lane,
  options: PullOptions,
): Promise<LaneResult> {
  const { root, host, store, unitDir } = options;
  const sha = manifest.lanes[lane]?.sha;
  if (!sha) return { lane, status: "absent" };
  const from = await currentSha(root, lane);
  if (from === sha) return { lane, status: "current", sha };
  const laneDir = join(root, "lanes", lane);
  const failed = Bun.file(join(laneDir, "failed"));
  if ((await failed.exists()) && (await failed.text()).trim() === sha)
    return { lane, status: "skipped-failed", sha };

  await mkdir(laneDir, { recursive: true });
  const partial = join(laneDir, `${sha}.partial`);
  const release = join(laneDir, sha);
  await download(
    manifest.files.filter((file) => file.lane === lane),
    partial,
    store,
  );
  await rm(release, { recursive: true, force: true });
  await rename(partial, release);

  await ensureComposite(root);
  const previous = await linkTarget(join(laneDir, "current"));
  if (previous) await swapLink(previous, join(laneDir, "previous"));
  await swapLink(release, join(laneDir, "current"));
  await compositeLinks(root, lane);
  await installUnits(root, lane, unitDir);
  await restartLane(lane, host);

  if (await host.healthy(lane)) {
    await rm(join(laneDir, "failed"), { force: true });
    await prune(root, lane);
    return { lane, status: "activated", sha, from };
  }
  await Bun.write(join(laneDir, "failed"), `${sha}\n`);
  if (previous) {
    await swapLink(previous, join(laneDir, "current"));
    await compositeLinks(root, lane);
    await installUnits(root, lane, unitDir);
    await restartLane(lane, host);
  }
  return { lane, status: "rolled-back", sha, to: previous ? basename(previous) : undefined };
}

/** One pull cycle over every lane of `server/latest.json`. */
export async function pull(options: PullOptions): Promise<LaneResult[]> {
  const raw = await options.store.latest();
  if (raw === undefined) return LANES.map((lane) => ({ lane, status: "absent" as const }));
  const manifest = parseManifest(raw);
  const results: LaneResult[] = [];
  for (const lane of LANES) {
    const result = await activateLane(manifest, lane, options);
    options.log?.({ ...result });
    results.push(result);
  }
  return results;
}

async function waitFor(check: () => Promise<boolean>, tries: number): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    if (await check()) return true;
    await Bun.sleep(1000);
  }
  return false;
}

async function ok(url: string): Promise<boolean> {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(5000) })).ok;
  } catch {
    return false;
  }
}

/** systemd + the same local health gates the SSH workflow used. */
export const systemHost: Host = {
  async systemctl(args, options) {
    const result = await $`systemctl ${args}`.nothrow().quiet();
    if (result.exitCode !== 0 && !options?.optional)
      throw new Error(`systemctl ${args.join(" ")} failed: ${result.stderr.toString().trim()}`);
  },
  healthy(lane) {
    if (lane === "rust")
      return waitFor(
        async () =>
          (await ok("http://127.0.0.1:3000/api/v1/health")) &&
          (await ok("http://127.0.0.1:3000/api/local/health")),
        20,
      );
    return waitFor(
      async () =>
        (await $`systemctl is-active --quiet shenron-bot.service`.nothrow()).exitCode === 0,
      15,
    );
  },
};

export function r2Store(client: Bun.S3Client): Store {
  return {
    async latest() {
      const file = client.file(LATEST_KEY);
      return (await file.exists()) ? await file.json() : undefined;
    },
    async download(key, destination) {
      await Bun.write(destination, client.file(key));
    },
  };
}

/** Re-executes itself under `flock` so every deploy path shares the same lock. */
async function underLock(): Promise<boolean> {
  if (process.env.SHENRON_DEPLOY_LOCKED === "1") return false;
  await mkdir(dirname(DEPLOY_LOCK), { recursive: true });
  const self = Bun.main.startsWith("/$bunfs/") ? [process.execPath] : [process.execPath, Bun.main];
  const child = Bun.spawn(["flock", "-w", "120", DEPLOY_LOCK, ...self, ...Bun.argv.slice(2)], {
    env: { ...process.env, SHENRON_DEPLOY_LOCKED: "1" },
    stdio: ["inherit", "inherit", "inherit"],
  });
  process.exitCode = await child.exited;
  return true;
}

/** The unit's EnvironmentFile= and LoadCredential=, so a first manual run (bootstrap) sees the same. */
export async function hostDefaults(env: Record<string, string | undefined>): Promise<void> {
  for (const file of ["/etc/shenron/pull.env", "/etc/shenron/cloudflare/s3-renew.env"]) {
    const handle = Bun.file(file);
    if (!(await handle.exists())) continue;
    for (const line of (await handle.text()).split("\n")) {
      const match = /^\s*([A-Z_][A-Z0-9_]*)=(.*)$/.exec(line);
      if (match && env[match[1]!] === undefined)
        env[match[1]!] = match[2]!.trim().replace(/^(["'])(.*)\1$/, "$2");
    }
  }
  env.CLOUDFLARE_API_TOKEN_FILE ??= "/etc/shenron/cloudflare/api-token";
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { json: { type: "boolean", default: false } } });
  if (await underLock()) return;
  await hostDefaults(process.env);
  const config = await resolveS3(process.env, {
    prefixes: [SERVER_PREFIX],
    permission: "object-read-only",
    cacheFile: process.env.SHENRON_PULL_CREDENTIAL_CACHE ?? "/run/shenron-pull/s3.json",
  });
  if (!config) throw new Error("R2 credentials missing (SHENRON_S3_* or Cloudflare API token)");
  const log = (event: Record<string, unknown>) =>
    values.json && console.log(JSON.stringify({ label: "shenron-pull", ...event }));
  const results = await pull({
    root: process.env.SHENRON_RELEASE_ROOT ?? RELEASE_ROOT,
    unitDir: "/etc/systemd/system",
    store: r2Store(s3Client(config)),
    host: systemHost,
    log,
  });
  const changed = results.filter((result) => result.status !== "current");
  if (!values.json && changed.length) console.log(JSON.stringify(changed));
  if (results.some((result) => result.status === "rolled-back")) process.exitCode = 1;
}

if (import.meta.main)
  await main().catch((error: unknown) => {
    console.error(`shenron-pull: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
