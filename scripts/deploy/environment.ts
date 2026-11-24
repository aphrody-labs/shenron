#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Drift gate and emitters of the single environment definition (deploy/environment.json).
 *
 *   bun scripts/deploy/environment.ts --check            every consumer agrees with the definition
 *   bun scripts/deploy/environment.ts --verify-host      this host's Bun matches it (factory)
 *   bun scripts/deploy/environment.ts --emit shell       cache and toolchain exports for a build
 *   bun scripts/deploy/environment.ts --emit runtime-env runtime ENV as KEY=value lines
 *   bun scripts/deploy/environment.ts --emit activation  services, systemd units, health URLs and order
 *
 * Under ADR 0010 (Docker purged), --check verifies package.json toolchain pins, triad metadata,
 * absence of retired Dockerfiles/compose configs, and presence/hardening of deploy/systemd/ units.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "../..");

/** `stable` is a published release; `canary` adds `--aot` and `--trim` to `bun build --compile`. */
export type BunChannel = "stable" | "canary";

export type TriadNode = {
  alias: string;
  legacyAlias?: string;
  meshIp: string;
  publicIp: string;
  os?: string;
  domain?: string;
  role: string;
};

export type Definition = {
  triad: {
    vps: TriadNode;
    cdn: TriadNode;
    prod: TriadNode;
  };
  toolchain: {
    bunChannel: BunChannel;
    bunSource?: string;
    bunUpgrade?: string;
    bun?: string;
    bunRevision?: string;
    bunLinuxSha256?: string;
    bunWindowsSha256?: string;
    baseImage?: string;
  };
  caches: Record<string, string | number>;
  runtime: { packages: string[]; env: Record<string, string>; files: string[] };
  services: Record<
    string,
    {
      container?: string;
      unit?: string;
      health: string;
      healthHost?: string;
      waitSeconds: number;
    }
  >;
  activation: { order: string[]; keepImages?: number; keepReleases: number };
};

export const REQUIRED_SYSTEMD_UNITS = [
  {
    file: "deploy/systemd/shenron-server.service",
    requiredLines: [
      "User=shenron",
      "DynamicUser=no",
      "ProtectSystem=strict",
      "ExecStart=/opt/shenron/current/shenron-server",
    ],
  },
  {
    file: "deploy/systemd/shenron-bot.service",
    requiredLines: [
      "User=shenron",
      "DynamicUser=no",
      "ProtectSystem=strict",
      "ExecStart=/opt/shenron/current/shenron-bot",
    ],
  },
  {
    file: "deploy/systemd/shenron.service",
    requiredLines: [
      "User=shenron",
      "DynamicUser=no",
      "ProtectSystem=strict",
      "ExecStart=/opt/shenron/current/shenron serve",
    ],
  },
  {
    file: "deploy/systemd/shenron-api.service",
    requiredLines: [
      "User=shenron",
      "DynamicUser=no",
      "ProtectSystem=strict",
      "ExecStart=/opt/shenron/current/shenron api",
    ],
  },
  {
    file: "deploy/systemd/shenron-edge.service",
    requiredLines: [
      "ProtectSystem=strict",
      "ExecStart=/opt/shenron/current/shenron edge",
    ],
  },
  {
    file: "deploy/systemd/shenron-postgres-backup.service",
    requiredLines: ["ProtectSystem=strict", "pg_dump"],
  },
  {
    file: "deploy/systemd/shenron-postgres-backup.timer",
    requiredLines: ["OnCalendar=", "Unit=shenron-postgres-backup.service"],
  },
] as const;

export const RETIRED_DOCKER_PATHS = [
  "Dockerfile.build",
  "Dockerfile.build.dockerignore",
  ".dockerignore",
  "docker-bake.hcl",
  "deploy/docker",
  "deploy/kiri",
  "deploy/prod/compose.yaml",
] as const;

const TRIAD_ALIASES: Record<string, keyof Definition["triad"]> = {
  vps: "vps",
  cdn: "cdn",
  bunos: "cdn",
  prod: "prod",
  dbfr: "prod",
};

const SERVICE_SYSTEMD_UNITS: Record<string, string> = {
  site: "shenron-server.service",
  server: "shenron-server.service",
  bot: "shenron-bot.service",
  api: "shenron-api.service",
  gateway: "shenron-edge.service",
};

/** Resolve any canonical or legacy host alias (`bunos` -> `cdn`, `dbfr` -> `prod`) to its triad node. */
export function resolveTriadNode(
  host: string,
  definition = loadDefinition(),
): TriadNode | undefined {
  const key = TRIAD_ALIASES[host];
  return key ? definition.triad[key] : undefined;
}

