#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Print the revision production actually runs, read-only, for SHENRON_DEPLOY_TARGET (ADR 0010).
 *
 *   bun scripts/deploy/active-release.ts [site|bot|api]      (default: site)
 *
 * Probing order (native systemd, zero Docker):
 * 1. `$SHENRON_ROOT/current/.revision` (default `/opt/shenron/current/.revision`)
 * 2. Target directory basename of `readlink -f $SHENRON_ROOT/current` (`/opt/shenron/releases/<sha>`)
 * 3. Per-service revision keys in `/etc/shenron/<service>.env` (`SHENRON_<UPPER>_REV`, `SHENRON_REVISION`)
 * 4. `systemctl show -p Environment --value <unit>` (`SHENRON_REVISION=<sha>`)
 *
 * SHENRON_ACTIVE_COMMAND replaces the probe; empty prints nothing.
 * Prints nothing (exit 0) when no revision is found, e.g. on a first install.
 * Exit 64 on an unknown service.
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { $ } from "bun";

function resolveLocalBash(): string {
  if (process.platform !== "win32") return "bash";
  const gitExe = Bun.which("git.exe") ?? Bun.which("git");
  const candidates: string[] = [];
  if (gitExe) {
    const gitRoot = dirname(dirname(gitExe));
    candidates.push(join(gitRoot, "bin", "bash.exe"), join(gitRoot, "usr", "bin", "bash.exe"));
  }
  candidates.push(
    "C:\\Program Files\\Git\\bin\\bash.exe",
    "C:\\Program Files\\Git\\usr\\bin\\bash.exe",
  );
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return "bash";
}

const SERVICES = ["site", "bot", "api"] as const;
export type Service = (typeof SERVICES)[number];

const SERVICE_UNIT_BASE: Record<Service, string> = {
  site: "server",
  bot: "bot",
  api: "api",
};

export function parseService(argument: string | undefined): Service | undefined {
  const name = argument || "site";
  return SERVICES.find((service) => service === name);
}

export function resolveHost(name: string, env: Record<string, string | undefined>): string {
  switch (name) {
    case "vps":
      return env.SHENRON_VPS_HOST || "vps";
    case "cdn":
    case "bunos":
      return env.SHENRON_CDN_HOST || "cdn";
    case "prod":
    case "prd":
      return env.SHENRON_PROD_HOST || "prod";
    default:
      return name;
  }
}

/** Shell script run on the target: native release symlink and systemd unit metadata (zero Docker). */
export function probeCommand(service: Service): string {
  const upper = service.toUpperCase();
  const base = SERVICE_UNIT_BASE[service];
  const unit = `shenron-${base}.service`;
  return [
    `root=\${SHENRON_ROOT:-/opt/shenron}`,
    `cat "$root/current/.revision" 2>/dev/null || true`,
    `readlink -f "$root/current" 2>/dev/null | sed -n 's|.*/\\([0-9a-f]\\{40\\}\\)$|\\1|p'`,
    `sed -n 's/^SHENRON_${upper}_REV=//p; s/^SHENRON_REVISION=//p' "/etc/shenron/${base}.env" 2>/dev/null || true`,
    `systemctl show -p Environment --value ${unit} 2>/dev/null | tr ' ' '\\n' | sed -n 's/^SHENRON_REVISION=//p'`,
  ].join("\n");
}

/** First line that is exactly a 40-hex commit id, or an empty string. */
export function firstRevision(output: string): string {
  return (
    output
      .split("\n")
      .find((line) => /^[0-9a-f]{40}$/.test(line.trim()))
      ?.trim() ?? ""
  );
}

export async function activeRelease(
  service: Service,
  env: Record<string, string | undefined>,
): Promise<string> {
  const target = env.SHENRON_DEPLOY_TARGET || `ssh:${env.SHENRON_DEPLOY_HOST || "prod"}`;
  const command = env.SHENRON_ACTIVE_COMMAND ?? probeCommand(service);
  if (command === "") return "";
  const host = target.startsWith("ssh:") ? resolveHost(target.slice(4), env) : undefined;
  // A failing probe means "no revision found": a first install has no release yet.
  if (host) {
    const result = await $`ssh -o ConnectTimeout=15 -o BatchMode=yes ${host} ${command}`
      .nothrow()
      .quiet();
    process.stderr.write(result.stderr);
    return firstRevision(result.stdout.toString());
  }
  const child = Bun.spawn([resolveLocalBash(), "-c", command], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  process.stderr.write(stderr);
  return firstRevision(stdout);
}

async function main(argv: string[]): Promise<number> {
  const service = parseService(argv[0]);
  if (!service) {
    console.error(`unknown service: ${argv[0]}`);
    return 64;
  }
  const revision = await activeRelease(service, process.env);
  if (revision) console.log(revision);
  return 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
