// SPDX-License-Identifier: Apache-2.0
import { beforeAll, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

mock.module("server-only", () => ({}));
mock.module("@/lib/env", () => ({ env: { SHENRON_SITE_SURFACE: "site" } }));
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
  test("wiki.dragonballfr.com redirects permanently (308) to dragonballfr.com/wiki/*", async () => {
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
      "https://dragonballfr.com/wiki/episodes/series/DBS_BEERUS",
    );
  });

  test("tv, manga, studio, koharu, games, admin, and www subdomains redirect with 308 to apex", async () => {
    const cases: Array<[string, string, string]> = [
      ["tv.dragonballfr.com", "/?ep=875", "https://dragonballfr.com/tv?ep=875"],
      [
        "tv.dragonballfr.com",
        "/watch/dragon-ball-super-beerus-ep-1",
        "https://dragonballfr.com/tv/watch/dragon-ball-super-beerus-ep-1",
      ],
      ["manga.dragonballfr.com", "/", "https://dragonballfr.com/wiki/manga"],
      ["studio.dragonballfr.com", "/", "https://dragonballfr.com/studio"],
      ["koharu.dragonballfr.com", "/work", "https://dragonballfr.com/studio/work"],
      ["games.dragonballfr.com", "/", "https://dragonballfr.com/games"],
      ["admin.dragonballfr.com", "/services", "https://dragonballfr.com/admin/services"],
      ["www.dragonballfr.com", "/wiki/episodes?page=2", "https://dragonballfr.com/wiki/episodes?page=2"],
    ];
    for (const [host, path, expected] of cases) {
      const response = await proxy(hostRequest(host, path));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(expected);
    }
  });

  test("dragonballfr.com and dev.dragonballfr.com serve pages directly without redirecting", async () => {
    for (const host of ["dragonballfr.com", "dev.dragonballfr.com"]) {
      const response = await proxy(hostRequest(host, "/wiki/episodes"));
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
