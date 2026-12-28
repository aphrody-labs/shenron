// SPDX-License-Identifier: Apache-2.0
/**
 * Cloudflare Worker entrypoint for `docs.dragonballfr.com`.
 * Serves static multilingual HTML/CSS/JS/fonts from Workers Static Assets, exposes `/openapi.json`,
 * `/llms.txt`, `/sitemap.xml`, and `/health`, and cleanly redirects legacy unprefixed paths
 * (`/api/`, `/client/`, `/corpus/`, etc.) to the caller's negotiated locale (`/fr/`, `/en/`, `/ja/`).
 */
import { normalizeDocsLocale } from "../src/i18n";

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
};

const PUBLIC_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
};

const LEGACY_PREFIXES = [
  "/quickstart",
  "/authentication",
  "/architecture",
  "/api",
  "/client",
  "/plugins",
  "/server",
  "/corpus",
];

function isLegacyUnprefixedPath(pathname: string): boolean {
  return LEGACY_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (
      request.method === "OPTIONS" &&
      (url.pathname === "/health" ||
        url.pathname === "/openapi.json" ||
        url.pathname === "/llms.txt" ||
        url.pathname === "/robots.txt")
    ) {
      return new Response(null, {
        status: 204,
        headers: { ...PUBLIC_CORS_HEADERS, ...SECURITY_HEADERS },
      });
    }

    if (url.pathname === "/health") {
      return Response.json(
        { ok: true, service: "shenron-docs", host: url.hostname, locales: ["fr", "en", "ja"] },
        {
          headers: {
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
            ...PUBLIC_CORS_HEADERS,
            ...SECURITY_HEADERS,
          },
        },
      );
    }

    if (url.pathname === "/openapi.json") {
      const asset = await env.ASSETS.fetch(new Request(new URL("/openapi.json", url.origin)));
      const headers = new Headers(asset.headers);
      headers.set("Content-Type", "application/json; charset=utf-8");
      for (const [k, v] of Object.entries(PUBLIC_CORS_HEADERS)) headers.set(k, v);
      headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=3600");
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
      return new Response(asset.body, { status: asset.status, headers });
    }

    if (url.pathname === "/llms.txt" || url.pathname === "/robots.txt") {
      const asset = await env.ASSETS.fetch(new Request(new URL(url.pathname, url.origin)));
      const headers = new Headers(asset.headers);
      headers.set("Content-Type", "text/plain; charset=utf-8");
      for (const [k, v] of Object.entries(PUBLIC_CORS_HEADERS)) headers.set(k, v);
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
      return new Response(asset.body, { status: asset.status, headers });
    }

    if (isLegacyUnprefixedPath(url.pathname)) {
      const locale = normalizeDocsLocale(request.headers.get("accept-language"));
      const normalizedPath = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
      const target = new URL(`/${locale}${normalizedPath}${url.search}`, url.origin);
      return new Response(null, {
        status: 302,
        headers: {
          Location: target.toString(),
          Vary: "Accept-Language",
          ...SECURITY_HEADERS,
        },
      });
    }

    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  },
};
