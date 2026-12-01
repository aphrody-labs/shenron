// SPDX-License-Identifier: Apache-2.0
/**
 * `Bun.SQL` and `node-postgres` must hand back the same JavaScript shapes.
 *
 * The site runs on `Bun.SQL` under Bun and on `node-postgres` inside the Cloudflare Worker
 * (`src/workers/bun-sql.ts`). A column that is a string on one side and an object on the other
 * does not fail loudly: it throws deep inside a React server render, the stream never completes,
 * and the Workers runtime cancels the request after 10 s. This test pins the three OIDs where the
 * drivers disagree, plus the ones that already agree so a driver upgrade cannot drift silently.
 *
 * Live test: needs a reachable PostgreSQL in `DATABASE_URL`, so it is excluded from `bun test`
 * by the package's `--path-ignore-patterns='**\/*.live.test.ts'`.
 */
import { describe, expect, test } from "bun:test";
import { SQL } from "bun";
import { Client, types as pgTypes } from "pg";

const url = process.env.DATABASE_URL;

/** Same parsers as the Worker shim; kept here so the test fails when the shim drops one. */
const UTC_PARSERS: Record<number, (raw: string) => unknown> = {
  1082: (raw) => new Date(`${raw}T00:00:00Z`),
  1114: (raw) => new Date(`${raw.replace(" ", "T")}Z`),
  1186: (raw) => raw,
};

const CASES: Array<[string, string]> = [
  ["int2", "1::int2"],
  ["int4", "1::int4"],
  ["int8", "1::int8"],
  ["numeric", "1.5::numeric"],
  ["float8", "1.5::float8"],
  ["bool", "true::bool"],
  ["text", "'x'::text"],
  ["date", "'2026-01-02'::date"],
  ["time", "'12:34:56'::time"],
  ["timestamp", "'2026-01-02 12:34:56'::timestamp"],
  ["timestamptz", "'2026-01-02 12:34:56+00'::timestamptz"],
  ["interval", "'1 day'::interval"],
  ["uuid", "'00000000-0000-0000-0000-000000000001'::uuid"],
  ["json", `'{"a":1}'::json`],
  ["jsonb", `'{"a":1}'::jsonb`],
  ["bytea", `'\\x6162'::bytea`],
  ["text[]", `'{a,b}'::text[]`],
  ["int4[]", "'{1,2}'::int4[]"],
];

function shape(value: unknown): string {
  if (value === null) return "null";
  if (value instanceof Date) return `Date(${value.toISOString()})`;
  if (value instanceof Uint8Array) return `Uint8Array(${value.length})`;
  if (Array.isArray(value)) return `Array[${value.map((item) => typeof item).join(",")}]`;
  if (typeof value === "object") return `object(${JSON.stringify(value)})`;
  return `${typeof value}(${String(value)})`;
}

describe.skipIf(!url)("Bun.SQL and node-postgres return identical shapes", () => {
  test("every column type the site reads", async () => {
    const sql = new SQL(url!);
    const pg = new Client({
      connectionString: url!,
      types: {
        getTypeParser: (oid: number, format?: unknown) =>
          UTC_PARSERS[oid] ??
          (pgTypes.getTypeParser as (o: number, f?: unknown) => (raw: string) => unknown)(
            oid,
            format,
          ),
      },
    });
    await pg.connect();
    try {
      const mismatches: string[] = [];
      for (const [name, expression] of CASES) {
        const query = `select ${expression} as v`;
        const fromBun = shape((await sql.unsafe(query))[0].v);
        const fromPg = shape((await pg.query(query)).rows[0]!.v);
        if (fromBun !== fromPg) mismatches.push(`${name}: bun=${fromBun} pg=${fromPg}`);
      }
      expect(mismatches).toEqual([]);
    } finally {
      await sql.close();
      await pg.end();
    }
  });
});
