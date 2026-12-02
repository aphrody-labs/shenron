#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Zero-Cargo Bun companion to `shenron deploy check|plan` (`crates/shenron-cli/src/deploy_cmd.rs`).
 *
 * Reads the exact same declarative `deploy/environment.json` so Bun CI, release preflight, and
 * `deploy-prd.yml` lane routing run in milliseconds without waiting for Rust compilation — while
 * `shenron deploy check` enforces the same invariants natively on the Rust side.
 *
 * Usage:
 *   bun scripts/audit/check-deploy-env.ts --check [--json]
 *   bun scripts/audit/check-deploy-env.ts --plan --base <rev> --head <rev> [--json]
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const RETIRED_DOCKER_PATHS = [
  "Dockerfile.build",
  "Dockerfile.build.dockerignore",
  ".dockerignore",
  "docker-bake.hcl",
  "deploy/docker",
  "deploy/kiri",
  "deploy/prod/compose.yaml",
  "infra/containers",
] as const;

export const RETIRED_SCRIPT_PATHS = [
  "apps/server",
  "deploy/systemd/shenron-server.service",
  "infra/migration",
  "scripts/deploy/release.sh",
  "scripts/deploy/environment.ts",
  "scripts/deploy/lanes.ts",
  "scripts/ops/cutover-systemd-prd.ts",
  "scripts/ops/ship-all.ts",
  "scripts/build/local-windows.ps1",
  "deploy/garage/install.sh",
  ".cloudflare/cli/install-cli.sh",
  ".cloudflare/cli/s3-profile.sh",
  ".cloudflare/cli/s3-profile.ps1",
] as const;

export const REQUIRED_SYSTEMD_UNITS: ReadonlyArray<readonly [string, readonly string[]]> = [
  [
    "infra/systemd/shenron.service",
    [
      "User=shenron",
      "DynamicUser=no",
      "ProtectSystem=strict",
      "MemoryDenyWriteExecute=yes",
      "ExecStart=/opt/shenron/current/shenron serve",
    ],
  ],
  [
    "infra/systemd/shenron-site.service",
    ["User=shenron", "DynamicUser=no", "ProtectSystem=strict", "PORT=3001", "apps/site/server.js"],
  ],
  [
    "infra/systemd/shenron-control.service",
    [
      "User=shenron",
      "DynamicUser=no",
      "ProtectSystem=strict",
      "ExecStart=/opt/shenron/current/shenron dashboard",
    ],
  ],
  [
    "infra/systemd/shenron-edge.service",
    ["ProtectSystem=strict", "ExecStart=/opt/shenron/current/shenron edge"],
  ],
  [
    "infra/systemd/shenron-api.service",
    [
      "User=shenron",
      "DynamicUser=no",
      "ProtectSystem=strict",
      "ExecStart=/opt/shenron/current/shenron api",
    ],
  ],
  [
    "infra/systemd/shenron-bot.service",
    [
      "User=shenron",
      "DynamicUser=no",
      "ProtectSystem=strict",
      "ExecStart=/opt/shenron/current/shenron-bot",
    ],
  ],
  [
    "infra/systemd/shenron-postgres-backup.service",
    ["ProtectSystem=strict", "shenron ops backup-pg"],
  ],
  [
    "infra/systemd/shenron-postgres-backup.timer",
    ["OnCalendar=", "Unit=shenron-postgres-backup.service"],
  ],
];

export interface EnvLane {
  toolchain?: string;
  workspace?: string;
  inputs: string[];
  services: string[];
}

export interface EnvManifest {
  primary: string;
  toolchain: {
    bunChannel?: string;
    bunSource?: string;
    bun?: string;
    bunRevision?: string;
    bunSha256?: string;
  };
  lanes: Record<string, EnvLane>;
  classification: {
    noDeploy: string[];
    ignoreInKeys?: string[];
    holds?: Record<string, unknown>;
    infraNotices?: string[];
  };
}

export interface CheckReport {
  ok: boolean;
  primary: string;
  bun_channel: string;
  units_checked: number;
  tracked_top_level: number;
  problems: string[];
}

