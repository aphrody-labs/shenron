// SPDX-License-Identifier: Apache-2.0
/**
 * Cloudflare Worker entrypoint for `docs.dragonballfr.com` (modeled on `cloudflare/cloudflare-docs`).
 * Serves static HTML/CSS/MDX-compiled pages from Workers Static Assets and exposes `/openapi.json`
 * and `/health` with explicit security and caching headers.
 */

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json(
        { ok: true, service: "shenron-docs", host: url.hostname },
        { headers: { "Cache-Control": "no-store", ...SECURITY_HEADERS } },
      );
    }

    if (url.pathname === "/openapi.json") {
      const asset = await env.ASSETS.fetch(new Request(new URL("/openapi.json", url.origin)));
      const headers = new Headers(asset.headers);
      headers.set("Content-Type", "application/json; charset=utf-8");
      headers.set("Access-Control-Allow-Origin", "*");
      headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=3600");
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
      return new Response(asset.body, { status: asset.status, headers });
    }

    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  },
};
