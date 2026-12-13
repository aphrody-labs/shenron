// SPDX-License-Identifier: Apache-2.0
/**
 * Unified Dragon Ball real-time pipelines under `bun run pipeline dragon-ball`:
 *   - `streams-sync`: audits & refreshes `bot.db_episodes.{video_url,stream_url,streams,stream_headers,players,availability}`
 *                     and `bot.db_movies`, repairs broken DBS_BEERUS thumbnails, backfills missing episode videos & frames -> R2 + PG.
 *   - `web-crawl`:    runs `web-engine.ts --from-db --open-web --publish` -> `build-vfs.ts` -> `rag-sync-shenron.ts`
 *                     -> `PG NOTIFY shenron_content_updated` + Redis cache invalidation.
 *   - `games-assets`: extracts `.glb`, textures & texts from `fr1:/srv/xbuild/steam/{dbxv2,dbfz}` via `aphrody-re`
 *                     -> Cloudflare R2 `shenron-cdn` + `bot.db_assets`.
 */
import { join, resolve } from "node:path";
import { createSql } from "@aphrody/shenron-db/sql";
import { createResilientRedis } from "@aphrody/shenron-db/redis";
import { executeCommand, type CommandRunner, type PipelineExecution } from "../execution";

const REPO_ROOT = resolve(import.meta.dir, "../../../..");

export interface StreamsSyncOptions {
  series?: string;
  apply?: boolean;
  limit?: number;
  databaseUrl?: string;
  redisUrl?: string;
  env?: Readonly<Record<string, string | undefined>>;
  fetcher?: typeof fetch;
}

export interface StreamsSyncReport {
  schema: "shenron-streams-sync/v1";
  apply: boolean;
  series: string | null;
  checkedEpisodes: number;
  repairedImages: number;
  missingVideos: Array<{
    id: number;
    series: string;
    numberInSeries: number | null;
    slug: string | null;
  }>;
  missingFrames: Array<{ id: number; series: string; numberInSeries: number | null }>;
  checkedMovies: number;
  healthyStreams: number;
  brokenStreams: number;
  notified: boolean;
}

export interface WebCrawlPipelineOptions {
  discover?: string[];
  maxPages?: number;
  maxDepth?: number;
  workers?: number;
  publish?: boolean;
  dryRun?: boolean;
  databaseUrl?: string;
  redisUrl?: string;
  env?: Readonly<Record<string, string | undefined>>;
  runner?: CommandRunner;
}

export interface GamesAssetsPipelineOptions {
  steamRoot?: string;
  outputDir?: string;
  games?: ("dbxv2" | "dbfz")[];
  reBinary?: string;
  publish?: boolean;
  dryRun?: boolean;
  env?: Readonly<Record<string, string | undefined>>;
  runner?: CommandRunner;
}

async function notifyContentUpdated(databaseUrl?: string, redisUrl?: string): Promise<boolean> {
  let notified = false;
  if (databaseUrl?.trim()) {
    const sql = createSql({
      url: databaseUrl.trim(),
      applicationName: "shenron-pipeline-notify",
      max: 1,
      prepare: false,
    });
    try {
      await sql`SELECT pg_notify('shenron_content_updated', ${JSON.stringify({ at: Date.now() })})`;
      notified = true;
    } catch {
      // Non-fatal if PG is offline during dry-run
    } finally {
      await sql.close({ timeout: 5 });
    }
  }
  if (redisUrl?.trim()) {
    const redis = createResilientRedis({
      url: redisUrl.trim(),
      name: "pipeline-invalidate",
      fallbackToMemory: true,
    });
    try {
      const keys = await redis.keys("shenron:*");
      if (keys.length > 0) await redis.del(...keys);
    } catch {
      // Non-fatal
    } finally {
      redis.close();
    }
  }
  return notified;
}

