// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { createShenronClient } from "../src/index";

describe("@aphrody/shenron-client live integration", () => {
  // Zero-config dual-host client: dragonballfr.com + api.dragonballfr.com
  const client = createShenronClient({ locale: "fr" });

  test("live site, native Rust API, interviews, VFS, OpenAPI, and MCP all succeed", async () => {
    const [health, ready, cdnHealth, cats, vfs, interviews, spec, mcpCard, mcpTools] =
      await Promise.all([
        client.health(),
        client.siteReady(),
        client.cdn.health(),
        client.wiki.categories(),
        client.vfs.info(),
        client.interviews.search("Toriyama"),
        client.openApi(),
        client.mcp.card(),
        client.mcp.listTools(),
      ]);

    expect(health.ok).toBe(true);
    expect(ready.ok).toBe(true);
    expect(cdnHealth.ok).toBe(true);
    expect(cats.ok).toBe(true);
    if (cats.ok) expect(cats.value.categories.length).toBeGreaterThanOrEqual(5);
    expect(vfs.ok).toBe(true);
    expect(interviews.ok).toBe(true);
    expect(spec.ok).toBe(true);
    expect(mcpCard.ok).toBe(true);
    expect(mcpTools.ok).toBe(true);
    if (mcpTools.ok) {
      expect((mcpTools.value.result?.tools?.length ?? 0)).toBeGreaterThanOrEqual(20);
    }
  });
});
