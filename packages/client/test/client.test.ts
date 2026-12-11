// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { createShenronClient, ShenronApiError, unwrap } from "../src/index";

describe("@aphrody/shenron-client", () => {
  test("routes site vs native Rust API hosts cleanly by default", async () => {
    const urls: string[] = [];
    const client = createShenronClient({
      locale: "fr",
      fetch: (async (input: RequestInfo | URL) => {
        urls.push(String(input));
        return Response.json({ ok: true });
      }) as typeof fetch,
    });

    await client.wiki.categories();
    await client.vfs.info();
    await client.series.list();
    await client.interviews.search("Toriyama");

    expect(urls).toEqual([
      "https://dragonballfr.com/api/public/wiki/categories",
      "https://api.dragonballfr.com/api/public/vfs/info",
      "https://api.dragonballfr.com/api/v1/series",
      "https://dragonballfr.com/api/interviews/search?q=Toriyama",
    ]);
    expect(client.chat.socketUrl()).toBe("wss://api.dragonballfr.com/api/v1/chat/ws");
  });

  test("caches ETag responses and returns cached payload on 304 Not Modified", async () => {
    let calls = 0;
    const seenIfNoneMatch: (string | null)[] = [];
    const client = createShenronClient({
      baseUrl: "https://api.dragonballfr.com",
      fetch: (async (_input: RequestInfo | URL, init?: RequestInit) => {
        calls++;
        const hdrs = new Headers(init?.headers);
        seenIfNoneMatch.push(hdrs.get("If-None-Match"));
        if (calls === 1) {
          return Response.json({ categories: [{ slug: "characters", label: "Characters" }] }, { headers: { ETag: '"etag-1"' } });
        }
        return new Response(null, { status: 304, headers: { ETag: '"etag-1"' } });
      }) as typeof fetch,
    });

    const first = await client.wiki.categories();
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.cached).toBeUndefined();

    const second = await client.wiki.categories();
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.status).toBe(304);
      expect(second.cached).toBe(true);
      expect(second.value.categories).toHaveLength(1);
    }
    expect(seenIfNoneMatch).toEqual([null, '"etag-1"']);
  });

  test("retries transient 503 failures on GET and succeeds", async () => {
    let attempts = 0;
    const client = createShenronClient({
      baseUrl: "https://api.dragonballfr.com",
      retries: 2,
      retryDelayMs: 5,
      fetch: (async () => {
        attempts++;
        if (attempts < 2) {
          return new Response("busy", { status: 503 });
        }
        return Response.json({ ok: true, status: "ok" });
      }) as unknown as typeof fetch,
    });

    const res = await client.health();
    expect(res.ok).toBe(true);
    expect(attempts).toBe(2);
  });

  test("returns structured ApiFailure and throws ShenronApiError via unwrap()", async () => {
    const client = createShenronClient({
      baseUrl: "https://api.dragonballfr.com",
      retries: 0,
      fetch: (async () =>
        Response.json(
          { error: "Not found", code: "not_found" },
          { status: 404 },
        )) as unknown as typeof fetch,
    });

    const res = await client.wiki.get("characters", "unknown");
    expect(res.ok).toBe(false);
    expect(() => unwrap(res)).toThrow(ShenronApiError);
  });

  test("parses SSE stream frames and Streamable HTTP MCP SSE responses", async () => {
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
      fetch: (async (input: RequestInfo | URL) => {
        if (String(input).endsWith("/mcp")) {
          return new Response('event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"tools":[{"name":"dragonball.search"}]}}\n\n', {
            headers: { "Content-Type": "text/event-stream" },
          });
        }
        return new Response(sseBody, {
          headers: { "Content-Type": "text/event-stream" },
        });
      }) as unknown as typeof fetch,
    });

    const frames = [];
    for await (const frame of client.chat.stream({ message: "Bonjour" })) {
      frames.push(frame);
    }
    expect(frames).toEqual([
      { id: "1", event: "delta", data: { text: "Kame" } },
      { id: "2", event: "done", data: { ok: true } },
    ]);

    const tools = await client.mcp.listTools();
    expect(tools.ok).toBe(true);
    if (tools.ok) {
      expect(tools.value.result?.tools[0]?.name).toBe("dragonball.search");
    }
  });

  test("paginates across multiple pages with paginate() helper", async () => {
    const client = createShenronClient({
      baseUrl: "https://api.dragonballfr.com",
      fetch: (async (input: RequestInfo | URL) => {
        const u = new URL(String(input));
        const offset = Number(u.searchParams.get("offset") ?? "0");
        const all = [{ id: 1 }, { id: 2 }, { id: 3 }];
        return Response.json({ items: all.slice(offset, offset + 2), total: 3, limit: 2, offset });
      }) as typeof fetch,
    });

    const collected = [];
    for await (const item of client.paginate((q) => client.wiki.list("characters", q), { limit: 2 })) {
      collected.push(item);
    }
    expect(collected).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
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
