// SPDX-License-Identifier: Apache-2.0
/**
 * The front `Bun.serve` of `shenron-server`: one autonomous origin powered by Bun 1.4.5's
 * native radix router (`routes`), `fetch`, `websocket`, and `error` handlers.
 *
 * Zero Next.js child process, zero `/_next/static` dependency.
 *
 * Routing priority:
 *   1. Native `Bun.serve({ routes })` radix table:
 *      `/api/v1/health`, `/api/openapi.json`, `/api/v1/csrf`, `/api/v1/theme`,
 *      `/api/v1/frames/live`, `/api/v1/episodes`, `/api/v1/episodes/:slugOrId`,
 *      `/api/v1/{movies,sagas,games,characters,timeline,search}`, `/api/internal/bot/*`
 *   2. `fetch` fallback (first match wins):
 *      a. `/api/local/*`, `/v1/*`, `/api/studio/*`  local APIs & OpenAI gateway
 *      b. Optional imperative `backendRoutes` hook
 *      c. `/api/auth/*`, remaining `/api/v1/*`, `/api/public/*`, `/mcp`, `/.well-known/*`
 *         (Shenron API host)
 *      d. Static files from `public/` (self-hosted fonts, WebAssembly)
 *      e. `/assets/*` (VFS assets via host)
 *      f. Native Bun SSR HTML5 Living UI renderer
 */
import type { ServerWebSocket, WebSocketHandler } from "bun";
import { existsSync, statSync } from "node:fs";
import { join, normalize, sep } from "node:path";
import { problemJson } from "@aphrody/shenron-api/http";
import type { ChatSocketData } from "@aphrody/shenron-api/server";

import type { BackendRouteHandler, BackendRouteTable } from "./api/backend-routes";
import { requestId } from "./api/bun-http";
import type { LocalApi } from "./local-api";
import type { SsrHandler } from "./ssr/render";
import { releaseId } from "./version";

/** Idle timeout of the front server, in seconds (Bun's maximum is 255). */
export const FRONT_IDLE_TIMEOUT_S = 120;

/** The part of the Shenron API host (`@aphrody/shenron-api/host`) the front server uses. */
export interface FrontHost {
  handles(pathname: string): boolean;
  fetch(request: Request, server: Bun.Server<ChatSocketData>): Promise<Response>;
  websocket: WebSocketHandler<ChatSocketData>;
}

export interface FrontOptions {
  hostname: string;
  /** 0 picks a free port. */
  port: number;
  /** Public directory served from disk at `/` (fonts, wasm, static files). */
  layout: { publicDir: string };
  local: LocalApi;
  /** Native `Bun.serve({ routes })` radix route table (preferred). */
  routes?: BackendRouteTable;
  /** Optional imperative fallback route handler. */
  backendRoutes?: BackendRouteHandler | null;
  /** `null` when the API host could not be created. */
  host: FrontHost | null;
  /** Native Bun SSR handler (or custom fallback handler in tests). */
  ssr?: SsrHandler | null;
  /** Whether the server is ready to render SSR pages (defaults to `true`). */
  ready?: () => boolean;
  idleTimeout?: number;
}

/** Resolve `pathname` under `base`, refusing traversal. */
function inside(base: string, pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const target = normalize(join(base, decoded));
  return target === base || target.startsWith(base + sep) ? target : null;
}

/** WebAssembly (canvas / games) must be `application/wasm` for streaming compilation. */
function assetHeaders(file: string, cacheControl: string): Record<string, string> {
  if (file.endsWith(".wasm")) {
    return { "cache-control": cacheControl, "content-type": "application/wasm" };
  }
  if (file.endsWith(".woff2")) {
    return {
      "cache-control": "public, max-age=31536000, immutable",
      "content-type": "font/woff2",
      "access-control-allow-origin": "*",
    };
  }
  return { "cache-control": cacheControl };
}

export async function staticAsset(
  layout: FrontOptions["layout"],
  pathname: string,
): Promise<Response | null> {
  if (pathname === "/" || pathname.startsWith("/api/")) return null;
  const file = inside(layout.publicDir, pathname);
  if (file && existsSync(file) && statSync(file).isFile()) {
    return new Response(Bun.file(file), {
      headers: assetHeaders(file, "public, max-age=86400"),
    });
  }
  return null;
}

const under = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/** API paths the Shenron API host answers. */
export function hostClaims(host: FrontHost, pathname: string): boolean {
  if (under(pathname, "/api/v1")) return true;
  if (under(pathname, "/api/auth")) return host.handles(pathname);
  if (pathname.startsWith("/api/public/") || under(pathname, "/mcp")) return host.handles(pathname);
  if (pathname.startsWith("/.well-known/")) return host.handles(pathname);
  return false;
}

