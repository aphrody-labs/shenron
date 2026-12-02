#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Prod-wired persistent hot-reload dev server for `apps/site` (vinext + Cloudflare Vite plugin).
 *
 * 1. Resolves `DATABASE_URL` from process env or `apps/site/.env.local` (never prints secrets).
 * 2. Uses that URL when its host answers, else forwards `db.dragonballfr.com` (Cloudflare Tunnel +
 *    Access) to `127.0.0.1:<tunnelPort>` with `cloudflared access tcp` (scripts/dev/db-access.ts).
 * 3. Injects `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` in memory so Miniflare
 *    binds `HYPERDRIVE` locally without committing secrets to `cloudflare.config.ts`.
 * 4. Starts Vite hot-reload (`vite dev`) and verifies HTTP 200 on `http://127.0.0.1:<port>/`.
 *
 * Usage:
 *   bun scripts/dev/start-prod-dev.ts [--port=3001] [--tunnel-port=15432] [--no-tunnel] [--verify-once]
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openDbAccess, redactDbUrl } from "./db-access";

const REPO_ROOT = resolve(import.meta.dir, "../..");
const SITE_DIR = resolve(REPO_ROOT, "apps/site");

function parseFlag(prefix: string): string | undefined {
  const arg = process.argv.slice(2).find((item) => item.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : undefined;
}

const port = Number(parseFlag("--port=") ?? process.env.PORT ?? 3001);
const tunnelPort = Number(parseFlag("--tunnel-port=") ?? process.env.SHENRON_TUNNEL_PORT ?? 15432);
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
    console.error("DATABASE_URL is missing. Set DATABASE_URL or populate apps/site/.env.local.");
    process.exit(1);
  }

  let access: Awaited<ReturnType<typeof openDbAccess>>;
  if (noTunnel) {
    access = { url: baseDbUrl, via: "direct", close: () => {} };
  } else {
    try {
      access = await openDbAccess(baseDbUrl, tunnelPort);
    } catch (error) {
      console.error(`[dev-prod] ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    }
  }
  const effectiveDbUrl = access.url;
  const cleanup = () => access.close();
  console.log(`[dev-prod] PostgreSQL (${access.via}) at ${redactDbUrl(effectiveDbUrl)}`);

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
      tunnelActive: access.via === "access",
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
