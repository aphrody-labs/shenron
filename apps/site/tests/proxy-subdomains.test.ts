// SPDX-License-Identifier: Apache-2.0
import { beforeAll, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

mock.module("server-only", () => ({}));
mock.module("@/lib/env", () => ({ env: {} }));
mock.module("@/lib/wiki-launch-config", () => ({
  getLaunchConfig: async () => ({ openKeys: [], access: {} }),
}));

const SHARED = "public, max-age=0, s-maxage=60, stale-while-revalidate=600";

let proxy: (request: NextRequest) => Promise<Response>;

beforeAll(async () => {
  ({ proxy } = await import("../src/proxy"));
});

function hostRequest(
  host: string,
  path: string,
  init: ConstructorParameters<typeof NextRequest>[1] = {},
): NextRequest {
  const headers = new Headers(init?.headers);
  headers.set("host", host);
  return new NextRequest(`https://${host}${path}`, { ...init, headers });
}

describe("proxy consolidated origin & 308 subdomain redirects", () => {
  test("wiki.dragonballfr.com redirects encyclopedia paths to apex and media paths to dbmedia.fun", async () => {
    const root = await proxy(hostRequest("wiki.dragonballfr.com", "/?q=goku"));
    expect(root.status).toBe(308);
    expect(root.headers.get("location")).toBe("https://dragonballfr.com/wiki?q=goku");

    const chars = await proxy(hostRequest("WIKI.DRAGONBALLFR.COM:443", "/personnages"));
    expect(chars.status).toBe(308);
    expect(chars.headers.get("location")).toBe("https://dragonballfr.com/wiki/characters");

    const series = await proxy(
      hostRequest("wiki.dragonballfr.com", "/series/dragon-ball-super-beerus"),
    );
    expect(series.status).toBe(308);
    expect(series.headers.get("location")).toBe(
      "https://dbmedia.fun/series/dragon-ball-super-beerus",
    );

    const timeline = await proxy(hostRequest("wiki.dragonballfr.com", "/chronologie"));
    expect(timeline.status).toBe(308);
    expect(timeline.headers.get("location")).toBe("https://dbmedia.fun/timeline");

    const gallery = await proxy(hostRequest("wiki.dragonballfr.com", "/gallery"));
    expect(gallery.status).toBe(308);
    expect(gallery.headers.get("location")).toBe("https://dbmedia.fun/gallery");

    const galerie = await proxy(hostRequest("wiki.dragonballfr.com", "/galerie"));
    expect(galerie.status).toBe(308);
    expect(galerie.headers.get("location")).toBe("https://dbmedia.fun/gallery");

    const manga = await proxy(hostRequest("wiki.dragonballfr.com", "/manga/volume/1"));
    expect(manga.status).toBe(308);
    expect(manga.headers.get("location")).toBe("https://dbmedia.fun/manga/volume/1");

    const databooks = await proxy(hostRequest("wiki.dragonballfr.com", "/databooks/19"));
    expect(databooks.status).toBe(308);
    expect(databooks.headers.get("location")).toBe("https://dbmedia.fun/databooks/19");
  });

  test("dbmedia.fun serves all media routes directly via internal rewrite", async () => {
    const root = await proxy(hostRequest("dbmedia.fun", "/?ep=875"));
    expect(root.status).toBe(200);
    expect(root.headers.get("x-shenron-surface")).toBe("tv");
    expect(root.headers.get("x-shenron-media-domain")).toBe("dbmedia.fun");
    expect(root.headers.get("x-middleware-rewrite")).toBe("https://dbmedia.fun/tv?ep=875");

    const watch = await proxy(
      hostRequest("dbmedia.fun", "/watch/dragon-ball-super-beerus-ep-1"),
    );
    expect(watch.status).toBe(200);
    expect(watch.headers.get("x-middleware-rewrite")).toBe(
      "https://dbmedia.fun/tv/watch/dragon-ball-super-beerus-ep-1",
    );

    const movies = await proxy(hostRequest("dbmedia.fun", "/movies"));
    expect(movies.status).toBe(200);
    expect(movies.headers.get("x-middleware-rewrite")).toBe("https://dbmedia.fun/tv/movies");

    const timeline = await proxy(hostRequest("dbmedia.fun", "/timeline"));
    expect(timeline.status).toBe(200);
    expect(timeline.headers.get("x-middleware-rewrite")).toBe("https://dbmedia.fun/tv/timeline");

    const manga = await proxy(hostRequest("dbmedia.fun", "/manga/volume/42"));
    expect(manga.status).toBe(200);
    expect(manga.headers.get("x-shenron-surface")).toBe("media");
    expect(manga.headers.get("x-middleware-rewrite")).toBe(
      "https://dbmedia.fun/wiki/manga/volume/42",
    );
    expect(manga.headers.get("cache-control")).toBe(SHARED);

    const databooks = await proxy(hostRequest("dbmedia.fun", "/databooks/7"));
    expect(databooks.status).toBe(200);
    expect(databooks.headers.get("x-middleware-rewrite")).toBe(
      "https://dbmedia.fun/wiki/databooks/7",
    );

    const gifs = await proxy(hostRequest("dbmedia.fun", "/gifs"));
    expect(gifs.status).toBe(200);
    expect(gifs.headers.get("x-middleware-rewrite")).toBe("https://dbmedia.fun/wiki/gifs");

    const music = await proxy(hostRequest("dbmedia.fun", "/music"));
    expect(music.status).toBe(200);
    expect(music.headers.get("x-middleware-rewrite")).toBe("https://dbmedia.fun/wiki/music");

    const nonMedia = await proxy(hostRequest("dbmedia.fun", "/wiki/characters/son-goku"));
    expect(nonMedia.status).toBe(308);
    expect(nonMedia.headers.get("location")).toBe(
      "https://dragonballfr.com/wiki/characters/son-goku",
    );
  });

  test("tv.dragonballfr.com, www.dbmedia.fun, tv.dbmedia.fun, and manga.dbmedia.fun redirect 1-hop 308 to dbmedia.fun", async () => {
    const cases: Array<[string, string, string]> = [
      ["tv.dragonballfr.com", "/", "https://dbmedia.fun/"],
      ["tv.dragonballfr.com", "/movies/broly", "https://dbmedia.fun/movies/broly"],
      ["tv.dragonballfr.com", "/films", "https://dbmedia.fun/movies"],
      ["tv.dragonballfr.com", "/chronologie", "https://dbmedia.fun/timeline"],
      ["tv.dragonballfr.com", "/watch/875?lang=vostfr", "https://dbmedia.fun/watch/875?lang=vostfr"],
      ["www.dbmedia.fun", "/manga/1", "https://dbmedia.fun/manga/1"],
      ["tv.dbmedia.fun", "/movies", "https://dbmedia.fun/movies"],
      ["manga.dbmedia.fun", "/", "https://dbmedia.fun/manga"],
      ["manga.dbmedia.fun", "/volume/1", "https://dbmedia.fun/manga/volume/1"],
    ];
    for (const [host, path, expected] of cases) {
      const response = await proxy(hostRequest(host, path));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(expected);
    }
  });

  test("apex media routes redirect 1-hop 308 to dbmedia.fun", async () => {
    const cases: Array<[string, string]> = [
      ["/tv", "https://dbmedia.fun/"],
      ["/gallery", "https://dbmedia.fun/gallery"],
      ["/galerie", "https://dbmedia.fun/gallery"],
      ["/gallery/goku", "https://dbmedia.fun/gallery/goku"],
      ["/galerie/goku", "https://dbmedia.fun/gallery/goku"],
      ["/wiki/episodes", "https://dbmedia.fun/"],
      ["/wiki/episodes/875", "https://dbmedia.fun/watch/875"],
      ["/movies", "https://dbmedia.fun/movies"],
      ["/movies/broly", "https://dbmedia.fun/movies/broly"],
      ["/films", "https://dbmedia.fun/movies"],
      ["/wiki/movies", "https://dbmedia.fun/movies"],
      ["/wiki/movies/broly", "https://dbmedia.fun/movies/broly"],
      ["/wiki/timeline", "https://dbmedia.fun/timeline"],
      ["/wiki/manga", "https://dbmedia.fun/manga"],
      ["/wiki/manga/volume/1", "https://dbmedia.fun/manga/volume/1"],
      ["/wiki/databooks", "https://dbmedia.fun/databooks"],
      ["/wiki/databooks/19", "https://dbmedia.fun/databooks/19"],
      ["/databooks/19", "https://dbmedia.fun/databooks/19"],
      ["/wiki/gifs", "https://dbmedia.fun/gifs"],
      ["/wiki/music", "https://dbmedia.fun/music"],
      ["/publications/nozawa-yamaguchi-sdbh-ja", "https://dbmedia.fun/publications/nozawa-yamaguchi-sdbh-ja"],
    ];
    for (const [path, expected] of cases) {
      const response = await proxy(hostRequest("dragonballfr.com", path));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(expected);
    }
  });

  test("manga, studio, koharu, games, admin, and www subdomains redirect with 308 to their canonical domain", async () => {
    const cases: Array<[string, string, string]> = [
      ["manga.dragonballfr.com", "/", "https://dbmedia.fun/manga"],
      ["studio.dragonballfr.com", "/", "https://dragonballfr.com/studio"],
      ["koharu.dragonballfr.com", "/work", "https://dragonballfr.com/studio/work"],
      ["games.dragonballfr.com", "/", "https://dragonballfr.com/games"],
      ["admin.dragonballfr.com", "/services", "https://dragonballfr.com/admin/services"],
      ["www.dragonballfr.com", "/wiki/manga?page=2", "https://dbmedia.fun/manga?page=2"],
      ["www.dragonballfr.com", "/wiki", "https://dragonballfr.com/wiki"],
    ];
    for (const [host, path, expected] of cases) {
      const response = await proxy(hostRequest(host, path));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(expected);
    }
  });

  test("dragonballfr.com and dev.dragonballfr.com serve encyclopedia pages directly without redirecting", async () => {
    for (const host of ["dragonballfr.com", "dev.dragonballfr.com"]) {
      const response = await proxy(hostRequest(host, "/wiki"));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.get("cache-control")).toBe(SHARED);
    }
  });

  test("RSC prefetch on apex media paths skips cross-origin 308 to avoid browser CORS errors", async () => {
    const response = await proxy(
      hostRequest("dragonballfr.com", "/wiki/manga", { headers: { rsc: "1" } }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  test("admin paths stay gated on the canonical origin", async () => {
    const response = await proxy(hostRequest("dragonballfr.com", "/admin"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://dragonballfr.com/");
  });
});
