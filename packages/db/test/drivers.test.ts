// SPDX-License-Identifier: Apache-2.0
// No connection is opened: Bun.SQL connects lazily.
import { describe, expect, test } from "bun:test";
import { bunSqlOptions, closeDb, createBunDb, createBunSql, createDb } from "../src/bun-sql";
import { POOL_MAX_CEILING } from "../src/config";
import * as root from "../src/index";
import { createSql, resolvePgClientOptions } from "../src/sql";

const URL_TEST = "postgres://user:pass@127.0.0.1:1/shenron_test";

describe("Bun.SQL driver", () => {
  test("options map application_name, pool ceiling and maxLifetime", () => {
    const opts = bunSqlOptions({ url: URL_TEST, applicationName: "bun-test", max: 100 });
    expect(opts.connection).toEqual({ application_name: "bun-test" });
    expect(opts.maxLifetime).toBe(1800);
    expect(opts.max).toBe(POOL_MAX_CEILING);
    const custom = bunSqlOptions({ url: URL_TEST, applicationName: "a", maxLifetimeSeconds: 60 });
    expect(custom.maxLifetime).toBe(60);

    const resolved = resolvePgClientOptions({
      applicationName: "x",
      env: { DATABASE_URL: URL_TEST, DATABASE_POOL_MAX: "50" },
    });
    expect(resolved).toEqual({
      url: URL_TEST,
      max: 20,
      applicationName: "x",
      idleTimeoutSeconds: 30,
      connectTimeoutSeconds: 5,
      prepare: true,
    });
  });

  test("DATABASE_URL is read from the provided env at call time", () => {
    expect(() => createSql({ applicationName: "x", env: {} })).toThrow(/DATABASE_URL/);
    expect(() => createDb({ applicationName: "x", env: {} })).toThrow(/DATABASE_URL/);
  });

  test("createSql and createBunSql pass options to native Bun.SQL", async () => {
    const raw = createSql({ url: URL_TEST, applicationName: "drivers-test", max: 999 });
    const rawOpts = raw.options as unknown as {
      maxLifetime: number;
      query: string;
      max: number;
    };
    expect(rawOpts.max).toBe(POOL_MAX_CEILING);
    expect(rawOpts.query).toContain("application_name");
    expect(rawOpts.query).toContain("drivers-test");
    await closeDb(raw, 0);

    const client = createBunSql({ url: URL_TEST, applicationName: "bun-test" });
    const options = client.options as unknown as {
      maxLifetime: number;
      query: string;
      max: number;
    };
    expect(options.maxLifetime).toBe(1_800_000);
    expect(options.query).toContain("application_name");
    expect(options.query).toContain("bun-test");
    expect(options.max).toBe(4);
    await closeDb(client, 0);
  });

  test("createDb and createBunDb support public and full schemas and closeDb", async () => {
    const pub = createDb({ url: URL_TEST, applicationName: "drivers-test" });
    expect(pub.db).toBeDefined();
    expect(pub.client).toBeDefined();
    await closeDb(pub, 0);

    const full = createDb({ url: URL_TEST, applicationName: "t", schema: "full" });
    expect(Object.keys(full.db._.fullSchema ?? {})).toContain("botCharacters");
    expect(Object.keys(full.db._.fullSchema ?? {})).toContain("agentKeys");
    await closeDb(full.client, 0);

    const bun = createBunDb({ url: URL_TEST, applicationName: "t" });
    expect(bun.db).toBeDefined();
    await closeDb(bun, 0);

    await closeDb(null);
    await closeDb(undefined);
  });

  test("root exports createDb, closeDb, config helpers and schema", () => {
    expect(typeof root.createDb).toBe("function");
    expect(typeof root.closeDb).toBe("function");
    expect(typeof root.createBunDb).toBe("function");
    expect(typeof root.createBunSql).toBe("function");
    expect(typeof root.resolveDatabaseUrl).toBe("function");
    expect(typeof root.resolvePoolMax).toBe("function");
    expect(root.DEFAULT_POOL_MAX).toBe(4);
    expect(root.POOL_MAX_CEILING).toBe(20);
    expect(root.schema.agentKeys).toBeDefined();
  });
});
