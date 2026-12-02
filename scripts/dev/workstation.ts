// SPDX-License-Identifier: Apache-2.0
/**
 * Local workstation upkeep (no remote host involved):
 *
 *   bun scripts/dev/workstation.ts clean [--apply]    list (or delete) regenerable Shenron artefacts of every local checkout
 *   bun scripts/dev/workstation.ts backup [--apply]   archive the vital private state to SHENRON_VITAL_DIR (default /mnt/c/shenron/vital)
 */
import { existsSync, readdirSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "../..");
const HOME = homedir();

export const BACKUP = {
  dir: process.env.SHENRON_VITAL_DIR ?? "/mnt/c/shenron/vital",
  keep: 3,
};

/** Regenerable outputs of the WSL checkout: deleting them loses nothing (install, build or graphify recreate them). */
export const REGENERABLE = [
  "node_modules",
  "target",
  "dist",
  ".cache",
  "graphify-out",
  "packages/native/native",
  "coverage",
  ".turbo",
] as const;
/** Directory names removed wherever they appear below the checkout (outside node_modules). */
export const REGENERABLE_NAMES = new Set([
  "node_modules",
  ".next",
  ".next-dev",
  ".next-build",
  ".next-check",
  ".next-standalone",
  ".turbo",
]);

/** Kept in the main checkout: shenron-rag-sync.service (user timer) runs packages/pipeline scripts from it. */
export const KEEP_IN_MAIN: ReadonlySet<string> = new Set(["node_modules"]);

/** Vital private state: absent from Git, impossible to regenerate. Paths relative to the checkout or `~`. */
export const VITAL = {
  repo: [
    "data/home",
    "data/source-acquisition",
    "data/rag/massive-training-triplets-full.jsonl",
    "apps/bot/data",
    ".coord/claims",
  ],
  home: [".shenron/private/shenron", ".claude/projects/-home-aphro-shenron/memory"],
  /** Large or regenerable parts left out of the archive (models are re-downloaded or retrained). */
  exclude: [
    "data/home/models",
    "*/checkpoints",
    ".shenron/private/shenron/home",
    ".shenron/private/shenron/qualification",
    "*.db-shm",
    "*.db-wal",
  ],
};

async function git(args: string[], env: Record<string, string> = {}): Promise<string> {
  const child = Bun.spawn(["git", ...args], {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (code !== 0) throw new Error(`git ${args.join(" ")}: ${err.trim()}`);
  return out.trim();
}

/** Apparent size in bytes; unreadable subtrees (rootless container storage) count as what du can see. */
function sizeOf(path: string): number {
  const du = Bun.spawnSync(["du", "-sb", path], { stderr: "ignore" });
  return Number(new TextDecoder().decode(du.stdout).split("\t")[0]) || 0;
}

/** Deletes a tree; rootless Podman storage holds subuid-owned files that only `podman unshare` can remove. */
async function remove(path: string): Promise<void> {
  try {
    await rm(path, { recursive: true, force: true });
  } catch {
    const code = await Bun.spawn(["podman", "unshare", "rm", "-rf", path], { stderr: "inherit" })
      .exited;
    if (code !== 0) throw new Error(`cannot delete ${path}`);
  }
}

/**
 * Regenerable paths present in a checkout: fixed roots plus nested build directories. `keep` names
 * directories left in place (the main checkout keeps node_modules: the WSL RAG sync timer runs from it).
 */
export function regenerablePaths(root: string, keep: ReadonlySet<string> = new Set()): string[] {
  const found = new Set<string>();
  for (const rel of REGENERABLE)
    if (!keep.has(rel) && existsSync(join(root, rel))) found.add(join(root, rel));
  const walk = (dir: string, depth: number) => {
    if (depth > 4) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === ".git" || entry.name === "vendor") continue;
      const path = join(dir, entry.name);
      if (found.has(path) || keep.has(entry.name)) continue;
      if (REGENERABLE_NAMES.has(entry.name)) found.add(path);
      else walk(path, depth + 1);
    }
  };
  walk(root, 0);
  return [...found].toSorted();
}

