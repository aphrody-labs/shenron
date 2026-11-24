// SPDX-License-Identifier: Apache-2.0
/**
 * Resolves Rust workspace artifacts in the unified Shenron monorepo (`crates/`, `target/`).
 * Runtime class: `server` (reads the environment and the file system at call time).
 *
 * - `SHENRON_RUST_DIR` / `SHENRON_WIKI_DIR`: optional override for an external Rust checkout
 *   (defaults to the unified monorepo root itself where `Cargo.toml` and `crates/` live).
 * - `SHENRON_NATIVE_DIR`: a directory holding the native outputs (`shenron`, `shenron-mcp`,
 *   `libshenron_ffi.so`, `koharu-sdk`, and the Windows `.exe`/`.dll`), flat or laid out as cargo
 *   does (`<triple>/<profile>/<file>`); it wins over `<root>/target`.
 */
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { envString } from "./env";

const ROOT = resolve(import.meta.dir, "../../..");

/** Cargo profiles a native artifact may come from, shipped first. */
const PROFILES = ["production", "release"] as const;

/** Root of the Rust workspace (unified inside this monorepo; overridable via `SHENRON_RUST_DIR` / `SHENRON_WIKI_DIR`). */
export function rustRoot(): string {
  const override =
    envString(process.env, "SHENRON_RUST_DIR") ?? envString(process.env, "SHENRON_WIKI_DIR");
  if (override) return resolve(override);
  if (existsSync(join(ROOT, "Cargo.toml")) && existsSync(join(ROOT, "crates"))) {
    return ROOT;
  }
  return resolve(join(ROOT, "..", "wiki"));
}

/** Backwards-compatible alias for {@link rustRoot}. */
export const wikiRoot = rustRoot;

/**
 * A directory produced by a Rust crate build: `$<envName>` when set, else the first of
 * `<rustRoot>/<defaults…>` that exists. Fails with instructions to build it, never compiles inline.
 */
export function rustDir(envName: string, ...defaults: string[]): string {
  const override = envString(process.env, envName);
  if (override) {
    if (!existsSync(override)) throw new Error(`${envName}=${override} does not exist`);
    return resolve(override);
  }
  const candidates = defaults.map((path) => join(rustRoot(), path));
  const found = candidates.find((path) => existsSync(path));
  if (found) return found;
  throw new Error(
    `${envName} is unset and none of ${candidates.join(", ")} exists: build the Rust artifact ` +
      "(e.g. on `fr1` from `crates/`) or set " +
      `${envName} (or SHENRON_RUST_DIR) to the output directory`,
  );
}

/** Backwards-compatible alias for {@link rustDir}. */
export const wikiDir = rustDir;

/** Path of `crates/shenron-ffi/generated` in the unified monorepo (or `$SHENRON_NATIVE_GENERATED_DIR`). */
export function ffiGeneratedDir(): string {
  return rustDir("SHENRON_NATIVE_GENERATED_DIR", "crates/shenron-ffi/generated");
}

/** Path of one native artifact of a Rust target triple, or undefined when it is not built. */
export function nativeArtifact(triple: string, file: string): string | undefined {
  const roots = [envString(process.env, "SHENRON_NATIVE_DIR"), join(rustRoot(), "target")].filter(
    (root): root is string => Boolean(root),
  );
  for (const root of roots) {
    const candidates = [
      join(root, file),
      ...PROFILES.flatMap((profile) => [
        join(root, triple, profile, file),
        join(root, profile, file),
      ]),
    ];
    const found = candidates.find((path) => existsSync(path));
    if (found) return found;
  }
  return undefined;
}

/**
 * Where the native GPUI theme files (`shenron.json`, `compose-m3-springs.json`) live:
 * `$SHENRON_THEME_DIR`, else `<rustRoot>/crates/shenron-theme/themes` when that crate exists.
 */
export function themeDir(): string | undefined {
  const override = envString(process.env, "SHENRON_THEME_DIR");
  if (override) return resolve(override);
  const crate = join(rustRoot(), "crates", "shenron-theme");
  return existsSync(crate) ? join(crate, "themes") : undefined;
}
