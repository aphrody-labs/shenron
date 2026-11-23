// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { parseJsonc, validateWranglerConfig, verifyWorkerBundle } from "./cf-deploy";

describe("cf-deploy wrangler verification", () => {
  test("parses JSONC with comments and trailing commas", () => {
    const parsed = parseJsonc(`{
      // line comment
      "name": "shenron-cdn",
      "url": "https://cdn.dragonballfr.com/*", /* block comment */
      "keep_vars": true,
    }`) as Record<string, unknown>;
    expect(parsed.name).toBe("shenron-cdn");
    expect(parsed.url).toBe("https://cdn.dragonballfr.com/*");
    expect(parsed.keep_vars).toBe(true);
  });

  test("rejects config without keep_vars: true", () => {
    expect(() =>
      validateWranglerConfig({
        name: "shenron-cdn",
        main: "cdn-worker.ts",
        keep_vars: false,
        routes: [{ pattern: "cdn.dragonballfr.com/*", zone_name: "dragonballfr.com" }],
        r2_buckets: [{ binding: "CDN", bucket_name: "shenron-cdn" }],
      }),
    ).toThrow("keep_vars");
  });

  test("rejects a route: cdn.dragonballfr.com/* belongs to ay-edge", () => {
    expect(() =>
      validateWranglerConfig({
        name: "shenron-cdn",
        main: "cdn-worker.ts",
        keep_vars: true,
        routes: [{ pattern: "cdn.dragonballfr.com/*", zone_name: "dragonballfr.com" }],
        r2_buckets: [{ binding: "CDN", bucket_name: "shenron-cdn" }],
      }),
    ).toThrow("ay-edge");
  });

  test("verifies live deploy/cloudflare/wrangler.jsonc and bundles cdn-worker.ts", async () => {
    const cloudflareDir = resolve(import.meta.dir, "..");
    const result = await verifyWorkerBundle(cloudflareDir);
    expect(result.config.name).toBe("shenron-cdn");
    expect(result.config.keep_vars).toBe(true);
    expect(result.bundleBytes).toBeGreaterThan(1000);
  });
});
