// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createBackendRouteTable } from "../src/api/backend-routes";
import { createBackendDataStore, resolveCdnUrl } from "../src/api/data-store";
import { serveFront } from "../src/front";
import { createSsrHandler } from "../src/ssr/render";
import { CLIENT_RUNTIME_JS } from "../src/ssr/client-runtime";

const EMOJI_RE = /\p{Extended_Pictographic}/u;

describe("Pure Bun SSR Real-Time CDN Frame-Driven Living UI", () => {
  let dir: string;
  let baseUrl: string;
  let server: ReturnType<typeof serveFront>;
  const store = createBackendDataStore({});

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "shenron-ssr-ui-"));
    mkdirSync(join(dir, "public"), { recursive: true });
    server = serveFront({
      hostname: "127.0.0.1",
      port: 0,
      layout: { publicDir: join(dir, "public") },
      local: async () => null,
      routes: createBackendRouteTable({
        store,
        env: { SHENRON_BOT_API_TOKEN: "test-bot-token" },
      }),
      host: null,
      ssr: createSsrHandler(store, { publicOrigin: "https://dragonballfr.com" }),
    });
    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(async () => {
    void server.stop(true);
    await store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const routes: [string, string][] = [
    ["/", "fr"],
    ["/fr", "fr"],
    ["/en", "en"],
    ["/ja", "ja"],
    ["/tv", "fr"],
    ["/wiki/episodes", "fr"],
    ["/wiki/episodes/1-dbs-beerus-001", "fr"],
    ["/wiki/movies", "fr"],
    ["/wiki/manga", "fr"],
    ["/wiki/timeline", "fr"],
    ["/games", "fr"],
    ["/admin", "fr"],
  ];

  for (const [path, expectedLang] of routes) {
    test(`GET ${path} returns valid W3C HTML5 (lang="${expectedLang}") with zero Next.js or craft-floor violations`, async () => {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(res.headers.get("content-language")).toBe(expectedLang);

      const html = await res.text();
      expect(html).toStartWith("<!DOCTYPE html>");
      expect(html).toContain(`<html lang="${expectedLang}" data-shenron-theme="neutral">`);
      expect(html).toContain('rel="alternate" hreflang="fr"');
      expect(html).toContain('rel="alternate" hreflang="en"');
      expect(html).toContain('rel="alternate" hreflang="ja"');
      expect(html).toContain('rel="alternate" hreflang="x-default"');
      expect(html).toContain('type="application/ld+json"');
      expect(html).toContain("Google Sans Flex");
      expect(html).toContain("Noto Sans JP");
      expect(html).toContain("JetBrains Mono");

      // 3-Mode AAA Theme Switcher + live canvas aura extractor
      expect(html).toContain('data-theme-mode="neutral"');
      expect(html).toContain('data-theme-mode="goku"');
      expect(html).toContain('data-theme-mode="beerus"');
      expect(html).toContain("extractFrameAura");
      expect(html).toContain("prefers-reduced-motion: reduce");

      // Zero Next.js leakage
      expect(html).not.toContain("/_next/");
      expect(html).not.toContain("__NEXT_DATA__");

      // Craft-floor bans: zero gradient text, zero emoji, zero eyebrow kickers
      expect(html).not.toContain("background-clip: text");
      expect(html).not.toContain("-webkit-background-clip: text");
      expect(html).not.toContain("eyebrow");
      expect(EMOJI_RE.test(html)).toBe(false);
    });
  }

  test("episode detail emits TVEpisode JSON-LD and /games includes the 3 flagship native titles", async () => {
    const epHtml = await (await fetch(`${baseUrl}/wiki/episodes/1-dbs-beerus-001`)).text();
    expect(epHtml).toContain('"@type":"TVEpisode"');
    expect(epHtml).toContain("https://cdn.dragonballfr.com/");

    const gamesHtml = await (await fetch(`${baseUrl}/games`)).text();
    expect(gamesHtml).toContain("Budokai Tenkaichi 3");
    expect(gamesHtml).toContain("Dragon Ball Xenoverse 2");
    expect(gamesHtml).toContain("Dragon Pixel");
  });

  test("CLIENT_RUNTIME_JS parses cleanly as strict browser JavaScript (zero SyntaxError)", () => {
    expect(() => new Function(CLIENT_RUNTIME_JS)).not.toThrow();
  });

  test("SSR shell renders authentic Toriyama SVG wordmark, 4-star sphere, Kinto-Un and [hidden] CSS guard", async () => {
    const html = await (await fetch(`${baseUrl}/wiki`)).text();
    expect(html).toContain("sr-wordmark-svg");
    expect(html).toContain("sr-db-sphere-svg");
    expect(html).toContain("sr-kinto-deco");
    expect(html).toContain("[hidden] {\n  display: none !important;\n}");
    expect(html).not.toMatch(/\d+:\d+\.\d{4,}/);
  });

  test("unknown path returns clean 404 HTML page", async () => {
    const res = await fetch(`${baseUrl}/does-not-exist-404`);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
  });

  test("SSR HTML supports native Bun zstd compression and zero-FOUC shenron_theme cookie", async () => {
    const res = await fetch(`${baseUrl}/tv`, {
      headers: {
        "Accept-Encoding": "zstd",
        Cookie: "shenron_theme=goku",
      },
      decompress: false,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-encoding")).toBe("zstd");
    expect(res.headers.get("vary")).toContain("Accept-Encoding");
    expect(res.headers.get("x-request-id")).toBeTruthy();
    const html = new TextDecoder().decode(Bun.zstdDecompressSync(new Uint8Array(await res.arrayBuffer())));
    expect(html).toContain('<html lang="fr" data-shenron-theme="goku">');
    expect(html).toContain('aria-checked="true" data-theme-mode="goku"');
  });

  test("subdomains route cleanly for tv., wiki., games., and redirect legacy URLs to canonical slugs", async () => {
    // 1. tv.dragonballfr.com Discover Hub (Crunchyroll Hero + Series + Movies)
    const tvHome = await fetch(`${baseUrl}/`, {
      headers: { "X-Forwarded-Host": "tv.dragonballfr.com" },
    });
    expect(tvHome.status).toBe(200);
    const tvHtml = await tvHome.text();
    expect(tvHtml).toContain("sr-cr-carousel");
    expect(tvHtml).toContain("sr-continue-watching");
    expect(tvHtml).toContain("https://wiki.dragonballfr.com/");
    expect(tvHtml).not.toContain("Sintel");

    // 2. Legacy Sintel UUID on tv.dragonballfr.com redirects cleanly to TV Discover
    const legacySintel = await fetch(`${baseUrl}/?v=01a1e319-80e4-70a5-ba43-10109b61bb0e`, {
      headers: { "X-Forwarded-Host": "tv.dragonballfr.com" },
      redirect: "manual",
    });
    expect(legacySintel.status).toBe(302);
    expect(legacySintel.headers.get("location")).toBe("/");

    // 3. tv.dragonballfr.com/watch/<slug> renders real YouTube Cinema Player + HLS + playlist
    const watchRes = await fetch(`${baseUrl}/watch/dbs-beerus-001`, {
      headers: { "X-Forwarded-Host": "tv.dragonballfr.com" },
    });
    expect(watchRes.status).toBe(200);
    const watchHtml = await watchRes.text();
    expect(watchHtml).toContain('<video id="sr-video"');
    expect(watchHtml).toContain("/vendor/hls.min.js");
    expect(watchHtml).toContain("sr-ctrl-play");
    expect(watchHtml).toContain("sr-ctrl-seek");
    expect(watchHtml).toContain("https://wiki.dragonballfr.com/episodes/dbs-beerus-001");

    // 4. Legacy apex URLs 301 redirect to canonical wiki.dragonballfr.com slug URLs
    const legacySeries = await fetch(`${baseUrl}/wiki/episodes/series/DBS_BEERUS`, {
      headers: { "X-Forwarded-Host": "dragonballfr.com" },
      redirect: "manual",
    });
    expect(legacySeries.status).toBe(301);
    expect(legacySeries.headers.get("location")).toBe(
      "https://wiki.dragonballfr.com/series/dragon-ball-super-beerus",
    );

    const legacyEp = await fetch(`${baseUrl}/wiki/episodes/1`, {
      headers: { "X-Forwarded-Host": "dragonballfr.com" },
      redirect: "manual",
    });
    expect(legacyEp.status).toBe(301);
    expect(legacyEp.headers.get("location")).toBe(
      "https://wiki.dragonballfr.com/episodes/dbs-beerus-001",
    );

    // 5. wiki.dragonballfr.com/series/dragon-ball-super-beerus renders cleanly with cross-links to TV
    const wikiSeries = await fetch(`${baseUrl}/series/dragon-ball-super-beerus`, {
      headers: { "X-Forwarded-Host": "wiki.dragonballfr.com" },
    });
    expect(wikiSeries.status).toBe(200);
    const wikiSeriesHtml = await wikiSeries.text();
    expect(wikiSeriesHtml).toContain("Dragon Ball Super: Beerus");
    expect(wikiSeriesHtml).toContain("https://tv.dragonballfr.com/watch/");

    // 6. Broken external dragonball-super.com story URLs rewrite cleanly to cdn.dragonballfr.com
    expect(resolveCdnUrl("https://dragonball-super.com/img/story/st06-01.jpg")).toBe(
      "https://cdn.dragonballfr.com/assets/crawl/dragon-ball-super.com/st06-01.jpg",
    );
  });

  test("new v1 catalog, sources, corpus, ratings, comments & bot RPC endpoints respond cleanly", async () => {
    for (const path of [
      "/api/v1/series",
      "/api/v1/series/dragon-ball-super-beerus",
      "/api/v1/episodes/1/neighbors",
      "/api/v1/movies/dragon-ball-super-broly",
      "/api/v1/characters/son-goku",
      "/api/v1/sagas/saga-beerus",
      "/api/v1/games/dragon-ball-xenoverse-2",
      "/api/v1/sources",
      "/api/v1/corpus/search?q=Beerus",
    ]) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("application/json");
    }

    const health = (await (await fetch(`${baseUrl}/api/v1/health`)).json()) as {
      ok: boolean;
      cache: { mode: string };
    };
    expect(health.ok).toBe(true);
    expect(["redis", "memory"]).toContain(health.cache.mode);

    // Ratings round-trip
    const ratePost = await fetch(`${baseUrl}/api/v1/ratings/episode/1`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-shenron-user-id": "test-user-1" },
      body: JSON.stringify({ score: 5 }),
    });
    expect(ratePost.status).toBe(200);
    const rateJson = (await ratePost.json()) as { count: number; average: number; userScore: number };
    expect(rateJson.count).toBeGreaterThanOrEqual(1);
    expect(rateJson.userScore).toBe(5);

    // Comments + reaction round-trip
    const commentPost = await fetch(`${baseUrl}/api/v1/comments/wiki/episode:1`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-shenron-user-id": "test-user-1" },
      body: JSON.stringify({ body: "Épisode culte de Beerus !" }),
    });
    expect(commentPost.status).toBe(201);
    const createdComment = (await commentPost.json()) as { id: string; body: string };
    expect(createdComment.body).toContain("Beerus");

    const reactRes = await fetch(`${baseUrl}/api/v1/comments/${createdComment.id}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-shenron-user-id": "test-user-1" },
      body: JSON.stringify({ reaction: "like" }),
    });
    expect(reactRes.status).toBe(200);
    const reactJson = (await reactRes.json()) as { reacted: boolean; count: number };
    expect(reactJson.reacted).toBe(true);
    expect(reactJson.count).toBe(1);

    // Bot RPC accepts both `action` and legacy `method`
    const rpcRes = await fetch(`${baseUrl}/api/internal/bot/rpc`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-bot-token",
      },
      body: JSON.stringify({ method: "ping", params: {} }),
    });
    expect(rpcRes.status).toBe(200);
    const rpcJson = (await rpcRes.json()) as { ok: boolean; action: string; method: string };
    expect(rpcJson.ok).toBe(true);
    expect(rpcJson.action).toBe("ping");
  });

  test("Replica AAA surfaces render Discover tabs/pills/upcoming, Watch quickbar/social, Wiki /sources & A-Z", async () => {
    const tvHomeHtml = await (
      await fetch(`${baseUrl}/`, { headers: { "X-Forwarded-Host": "tv.dragonballfr.com" } })
    ).text();
    expect(tvHomeHtml).toContain('id="sr-lang-tabs"');
    expect(tvHomeHtml).toContain("VOSTFR");
    expect(tvHomeHtml).toContain("sr-vf-ribbon");
    expect(tvHomeHtml).toContain("sr-ep-pills");
    expect(tvHomeHtml).toContain("Prochainement");

    const watchHtml = await (
      await fetch(`${baseUrl}/watch/dbs-beerus-001`, {
        headers: { "X-Forwarded-Host": "tv.dragonballfr.com" },
      })
    ).text();
    expect(watchHtml).toContain('id="sr-host-select"');
    expect(watchHtml).toContain('id="sr-ep-select"');
    expect(watchHtml).toContain('id="sr-seek-preview"');
    expect(watchHtml).toContain('id="sr-ratings-panel"');
    expect(watchHtml).toContain('id="sr-comments-panel"');
    expect(watchHtml).toContain("sr-watch-lang-btn");

    const sourcesHtml = await (
      await fetch(`${baseUrl}/sources`, { headers: { "X-Forwarded-Host": "wiki.dragonballfr.com" } })
    ).text();
    expect(sourcesHtml).toContain("Sources canoniques");
    expect(sourcesHtml).toContain("sr-sources-table");

    const epListHtml = await (
      await fetch(`${baseUrl}/episodes?letter=L`, {
        headers: { "X-Forwarded-Host": "wiki.dragonballfr.com" },
      })
    ).text();
    expect(epListHtml).toContain("sr-az-bar");
    expect(epListHtml).toContain("sr-subnav-strip");

    // Auto-indexer status endpoint + signed media proxy SSRF/token check
    const idxRes = await fetch(`${baseUrl}/api/v1/indexer/status`);
    expect(idxRes.status).toBe(200);
    const idxJson = (await idxRes.json()) as {
      ok: boolean;
      coverage: { episodesVisible: number; movies: number; games: number };
      cache: { mode: string };
    };
    expect(idxJson.ok).toBe(true);
    expect(idxJson.coverage.episodesVisible).toBeGreaterThan(0);
    expect(["redis", "memory"]).toContain(idxJson.cache.mode);

    const badProxy = await fetch(`${baseUrl}/api/v1/media/proxy`);
    expect(badProxy.status).toBe(403);

    const badResolve = await fetch(`${baseUrl}/api/v1/stream/resolve?url=${encodeURIComponent("http://127.0.0.1:8000/test")}`);
    expect(badResolve.status).toBe(400);

    // Persistent dev subdomain routing keeps internal path navigation & shows DEV badge
    const devPortalHtml = await (
      await fetch(`${baseUrl}/`, { headers: { "X-Forwarded-Host": "dev.dragonballfr.com" } })
    ).text();
    expect(devPortalHtml).toContain("DEV");
    expect(devPortalHtml).toContain("https://dev.dragonballfr.com/");
    expect(devPortalHtml).toContain('href="/tv"');
    const devTvHtml = await (
      await fetch(`${baseUrl}/tv`, { headers: { "X-Forwarded-Host": "dev.dragonballfr.com" } })
    ).text();
    expect(devTvHtml).toContain("/tv/watch/");

    // Ensure fictional preview.mp4 URLs never appear on Watch page DOM
    expect(watchHtml).not.toContain("/preview.mp4");
    expect(watchHtml).toContain("st01-01.jpg");
  });
});
