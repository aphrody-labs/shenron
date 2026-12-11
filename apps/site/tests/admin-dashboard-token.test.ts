/** Authentification Bearer de la sonde du tableau de bord, sans secret réel. */
import { describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

mock.module("server-only", () => ({}));
mock.module("@/lib/session", () => ({ isCurrentUserAdmin: async () => false }));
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
          status: "degraded",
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
    return Response.json({ ok: true });
  }
  if (url === "http://cdn.test/health") {
    return new Response("cdn ok", { status: 200 });
  }
  return Response.json({ ok: true, runtime: "rust" });
}) as unknown as typeof fetch;

const { GET } = await import("../src/app/api/admin/dashboard-live/route");

describe("sonde dashboard par jeton admin", () => {
  test("refuse l'anonyme et accepte le Bearer valide", async () => {
    expect((await GET(new NextRequest("http://test/api/admin/dashboard-live"))).status).toBe(403);
    const response = await GET(
      new NextRequest("http://test/api/admin/dashboard-live?fresh=1", {
        headers: { authorization: "Bearer test-admin-token" },
      }),
    );
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.services.find((service: { id: string }) => service.id === "api").state).toBe(
      "ok",
    );
    expect(
      payload.services.find((service: { id: string }) => service.id === "redis").state,
    ).toBe("ok");
    expect(
      payload.services.find((service: { id: string }) => service.id === "bot"),
    ).toMatchObject({
      state: "degraded",
      detail: "bot_offline",
    });
    expect(response.headers.get("cache-control")).toContain("private");
    expect((await GET(new NextRequest("http://test/api/admin/dashboard-live"))).status).toBe(403);
  });
});
