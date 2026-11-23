// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createBackendRouteTable } from "../src/api/backend-routes";
import { createBackendDataStore } from "../src/api/data-store";
import { RealtimeEnrichmentEngine } from "../src/api/realtime-crawler";
import { serveFront } from "../src/front";

describe("RealtimeEnrichmentEngine (Redis -> Postgres -> Web Crawl -> SSE)", () => {
  let dir: string;
  let baseUrl: string;
  let server: ReturnType<typeof serveFront>;
  let webHits = 0;

  const store = createBackendDataStore({});

  const fakeFetcher = (async (input: string | URL | Request) => {
    const urlStr = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (urlStr.includes("graphql.anilist.co")) {
      webHits++;
      return Response.json({
        data: {
          Media: {
            id: 21175,
            idMal: 30694,
            coverImage: { large: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/b21175.jpg" },
            streamingEpisodes: [
              {
                title: "Episode 1 - Real Time Crawled Still",
                thumbnail: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/ep1.jpg",
              },
            ],
          },
        },
      });
    }
    if (urlStr.includes("api.jikan.moe")) {
      webHits++;
      return Response.json({
        data: {
          mal_id: 1,
          title_japanese: "平和の報酬 1億ゼニーは誰の手に!?",
          title_romanji: "Heiwa no Houshuu",
          synopsis: "Real-time crawled synopsis from Jikan",
          score: 7.4,
          filler: false,
          recap: false,
        },
      });
    }
    if (urlStr.includes("fr.wikipedia.org")) {
      return Response.json({
        extract: "Dragon Ball Super est une série d'animation japonaise.",
        content_urls: { desktop: { page: "https://fr.wikipedia.org/wiki/Dragon_Ball_Super" } },
      });
    }
    if (urlStr.includes("/catalog/gifs/index.json")) {
      return Response.json({
        items: [
          {
            id: "goku-punch",
            key: "1-goku-punch",
            episodeId: 1,
            gifUrl: "https://cdn.dragonballfr.com/media/episodes/1/goku-punch.gif",
            posterUrl: "https://cdn.dragonballfr.com/media/episodes/1/goku-punch.webp",
            width: 480,
            height: 270,
            startSeconds: 120,
            durationSeconds: 3,
          },
        ],
      });
    }
    if (urlStr.includes("api.steampowered.com/ISteamUserStats")) {
      return Response.json({ response: { player_count: 1420 } });
    }
    if (urlStr.includes("store.steampowered.com/api/appdetails")) {
      return Response.json({
        454650: {
          success: true,
          data: {
            name: "DRAGON BALL XENOVERSE 2",
            header_image: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/454650/header.jpg",
            short_description: "Jeu d'action-combat Dragon Ball",
          },
        },
      });
    }
    return new Response(null, { status: 404 });
  }) as typeof fetch;

  const crawler = new RealtimeEnrichmentEngine({
    store,
    env: { NODE_ENV: "development" },
    fetcher: fakeFetcher,
  });

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "shenron-realtime-crawler-"));
    mkdirSync(join(dir, "public"), { recursive: true });
    server = serveFront({
      hostname: "127.0.0.1",
      port: 0,
      layout: { publicDir: join(dir, "public") },
      local: async () => null,
      routes: createBackendRouteTable({ store, crawler, env: {} }),
      host: null,
      ssr: async () => new Response("ok"),
    });
    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(async () => {
    crawler.close();
    void server.stop(true);
    await store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  test("GET /api/v1/tv/enrichment/:id crawls GIF catalog & web on miss, then hits Redis on 2nd request", async () => {
    const first = await fetch(`${baseUrl}/api/v1/tv/enrichment/1`);
    expect(first.status).toBe(200);
    const body1 = (await first.json()) as {
      ok: boolean;
      episodeId: number;
      gifs: Array<{ id: string }>;
      frames: Array<{ url: string }>;
      source: string;
    };
    expect(body1.ok).toBe(true);
    expect(body1.episodeId).toBe(1);
    expect(body1.gifs.length).toBe(1);
    expect(body1.gifs[0]!.id).toBe("goku-punch");
    expect(body1.frames.length).toBeGreaterThan(0);

    const hitsAfterFirst = webHits;
    const second = await fetch(`${baseUrl}/api/v1/tv/enrichment/1`);
    expect(second.status).toBe(200);
    const body2 = (await second.json()) as { source: string };
    expect(body2.source).toBe("redis");
    expect(webHits).toBe(hitsAfterFirst);
  });

  test("POST /api/v1/crawl/enrich crawls unknown episode metadata via AniList/Jikan", async () => {
    const res = await fetch(`${baseUrl}/api/v1/crawl/enrich`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "episode", id: "420", force: true }),
    });
    expect(res.status).toBe(200);
    const payload = (await res.json()) as {
      ok: boolean;
      episodeId: number;
      source: string;
      crawledFrom: string[];
      titleJa: string | null;
      synopsis: string | null;
      frames: Array<{ url: string }>;
    };
    expect(payload.ok).toBe(true);
    expect(payload.episodeId).toBe(420);
    expect(payload.source).toBe("web-crawl");
    expect(payload.crawledFrom).toContain("anilist");
    expect(payload.titleJa).toBe("平和の報酬 1億ゼニーは誰の手に!?");
    expect(payload.frames.length).toBe(1);
  });

  test("GET /api/v1/games/preload resolves real WASM modules, VFS manifest, and Steam live counts", async () => {
    const res = await fetch(`${baseUrl}/api/v1/games/preload?slug=dbxv2`);
    expect(res.status).toBe(200);
    const payload = (await res.json()) as {
      ok: boolean;
      wasmModules: Array<{ id: string; wasmUrl: string }>;
      cdnGames: Array<{ slug: string; onlinePlayers: number | null; headerImage: string | null }>;
      vfs: { manifestUrl: string };
    };
    expect(payload.ok).toBe(true);
    expect(payload.vfs.manifestUrl).toBe("/api/v1/games/cdn/manifest");
    expect(payload.wasmModules.length).toBeGreaterThan(0);
    expect(payload.cdnGames.length).toBe(1);
    expect(payload.cdnGames[0]!.slug).toBe("dbxv2");
    expect(payload.cdnGames[0]!.onlinePlayers).toBe(1420);
    expect(payload.cdnGames[0]!.headerImage).toContain("steamstatic.com");
  });

  test("GET /api/v1/crawl/stream delivers real-time SSE enrichment event", async () => {
    const ctrl = new AbortController();
    const res = await fetch(`${baseUrl}/api/v1/crawl/stream?kind=episode&id=1`, {
      signal: ctrl.signal,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let chunkText = "";
    for (let i = 0; i < 4; i++) {
      const { value, done } = await reader.read();
      if (done) break;
      chunkText += decoder.decode(value, { stream: true });
      if (chunkText.includes("event: enrichment")) break;
    }
    ctrl.abort();
    expect(chunkText).toContain("event: enrichment");
    expect(chunkText).toContain('"episodeId":1'.replace("episodeId", "id"));
  });
});
