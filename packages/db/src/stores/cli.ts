// SPDX-License-Identifier: Apache-2.0
/**
 * Store sync for the Dragon Ball ecosystem.
 *
 *   bun packages/db/src/stores/cli.ts [--stores steam,appstore] [--regions us,jp] [--terms "dragon ball"] [--apply]
 *
 * Without --apply it prints the listings as JSON and writes nothing. With --apply it upserts them
 * into bot.db_game_store_listings in one transaction through DATABASE_URL (on the PC, the n3 cluster
 * reached through Cloudflare Access, see scripts/dev/db-access.ts). Set SHENRON_STORE_PROXY to read
 * another storefront region through an exit you operate.
 */
import { parseArgs } from "node:util";
import { SQL } from "bun";
import { upsertSql } from "./sql";
import { CONNECTORS, DEFAULT_REGIONS, DEFAULT_TERMS, collectListings } from "./sync";
import { STORE_IDS, type StoreId } from "./types";

const { values } = parseArgs({
  options: {
    stores: { type: "string" },
    regions: { type: "string" },
    terms: { type: "string" },
    apply: { type: "boolean", default: false },
  },
});

const list = (value: string | undefined, fallback: readonly string[]) =>
  value
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [...fallback];
const stores = list(values.stores, STORE_IDS) as StoreId[];
for (const store of stores) if (!(store in CONNECTORS)) throw new Error(`unknown store: ${store}`);

const failures: string[] = [];
const listings = await collectListings({
  stores,
  regions: list(values.regions, DEFAULT_REGIONS),
  terms: list(values.terms, DEFAULT_TERMS),
  onError: (store, region, error) =>
    failures.push(`${store}/${region}: ${error instanceof Error ? error.message : String(error)}`),
});

if (!values.apply) {
  console.log(JSON.stringify({ count: listings.length, failures, listings }, null, 2));
} else {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is required with --apply");
  const sql = new SQL(url);
  try {
    // Simple-query protocol: the BEGIN/upserts/COMMIT script runs as one round trip.
    await sql.unsafe(upsertSql(listings)).simple();
  } finally {
    await sql.close();
  }
  console.log(
    JSON.stringify({
      applied: listings.length,
      failures,
    }),
  );
}
if (failures.length) process.exitCode = 2;
