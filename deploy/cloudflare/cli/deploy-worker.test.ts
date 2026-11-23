// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { uploadMetadata } from "./deploy-worker";

describe("deploy-worker upload metadata", () => {
  test("keeps live variables and R2 bindings, preserves secrets, adds no route", () => {
    const metadata = uploadMetadata({
      compatibility_date: "2026-10-11",
      bindings: [
        { type: "r2_bucket", name: "CDN", bucket_name: "shenron-cdn" },
        { type: "plain_text", name: "MANIFEST_PREFIX", text: "_migration/manifests/p/" },
        { type: "json", name: "MANIFEST_SHARD_HASHES_0", json: {} },
        { type: "secret_text", name: "TOKEN" },
      ],
    });
    expect((metadata.bindings as { name: string }[]).map((b) => b.name)).toEqual([
      "CDN",
      "MANIFEST_PREFIX",
      "MANIFEST_SHARD_HASHES_0",
    ]);
    expect(metadata.keep_bindings).toEqual(["secret_text"]);
    expect(metadata).not.toHaveProperty("routes");
    expect(metadata.main_module).toBe("cdn-worker.js");
  });
});
