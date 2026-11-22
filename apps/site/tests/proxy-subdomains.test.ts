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

describe("proxy subdomain routing (wiki. and tv.)", () => {
  test("wiki.dragonballfr.com/ rewrites to /wiki preserving query without canonical redirect", async () => {
    const response = await proxy(hostRequest("wiki.dragonballfr.com", "/?q=goku"));
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://wiki.dragonballfr.com/wiki?q=goku",
    );
    expect(response.headers.get("cache-control")).toBe(SHARED);
  });

  test("wiki.dragonballfr.com normalizes uppercase and explicit port", async () => {
    const response = await proxy(hostRequest("WIKI.DRAGONBALLFR.COM:443", "/"));
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toContain("/wiki");
  });

  test("wiki.dragonballfr.com subpaths pass through without redirecting to canonical host", async () => {
    for (const path of ["/wiki", "/wiki/episodes"]) {
      const response = await proxy(hostRequest("wiki.dragonballfr.com", path));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.get("cache-control")).toBe(SHARED);
    }
  });

  test("tv.dragonballfr.com/ rewrites to /tv preserving query without canonical redirect", async () => {
    const response = await proxy(hostRequest("tv.dragonballfr.com", "/?episode=875"));
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://tv.dragonballfr.com/tv?episode=875",
    );
    expect(response.headers.get("cache-control")).toBeNull();
  });

  test("tv.dragonballfr.com subpaths pass through without redirecting to canonical host", async () => {
    for (const path of ["/tv", "/watch/875"]) {
      const response = await proxy(hostRequest("tv.dragonballfr.com", path));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-next")).toBe("1");
    }
  });

  test("unlisted alias hosts still 308 redirect to canonical dragonballfr.com", async () => {
    for (const host of ["www.dragonballfr.com", "preview.dragonballfr.com"]) {
      const response = await proxy(hostRequest(host, "/wiki/episodes?page=2"));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(
        "https://dragonballfr.com/wiki/episodes?page=2",
      );
    }
  });

  test("admin paths remain gated on dedicated subdomains", async () => {
    const response = await proxy(hostRequest("wiki.dragonballfr.com", "/admin"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://wiki.dragonballfr.com/");
  });
});
