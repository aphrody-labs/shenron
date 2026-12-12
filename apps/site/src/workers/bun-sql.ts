// SPDX-License-Identifier: Apache-2.0
/**
 * `Bun.SQL` rendered on Cloudflare Workers.
 *
 * The data layer of this repository speaks a single dialect: `Bun.SQL` tagged templates plus
 * `drizzle-orm/bun-sql`, which only ever calls `unsafe()`, `begin()` and `savepoint()`. Workers
 * have no `Bun.SQL`, so this module reimplements that surface on `node-postgres` and routes every
 * connection through the Hyperdrive binding, which pools them to the PostgreSQL cluster of the
 * kept VPS across a Cloudflare Tunnel.
 *
 * Runtime class: `workers`. See `docs/decisions/0013-cloudflare-integral-vps-unique.md`.
 */
import { env } from "cloudflare:workers";
import { Client, types as pgTypes, type QueryResultRow } from "pg";

type Param = unknown;

/**
 * Type parity with `Bun.SQL`.
 *
 * Rendering a row is not enough: it has to carry the same JavaScript shapes the rest of the code
 * was written against. `node-postgres` disagrees with `Bun.SQL` on three OIDs, and each one is a
 * silent corruption rather than an error:
 *
 * - `date` (1082) and `timestamp` (1114) carry no zone. `node-postgres` reads them in the local
 *   zone of the process, `Bun.SQL` reads them as UTC, so every date moves by the host offset —
 *   an air date lands on the previous day.
 * - `interval` (1186) becomes a `{ days: 1 }` object under `node-postgres` and stays the raw
 *   string under `Bun.SQL`. Call sites treat it as a string, and `value.startsWith(...)` then
 *   throws inside a React server render, which never completes: the Workers runtime cancels the
 *   request after 10 s and the page returns 500.
 *
 * Parsers are attached per client, never through the global `pg` registry, so importing this
 * module cannot change the behaviour of another consumer.
 */
const UTC_PARSERS: Record<number, (raw: string) => unknown> = {
  // `2026-01-02` -> midnight UTC, matching Bun.
  1082: (raw) =>
    /^[+-]?infinity$/i.test(raw) ? pgTypes.getTypeParser(1082)(raw) : new Date(`${raw}T00:00:00Z`),
  // `2026-01-02 12:34:56[.123]` -> the same wall clock read as UTC.
  1114: (raw) =>
    /^[+-]?infinity$/i.test(raw)
      ? pgTypes.getTypeParser(1114)(raw)
      : new Date(`${raw.replace(" ", "T")}Z`),
  // Bun hands back the PostgreSQL text form untouched.
  1186: (raw) => raw,
};

const BUN_COMPATIBLE_TYPES = {
  getTypeParser: (oid: number, format?: unknown) =>
    UTC_PARSERS[oid] ??
    (pgTypes.getTypeParser as (o: number, f?: unknown) => (raw: string) => unknown)(oid, format),
};

/**
 * Connection string handed to `node-postgres`. The Hyperdrive binding always wins: it is the only
 * route to the database, and it hides the real credentials behind a local pooled socket.
 */
function connectionString(fallback?: string): string {
  const binding = (env as { HYPERDRIVE?: { connectionString?: string } }).HYPERDRIVE;
  const fromBinding = binding?.connectionString;
  if (fromBinding) return fromBinding;
  if (fallback) return fallback;
  throw new Error(
    "no PostgreSQL connection available: bind HYPERDRIVE on the Worker or pass an explicit URL",
  );
}

/**
 * Result of `unsafe()`: awaiting it yields row objects, and `.values()` yields positional arrays,
 * exactly like `Bun.SQL`. Both shapes come from one round trip, chosen by `rowMode`.
 */
class PendingQuery<Row extends QueryResultRow> implements PromiseLike<Row[]> {
  constructor(private readonly run: (rowMode: "objects" | "array") => Promise<unknown[]>) {}