/** Every Shenron checkout of this machine: the main tree and its linked worktrees. */
async function checkouts(): Promise<string[]> {
  const list = await git(["worktree", "list", "--porcelain"]);
  return list
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length))
    .filter((path) => existsSync(path));
}

async function clean(apply: boolean): Promise<number> {
  let total = 0;
  for (const checkout of await checkouts()) {
    const keep = checkout === ROOT ? KEEP_IN_MAIN : new Set<string>();
    for (const path of regenerablePaths(checkout, keep)) {
      const size = sizeOf(path);
      total += size;
      console.log(`${(size / 2 ** 20).toFixed(0).padStart(7)} MiB  ${path}`);
      if (apply) await remove(path);
    }
  }
  await git(["worktree", "prune"]);
  console.log(
    `workstation: ${(total / 2 ** 30).toFixed(2)} GiB ${apply ? "freed" : "regenerable (pass --apply to delete)"}`,
  );
  return 0;
}

/** tar arguments archiving the vital set, relative to `/` so the archive restores in place. */
export function vitalTarArgs(root: string, home: string): string[] {
  const absolute = [
    ...VITAL.repo.map((p) => join(root, p)),
    ...VITAL.home.map((p) => join(home, p)),
  ].filter((p) => existsSync(p));
  const excludes = VITAL.exclude.flatMap((pattern) => {
    if (pattern.startsWith("*")) return [`--exclude=${pattern}`];
    const base = pattern.startsWith(".") ? home : root;
    return [`--exclude=${relative("/", join(base, pattern))}`];
  });
  return [...excludes, "-C", "/", ...absolute.map((p) => relative("/", p))];
}

async function backup(apply: boolean): Promise<number> {
  const args = vitalTarArgs(ROOT, HOME);
  const list = Bun.spawnSync(["tar", "-cf", "/dev/null", "-v", ...args], { stderr: "pipe" });
  const files = new TextDecoder().decode(list.stdout).split("\n").filter(Boolean);
  console.log(`workstation: ${files.length} vital entries -> ${BACKUP.dir}`);
  if (!apply) {
    for (const file of files.filter((f) => !f.endsWith("/")).slice(0, 40))
      console.log(`  /${file}`);
    console.log("workstation: dry run (pass --apply to write the archive)");
    return 0;
  }
  await mkdir(BACKUP.dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "").slice(0, 15);
  const target = join(BACKUP.dir, `shenron-vital-${stamp}.tar.zst`);
  const partial = join(tmpdir(), `shenron-vital-${stamp}.tar.zst`);
  const tar = Bun.spawn(
    ["bash", "-c", 'tar -cf - "$@" | zstd -q -19 -T0 -o "$0"', partial, ...args],
    {
      stdout: "inherit",
      stderr: "inherit",
    },
  );
  if ((await tar.exited) !== 0) throw new Error("vital archive failed");
  const size = Bun.file(partial).size;
  const free = Bun.spawnSync(["df", "--output=avail", "-B1", BACKUP.dir]);
  const avail = Number(new TextDecoder().decode(free.stdout).split("\n")[1]);
  if (size > avail - 64 * 2 ** 20) {
    await rm(partial, { force: true });
    throw new Error(`not enough space on ${BACKUP.dir}: archive ${size} B, free ${avail} B`);
  }
  await Bun.write(target, Bun.file(partial));
  await rm(partial, { force: true });
  const archives = readdirSync(BACKUP.dir)
    .filter((name) => /^shenron-vital-.*\.tar\.zst$/.test(name))
    .toSorted();
  for (const old of archives.slice(0, Math.max(0, archives.length - BACKUP.keep)))
    await rm(join(BACKUP.dir, old), { force: true });
  console.log(
    `workstation: ${target} (${(size / 2 ** 20).toFixed(1)} MiB, restore: tar --zstd -xf <archive> -C /)`,
  );
  return 0;
}

async function main(argv: string[]): Promise<number> {
  const apply = argv.includes("--apply");
  switch (argv[0]) {
    case "clean":
      return await clean(apply);
    case "backup":
      return await backup(apply);
  }
  console.error("usage: workstation <clean|backup> [--apply]");
  return 2;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
