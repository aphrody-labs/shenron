// SPDX-License-Identifier: Apache-2.0
/**
 * Raw native Bun.SQL client and PostgreSQL connection option resolution.
 * Runtime class: `bun`.
 */
import { SQL } from "bun";
import { type EnvSource, resolveDatabaseUrl, resolvePoolMax } from "./config";

/** Default connection lifetime (seconds) before Bun.SQL recycles it. */
export const DEFAULT_MAX_LIFETIME_SECONDS = 1800;

export interface PgClientOptions {
  /** Explicit URL; defaults to `env.DATABASE_URL`, read at call time. */
  url?: string;
  /** Environment source; defaults to `process.env` at call time. */
  env?: EnvSource;
  /** Pool size; defaults to `resolvePoolMax(DATABASE_POOL_MAX)`, capped at 20. */
  max?: number;
  /** `application_name` reported to PostgreSQL (one per process). */
  applicationName: string;
  /** Default 30. */
  idleTimeoutSeconds?: number;
  /** Default 5. */
  connectTimeoutSeconds?: number;
  /** Default true (local PostgreSQL, no pgbouncer). */
  prepare?: boolean;
}

export interface BunSqlOptions extends PgClientOptions {
  /** Default 1800 s. */
  maxLifetimeSeconds?: number;
}

export interface ResolvedPgClientOptions {
  url: string;
  max: number;
  applicationName: string;
  idleTimeoutSeconds: number;
  connectTimeoutSeconds: number;
  prepare: boolean;
}

/** Resolves URL and pool size; environment read inside the call only. */
export function resolvePgClientOptions(options: PgClientOptions): ResolvedPgClientOptions {
  const env = options.env ?? process.env;
  const max =
    options.max !== undefined
      ? resolvePoolMax(String(options.max))
      : resolvePoolMax(env.DATABASE_POOL_MAX);
  return {
    url: resolveDatabaseUrl(options.url ?? env.DATABASE_URL),
    max,
    applicationName: options.applicationName,
    idleTimeoutSeconds: options.idleTimeoutSeconds ?? 30,
    connectTimeoutSeconds: options.connectTimeoutSeconds ?? 5,
    prepare: options.prepare ?? true,
  };
}

/** Bun.SQL constructor options derived from {@link BunSqlOptions} (no connection). */
export function bunSqlOptions(options: BunSqlOptions) {
  const resolved = resolvePgClientOptions(options);
  return {
    url: resolved.url,
    max: resolved.max,
    idleTimeout: resolved.idleTimeoutSeconds,
    connectionTimeout: resolved.connectTimeoutSeconds,
    maxLifetime: options.maxLifetimeSeconds ?? DEFAULT_MAX_LIFETIME_SECONDS,
    prepare: resolved.prepare,
    connection: { application_name: resolved.applicationName },
  };
}

/** Raw native Bun.SQL pool (connects lazily on first query). */
export function createSql(options: BunSqlOptions): SQL {
  const { url, ...rest } = bunSqlOptions(options);
  return new SQL(url, rest);
}