  // oxlint-disable-next-line unicorn/no-thenable -- PendingQuery intentionally implements PromiseLike to mirror Bun.SQL.
  then<TResult1 = Row[], TResult2 = never>(
    onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.run("objects")
      .then((rows) => rows as Row[])
      .then(onfulfilled, onrejected);
  }

  catch<TResult = never>(
    onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null,
  ): Promise<Row[] | TResult> {
    return (this.run("objects") as Promise<Row[]>).catch(onrejected);
  }

  finally(onfinally?: (() => void) | null): Promise<Row[]> {
    return (this.run("objects") as Promise<Row[]>).finally(onfinally);
  }

  /** Positional rows, the shape `drizzle-orm` maps when it knows the field list. */
  values(): Promise<unknown[][]> {
    return this.run("array") as Promise<unknown[][]>;
  }

  /** `Bun.SQL` exposes the raw rows under this name as well. */
  raw(): Promise<unknown[][]> {
    return this.values();
  }
}

/**
 * Deadlines, in milliseconds. A Worker is killed by the runtime when its code "hung and would
 * never generate a response"; a `pg.Client` sitting on a socket that Hyperdrive has already
 * recycled does exactly that, because the query promise never settles. Every wait therefore has a
 * bound below the runtime's own patience, so a dead connection surfaces as a rejected query that
 * the caller can report instead of a cancelled request.
 */
const CONNECT_TIMEOUT_MS = 5_000;
const QUERY_TIMEOUT_MS = 8_000;

/**
 * One PostgreSQL session over Hyperdrive.
 *
 * Hyperdrive already pools upstream PostgreSQL connections at the Cloudflare edge. On Workers,
 * TCP sockets created in one request cannot be reused in another request (reusing a cached
 * `pg.Client` across requests hangs until `QUERY_TIMEOUT_MS` and poisons every second request on a
 * warm isolate). Standalone queries (`persistent = false`) therefore open a fresh short-lived
 * `pg.Client` per query and close it in `finally`, which also lets `Promise.all` queries run in
 * parallel instead of serialising on a single socket. Transactions (`persistent = true`, always
 * scoped to a single request via `sql.begin()`) keep one dedicated client until `COMMIT`/`ROLLBACK`.
 */
class Session {
  private client: Client | null = null;
  private connecting: Promise<Client> | null = null;

  constructor(
    private readonly url: string,
    private readonly persistent = false,
  ) {}

  /** Connection string of this session, so a transaction can open one of its own. */
  get connectionUrl(): string {
    return connectionString(this.url);
  }

  private createClient(): Client {
    return new Client({
      connectionString: connectionString(this.url),
      types: BUN_COMPATIBLE_TYPES,
      connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
      query_timeout: QUERY_TIMEOUT_MS,
      statement_timeout: QUERY_TIMEOUT_MS,
    });
  }

  /** Forgets the cached client so the next query reconnects. */
  private discard(client: Client | null): void {
    if (client && this.client !== client) return;
    this.client = null;
    this.connecting = null;
    void client?.end().catch(() => undefined);
  }

  private async connected(): Promise<Client> {
    if (this.client) return this.client;
    this.connecting ??= (async () => {
      const client = this.createClient();
      // `pg` emits this for a socket that drops outside a query; without a listener it would be an
      // unhandled 'error' event, and the cached client would stay poisoned.
      client.on("error", () => this.discard(client));
      try {
        await client.connect();
      } catch (error) {
        this.discard(client);
        throw error;
      }
      this.client = client;
      return client;
    })();
    try {
      return await this.connecting;
    } catch (error) {
      this.connecting = null;
      throw error;
    }
  }

