#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Shenron Local Stdio MCP Server (MCP 2026-07-28, Pure Bun).
 *
 * Bridges AI agents (Claude Code, Antigravity, Codex, OpenAI) directly to:
 * - Real repository quality/deploy/version commands (`shenron_ops`)
 * - Zero-friction Rust LLM Data & Server Gateway (`127.0.0.1:5091` or `127.0.0.1:5090`):
 *   PostgreSQL (`shenron_pg`, `shenron_pg_batch`), Redis 8 (`shenron_redis`),
 *   pooled HTTP/2 proxy (`shenron_proxy`), and zero-hop full-scope Server API (`shenron_api`).
 */
import * as readline from "node:readline";
import { resolve } from "node:path";

const PROTOCOL_VERSION = "2026-07-28";
const SERVER_VERSION = "1.4.6";
const WORKSPACE_ROOT = resolve(
  process.env.SHENRON_WORKSPACE && process.env.SHENRON_WORKSPACE !== "."
    ? process.env.SHENRON_WORKSPACE
    : import.meta.dir,
  process.env.SHENRON_WORKSPACE && process.env.SHENRON_WORKSPACE !== "." ? "." : "../..",
);
const DEFAULT_PUBLIC_API = (process.env.SHENRON_API_URL ?? "https://api.dragonballfr.com").replace(
  /\/+$/,
  "",
);

export const MCP_TOOLS = [
  {
    name: "shenron_ops",
    description:
      "Execute real Shenron verification, Rust deploy/bump gates, git status, plugin sync check, or live API health/sources probes.",
    inputSchema: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: [
            "check",
            "lint",
            "test_bot",
            "test_scripts",
            "drift",
            "deploy_check",
            "deploy_plan",
            "bump_check",
            "plugin_sync_check",
            "git_status",
            "api_health",
            "api_sources",
            "llm_status",
            "llm_schema",
            "llm_env",
            "llm_providers",
          ],
          description: "The real Shenron operation to execute.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "shenron_pg",
    description:
      "Execute a PostgreSQL SQL query with exact server pool scope through the zero-friction loopback LLM Gateway (POST /api/llm/pg).",
    inputSchema: {
      type: "object",
      properties: {
        sql: { type: "string", description: "SQL query to execute against PostgreSQL." },
        params: {
          type: "array",
          items: {},
          description: "Optional positional $1..$n JSON parameters.",
        },
        readOnly: {
          type: "boolean",
          description:
            "Wrap execution in BEGIN TRANSACTION READ ONLY (default true; pass false to write).",
        },
        maxRows: {
          type: "integer",
          description: "Maximum rows returned (default 500, cap 10000).",
        },
      },
      required: ["sql"],
    },
  },
  {
    name: "shenron_pg_batch",
    description:
      "Execute multiple PostgreSQL statements atomically in a transaction via POST /api/llm/pg/batch.",
    inputSchema: {
      type: "object",
      properties: {
        statements: {
          type: "array",
          items: {
            type: "object",
            properties: {
              sql: { type: "string" },
              params: { type: "array", items: {} },
              maxRows: { type: "integer" },
            },
            required: ["sql"],
          },
        },
        transaction: { type: "boolean", description: "Run inside BEGIN/COMMIT (default true)." },
        readOnly: {
          type: "boolean",
          description: "Read-only transaction (default true; pass false to write).",
        },
      },
      required: ["statements"],
    },
  },
  {
    name: "shenron_redis",
    description:
      "Execute a Redis 8 command or pipeline with exact server cache scope via POST /api/llm/redis (transparent MemoryCache fallback).",
    inputSchema: {
      type: "object",
      properties: {
        cmd: {
          type: "string",
          description: "Single Redis command name (e.g. GET, SET, KEYS, INFO).",
        },
        args: { type: "array", items: {}, description: "Arguments for `cmd`." },
        pipeline: {
          type: "array",
          items: { type: "array", items: {} },
          description: 'Batch pipeline commands, e.g. [["GET","k1"],["DBSIZE"]].',
        },
      },
    },
  },
  {
    name: "shenron_proxy",
    description:
      "Execute a high-speed pooled HTTP/2 request via the Rust server proxy (POST /api/llm/proxy).",
    inputSchema: {
      type: "object",
      properties: {
        method: { type: "string", description: "HTTP method (default GET)." },
        url: { type: "string", description: "Target http:// or https:// URL." },
        headers: { type: "object", description: "Optional request headers." },
        body: { description: "Optional JSON or string body." },
        timeoutMs: { type: "integer", description: "Timeout in ms (250..60000, default 15000)." },
      },
      required: ["url"],
    },
  },
  {
    name: "shenron_api",
    description:
      "Call any Shenron backend route (/api/v1/*, /api/public/*, /api/local/*, /api/internal/bot/*) in-process at zero-hop latency with full server scope via POST /api/llm/api.",
    inputSchema: {
      type: "object",
      properties: {
        method: { type: "string", description: "HTTP method for single call (default GET)." },
        path: { type: "string", description: "Server route path, e.g. /api/v1/series." },
        query: { type: "object", description: "Optional query string key/values." },
        headers: { type: "object", description: "Optional extra headers." },
        body: { description: "Optional JSON or string request body." },
        requests: {
          type: "array",
          items: { type: "object" },
          description:
            "Optional concurrent batch of {method, path, query?, headers?, body?} calls.",
        },
      },
    },
  },
  {
    name: "shenron_cf",
    description:
      "Execute a real Cloudflare API v4 request using the server's CLOUDFLARE_API_TOKEN & account/zone IDs via POST /api/llm/cf.",
    inputSchema: {
      type: "object",
      properties: {
        method: { type: "string", description: "HTTP method (default GET)." },
        path: {
          type: "string",
          description:
            "Cloudflare v4 path, e.g. /user/tokens/verify or /accounts/{account_id}/r2/buckets.",
        },
        query: { type: "object", description: "Optional query parameters." },
        body: { description: "Optional JSON body." },
      },
      required: ["path"],
    },
  },
  {
    name: "shenron_s3",
    description:
      "Execute a real SigV4-signed S3 / Cloudflare R2 / Garage object operation (list, head, get, put, delete) using the server's storage credentials via POST /api/llm/s3.",
    inputSchema: {
      type: "object",
      properties: {
        op: {
          type: "string",
          enum: ["list", "head", "get", "put", "delete"],
          description: "S3 operation (default list).",
        },
        bucket: {
          type: "string",
          description: "Optional bucket override (defaults to SHENRON_S3_BUCKET).",
        },
        key: { type: "string", description: "Object key for head/get/put/delete." },
        prefix: { type: "string", description: "Key prefix filter for list." },
        maxKeys: {
          type: "integer",
          description: "Max keys returned by list (1..1000, default 100).",
        },
        body: { type: "string", description: "UTF-8 body for put." },
        contentType: { type: "string", description: "Optional Content-Type for put." },
      },
    },
  },
] as const;

