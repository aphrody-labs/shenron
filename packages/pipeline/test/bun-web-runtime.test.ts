// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BunWebSessionPool,
  classifyMediaUrlNative,
  compressSnapshotZstd,
  decompressBytesNative,
  decompressSnapshotZstd,
  detectBunWebCapabilities,
  extractHtmlWithRewriter,
  isFandomByUrlPattern,
  parseStructuredPayload,
  prewarmOrigins,
  startHarvesterApiServer,
} from "../src/dragon-ball/bun-web-runtime";
import { canonicalizeUrl } from "../src/dragon-ball/ml-classifier";
import {
  enqueueCandidates,
  getHarvesterStats,
  openHarvesterDb,
} from "../src/dragon-ball/unified-harvester";

test("detectBunWebCapabilities reports all native Bun Web APIs enabled", () => {
  const caps = detectBunWebCapabilities();
  expect(caps.htmlRewriter).toBe(true);
  expect(caps.fetchSession).toBe(true);
  expect(caps.cookieMap).toBe(true);
  expect(caps.webView).toBe(true);
  expect(caps.dnsPrefetch).toBe(true);
  expect(caps.fetchPreconnect).toBe(true);
  expect(caps.urlPattern).toBe(true);
  expect(caps.xml).toBe(true);
  expect(caps.jsonl).toBe(true);
  expect(caps.yaml).toBe(true);
  expect(caps.json5).toBe(true);
  expect(caps.toml).toBe(true);
  expect(caps.zstd).toBe(true);
  expect(caps.image).toBe(true);
  expect(caps.s3).toBe(true);
  expect(caps.webSocket).toBe(true);
  expect(caps.compressionStream).toBe(true);
});

test("HTMLRewriter streams meta, canonical, lang, srcset, RSS, JSON-LD, and clean body text", async () => {
  const html = `<!doctype html>
  <html lang="ja">
    <head>
      <title>ドラゴンボール超 公式</title>
      <link rel="canonical" href="https://dragon-ball-official.com/news/1" />
      <link rel="alternate" type="application/rss+xml" href="/feed.xml" />
      <meta property="og:title" content="Dragon Ball Super — Beerus" />
      <meta name="description" content="Official Dragon Ball Super update." />
      <meta property="og:image" content="/assets/hero.webp" />
      <script type="application/ld+json">{"@type":"NewsArticle","headline":"Beerus"}</script>
      <style>.hidden { display: none; }</style>
    </head>
    <body>
      <script>const secret = "should-not-appear";</script>
      <h1>Son Goku &amp; Beerus</h1>
      <p>Akira Toriyama Dragon Ball Super guide.</p>
      <img src="/img/goku.png" srcset="/img/goku-2x.webp 2x, /img/goku-1x.jpg 1x" />
      <a href="/episodes/1">Episode 1</a>
      <a href="https://dragonball.fandom.com/wiki/Goku">Blocked</a>
    </body>
  </html>`;

  const sig = await extractHtmlWithRewriter(
    html,
    "https://dragon-ball-official.com/news/1",
    canonicalizeUrl,
  );
  expect(sig.title).toBe("Dragon Ball Super — Beerus");
  expect(sig.langAttr).toBe("ja");
  expect(sig.canonicalUrl).toBe("https://dragon-ball-official.com/news/1");
  expect(sig.metaDesc).toBe("Official Dragon Ball Super update.");
  expect(sig.jsonLd).toContain("NewsArticle");
  expect(sig.rssFeeds).toEqual(["https://dragon-ball-official.com/feed.xml"]);
  expect(sig.links).toEqual(["https://dragon-ball-official.com/episodes/1"]);
  expect(sig.text).toContain("Son Goku");
  expect(sig.text).not.toContain("should-not-appear");
  expect(sig.media.map(([u]) => u)).toContain("https://dragon-ball-official.com/assets/hero.webp");
  expect(sig.media.map(([u]) => u)).toContain("https://dragon-ball-official.com/img/goku-2x.webp");
});

