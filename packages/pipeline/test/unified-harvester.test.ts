// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  canonicalizeUrl,
  classifyDragonBallDocument,
  computeSimHash64,
  detectLanguage,
  hammingDistance64,
  inferCountry,
  isAllowedWorldwideUrl,
  type DenseEmbedder,
} from "../src/dragon-ball/ml-classifier";
import { parseRssOrAtomXml, parseSitemapXml } from "../src/dragon-ball/world-connectors";
import {
  claimFrontierBatch,
  enqueueCandidates,
  getHarvesterStats,
  openHarvesterDb,
  recoverStaleLeases,
  runUnifiedDragonBallHarvester,
} from "../src/dragon-ball/unified-harvester";

test("worldwide URL policy accepts any country/domain while rejecting Fandom and invalid schemes", () => {
  expect(isAllowedWorldwideUrl("https://dragon-ball-official.com/news/01_3210.html")).toBe(true);
  expect(isAllowedWorldwideUrl("https://ja.wikipedia.org/wiki/ドラゴンボール")).toBe(true);
  expect(isAllowedWorldwideUrl("https://www.boladedragon.com.mx/noticias")).toBe(true);
  expect(isAllowedWorldwideUrl("https://comic.dragonballcn.com/")).toBe(true);
  expect(isAllowedWorldwideUrl("https://dragonball.fandom.com/wiki/Goku")).toBe(false);
  expect(isAllowedWorldwideUrl("javascript:alert(1)")).toBe(false);
  expect(canonicalizeUrl("https://example.jp/db?utm_source=x&b=2&a=1#frag")).toBe(
    "https://example.jp/db?a=1&b=2",
  );
});

test("multilingual ML classifier detects language, country, entities, and relevance across scripts", async () => {
  const ja = await classifyDragonBallDocument({
    url: "https://dragon-ball-official.com/news/daima.html",
    title: "ドラゴンボールDAIMA 孫悟空とベジータの最新情報",
    text: "鳥山明原作のドラゴンボールDAIMAで超サイヤ人とかめはめ波が登場。",
  });
  expect(ja.isDragonBall).toBe(true);
  expect(ja.lang).toBe("ja");
  expect(ja.country).toBe("JP");
  expect(ja.relevanceScore).toBeGreaterThan(50);
  expect(ja.entities).toContain("Dragon Ball");
  expect(ja.entities).toContain("Son Goku");
  expect(ja.entities).toContain("Vegeta");

  const zh = await classifyDragonBallDocument({
    url: "https://comic.dragonballcn.com/volume-1",
    title: "七龙珠 超赛亚人 贝吉塔",
    text: "龙珠超 漫画全集",
  });
  expect(zh.isDragonBall).toBe(true);
  expect(zh.lang).toBe("zh");
  expect(zh.country).toBe("CN");

  const offTopic = await classifyDragonBallDocument({
    url: "https://cooking.example.org/pasta",
    title: "Best Tomato Pasta Recipe",
    text: "Boil water, add salt, cook pasta for ten minutes and serve with basil.",
  });
  expect(offTopic.isDragonBall).toBe(false);
  expect(offTopic.relevanceScore).toBe(0);
});

test("hybrid ONNX dense embedder fuses semantic similarity with lexical scoring", async () => {
  const mockEmbedder: DenseEmbedder = {
    model: "test-e5-mock",
    async embed(texts) {
      return texts.map((t) =>
        /dragon|goku|saiyan|beerus|ドラゴンボール/i.test(t) ? [0.95, 0.2, 0.1] : [0.05, 0.95, 0.1],
      );
    },
  };
  const hit = await classifyDragonBallDocument(
    {
      url: "https://news.example.es/noticias/sparking-zero-dlc",
      title: "Dragon Ball: Sparking! ZERO — Nuevo DLC con Goku y Vegeta",
      text: "Nuevo personaje jugable en Sparking Zero para PlayStation y Steam.",
    },
    { embedder: mockEmbedder },
  );
  expect(hit.mlMode).toBe("hybrid-onnx");
  expect(hit.semanticScore).toBeGreaterThan(80);
  expect(hit.category).toBe("games");
  expect(hit.lang).toBe("es");
  expect(hit.country).toBe("ES");
});

test("SimHash 64-bit detects near-duplicates with low Hamming distance", () => {
  const h1 = computeSimHash64(
    "Son Goku unlocks Ultra Instinct against Jiren during the Tournament of Power in Dragon Ball Super.",
  );
  const h2 = computeSimHash64(
    "Son Goku unlocks Ultra Instinct against Jiren during the Tournament of Power in Dragon Ball Super!",
  );
  const h3 = computeSimHash64(
    "Piccolo trains Gohan in the wasteland before the Saiyan arrival on Earth in Dragon Ball Z.",
  );
  expect(hammingDistance64(h1, h2)).toBeLessThanOrEqual(3);
  expect(hammingDistance64(h1, h3)).toBeGreaterThan(6);
  expect(
    detectLanguage("Les épisodes de Dragon Ball Z avec Son Goku", "https://example.fr/dbz"),
  ).toBe("fr");
  expect(inferCountry("https://example.com.br/db", "pt")).toBe("BR");
});

