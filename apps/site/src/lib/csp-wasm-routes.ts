// SPDX-License-Identifier: Apache-2.0
/**
 * Route prefixes whose pages instantiate WebAssembly (shenron-engine, shenron-re, Gecko).
 * Only these get `'wasm-unsafe-eval'` in the `script-src` policy; every other route compiles no Wasm.
 */
export const WASM_ROUTE_PREFIXES = [
  "/admin/dashboard",
  "/admin/dbxv2",
  "/ask",
  "/canvas",
  "/studio",
  "/wiki/manga",
] as const;

export type CspRouteSources = {
  /** Rules that carry the Wasm policy: each prefix and everything below it. */
  wasm: string[];
  /** Rule that carries the policy without Wasm: every path outside the Wasm routes. */
  nonWasm: string;
};

/** Header rules match the incoming path, before any proxy rewrite. */
export function cspRouteSources(): CspRouteSources {
  const prefixes = WASM_ROUTE_PREFIXES.map((prefix) => prefix.slice(1)).join("|");
  return {
    wasm: WASM_ROUTE_PREFIXES.map((prefix) => `${prefix}/:path*`),
    nonWasm: `/:path((?!(?:${prefixes})(?:/|$)).*)`,
  };
}
