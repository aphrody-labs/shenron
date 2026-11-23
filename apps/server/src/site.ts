// SPDX-License-Identifier: Apache-2.0
/**
 * Autonomous Bun 1.4.5 front + backend server for `dragonballfr.com`.
 *
 * Serves in a single process with zero Next.js child process:
 *   - Local APIs (`/api/local/*`, `/v1/*`, `/api/studio/*`)
 *   - Consolidated Backend API (`/api/v1/*`, `/api/openapi.json`, `/api/internal/bot/*`)
 *   - Shenron API Host (`/api/auth/*`, `/api/public/*`, `/mcp`, `/api/v1/chat*`, VFS)
 *   - Static assets from `public/` (self-hosted fonts, WebAssembly)
 *   - Real-time CDN frame-driven Bun SSR Living UI (`/`, `/fr`, `/en`, `/ja`, `/tv`, `/wiki/*`, `/games`, `/admin`)
 */
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { AccountSessionResponse } from "@aphrody/shenron-api/contract";
import { resolveSiteUrl } from "@aphrody/shenron-config/public-urls";
import { ensureDatabaseSchema } from "@aphrody/shenron-db/migrate";

import { createBackendRouteTable } from "./api/backend-routes";
import { type BackendDataStore, createBackendDataStore } from "./api/data-store";
import { type Backend, startBackend } from "./backend";
import type { ServerPaths } from "./config";
import { type FrontHost, serveFront } from "./front";
import { localApi } from "./local-api";
import { createSsrHandler } from "./ssr/render";
import { createStudioRuntime } from "./studio";
import { VERSION } from "./version";

export interface SiteLayout {
  /** Root directory containing static assets (`public/`). */
  root: string;
  /** Public directory served from disk at `/`. */
  publicDir: string;
  buildId: string;
}

/**
 * Locate the static public directory (`SHENRON_PUBLIC_DIR`, `SHENRON_SITE_DIR/public`,
 * `public/` beside the executable, or the monorepo `apps/site/public` during development).
 * Never requires a Next.js build: falls back cleanly to `paths.data`.
 */
export function locateSite(paths: ServerPaths, env: NodeJS.ProcessEnv = process.env): SiteLayout {
  const candidates = [
    env.SHENRON_PUBLIC_DIR?.trim(),
    env.SHENRON_SITE_DIR?.trim() ? join(env.SHENRON_SITE_DIR.trim(), "public") : undefined,
    join(paths.exeDir, "public"),
    join(paths.exeDir, "..", "site", "public"),
  ].filter((value): value is string => Boolean(value));

  for (const candidate of candidates) {
    const publicDir = resolve(candidate);
    if (existsSync(publicDir)) {
      return {
        root: resolve(publicDir, ".."),
        publicDir,
        buildId: `bun-ssr-${VERSION}`,
      };
    }
  }
  return {
    root: paths.home,
    publicDir: paths.data,
    buildId: `bun-ssr-${VERSION}`,
  };
}

type ChildProcess = Pick<Bun.Subprocess, "exitCode" | "signalCode" | "exited" | "kill">;

/** Gracefully stop an optional sibling subprocess (`shenron-bot`), escalating to SIGKILL after grace period. */
export async function stopChildProcess(child: ChildProcess, graceMs = 3_000): Promise<void> {
  const terminated = () => child.exitCode !== null || child.signalCode !== null;
  if (terminated()) {
    await child.exited;
    return;
  }
  child.kill("SIGTERM");
  const force = setTimeout(() => {
    if (!terminated()) child.kill("SIGKILL");
  }, graceMs);
  try {
    await child.exited;
  } finally {
    clearTimeout(force);
  }
}

export interface RunningSite {
  url: string;
  port: number;
  layout: SiteLayout;
  store: BackendDataStore;
  exited: Promise<number>;
  stop(): Promise<void>;
}

/** The host as the front sees it: `/mcp` is unclaimed once the MCP sidecar is down. */
export function frontHost(backend: Backend): FrontHost | null {
  const host = backend.host;
  if (!host) return null;
  return {
    handles: (pathname) =>
      (pathname === "/mcp" || pathname.startsWith("/mcp/")) && !backend.mcpRouted()
        ? false
        : host.handles(pathname),
    fetch: (request, server) => host.fetch(request, server),
    websocket: host.websocket,
  };
}