  private async connectStandalone(): Promise<Client> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      const client = this.createClient();
      client.on("error", () => undefined);
      try {
        await client.connect();
        return client;
      } catch (error) {
        lastError = error;
        await client.end().catch(() => undefined);
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 40));
        }
      }
    }
    throw lastError;
  }

  async query(text: string, params: Param[], rowMode: "objects" | "array"): Promise<unknown[]> {
    if (!this.persistent) {
      const client = await this.connectStandalone();
      try {
        const result =
          rowMode === "array"
            ? await client.query({ text, values: params, rowMode: "array" })
            : await client.query({ text, values: params });
        return result.rows as unknown[];
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    const client = await this.connected();
    try {
      // Split rather than a ternary: `rowMode: "array"` selects a different `query` overload, and a
      // conditional argument widens to the `Submittable` one, which carries no `rows`.
      const result =
        rowMode === "array"
          ? await client.query({ text, values: params, rowMode: "array" })
          : await client.query({ text, values: params });
      return result.rows as unknown[];
    } catch (error) {
      this.discard(client);
      throw error;
    }
  }

  async close(): Promise<void> {
    const client = this.client;
    this.client = null;
    this.connecting = null;
    if (client) await client.end();
  }
}

/** Builds the `$1, $2…` statement of a tagged template and collects its parameters. */
function fromTemplate(
  strings: TemplateStringsArray,
  values: Param[],
): { text: string; params: Param[] } {
  let text = "";
  const params: Param[] = [];
  strings.forEach((chunk, index) => {
    text += chunk;
    if (index < values.length) {
      params.push(values[index]);
      text += `$${params.length}`;
    }
  });
  return { text, params };
}

export interface SqlOptions {
  max?: number;
  idleTimeout?: number;
  connectionTimeout?: number;
  maxLifetime?: number;
  prepare?: boolean;
  connection?: Record<string, unknown>;
}

export interface SqlClient {
  <Row extends QueryResultRow = QueryResultRow>(
    strings: TemplateStringsArray,
    ...values: Param[]
  ): PendingQuery<Row>;
  unsafe<Row extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: Param[],
  ): PendingQuery<Row>;
  begin<T>(handler: (tx: SqlClient) => Promise<T>): Promise<T>;
  savepoint<T>(handler: (tx: SqlClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  end(): Promise<void>;
}

function build(session: Session, depth: number): SqlClient {
  const sql = (<Row extends QueryResultRow = QueryResultRow>(
    strings: TemplateStringsArray,
    ...values: Param[]
  ) => {
    const { text, params } = fromTemplate(strings, values);
    return new PendingQuery<Row>((rowMode) => session.query(text, params, rowMode));
  }) as SqlClient;

  sql.unsafe = <Row extends QueryResultRow = QueryResultRow>(text: string, params: Param[] = []) =>
    new PendingQuery<Row>((rowMode) => session.query(text, params, rowMode));

  // A transaction needs a connection of its own. `Bun.SQL` reserves one; a shared `pg.Client`
  // serialises every caller onto one socket, so an unrelated page query issued while a transaction
  // is open lands between its BEGIN and COMMIT. The statements interleave, the transaction never
  // reaches COMMIT, and the page stalls until the query deadline. Depth 0 therefore opens a
  // dedicated session and closes it at the end; nested calls stay on it as SAVEPOINTs, which is
  // what `Bun.SQL` does.
  const scoped = async <T>(handler: (tx: SqlClient) => Promise<T>): Promise<T> => {
    if (depth === 0) {
      const dedicated = new Session(session.connectionUrl, true);
      try {
        return await build(dedicated, 1).begin(handler);
      } finally {
        await dedicated.close().catch(() => undefined);
      }
    }
    const nested = depth > 1;
    const name = `drizzle_sp_${depth}`;
    await session.query(nested ? `savepoint ${name}` : "begin", [], "objects");
    try {
      const result = await handler(build(session, depth + 1));
      await session.query(nested ? `release savepoint ${name}` : "commit", [], "objects");
      return result;
    } catch (error) {
      await session.query(nested ? `rollback to savepoint ${name}` : "rollback", [], "objects");
      throw error;
    }
  };

  sql.begin = scoped;
  sql.savepoint = scoped;
  sql.close = () => session.close();
  sql.end = () => session.close();
  return sql;
}

/** Drop-in replacement for `new SQL(url, options)` on Workers. */
export function SQL(url?: string, _options?: SqlOptions): SqlClient {
  return build(new Session(connectionString(url)), 0);
}

// `createSql()` calls `new SQL(...)`; a plain function used with `new` returns the object it
// returns, so both call styles work.
export default SQL;