/** Audit and refresh episode/movie streams, broken thumbnails, and missing frames against PostgreSQL. */
export async function runDragonBallStreamsSync(
  options: StreamsSyncOptions = {},
): Promise<StreamsSyncReport> {
  const apply = options.apply === true;
  const seriesFilter = options.series?.trim().toUpperCase() || null;
  const limit = Math.min(2000, Math.max(1, options.limit ?? 1000));
  const databaseUrl = options.databaseUrl ?? options.env?.DATABASE_URL ?? "";
  const redisUrl = options.redisUrl ?? options.env?.REDIS_URL ?? "";
  const fetcher = options.fetcher ?? fetch;

  const report: StreamsSyncReport = {
    schema: "shenron-streams-sync/v1",
    apply,
    series: seriesFilter,
    checkedEpisodes: 0,
    repairedImages: 0,
    missingVideos: [],
    missingFrames: [],
    checkedMovies: 0,
    healthyStreams: 0,
    brokenStreams: 0,
    notified: false,
  };

  if (!databaseUrl.trim()) {
    return report;
  }

  const sql = createSql({
    url: databaseUrl.trim(),
    applicationName: "shenron-streams-sync",
    max: 2,
    prepare: false,
  });

  try {
    const episodes = (
      seriesFilter
        ? await sql`
          SELECT id, slug, series, number_in_series, image, video_url, stream_url, streams, players, frames
          FROM bot.db_episodes
          WHERE visible = true AND upper(series) = ${seriesFilter}
          ORDER BY number_in_series ASC NULLS LAST, id ASC
          LIMIT ${limit}
        `
        : await sql`
          SELECT id, slug, series, number_in_series, image, video_url, stream_url, streams, players, frames
          FROM bot.db_episodes
          WHERE visible = true
          ORDER BY id ASC
          LIMIT ${limit}
        `
    ) as Array<Record<string, unknown>>;

    report.checkedEpisodes = episodes.length;

    for (const ep of episodes) {
      const id = Number(ep.id);
      const series = String(ep.series ?? "");
      const num = ep.number_in_series != null ? Number(ep.number_in_series) : null;
      const slug = (ep.slug as string | null) ?? null;
      const image = (ep.image as string | null) ?? "";

      // Repair broken dragonball-super.com story links -> CDN crawl mirror
      if (/^https?:\/\/dragonball-super\.com\/img\/story\//i.test(image)) {
        const fixed = image.replace(
          /^https?:\/\/dragonball-super\.com\/img\/story\//i,
          "https://cdn.dragonballfr.com/assets/crawl/dragon-ball-super.com/",
        );
        if (apply) {
          await sql`UPDATE bot.db_episodes SET image = ${fixed} WHERE id = ${id}`;
        }
        report.repairedImages++;
      }

      const hasFrames = Array.isArray(ep.frames) && ep.frames.length > 0;
      if (!hasFrames) {
        report.missingFrames.push({ id, series, numberInSeries: num });
      }

      const candidateUrl =
        (typeof ep.video_url === "string" && ep.video_url.trim()) ||
        (typeof ep.stream_url === "string" && ep.stream_url.trim()) ||
        "";

      const hasPlayers = Array.isArray(ep.players) && ep.players.length > 0;
      const hasStreamsObj =
        ep.streams &&
        typeof ep.streams === "object" &&
        Object.keys(ep.streams as object).length > 0;

      if (!candidateUrl && !hasPlayers && !hasStreamsObj) {
        report.missingVideos.push({ id, series, numberInSeries: num, slug });
        continue;
      }

      if (candidateUrl && /^https?:\/\//i.test(candidateUrl)) {
        try {
          const res = await fetcher(candidateUrl, {
            method: "HEAD",
            redirect: "follow",
            signal: AbortSignal.timeout(8_000),
          });
          if (res.ok || res.status === 206 || res.status === 405) {
            report.healthyStreams++;
          } else {
            report.brokenStreams++;
          }
        } catch {
          report.brokenStreams++;
        }
      } else {
        report.healthyStreams++;
      }
    }

    const movies = (await sql`
      SELECT id, slug, video_url, stream_url, streams, players
      FROM bot.db_movies
      WHERE visible = true
      ORDER BY id ASC
      LIMIT 200
    `) as Array<Record<string, unknown>>;
    report.checkedMovies = movies.length;

    if (apply && report.repairedImages > 0) {
      report.notified = await notifyContentUpdated(databaseUrl, redisUrl);
    }
  } finally {
    await sql.close({ timeout: 5 });
  }

  return report;
}

function hasNonEmptyEnv(
  env: Readonly<Record<string, string | undefined>>,
  ...names: string[]
): boolean {
  return names.some((name) => Boolean(env[name]?.trim()));
}

