// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createBackendRouteTable } from "../src/api/backend-routes";
import { createBackendDataStore } from "../src/api/data-store";
import { serveFront } from "../src/front";

const tmpRoot = mkdtempSync(join(tmpdir(), "shenron-unified-front-"));
const publicDir = join(tmpRoot, "public");
const distDir = join(tmpRoot, ".next-standalone");
mkdirSync(join(distDir, "static", "chunks"), { recursive: true });
mkdirSync(publicDir, { recursive: true });
writeFileSync(join(distDir, "static", "chunks", "app.js"), "console.log('shenron');");
writeFileSync(join(publicDir, "robots.txt"), "User-agent: *\nAllow: /\n");

describe("unified front server + API routes + subdomain 308", () => {
  let server: ReturnType<typeof serveFront>;
  let upstreamNext: ReturnType<typeof Bun.serve>;
  const store = createBackendDataStore({});
  let base: string;

  beforeAll(() => {
    upstreamNext = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(req) {
        const url = new URL(req.url);
        return new Response(
          `<!doctype html><title>Shenron</title><main data-path="${url.pathname}" data-fh="${req.headers.get("x-forwarded-host") ?? ""}"></main>`,
          { headers: { "content-type": "text/html; charset=utf-8" } },
        );
      },
    });

    server = serveFront({
      hostname: "127.0.0.1",
      port: 0,
      layout: { dist: distDir, publicDir },
      local: async () => null,
      routes: createBackendRouteTable({ store, env: {} }),
      host: null,
      nextPort: upstreamNext.port,
      ready: () => true,
    });
    base = `http://127.0.0.1:${server.port}`;
  });

  afterAll(async () => {
    void server.stop(true);
    void upstreamNext.stop(true);
    await store.close();
    rmSync(tmpRoot, { recursive: true, force: true });
  });

  test("serves /_next/static/* with immutable cache headers directly from dist", async () => {
    const res = await fetch(`${base}/_next/static/chunks/app.js`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("console.log('shenron');");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  });

  test("relays apex dragonballfr.com and dev.dragonballfr.com directly to Next standalone", async () => {
    for (const host of ["dragonballfr.com", "dev.dragonballfr.com"]) {
      const res = await fetch(`${base}/wiki/characters`, {
        headers: { "x-forwarded-host": host },
        redirect: "manual",
      });
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain(`data-path="/wiki/characters"`);
      expect(html).toContain(`data-fh="${host}"`);
    }
  });

  test("redirects all legacy content subdomains with 308 and passes tv.dragonballfr.com directly", async () => {
    const tvRes = await fetch(`${base}/series/dragon-ball-super-beerus?sort=asc`, {
      headers: { "x-forwarded-host": "tv.dragonballfr.com" },
      redirect: "manual",
    });
    expect(tvRes.status).toBe(200);

    const cases: Array<[string, string, string]> = [
      ["www.dragonballfr.com", "/tv", "https://dragonballfr.com/tv"],
      ["wiki.dragonballfr.com", "/personnages", "https://dragonballfr.com/wiki/characters"],
      ["wiki.dragonballfr.com", "/episodes", "https://tv.dragonballfr.com/"],
      ["manga.dragonballfr.com", "/", "https://dragonballfr.com/wiki/manga"],
      ["studio.dragonballfr.com", "/", "https://dragonballfr.com/studio"],
      ["koharu.dragonballfr.com", "/work", "https://dragonballfr.com/studio/work"],
      ["games.dragonballfr.com", "/", "https://dragonballfr.com/games"],
      ["admin.dragonballfr.com", "/", "https://dragonballfr.com/admin"],
    ];
    for (const [host, path, expectedLocation] of cases) {
      const res = await fetch(`${base}${path}`, {
        headers: { "x-forwarded-host": host },
        redirect: "manual",
      });
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe(expectedLocation);
    }
  });

  test("serves /api/v1/health with 200 JSON on both apex and api.dragonballfr.com", async () => {
    for (const host of ["dragonballfr.com", "api.dragonballfr.com"]) {
      const res = await fetch(`${base}/api/v1/health`, {
        headers: { "x-forwarded-host": host },
        redirect: "manual",
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as { ok?: boolean };
      expect(body.ok).toBe(true);
    }
  });
});
