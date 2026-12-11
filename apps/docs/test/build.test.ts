// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildDocs } from "../scripts/mdx-to-jsx";
import worker from "../worker/index";

const ROOT = resolve(import.meta.dir, "..");

describe("@aphrody/shenron-docs (MDX -> JSX -> Cloudflare Workers Static Assets)", () => {
  test("compiles all MDX pages to JSX and renders sober HTML + openapi.json", async () => {
    const res = await buildDocs();
    expect(res.pages).toBeGreaterThanOrEqual(8);
    expect(existsSync(join(ROOT, ".generated", "mdx", "index.jsx"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "index.html"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "api", "index.html"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "client", "index.html"))).toBe(true);
    expect(existsSync(join(ROOT, "dist", "openapi.json"))).toBe(true);

    const homeHtml = readFileSync(join(ROOT, "dist", "index.html"), "utf8");
    expect(homeHtml).toContain("Shenron Docs");
    expect(homeHtml).toContain("@aphrody/shenron-client");
    expect(homeHtml).toContain('<h2 id="surfaces">Surfaces</h2>');
    expect(homeHtml).toContain('<h2 id="quick-example">Quick Example</h2>');

    const headersPath = join(ROOT, "dist", "_headers");
    expect(existsSync(headersPath)).toBe(true);
    const headersFile = readFileSync(headersPath, "utf8");
    expect(headersFile).toContain("X-Content-Type-Options: nosniff");
    expect(headersFile).toContain("Referrer-Policy: strict-origin-when-cross-origin");
    expect(headersFile).toContain("X-Frame-Options: DENY");

    const openApi = JSON.parse(readFileSync(join(ROOT, "dist", "openapi.json"), "utf8")) as {
      openapi: string;
    };
    expect(openApi.openapi).toBe("3.1.0");
  });

  test("Cloudflare Worker serves /health and /openapi.json with CORS and security headers", async () => {
    const env = {
      ASSETS: {
        async fetch(request: Request) {
          const url = new URL(request.url);
          if (url.pathname === "/openapi.json") {
            return new Response(readFileSync(join(ROOT, "dist", "openapi.json"), "utf8"));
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

    const spec = await worker.fetch(new Request("https://docs.dragonballfr.com/openapi.json"), env);
    expect(spec.status).toBe(200);
    expect(spec.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});
