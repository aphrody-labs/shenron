// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { createBotApiClient } from "../src/client/bot-client";
import { problemJson } from "../src/http";

describe("createBotApiClient", () => {
  test("sends Bearer token to /api/internal/bot/* and parses JSON responses", async () => {
    const calls: { url: string; method: string; auth: string | null; body: string | null }[] = [];
    const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(input),
        method: init?.method ?? "GET",
        auth: headers.get("authorization"),
        body: typeof init?.body === "string" ? init.body : null,
      });
      if (String(input).includes("/health")) {
        return Response.json({
          ok: true,
          status: "ok",
          service: "shenron-server",
          version: "1.4.5",
          database: { configured: true, connected: true, latencyMs: 2 },
          timestamp: "2026-11-23T00:00:00.000Z",
        });
      }
      if (String(input).includes("/settings/934894610545770506")) {
        return Response.json({
          guildId: "934894610545770506",
          settings: { prefix: "!" },
          updatedAt: 1700000000,
        });
      }
      return Response.json({ ok: true, action: "ping", result: { pong: true } });
    }) as unknown as typeof fetch;

    const client = createBotApiClient({
      baseUrl: "http://127.0.0.1:3000",
      token: "bot-secret-token",
      fetch: mockFetch,
    });

    const health = await client.health();
    expect(health.ok).toBe(true);
    if (health.ok) expect(health.data.status).toBe("ok");

    const updated = await client.updateSettings("934894610545770506", { prefix: "!" });
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.data.settings.prefix).toBe("!");

    const rpc = await client.rpc<{ pong: boolean }>("ping", { echo: 1 });
    expect(rpc.ok).toBe(true);
    if (rpc.ok) expect(rpc.data.result.pong).toBe(true);

    expect(calls.map((c) => c.auth)).toEqual([
      "Bearer bot-secret-token",
      "Bearer bot-secret-token",
      "Bearer bot-secret-token",
    ]);
  });

  test("parses RFC 9457 application/problem+json errors cleanly without throwing", async () => {
    const mockFetch = (async () =>
      problemJson(401, "Unauthorized", {
        code: "invalid_bot_token",
        detail: "Missing or invalid Bearer token",
      })) as unknown as typeof fetch;

    const client = createBotApiClient({
      baseUrl: "http://127.0.0.1:3000",
      token: "wrong",
      fetch: mockFetch,
    });

    const res = await client.stats();
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(401);
      expect(res.error).toBe("Missing or invalid Bearer token");
      expect(res.problem?.code).toBe("invalid_bot_token");
    }
  });
});
