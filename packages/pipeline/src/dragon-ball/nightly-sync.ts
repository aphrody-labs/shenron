// SPDX-License-Identifier: Apache-2.0
/**
 * Nightly sync of the whole Dragon Ball chronology (every episode, every film).
 *
 * TypeScript orchestrates, Python does the web work (`services/python-media`: VoirAnime embeds,
 * yt-dlp stream repair, manga covers) and Rust inspects the game files (`nie-dbxv2-re`).
 * Each run is recorded in `public.shenron_sync_runs`; Python snapshots every row it changes, so a
 * series whose playable coverage dropped is rolled back alone and the rest of the run stays.
 */
import { join, resolve } from "node:path";
import { createSql } from "@aphrody/shenron-db/sql";
import { executeCommand, type CommandRunner } from "../execution";
import { runAutoIndexerCycle } from "./auto-indexer";
import { runDragonBallGamesAssets } from "./streams-sync";

const REPO_ROOT = resolve(import.meta.dir, "../../../..");

export interface SeriesCoverage {
  total: number;
  playable: number;
}

export type Coverage = Record<string, SeriesCoverage>;

export interface ChronologyGaps {
  episodesWithoutNumber: number;
  episodesWithoutAirDate: number;
  filmsWithoutReleaseDate: number;
}

export interface NightlySyncOptions {
  apply?: boolean;
  dryRun?: boolean;
  series?: string;
  /** Playable rows a series may lose before it is rolled back (default 0). */
  tolerance?: number;
  databaseUrl?: string;
  env?: Readonly<Record<string, string | undefined>>;
  runner?: CommandRunner;
  log?: (line: string) => void;
}

export interface NightlySyncReport {
  schema: "shenron-nightly-sync/v1";
  runId: string;
  startedAt: string;
  finishedAt: string;
  apply: boolean;
  dryRun: boolean;
  status: "ok" | "rolled-back" | "failed" | "planned";
  coverageBefore: Coverage | null;
  coverageAfter: Coverage | null;
  chronology: ChronologyGaps | null;
  rolledBack: string[];
  steps: Array<{ name: string; ok: boolean; detail?: string }>;
}

/** Series (or `FILMS`) whose playable count fell by more than `tolerance`. */
export function decideRollback(before: Coverage, after: Coverage, tolerance = 0): string[] {
  const regressed: string[] = [];
  for (const [series, was] of Object.entries(before)) {
    const now = after[series]?.playable ?? 0;
    if (now < was.playable - tolerance) regressed.push(series);
  }
  return regressed.sort();
}

/** `SHENRON_PYTHON_MEDIA_CMD` (space separated) or `uv run` on the checked-in project. */
export function pythonMediaCommand(env: Readonly<Record<string, string | undefined>>): string[] {
  const custom = env.SHENRON_PYTHON_MEDIA_CMD?.trim();
  if (custom) return custom.split(/\s+/);
  return ["uv", "run", "--project", join(REPO_ROOT, "services/python-media"), "shenron-media"];
}

const PLAYABLE = `(coalesce(btrim(video_url), '') <> ''
  OR coalesce(btrim(stream_url), '') <> ''
  OR (jsonb_typeof(players) = 'array' AND jsonb_array_length(players) > 0))`;

async function readCoverage(
  databaseUrl: string,
): Promise<{ coverage: Coverage; chronology: ChronologyGaps }> {
  const sql = createSql({
    url: databaseUrl,
    applicationName: "shenron-nightly-sync",
    max: 1,
    prepare: false,
  });
  try {
    const episodes = await sql.unsafe(
      `SELECT upper(series) AS series, count(*)::int AS total, count(*) FILTER (WHERE ${PLAYABLE})::int AS playable
       FROM bot.db_episodes WHERE visible = true GROUP BY 1`,
    );
    const films = await sql.unsafe(
      `SELECT count(*)::int AS total, count(*) FILTER (WHERE ${PLAYABLE})::int AS playable
       FROM bot.db_movies WHERE visible = true`,
    );
    const gaps = await sql.unsafe(
      `SELECT
         (SELECT count(*)::int FROM bot.db_episodes WHERE visible AND number_in_series IS NULL) AS episodes_without_number,
         (SELECT count(*)::int FROM bot.db_episodes WHERE visible AND air_date IS NULL) AS episodes_without_air_date,
         (SELECT count(*)::int FROM bot.db_movies WHERE visible AND release_date IS NULL) AS films_without_release_date`,
    );
    const coverage: Coverage = {};
    for (const row of episodes as Array<{ series: string; total: number; playable: number }>) {
      coverage[row.series] = { total: Number(row.total), playable: Number(row.playable) };
    }
    const film = (films as Array<{ total: number; playable: number }>)[0];
    coverage.FILMS = { total: Number(film?.total ?? 0), playable: Number(film?.playable ?? 0) };
    const gap = (gaps as Array<Record<string, number>>)[0] ?? {};
    return {
      coverage,
      chronology: {
        episodesWithoutNumber: Number(gap.episodes_without_number ?? 0),
        episodesWithoutAirDate: Number(gap.episodes_without_air_date ?? 0),
        filmsWithoutReleaseDate: Number(gap.films_without_release_date ?? 0),
      },
    };
  } finally {
    await sql.close({ timeout: 2 }).catch(() => {});
  }
}