async function resolveGatewayBase(): Promise<string> {
  const explicit = process.env.SHENRON_LLM_GATEWAY_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  for (const candidate of ["http://127.0.0.1:5091", "http://127.0.0.1:5090"]) {
    try {
      const res = await fetch(`${candidate}/api/llm/status`, {
        signal: AbortSignal.timeout(700),
      });
      if (res.ok) return candidate;
    } catch {
      // Try next local gateway port
    }
  }
  return "http://127.0.0.1:5091";
}

async function callGateway(path: string, body?: unknown): Promise<unknown> {
  const base = await resolveGatewayBase();
  const token = process.env.SHENRON_LLM_GATEWAY_TOKEN?.trim();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${base}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  try {
    return { status: res.status, gateway: base, data: JSON.parse(text) };
  } catch {
    return { status: res.status, gateway: base, body: text };
  }
}

async function runCmd(cmd: string[]): Promise<{
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
}> {
  const proc = Bun.spawn(cmd, {
    cwd: WORKSPACE_ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return {
    ok: exitCode === 0,
    exitCode,
    stdout: stdout.slice(0, 16_000),
    stderr: stderr.slice(0, 8_000),
  };
}

export async function dispatchTool(
  name: string,
  args: Record<string, unknown>,
): Promise<{ text: string; isError?: boolean }> {
  try {
    if (name === "shenron_pg") {
      const res = await callGateway("/api/llm/pg", args);
      return { text: JSON.stringify(res, null, 2) };
    }
    if (name === "shenron_pg_batch") {
      const res = await callGateway("/api/llm/pg/batch", args);
      return { text: JSON.stringify(res, null, 2) };
    }
    if (name === "shenron_redis") {
      const res = await callGateway("/api/llm/redis", args);
      return { text: JSON.stringify(res, null, 2) };
    }
    if (name === "shenron_proxy") {
      const res = await callGateway("/api/llm/proxy", args);
      return { text: JSON.stringify(res, null, 2) };
    }
    if (name === "shenron_api") {
      const res = await callGateway("/api/llm/api", args);
      return { text: JSON.stringify(res, null, 2) };
    }
    if (name === "shenron_cf") {
      const res = await callGateway("/api/llm/cf", args);
      return { text: JSON.stringify(res, null, 2) };
    }
    if (name === "shenron_s3") {
      const res = await callGateway("/api/llm/s3", args);
      return { text: JSON.stringify(res, null, 2) };
    }
    if (name === "shenron_ops") {
      const action = String(args.action ?? "");
      switch (action) {
        case "check":
          return { text: JSON.stringify(await runCmd(["just", "check"]), null, 2) };
        case "lint":
          return { text: JSON.stringify(await runCmd(["just", "lint"]), null, 2) };
        case "test_bot":
          return {
            text: JSON.stringify(
              await runCmd(["bun", "--filter", "@aphrody/shenron-bot", "test"]),
              null,
              2,
            ),
          };
        case "test_scripts":
          return { text: JSON.stringify(await runCmd(["just", "test-scripts"]), null, 2) };
        case "drift":
          return { text: JSON.stringify(await runCmd(["just", "drift"]), null, 2) };
        case "deploy_check":
          return { text: JSON.stringify(await runCmd(["just", "deploy-check"]), null, 2) };
        case "deploy_plan":
          return { text: JSON.stringify(await runCmd(["just", "deploy-plan"]), null, 2) };
        case "bump_check":
          return { text: JSON.stringify(await runCmd(["just", "bump"]), null, 2) };
        case "plugin_sync_check":
          return {
            text: JSON.stringify(
              await runCmd(["bun", "scripts/plugin/sync.ts", "--check"]),
              null,
              2,
            ),
          };
        case "git_status":
          return {
            text: JSON.stringify(await runCmd(["git", "status", "--short", "--branch"]), null, 2),
          };
        case "api_health": {
          const res = await fetch(`${DEFAULT_PUBLIC_API}/api/v1/health`, {
            signal: AbortSignal.timeout(8_000),
          });
          return {
            text: JSON.stringify(
              {
                status: res.status,
                url: `${DEFAULT_PUBLIC_API}/api/v1/health`,
                data: await res.json(),
              },
              null,
              2,
            ),
          };
        }
        case "api_sources": {
          const res = await fetch(`${DEFAULT_PUBLIC_API}/api/v1/sources`, {
            signal: AbortSignal.timeout(8_000),
          });
          return {
            text: JSON.stringify(
              {
                status: res.status,
                url: `${DEFAULT_PUBLIC_API}/api/v1/sources`,
                data: await res.json(),
              },
              null,
              2,
            ),
          };
        }
        case "llm_status":
          return { text: JSON.stringify(await callGateway("/api/llm/status"), null, 2) };
        case "llm_schema":
          return { text: JSON.stringify(await callGateway("/api/llm/schema"), null, 2) };
        case "llm_env":
          return { text: JSON.stringify(await callGateway("/api/llm/env"), null, 2) };
        case "llm_providers":
          return { text: JSON.stringify(await callGateway("/api/llm/providers?probe=1"), null, 2) };
        default:
          return { text: `Unknown shenron_ops action: ${action}`, isError: true };
      }
    }
    return { text: `Unknown tool: ${name}`, isError: true };
  } catch (err) {
    return {
      text: JSON.stringify({ ok: false, tool: name, error: String(err) }, null, 2),
      isError: true,
    };
  }
}

export async function handleJsonRpc(
  msg: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  const id = msg.id;
  const method = String(msg.method ?? "");

  if (method === "notifications/initialized") return null;
  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: "shenron-mcp-local", version: SERVER_VERSION },
      },
    };
  }
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  }
  if (method === "tools/call") {
    const params = (msg.params ?? {}) as { name?: string; arguments?: Record<string, unknown> };
    const name = String(params.name ?? "");
    const outcome = await dispatchTool(name, params.arguments ?? {});
    return {
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: outcome.text }],
        ...(outcome.isError ? { isError: true } : {}),
      },
    };
  }
  if (id === undefined) return null;
  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

if (import.meta.main) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  rl.on("line", (line) => {
    if (!line.trim()) return;
    void (async () => {
      try {
        const msg = JSON.parse(line) as Record<string, unknown>;
        const response = await handleJsonRpc(msg);
        if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
      } catch (err) {
        process.stdout.write(
          `${JSON.stringify({
            jsonrpc: "2.0",
            id: null,
            error: { code: -32700, message: `Parse error: ${String(err)}` },
          })}\n`,
        );
      }
    })();
  });
}
