// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  runAutoIndexerCycle,
  startAutoIndexerDaemon,
  wrapWithKiriSandbox,
} from "../src/dragon-ball/auto-indexer";

describe("dragon-ball automated recursive indexer", () => {
  test("wraps offline tasks with kiri run only when kiri image and binary are enabled", () => {
    expect(
      wrapWithKiriSandbox(["nie-dbxv2-re", "inventory", "/data"], {
        sandbox: "none",
        workdir: "/work",
        image: "shenron-re:latest",
        hasKiriBin: true,
      }),
    ).toEqual(["nie-dbxv2-re", "inventory", "/data"]);

    expect(
      wrapWithKiriSandbox(["nie-dbxv2-re", "inventory", "/data"], {
        sandbox: "kiri",
        workdir: "/work",
        image: "shenron-re:latest",
        hasKiriBin: true,
      }),
    ).toEqual([
      "kiri",
      "run",
      "--rm",
      "-w",
      "/work",
      "shenron-re:latest",
      "nie-dbxv2-re",
      "inventory",
      "/data",
    ]);
  });

  test("executes full 6-stage dry-run cycle and runs finite daemon cleanly", async () => {
    const stateFile = join(tmpdir(), `shenron-auto-idx-test-${Date.now()}.json`);
    const report = await runAutoIndexerCycle({
      dryRun: true,
      stages: ["sql", "anime", "films", "games", "web", "cache"],
      stateFile,
      databaseUrl: "",
      redisUrl: "",
    });
    expect(report.schema).toBe("shenron-auto-indexer/v1");
    expect(report.errors).toEqual([]);
    expect(Object.keys(report.stages)).toEqual(["sql", "anime", "films", "games", "web", "cache"]);

    const daemon = await startAutoIndexerDaemon({
      dryRun: true,
      stages: ["sql", "cache"],
      maxCycles: 2,
      intervalMs: 25,
      stateFile,
      databaseUrl: "",
      redisUrl: "",
    });
    expect(daemon.cycles).toBe(2);
    expect(daemon.reports.length).toBe(2);
  });
});