async function recordRun(
  databaseUrl: string,
  runId: string,
  report: NightlySyncReport,
  finished: boolean,
): Promise<void> {
  const sql = createSql({
    url: databaseUrl,
    applicationName: "shenron-nightly-sync",
    max: 1,
    prepare: false,
  });
  try {
    await sql`
      INSERT INTO public.shenron_sync_runs (run_id, kind, status, coverage_before, coverage_after, rolled_back, report, finished_at)
      VALUES (${runId}::uuid, 'nightly', ${report.status}, ${JSON.stringify(report.coverageBefore)}::jsonb,
              ${JSON.stringify(report.coverageAfter)}::jsonb, ${JSON.stringify(report.rolledBack)}::jsonb,
              ${JSON.stringify(report)}::jsonb, ${finished ? new Date() : null})
      ON CONFLICT (run_id) DO UPDATE SET
        status = EXCLUDED.status, coverage_after = EXCLUDED.coverage_after, rolled_back = EXCLUDED.rolled_back,
        report = EXCLUDED.report, finished_at = EXCLUDED.finished_at
    `;
  } finally {
    await sql.close({ timeout: 2 }).catch(() => {});
  }
}

export async function runNightlySync(options: NightlySyncOptions = {}): Promise<NightlySyncReport> {
  const env = options.env ?? process.env;
  const dryRun = options.dryRun === true;
  const apply = options.apply === true && !dryRun;
  const databaseUrl = (options.databaseUrl ?? env.DATABASE_URL ?? "").trim();
  const log = options.log ?? (() => {});
  const runId = crypto.randomUUID();
  const python = pythonMediaCommand(env);
  const pyDir = join(REPO_ROOT, "services/python-media");
  const report: NightlySyncReport = {
    schema: "shenron-nightly-sync/v1",
    runId,
    startedAt: new Date().toISOString(),
    finishedAt: "",
    apply,
    dryRun,
    status: dryRun ? "planned" : "ok",
    coverageBefore: null,
    coverageAfter: null,
    chronology: null,
    rolledBack: [],
    steps: [],
  };
  const step = async (name: string, run: () => Promise<unknown>): Promise<boolean> => {
    try {
      await run();
      report.steps.push({ name, ok: true });
      log(`ok ${name}`);
      return true;
    } catch (error) {
      const detail = error instanceof Error ? error.message.slice(0, 400) : String(error);
      report.steps.push({ name, ok: false, detail });
      log(`failed ${name}: ${detail}`);
      return false;
    }
  };
  const py = (args: string[], timeoutMs: number) =>
    executeCommand([...python, ...args], { cwd: pyDir, dryRun, runner: options.runner, timeoutMs });

  if (!dryRun && databaseUrl) {
    const read = await readCoverage(databaseUrl);
    report.coverageBefore = read.coverage;
    await recordRun(databaseUrl, runId, report, false);
  }

  const seriesArgs = options.series ? ["--series", options.series] : [];
  const syncOk = await step("voiranime-sync", () =>
    py(
      ["sync-voiranime", "--run-id", runId, ...seriesArgs, ...(apply ? ["--apply"] : [])],
      4 * 3_600_000,
    ),
  );
  await step("fix-episodes", () =>
    py(["fix-episodes", "--limit", "400", ...seriesArgs, ...(apply ? ["--apply"] : [])], 3_600_000),
  );
  await step("fix-manga", () =>
    py(["fix-manga", "--limit", "100", ...(apply ? ["--apply"] : [])], 1_800_000),
  );
  await step("games-inventory (rust nie-dbxv2-re)", () =>
    runDragonBallGamesAssets({
      steamRoot: env.SHENRON_STEAM_ROOT ?? "/srv/xbuild/steam",
      outputDir: env.SHENRON_GAMES_OUT_DIR ?? "/srv/shenron/games-assets",
      publish: apply,
      dryRun,
      env,
      runner: options.runner,
    }),
  );

  if (!dryRun && databaseUrl) {
    const read = await readCoverage(databaseUrl);
    report.coverageAfter = read.coverage;
    report.chronology = read.chronology;
    const regressed =
      report.coverageBefore === null
        ? []
        : decideRollback(report.coverageBefore, read.coverage, options.tolerance ?? 0);
    const targets = syncOk ? regressed : ["*"];
    for (const series of targets) {
      const ok = await step(`rollback ${series}`, () =>
        py(
          ["rollback", "--run-id", runId, ...(series === "*" ? [] : ["--series", series])],
          600_000,
        ),
      );
      if (ok) report.rolledBack.push(series);
    }
    if (report.rolledBack.length > 0) {
      report.status = "rolled-back";
      report.coverageAfter = (await readCoverage(databaseUrl)).coverage;
    } else if (report.steps.some((s) => !s.ok)) {
      report.status = "failed";
    }
  }

  await step("cache", () =>
    runAutoIndexerCycle({ stages: ["cache"], apply, dryRun, databaseUrl, env }),
  );
  report.finishedAt = new Date().toISOString();
  if (!dryRun && databaseUrl) await recordRun(databaseUrl, runId, report, true);
  return report;
}
