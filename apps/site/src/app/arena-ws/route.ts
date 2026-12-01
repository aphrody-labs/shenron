// SPDX-License-Identifier: Apache-2.0
import { env } from "@/lib/env";

const DEFAULT_API_ORIGIN = "https://api.dragonballfr.com";

function upstreamOrigin(): string {
  return (env.SHENRON_API_URL?.trim() || DEFAULT_API_ORIGIN).replace(/\/+$/, "");
}

/**
 * Transparently proxies `/arena-ws` (including Cloudflare Workers `Upgrade: websocket`)
 * from `dragonballfr.com/arena-ws` to the Rust 25 Hz `arena_ws.rs` backend on `n3`.
 */
export async function GET(request: Request): Promise<Response> {
  const incoming = new URL(request.url);
  const target = new URL(`/arena-ws${incoming.search}`, upstreamOrigin());
  const headers = new Headers(request.headers);
  headers.delete("host");
  try {
    return await fetch(target.toString(), {
      method: "GET",
      headers,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: "arena_ws_upstream_unreachable",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