/** Resolve the native systemd unit name for a Shenron service. */
export function resolveSystemdUnit(
  serviceName: string,
  service?: { unit?: string; container?: string },
): string {
  if (service?.unit) return service.unit;
  return SERVICE_SYSTEMD_UNITS[serviceName] ?? `shenron-${serviceName}.service`;
}

export const loadDefinition = (root = ROOT): Definition =>
  JSON.parse(readFileSync(join(root, "deploy/environment.json"), "utf8"));

const read = (root: string, path: string) => readFileSync(join(root, path), "utf8");
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function driftProblems(root = ROOT, definition = loadDefinition(root)): string[] {
  const problems: string[] = [];
  const expect = (label: string, actual: unknown, wanted: unknown) => {
    if (!same(actual, wanted))
      problems.push(
        `${label}: found ${JSON.stringify(actual)}, the definition says ${JSON.stringify(wanted)}`,
      );
  };

  const { triad, toolchain } = definition;
  expect("triad.vps meshIp", triad?.vps?.meshIp, "10.200.77.1");
  expect("triad.vps publicIp", triad?.vps?.publicIp, "51.77.147.152");
  expect("triad.cdn meshIp", triad?.cdn?.meshIp, "10.200.77.3");
  expect("triad.cdn publicIp", triad?.cdn?.publicIp, "51.255.162.6");
  expect("triad.cdn legacyAlias", triad?.cdn?.legacyAlias, "bunos");
  expect("triad.prod meshIp", triad?.prod?.meshIp, "10.200.77.5");
  expect("triad.prod publicIp", triad?.prod?.publicIp, "72.60.186.43");
  expect("triad.prod os", triad?.prod?.os, "Arch Linux 7.2.11");
  expect("triad.prod domain", triad?.prod?.domain, "dragonballfr.com");

  const checkouts = JSON.parse(read(root, "deploy/checkouts.json")) as {
    checkouts?: Array<{ name: string; paths: Record<string, string> }>;
  };
  for (const spec of checkouts.checkouts ?? []) {
    if (spec.paths.bunos && spec.paths.cdn !== spec.paths.bunos) {
      problems.push(
        `deploy/checkouts.json ${spec.name}: cdn path ${JSON.stringify(spec.paths.cdn)} must match legacy bunos path ${JSON.stringify(spec.paths.bunos)}`,
      );
    }
    for (const [hostKey, rawPath] of Object.entries(spec.paths ?? {})) {
      const normalized = rawPath.trim().replaceAll("\\", "/");
      if (
        normalized === "/root" ||
        normalized.startsWith("/root/") ||
        normalized.startsWith("~/src") ||
        normalized.includes("/home/ubuntu/src")
      ) {
        problems.push(
          `deploy/checkouts.json ${spec.name}.${hostKey}: forbidden checkout path ${JSON.stringify(rawPath)} (never checkout in /root or /home/ubuntu/src)`,
        );
      }
    }
  }

  const pkg = JSON.parse(read(root, "package.json")) as {
    packageManager?: string;
    engines?: { bun?: string };
  };
  if (pkg.packageManager !== undefined) {
    problems.push(
      `package.json#packageManager: found ${JSON.stringify(pkg.packageManager)}, Bun canary policy forbids pinning a version`,
    );
  }
  if (!pkg.engines?.bun?.trim().startsWith(">=")) {
    problems.push(
      `package.json#engines.bun: found ${JSON.stringify(pkg.engines?.bun)}, expected an unpinned minimum constraint starting with ">="`,
    );
  }
  expect("toolchain.bunChannel", toolchain.bunChannel, "canary");
  for (const pinnedField of ["bun", "bunRevision", "bunLinuxSha256", "bunWindowsSha256"] as const) {
    if (toolchain[pinnedField] !== undefined) {
      problems.push(
        `toolchain.${pinnedField}: found ${JSON.stringify(toolchain[pinnedField])}, Bun canary policy forbids hardcoded version, revision, or archive SHA-256 pins`,
      );
    }
  }

  for (const retired of RETIRED_DOCKER_PATHS) {
    if (existsSync(join(root, retired))) {
      problems.push(`retired Docker artifact still present: ${retired}`);
    }
  }

  for (const spec of REQUIRED_SYSTEMD_UNITS) {
    const fullPath = join(root, spec.file);
    if (!existsSync(fullPath)) {
      problems.push(`missing systemd unit: ${spec.file}`);
      continue;
    }
    const content = readFileSync(fullPath, "utf8");
    for (const token of spec.requiredLines) {
      if (!content.includes(token)) {
        problems.push(`${spec.file}: missing required directive ${JSON.stringify(token)}`);
      }
    }
  }

  return problems;
}

