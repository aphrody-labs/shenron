// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import {
  activationEnv,
  bunBuildOf,
  driftProblems,
  hostProblems,
  loadDefinition,
  resolveSystemdUnit,
  resolveTriadNode,
  shellExports,
} from "./environment.ts";

test("every consumer of this repository matches deploy/environment.json with native systemd units", () => {
  expect(driftProblems()).toEqual([]);
});

test("canonical triad nodes and legacy aliases resolve accurately", () => {
  const definition = loadDefinition();
  expect(resolveTriadNode("vps", definition)).toMatchObject({
    alias: "vps",
    meshIp: "10.200.77.1",
    publicIp: "51.77.147.152",
  });
  expect(resolveTriadNode("cdn", definition)).toMatchObject({
    alias: "cdn",
    legacyAlias: "bunos",
    meshIp: "10.200.77.3",
    publicIp: "51.255.162.6",
  });
  expect(resolveTriadNode("bunos", definition)).toEqual(resolveTriadNode("cdn", definition));
  expect(resolveTriadNode("prod", definition)).toMatchObject({
    alias: "prod",
    legacyAlias: "dbfr",
    meshIp: "10.200.77.5",
    publicIp: "72.60.186.43",
    os: "Arch Linux 7.2.11",
    domain: "dragonballfr.com",
  });
  expect(resolveTriadNode("dbfr", definition)).toEqual(resolveTriadNode("prod", definition));
  expect(resolveTriadNode("unknown", definition)).toBeUndefined();
});

test("any hardcoded Bun version or stable pin in definition is rejected", () => {
  const definition = loadDefinition();
  const pinnedStable = {
    ...definition,
    toolchain: { ...definition.toolchain, bunChannel: "stable" as const, bun: "1.4.5" },
  };
  const problems = driftProblems(undefined, pinnedStable);
  expect(problems.some((problem) => problem.startsWith("toolchain.bunChannel"))).toBe(true);
  expect(problems.some((problem) => problem.startsWith("toolchain.bun:"))).toBe(true);
});

test("shell exports leave $HOME to the shell and keep explicit overrides", () => {
  const text = shellExports(loadDefinition());
  expect(text).toContain(
    'export SHENRON_ARTIFACT_STORE="${SHENRON_ARTIFACT_STORE:-$HOME/.cache/shenron/artifacts}"',
  );
  expect(text).not.toMatch(/SCCACHE|CARGO/);
  expect(text).toContain(
    'export BUN_INSTALL_CACHE_DIR="${BUN_INSTALL_CACHE_DIR:-$HOME/.bun/install/cache}"',
  );
});

test("the activation environment emits systemd units without Docker container keys", () => {
  const text = activationEnv(loadDefinition());
  expect(text).toContain("ACTIVATION_ORDER='site bot'");
  expect(text).toContain("UNIT_SITE='shenron-server.service'");
  expect(text).toContain("UNIT_BOT='shenron-bot.service'");
  expect(text).toContain("HEALTH_SITE='http://127.0.0.1:5011/api/local/health'");
  expect(text).not.toContain("CONTAINER_");
  expect(text).not.toContain("KEEP_IMAGES");
  expect(text).not.toMatch(/postgres|redis|chat|compute|embed/i);
  expect(resolveSystemdUnit("api")).toBe("shenron-api.service");
});

const STABLE = "1.4.5+a7733435c";
const CANARY = "1.4.6-canary.1+6bd9289db";

test("the definition enforces unpinned upstream canary without committing a commit or SHA-256", () => {
  const { toolchain } = loadDefinition();
  expect(toolchain.bunChannel).toBe("canary");
  expect(toolchain.bun).toBeUndefined();
  expect(toolchain.bunRevision).toBeUndefined();
  expect(bunBuildOf(STABLE)).toEqual({ channel: "stable", commit: "a7733435c" });
  expect(bunBuildOf(CANARY)).toEqual({ channel: "canary", commit: "6bd9289db" });
  expect(bunBuildOf("")).toEqual({ channel: "", commit: "" });
});

test("any upstream canary host passes without rejecting newer revisions", () => {
  const definition = loadDefinition();
  expect(hostProblems(definition, { bun: "1.4.6", revision: CANARY })).toEqual([]);
  expect(hostProblems(definition, { bun: "1.5.0", revision: "1.5.0-canary.2+deadbeef99" })).toEqual(
    [],
  );
});

test("a non-canary host against the canary policy reports channel drift", () => {
  const definition = loadDefinition();
  expect(hostProblems(definition, { bun: "1.4.5", revision: STABLE })).toEqual([
    'bun channel: found "stable", wanted canary',
  ]);
});

test("a missing Bun is reported cleanly", () => {
  const definition = loadDefinition();
  const problems = hostProblems(definition, { bun: "", revision: "" });
  expect(problems).toContain("bun: missing executable version");
  expect(problems).toContain('bun channel: found "", wanted canary');
});

test("a canary revision with missing commit hash is rejected", () => {
  const definition = loadDefinition();
  expect(hostProblems(definition, { bun: "1.4.6", revision: "1.4.6-canary.1" })).toEqual([
    'bun revision: found "", expected upstream commit hash',
  ]);
});
