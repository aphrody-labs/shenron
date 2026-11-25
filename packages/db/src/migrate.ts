// SPDX-License-Identifier: Apache-2.0
/**
 * Idempotent PostgreSQL auto-migration runner for `deploy/sql/*.sql`.
 * Runtime class: `bun`.
 */
import type { SQL } from "bun";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { EnvSource } from "./config";
import { createSql } from "./sql";

export interface MigrationFile {
  id: string;
  path: string;
  sha256: string;
  sql: string;
  orderKey: string;
}

export interface AutoMigrateResult {
  ok: boolean;
  applied: string[];
  skipped: string[];
  failed: Array<{ id: string; error: string }>;
  total: number;
}

export interface RunAutoMigrationsOptions {
  sqlDir?: string;
  dryRun?: boolean;
  env?: EnvSource;
  log?: (msg: string) => void;
}

const PRIORITY_RANKS: Readonly<Record<string, string>> = {
  "2026-11-23-canonical-slugs-and-subdomains.sql": "01",
  "2026-11-23-episode-slugs.sql": "02",
  "2026-11-23-dragon-ball-games-cdn.sql": "03",
  "2026-11-23-auto-indexer-checkpoints.sql": "04",
};

const MIGRATION_ADVISORY_LOCK_KEY = 88420261123;

/** Resolve the SQL migrations directory across repo, package, or standalone release layouts. */
export function resolveSqlMigrationsDir(explicit?: string, env?: EnvSource): string {
  const candidates = [
    explicit?.trim(),
    env?.SHENRON_SQL_DIR?.trim(),
    resolve(import.meta.dir, "../../../deploy/sql"),
    resolve(process.cwd(), "deploy/sql"),
    "/opt/shenron/current/deploy/sql",
  ].filter((value): value is string => Boolean(value));
  for (const dir of candidates) {
    if (existsSync(dir)) return dir;
  }
  return candidates[0] ?? resolve(process.cwd(), "deploy/sql");
}

/** Deterministic sort key placing YYYY-MM-DD and YYYYMMDD migrations in chronological order. */
export function migrationOrderKey(filename: string): string {
  const dateMatch = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(filename);
  const dateDigits = dateMatch ? `${dateMatch[1]}${dateMatch[2]}${dateMatch[3]}` : "99999999";
  const rank = PRIORITY_RANKS[filename] ?? "50";
  return `${dateDigits}_${rank}_${filename}`;
}

