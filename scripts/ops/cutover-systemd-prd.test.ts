// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  assertNotRoseGriffon,
  buildCutoverPlan,
  buildRollbackPlan,
  DEFAULT_HEALTH_URL,
  DEPLOY_LOCK_PATH,
  executeCutover,
  parseArgs,
  renderLockedScript,
  SHENRON_DOCKER_CONTAINERS,
  SYSTEMD_UNITS,
  verifyLocalUnitFiles,
  wrapWithDeployLock,
} from "./cutover-systemd-prd.ts";

describe("cutover-systemd-prd CLI & validation", () => {
  test("defaults to dry-run on prd with canonical lock and health URL", () => {
    const opts = parseArgs([]);
    expect(opts.mode).toBe("dry-run");
    expect(opts.host).toBe("prd");
    expect(opts.local).toBe(false);
    expect(opts.database).toBe("shenron_site");
    expect(opts.healthUrl).toBe(DEFAULT_HEALTH_URL);
  });

  test("parses --apply, --rollback, --dry-run and rejects conflicting modes", () => {
    expect(parseArgs(["--apply", "--local"]).mode).toBe("apply");
    expect(parseArgs(["--rollback", "--host", "prd"]).mode).toBe("rollback");
    expect(() => parseArgs(["--apply", "--rollback"])).toThrow(/Conflicting modes/);
    expect(() => parseArgs(["--unknown"])).toThrow(/Unknown argument/);
  });

  test("explicitly guards against touching any rosegriffon target", () => {
    expect(() => assertNotRoseGriffon("unit", "rosegriffon-server.service")).toThrow(
      /rosegriffon/i,
    );
    expect(() => assertNotRoseGriffon("container", "rose-griffon-web")).toThrow(/rosegriffon/i);
    expect(() => assertNotRoseGriffon("container", "rg-postgres")).toThrow(/rosegriffon/i);
    expect(() => parseArgs(["--database", "rosegriffon_prod"])).toThrow(/rosegriffon/i);
    expect(() => parseArgs(["--docker-pg", "rosegriffon-db"])).toThrow(/rosegriffon/i);

    for (const container of SHENRON_DOCKER_CONTAINERS) {
      expect(container.startsWith("shenron-")).toBe(true);
      expect(container).not.toMatch(/rosegriffon|rose-griffon/i);
    }
    for (const unit of SYSTEMD_UNITS) {
      expect(unit.startsWith("shenron-")).toBe(true);
    }
  });

  test("every referenced systemd unit exists in deploy/systemd/", () => {
    expect(() => verifyLocalUnitFiles()).not.toThrow();
  });
});

describe("cutover-systemd-prd plan & locking", () => {
  test("wrapWithDeployLock always acquires /run/lock/shenron-deploy.lock via flock", () => {
    const wrapped = wrapWithDeployLock("echo ok");
    expect(wrapped).toContain(DEPLOY_LOCK_PATH);
    expect(wrapped).toContain("flock -w 120 9");
    expect(wrapped).toContain("echo ok");
  });

  test("cutover plan enforces strict ordering: lock -> dump -> native pg -> systemd -> health -> stop shenron docker", () => {
    const opts = parseArgs(["--apply", "--timestamp", "20261123T010000Z"]);
    const plan = buildCutoverPlan(opts);
    expect(plan.lockPath).toBe("/run/lock/shenron-deploy.lock");
    expect(plan.dumpPath).toBe("/var/backups/shenron/shenron_site-cutover-20261123T010000Z.dump");
    expect(plan.steps.map((s) => s.id)).toEqual([
      "lock",
      "dump-docker-postgres",
      "validate-native-postgres",
      "install-systemd-units",
      "verify-http-health",
      "stop-shenron-docker",
    ]);

    const lockedScript = renderLockedScript(plan);
    expect(lockedScript).toContain("/run/lock/shenron-deploy.lock");
    expect(lockedScript).toContain("pg_dump");
    expect(lockedScript).toContain("shenron_site");
    expect(lockedScript).toContain("postgresql.service");
    expect(lockedScript).toContain("shenron-server.service");
    expect(lockedScript).toContain("shenron-bot.service");
    expect(lockedScript).toContain("http://127.0.0.1:3000/api/local/health");
    expect(lockedScript).toContain("Forbidden container");
  });

  test("rollback plan acquires lock, stops native services, restores previous symlink, and verifies health", () => {
    const opts = parseArgs(["--rollback"]);
    const plan = buildRollbackPlan(opts);
    expect(plan.lockPath).toBe("/run/lock/shenron-deploy.lock");
    expect(plan.steps.map((s) => s.id)).toEqual([
      "lock",
      "stop-native-services",
      "restore-previous-release",
      "verify-rollback-health",
    ]);
  });
});

describe("cutover-systemd-prd execution", () => {
  test("dry-run invokes zero commands and returns ok", async () => {
    let calls = 0;
    const report = await executeCutover(parseArgs(["--dry-run"]), async () => {
      calls += 1;
      return { exitCode: 0, stdout: "", stderr: "" };
    });
    expect(calls).toBe(0);
    expect(report.ok).toBe(true);
    expect(report.mode).toBe("dry-run");
    expect(report.lockPath).toBe(DEPLOY_LOCK_PATH);
  });

  test("apply aborts BEFORE stopping Shenron Docker containers if HTTP health check fails", async () => {
    const seen: string[] = [];
    const report = await executeCutover(parseArgs(["--apply", "--local"]), async (command) => {
      const script = command[command.length - 1] ?? "";
      seen.push(script);
      if (script.includes("http://127.0.0.1:3000/api/local/health")) {
        return { exitCode: 1, stdout: "", stderr: "health probe timed out" };
      }
      return { exitCode: 0, stdout: "ok", stderr: "" };
    });

    expect(report.ok).toBe(false);
    expect(report.failedStep).toBe("verify-http-health");
    expect(report.executedSteps).toEqual([
      "lock",
      "dump-docker-postgres",
      "validate-native-postgres",
      "install-systemd-units",
    ]);
    expect(seen.some((script) => script.includes("docker stop"))).toBe(false);
  });

  test("apply executes all steps under flock when health check succeeds", async () => {
    const commands: string[][] = [];
    const report = await executeCutover(parseArgs(["--apply", "--host", "prd"]), async (cmd) => {
      commands.push(cmd);
      return { exitCode: 0, stdout: "ok", stderr: "" };
    });

    expect(report.ok).toBe(true);
    expect(report.executedSteps).toEqual([
      "lock",
      "dump-docker-postgres",
      "validate-native-postgres",
      "install-systemd-units",
      "verify-http-health",
      "stop-shenron-docker",
    ]);
    expect(commands.every((cmd) => cmd[0] === "timeout" && cmd[2] === "ssh")).toBe(true);
    expect(commands.every((cmd) => (cmd[cmd.length - 1] ?? "").includes(DEPLOY_LOCK_PATH))).toBe(
      true,
    );
  });

  test("rollback executes all rollback steps under flock", async () => {
    const report = await executeCutover(parseArgs(["--rollback", "--local"]), async () => ({
      exitCode: 0,
      stdout: "ok",
      stderr: "",
    }));
    expect(report.ok).toBe(true);
    expect(report.mode).toBe("rollback");
    expect(report.executedSteps).toEqual([
      "lock",
      "stop-native-services",
      "restore-previous-release",
      "verify-rollback-health",
    ]);
  });
});