test("RSS/Atom and XML sitemap parsers extract worldwide links and media", () => {
  const rss = `<?xml version="1.0"?><rss><channel><item><title>Dragon Ball DAIMA Ep 1</title><link>https://news.example.jp/ep1</link><description>Goku adventure</description><enclosure url="https://cdn.example.jp/ep1.jpg" type="image/jpeg"/></item></channel></rss>`;
  const items = parseRssOrAtomXml(rss, "https://news.example.jp/feed.xml");
  expect(items).toHaveLength(1);
  expect(items[0]!.url).toBe("https://news.example.jp/ep1");
  expect(items[0]!.mediaUrls).toEqual(["https://cdn.example.jp/ep1.jpg"]);

  const sm = parseSitemapXml(
    `<urlset><url><loc>https://dragon-ball-official.com/a</loc></url><url><loc>https://dragonball.fandom.com/bad</loc></url></urlset>`,
  );
  expect(sm.isIndex).toBe(false);
  expect(sm.locs).toEqual(["https://dragon-ball-official.com/a"]);
});

test("harvester SQLite WAL auto-resumes crashed leases, enforces per-host cap, and crawls/indexes end-to-end", async () => {
  const dir = mkdtempSync(join(tmpdir(), "shenron-harvester-"));
  try {
    const db = openHarvesterDb(dir);
    enqueueCandidates(db, [
      { url: "https://a.example/1", connector: "custom", priority: 90, depth: 0 },
      { url: "https://a.example/2", connector: "custom", priority: 80, depth: 0 },
      { url: "https://b.example/1", connector: "custom", priority: 70, depth: 0 },
    ]);
    const claimed = claimFrontierBatch(db, 10, 1, Date.now() - 600_000);
    expect(claimed.map((c) => c.url).toSorted()).toEqual([
      "https://a.example/1",
      "https://b.example/1",
    ]);
    // Simulate crash recovery after lease timeout
    const recovered = recoverStaleLeases(db, 60_000, Date.now());
    expect(recovered).toBe(2);
    db.close();

    // End-to-end async parallel crawl with mocked worldwide HTTP server + outlink discovery + RAG export
    const mockFetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      if (u === "https://db-world.example/index") {
        return new Response(
          `<html><head><title>Dragon Ball Super: Beerus Official</title><meta property="og:image" content="https://db-world.example/img/beerus.jpg"/></head><body><h1>Son Goku vs Beerus</h1><p>Dragon Ball Super Beerus anime episode guide by Akira Toriyama and Toei Animation.</p><a href="https://jp-partner.example/dragon-ball-daima">DAIMA</a><a href="https://offtopic.example/cooking">Cooking</a></body></html>`,
          { status: 200, headers: { "content-type": "text/html" } },
        );
      }
      if (u === "https://jp-partner.example/dragon-ball-daima") {
        return new Response(
          `<html><head><title>ドラゴンボールDAIMA 公式</title></head><body><p>孫悟空とベジータが大魔界へ！ドラゴンボール最新作アニメ。</p></body></html>`,
          { status: 200, headers: { "content-type": "text/html" } },
        );
      }
      return new Response("<html><title>Pasta Recipe</title><body>Tomato sauce</body></html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    }) as typeof fetch;

    const runDir = join(dir, "e2e");
    const report = await runUnifiedDragonBallHarvester({
      home: runDir,
      connectors: ["custom"],
      seeds: ["https://db-world.example/index"],
      tiers: ["fetch"],
      workers: 4,
      perHost: 2,
      hostDelayMs: 0,
      maxPages: 10,
      maxDepth: 2,
      minRelevance: 18,
      syncPostgres: false,
      exportRagCorpus: true,
      fetcher: mockFetch,
      // Hermetic: never the developer's DATABASE_URL / REDIS_URL (real checkpoints, 10 s of timeouts).
      env: {},
    });

    expect(report.crawl.fetchedOk).toBeGreaterThanOrEqual(2);
    expect(report.crawl.relevantKept).toBe(2);
    expect(report.crawl.outlinksEnqueued).toBeGreaterThanOrEqual(1);
    expect(report.crawl.mediaQueued).toBe(1);
    expect(report.sinks.ragExported).toBe(2);
    expect(report.stats.documents.byLang.map((x) => x.lang).toSorted()).toEqual(["en", "ja"]);

    // Verify RAG JSONL file written cleanly
    const ragLines = (await Bun.file(report.sinks.ragCorpusPath!).text()).trim().split("\n");
    expect(ragLines).toHaveLength(2);

    const db2 = openHarvesterDb(runDir);
    expect(getHarvesterStats(db2).documents.total).toBe(2);
    db2.close();
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // Windows WAL file handle release can lag slightly after close
    }
  }
});