/** Normalized LF SHA-256 checksum matching Drizzle / cross-OS line endings. */
export function migrationSha256(sqlText: string): string {
  const normalized = sqlText.replace(/\r\n/g, "\n");
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

/**
 * Remove `SET LOCAL ROLE shenron;` statements when the current PostgreSQL user
 * cannot assume role `shenron` (for example local test/CI Postgres instances).
 */
export function prepareMigrationSql(sqlText: string, canSetShenronRole: boolean): string {
  const normalized = sqlText.replace(/\r\n/g, "\n");
  if (canSetShenronRole) return normalized;
  return normalized.replace(/^\s*SET\s+LOCAL\s+ROLE\s+shenron\s*;\s*$/gim, "");
}

/** Discover and sort all forward `deploy/sql/*.sql` files (skipping `*.rollback.sql`). */
export async function loadSqlMigrations(
  sqlDir?: string,
  env?: EnvSource,
): Promise<MigrationFile[]> {
  const dir = resolveSqlMigrationsDir(sqlDir, env);
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  const files = entries
    .filter(
      (entry) =>
        entry.isFile() && entry.name.endsWith(".sql") && !entry.name.endsWith(".rollback.sql"),
    )
    .map((entry) => entry.name)
    .toSorted((a, b) => migrationOrderKey(a).localeCompare(migrationOrderKey(b)));

  const loaded: MigrationFile[] = [];
  for (const name of files) {
    const filePath = join(dir, name);
    const raw = await readFile(filePath, "utf8");
    loaded.push({
      id: name,
      path: filePath,
      sha256: migrationSha256(raw),
      sql: raw.replace(/\r\n/g, "\n"),
      orderKey: migrationOrderKey(name),
    });
  }
  return loaded;
}

async function detectPreexistingBaseline(sql: SQL, migrationId: string): Promise<boolean> {
  try {
    switch (migrationId) {
      case "20261011_media_edition_aliases.sql": {
        const rows = await sql`SELECT to_regclass('bot.media_edition_aliases')::text AS reg`;
        return Boolean(rows[0]?.reg);
      }
      case "20261012_media_page_color_unknown.sql": {
        const rows = await sql`
          SELECT EXISTS(
            SELECT 1
            FROM pg_enum e
            JOIN pg_type t ON t.oid = e.enumtypid
            JOIN pg_namespace n ON n.oid = t.typnamespace
            WHERE n.nspname = 'bot' AND t.typname = 'page_color' AND e.enumlabel = 'unknown'
          ) AS ok
        `;
        return Boolean(rows[0]?.ok);
      }
      case "20261119_shenron_mcp_audit.sql": {
        const rows = await sql`SELECT to_regclass('bot.shenron_mcp_audit')::text AS reg`;
        return Boolean(rows[0]?.reg);
      }
      case "20261119_shenron_mcp_notify.sql": {
        const rows = await sql`SELECT to_regprocedure('bot.shenron_mcp_notify()')::text AS reg`;
        return Boolean(rows[0]?.reg);
      }
      case "20261119_store_listings.sql": {
        const rows = await sql`SELECT to_regclass('bot.db_game_store_listings')::text AS reg`;
        return Boolean(rows[0]?.reg);
      }
      default:
        return false;
    }
  } catch {
    return false;
  }
}

/** Run all unapplied or updated SQL migrations under an advisory PostgreSQL lock. */
export async function runAutoMigrations(
  sql: SQL,
  options: RunAutoMigrationsOptions = {},
): Promise<AutoMigrateResult> {
  const migrations = await loadSqlMigrations(options.sqlDir, options.env);
  const applied: string[] = [];
  const skipped: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  if (options.dryRun) {
    return {
      ok: true,
      applied: [],
      skipped: migrations.map((m) => m.id),
      failed: [],
      total: migrations.length,
    };
  }

  let locked = false;
  try {
    await sql`SELECT pg_advisory_lock(${MIGRATION_ADVISORY_LOCK_KEY})`;
    locked = true;

    await sql`
      CREATE TABLE IF NOT EXISTS public.shenron_schema_migrations (
        id text PRIMARY KEY,
        sha256 text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `;

    const existingRows = await sql`
      SELECT id, sha256 FROM public.shenron_schema_migrations
    `;
    const appliedMap = new Map<string, string>();
    for (const row of existingRows as Array<{ id: string; sha256: string }>) {
      appliedMap.set(row.id, row.sha256);
    }

    const roleRows = await sql`
      SELECT EXISTS(
        SELECT 1 FROM pg_roles WHERE rolname = 'shenron'
      ) AND pg_has_role(current_user, 'shenron', 'MEMBER') AS can_set
    `;
    const canSetShenronRole = Boolean((roleRows as Array<{ can_set?: boolean }>)[0]?.can_set);

    const botTableRows = await sql`SELECT to_regclass('bot.db_episodes')::text AS reg`;
    const hasBotSchema = Boolean((botTableRows as Array<{ reg?: string | null }>)[0]?.reg);

    for (const migration of migrations) {
      if (appliedMap.get(migration.id) === migration.sha256) {
        skipped.push(migration.id);
        continue;
      }

      if (!appliedMap.has(migration.id) && (await detectPreexistingBaseline(sql, migration.id))) {
        await sql`
          INSERT INTO public.shenron_schema_migrations (id, sha256)
          VALUES (${migration.id}, ${migration.sha256})
          ON CONFLICT (id) DO UPDATE SET sha256 = EXCLUDED.sha256, applied_at = now()
        `;
        skipped.push(migration.id);
        continue;
      }

      // Skip bot-schema migrations cleanly when running against a bare public-only shadow DB.
      if (!hasBotSchema && /\bbot\.[a-z_]+/i.test(migration.sql)) {
        skipped.push(migration.id);
        continue;
      }

      const executableSql = prepareMigrationSql(migration.sql, canSetShenronRole);
      try {
        await sql.begin(async (tx) => {
          await tx.unsafe(executableSql).simple();
          await tx`
            INSERT INTO public.shenron_schema_migrations (id, sha256)
            VALUES (${migration.id}, ${migration.sha256})
            ON CONFLICT (id) DO UPDATE SET sha256 = EXCLUDED.sha256, applied_at = now()
          `;
        });
        applied.push(migration.id);
        options.log?.(`Applied SQL migration ${migration.id}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failed.push({ id: migration.id, error: message });
        options.log?.(`Failed SQL migration ${migration.id}: ${message}`);
        break;
      }
    }
  } finally {
    if (locked) {
      await sql`SELECT pg_advisory_unlock(${MIGRATION_ADVISORY_LOCK_KEY})`.catch(() => {});
    }
  }

  return {
    ok: failed.length === 0,
    applied,
    skipped,
    failed,
    total: migrations.length,
  };
}

/** Convenience entrypoint opening and closing its own `Bun.SQL` pool for startup hooks or CLI. */
export async function ensureDatabaseSchema(
  options: RunAutoMigrationsOptions & { url?: string } = {},
): Promise<AutoMigrateResult> {
  const env = options.env ?? process.env;
  const databaseUrl = (options.url ?? env.DATABASE_URL ?? "").trim();
  if (!databaseUrl) {
    return { ok: true, applied: [], skipped: [], failed: [], total: 0 };
  }
  const sql = createSql({
    url: databaseUrl,
    applicationName: "shenron-auto-migrate",
    max: 2,
    prepare: false,
  });
  try {
    return await runAutoMigrations(sql, { ...options, env });
  } finally {
    await sql.close({ timeout: 3 }).catch(() => {});
  }
}