/** IPv4-mapped IPv6 form of a socket address (`::ffff:127.0.0.1` reported by dual-stack listeners). */
function plainAddress(address: string): string {
  return address.startsWith("::ffff:") ? address.slice(7) : address;
}

/**
 * Trust boundary: replace caller-supplied IP headers with the real socket peer address.
 */
export function withPeerAddress(request: Request, peer?: string): Request {
  const headers = new Headers(request.headers);
  headers.delete("x-real-ip");
  headers.delete("x-forwarded-for");
  if (peer) headers.set("x-real-ip", plainAddress(peer));
  return new Request(request, { headers });
}

export function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response(null) });
  const port = probe.port ?? 0;
  void probe.stop(true);
  if (!port) throw new Error("no free loopback port");
  return port;
}

/** Page shown while the server initializes: HTML navigations reload themselves, other requests retry. */
const STARTING_PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="refresh" content="1"><title>Shenron</title><style>html,body{height:100%;margin:0;display:grid;place-items:center;background:#121317;color:#f8f9fc;font-family:system-ui,sans-serif}.s{width:40px;height:40px;border:4px solid #ffffff33;border-top-color:#edc760;border-radius:50%;animation:r 1s linear infinite}@keyframes r{to{transform:rotate(1turn)}}</style></head><body><div class="s" role="progressbar" aria-busy="true"></div></body></html>`;

export function startingResponse(request: Request): Response {
  const headers = { "retry-after": "1", "cache-control": "no-store", "x-request-id": requestId() };
  if (request.method === "GET" && (request.headers.get("accept") ?? "").includes("text/html"))
    return new Response(STARTING_PAGE, {
      status: 503,
      headers: { ...headers, "content-type": "text/html; charset=utf-8" },
    });
  return new Response("Shenron démarre…", { status: 503, headers });
}

/** No API host: a socket can still open on another path, it is closed at once. */
const NO_WEBSOCKET: WebSocketHandler<ChatSocketData> = {
  message(ws: ServerWebSocket<ChatSocketData>) {
    ws.close(1011, "API unavailable");
  },
};

export function serveFront(o: FrontOptions): Bun.Server<ChatSocketData> {
  const host = o.host;
  const isReady = o.ready ?? (() => true);
  return Bun.serve<ChatSocketData>({
    hostname: o.hostname,
    port: o.port,
    development: false,
    idleTimeout: o.idleTimeout ?? FRONT_IDLE_TIMEOUT_S,
    routes: o.routes,
    websocket: host?.websocket ?? NO_WEBSOCKET,
    error(err) {
      return problemJson(500, "Internal Server Error", {
        code: "internal_error",
        detail: err instanceof Error ? err.message : "Unhandled server error",
        headers: { "X-Request-Id": requestId() },
      });
    },
    async fetch(request, server) {
      const url = new URL(request.url);
      const peer = server.requestIP(request)?.address;
      const ready = isReady();

      const local = await o.local(request, url, ready, peer);
      if (local) return local;

      if (o.backendRoutes) {
        const backendResponse = await o.backendRoutes(request, url);
        if (backendResponse) return backendResponse;
      }

      // The host returns no response once it has upgraded the chat WebSocket.
      if (host && hostClaims(host, url.pathname))
        return host.fetch(
          under(url.pathname, "/api/auth") ? withPeerAddress(request, peer) : request,
          server,
        );

      const asset = await staticAsset(o.layout, url.pathname);
      if (asset) return asset;

      if (host && url.pathname.startsWith("/assets/") && host.handles(url.pathname))
        return host.fetch(request, server);

      if (!ready) return startingResponse(request);

      if (o.ssr) {
        const response = await o.ssr(withPeerAddress(request, peer), url);
        const release = releaseId();
        const needsRelease =
          Boolean(release) &&
          (response.headers.get("content-type") ?? "").startsWith("text/html") &&
          !response.headers.has("x-shenron-release");
        const needsReqId = !response.headers.has("x-request-id");
        if (needsRelease || needsReqId) {
          const headers = new Headers(response.headers);
          if (needsRelease && release) headers.set("x-shenron-release", release);
          if (needsReqId) headers.set("x-request-id", requestId());
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        }
        return response;
      }

      return new Response("Not Found", {
        status: 404,
        headers: { "X-Request-Id": requestId() },
      });
    },
  });
}
