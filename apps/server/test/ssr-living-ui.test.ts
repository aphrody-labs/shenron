// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createBackendRouteTable } from "../src/api/backend-routes";
import { createBackendDataStore } from "../src/api/data-store";
import { serveFront } from "../src/front";
import { createSsrHandler } from "../src/ssr/render";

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
      routes: createBackendRouteTable({ store }),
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
});
