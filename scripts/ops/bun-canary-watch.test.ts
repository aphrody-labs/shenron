// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import {
  classifyCanaryCommit,
  formatCanaryReportMarkdown,
  type CanaryWatchReport,
} from "./bun-canary-watch.ts";

test("classifies Bun upstream commits into Shenron runtime subsystems", () => {
  expect(classifyCanaryCommit("redis: fix lost arguments and add increx() (#49207)")).toEqual({
    subsystem: "redis",
    impactHigh: true,
  });
  expect(classifyCanaryCommit("Bump WebKit: keep array state under --aot (#49486)")).toEqual({
    subsystem: "aot-compiler",
    impactHigh: true,
  });
  expect(classifyCanaryCommit("postgres: name pipelined request turns (#49292)")).toEqual({
    subsystem: "postgres",
    impactHigh: true,
  });
  expect(classifyCanaryCommit("build: LTO on every platform (#49409)")).toEqual({
    subsystem: "security-syscall",
    impactHigh: true,
  });
  expect(classifyCanaryCommit("Add Bun.diff (#49291)")).toEqual({
    subsystem: "diff-utils",
    impactHigh: false,
  });
});

test("formats Markdown changelog summary cleanly", () => {
  const report: CanaryWatchReport = {
    localVersion: "1.4.6",
    localRevision: "1.4.6-canary.1+98eae327f",
    localChannel: "canary",
    localCommit: "98eae327f",
    upstreamHeadSha: "6bd9289db0000000",
    aheadBy: 2,
    highlights: {
      "aot-compiler": 1,
      redis: 1,
      postgres: 0,
      "http-serve": 0,
      bundler: 0,
      "s3-archive": 0,
      sqlite: 0,
      "diff-utils": 0,
      "security-syscall": 0,
      "webkit-rsc": 0,
      runtime: 0,
    },
    commits: [
      {
        sha: "6bd9289db0000000",
        shortSha: "6bd9289db",
        date: "2026-11-23T15:04:13Z",
        subject: "Bump WebKit: keep array state under --aot (#49486)",
        subsystem: "aot-compiler",
        impactHigh: true,
      },
    ],
  };
  const md = formatCanaryReportMarkdown(report);
  expect(md).toContain("1.4.6-canary.1+98eae327f");
  expect(md).toContain("[HIGH] `6bd9289db` (aot-compiler, 2026-11-23)");
});
