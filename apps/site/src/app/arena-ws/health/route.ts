// SPDX-License-Identifier: Apache-2.0
import { env } from "@/lib/env";

const DEFAULT_API_ORIGIN = "https://api.dragonballfr.com";

function upstreamOrigin(): string {
  return (env.SHENRON_API_URL?.trim() || DEFAULT_API_ORIGIN).replace(/\/+$/, "");
}

/**
 * Proxies `GET /arena-ws/health` on the apex site Worker (`dragonballfr.com`)
 * directly to the live Rust 25 Hz Arena WebSocket backend on `n3` (`api.dragonballfr.com`).
 */
export async function GET(): Promise<Response> {
  const upstream = `${upstreamOrigin()}/arena-ws/health`;
  try {
    const res = await fetch(upstream, {
      method: "GET",
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    const body = await res.text();
    return new Response(body, {
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") ?? "application/json; charset=utf-8",
        "cache-control": "no-store",
        "access-control-allow-origin": "*",
      },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: "arena_upstream_unreachable",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
