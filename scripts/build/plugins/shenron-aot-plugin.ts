// SPDX-License-Identifier: Apache-2.0
/**
 * Native Bun bundler plugin (`BunPlugin`) for Shenron AOT and bytecode builds (Bun 1.4.5).
 *
 * Enforces ADR 0010 module boundaries at resolve time and injects the compile-time virtual
 * module `shenron:build-meta` without any runtime filesystem reads.
 */
import type { BunPlugin } from "bun";
import type { CompileMode } from "../compile-mode";

export const SHENRON_AOT_PLUGIN_NAME = "shenron-aot-plugin";
export const BUILD_META_SPECIFIER = "shenron:build-meta";
export const BUILD_META_NAMESPACE = "shenron-build-meta";

export type ShenronBuildTarget = "server" | "bot" | "site";

export interface ShenronBuildMeta {
  readonly version: string;
  readonly sha: string;
  readonly mode: CompileMode;
  readonly target: ShenronBuildTarget;
  readonly builtAt: string;
}

export interface ShenronAotPluginOptions {
  target: ShenronBuildTarget;
  mode?: CompileMode;
  version?: string;
  sha?: string;
  builtAt?: string;
}

const GLOBAL_FORBIDDEN_PACKAGES = ["next", "postgres", "ioredis"] as const;
const GLOBAL_FORBIDDEN_SCOPES = ["@next"] as const;
const NON_SERVER_FORBIDDEN_PACKAGES = ["@aphrody/shenron-db", "drizzle-orm"] as const;

const BOUNDARY_GUARD_FILTER =
  /^(?:next(?:\/.*)?|@next(?:\/.*)?|postgres(?:\/.*)?|ioredis(?:\/.*)?|@aphrody\/shenron-db(?:\/.*)?|drizzle-orm(?:\/.*)?)$/;
const BUILD_META_FILTER = /^shenron:build-meta$/;

function matchesPackage(specifier: string, pkg: string): boolean {
  return specifier === pkg || specifier.startsWith(`${pkg}/`);
}

/**
 * Returns the boundary violation reason when `specifier` is forbidden for `target`,
 * or `null` when resolution may proceed normally.
 */
export function forbiddenImportReason(
  specifier: string,
  target: ShenronBuildTarget,
): string | null {
  const clean = specifier.trim();
  if (!clean) return null;

  for (const pkg of GLOBAL_FORBIDDEN_PACKAGES) {
    if (matchesPackage(clean, pkg)) {
      return `[${SHENRON_AOT_PLUGIN_NAME}] forbidden import "${clean}" in target "${target}" (retired dependency; ADR 0010)`;
    }
  }
  for (const scope of GLOBAL_FORBIDDEN_SCOPES) {
    if (matchesPackage(clean, scope)) {
      return `[${SHENRON_AOT_PLUGIN_NAME}] forbidden import "${clean}" in target "${target}" (retired dependency; ADR 0010)`;
    }
  }

  if (target !== "server") {
    for (const pkg of NON_SERVER_FORBIDDEN_PACKAGES) {
      if (matchesPackage(clean, pkg)) {
        return `[${SHENRON_AOT_PLUGIN_NAME}] forbidden database import "${clean}" in target "${target}" (only "server" may access the database; ADR 0010)`;
      }
    }
  }

  return null;
}

/** Resolve deterministic compile-time metadata for the `shenron:build-meta` virtual module. */
export function createBuildMeta(
  options: ShenronAotPluginOptions,
  env: Record<string, string | undefined> = process.env,
): ShenronBuildMeta {
  const version = options.version?.trim() || env.SHENRON_VERSION?.trim() || "0.0.0";
  const sha =
    options.sha?.trim() || env.SHENRON_RELEASE?.trim() || env.SHENRON_REVISION?.trim() || "dev";
  const builtAt = options.builtAt?.trim() || new Date().toISOString();
  return Object.freeze({
    version,
    sha,
    mode: options.mode ?? "bytecode",
    target: options.target,
    builtAt,
  });
}

/** Render pure ESM source for `shenron:build-meta` with zero runtime `fs` reads. */
export function renderBuildMetaModule(meta: ShenronBuildMeta): string {
  return [
    `export const version = ${JSON.stringify(meta.version)};`,
    `export const sha = ${JSON.stringify(meta.sha)};`,
    `export const mode = ${JSON.stringify(meta.mode)};`,
    `export const target = ${JSON.stringify(meta.target)};`,
    `export const builtAt = ${JSON.stringify(meta.builtAt)};`,
    "export const buildMeta = Object.freeze({ version, sha, mode, target, builtAt });",
    "export default buildMeta;",
    "",
  ].join("\n");
}

/**
 * Create the native `BunPlugin` enforcing Shenron's target boundaries and providing the
 * compile-time `shenron:build-meta` virtual module.
 */
export function shenronAotPlugin(options: ShenronAotPluginOptions): BunPlugin {
  const meta = createBuildMeta(options);
  const renderedMeta = renderBuildMetaModule(meta);

  return {
    name: SHENRON_AOT_PLUGIN_NAME,
    setup(build) {
      build.onResolve({ filter: BUILD_META_FILTER }, () => ({
        path: BUILD_META_SPECIFIER,
        namespace: BUILD_META_NAMESPACE,
      }));

      build.onLoad({ filter: /.*/, namespace: BUILD_META_NAMESPACE }, () => ({
        contents: renderedMeta,
        loader: "js",
      }));

      build.onResolve({ filter: BOUNDARY_GUARD_FILTER }, (args) => {
        const reason = forbiddenImportReason(args.path, options.target);
        if (!reason) return undefined;
        const origin = args.importer ? ` (imported from ${args.importer})` : "";
        throw new Error(`${reason}${origin}`);
      });
    },
  };
}
