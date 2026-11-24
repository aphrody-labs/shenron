import "./setup";
import { describe, expect, test } from "bun:test";
import { BackendApiError, createBackendClient } from "../src/lib/backend-client";

describe("BackendClient (pure HTTP Gateway client)", () => {
  test("sends Bearer token and targets /api/internal/bot/* and /api/v1/*", async () => {
    const calls: Array<{ url: string; method: string; auth: string | null; body: string | null }> =
      [];

    const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        method: init?.method ?? "GET",
        auth: headers.get("Authorization"),
        body: typeof init?.body === "string" ? init.body : null,
      });

      if (url.endsWith("/api/internal/bot/health")) {
        return Response.json({
          ok: true,
          status: "ok",
          service: "shenron-api",
          version: "1.4.5",
          database: { configured: true, connected: true, latencyMs: 1 },
          timestamp: "2026-11-23T00:00:00.000Z",
        });
      }
      if (url.includes("/api/v1/episodes/42-goku")) {
        return Response.json({
          id: 42,
          slug: "42-goku",
          canonicalSlug: "42-goku",
          series: "DBZ",
          numberInSeries: 42,
        });
      }
      if (url.includes("/api/internal/bot/settings/123")) {
        return Response.json({ settings: { "features.wiki": "true" } });
      }
      if (url.endsWith("/api/internal/bot/rpc")) {
        return Response.json({ ok: true, result: { credited: 500, balanceAfter: 1500 } });
      }
      return Response.json({ ok: false, error: "Not found" }, { status: 404 });
    }) as typeof fetch;

    const client = createBackendClient({
      baseUrl: "http://127.0.0.1:3000/",
      token: "secret-bot-token",
      fetchImpl: mockFetch,
    });

    const health = await client.health();
    expect(health.ok).toBe(true);
    expect(health.service).toBe("shenron-api");

    const ep = await client.episodes.get("42-goku");
    expect(ep.id).toBe(42);
    expect(ep.series).toBe("DBZ");

    const settings = await client.settings.list("123");
    expect(settings.settings?.["features.wiki"]).toBe("true");

    const credit = await client.rpc("economy.creditZeni", {
      userId: "user-1",
      amount: 500,
      source: "daily",
    });
    expect(credit.credited).toBe(500);
    expect(credit.balanceAfter).toBe(1500);

    expect(calls).toHaveLength(4);
    for (const c of calls) {
      expect(c.auth).toBe("Bearer secret-bot-token");
    }
    expect(calls[3]!.method).toBe("POST");
    expect(JSON.parse(calls[3]!.body!)).toEqual({
      method: "economy.creditZeni",
      params: { userId: "user-1", amount: 500, source: "daily" },
    });
  });

  test("throws BackendApiError on non-2xx responses and rpcOr returns fallback", async () => {
    const failingFetch = (async () =>
      Response.json({ detail: "Forbidden" }, { status: 403 })) as unknown as typeof fetch;

    const client = createBackendClient({
      baseUrl: "http://127.0.0.1:3000",
      token: "bad-token",
      fetchImpl: failingFetch,
    });

    await expect(client.stats()).rejects.toBeInstanceOf(BackendApiError);
    const fallback = await client.rpcOr("xp.top", { limit: 10 }, []);
    expect(fallback).toEqual([]);
  });
});
