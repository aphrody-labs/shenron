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
import { Client, type QueryResultRow } from "pg";

type Param = unknown;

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

/** One PostgreSQL session: a `pg.Client` leased from Hyperdrive for the length of a request. */
class Session {
  private client: Client | null = null;
  private connecting: Promise<Client> | null = null;

  constructor(private readonly url: string) {}

  private async connected(): Promise<Client> {
    if (this.client) return this.client;
    this.connecting ??= (async () => {
      const client = new Client({ connectionString: this.url });
      await client.connect();
      this.client = client;
      return client;
    })();
    return this.connecting;
  }

  async query(text: string, params: Param[], rowMode: "objects" | "array"): Promise<unknown[]> {
    const client = await this.connected();
    // Split rather than a ternary: `rowMode: "array"` selects a different `query` overload, and a
    // conditional argument widens to the `Submittable` one, which carries no `rows`.
    const result =
      rowMode === "array"
        ? await client.query({ text, values: params, rowMode: "array" })
        : await client.query({ text, values: params });
    return result.rows as unknown[];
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

  // A transaction and a savepoint differ only by nesting depth: both run on the same session, so a
  // nested `transaction()` becomes `SAVEPOINT`, matching `Bun.SQL`.
  const scoped = async <T>(handler: (tx: SqlClient) => Promise<T>): Promise<T> => {
    const nested = depth > 0;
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
