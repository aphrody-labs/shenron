#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Zero-downtime 3-container cluster sync & legacy systemd unit purge.
 * Invoked exclusively by `.github/workflows/shenron-ship.yml` with immutable GHCR digests.
 *
 * Usage:
 *   bun deploy/containers/cluster-sync.ts \
 *     --site ghcr.io/aphrody-labs/shenron-site@sha256:... \
 *     --bot  ghcr.io/aphrody-labs/shenron-bot@sha256:... \
 *     --wasm ghcr.io/aphrody-labs/shenron-wasm@sha256:... \
 *     [--purge-legacy] [--dry-run]
 */

const LEGACY_UNITS = [
  "shenron.service",
  "shenron-site.service",
  "shenron-bot.service",
  "shenron-server.service",
  "shenron-api.service",
  "shenron-compose.service",
  "shenron-stack.service",
] as const;

function arg(name: string): string | undefined {
  const idx = process.argv.indexOf(name);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

const siteImage = arg("--site");
const botImage = arg("--bot");
const wasmImage = arg("--wasm");
const purgeLegacy = process.argv.includes("--purge-legacy");
const dryRun = process.argv.includes("--dry-run");

if (!siteImage || !botImage || !wasmImage) {
  console.error("Missing required flags: --site, --bot, --wasm (immutable GHCR image digests)");
  process.exit(2);
}

for (const [name, ref] of [
  ["site", siteImage],
  ["bot", botImage],
  ["wasm", wasmImage],
] as const) {
  if (!ref.includes("@sha256:") && !dryRun) {
    console.error(`[cluster-sync] ${name} image must be pinned by @sha256 digest: ${ref}`);
    process.exit(2);
  }
}

async function run(cmd: string[], envExtra?: Record<string, string>): Promise<void> {
  console.log(`$ ${cmd.join(" ")}`);
  if (dryRun) return;
  const p = Bun.spawn(cmd, {
    stdio: ["inherit", "inherit", "inherit"],
    env: { ...process.env, ...envExtra },
  });
  const code = await p.exited;
  if (code !== 0) {
    throw new Error(`Command failed (${code}): ${cmd.join(" ")}`);
  }
}

async function waitHealthy(url: string, attempts = 30): Promise<void> {
  if (dryRun) return;
  for (let i = 1; i <= attempts; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (r.status === 200) {
        console.log(`[cluster-sync] healthy: ${url} (attempt ${i})`);
        return;
      }
    } catch {}
    await Bun.sleep(1000);
  }
  throw new Error(`[cluster-sync] healthcheck timed out: ${url}`);
}

const runtime = Bun.which("podman") ? "podman" : "docker";
const composeCmd = runtime === "podman" ? ["podman", "compose"] : ["docker", "compose"];
const composeFile = "/opt/shenron/compose.yaml";

const imageEnv = {
  SHENRON_SITE_IMAGE: siteImage,
  SHENRON_BOT_IMAGE: botImage,
  SHENRON_WASM_IMAGE: wasmImage,
};

console.log(`[cluster-sync] runtime=${runtime} dryRun=${dryRun} purgeLegacy=${purgeLegacy}`);

// 1. Pre-pull all 3 immutable GHCR images while current production keeps serving traffic.
await run([runtime, "pull", wasmImage]);
await run([runtime, "pull", siteImage]);
await run([runtime, "pull", botImage]);

// 2. If migrating from legacy systemd units, stop only Shenron's old units right before container start
//    (images are already pulled locally, minimizing cutover to <2s; Rose Griffon is never touched).
if (purgeLegacy) {
  for (const unit of LEGACY_UNITS) {
    await run(["systemctl", "disable", "--now", unit]).catch(() => undefined);
  }
  await run(["systemctl", "daemon-reload"]);
}

// 3. Bring up the 3-container stack in dependency order (wasm -> site -> bot) with healthchecks.
await run([...composeCmd, "-f", composeFile, "up", "-d", "--remove-orphans"], imageEnv);

// 4. Verify live health of backend + site before declaring rollout complete.
await waitHealthy("http://127.0.0.1:3000/api/health");
await waitHealthy("http://127.0.0.1:3001/api/auth/get-session");
await waitHealthy("http://127.0.0.1:3000/api/public/leaderboard?limit=1");

// 5. Persist active manifest for audit & instant rollback.
const manifest = {
  syncedAt: new Date().toISOString(),
  runtime,
  images: {
    site: siteImage,
    bot: botImage,
    wasm: wasmImage,
  },
};
if (!dryRun) {
  await Bun.write("/opt/shenron/active-release.json", JSON.stringify(manifest, null, 2) + "\n");
}
console.log("[cluster-sync] rollout verified:", JSON.stringify(manifest));
