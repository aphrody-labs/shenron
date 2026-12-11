// SPDX-License-Identifier: Apache-2.0
/**
 * `@aphrody/shenron-api/elysia` — Elysia 1.4 + `@elysiajs/openapi` 3.1 + Bun 1.4.5+ server adapter
 * over the Shenron API contract (`createShenronApi`).
 *
 * Combines:
 * - Native Bun 1.4.5+ `Bun.serve` static buffered OpenAPI route (auto ETag + 304) and SSE timeout handling
 * - Elysia 1.4 Standard Schema (Zod v4) route composition
 * - `@elysiajs/openapi` Scalar documentation UI at `/openapi` and OpenAPI 3.1 JSON at `/openapi/json`
 * - Zero-drift delegation of every contract endpoint to `createShenronApi`
 *
 * Runtime class: `bun`.
 */
import { Elysia } from "elysia";
import { openapi } from "@elysiajs/openapi";
import * as z from "zod";
import { createShenronApi, type ShenronApi, type ShenronApiPorts } from "./index";

export type ShenronApiBaseOptions = Parameters<typeof createShenronApi>[1];

export interface ShenronElysiaOptions extends ShenronApiBaseOptions {
  /** Path for the Scalar OpenAPI UI (default `/openapi`). Set `null` to disable UI. */
  docsPath?: string | null;
  /** Path for the OpenAPI JSON spec (default `/openapi/json`). */
  specPath?: string;
}

export interface ShenronElysiaServer {
  app: ReturnType<typeof buildElysiaApp>;
  api: ShenronApi;
  /** Native Bun 1.4.5+ `Bun.serve` route table with static buffered OpenAPI response. */
  bunRoutes: Record<string, unknown>;
  /** Start a Bun 1.4.5+ HTTP/WebSocket server using Elysia + native Shenron routes. */
  serve: (options?: {
    hostname?: string;
    port?: number;
    idleTimeout?: number;
  }) => ReturnType<typeof Bun.serve>;
  fetch: (request: Request) => Promise<Response>;
}

function buildElysiaApp(api: ShenronApi, options: ShenronElysiaOptions) {
  const openApiDoc = api.openApiDocument() as {
    info?: { title?: string; version?: string; description?: string };
    servers?: { url: string; description?: string }[];
  };

  const app = new Elysia({ name: `shenron-api:${options.service}` });

  if (options.docsPath !== null) {
    app.use(
      openapi({
        path: options.docsPath ?? "/openapi",
        specPath: options.specPath ?? "/openapi/json",
        provider: "scalar",
        openapiVersion: "3.1.2",
        mapJsonSchema: { zod: z.toJSONSchema },
        documentation: {
          info: {
            title: openApiDoc.info?.title ?? "Shenron API",
            version: openApiDoc.info?.version ?? "2.0.0",
            description: openApiDoc.info?.description,
          },
          servers: openApiDoc.servers ?? [
            { url: "https://dragonballfr.com", description: "Public site & edge API" },
            { url: "https://api.dragonballfr.com", description: "Native Rust API & MCP" },
          ],
        },
        exclude: { methods: ["options"], staticFile: true },
      }),
    );
  }

  // Canonical OpenAPI 3.1 contract document (matches `packages/api/openapi/public.json`).
  app.get("/api/openapi.json", () =>
    Response.json(api.openApiDocument(), {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        "Access-Control-Allow-Origin": "*",
      },
    }),
  );

  // Delegate every Shenron contract path to the native validated router without drift.
  app.all("/api/*", ({ request }) => api.fetch(request));
  app.all("/health", ({ request }) => api.fetch(request));
  app.all("/.well-known/*", ({ request }) => api.fetch(request));

  return app;
}

export function createShenronElysiaServer(
  ports: ShenronApiPorts,
  options: ShenronElysiaOptions,
): ShenronElysiaServer {
  const api = createShenronApi(ports, options);
  const app = buildElysiaApp(api, options);

  // Bun 1.4.5+ static buffered route for OpenAPI JSON: zero serialization overhead + automatic ETag/304.
  const openApiBytes = new TextEncoder().encode(JSON.stringify(api.openApiDocument()));
  const bunRoutes: Record<string, unknown> = {
    ...api.routes,
    "/api/public/openapi.json": new Response(openApiBytes, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        "Access-Control-Allow-Origin": "*",
      },
    }),
  };

  return {
    app,
    api,
    bunRoutes,
    fetch: (request: Request) => Promise.resolve(app.handle(request)),
    serve: (serveOpts = {}) =>
      Bun.serve({
        hostname: serveOpts.hostname ?? "127.0.0.1",
        port: serveOpts.port ?? 0,
        idleTimeout: serveOpts.idleTimeout ?? 30,
        routes: bunRoutes as Parameters<typeof Bun.serve>[0]["routes"],
        websocket: api.websocket,
        fetch(request, server) {
          if (api.handles(new URL(request.url).pathname)) {
            return api.fetch(request, server);
          }
          return app.handle(request);
        },
      }),
  };
}

export type ShenronElysiaApp = ReturnType<typeof createShenronElysiaServer>["app"];
