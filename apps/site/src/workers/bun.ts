// SPDX-License-Identifier: Apache-2.0
/**
 * Stands in for the `bun` module when `apps/site` is bundled for Cloudflare Workers
 * (`vite.config.ts` aliases `bun` here). Only the surface the site actually reaches at runtime is
 * implemented; everything else fails loudly instead of silently returning a wrong answer.
 *
 * Runtime class: `workers`. See `docs/decisions/0013-cloudflare-integral-vps-unique.md`.
 */
import { SQL } from "./bun-sql";

export { SQL };
export type { SqlClient, SqlOptions } from "./bun-sql";

/**
 * Valkey is not reachable from a Worker. `memory-rate-limit.ts` already treats an unavailable
 * backend as a documented state (`backend: "unavailable"`), so rejecting here keeps the rate
 * limiter fail-open rather than pretending a counter was stored.
 */
export class RedisClient {
  onclose: ((error: Error) => void) | null = null;

  constructor(_url?: string, _options?: Record<string, unknown>) {
    throw new Error("RedisClient is unavailable on Cloudflare Workers: use Workers Cache or KV");
  }

  connect(): Promise<void> {
    return Promise.reject(new Error("RedisClient is unavailable on Cloudflare Workers"));
  }

  send(_command: string, _args: string[]): Promise<unknown> {
    return Promise.reject(new Error("RedisClient is unavailable on Cloudflare Workers"));
  }
}

/** `Bun.gunzipSync` over the Workers `DecompressionStream`, kept synchronous-looking per call. */
export function gunzipSync(data: Uint8Array): Uint8Array {
  throw new Error(
    "gunzipSync is synchronous and has no Workers equivalent: use gunzip() (DecompressionStream)",
  );
}

/** Asynchronous gzip inflate available on Workers. */
export async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Response(data as BodyInit).body?.pipeThrough(new DecompressionStream("gzip"));
  if (!stream) throw new Error("gunzip: empty body");
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** `Bun.file` has no Workers equivalent: assets are served by the ASSETS binding or R2. */
export function file(_path: string): never {
  throw new Error(
    "Bun.file is unavailable on Cloudflare Workers: read assets through ASSETS or R2",
  );
}

/** `Bun.env` maps onto the Worker's environment variables. */
export const env: Record<string, string | undefined> = process.env as Record<
  string,
  string | undefined
>;

export default { SQL, RedisClient, gunzip, file, env };
