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
          return Response.json(
            { categories: [{ slug: "characters", label: "Characters" }] },
            { headers: { ETag: '"etag-1"' } },
          );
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
          return new Response(
            'event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"tools":[{"name":"dragonball.search"}]}}\n\n',
            {
              headers: { "Content-Type": "text/event-stream" },
            },
          );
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
    for await (const item of client.paginate((q) => client.wiki.list("characters", q), {
      limit: 2,
    })) {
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

  test("resolves CDN, image, and Range video URLs & headers cleanly", async () => {
    const seen: { url: string; method: string; range: string | null }[] = [];
    const client = createShenronClient({
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const hdrs = new Headers(init?.headers);
        seen.push({ url: String(input), method: init?.method ?? "GET", range: hdrs.get("Range") });
        if (init?.method === "HEAD") {
          return new Response(null, {
            status: 200,
            headers: {
              "Content-Type": "image/webp",
              "Content-Length": "4096",
              "Accept-Ranges": "bytes",
              ETag: '"img-1"',
            },
          });
        }
        return new Response(new Uint8Array([9, 8, 7]), {
          status: 206,
          headers: { "Content-Range": "bytes 0-2/100" },
        });
      }) as typeof fetch,
    });

    expect(client.cdn.url("assets/wiki/goku.webp")).toBe(
      "https://cdn.dragonballfr.com/assets/wiki/goku.webp",
    );
    expect(client.cdn.wikiAssetUrl("goku.webp")).toBe(
      "https://dragonballfr.com/api/wiki-assets/goku.webp",
    );
    expect(client.media.episodeVideoUrl(875)).toBe(
      "https://dragonballfr.com/api/episodes/875/video",
    );
    expect(client.media.interviewVideoUrl("toriyama-1995")).toBe(
      "https://dragonballfr.com/api/interviews/video/toriyama-1995",
    );

    const meta = await client.cdn.head("/assets/wiki/goku.webp");
    expect(meta.ok).toBe(true);
    if (meta.ok) {
      expect(meta.value.contentType).toBe("image/webp");
      expect(meta.value.contentLength).toBe(4096);
    }

    const chunk = await client.media.episodeVideoRange(875, { start: 0, end: 2 });
    expect(chunk.ok).toBe(true);
    expect(seen[1]).toEqual({
      url: "https://dragonballfr.com/api/episodes/875/video",
      method: "GET",
      range: "bytes=0-2",
    });
  });

  test("resolves context-linked asset bundles and composed SVG URLs", async () => {
    const urls: string[] = [];
    const client = createShenronClient({
      fetch: (async (input: RequestInfo | URL) => {
        const u = String(input);
        urls.push(u);
        if (u.includes("/api/assets/compose")) {
          return new Response("<svg xmlns='http://www.w3.org/2000/svg'/>", {
            status: 200,
            headers: { "Content-Type": "image/svg+xml" },
          });
        }
        return Response.json({
          entity: {
            type: "character",
            id: "1",
            slug: "son-goku",
            title: "Son Goku",
            tags: [],
            facts: [],
            webUrl: "https://dragonballfr.com/wiki/characters/son-goku",
            apiUrl: u,
          },
          assets: {
            all: [],
            byKind: { image: [], video: [], svg: [], audio: [] },
            counts: { image: 0, video: 0, svg: 0, audio: 0, total: 0 },
          },
          render: { cardSvg: "", posterSvg: "", sheetSvg: "", embedCardSvg: "" },
        });
      }) as typeof fetch,
    });

    const ctx = await client.assets.context({ type: "character", slug: "son-goku" });
    expect(ctx.ok).toBe(true);
    if (ctx.ok) expect(ctx.value.entity.title).toBe("Son Goku");

    expect(
      client.assets.composeUrl({ type: "character", slug: "son-goku", layout: "sheet", embed: 1 }),
    ).toContain("/api/assets/compose?type=character&slug=son-goku&layout=sheet&embed=1");

    const svg = await client.assets.compose({ type: "character", slug: "son-goku", embed: 1 });
    expect(svg.ok).toBe(true);
    if (svg.ok) expect(new TextDecoder().decode(svg.value)).toContain("<svg");
  });

  test("covers gallery facets, toriyama icons, dbCatalog, protocols, and probeAsset", async () => {
    const seen: { url: string; method: string; body?: string }[] = [];
    const client = createShenronClient({
      baseUrl: "https://dragonballfr.com",
      apiBaseUrl: "https://api.dragonballfr.com",
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        seen.push({
          url,
          method: init?.method ?? "GET",
          body: typeof init?.body === "string" ? init.body : undefined,
        });
        if (url.includes("/api/assets/toriyama-svg/scouter")) {
          return new Response('<svg viewBox="0 0 24 24"></svg>', {
            headers: { "Content-Type": "image/svg+xml" },
          });
        }
        return Response.json({ ok: true, iconCount: 51, total: 4911, available: true });
      }) as unknown as typeof fetch,
    });

    const gal = await client.gallery.search({
      q: "goku",
      linked: "orphan",
      bucket: "orphan",
      page: 2,
      limit: 60,
    });
    expect(gal.ok).toBe(true);
    expect(seen[0]?.url).toBe(
      "https://dragonballfr.com/api/gallery?q=goku&linked=orphan&bucket=orphan&page=2&limit=60",
    );

    const icons = await client.toriyamaIcons();
    expect(icons.ok).toBe(true);
    expect(seen[1]?.url).toBe("https://dragonballfr.com/api/assets/toriyama-svg");

    const svg = await client.toriyamaIconSvg("scouter", {
      size: 64,
      variant: "duotone",
      stroke: 1.75,
    });
    expect(svg.ok).toBe(true);
    expect(seen[2]?.url).toBe(
      "https://dragonballfr.com/api/assets/toriyama-svg/scouter?size=64&variant=duotone&stroke=1.75",
    );

    const cat = await client.dbCatalog();
    expect(cat.ok).toBe(true);
    expect(seen[3]?.url).toBe("https://dragonballfr.com/api/catalog/db");

    const proto = await client.protocols();
    expect(proto.ok).toBe(true);
    expect(seen[4]?.url).toBe("https://api.dragonballfr.com/api/v1/protocols");

    const probe = await client.probeAsset("https://cdn.dragonballfr.com/health.json");
    expect(probe.ok).toBe(true);
    expect(seen[5]?.url).toBe("https://api.dragonballfr.com/api/v1/assets/probe");
    expect(seen[5]?.method).toBe("POST");
    expect(seen[5]?.body).toContain("https://cdn.dragonballfr.com/health.json");
  });
});
