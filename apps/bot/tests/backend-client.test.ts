import "./setup";
import { describe, expect, test } from "bun:test";
import { BackendApiError, createBackendClient } from "../src/lib/backend-client";

describe("BackendClient (pure HTTP Gateway client)", () => {
  test("sends Bearer token and targets /api/internal/bot/* and /api/v1/*", async () => {
    const calls: Array<{ url: string; method: string; auth: string | null; body: string | null }> =
      [];

    const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        method: init?.method ?? "GET",
        auth: headers.get("Authorization"),
        body: typeof init?.body === "string" ? init.body : null,
      });

      if (url.endsWith("/api/internal/bot/health")) {
        return Response.json({ ok: true, service: "shenron-server" });
      }
      if (url.includes("/api/v1/episodes/42-goku")) {
        return Response.json({ id: 42, slug: "42-goku", series: "DBZ", number: 42 });
      }
      if (url.includes("/api/internal/bot/settings/123")) {
        return Response.json({ settings: { "features.wiki": "true" } });
      }
      if (url.endsWith("/api/internal/bot/rpc")) {
        return Response.json({ ok: true, result: { balance: 1500 } });
      }
      return Response.json({ ok: false, error: "Not found" }, { status: 404 });
    }) as typeof fetch;

    const client = createBackendClient({
      baseUrl: "http://127.0.0.1:3000/",
      token: "secret-bot-token",
      fetchImpl: mockFetch,
    });

    const health = await client.health();
    expect(health).toEqual({ ok: true, service: "shenron-server" });

    const ep = await client.episodes.get("42-goku");
    expect(ep.id).toBe(42);
    expect(ep.series).toBe("DBZ");

    const settings = await client.settings.list("123");
    expect(settings.settings?.["features.wiki"]).toBe("true");

    const balance = await client.economy.addZeni("user-1", 500, { source: "daily" });
    expect(balance.balance).toBe(1500);

    expect(calls).toHaveLength(4);
    for (const c of calls) {
      expect(c.auth).toBe("Bearer secret-bot-token");
    }
    expect(calls[3]!.method).toBe("POST");
    expect(JSON.parse(calls[3]!.body!)).toEqual({
      method: "economy.addZeni",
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
