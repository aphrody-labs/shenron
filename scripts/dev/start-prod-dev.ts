#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Prod-wired persistent hot-reload dev server for `apps/site` (vinext + Cloudflare Vite plugin).
 *
 * 1. Resolves `DATABASE_URL` from process env or `apps/site/.env.local` (never prints secrets).
 * 2. Verifies TCP reachability of PostgreSQL; if unreachable, opens an SSH tunnel
 *    `127.0.0.1:<tunnelPort> -> 127.0.0.1:5432` to `n3` and rewrites the local URL.
 * 3. Injects `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` in memory so Miniflare
 *    binds `HYPERDRIVE` locally without committing secrets to `cloudflare.config.ts`.
 * 4. Starts Vite hot-reload (`vite dev`) and verifies HTTP 200 on `http://127.0.0.1:<port>/`.
 *
 * Usage:
 *   bun scripts/dev/start-prod-dev.ts [--port=3001] [--tunnel-port=15432] [--ssh-host=n3] [--verify-once]
 */
import { existsSync, readFileSync } from "node:fs";
import { createConnection } from "node:net";
import { resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dir, "../..");
const SITE_DIR = resolve(REPO_ROOT, "apps/site");

function parseFlag(prefix: string): string | undefined {
  const arg = process.argv.slice(2).find((item) => item.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : undefined;
}

const port = Number(parseFlag("--port=") ?? process.env.PORT ?? 3001);
const tunnelPort = Number(parseFlag("--tunnel-port=") ?? process.env.SHENRON_TUNNEL_PORT ?? 15432);
const sshHost = parseFlag("--ssh-host=") ?? process.env.SHENRON_DB_SSH_HOST ?? "n3";
const verifyOnce = process.argv.includes("--verify-once");
const noTunnel = process.argv.includes("--no-tunnel");

function parseEnvFile(filePath: string): Record<string, string> {
  if (!existsSync(filePath)) return {};
  const result: Record<string, string> = {};
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

async function isTcpReachable(
  hostname: string,
  targetPort: number,
  timeoutMs = 1500,
): Promise<boolean> {
  return new Promise<boolean>((resolvePromise) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePromise(ok);
    };
    const socket = createConnection({ host: hostname, port: targetPort }, () => finish(true));
    socket.on("error", () => finish(false));
    socket.setTimeout(timeoutMs, () => finish(false));
  });
}

function rewriteDbUrl(rawUrl: string, newHost: string, newPort: number): string {
  const parsed = new URL(rawUrl);
  parsed.hostname = newHost;
  parsed.port = String(newPort);
  return parsed.toString();
}

function redactDbUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.hostname}:${parsed.port || "5432"}${parsed.pathname}`;
  } catch {
    return "<invalid-url>";
  }
}

async function waitForTcp(
  hostname: string,
  targetPort: number,
  maxWaitMs: number,
): Promise<boolean> {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    if (await isTcpReachable(hostname, targetPort, 500)) return true;
    await Bun.sleep(250);
  }
  return false;
}

async function waitForHttp200(
  url: string,
  maxWaitMs: number,
): Promise<{ ok: boolean; status: number }> {
  const deadline = Date.now() + maxWaitMs;
  let lastStatus = 0;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      });
      lastStatus = res.status;
      if (res.status === 200) {
        return { ok: true, status: res.status };
      }
    } catch {
      // Server still booting
    }
    await Bun.sleep(500);
  }
  return { ok: false, status: lastStatus };
}

async function main() {
  const localEnvFile = {
    ...parseEnvFile(resolve(REPO_ROOT, ".env")),
    ...parseEnvFile(resolve(SITE_DIR, ".env.local")),
  };

  const baseDbUrl =
    process.env.SHENRON_DEV_DATABASE_URL ?? localEnvFile.DATABASE_URL ?? process.env.DATABASE_URL;
  if (!baseDbUrl) {
    console.error(
      "DATABASE_URL is missing. Set DATABASE_URL or populate apps/site/.env.local (e.g. via scripts/dev/env-pull.ts).",
    );
    process.exit(1);
  }

  let effectiveDbUrl = baseDbUrl;
  let tunnelProc: Bun.Subprocess | null = null;

  const cleanup = () => {
    if (tunnelProc) {
      try {
        tunnelProc.kill("SIGTERM");
      } catch {
        // Ignore already-exited process
      }
      tunnelProc = null;
    }
  };

  const parsedDb = new URL(baseDbUrl);
  const initialHost = parsedDb.hostname || "127.0.0.1";
  const initialPort = Number(parsedDb.port || 5432);

  const alreadyReachable = await isTcpReachable(initialHost, initialPort);
  if (alreadyReachable) {
    console.log(`[dev-prod] Using reachable PostgreSQL at ${redactDbUrl(effectiveDbUrl)}`);
  } else if (!noTunnel) {
    const tunnelAlreadyUp = await isTcpReachable("127.0.0.1", tunnelPort, 600);
    if (tunnelAlreadyUp) {
      effectiveDbUrl = rewriteDbUrl(baseDbUrl, "127.0.0.1", tunnelPort);
      console.log(`[dev-prod] Reusing existing tunnel at ${redactDbUrl(effectiveDbUrl)}`);
    } else {
      console.log(
        `[dev-prod] Opening SSH tunnel 127.0.0.1:${tunnelPort} -> ${sshHost}:127.0.0.1:5432 ...`,
      );
      tunnelProc = Bun.spawn(
        [
          "ssh",
          "-N",
          "-L",
          `127.0.0.1:${tunnelPort}:127.0.0.1:5432`,
          "-o",
          "ControlMaster=no",
          "-o",
          "ControlPath=none",
          "-o",
          "BatchMode=yes",
          "-o",
          "ExitOnForwardFailure=yes",
          "-o",
          "ServerAliveInterval=30",
          "-o",
          "ServerAliveCountMax=3",
          "-o",
          "ConnectTimeout=10",
          sshHost,
        ],
        {
          stdin: "ignore",
          stdout: "ignore",
          stderr: "pipe",
        },
      );

      const ready = await waitForTcp("127.0.0.1", tunnelPort, 15_000);
      if (!ready) {
        const stderrStream = tunnelProc.stderr;
        cleanup();
        const stderrText =
          stderrStream && typeof stderrStream !== "number"
            ? await new Response(stderrStream).text()
            : "";
        console.error(
          `[dev-prod] Failed to establish SSH tunnel to ${sshHost}: ${stderrText.trim() || "timed out"}`,
        );
        process.exit(1);
      }
      effectiveDbUrl = rewriteDbUrl(baseDbUrl, "127.0.0.1", tunnelPort);
      console.log(`[dev-prod] Tunnel ready: ${redactDbUrl(effectiveDbUrl)}`);
    }
  } else {
    console.error(
      `[dev-prod] PostgreSQL at ${redactDbUrl(baseDbUrl)} is unreachable and --no-tunnel was set.`,
    );
    process.exit(1);
  }

  // Ensure UI static assets are synced into apps/site/public before Vite boots.
  const syncProc = Bun.spawn(
    ["bun", resolve(REPO_ROOT, "packages/ui/scripts/sync-assets.ts"), "--to", "public"],
    {
      cwd: SITE_DIR,
      stdout: "inherit",
      stderr: "inherit",
    },
  );
  const syncCode = await syncProc.exited;
  if (syncCode !== 0) {
    cleanup();
    console.error(`[dev-prod] sync-assets exited with code ${syncCode}`);
    process.exit(syncCode);
  }

  const childEnv: Record<string, string | undefined> = {
    ...localEnvFile,
    ...process.env,
    SHENRON_PROD_DEV: "1",
    DATABASE_URL: effectiveDbUrl,
    CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: effectiveDbUrl,
    NODE_ENV: "development",
  };

  console.log(`[dev-prod] Starting vinext hot-reload server on http://127.0.0.1:${port}/ ...`);
  const devProc = Bun.spawn(
    ["bun", "x", "vite", "dev", "--port", String(port), "--host", "127.0.0.1", "--strictPort"],
    {
      cwd: SITE_DIR,
      env: childEnv,
      stdout: "inherit",
      stderr: "inherit",
    },
  );

  const shutdown = (signal: NodeJS.Signals) => {
    try {
      devProc.kill(signal);
    } catch {
      // Ignore
    }
    cleanup();
  };
  process.on("SIGINT", () => {
    shutdown("SIGINT");
    process.exit(130);
  });
  process.on("SIGTERM", () => {
    shutdown("SIGTERM");
    process.exit(143);
  });

  const targetUrl = `http://127.0.0.1:${port}/`;
  const health = await waitForHttp200(targetUrl, 120_000);
  if (!health.ok) {
    console.error(
      `[dev-prod] Dev server did not return HTTP 200 on ${targetUrl} (last status: ${health.status}).`,
    );
    shutdown("SIGTERM");
    process.exit(1);
  }

  console.log(
    JSON.stringify({
      status: "ready",
      url: targetUrl,
      httpStatus: health.status,
      database: redactDbUrl(effectiveDbUrl),
      tunnelActive: tunnelProc !== null,
    }),
  );

  if (verifyOnce) {
    shutdown("SIGTERM");
    await devProc.exited;
    process.exit(0);
  }

  const exitCode = await devProc.exited;
  cleanup();
  process.exit(exitCode);
}

await main();
