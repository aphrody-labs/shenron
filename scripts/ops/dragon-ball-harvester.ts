#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Standalone CLI for the Unified ML-Boosted Worldwide Dragon Ball Harvester.
 *
 * Usage:
 *   bun scripts/ops/dragon-ball-harvester.ts [run|status|resume] \
 *     [--home DIR] [--connectors db-seeds,wikipedia-world,...] \
 *     [--query "Dragon Ball Super"] [--seed https://...] [--rss https://...] \
 *     [--sitemap https://...] [--workers 12] [--per-host 3] [--max-pages 120] \
 *     [--max-depth 2] [--min-relevance 18] [--apply] [--dry-run] \
 *     [--fluxdown-backfill] [--streams-sync] [--games-assets]
 */
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import {
  CONNECTOR_NAMES,
  type ConnectorName,
} from "../../packages/pipeline/src/dragon-ball/world-connectors";
import { startHarvesterApiServer } from "../../packages/pipeline/src/dragon-ball/bun-web-runtime";
import {
  enqueueCandidates,
  FETCH_TIERS,
  getHarvesterStats,
  openHarvesterDb,
  runUnifiedDragonBallHarvester,
  type FetchTier,
} from "../../packages/pipeline/src/dragon-ball/unified-harvester";

function parseCli(argv: string[]) {
  const command = argv[0] && !argv[0].startsWith("--") ? argv[0] : "run";
  const rest = command === argv[0] ? argv.slice(1) : argv;
  const multi = new Map<string, string[]>();
  const flags = new Set<string>();
  for (let i = 0; i < rest.length; i++) {
    const tok = rest[i]!;
    if (!tok.startsWith("--")) continue;
    const key = tok.slice(2);
    const next = rest[i + 1];
    if (next === undefined || next.startsWith("--")) {
      flags.add(key);
    } else {
      multi.set(key, [...(multi.get(key) ?? []), next]);
      i++;
    }
  }
  const one = (k: string, fallback = "") => multi.get(k)?.at(-1) ?? fallback;
  const num = (k: string, fallback: number) => {
    const v = one(k, "");
    const n = Number(v);
    return v && Number.isFinite(n) ? n : fallback;
  };
  return { command, multi, flags, one, num };
}

if (import.meta.main) {
  const parsed = parseCli(process.argv.slice(2));
  const home = resolve(
    parsed.one("home", process.env.SHENRON_HARVESTER_HOME ?? join(homedir(), ".shenron-harvester")),
  );

  if (parsed.command === "serve") {
    const db = openHarvesterDb(home);
    const port = parsed.num("port", 17900);
    const hostname = parsed.one("host", "127.0.0.1");
    const { server } = startHarvesterApiServer({
      db,
      hostname,
      port,
      getStats: getHarvesterStats,
      enqueueUrl: (database, url) =>
        enqueueCandidates(database, [{ url, connector: "custom", priority: 100, depth: 0 }]),
    });
    console.log(
      JSON.stringify({
        listening: true,
        url: server.url.href,
        home,
        endpoints: ["/health", "/stats", "/search?q=...", "/enqueue", "/events", "/ws"],
      }),
    );
    const shutdown = () => {
      server.stop(true);
      db.close();
      process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    await new Promise(() => {});
  }

  if (parsed.command === "status") {
    const db = openHarvesterDb(home);
    try {
      const stats = getHarvesterStats(db);
      const lastRuns = db
        .query(
          "SELECT run_id, started_at, updated_at, status FROM runs ORDER BY started_at DESC LIMIT 5",
        )
        .all();
      const checkpoints = db
        .query(
          "SELECT stage_id, status, items_in, items_out, last_error, updated_at FROM stage_checkpoints ORDER BY updated_at DESC",
        )
        .all();
      console.log(JSON.stringify({ home, stats, checkpoints, lastRuns }, null, 2));
    } finally {
      db.close();
    }
    process.exit(0);
  }

  const connectorsRaw = parsed
    .one("connectors", "")
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is ConnectorName => (CONNECTOR_NAMES as readonly string[]).includes(s));

  const tiersRaw = parsed
    .one("tiers", "")
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is FetchTier => (FETCH_TIERS as readonly string[]).includes(s));

  const controller = new AbortController();
  const handleSignal = () => {
    console.error("[harvester] received stop signal — flushing SQLite WAL & checkpoints...");
    controller.abort();
  };
  process.on("SIGINT", handleSignal);
  process.on("SIGTERM", handleSignal);

  try {
    const report = await runUnifiedDragonBallHarvester({
      home,
      connectors: connectorsRaw.length ? connectorsRaw : undefined,
      queries: parsed.multi.get("query"),
      seeds: parsed.multi.get("seed"),
      rssFeeds: parsed.multi.get("rss"),
      sitemaps: parsed.multi.get("sitemap"),
      tiers: tiersRaw.length ? tiersRaw : undefined,
      workers: parsed.num("workers", 12),
      perHost: parsed.num("per-host", 3),
      hostDelayMs: parsed.num("delay", 120),
      maxPages: parsed.num("max-pages", 120),
      maxDepth: parsed.num("max-depth", 2),
      maxPerConnector: parsed.num("max-per-connector", 40),
      minRelevance: parsed.num("min-relevance", 18),
      resume: !parsed.flags.has("no-resume"),
      apply: parsed.flags.has("apply"),
      dryRun: parsed.flags.has("dry-run"),
      syncPostgres: !parsed.flags.has("no-pg"),
      runFluxDownBackfill: parsed.flags.has("fluxdown-backfill"),
      runStreamsSync: parsed.flags.has("streams-sync"),
      runGamesAssets: parsed.flags.has("games-assets"),
      exportRagCorpus: !parsed.flags.has("no-rag-export"),
      enableSystem1: parsed.flags.has("system1"),
      signal: controller.signal,
      log: (line) => console.error(line),
    });
    console.log(JSON.stringify(report, null, 2));
    if (report.errors.length > 0) process.exitCode = 1;
  } finally {
    process.off("SIGINT", handleSignal);
    process.off("SIGTERM", handleSignal);
  }
}
