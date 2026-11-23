// SPDX-License-Identifier: Apache-2.0
/**
 * Unified Bun 1.4.5 front + backend server for `dragonballfr.com`.
 *
 * Serves in one origin:
 *   - Consolidated Backend API (`/api/v1/*`, `/api/openapi.json`, `/api/internal/bot/*`)
 *   - Local APIs (`/api/local/*`, `/v1/*`, `/api/studio/*`)
 *   - Shenron API Host (`/api/auth/*`, `/api/public/*`, `/mcp`, `/api/v1/chat*`, VFS)
 *   - Immutable assets (`/_next/static/*`, `public/`) straight from disk
 *   - Canonical Next.js standalone UI (`apps/site`) running on a private loopback port
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { AccountSessionResponse } from "@aphrody/shenron-api/contract";
import { resolveSiteUrl } from "@aphrody/shenron-config/public-urls";
import { ensureDatabaseSchema } from "@aphrody/shenron-db/migrate";

import { createBackendRouteTable } from "./api/backend-routes";
import { type BackendDataStore, createBackendDataStore } from "./api/data-store";
import { type Backend, startBackend } from "./backend";
import type { ServerPaths } from "./config";
import { type FrontHost, freePort, serveFront } from "./front";
import { localApi } from "./local-api";
import { startNextStandalone, stopStandaloneChild } from "./next-startup";
import { createStudioRuntime } from "./studio";

export interface SiteLayout {
  /** Standalone root (contains `apps/site/server.js` and traced `node_modules`). */
  root: string;
  /** `apps/site` inside the standalone root. */
  app: string;
  /** `.next-standalone` or `.next` directory (`static/`, manifests, `BUILD_ID`). */
  dist: string;
  /** Public directory served at `/`. */
  publicDir: string;
  buildId: string;
}

/** Find the standalone build: `SHENRON_SITE_DIR`, then `site/` beside the executable. */
export function locateSite(paths: ServerPaths, env: NodeJS.ProcessEnv = process.env): SiteLayout {
  const candidates = [
    env.SHENRON_SITE_DIR?.trim(),
    join(paths.exeDir, "site"),
    join(paths.exeDir, "..", "site", ".next-standalone", "standalone"),
  ].filter((value): value is string => Boolean(value));

  for (const candidate of candidates) {
    const root = resolve(candidate);
    const app = join(root, "apps", "site");
    if (!existsSync(join(app, "server.js"))) continue;
    const dist = [".next-standalone", ".next"]
      .map((dir) => join(app, dir))
      .find((dir) => existsSync(join(dir, "BUILD_ID")));
    if (!dist) continue;
    return {
      root,
      app,
      dist,
      publicDir: join(app, "public"),
      buildId: readFileSync(join(dist, "BUILD_ID"), "utf8").trim() || "unknown",
    };
  }

  throw new Error(
    `Shenron site build not found (looked in ${candidates.join(", ")}); set SHENRON_SITE_DIR or run just build-server`,
  );
}

/** Gracefully stop an optional sibling subprocess (`shenron-bot` or standalone Next). */
export const stopChildProcess = stopStandaloneChild;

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

/** Serve the unified Bun Backend API + Next.js standalone front app on `hostname:port`. */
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
  const nextPort = freePort();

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

  let ready = false;
  const front = serveFront({
    hostname: options.hostname,
    port: options.port,
    layout,
    local: api,
    routes,
    host: frontHost(backend),
    nextPort,
    ready: () => ready,
  });

  // The editor engine's agent searches the local corpus of this server.
  backend.koharu.setServerUrl(`http://127.0.0.1:${front.port}`);

  let next: ReturnType<typeof Bun.spawn>;
  try {
    next = await startNextStandalone(layout.app, nextPort, {
      ...backend.nextEnv,
      SHENRON_HOST_URL: `http://127.0.0.1:${front.port}`,
    });
  } catch (error) {
    await Promise.allSettled([front.stop(true), backend.stop(), store.close(), studio.stop()]);
    throw error;
  }

  ready = true;
  const exited = next.exited.then((code) => {
    ready = false;
    return code;
  });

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
          stopStandaloneChild(next),
          front.stop(true),
          backend.stop(),
          store.close(),
          studio.stop(),
        ]);
        const errors = results.flatMap((result) =>
          result.status === "rejected" ? [result.reason] : [],
        );
        if (errors.length) throw new AggregateError(errors, "Shenron site shutdown failed");
      })());
    },
  };
}

/** Names of the top-level entries of the standalone root (diagnostics). */
export function describeSite(layout: SiteLayout): string[] {
  return readdirSync(layout.root);
}