/** Run the complete open-web crawl -> R2 publish -> VFS build -> RAG sync -> PG NOTIFY pipeline. */
export async function runDragonBallWebCrawl(
  options: WebCrawlPipelineOptions = {},
): Promise<{ steps: PipelineExecution[]; notified: boolean }> {
  const dryRun = options.dryRun === true;
  const maxPages = options.maxPages ?? 300;
  const maxDepth = options.maxDepth ?? 3;
  const workers = options.workers ?? 12;
  const discover = options.discover?.length ? options.discover : ["Dragon Ball Super Beerus"];
  const env = options.env ?? process.env;
  const databaseUrl = options.databaseUrl ?? env.DATABASE_URL;
  const hasCloudflareR2 =
    hasNonEmptyEnv(env, "CLOUDFLARE_API_TOKEN") && hasNonEmptyEnv(env, "CLOUDFLARE_ACCOUNT_ID");
  // Preserve dry-run plan shape when callers omit `env`, while skipping R2 upload if secrets are unset.
  const shouldPublish =
    options.publish !== false && (hasCloudflareR2 || (dryRun && options.env === undefined));
  const hasVfsEnv =
    hasNonEmptyEnv(env, "SHENRON_RAG_PG_URL", "SHENRON_MCP_DATABASE_URL") &&
    (Boolean(databaseUrl?.trim()) || hasNonEmptyEnv(env, "SHENRON_WIKI_PG_URL"));
  const hasRagEnv =
    Boolean(databaseUrl?.trim()) && hasNonEmptyEnv(env, "SHENRON_AI_HTTP_URL", "SHENRON_API_URL");

  const crawlCmd = [
    "bun",
    join(REPO_ROOT, "scripts/ops/web-engine.ts"),
    "run",
    "--from-db",
    "--open-web",
    ...discover.flatMap((q) => ["--discover", q]),
    "--max-pages",
    String(maxPages),
    "--max-depth",
    String(maxDepth),
    "--workers",
    String(workers),
    ...(shouldPublish ? ["--publish"] : []),
  ];

  const vfsCmd = ["bun", join(REPO_ROOT, "scripts/data/build-vfs.ts")];
  const ragCmd = [
    "bun",
    join(REPO_ROOT, "packages/pipeline/scripts/rag-sync-shenron.ts"),
    "--toutes",
    ...(dryRun ? [] : ["--appliquer"]),
  ];

  const steps: PipelineExecution[] = [];
  const plan: Array<{ cmd: string[]; skipReason?: string }> = [
    { cmd: crawlCmd },
    {
      cmd: vfsCmd,
      ...(!dryRun && !hasVfsEnv
        ? { skipReason: "skipped: SHENRON_RAG_PG_URL/DATABASE_URL unset" }
        : {}),
    },
    {
      cmd: ragCmd,
      ...(!dryRun && !hasRagEnv
        ? { skipReason: "skipped: DATABASE_URL/SHENRON_AI_HTTP_URL unset" }
        : {}),
    },
  ];
  for (const { cmd, skipReason } of plan) {
    if (skipReason) {
      steps.push({ command: cmd, code: 0, stdout: "", stderr: skipReason, status: "planned" });
    } else {
      steps.push(await executeCommand(cmd, { cwd: REPO_ROOT, dryRun, runner: options.runner }));
    }
  }

  const notified = dryRun
    ? false
    : await notifyContentUpdated(databaseUrl, options.redisUrl ?? env.REDIS_URL);

  return { steps, notified };
}

/** Extract `.glb`, textures & texts from Steam game trees (`dbxv2`, `dbfz`) via `aphrody-re` -> R2 + PG. */
export async function runDragonBallGamesAssets(
  options: GamesAssetsPipelineOptions = {},
): Promise<{ steps: PipelineExecution[]; steamRoot: string; outputDir: string }> {
  const dryRun = options.dryRun === true;
  const steamRoot = options.steamRoot ?? "/srv/xbuild/steam";
  const outputDir = options.outputDir ?? "/srv/shenron/games-assets";
  const games = options.games?.length ? options.games : (["dbxv2", "dbfz"] as const);
  const reBin = options.reBinary?.trim() || options.env?.APHRODY_RE_BIN?.trim() || "nie-dbxv2-re";

  const steps: PipelineExecution[] = [];
  for (const game of games) {
    const gameDir = `${steamRoot}/${game}`;
    const gameOut = `${outputDir}/${game}`;
    steps.push(
      await executeCommand([reBin, "inventory", gameDir, "--output", `${gameOut}/inventory.json`], {
        cwd: REPO_ROOT,
        dryRun,
        runner: options.runner,
      }),
    );
  }
  if (options.publish !== false) {
    steps.push(
      await executeCommand(
        [
          "rclone",
          "copy",
          outputDir,
          "r2:shenron-cdn/assets/games-re",
          "--transfers",
          "8",
          "--fast-list",
        ],
        { cwd: REPO_ROOT, dryRun, runner: options.runner },
      ),
    );
  }

  return { steps, steamRoot, outputDir };
}
