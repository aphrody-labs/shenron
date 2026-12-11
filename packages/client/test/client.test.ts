// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { createShenronClient } from "../src/index";

describe("@aphrody/shenron-client", () => {
  test("builds URLs, serializes array queries, attaches auth & locale headers", async () => {
    const seen: { url: string; method: string; headers: Headers }[] = [];
    const client = createShenronClient({
      baseUrl: "https://api.dragonballfr.com",
      locale: "fr",
      adminToken: "secret-admin-token-123456",
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        seen.push({
          url: String(input),
          method: init?.method ?? "GET",
          headers: new Headers(init?.headers),
        });
        return Response.json({ ok: true, categories: [] }, { headers: { ETag: '"v1"' } });
      }) as typeof fetch,
    });

    const cats = await client.wiki.categories();
    expect(cats.ok).toBe(true);
    if (cats.ok) expect(cats.etag).toBe('"v1"');
    expect(seen[0]?.url).toBe("https://api.dragonballfr.com/api/public/wiki/categories");
    expect(seen[0]?.headers.get("Accept-Language")).toBe("fr");

    await client.request("GET", "/api/search", { query: { tag: ["db", "dbz"], limit: 5 } });
    expect(seen[1]?.url).toBe("https://api.dragonballfr.com/api/search?tag=db&tag=dbz&limit=5");

    await client.admin.stats();
    expect(seen[2]?.headers.get("Authorization")).toBe("Bearer secret-admin-token-123456");
  });

  test("returns structured ApiFailure on HTTP error without throwing", async () => {
    const client = createShenronClient({
      baseUrl: "https://api.dragonballfr.com",
      fetch: (async () =>
        Response.json(
          { error: "Not found", code: "not_found" },
          { status: 404 },
        )) as unknown as typeof fetch,
    });

    const res = await client.wiki.get("characters", "unknown");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.kind).toBe("http");
      if (res.kind === "http") {
        expect(res.status).toBe(404);
        expect(res.error?.code).toBe("not_found");
      }
    }
  });

  test("parses SSE stream frames cleanly", async () => {
    const sseBody = [
      "id: 1",
      "event: delta",
      'data: {"text":"Kame"}',
      "",
      "id: 2",
      "event: done",
      'data: {"ok":true}',
      "",
    ].join("\n");

    const client = createShenronClient({
      baseUrl: "https://api.dragonballfr.com",
      fetch: (async () =>
        new Response(sseBody, {
          headers: { "Content-Type": "text/event-stream" },
        })) as unknown as typeof fetch,
    });

    const frames = [];
    for await (const frame of client.chat.stream({ message: "Bonjour" })) {
      frames.push(frame);
    }
    expect(frames).toEqual([
      { id: "1", event: "delta", data: { text: "Kame" } },
      { id: "2", event: "done", data: { ok: true } },
    ]);
  });

  test("downloads binary payloads cleanly", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const client = createShenronClient({
      baseUrl: "https://api.dragonballfr.com",
      fetch: (async () => new Response(bytes)) as unknown as typeof fetch,
    });

    const res = await client.vfs.file("/readme.bin");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(new Uint8Array(res.value)).toEqual(bytes);
    }
  });
});
