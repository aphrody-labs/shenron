// SPDX-License-Identifier: Apache-2.0
/**
 * Monorepo shared-package boundary invariants:
 * - Zero Next.js dependencies, peerDependencies, `./next` exports, or `next/*` imports in `packages/*`.
 * - Zero Discord.js / discordx dependencies or imports outside `packages/discord-kit`.
 * - Zero app-level `"exports"` on `apps/site` or `apps/bot` (shared code lives once in `packages/*`).
 * - Zero cross-app imports (`@aphrody/shenron-site/...`, `@aphrody/shenron-bot/...`) anywhere.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "../..");

function gitFiles(prefix: string): string[] {
  const proc = Bun.spawnSync(["git", "ls-files", prefix], { cwd: ROOT, stdout: "pipe" });
  return proc.stdout
    .toString()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && existsSync(resolve(ROOT, line)));
}

describe("monorepo shared package boundaries (zero Next.js / Discord lock-in)", () => {
  test("no package in packages/* depends on Next.js or exports ./next", () => {
    const manifests = gitFiles("packages").filter((f) =>
      /^packages\/[^/]+\/package\.json$/.test(f),
    );
    const offenders: string[] = [];
    for (const rel of manifests) {
      const pkg = JSON.parse(readFileSync(resolve(ROOT, rel), "utf8")) as {
        name?: string;
        exports?: Record<string, unknown>;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        peerDependencies?: Record<string, string>;
      };
      if (pkg.dependencies?.next || pkg.devDependencies?.next || pkg.peerDependencies?.next) {
        offenders.push(`${rel}: depends on next`);
      }
      for (const exp of Object.keys(pkg.exports ?? {})) {
        if (exp === "./next" || exp.startsWith("./next/")) {
          offenders.push(`${rel}: exports ${exp}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  test("no source file in packages/* imports next/* or next", () => {
    const sources = gitFiles("packages").filter((f) =>
      /^packages\/[^/]+\/src\/.*\.(ts|tsx)$/.test(f),
    );
    const offenders: string[] = [];
    const nextImport = /(?:from|import\s*\()\s*["']next(?:\/[^"']*)?["']/;
    for (const rel of sources) {
      const content = readFileSync(resolve(ROOT, rel), "utf8");
      if (nextImport.test(content)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  test("no non-Discord package in packages/* imports discord.js or discordx", () => {
    const sources = gitFiles("packages").filter(
      (f) =>
        /^packages\/[^/]+\/src\/.*\.(ts|tsx)$/.test(f) && !f.startsWith("packages/discord-kit/"),
    );
    const offenders: string[] = [];
    const discordImport = /(?:from|import\s*\()\s*["'](?:discord\.js|discordx|@discordjs\/)/;
    for (const rel of sources) {
      const content = readFileSync(resolve(ROOT, rel), "utf8");
      if (discordImport.test(content)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  test("apps/site and apps/bot do not export internal modules (shared code lives in packages/*)", () => {
    for (const rel of ["apps/site/package.json", "apps/bot/package.json"]) {
      const pkg = JSON.parse(readFileSync(resolve(ROOT, rel), "utf8")) as {
        exports?: Record<string, unknown>;
      };
      expect(pkg.exports, rel).toBeUndefined();
    }
  });
});

describe("Rust workspace shared boundaries (version parity, single crypto/auth source, zero legacy drift)", () => {
  const rootPkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")) as {
    version: string;
  };

  test("all crates/*/Cargo.toml inherit workspace version or match root package.json#version", () => {
    const manifests = gitFiles("crates").filter((f) => /^crates\/[^/]+\/Cargo\.toml$/.test(f));
    const offenders: string[] = [];
    for (const rel of manifests) {
      const content = readFileSync(resolve(ROOT, rel), "utf8");
      if (/^version\.workspace\s*=\s*true/m.test(content)) continue;
      const match = content.match(/^version\s*=\s*"([^"]+)"/m);
      if (!match || match[1] !== rootPkg.version) {
        offenders.push(`${rel}: version=${match?.[1] ?? "missing"} (expected ${rootPkg.version})`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("no crate manifest points to the retired aphrody-labs/wiki repository", () => {
    const manifests = gitFiles("crates").filter((f) => /^crates\/[^/]+\/Cargo\.toml$/.test(f));
    const offenders: string[] = [];
    for (const rel of manifests) {
      const content = readFileSync(resolve(ROOT, rel), "utf8");
      if (content.includes("github.com/aphrody-labs/wiki")) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("generated FFI symbols.ts stays synced between crates/shenron-ffi and packages/native at root version", () => {
    const rustGen = readFileSync(
      resolve(ROOT, "crates/shenron-ffi/generated/symbols.ts"),
      "utf8",
    ).replaceAll("\r\n", "\n");
    const tsGen = readFileSync(
      resolve(ROOT, "packages/native/src/generated/symbols.ts"),
      "utf8",
    ).replaceAll("\r\n", "\n");
    expect(tsGen).toBe(rustGen);
    expect(rustGen).toContain(`export const SHENRON_FFI_VERSION = "${rootPkg.version}";`);
  });

  test("workspace Rust crates centralise sha256_hex, hex_lower, and constant_time_eq in shenron-home", () => {
    const sources = gitFiles("crates").filter(
      (f) =>
        /^crates\/[^/]+\/src\/.*\.rs$/.test(f) &&
        !f.startsWith("crates/shenron-home/") &&
        !f.startsWith("crates/shenron-deployd/"),
    );
    const offenders: string[] = [];
    const dupFn =
      /^\s*(?:pub(?:\([^)]*\))?\s+)?fn\s+(sha256_hex|hex_lower|constant_time_eq|constant_time_eq_bytes)\s*\(/m;
    for (const rel of sources) {
      const content = readFileSync(resolve(ROOT, rel), "utf8");
      const m = content.match(dupFn);
      if (m) offenders.push(`${rel}: defines duplicate fn ${m[1]}`);
    }
    expect(offenders).toEqual([]);
  });

  test("shenron-admin defaults to unified ADR 0010 backend URL, not retired localhost ports 5011/5006", () => {
    const adminLib = readFileSync(resolve(ROOT, "crates/shenron-admin/src/lib.rs"), "utf8");
    expect(adminLib).not.toContain("127.0.0.1:5011");
    expect(adminLib).not.toContain("127.0.0.1:5006");
  });

  test("no Rust crate hardcodes a stale package version in HTTP User-Agent", () => {
    const sources = gitFiles("crates").filter((f) => /^crates\/[^/]+\/src\/.*\.rs$/.test(f));
    const offenders: string[] = [];
    for (const rel of sources) {
      const content = readFileSync(resolve(ROOT, rel), "utf8");
      if (/user_agent\s*\(\s*"[^"]*\/\d+\.\d+\.\d+/.test(content)) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("no Bun package or app hardcodes a legacy ../wiki sibling checkout path", () => {
    const files = [...gitFiles("packages"), ...gitFiles("apps")].filter(
      (f) => /\.(ts|tsx)$/.test(f) && f !== "packages/config/src/wiki-artifacts.ts",
    );
    const offenders: string[] = [];
    for (const rel of files) {
      const content = readFileSync(resolve(ROOT, rel), "utf8");
      if (/["'`][^"'`\n]*\.\.\/\.\.\/(?:\.\.\/)?wiki["'`]/.test(content)) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("CI and production deploy decouple Bun and Rust into independent non-blocking jobs", () => {
    const ci = readFileSync(resolve(ROOT, ".github/workflows/ci.yml"), "utf8");
    const bunJob = ci.slice(ci.indexOf("  check:"), ci.indexOf("  rust:"));
    expect(bunJob).not.toContain("cargo run");
    expect(ci).toContain("  rust:");

    const deploy = readFileSync(resolve(ROOT, ".github/workflows/deploy-prd.yml"), "utf8");
    expect(deploy).toContain("  plan:");
    expect(deploy).toContain("  deploy-rust:");
    expect(deploy).toContain("  deploy-site:");
    expect(deploy).toContain("  deploy-bot:");
  });
});
