// SPDX-License-Identifier: Apache-2.0
/**
 * Minimal declaration of the one Workers module the site imports.
 *
 * The full `@cloudflare/workers-types` globals cannot be added to this project: they redefine
 * `Response`, `fetch`, `WebSocket` and friends, which collide with the DOM and Bun libs the rest of
 * `apps/site` is checked against (202 conflicts measured). Only the binding accessor is needed, so
 * only the binding accessor is declared.
 */
declare module "cloudflare:workers" {
  /** Bindings declared in `cloudflare.config.ts`, available at module scope inside the Worker. */
  export const env: Record<string, unknown>;
}
