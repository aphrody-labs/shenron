import { afterEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

mock.module("server-only", () => ({}));
let isAdmin = true;
mock.module("@/lib/session", () => ({ isCurrentUserAdmin: async () => isAdmin }));
mock.module("@/lib/api-token", () => ({
  hasValidApiToken: (req: Request) =>
    req.headers.get("authorization") === "Bearer test-admin-token",
}));
mock.module("@/lib/config", () => ({
  API_URL: "http://api.test",
  CDN_ORIGIN: "http://cdn.test",
  DOCS_ORIGIN: "http://docs.test",
  botApiBaseUrl: () => "http://api.test",
}));
mock.module("@/lib/env", () => ({
  env: { SHENRON_ADMIN_TOKEN: "test-admin-token", SHENRON_HOST_URL: "http://api.test" },
}));

const originalFetch = globalThis.fetch;
globalThis.fetch = mock(async (input: string | URL | Request) => {
  const url = String(input);
  if (url.endsWith("/api/v1/health")) {
    return Response.json({
      ok: true,
      status: "ok",
      service: "shenron-api",
      version: "1.4.6",
      runtime: "rust",
      database: { configured: true, connected: true, latencyMs: 1 },
      cache: { backend: "redis-8", connected: true, memoryEntries: 13 },
    });
  }
  if (url.endsWith("/api/bots")) {
    return Response.json({
      bots: [
        {
          id: "shenron-bot",
          name: "Shenron",
          status: "online",
          runtime: "bun-gateway-rust-api",
          users: 8675,
        },
      ],
      total: 1,
    });
  }
  if (url.endsWith("/api/local/health")) {
    return Response.json({ ok: true, corpusDocs: 2, groups: { mcp: true } });
  }
  if (url === "http://docs.test/health") {
    return Response.json({ ok: true, service: "shenron-docs" });
  }
  if (url === "http://cdn.test/health") {
    return new Response("cdn ok\n", { status: 200 });
  }
  if (url.endsWith("/arena-ws/health")) {
    return Response.json({ ok: true, players: 0, rooms: 0, runtime: "rust" });
  }
  return new Response("not found", { status: 404 });
}) as unknown as typeof fetch;

const { GET } = await import("../src/app/api/admin/dashboard-live/route");

afterEach(() => {
  isAdmin = true;
});

describe("sondes live du dashboard admin", () => {
  test("mesure les 8 services actifs de production dans un instantané non caché", async () => {
    const response = await GET(new NextRequest("http://test/api/admin/dashboard-live?fresh=1"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");

    const body = await response.json();
    expect(body.services.map((service: { id: string }) => service.id)).toEqual([
      "api",
      "database",
      "redis",
      "bot",
      "mcp",
      "docs",
      "cdn",
      "arena",
    ]);
    expect(
      body.services.every(
        (service: { state: string; latencyMs: unknown }) =>
          service.state === "ok" && typeof service.latencyMs === "number",
      ),
    ).toBe(true);
    expect(body.runtime).toEqual({
      runtime: "rust",
      version: "1.4.6",
      cacheBackend: "redis-8",
      cacheEntries: 13,
      corpusDocs: 2,
    });
    expect(typeof body.sampledAt).toBe("string");
  });

  test("sert les requêtes suivantes depuis le cache in-memory dans la fenêtre de TTL", async () => {
    const res1 = await GET(new NextRequest("http://test/api/admin/dashboard-live"));
    const body1 = await res1.json();

    const res2 = await GET(new NextRequest("http://test/api/admin/dashboard-live"));
    const body2 = await res2.json();

    expect(body2.sampledAt).toBe(body1.sampledAt);
    expect(body2.refreshAfterMs).toBe(10_000);
  });

  test("accepte le jeton admin pour le contrôle automatisé du dashboard", async () => {
    isAdmin = false;
    expect((await GET(new NextRequest("http://test/api/admin/dashboard-live"))).status).toBe(403);
    const response = await GET(
      new NextRequest("http://test/api/admin/dashboard-live", {
        headers: { authorization: "Bearer test-admin-token" },
      }),
    );
    expect(response.status).toBe(200);
    globalThis.fetch = originalFetch;
  });
});
