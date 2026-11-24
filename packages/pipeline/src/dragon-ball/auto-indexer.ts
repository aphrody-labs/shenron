// SPDX-License-Identifier: Apache-2.0
/**
 * Automated Recursive All-Media Indexer Daemon for Dragon Ball FR:
 *   - Persists checkpoints & resume cursors in PostgreSQL (`public.shenron_indexer_checkpoints`),
 *     Redis (`shenron:indexer:checkpoint:<job>`), and local JSON state so restarts resume seamlessly.
 *   - Runs auto SQL migrations (`@aphrody/shenron-db/migrate`)
 *   - Repairs anime & movie streams via the Python `yt-dlp` + `curl_cffi` backend (`services/python-media`),
 *     refreshes expired signed HLS/MP4 URLs, mirrors broken stills, and backfills missing frames
 *   - Repairs & indexes manga covers/chapters/pages dynamically to R2 `shenron-cdn`
 *   - Extracts Steam game assets (`dbxv2`, `dbfz`) via `nie-dbxv2-re` (optionally sandboxed in `kiri run`)
 *   - Drives open-web recursive crawlers (`web-engine.ts --from-db --open-web --publish`, Obscura/Lightpanda/xh)
 *     + `build-vfs.ts` + `rag-sync-shenron.ts` + `PG NOTIFY shenron_content_updated` + Redis flush/warm.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { ensureDatabaseSchema } from "@aphrody/shenron-db/migrate";
import { createResilientRedis } from "@aphrody/shenron-db/redis";
import { createSql } from "@aphrody/shenron-db/sql";
import { executeCommand, type CommandRunner } from "../execution";
import { runDragonBallGamesAssets, runDragonBallStreamsSync } from "./streams-sync";

const REPO_ROOT = resolve(import.meta.dir, "../../../..");

export type IndexJobStage = "sql" | "anime" | "films" | "games" | "web" | "cache";

export type SandboxMode = "auto" | "kiri" | "none";

export interface AutoIndexerCheckpoint {
  job: string;
  cursor: string | null;
  status: "idle" | "running" | "ok" | "error";
  itemsIndexed: number;
  itemsPublished: number;
  lastRunAt: string;
  lastError: string | null;
}

export interface AutoIndexerOptions {
  stages?: IndexJobStage[];
  series?: string;
  limit?: number;
  apply?: boolean;
  dryRun?: boolean;
  sandbox?: SandboxMode;
  stateFile?: string;
  serverUrl?: string;
  pythonBackendUrl?: string;
  databaseUrl?: string;
  redisUrl?: string;
  env?: Readonly<Record<string, string | undefined>>;
  runner?: CommandRunner;
  log?: (line: string) => void;
}

export interface AutoIndexerCycleReport {
  schema: "shenron-auto-indexer/v1";
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  apply: boolean;
  dryRun: boolean;
  sandbox: SandboxMode;
  stages: Record<string, unknown>;
  errors: Array<{ stage: string; error: string }>;
}

const DEFAULT_STAGES: readonly IndexJobStage[] = ["sql", "anime", "films", "games", "web", "cache"];

export function wrapWithKiriSandbox(
  command: readonly string[],
  options: { sandbox: SandboxMode; workdir: string; image?: string; hasKiriBin?: boolean },
): string[] {
  const image = options.image?.trim();
  if (options.sandbox === "none" || !image || (!options.hasKiriBin && options.sandbox !== "kiri")) {
    return [...command];
  }
  return ["kiri", "run", "--rm", "-w", options.workdir, image, ...command];
}

async function persistCheckpoint(
  checkpoint: AutoIndexerCheckpoint,
  opts: { databaseUrl?: string; redisUrl?: string; stateFile?: string },
): Promise<void> {
  if (opts.stateFile) {
    try {
      await mkdir(dirname(opts.stateFile), { recursive: true });
      const prev = existsSync(opts.stateFile)
        ? (JSON.parse(await readFile(opts.stateFile, "utf8")) as Record<
            string,
            AutoIndexerCheckpoint
          >)
        : {};
      prev[checkpoint.job] = checkpoint;
      await writeFile(opts.stateFile, `${JSON.stringify(prev, null, 2)}\n`, "utf8");
    } catch {
      // ignore local state write errors
    }
  }
  if (opts.redisUrl) {
    const redis = createResilientRedis({
      url: opts.redisUrl,
      name: "shenron-indexer-ckpt",
      fallbackToMemory: false,
    });
    try {
      await redis.set(
        `shenron:indexer:checkpoint:${checkpoint.job}`,
        JSON.stringify(checkpoint),
        86400,
      );
    } catch {
      // ignore redis failures cleanly
    } finally {
      redis.close();
    }
  }
  if (opts.databaseUrl) {
    const sql = createSql({
      url: opts.databaseUrl,
      applicationName: "shenron-indexer-ckpt",
      max: 1,
      prepare: false,
    });
    try {
      await sql`
        INSERT INTO public.shenron_indexer_checkpoints
          (job, cursor, status, items_indexed, items_published, last_run_at, last_error, meta, updated_at)
        VALUES (
          ${checkpoint.job},
          ${checkpoint.cursor},
          ${checkpoint.status},
          ${checkpoint.itemsIndexed},
          ${checkpoint.itemsPublished},
          now(),
          ${checkpoint.lastError},
          '{}'::jsonb,
          now()
        )
        ON CONFLICT (job) DO UPDATE SET
          cursor = COALESCE(EXCLUDED.cursor, public.shenron_indexer_checkpoints.cursor),
          status = EXCLUDED.status,
          items_indexed = EXCLUDED.items_indexed,
          items_published = EXCLUDED.items_published,
          last_run_at = now(),
          last_error = EXCLUDED.last_error,
          updated_at = now()
      `.catch(() => {});
    } finally {
      await sql.close({ timeout: 2 }).catch(() => {});
    }
  }
}

async function invokePythonJob(
  pythonUrl: string,
  path: string,
  body: Record<string, unknown>,
  dryRun: boolean,
  runner?: CommandRunner,
): Promise<unknown> {
  if (dryRun) {
    return { planned: `${pythonUrl}${path}`, body };
  }
  try {
    const res = await fetch(`${pythonUrl.replace(/\/+$/, "")}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    if (res.ok) return await res.json();
  } catch {
    // Fallback cleanly to `uv run shenron-media` CLI if HTTP microservice is not running on this host.
  }
  const pyDir = join(REPO_ROOT, "services/python-media");
  if (!existsSync(pyDir)) return { skipped: "services/python-media not found" };
  const cmdName = path.includes("manga") ? "fix-manga" : "fix-episodes";
  const args = [
    "uv",
    "run",
    "--project",
    pyDir,
    "shenron-media",
    cmdName,
    "--limit",
    String(body.limit ?? 80),
    ...(body.apply ? ["--apply"] : []),
  ];
  return executeCommand(args, { cwd: pyDir, dryRun, runner });
}

/** Run one complete recursive checkpointed indexing cycle across SQL, anime, films, games, web/manga, and cache. */
export async function runAutoIndexerCycle(
  options: AutoIndexerOptions = {},
): Promise<AutoIndexerCycleReport> {
  const startMs = Date.now();
  const env = options.env ?? process.env;
  const apply = options.apply === true;
  const dryRun = options.dryRun === true;
  const stagesToRun = options.stages?.length ? options.stages : [...DEFAULT_STAGES];
  const sandbox: SandboxMode = options.sandbox ?? "auto";
  const databaseUrl = (options.databaseUrl ?? env.DATABASE_URL ?? "").trim();
  const redisUrl = (options.redisUrl ?? env.REDIS_URL ?? "").trim();
  const pythonUrl = (
    options.pythonBackendUrl ??
    env.SHENRON_PYTHON_BACKEND_URL ??
    "http://127.0.0.1:8788"
  ).trim();
  const serverUrl = (
    options.serverUrl ??
    env.SHENRON_PUBLIC_ORIGIN ??
    "http://127.0.0.1:3000"
  ).trim();
  const stateFile =
    options.stateFile ?? join(REPO_ROOT, "var/reports/pipeline/auto-indexer-checkpoints.json");

  const stages: Record<string, unknown> = {};
  const errors: Array<{ stage: string; error: string }> = [];

  for (const stage of stagesToRun) {
    const ckptOpts = {
      databaseUrl: dryRun ? "" : databaseUrl,
      redisUrl: dryRun ? "" : redisUrl,
      stateFile,
    };
    if (!dryRun) {
      await persistCheckpoint(
        {
          job: `auto-${stage}`,
          cursor: options.series ?? null,
          status: "running",
          itemsIndexed: 0,
          itemsPublished: 0,
          lastRunAt: new Date().toISOString(),
          lastError: null,
        },
        ckptOpts,
      );
    }
    try {
      let result: unknown;
      let indexed = 0;
      let published = 0;

      if (stage === "sql") {
        const res = databaseUrl
          ? await ensureDatabaseSchema({ url: databaseUrl, env, dryRun, log: options.log })
          : { ok: true, applied: [], skipped: [], failed: [], total: 0 };
        result = res;
        indexed = res.total;
        published = res.applied.length;
      } else if (stage === "anime") {
        const sync = await runDragonBallStreamsSync({
          series: options.series,
          limit: options.limit ?? 1000,
          apply: apply && !dryRun,
          databaseUrl: dryRun ? "" : databaseUrl,
          redisUrl: dryRun ? "" : redisUrl,
          env,
        });
        const pyEpisodes = await invokePythonJob(
          pythonUrl,
          "/api/crawl/episodes",
          {
            series: options.series,
            limit: options.limit ?? 120,
            apply: apply && !dryRun,
            extract_frames: true,
          },
          dryRun,
          options.runner,
        );
        result = { sync, pyEpisodes };
        indexed = sync.checkedEpisodes;
        published = sync.repairedImages;
      } else if (stage === "films") {
        const pyMangaAndFilms = await invokePythonJob(
          pythonUrl,
          "/api/crawl/manga",
          { limit: Math.min(200, options.limit ?? 80), apply: apply && !dryRun },
          dryRun,
          options.runner,
        );
        result = { mangaAndMedia: pyMangaAndFilms };
        indexed = 1;
      } else if (stage === "games") {
        const hasKiri = Boolean(Bun.which("kiri"));
        const wrappedRunner: CommandRunner | undefined = options.runner;
        const kiriCmd = wrapWithKiriSandbox(["nie-dbxv2-re", "--version"], {
          sandbox,
          workdir: REPO_ROOT,
          image: env.KIRI_SANDBOX_IMAGE,
          hasKiriBin: hasKiri,
        });
        const gamesRes = await runDragonBallGamesAssets({
          steamRoot: env.SHENRON_STEAM_ROOT ?? "/srv/xbuild/steam",
          outputDir: env.SHENRON_GAMES_OUT_DIR ?? "/srv/shenron/games-assets",
          publish: apply && !dryRun,
          dryRun,
          env,
          runner: wrappedRunner,
        });
        result = { ...gamesRes, sandboxProbe: kiriCmd };
        indexed = gamesRes.steps.length;
      } else if (stage === "web") {
        const { runUnifiedDragonBallHarvester } = await import("./unified-harvester");
        const harvestRes = await runUnifiedDragonBallHarvester({
          maxPages: Math.min(500, options.limit ?? 150),
          maxDepth: 2,
          workers: 12,
          perHost: 3,
          apply: apply && !dryRun,
          dryRun,
          databaseUrl: dryRun ? "" : databaseUrl,
          redisUrl: dryRun ? "" : redisUrl,
          runFluxDownBackfill: apply && !dryRun,
          env,
          runner: options.runner,
          log: options.log,
        });
        result = harvestRes;
        indexed = harvestRes.crawl.fetchedOk + harvestRes.crawl.preIndexed;
        published = harvestRes.sinks.postgresUpserted + harvestRes.sinks.ragExported;
      } else if (stage === "cache") {
        const cacheActions: string[] = [];
        if (!dryRun && databaseUrl) {
          const sql = createSql({
            url: databaseUrl,
            applicationName: "shenron-auto-cache",
            max: 1,
            prepare: false,
          });
          try {
            await sql`SELECT pg_notify('shenron_content_updated', 'auto-indexer')`;
            cacheActions.push("pg_notify:shenron_content_updated");
          } finally {
            await sql.close({ timeout: 2 }).catch(() => {});
          }
        }
        if (!dryRun && redisUrl) {
          const redis = createResilientRedis({
            url: redisUrl,
            name: "shenron-auto-cache",
            fallbackToMemory: true,
          });
          try {
            const keys = await redis.keys("shenron:*");
            if (keys.length) await redis.del(...keys);
            cacheActions.push(`redis_flushed:${keys.length}`);
          } finally {
            redis.close();
          }
        }
        if (!dryRun && /^https?:\/\//.test(serverUrl)) {
          for (const path of ["/api/v1/series", "/api/v1/indexer/status"]) {
            await fetch(`${serverUrl.replace(/\/+$/, "")}${path}`, {
              signal: AbortSignal.timeout(4000),
            }).catch(() => {});
          }
          cacheActions.push("warm_http");
        }
        result = { dryRun, actions: cacheActions };
        published = cacheActions.length;
      }

      stages[stage] = result;
      if (!dryRun) {
        await persistCheckpoint(
          {
            job: `auto-${stage}`,
            cursor: options.series ?? "complete",
            status: "ok",
            itemsIndexed: indexed,
            itemsPublished: published,
            lastRunAt: new Date().toISOString(),
            lastError: null,
          },
          ckptOpts,
        );
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push({ stage, error: msg });
      stages[stage] = { ok: false, error: msg };
      if (!dryRun) {
        await persistCheckpoint(
          {
            job: `auto-${stage}`,
            cursor: null,
            status: "error",
            itemsIndexed: 0,
            itemsPublished: 0,
            lastRunAt: new Date().toISOString(),
            lastError: msg.slice(0, 500),
          },
          ckptOpts,
        );
      }
    }
  }

  const finishedMs = Date.now();
  return {
    schema: "shenron-auto-indexer/v1",
    startedAt: new Date(startMs).toISOString(),
    finishedAt: new Date(finishedMs).toISOString(),
    durationMs: finishedMs - startMs,
    apply,
    dryRun,
    sandbox,
    stages,
    errors,
  };
}

/** Persistent daemon loop with exponential error backoff and graceful signal cancellation. */
export async function startAutoIndexerDaemon(
  options: AutoIndexerOptions & {
    intervalSec?: number;
    intervalMs?: number;
    maxCycles?: number;
    backoffBaseMs?: number;
    signal?: AbortSignal;
    onCycle?: (report: AutoIndexerCycleReport, cycle: number) => void;
  } = {},
): Promise<{ cycles: number; reports: AutoIndexerCycleReport[] }> {
  const intervalMs = Math.max(
    10,
    Math.min(86_400_000, options.intervalMs ?? (options.intervalSec ?? 900) * 1000),
  );
  const backoffBaseMs = options.backoffBaseMs ?? 5_000;
  const maxCycles = options.maxCycles ?? Number.POSITIVE_INFINITY;
  const reports: AutoIndexerCycleReport[] = [];
  let consecutiveFailures = 0;

  for (let cycle = 1; cycle <= maxCycles && !options.signal?.aborted; cycle++) {
    const report = await runAutoIndexerCycle(options);
    reports.push(report);
    options.onCycle?.(report, cycle);

    if (report.errors.length > 0) consecutiveFailures++;
    else consecutiveFailures = 0;

    if (cycle >= maxCycles || options.signal?.aborted) break;
    const waitMs =
      consecutiveFailures > 0
        ? Math.min(300_000, backoffBaseMs * 2 ** Math.min(5, consecutiveFailures - 1))
        : intervalMs;

    await new Promise<void>((resolveSleep) => {
      const timer = setTimeout(() => {
        options.signal?.removeEventListener("abort", onAbort);
        resolveSleep();
      }, waitMs);
      const onAbort = () => {
        clearTimeout(timer);
        resolveSleep();
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  return { cycles: reports.length, reports };
}