export interface DeployPlan {
  base: string;
  head: string;
  changed_files: number;
  lanes: string[];
  services: string[];
  holds: Record<string, string[]>;
  infra_notices: string[];
  unclassified: string[];
}

const DEFAULT_ROOT = resolve(import.meta.dir, "../..");

function gitLines(root: string, args: string[]): string[] {
  const proc = Bun.spawnSync(["git", "-C", root, ...args], { stdout: "pipe", stderr: "pipe" });
  if (proc.exitCode !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${proc.stderr.toString().trim()}`);
  }
  return proc.stdout
    .toString()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function loadManifest(root = DEFAULT_ROOT): EnvManifest {
  return JSON.parse(readFileSync(join(root, "infra/environment.json"), "utf8")) as EnvManifest;
}

export function knownTopLevelEntries(manifest: EnvManifest): Set<string> {
  const known = new Set<string>(["packages", "apps"]);
  for (const entry of manifest.classification.noDeploy) {
    const top = entry.split("/")[0]?.replace(/\?$/, "");
    if (top) known.add(top);
  }
  for (const lane of Object.values(manifest.lanes)) {
    if (lane.workspace) {
      const top = lane.workspace.split("/")[0];
      if (top) known.add(top);
    }
    for (const input of lane.inputs) {
      const top = input.split("/")[0]?.replace(/\?$/, "");
      if (top) known.add(top);
    }
  }
  return known;
}

export function isIgnoredPath(path: string, ignorePatterns: readonly string[] = []): boolean {
  const normalized = path.replaceAll("\\", "/");
  for (const pattern of ignorePatterns) {
    if (pattern === "**/test/**" && /(?:^|\/)test\//.test(normalized)) return true;
    if (pattern === "**/tests/**" && /(?:^|\/)tests\//.test(normalized)) return true;
    if (pattern === "**/__tests__/**" && /(?:^|\/)__tests__\//.test(normalized)) return true;
    if (pattern.startsWith("**/*.")) {
      const suffix = pattern.slice(3);
      if (normalized.endsWith(suffix)) return true;
    }
  }
  return false;
}

export function validateEnvironment(root = DEFAULT_ROOT): CheckReport {
  const manifest = loadManifest(root);
  const problems: string[] = [];

  if (manifest.primary !== "native") {
    problems.push(
      `infra/environment.json primary must be \`native\`, found \`${manifest.primary}\``,
    );
  }
  if (manifest.toolchain.bunChannel !== "canary") {
    problems.push("toolchain.bunChannel must be `canary`");
  }
  if (manifest.toolchain.bunSource !== "oven-sh/bun") {
    problems.push("toolchain.bunSource must be `oven-sh/bun`");
  }
  if (manifest.toolchain.bun || manifest.toolchain.bunRevision || manifest.toolchain.bunSha256) {
    problems.push("hardcoded Bun version/revision/sha256 pin found in infra/environment.json");
  }

  for (const retired of RETIRED_DOCKER_PATHS) {
    if (existsSync(join(root, retired))) {
      problems.push(`retired Docker path reintroduced: ${retired}`);
    }
  }
  for (const retired of RETIRED_SCRIPT_PATHS) {
    if (existsSync(join(root, retired))) {
      problems.push(`retired non-Rust deploy/infra script reintroduced: ${retired}`);
    }
  }

  for (const [unitRel, requiredLines] of REQUIRED_SYSTEMD_UNITS) {
    const unitPath = join(root, unitRel);
    if (!existsSync(unitPath)) {
      problems.push(`missing required systemd unit: ${unitRel}`);
      continue;
    }
    const body = readFileSync(unitPath, "utf8");
    for (const line of requiredLines) {
      if (!body.includes(line)) {
        problems.push(`${unitRel} missing required hardening/exec line \`${line}\``);
      }
    }
  }

  const tracked = [
    ...new Set(
      gitLines(root, ["-c", "core.quotepath=false", "ls-files"])
        .map((p) => p.split("/")[0] ?? p)
        .filter((p) => p.length > 0),
    ),
  ].toSorted();
  const known = knownTopLevelEntries(manifest);
  for (const entry of tracked) {
    if (!known.has(entry)) {
      problems.push(
        `unclassified top-level tracked path: ${entry} (add to infra/environment.json)`,
      );
    }
  }

  return {
    ok: problems.length === 0,
    primary: manifest.primary,
    bun_channel: manifest.toolchain.bunChannel ?? "",
    units_checked: REQUIRED_SYSTEMD_UNITS.length,
    tracked_top_level: tracked.length,
    problems,
  };
}

