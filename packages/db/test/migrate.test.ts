// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import {
  ensureDatabaseSchema,
  loadSqlMigrations,
  migrationOrderKey,
  migrationSha256,
  prepareMigrationSql,
  runAutoMigrations,
} from "../src/migrate";

const REPO_SQL_DIR = resolve(import.meta.dir, "../../../deploy/sql");

describe("@aphrody/shenron-db/migrate", () => {
  test("loads forward deploy/sql migrations in deterministic chronological order and skips rollbacks", async () => {
    const migrations = await loadSqlMigrations(REPO_SQL_DIR);
    expect(migrations.length).toBeGreaterThanOrEqual(8);
    expect(migrations.some((m) => m.id.endsWith(".rollback.sql"))).toBe(false);

    const ids = migrations.map((m) => m.id);
    expect(ids).toContain("2026-11-23-canonical-slugs-and-subdomains.sql");
    expect(ids).toContain("2026-11-23-dragon-ball-games-cdn.sql");
    expect(ids).toContain("2026-11-23-auto-indexer-checkpoints.sql");

    const idxLegacy = ids.indexOf("20261119_store_listings.sql");
    const idxCanonical = ids.indexOf("2026-11-23-canonical-slugs-and-subdomains.sql");
    const idxEpSlugs = ids.indexOf("2026-11-23-episode-slugs.sql");
    const idxCheckpoint = ids.indexOf("2026-11-23-auto-indexer-checkpoints.sql");
    expect(idxLegacy).toBeGreaterThanOrEqual(0);
    expect(idxCanonical).toBeGreaterThan(idxLegacy);
    expect(idxEpSlugs).toBeGreaterThan(idxCanonical);
    expect(idxCheckpoint).toBeGreaterThan(idxEpSlugs);
    expect(migrationOrderKey("20261011_x.sql") < migrationOrderKey("2026-11-23-a.sql")).toBe(true);
  });

  test("normalizes CRLF/LF when hashing and strips SET LOCAL ROLE shenron when role is unavailable", () => {
    const lf = "SET LOCAL ROLE shenron;\nSELECT 1;\n";
    const crlf = "SET LOCAL ROLE shenron;\r\nSELECT 1;\r\n";
    expect(migrationSha256(lf)).toBe(migrationSha256(crlf));

    expect(prepareMigrationSql(crlf, false).trim()).toBe("SELECT 1;");
    expect(prepareMigrationSql(crlf, true)).toContain("SET LOCAL ROLE shenron;");
  });

  test("supports dry-run planning without mutating database and skips when DATABASE_URL is absent", async () => {
    const noopResult = await ensureDatabaseSchema({ env: {} });
    expect(noopResult).toEqual({
      ok: true,
      applied: [],
      skipped: [],
      failed: [],
      total: 0,
    });

    const fakeSql = Object.assign(() => {
      throw new Error("should not execute in dryRun");
    }, {}) as never;
    const dry = await runAutoMigrations(fakeSql, { sqlDir: REPO_SQL_DIR, dryRun: true });
    expect(dry.ok).toBe(true);
    expect(dry.applied).toEqual([]);
    expect(dry.skipped.length).toBe(dry.total);
    expect(dry.total).toBeGreaterThanOrEqual(8);
  });
});