/** Channel and commit of `bun --revision`: `1.4.6-canary.1+6bd9289db` is canary, `1.4.5+a7733435c` is stable. */
export function bunBuildOf(revision: string): { channel: string; commit: string } {
  const text = revision.trim();
  if (!text) return { channel: "", commit: "" };
  return {
    channel: text.includes("-canary") ? "canary" : "stable",
    commit: text.split("+")[1]?.trim() ?? "",
  };
}

export type HostToolchain = { bun: string; revision: string };

/** What this host runs against the unpinned upstream canary policy; any latest upstream canary commit passes. */
export function hostProblems(definition: Definition, host: HostToolchain): string[] {
  const { bunChannel } = definition.toolchain;
  const problems: string[] = [];
  if (!host.bun.trim()) problems.push("bun: missing executable version");
  const build = bunBuildOf(host.revision);
  if (build.channel !== bunChannel)
    problems.push(`bun channel: found "${build.channel}", wanted ${bunChannel}`);
  if (build.channel === "canary" && !/^[0-9a-f]{7,40}$/.test(build.commit))
    problems.push(`bun revision: found "${build.commit}", expected upstream commit hash`);
  return problems;
}

function versionProblems(definition: Definition): string[] {
  const output = (command: string[]) => {
    const run = Bun.spawnSync(command, { stdout: "pipe", stderr: "pipe" });
    return run.exitCode === 0 ? run.stdout.toString().trim() : "";
  };
  const compile = process.env.SHENRON_COMPILE_BUN ?? "bun";
  return hostProblems(definition, {
    bun: output([compile, "--version"]),
    revision: output([compile, "--revision"]),
  });
}

/** Exports for a native build, with $HOME left to the shell. */
export function shellExports(definition: Definition): string {
  const { caches } = definition;
  return [
    `export BUN_INSTALL_CACHE_DIR="\${BUN_INSTALL_CACHE_DIR:-${caches.bun}}"`,
    `export SHENRON_ARTIFACT_STORE="\${SHENRON_ARTIFACT_STORE:-${caches.artifacts}}"`,
    `export SHENRON_ARTIFACT_KEEP="\${SHENRON_ARTIFACT_KEEP:-${caches.artifactsKeepPerLane}}"`,
    "",
  ].join("\n");
}

const quote = (value: string | number) => `'${String(value).replaceAll("'", `'\\''`)}'`;

/** Shell assignments for native systemd activation scripts. */
export function activationEnv(definition: Definition): string {
  const lines = [
    `ACTIVATION_ORDER=${quote(definition.activation.order.join(" "))}`,
    `KEEP_RELEASES=${quote(definition.activation.keepReleases)}`,
  ];
  for (const [name, service] of Object.entries(definition.services)) {
    const upper = name.toUpperCase();
    lines.push(`UNIT_${upper}=${quote(resolveSystemdUnit(name, service))}`);
    lines.push(`HEALTH_${upper}=${quote(service.health)}`);
    lines.push(`HEALTH_HOST_${upper}=${quote(service.healthHost ?? "")}`);
    lines.push(`WAIT_${upper}=${quote(service.waitSeconds)}`);
  }
  return `${lines.join("\n")}\n`;
}

function main(argv: string[]) {
  const definition = loadDefinition();
  if (argv.includes("--check")) {
    const problems = driftProblems();
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) process.exit(1);
    console.log("environment: every consumer matches deploy/environment.json (native systemd)");
    return;
  }
  if (argv.includes("--verify-host")) {
    const problems = versionProblems(definition);
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) process.exit(1);
    console.log("environment: this host matches deploy/environment.json");
    return;
  }
  const emit = argv[argv.indexOf("--emit") + 1];
  if (argv.includes("--emit") && emit === "shell") process.stdout.write(shellExports(definition));
  else if (argv.includes("--emit") && emit === "activation")
    process.stdout.write(activationEnv(definition));
  else if (argv.includes("--emit") && emit === "runtime-env")
    for (const [name, value] of Object.entries(definition.runtime.env))
      console.log(`${name}=${value}`);
  else {
    console.error(
      "usage: environment.ts --check | --verify-host | --emit shell|runtime-env|activation",
    );
    process.exit(64);
  }
}

if (import.meta.main) main(process.argv.slice(2));
