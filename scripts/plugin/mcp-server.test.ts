// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  handleJsonRpc,
} from "../../.agents/plugins/shenron/scripts/mcp-server";
import { evaluateGuard } from "../../.agents/plugins/shenron/hooks/guard";

describe("Shenron local MCP server and safety guard", () => {
  test("initializes on MCP 2026-07-28 and advertises all real tools", async () => {
    const init = await handleJsonRpc({ jsonrpc: "2.0", id: 1, method: "initialize" });
    expect(init?.result).toMatchObject({
      protocolVersion: "2026-07-28",
      serverInfo: { name: "shenron-mcp-local", version: "1.4.5" },
    });

    const listed = await handleJsonRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const names = ((listed?.result as { tools: typeof MCP_TOOLS }).tools).map((t) => t.name);
    expect(names).toEqual([
      "shenron_ops",
      "shenron_pg",
      "shenron_pg_batch",
      "shenron_redis",
      "shenron_proxy",
      "shenron_api",
      "shenron_cf",
      "shenron_s3",
    ]);
  });

  test("shenron_ops executes real git_status command instead of a stub", async () => {
    const res = await handleJsonRpc({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "shenron_ops", arguments: { action: "git_status" } },
    });
    const text = (
      res?.result as { content: Array<{ type: string; text: string }> }
    ).content[0]!.text;
    const parsed = JSON.parse(text) as { ok: boolean; exitCode: number; stdout: string };
    expect(parsed.ok).toBe(true);
    expect(parsed.exitCode).toBe(0);
    expect(parsed.stdout).toContain("## main");
  });

  test("guard denies Docker, shared-index hazards, /srv/shenron deletion, and rosegriffon restarts", () => {
    expect(evaluateGuard("rm -rf /srv/shenron").decision).toBe("deny");
    expect(evaluateGuard("docker compose up -d").decision).toBe("deny");
    expect(evaluateGuard("git add -A && git commit").decision).toBe("deny");
    expect(evaluateGuard("git reset --hard HEAD~1").decision).toBe("deny");
    expect(evaluateGuard("systemctl restart rosegriffon.service").decision).toBe("deny");
    expect(evaluateGuard("just deploy-check").decision).toBe("allow");
  });
});
