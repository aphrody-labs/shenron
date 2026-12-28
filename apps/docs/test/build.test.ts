// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildDocs } from "../scripts/mdx-to-jsx";
import worker from "../worker/index";

const ROOT = resolve(import.meta.dir, "..");

describe("@aphrody/shenron-docs (Multilingual FR/EN/JA MDX -> JSX -> Cloudflare Workers)", () => {
  test("compiles all 48 FR/EN/JA MDX pages, Toriyama brand SVGs, fonts, search indices, and OpenAPI", async () => {
    const res = await buildDocs();
    expect(res.locales).toEqual(["fr", "en", "ja"]);
    expect(res.pages).toBe(48);
    expect(res.jsxFiles).toBe(48);

    for (const locale of ["fr", "en", "ja"] as const) {
      expect(existsSync(join(ROOT, ".generated", "mdx", locale, "index.jsx"))).toBe(true);
      expect(existsSync(join(ROOT, "dist", locale, "index.html"))).toBe(true);
      expect(existsSync(join(ROOT, "dist", locale, "quickstart", "index.html"))).toBe(true);
      expect(existsSync(join(ROOT, "dist", locale, "api", "index.html"))).toBe(true);
      expect(existsSync(join(ROOT, "dist", locale, "api", "mcp", "index.html"))).toBe(true);
      expect(existsSync(join(ROOT, "dist", locale, "client", "index.html"))).toBe(true);
      expect(existsSync(join(ROOT, "dist", locale, "plugins", "index.html"))).toBe(true);
      expect(existsSync(join(ROOT, "dist", locale, "corpus", "index.html"))).toBe(true);
      expect(
        existsSync(join(ROOT, "dist", locale, "corpus", "interviews-toriyama", "index.html")),
      ).toBe(true);
      expect(existsSync(join(ROOT, "dist", "assets", `search-index.${locale}.json`))).toBe(true);
    }

    expect(existsSync(join(ROOT, "dist", "index.html"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "icon.svg"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "openapi.json"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "robots.txt"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "sitemap.xml"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "llms.txt"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "assets", "docs.css"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "assets", "docs.js"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "assets", "fonts", "google-sans-flex-latin.woff2"))).toBe(
      true,
    );

    const frHome = readFileSync(join(ROOT, "dist", "fr", "index.html"), "utf8");
    expect(frHome).toContain('lang="fr"');
    expect(frHome).toContain(
      "<title>Shenron Docs — API Dragon Ball, OpenAPI 3.1, MCP &amp; SDK TypeScript | DBFR</title>",
    );
    expect(frHome).not.toContain("| Shenron Docs | Dragon Ball FR");
    expect(frHome).toContain("shenron-docs-wm");
    expect(frHome).toContain("docs-db-sphere-4");
    expect(frHome.toLowerCase()).toContain('hreflang="ja"');
    expect(frHome).toContain("bun.sh/install");
    expect(frHome).toContain(
      '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"/>',
    );
    expect(frHome).toContain('<meta name="theme-color" content="#0b0f19"/>');
    expect(frHome).toContain('<meta name="keywords"');
    expect(frHome).toContain('property="og:locale:alternate" content="en_US"');
    expect(frHome).toContain('property="og:locale:alternate" content="ja_JP"');
    expect(frHome).toContain('property="og:image"');
    expect(frHome).toContain('property="og:image:width" content="1200"');
    expect(frHome).toContain('property="og:image:height" content="630"');
    expect(frHome).toContain('property="og:image:alt"');
    expect(frHome).toContain('name="twitter:card" content="summary_large_image"');
    expect(frHome).toContain('name="twitter:image:alt"');
    expect(frHome).toContain('type="application/ld+json"');
    expect(frHome).toContain('type="speculationrules"');
    expect(frHome).toContain('"tag":"shenron-docs-prefetch"');
    expect(frHome).toContain('"eagerness":"moderate"');
    expect(frHome).toContain('"@type":"WebSite"');
    expect(frHome).toContain('"@type":"WebAPI"');
    expect(frHome).toContain('"@type":"SoftwareApplication"');
    expect(frHome).toContain('"@type":"BreadcrumbList"');

    const jaHome = readFileSync(join(ROOT, "dist", "ja", "index.html"), "utf8");
    expect(jaHome).toContain('lang="ja"');
    expect(jaHome).toContain("鳥山明");

    const enApi = readFileSync(join(ROOT, "dist", "en", "api", "index.html"), "utf8");
    expect(enApi).toContain("openapi-table");
    expect(enApi).toContain("/api/v1/health");
    expect(enApi).toContain("/api/v1/protocols");
    expect(enApi).toContain("/api/catalog/db");
    expect(enApi).toContain('"@type":"TechArticle"');
    expect(enApi).toContain('"@type":"WebAPI"');
    expect(enApi).toContain('"mainEntityOfPage"');
    expect(enApi).toContain('"dateModified"');
    expect(enApi).not.toContain('"position":3');

    const enMcp = readFileSync(join(ROOT, "dist", "en", "api", "mcp", "index.html"), "utf8");
    expect(enMcp).toContain('"@type":"SoftwareApplication"');
    expect(enMcp).toContain('"item":"https://docs.dragonballfr.com/en/api/"');
    expect(enMcp).toContain('"item":"https://docs.dragonballfr.com/en/api/mcp/"');

    const notFoundHtml = readFileSync(join(ROOT, "dist", "404.html"), "utf8");
    expect(notFoundHtml).toContain('<meta name="robots" content="noindex, nofollow"/>');
    expect(notFoundHtml).not.toContain('rel="canonical"');
    expect(notFoundHtml.toLowerCase()).not.toContain('rel="alternate" hreflang=');
    expect(notFoundHtml).not.toContain('property="og:url"');
    expect(notFoundHtml).not.toContain('type="application/ld+json"');
    expect(notFoundHtml).not.toContain('type="speculationrules"');

    const robotsTxt = readFileSync(join(ROOT, "dist", "robots.txt"), "utf8");
    expect(robotsTxt).toContain("User-agent: *");
    expect(robotsTxt).toContain("Allow: /");
    expect(robotsTxt).toContain("Disallow: /assets/search-index.");
    expect(robotsTxt).toContain("Sitemap: https://docs.dragonballfr.com/sitemap.xml");

    const sitemapXml = readFileSync(join(ROOT, "dist", "sitemap.xml"), "utf8");
    expect(sitemapXml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(sitemapXml).not.toContain("<loc>https://docs.dragonballfr.com/</loc>");
    expect(sitemapXml).toContain("<loc>https://docs.dragonballfr.com/fr/</loc>");
    expect(sitemapXml).toContain("<loc>https://docs.dragonballfr.com/en/</loc>");
    expect(sitemapXml).toContain("<loc>https://docs.dragonballfr.com/ja/</loc>");
    expect(sitemapXml).toContain("<lastmod>");
    expect(sitemapXml).toContain(
      '<xhtml:link rel="alternate" hreflang="fr" href="https://docs.dragonballfr.com/fr/" />',
    );
    expect(sitemapXml).toContain(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://docs.dragonballfr.com/fr/" />',
    );

    const llmsTxt = readFileSync(join(ROOT, "dist", "llms.txt"), "utf8");
    expect(llmsTxt).toContain("https://cdn.dbmedia.fun");
    expect(llmsTxt).toContain("https://docs.dragonballfr.com/sitemap.xml");
    expect(llmsTxt).toContain("https://tv.dragonballfr.com/gallery");
    expect(llmsTxt).toContain("https://dragonballfr.com/assets");
    expect(llmsTxt).toContain("https://dragonballfr.com/api/gallery");
    expect(llmsTxt).toContain("https://dragonballfr.com/api/catalog/db");
    expect(llmsTxt).toContain("https://api.dragonballfr.com/api/v1/protocols");

    const headersFile = readFileSync(join(ROOT, "dist", "_headers"), "utf8");
    expect(headersFile).toContain("X-Content-Type-Options: nosniff");
    expect(headersFile).toContain("Referrer-Policy: strict-origin-when-cross-origin");
    expect(headersFile).toContain("X-Frame-Options: DENY");
    expect(headersFile).toContain("/assets/search-index.*\n  X-Robots-Tag: noindex");
    expect(headersFile).toContain("/404.html\n  X-Robots-Tag: noindex");

    const openApi = JSON.parse(readFileSync(join(ROOT, "dist", "openapi.json"), "utf8")) as {
      openapi: string;
    };
    expect(openApi.openapi).toBe("3.1.0");
  });

  test("Cloudflare Worker serves /health, /openapi.json, /llms.txt, and localized legacy redirects", async () => {
    const env = {
      ASSETS: {
        async fetch(request: Request) {
          const url = new URL(request.url);
          if (url.pathname === "/openapi.json") {
            return new Response(readFileSync(join(ROOT, "dist", "openapi.json"), "utf8"));
          }
          if (url.pathname === "/llms.txt") {
            return new Response(readFileSync(join(ROOT, "dist", "llms.txt"), "utf8"));
          }
          if (url.pathname === "/robots.txt") {
            return new Response(readFileSync(join(ROOT, "dist", "robots.txt"), "utf8"));
          }
          return new Response("<h1>Shenron Docs</h1>", {
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        },
      },
    };

    const health = await worker.fetch(new Request("https://docs.dragonballfr.com/health"), env);
    expect(health.status).toBe(200);
    expect(health.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(health.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(health.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const preflight = await worker.fetch(
      new Request("https://docs.dragonballfr.com/openapi.json", { method: "OPTIONS" }),
      env,
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const spec = await worker.fetch(new Request("https://docs.dragonballfr.com/openapi.json"), env);
    expect(spec.status).toBe(200);
    expect(spec.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const llms = await worker.fetch(new Request("https://docs.dragonballfr.com/llms.txt"), env);
    expect(llms.status).toBe(200);
    expect(await llms.text()).toContain("https://docs.dragonballfr.com/fr/");

    const robots = await worker.fetch(new Request("https://docs.dragonballfr.com/robots.txt"), env);
    expect(robots.status).toBe(200);
    expect(robots.headers.get("Content-Type")).toContain("text/plain");
    expect(await robots.text()).toContain("Sitemap: https://docs.dragonballfr.com/sitemap.xml");

    const legacyEn = await worker.fetch(
      new Request("https://docs.dragonballfr.com/api/mcp", {
        headers: { "Accept-Language": "en-US,en;q=0.9" },
      }),
      env,
    );
    expect(legacyEn.status).toBe(302);
    expect(legacyEn.headers.get("Location")).toBe("https://docs.dragonballfr.com/en/api/mcp/");

    const legacyJa = await worker.fetch(
      new Request("https://docs.dragonballfr.com/quickstart", {
        headers: { "Accept-Language": "ja,en;q=0.5" },
      }),
      env,
    );
    expect(legacyJa.status).toBe(302);
    expect(legacyJa.headers.get("Location")).toBe("https://docs.dragonballfr.com/ja/quickstart/");
  });
});
