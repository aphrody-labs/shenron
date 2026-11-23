// SPDX-License-Identifier: Apache-2.0
/**
 * Sole PostgreSQL driver for Shenron: native `Bun.SQL` + `drizzle-orm/bun-sql`.
 * Zero external PostgreSQL driver dependency. Runtime class: `bun`.
 */
import type { SQL } from "bun";
import { drizzle, type BunSQLDatabase } from "drizzle-orm/bun-sql";
import { fullSchema, type FullSchema } from "./full-schema";
import * as schema from "./schema";
import {
  type BunSqlOptions,
  DEFAULT_MAX_LIFETIME_SECONDS,
  type PgClientOptions,
  type ResolvedPgClientOptions,
  bunSqlOptions,
  createSql,
  resolvePgClientOptions,
} from "./sql";

export { DEFAULT_MAX_LIFETIME_SECONDS, bunSqlOptions, createSql, resolvePgClientOptions, schema };
export type { BunSqlOptions, PgClientOptions, ResolvedPgClientOptions };

export type ShenronBunDb = BunSQLDatabase<typeof schema>;
export type ShenronFullBunDb = BunSQLDatabase<FullSchema>;
export type ShenronDb = ShenronBunDb;
export type ShenronFullDb = ShenronFullBunDb;

/** Raw native Bun.SQL pool (connects lazily). 100% Bun native. */
export function createBunSql(options: BunSqlOptions): SQL {
  return createSql(options);
}

export interface CreateBunDbOptions extends Partial<BunSqlOptions> {
  /** Relational schema given to Drizzle: `public` (default) or `full` (public + bot). */
  schema?: "public" | "full";
}

export interface CreateDbOptions extends CreateBunDbOptions {}

export function createBunDb(options: CreateBunDbOptions & { schema: "full" }): {
  db: ShenronFullBunDb;
  client: SQL;
};
export function createBunDb(options?: CreateBunDbOptions): { db: ShenronBunDb; client: SQL };
export function createBunDb(options: CreateBunDbOptions = {}): {
  db: ShenronBunDb | ShenronFullBunDb;
  client: SQL;
} {
  const client = createBunSql({
    ...options,
    applicationName: options.applicationName ?? "shenron-bun",
  });
  if (options.schema === "full") {
    return { db: drizzle({ client, schema: fullSchema }), client };
  }
  return { db: drizzle({ client, schema }), client };
}

/** Primary Drizzle + native Bun.SQL factory (backwards-compatible signature). */
export function createDb(options: CreateDbOptions & { schema: "full" }): {
  db: ShenronFullDb;
  client: SQL;
};
export function createDb(options?: CreateDbOptions): { db: ShenronDb; client: SQL };
export function createDb(options: CreateDbOptions = {}): {
  db: ShenronDb | ShenronFullDb;
  client: SQL;
} {
  if (options.schema === "full") {
    return createBunDb({ ...options, schema: "full" });
  }
  return createBunDb(options);
}

type CloseableClient = Pick<SQL, "close">;

/** Gracefully drains and closes a native Bun.SQL client or `{ client }` handle. */
export async function closeDb(
  target: CloseableClient | { client: CloseableClient } | null | undefined,
  timeoutSeconds = 5,
): Promise<void> {
  if (!target) return;
  const client = "client" in target ? target.client : target;
  await client.close({ timeout: timeoutSeconds });
}
