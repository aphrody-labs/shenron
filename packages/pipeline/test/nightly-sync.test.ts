// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  decideRollback,
  pythonMediaCommand,
  runNightlySync,
} from "../src/dragon-ball/nightly-sync";

describe("nightly sync", () => {
  test("rolls back only the series that lost playable rows", () => {
    const before = {
      DBZ: { total: 291, playable: 280 },
      FILMS: { total: 28, playable: 20 },
      DB: { total: 153, playable: 100 },
    };
    const after = {
      DBZ: { total: 291, playable: 281 },
      FILMS: { total: 28, playable: 18 },
      DB: { total: 153, playable: 100 },
    };
    expect(decideRollback(before, after)).toEqual(["FILMS"]);
    expect(decideRollback(before, after, 2)).toEqual([]);
  });

  test("a series that vanished from the after snapshot counts as a regression", () => {
    expect(decideRollback({ DBS: { total: 131, playable: 131 } }, {})).toEqual(["DBS"]);
  });

  test("python command comes from the environment or uv", () => {
    expect(pythonMediaCommand({ SHENRON_PYTHON_MEDIA_CMD: "/opt/py/bin/shenron-media" })).toEqual([
      "/opt/py/bin/shenron-media",
    ]);
    expect(pythonMediaCommand({})[0]).toBe("uv");
  });

  test("dry run plans the python, rust and cache steps without touching a database", async () => {
    const report = await runNightlySync({ dryRun: true, env: {} });
    expect(report.status).toBe("planned");
    expect(report.steps.map((s) => s.name)).toEqual([
      "voiranime-sync",
      "fix-episodes",
      "fix-manga",
      "games-inventory (rust nie-dbxv2-re)",
      "cache",
    ]);
    expect(report.steps.every((s) => s.ok)).toBe(true);
  });
});
