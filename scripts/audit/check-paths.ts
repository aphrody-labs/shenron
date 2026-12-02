#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Fails on hardcoded developer home paths (/home/<user>/, /Users/<user>/, C:\Users\<user>\)
 * in tracked repository files; exemptions live in `paths.allow` or on lines carrying `paths:ok`.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const repo = resolve(import.meta.dir, "../..");

const allowPatterns: RegExp[] = [];
const allowFile = join(repo, "paths.allow");
if (existsSync(allowFile)) {
  for (const rawLine of readFileSync(allowFile, "utf8").split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const escaped = line
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*\*/g, ".*")
      .replace(/\*/g, "[^/]*");
    allowPatterns.push(new RegExp(`^${escaped}$`));
  }
}

const HARDCODED_RE =
  /(?:^|[^A-Za-z0-9_])((?:\/(?:home|Users)\/[A-Za-z0-9._-]+\/|[A-Za-z]:\\\\?Users\\\\?[A-Za-z0-9._-]+)[A-Za-z0-9._\-/\\]*)/;
const BINARY_EXT =
  /\.(?:png|jpe?g|gif|webp|ico|woff2?|ttf|otf|pdf|zip|gz|tar|zst|wasm|bin|exe|dll|so|dylib|mp4|mp3|ogg|wav|avif|sqlite|db)$/i;

const ls = Bun.spawnSync(["git", "ls-files", "-z"], { cwd: repo, stdout: "pipe", stderr: "pipe" });
if (ls.exitCode !== 0) {
  console.error("check:paths failed to list tracked files:", ls.stderr.toString());
  process.exit(1);
}

const files = ls.stdout.toString("utf8").split("\0").filter(Boolean);
const violations: string[] = [];

for (const rel of files) {
  if (rel === "scripts/audit/check-paths.ts" || rel === "paths.allow") continue;
  if (BINARY_EXT.test(rel)) continue;
  if (allowPatterns.some((re) => re.test(rel))) continue;

  const full = join(repo, rel);
  if (!existsSync(full)) continue;
  let content: string;
  try {
    content = readFileSync(full, "utf8");
  } catch {
    continue;
  }
  if (content.includes("\0")) continue;

  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (line.includes("paths:ok")) continue;
    const m = HARDCODED_RE.exec(line);
    if (m) {
      violations.push(`${rel}:${i + 1}: ${m[1]}`);
    }
  }
}

if (violations.length > 0) {
  console.error(`check:paths found ${violations.length} hardcoded absolute path(s):`);
  for (const v of violations.slice(0, 50)) {
    console.error(`  ${v}`);
  }
  process.exit(1);
}

console.log(`check:paths ok (${files.length} tracked files scanned)`);
