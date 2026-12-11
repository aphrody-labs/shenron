// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { WIKI_CATEGORIES } from "@aphrody/shenron-db/constants";
import { createMemoryRateLimiter, createPublicCache, noopInvalidation } from "../src/http";
import { createShenronElysiaServer } from "../src/server/elysia";

function minimalPorts() {
  const rows = [{ id: 1, name: "Son Goku", slug: "son-goku" }];
  return {
    publicCache: createPublicCache(),
    rateLimit: createMemoryRateLimiter(),
    invalidation: noopInvalidation,
    cors: { allowedOrigins: ["*"] },
    clientIp: () => "127.0.0.1",
    isDirectLoopback: () => true,
    wiki: {
      async categories() {
        return WIKI_CATEGORIES.map(({ name, label }) => ({
          name,
          label,
          total: name === "characters" ? 10 : 0,
        }));
      },
      async list() {
        return { items: rows, total: rows.length };
      },
      async get() {
        return rows[0] ?? null;
      },
    },
  };
}

describe("createShenronElysiaServer (Elysia 1.4 + OpenAPI 3.1 + Bun 1.4.5+)", () => {
  test("serves contract endpoints and OpenAPI 3.1 spec via Elysia handle", async () => {
    const srv = createShenronElysiaServer(minimalPorts(), { service: "shenron-server" });

    const catsRes = await srv.fetch(new Request("http://localhost/api/public/wiki/categories"));
    expect(catsRes.status).toBe(200);
    const cats = (await catsRes.json()) as { categories: { name: string; total: number }[] };
    expect(cats.categories.find((c) => c.name === "characters")?.total).toBe(10);

    const specRes = await srv.fetch(new Request("http://localhost/api/openapi.json"));
    expect(specRes.status).toBe(200);
    const spec = (await specRes.json()) as { openapi: string; externalDocs?: { url: string } };
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.externalDocs?.url).toBe("https://docs.dragonballfr.com");

    const scalarRes = await srv.fetch(new Request("http://localhost/openapi"));
    expect(scalarRes.status).toBe(200);
  });

  test("boots on Bun.serve with static buffered OpenAPI route and handles live HTTP", async () => {
    const srv = createShenronElysiaServer(minimalPorts(), { service: "shenron-server" });
    const running = srv.serve({ port: 0 });
    try {
      const base = `http://127.0.0.1:${running.port}`;
      const res = await fetch(`${base}/api/public/openapi.json`);
      expect(res.status).toBe(200);
      const doc = (await res.json()) as { openapi: string; paths: Record<string, unknown> };
      expect(doc.openapi).toBe("3.1.0");
      expect(doc.paths["/api/public/wiki/categories"]).toBeDefined();

      const wikiRes = await fetch(`${base}/api/public/wiki/characters`);
      expect(wikiRes.status).toBe(200);
      const list = (await wikiRes.json()) as { category: string; items: unknown[] };
      expect(list.category).toBe("characters");
      expect(list.items.length).toBe(1);
    } finally {
      running.stop(true);
    }
  });
});
