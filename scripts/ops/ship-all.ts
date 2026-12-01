#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Direct end-to-end Cloudflare Workers + n3 ship orchestrator (zero GitHub Actions dependency).
 * Ships:
 *  1. `shenron-site` (Cloudflare Workers via vinext + Hyperdrive to n3)
 *  2. `shenron-cdn` (Cloudflare Workers + R2 bucket)
 *  3. `n3` systemd refresh timers + source router script
 *  4. Live production contract verification (`hurl --test infra/hurl/shenron-health.hurl`)
 *
 * Usage:
 *   bun scripts/ops/ship-all.ts [--site] [--cdn] [--n3] [--verify]
 */
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "../..");
const args = new Set(process.argv.slice(2));
const runAll =
  !args.has("--site") && !args.has("--cdn") && !args.has("--n3") && !args.has("--verify");

async function run(cmd: string[], cwd: string, extraEnv: Record<string, string> = {}) {
  console.log(`\n==> [${cwd}] ${cmd.join(" ")}`);
  const proc = Bun.spawn(cmd, {
    cwd,
    env: {
      ...process.env,
      CI: "true",
      NODE_OPTIONS: "--dns-result-order=ipv4first",
      WRANGLER_SEND_METRICS: "false",
      ...extraEnv,
    },
    stdout: "inherit",
    stderr: "inherit",
  });
  const code = await proc.exited;
  if (code !== 0) {
    throw new Error(`Command failed (${code}): ${cmd.join(" ")}`);
  }
}

if (runAll || args.has("--site")) {
  await run(
    ["bun", "--env-file=production.env", "run", "deploy:vinext"],
    resolve(ROOT, "apps/site"),
  );
}

if (runAll || args.has("--cdn")) {
  await run(["bunx", "wrangler", "deploy", "-c", ".cloudflare/wrangler.jsonc"], ROOT);
}

if (runAll || args.has("--n3")) {
  await run(
    [
      "scp",
      "infra/systemd/shenron-tv-sources-refresh.service",
      "infra/systemd/shenron-tv-sources-refresh.timer",
      "scripts/ops/refresh-tv-sources.ts",
      "n3:/tmp/",
    ],
    ROOT,
  );
  await run(
    [
      "ssh",
      "n3",
      "sudo mv /tmp/shenron-tv-sources-refresh.service /tmp/shenron-tv-sources-refresh.timer /etc/systemd/system/ && sudo mkdir -p /opt/shenron/current/scripts/ops && sudo mv /tmp/refresh-tv-sources.ts /opt/shenron/current/scripts/ops/ && sudo chmod 0755 /opt/shenron/current/scripts/ops/refresh-tv-sources.ts && sudo systemctl daemon-reload && sudo systemctl enable --now shenron-tv-sources-refresh.timer",
    ],
    ROOT,
  );
}

if (runAll || args.has("--verify")) {
  await run(["hurl", "--test", "infra/hurl/shenron-health.hurl"], ROOT);
}

console.log("\n✓ Direct Cloudflare + n3 ship complete.");
