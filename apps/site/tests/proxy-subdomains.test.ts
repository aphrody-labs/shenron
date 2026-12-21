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
  test("wiki.dragonballfr.com redirects encyclopedia paths to apex and TV paths to tv.dragonballfr.com", async () => {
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
      "https://tv.dragonballfr.com/series/dragon-ball-super-beerus",
    );

    const timeline = await proxy(hostRequest("wiki.dragonballfr.com", "/chronologie"));
    expect(timeline.status).toBe(308);
    expect(timeline.headers.get("location")).toBe("https://tv.dragonballfr.com/timeline");

    const gallery = await proxy(hostRequest("wiki.dragonballfr.com", "/gallery"));
    expect(gallery.status).toBe(308);
    expect(gallery.headers.get("location")).toBe("https://tv.dragonballfr.com/gallery");

    const galerie = await proxy(hostRequest("wiki.dragonballfr.com", "/galerie"));
    expect(galerie.status).toBe(308);
    expect(galerie.headers.get("location")).toBe("https://tv.dragonballfr.com/gallery");
  });

  test("tv.dragonballfr.com serves TV routes directly via internal rewrite", async () => {
    const root = await proxy(hostRequest("tv.dragonballfr.com", "/?ep=875"));
    expect(root.status).toBe(200);
    expect(root.headers.get("x-shenron-surface")).toBe("tv");
    expect(root.headers.get("x-middleware-rewrite")).toBe("https://tv.dragonballfr.com/tv?ep=875");

    const watch = await proxy(
      hostRequest("tv.dragonballfr.com", "/watch/dragon-ball-super-beerus-ep-1"),
    );
    expect(watch.status).toBe(200);
    expect(watch.headers.get("x-middleware-rewrite")).toBe(
      "https://tv.dragonballfr.com/tv/watch/dragon-ball-super-beerus-ep-1",
    );

    const movies = await proxy(hostRequest("tv.dragonballfr.com", "/movies"));
    expect(movies.status).toBe(200);
    expect(movies.headers.get("x-middleware-rewrite")).toBe(
      "https://tv.dragonballfr.com/tv/movies",
    );

    const timeline = await proxy(hostRequest("tv.dragonballfr.com", "/timeline"));
    expect(timeline.status).toBe(200);
    expect(timeline.headers.get("x-middleware-rewrite")).toBe(
      "https://tv.dragonballfr.com/tv/timeline",
    );
  });

  test("apex /wiki/episodes, /wiki/movies, /wiki/timeline and /tv redirect to tv.dragonballfr.com", async () => {
    const cases: Array<[string, string]> = [
      ["/tv", "https://tv.dragonballfr.com/"],
      ["/gallery", "https://tv.dragonballfr.com/gallery"],
      ["/galerie", "https://tv.dragonballfr.com/gallery"],
      ["/gallery/goku", "https://tv.dragonballfr.com/gallery/goku"],
      ["/galerie/goku", "https://tv.dragonballfr.com/gallery/goku"],
      ["/wiki/episodes", "https://tv.dragonballfr.com/"],
      ["/wiki/episodes/875", "https://tv.dragonballfr.com/watch/875"],
      ["/movies", "https://tv.dragonballfr.com/movies"],
      ["/movies/broly", "https://tv.dragonballfr.com/movies/broly"],
      ["/films", "https://tv.dragonballfr.com/movies"],
      ["/wiki/movies", "https://tv.dragonballfr.com/movies"],
      ["/wiki/movies/broly", "https://tv.dragonballfr.com/movies/broly"],
      ["/wiki/timeline", "https://tv.dragonballfr.com/timeline"],
    ];
    for (const [path, expected] of cases) {
      const response = await proxy(hostRequest("dragonballfr.com", path));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(expected);
    }
  });

  test("manga, studio, koharu, games, admin, and www subdomains redirect with 308 to apex", async () => {
    const cases: Array<[string, string, string]> = [
      ["manga.dragonballfr.com", "/", "https://dragonballfr.com/wiki/manga"],
      ["studio.dragonballfr.com", "/", "https://dragonballfr.com/studio"],
      ["koharu.dragonballfr.com", "/work", "https://dragonballfr.com/studio/work"],
      ["games.dragonballfr.com", "/", "https://dragonballfr.com/games"],
      ["admin.dragonballfr.com", "/services", "https://dragonballfr.com/admin/services"],
      ["www.dragonballfr.com", "/wiki/manga?page=2", "https://dragonballfr.com/wiki/manga?page=2"],
    ];
    for (const [host, path, expected] of cases) {
      const response = await proxy(hostRequest(host, path));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(expected);
    }
  });

  test("dragonballfr.com and dev.dragonballfr.com serve encyclopedia pages directly without redirecting", async () => {
    for (const host of ["dragonballfr.com", "dev.dragonballfr.com"]) {
      const response = await proxy(hostRequest(host, "/wiki/manga"));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.get("cache-control")).toBe(SHARED);
    }
  });

  test("admin paths stay gated on the canonical origin", async () => {
    const response = await proxy(hostRequest("dragonballfr.com", "/admin"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://dragonballfr.com/");
  });
});
