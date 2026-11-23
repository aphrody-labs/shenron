#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Native systemd cutover and rollback tool for Shenron on prd (ADR 0010).
 *
 * Usage:
 *   bun scripts/ops/cutover-systemd-prd.ts --dry-run [--host prd] [--local]
 *   bun scripts/ops/cutover-systemd-prd.ts --apply   [--host prd] [--local]
 *   bun scripts/ops/cutover-systemd-prd.ts --rollback [--host prd] [--local]
 *
 * Safety invariants:
 * - Always acquires /run/lock/shenron-deploy.lock via flock before any state change.
 * - Dumps Docker PostgreSQL database `shenron_site` before touching native PostgreSQL or services.
 * - Verifies live HTTP health on http://127.0.0.1:3000/api/local/health before stopping legacy
 *   Shenron Docker containers.
 * - Explicitly forbids touching any rosegriffon container, systemd unit, or database.
 */
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

export const ROOT = resolve(import.meta.dir, "../..");
export const DEPLOY_LOCK_PATH = "/run/lock/shenron-deploy.lock";
export const DEFAULT_HEALTH_URL = "http://127.0.0.1:3000/api/local/health";
export const DEFAULT_DATABASE_NAME = "shenron_site";
export const DEFAULT_BACKUP_DIR = "/var/backups/shenron";
export const DEFAULT_RELEASE_ROOT = "/opt/shenron";

export const SYSTEMD_UNITS = [
  "shenron-server.service",
  "shenron-bot.service",
  "shenron-api.service",
  "shenron-postgres-backup.service",
  "shenron-postgres-backup.timer",
] as const;

export const PRIMARY_SERVICES = ["shenron-server.service", "shenron-bot.service"] as const;

/** Strict allowlist of legacy Shenron Docker containers eligible to be stopped during cutover. */
export const SHENRON_DOCKER_CONTAINERS = [
  "shenron-site",
  "shenron-bot",
  "shenron-gateway",
  "shenron-postgres",
  "shenron-redis",
  "shenron-admin",
  "shenron-koharu",
  "shenron-tv",
] as const;

const FORBIDDEN_SIBLING_PATTERN = /rose[-_]?griffon|^rg[-_]/i;
const SAFE_NAME_PATTERN = /^[a-zA-Z0-9._:-]+$/;

export type CutoverMode = "dry-run" | "apply" | "rollback";

export interface CutoverOptions {
  mode: CutoverMode;
  host: string;
  local: boolean;
  database: string;
  dockerPgContainer: string;
  healthUrl: string;
  backupDir: string;
  releaseRoot: string;
  timestamp: string;
  lockTimeoutSeconds: number;
  healthRetries: number;
  containersToStop: string[];
  systemdUnits: string[];
}

export interface PlanStep {
  id: string;
  title: string;
  command: string;
  mutates: boolean;
}

export interface CutoverPlan {
  mode: CutoverMode;
  host: string;
  local: boolean;
  lockPath: string;
  dumpPath: string;
  healthUrl: string;
  containersToStop: string[];
  systemdUnits: string[];
  steps: PlanStep[];
}

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type CommandRunner = (command: string[]) => Promise<CommandResult>;

export interface ExecutionReport {
  mode: CutoverMode;
  ok: boolean;
  lockPath: string;
  executedSteps: string[];
  failedStep?: string;
  error?: string;
}