/** Serve the autonomous Bun Backend API + SSR Living UI on `hostname:port` (port 0 picks a free one). */
export async function serveSite(
  paths: ServerPaths,
  options: {
    hostname: string;
    port: number;
    startedAt: number;
    payloadDir?: string;
    store?: BackendDataStore;
  },
): Promise<RunningSite> {
  const layout = locateSite(paths);
  if (
    !options.store &&
    process.env.DATABASE_URL?.trim() &&
    process.env.SHENRON_AUTO_MIGRATE !== "0"
  ) {
    try {
      const migrated = await ensureDatabaseSchema({
        env: process.env,
        log: (msg) => console.log(JSON.stringify({ event: "shenron.db.migrate", message: msg })),
      });
      if (!migrated.ok) {
        console.warn(
          JSON.stringify({ event: "shenron.db.migrate_partial", failed: migrated.failed }),
        );
      }
    } catch (error) {
      console.warn(
        JSON.stringify({ event: "shenron.db.migrate_error", error: String(error) }),
      );
    }
  }
  const backend = await startBackend(paths, process.env, { payloadDir: options.payloadDir });
  const store = options.store ?? createBackendDataStore(process.env);
  const studio = createStudioRuntime({
    binary: process.env.SHENRON_STUDIO_SDK_BIN,
    home: process.env.SHENRON_STUDIO_HOME,
    origin: resolveSiteUrl(process.env),
  });
  const base = localApi(
    paths,
    () => ({ site: true, buildId: layout.buildId, groups: backend.groups() }),
    process.env,
    undefined,
    backend.koharu,
    backend.chatModel,
  );
  // `/api/local/agent-home*` and `/api/studio/*` before the other local APIs.
  const api: typeof base = async (request, url, isReady, peer) => {
    if (url.pathname.startsWith("/api/studio/")) {
      const auth = new Request(new URL("/api/v1/account/session", url).href, {
        headers: {
          cookie: request.headers.get("cookie") ?? "",
          authorization: request.headers.get("authorization") ?? "",
        },
        signal: request.signal,
      });
      const response = await backend.host?.api.fetch(auth);
      const parsed = AccountSessionResponse.safeParse(
        response?.ok ? await response.json().catch(() => null) : null,
      );
      const account = parsed.success ? parsed.data : null;
      return studio.handle(request, account?.sessionUserId ?? null);
    }
    return (
      (await backend.agentHomes?.handle(request, url, peer)) ?? base(request, url, isReady, peer)
    );
  };

  const routes = createBackendRouteTable({ store, env: process.env });
  const ssr = createSsrHandler(store, { publicOrigin: resolveSiteUrl(process.env) });

  let ready = true;
  let resolveExited!: (code: number) => void;
  const exited = new Promise<number>((res) => {
    resolveExited = res;
  });

  const front = serveFront({
    hostname: options.hostname,
    port: options.port,
    layout,
    local: api,
    routes,
    host: frontHost(backend),
    ssr,
    ready: () => ready,
  });

  // The editor engine's agent searches the local corpus of this server.
  backend.koharu.setServerUrl(`http://127.0.0.1:${front.port}`);

  let stopping: Promise<void> | undefined;
  const url = `http://${options.hostname === "0.0.0.0" ? "127.0.0.1" : options.hostname}:${front.port}`;
  const groups = backend.groups();
  console.error(
    JSON.stringify({
      event: "shenron.site.ready",
      url,
      buildId: layout.buildId,
      groups: Object.keys(groups).filter((name) => groups[name as keyof typeof groups].available),
      startupMs: Math.round(performance.now() - options.startedAt),
    }),
  );

  return {
    url,
    port: front.port ?? options.port,
    layout,
    store,
    exited,
    stop: () => {
      ready = false;
      return (stopping ??= (async () => {
        const results = await Promise.allSettled([
          front.stop(true),
          backend.stop(),
          store.close(),
          studio.stop(),
        ]);
        resolveExited(0);
        const errors = results.flatMap((result) =>
          result.status === "rejected" ? [result.reason] : [],
        );
        if (errors.length) throw new AggregateError(errors, "Shenron site shutdown failed");
      })());
    },
  };
}

/** Names of the top-level entries of the public asset root (diagnostics). */
export function describeSite(layout: SiteLayout): string[] {
  return existsSync(layout.root) ? readdirSync(layout.root) : [];
}