export function classifyChangedPaths(
  manifest: EnvManifest,
  base: string,
  head: string,
  changed: readonly string[],
): DeployPlan {
  const known = knownTopLevelEntries(manifest);
  const ignorePatterns = manifest.classification.ignoreInKeys ?? [];
  const lanes = new Set<string>();
  const services = new Set<string>();
  const holds: Record<string, string[]> = {};
  const infraNotices = new Set<string>();
  const unclassified: string[] = [];

  for (const rawPath of changed) {
    const path = rawPath.replaceAll("\\", "/");
    const top = path.split("/")[0] ?? path;
    if (!known.has(top)) {
      unclassified.push(path);
    }
    if (isIgnoredPath(path, ignorePatterns)) {
      continue;
    }

    // Systemd unit changes target only their owning lane.
    if (path === "infra/systemd/shenron-site.service") {
      lanes.add("site");
      services.add("site");
    } else if (path === "infra/systemd/shenron-bot.service") {
      lanes.add("bot");
      services.add("bot");
    } else if (path.startsWith("infra/systemd/")) {
      lanes.add("rust");
      services.add("backend");
    }

    for (const [laneName, lane] of Object.entries(manifest.lanes)) {
      const matchesWs = Boolean(
        lane.workspace && (path === lane.workspace || path.startsWith(`${lane.workspace}/`)),
      );
      const matchesInput = lane.inputs.some((inp) => {
        const clean = inp.replace(/\?$/, "");
        return path === clean || path.startsWith(`${clean}/`);
      });
      if (matchesWs || matchesInput) {
        lanes.add(laneName);
        for (const svc of lane.services) services.add(svc);
      }
    }

    for (const [holdName, val] of Object.entries(manifest.classification.holds ?? {})) {
      if (holdName.startsWith("$") || !Array.isArray(val)) continue;
      for (const item of val) {
        if (typeof item !== "string") continue;
        if (path === item || path.startsWith(`${item}/`)) {
          holds[holdName] ??= [];
          holds[holdName].push(path);
        }
      }
    }

    for (const notice of manifest.classification.infraNotices ?? []) {
      if (path === notice || path.startsWith(`${notice}/`)) {
        infraNotices.add(notice);
      }
    }
  }

  return {
    base,
    head,
    changed_files: changed.length,
    lanes: [...lanes].toSorted(),
    services: [...services].toSorted(),
    holds,
    infra_notices: [...infraNotices].toSorted(),
    unclassified,
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const opt = (name: string, fallback?: string): string | undefined => {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : fallback;
  };
  const root = resolve(opt("--root", DEFAULT_ROOT)!);

  if (args.includes("--plan")) {
    const base = opt("--base", "HEAD~1")!;
    const head = opt("--head", "HEAD")!;
    const manifest = loadManifest(root);
    const changed = gitLines(root, ["diff", "--name-only", `${base}..${head}`]);
    const plan = classifyChangedPaths(manifest, base, head, changed);
    if (json) {
      console.log(JSON.stringify(plan, null, 2));
    } else {
      console.log(`plan ${plan.base} -> ${plan.head} (${plan.changed_files} changed files)`);
      console.log(`  lanes: ${plan.lanes.length ? plan.lanes.join(", ") : "none"}`);
      console.log(`  services: ${plan.services.length ? plan.services.join(", ") : "none"}`);
    }
    if (plan.unclassified.length > 0) process.exit(1);
    process.exit(0);
  }

  const report = validateEnvironment(root);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else if (report.ok) {
    console.log(
      `deploy-env check: OK (primary=${report.primary}, bun=${report.bun_channel}, units=${report.units_checked}, tracked=${report.tracked_top_level})`,
    );
  } else {
    for (const problem of report.problems) console.error(`error: ${problem}`);
  }
  process.exit(report.ok ? 0 : 1);
}