/** Reject any identifier belonging to sibling product rosegriffon or containing shell metacharacters. */
export function assertNotRoseGriffon(label: string, value: string): void {
  if (!value || !SAFE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid ${label}: ${JSON.stringify(value)}`);
  }
  if (FORBIDDEN_SIBLING_PATTERN.test(value)) {
    throw new Error(
      `Refusing to touch sibling product rosegriffon (${label}=${JSON.stringify(value)})`,
    );
  }
}

/** Reject any container name that is not strictly owned by Shenron. */
export function validateShenronTargets(options: CutoverOptions): void {
  assertNotRoseGriffon("database", options.database);
  assertNotRoseGriffon("dockerPgContainer", options.dockerPgContainer);
  for (const unit of options.systemdUnits) {
    assertNotRoseGriffon("systemd unit", unit);
    if (!unit.startsWith("shenron-")) {
      throw new Error(`Refusing non-Shenron systemd unit: ${unit}`);
    }
  }
  for (const container of options.containersToStop) {
    assertNotRoseGriffon("docker container", container);
    if (!container.startsWith("shenron-")) {
      throw new Error(`Refusing non-Shenron Docker container: ${container}`);
    }
  }
}

export function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

/** Wrap a bash script inside flock on /run/lock/shenron-deploy.lock. */
export function wrapWithDeployLock(
  script: string,
  lockPath = DEPLOY_LOCK_PATH,
  timeoutSeconds = 120,
): string {
  return [
    "set -euo pipefail",
    `mkdir -p $(dirname ${shellQuote(lockPath)})`,
    `exec 9>${shellQuote(lockPath)}`,
    `flock -w ${timeoutSeconds} 9 || { echo "Failed to acquire deploy lock ${lockPath}" >&2; exit 75; }`,
    script,
  ].join("\n");
}

function defaultTimestamp(): string {
  return new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
}

export function parseArgs(argv: string[]): CutoverOptions {
  let mode: CutoverMode | undefined;
  let host = "prd";
  let local = false;
  let database = DEFAULT_DATABASE_NAME;
  let dockerPgContainer = "shenron-postgres";
  let healthUrl = DEFAULT_HEALTH_URL;
  let backupDir = DEFAULT_BACKUP_DIR;
  let releaseRoot = DEFAULT_RELEASE_ROOT;
  let timestamp = defaultTimestamp();

  const setMode = (next: CutoverMode) => {
    if (mode && mode !== next) {
      throw new Error(`Conflicting modes: --${mode} and --${next}`);
    }
    mode = next;
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (arg === "--dry-run") setMode("dry-run");
    else if (arg === "--apply") setMode("apply");
    else if (arg === "--rollback") setMode("rollback");
    else if (arg === "--local") local = true;
    else if (arg === "--host") host = requireArgValue(argv, ++index, "--host");
    else if (arg === "--database") database = requireArgValue(argv, ++index, "--database");
    else if (arg === "--docker-pg")
      dockerPgContainer = requireArgValue(argv, ++index, "--docker-pg");
    else if (arg === "--health-url") healthUrl = requireArgValue(argv, ++index, "--health-url");
    else if (arg === "--backup-dir") backupDir = requireArgValue(argv, ++index, "--backup-dir");
    else if (arg === "--release-root")
      releaseRoot = requireArgValue(argv, ++index, "--release-root");
    else if (arg === "--timestamp") timestamp = requireArgValue(argv, ++index, "--timestamp");
    else throw new Error(`Unknown argument: ${arg}`);
  }

  const options: CutoverOptions = {
    mode: mode ?? "dry-run",
    host,
    local,
    database,
    dockerPgContainer,
    healthUrl,
    backupDir,
    releaseRoot,
    timestamp,
    lockTimeoutSeconds: 120,
    healthRetries: 20,
    containersToStop: [...SHENRON_DOCKER_CONTAINERS],
    systemdUnits: [...SYSTEMD_UNITS],
  };
  validateShenronTargets(options);
  return options;
}

function requireArgValue(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (!value || value.startsWith("--")) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

/** Verify all local systemd unit source files exist before installing. */
export function verifyLocalUnitFiles(root = ROOT, units: readonly string[] = SYSTEMD_UNITS): void {
  const missing = units.filter((unit) => !existsSync(join(root, "deploy", "systemd", unit)));
  if (missing.length > 0) {
    throw new Error(`Missing systemd unit files in deploy/systemd/: ${missing.join(", ")}`);
  }
}

/** Build the ordered native systemd cutover plan. */
export function buildCutoverPlan(options: CutoverOptions): CutoverPlan {
  validateShenronTargets(options);
  const dumpPath = `${options.backupDir}/${options.database}-cutover-${options.timestamp}.dump`;
  const unitList = options.systemdUnits.map(shellQuote).join(" ");
  const containerList = options.containersToStop.map(shellQuote).join(" ");

  const steps: PlanStep[] = [
    {
      id: "lock",
      title: `Acquire deploy lock ${DEPLOY_LOCK_PATH} via flock`,
      command: `flock -w ${options.lockTimeoutSeconds} ${shellQuote(DEPLOY_LOCK_PATH)} true`,
      mutates: false,
    },
    {
      id: "dump-docker-postgres",
      title: `Dump Docker PostgreSQL database ${options.database} to ${dumpPath}`,
      command: [
        `install -d -m 0750 ${shellQuote(options.backupDir)}`,
        `if docker ps --format '{{.Names}}' 2>/dev/null | grep -Fxq ${shellQuote(options.dockerPgContainer)}; then`,
        `  docker exec ${shellQuote(options.dockerPgContainer)} pg_dump -U postgres --format=custom --no-owner --dbname=${shellQuote(options.database)} > ${shellQuote(`${dumpPath}.tmp`)}`,
        `  test -s ${shellQuote(`${dumpPath}.tmp`)}`,
        `  mv -f ${shellQuote(`${dumpPath}.tmp`)} ${shellQuote(dumpPath)}`,
        `  sha256sum ${shellQuote(dumpPath)} > ${shellQuote(`${dumpPath}.sha256`)}`,
        `fi`,
      ].join("\n"),
      mutates: true,
    },
    {
      id: "validate-native-postgres",
      title: `Enable native postgresql.service and validate ${options.database}`,
      command: [
        "systemctl enable --now postgresql.service",
        "systemctl is-active --quiet postgresql.service",
        `su - postgres -c ${shellQuote(`psql -tAc "SELECT 1 FROM pg_database WHERE datname='${options.database}'" | grep -qx 1 || createdb ${options.database}`)}`,
        `if [ -s ${shellQuote(dumpPath)} ]; then`,
        `  tables=$(su - postgres -c ${shellQuote(`psql -d ${options.database} -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema')"`)} | tr -d '[:space:]')`,
        `  if [ "\${tables:-0}" = "0" ]; then`,
        `    su - postgres -c ${shellQuote(`pg_restore --no-owner --clean --if-exists --dbname=${options.database} ${dumpPath}`)}`,
        "  fi",
        "fi",
        `su - postgres -c ${shellQuote(`psql -d ${options.database} -tAc "SELECT 1"`)} | grep -qx 1`,
      ].join("\n"),
      mutates: true,
    },
    {
      id: "install-systemd-units",
      title: "Install, validate, and activate Shenron systemd units",
      command: [
        "install -d -m 0750 -o shenron -g shenron /var/lib/shenron /var/log/shenron",
        `install -d -m 0750 -o postgres -g postgres ${shellQuote(options.backupDir)}`,
        `for unit in ${unitList}; do`,
        `  install -m 0644 ${shellQuote(`${options.releaseRoot}/current/deploy/systemd`)}/"$unit" "/etc/systemd/system/$unit"`,
        "done",
        "systemctl daemon-reload",
        `systemd-analyze verify ${options.systemdUnits.map((u) => shellQuote(`/etc/systemd/system/${u}`)).join(" ")}`,
        "systemctl enable --now shenron-postgres-backup.timer",
        "systemctl enable shenron-server.service shenron-bot.service",
        "systemctl restart shenron-server.service",
        "systemctl restart shenron-bot.service",
      ].join("\n"),
      mutates: true,
    },
    {
      id: "verify-http-health",
      title: `Verify live HTTP health on ${options.healthUrl}`,
      command: [
        "healthy=0",
        `for attempt in $(seq 1 ${options.healthRetries}); do`,
        `  body=$(curl -fsS --max-time 5 ${shellQuote(options.healthUrl)} 2>/dev/null || true)`,
        `  if [ -n "$body" ]; then`,
        '    echo "Health check OK (attempt $attempt): $body"',
        "    healthy=1",
        "    break",
        "  fi",
        "  sleep 1",
        "done",
        'test "$healthy" -eq 1',
      ].join("\n"),
      mutates: false,
    },
    {
      id: "stop-shenron-docker",
      title: "Stop ONLY allowlisted Shenron Docker containers (never rosegriffon)",
      command: [
        "if command -v docker >/dev/null 2>&1; then",
        `  for name in ${containerList}; do`,
        '    case "$name" in *rosegriffon*|*rose-griffon*|rg-*) echo "Forbidden container: $name" >&2; exit 1 ;; esac',
        '    if docker ps --format "{{.Names}}" | grep -Fxq "$name"; then',
        '      docker stop "$name"',
        "    fi",
        "  done",
        "fi",
      ].join("\n"),
      mutates: true,
    },
  ];

  return {
    mode: options.mode,
    host: options.host,
    local: options.local,
    lockPath: DEPLOY_LOCK_PATH,
    dumpPath,
    healthUrl: options.healthUrl,
    containersToStop: [...options.containersToStop],
    systemdUnits: [...options.systemdUnits],
    steps,
  };
}

/** Build the ordered rollback plan under /run/lock/shenron-deploy.lock. */
export function buildRollbackPlan(options: CutoverOptions): CutoverPlan {
  validateShenronTargets(options);
  const currentLink = `${options.releaseRoot}/current`;
  const previousLink = `${options.releaseRoot}/previous`;
  const dumpPath = `${options.backupDir}/${options.database}-cutover-${options.timestamp}.dump`;

  const steps: PlanStep[] = [
    {
      id: "lock",
      title: `Acquire deploy lock ${DEPLOY_LOCK_PATH} via flock`,
      command: `flock -w ${options.lockTimeoutSeconds} ${shellQuote(DEPLOY_LOCK_PATH)} true`,
      mutates: false,
    },
    {
      id: "stop-native-services",
      title: "Stop Shenron systemd services (never touching rosegriffon)",
      command: "systemctl stop shenron-bot.service shenron-server.service",
      mutates: true,
    },
    {
      id: "restore-previous-release",
      title: "Restore previous /opt/shenron/current symlink when present",
      command: [
        `if [ -L ${shellQuote(previousLink)} ]; then`,
        `  prev_target=$(readlink -f ${shellQuote(previousLink)})`,
        `  ln -sfn "$prev_target" ${shellQuote(currentLink)}`,
        "  systemctl start shenron-server.service shenron-bot.service",
        "fi",
      ].join("\n"),
      mutates: true,
    },
    {
      id: "verify-rollback-health",
      title: `Verify HTTP health after rollback on ${options.healthUrl}`,
      command: [
        "if systemctl is-active --quiet shenron-server.service; then",
        `  curl -fsS --max-time 5 ${shellQuote(options.healthUrl)} >/dev/null`,
        "fi",
      ].join("\n"),
      mutates: false,
    },
  ];

  return {
    mode: "rollback",
    host: options.host,
    local: options.local,
    lockPath: DEPLOY_LOCK_PATH,
    dumpPath,
    healthUrl: options.healthUrl,
    containersToStop: [],
    systemdUnits: [...PRIMARY_SERVICES],
    steps,
  };
}

/** Render a single locked bash script for remote or local execution. */
export function renderLockedScript(plan: CutoverPlan, lockTimeoutSeconds = 120): string {
  const body = plan.steps
    .filter((step) => step.id !== "lock")
    .map((step) => `echo "==> [${step.id}] ${step.title}"\n${step.command}`)
    .join("\n\n");
  return wrapWithDeployLock(body, plan.lockPath, lockTimeoutSeconds);
}

/** Build the concrete CLI argv (either local bash or timeout-guarded SSH). */
export function buildExecutionArgv(
  plan: CutoverPlan,
  stepScript: string,
  sshTimeoutSeconds = 180,
): string[] {
  if (plan.local) {
    return ["bash", "-euo", "pipefail", "-c", stepScript];
  }
  return [
    "timeout",
    String(sshTimeoutSeconds),
    "ssh",
    "-o",
    "BatchMode=yes",
    "-o",
    "ConnectTimeout=15",
    plan.host,
    "bash -s",
  ];
}

const defaultRunner: CommandRunner = async (command) => {
  const proc = Bun.spawn(command, { stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { exitCode, stdout, stderr };
};

/** Execute a plan step-by-step (dry-run never mutates; apply/rollback abort on first failure). */
export async function executeCutover(
  options: CutoverOptions,
  runner: CommandRunner = defaultRunner,
): Promise<ExecutionReport> {
  const plan = options.mode === "rollback" ? buildRollbackPlan(options) : buildCutoverPlan(options);

  if (options.mode === "dry-run") {
    return {
      mode: "dry-run",
      ok: true,
      lockPath: plan.lockPath,
      executedSteps: plan.steps.map((step) => step.id),
    };
  }

  const executedSteps: string[] = [];
  for (const step of plan.steps) {
    const wrapped =
      step.id === "lock"
        ? step.command
        : wrapWithDeployLock(step.command, plan.lockPath, options.lockTimeoutSeconds);
    const argv = plan.local
      ? ["bash", "-euo", "pipefail", "-c", wrapped]
      : [
          "timeout",
          "180",
          "ssh",
          "-o",
          "BatchMode=yes",
          "-o",
          "ConnectTimeout=15",
          plan.host,
          wrapped,
        ];
    const result = await runner(argv);
    if (result.exitCode !== 0) {
      return {
        mode: options.mode,
        ok: false,
        lockPath: plan.lockPath,
        executedSteps,
        failedStep: step.id,
        error: result.stderr.trim() || `step ${step.id} exited with code ${result.exitCode}`,
      };
    }
    executedSteps.push(step.id);
  }

  return {
    mode: options.mode,
    ok: true,
    lockPath: plan.lockPath,
    executedSteps,
  };
}

async function main(argv: string[]): Promise<number> {
  if (argv.includes("-h") || argv.includes("--help")) {
    console.log(
      "Usage: bun scripts/ops/cutover-systemd-prd.ts --dry-run|--apply|--rollback [--host prd] [--local]",
    );
    return 0;
  }
  const options = parseArgs(argv);
  verifyLocalUnitFiles();
  const plan = options.mode === "rollback" ? buildRollbackPlan(options) : buildCutoverPlan(options);

  if (options.mode === "dry-run") {
    console.log(
      JSON.stringify(
        {
          mode: plan.mode,
          host: plan.host,
          local: plan.local,
          lockPath: plan.lockPath,
          dumpPath: plan.dumpPath,
          healthUrl: plan.healthUrl,
          systemdUnits: plan.systemdUnits,
          containersToStop: plan.containersToStop,
          steps: plan.steps.map(({ id, title, mutates }) => ({ id, title, mutates })),
        },
        null,
        2,
      ),
    );
    return 0;
  }

  const report = await executeCutover(options);
  console.log(JSON.stringify(report, null, 2));
  return report.ok ? 0 : 1;
}

if (import.meta.main) {
  try {
    process.exit(await main(process.argv.slice(2)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