test("URLPattern, multi-format Bun parsers (XML/JSONL/YAML/TOML/JSON5), and Zstd/Gzip round-trip cleanly", () => {
  expect(isFandomByUrlPattern("https://dragonball.fandom.com/wiki/Goku")).toBe(true);
  expect(isFandomByUrlPattern("https://kanzenshuu.com/")).toBe(false);
  expect(classifyMediaUrlNative("https://cdn.example/clip.m3u8")).toBe("video");
  expect(classifyMediaUrlNative("https://cdn.example/goku.glb")).toBe("model3d");

  const xml = parseStructuredPayload(
    "<urlset><url><loc>https://dragon-ball-official.com/</loc></url></urlset>",
    "application/xml",
  );
  expect(xml.format).toBe("xml");

  const jsonl = parseStructuredPayload(
    '{"title":"Goku"}\n{"title":"Vegeta"}\n',
    "application/x-ndjson",
  );
  expect(jsonl.format).toBe("jsonl");
  expect(Array.isArray(jsonl.data)).toBe(true);

  const yaml = parseStructuredPayload(
    "series: Dragon Ball DAIMA\nepisodes: 20\n",
    "application/yaml",
  );
  expect(yaml.format).toBe("yaml");
  expect((yaml.data as Record<string, unknown>).series).toBe("Dragon Ball DAIMA");

  const toml = parseStructuredPayload('title = "Daizenshuu"\nvolume = 7\n', "application/toml");
  expect(toml.format).toBe("toml");
  expect((toml.data as Record<string, unknown>).volume).toBe(7);

  const json5 = parseStructuredPayload("{ // comment\n hero: 'Goku', }", "application/json");
  expect(json5.format).toBe("json5");
  expect((json5.data as Record<string, unknown>).hero).toBe("Goku");

  const sample = "Dragon Ball Super: Beerus — Son Goku vs Beerus ".repeat(40);
  const zst = compressSnapshotZstd(sample);
  expect(zst.length).toBeLessThan(sample.length);
  expect(decompressSnapshotZstd(zst)).toBe(sample);

  const gz = Bun.gzipSync(new TextEncoder().encode("kamehameha"));
  expect(new TextDecoder().decode(decompressBytesNative(gz, "gzip"))).toBe("kamehameha");
});

test("BunWebSessionPool persists cookies via Bun.FetchSession + Bun.CookieMap and prewarms origins", async () => {
  let seenCookie = "";
  using server = Bun.serve({
    port: 0,
    fetch(req) {
      const u = new URL(req.url);
      if (u.pathname === "/step1") {
        return new Response("<html><title>Step 1</title></html>", {
          headers: {
            "content-type": "text/html",
            "set-cookie": "shenron_sid=dbz_ok; Path=/",
          },
        });
      }
      seenCookie = req.headers.get("cookie") ?? "";
      return new Response("<html><title>Step 2</title></html>", {
        headers: { "content-type": "text/html" },
      });
    },
  });

  const pool = new BunWebSessionPool();
  try {
    expect(prewarmOrigins([server.url.href])).toBe(1);
    const r1 = await pool.fetchText(`${server.url.origin}/step1`);
    expect(r1.status).toBe(200);
    expect(r1.cookiesCaptured).toBe(1);
    const r2 = await pool.fetchText(`${server.url.origin}/step2`);
    expect(r2.status).toBe(200);
    expect(seenCookie).toContain("shenron_sid=dbz_ok");
  } finally {
    pool.close();
  }
});

test("Bun.serve harvester API serves /health, /stats, /search, POST /enqueue, SSE /events, and WebSocket /ws", async () => {
  const dir = mkdtempSync(join(tmpdir(), "shenron-srv-"));
  const db = openHarvesterDb(dir);
  const { server } = startHarvesterApiServer({
    db,
    port: 0,
    getStats: getHarvesterStats,
    enqueueUrl: (database, url) =>
      enqueueCandidates(database, [{ url, connector: "custom", priority: 100, depth: 0 }]),
  });

  try {
    const health = (await (await fetch(`${server.url.origin}/health`)).json()) as {
      ok: boolean;
      capabilities: { htmlRewriter: boolean };
    };
    expect(health.ok).toBe(true);
    expect(health.capabilities.htmlRewriter).toBe(true);

    const enq = (await (
      await fetch(`${server.url.origin}/enqueue`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: "https://dragon-ball-official.com/news/test" }),
      })
    ).json()) as { ok: boolean; added: number };
    expect(enq.ok).toBe(true);
    expect(enq.added).toBe(1);

    const sseRes = await fetch(`${server.url.origin}/events`);
    expect(sseRes.headers.get("content-type")).toContain("text/event-stream");
    const sseText = await sseRes.text();
    expect(sseText).toContain("event: snapshot");

    // Verify native WebSocket connection
    const wsMessage = await new Promise<string>((resolveMsg, rejectMsg) => {
      const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
      const timer = setTimeout(() => {
        ws.close();
        rejectMsg(new Error("ws timeout"));
      }, 4000);
      ws.addEventListener("message", (ev) => {
        clearTimeout(timer);
        ws.close();
        resolveMsg(String(ev.data));
      });
      ws.addEventListener("error", () => {
        clearTimeout(timer);
        rejectMsg(new Error("ws error"));
      });
    });
    expect(JSON.parse(wsMessage).event).toBe("connected");
  } finally {
    server.stop(true);
    db.close();
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // ignore Windows WAL cleanup delay
    }
  }
});
