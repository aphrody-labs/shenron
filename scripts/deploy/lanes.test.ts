// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  bare,
  classificationProblems,
  type Environment,
  globToRegExp,
  isRetiredDockerInput,
  laneKeys,
  plan,
  planToShell,
  ROOT,
} from "./lanes.ts";

const environment: Environment = {
  toolchain: { bun: "1.0.0" },
  lanes: {
    tools: {
      toolchain: "bun",
      inputs: ["tools.json", "tools", "tools/inner"],
      outputs: [],
      services: ["site", "bot"],
    },
    site: {
      toolchain: "bun",
      workspace: "apps/site",
      inputs: ["package.json"],
      outputs: [],
      services: ["site"],
    },
    bot: {
      toolchain: "bun",
      workspace: "apps/bot",
      inputs: ["package.json"],
      outputs: [],
      services: ["bot"],
    },
    release: {
      toolchain: "none",
      after: ["tools", "site", "bot"],
      inputs: ["deploy/systemd/shenron-server.service"],
      outputs: [],
      services: ["site", "bot"],
    },
  },
  classification: {
    noDeploy: ["docs", "README.md"],
    ignoreInKeys: ["**/test/**", "**/*.test.ts"],
    holds: { migrations: ["apps/site/migrations"] },
    infraNotices: ["deploy/systemd"],
  },
};

// Each test commits to a scratch repository; git is slow to spawn on Windows.
setDefaultTimeout(60_000);

let repo = "";
const GIT_BIN =
  (process.platform === "win32" ? Bun.which("git.exe") : null) ?? Bun.which("git") ?? "git";
const git = (...args: string[]) => {
  const run = Bun.spawnSync([GIT_BIN, "-C", repo, ...args], { stdout: "pipe", stderr: "pipe" });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  return run.stdout.toString().trim();
};
const write = (path: string, text: string) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
const commit = (message: string) => {
  git("add", "-A");
  // A scratch repository: no user hook or signing applies to it.
  git(
    "-c",
    "user.name=t",
    "-c",
    "user.email=t@t",
    "-c",
    "core.hooksPath=.no-hooks",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-qm",
    message,
  );
  return git("rev-parse", "HEAD");
};

let base = "";
beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), "lanes-"));
  git("init", "-q");
  write("package.json", "{}");
  write("tools.json", "{}");
  write("tools/a/lib.ts", "a");
  write("tools/inner/lib.ts", "i");
  write("deploy/systemd/shenron-server.service", "[Unit]\nDescription=test\n");
  write("README.md", "r");
  write(
    "apps/site/package.json",
    JSON.stringify({ name: "site", dependencies: { ui: "workspace:*" } }),
  );
  write("apps/site/page.ts", "1");
  write("apps/bot/package.json", JSON.stringify({ name: "bot" }));
  write("apps/bot/main.ts", "1");
  write("packages/ui/package.json", JSON.stringify({ name: "ui" }));
  write("packages/ui/index.ts", "1");
  write("packages/lonely/package.json", JSON.stringify({ name: "lonely" }));
  base = commit("base");
});
afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe("globToRegExp", () => {
  test("matches tests at any depth only", () => {
    expect(globToRegExp("**/test/**").test("apps/bot/test/a.ts")).toBe(true);
    expect(globToRegExp("**/*.test.ts").test("a.test.ts")).toBe(true);
    expect(globToRegExp("**/*.test.ts").test("apps/x/a.test.ts")).toBe(true);
    expect(globToRegExp("**/*.test.ts").test("apps/x/a.ts")).toBe(false);
    expect(globToRegExp("**/test/**").test("apps/latest/a.ts")).toBe(false);
  });
});

describe("plan", () => {
  test("a change rebuilds its lane even when a nested directory is also an input", () => {
    write("tools/a/lib.ts", "a2");
    const head = commit("crate");
    const result = plan(repo, `${head}^`, head, {}, environment);
    expect(result.rebuild).toEqual(["tools", "release"]);
    expect(result.services).toEqual(["bot", "site"]);
  });

  test("a docs or test-only change deploys nothing", () => {
    write("README.md", "r2");
    write("apps/site/test/page.test.ts", "t");
    write("apps/bot/main.test.ts", "t");
    const head = commit("docs");
    const result = plan(repo, `${head}^`, head, {}, environment);
    expect(result.deploy).toBe(false);
    expect(result.services).toEqual([]);
  });

  test("a workspace dependency reaches only its dependents", () => {
    write("packages/ui/index.ts", "2");
    const head = commit("ui");
    expect(plan(repo, `${head}^`, head, {}, environment).services).toEqual(["site"]);
    write("packages/lonely/index.ts", "2");
    const lonely = commit("lonely");
    expect(plan(repo, `${lonely}^`, lonely, {}, environment).deploy).toBe(false);
  });

  test("a systemd release unit change alone restarts every service it carries", () => {
    write("deploy/systemd/shenron-server.service", "[Unit]\nDescription=updated\n");
    const head = commit("systemd");
    const result = plan(repo, `${head}^`, head, {}, environment);
    expect(result.rebuild).toEqual(["release"]);
    expect(result.services).toEqual(["site", "bot"]);
  });

  test("migrations hold the release and infra paths are reported", () => {
    write("apps/site/migrations/0001.sql", "select 1");
    write("deploy/systemd/shenron-bot.service", "[Unit]\nDescription=bot\n");
    const head = commit("migration");
    const result = plan(repo, `${head}^`, head, {}, environment);
    expect(result.holds.migrations).toEqual(["apps/site/migrations/0001.sql"]);
    expect(result.infraNotices).toEqual(["deploy/systemd/shenron-bot.service"]);
    expect(planToShell(result)).toContain("PLAN_HOLDS='migrations'");
  });

  test("keys are content addressed: a revert restores the old keys", () => {
    const before = laneKeys(repo, "HEAD", {}, environment);
    write("apps/bot/main.ts", "changed");
    commit("bot");
    expect(laneKeys(repo, "HEAD", {}, environment).bot).not.toBe(before.bot);
    write("apps/bot/main.ts", "1");
    commit("revert");
    expect(laneKeys(repo, "HEAD", {}, environment)).toEqual(before);
  });

  test("extras change only the lanes that declare them", () => {
    const withExtras: Environment = {
      ...environment,
      lanes: { ...environment.lanes, site: { ...environment.lanes.site!, extras: ["vfs"] } },
    };
    const a = laneKeys(repo, base, { vfs: "a" }, withExtras);
    const b = laneKeys(repo, base, { vfs: "b" }, withExtras);
    expect(a.site).not.toBe(b.site);
    expect(a.bot).toBe(b.bot);
    expect(a.release).not.toBe(b.release);
  });

  test("shell output quotes values", () => {
    const result = plan(repo, base, "HEAD", {}, environment);
    expect(planToShell(result)).toMatch(/^PLAN_REBUILD='[a-z ]*'$/m);
  });
});

describe("repository", () => {
  test("an input ending in ? is optional and retired Docker inputs are recognized", () => {
    expect(bare("vendor?")).toBe("vendor");
    expect(bare("tools")).toBe("tools");
    expect(isRetiredDockerInput("deploy/docker/Dockerfile")).toBe(true);
    expect(isRetiredDockerInput(".dockerignore")).toBe(true);
    expect(isRetiredDockerInput("Dockerfile.build")).toBe(true);
    expect(isRetiredDockerInput("deploy/systemd/shenron-server.service")).toBe(false);
  });

  test("every tracked top-level path of this repository is classified", () => {
    expect(classificationProblems(ROOT, "HEAD")).toEqual([]);
  });
});
