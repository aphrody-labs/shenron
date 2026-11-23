// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  runDragonBallGamesAssets,
  runDragonBallStreamsSync,
  runDragonBallWebCrawl,
} from "../src/dragon-ball/streams-sync";

describe("dragon-ball unified pipelines", () => {
  test("runDragonBallStreamsSync returns clean empty report when DATABASE_URL is absent", async () => {
    const report = await runDragonBallStreamsSync({ databaseUrl: "", series: "DBS_BEERUS" });
    expect(report.schema).toBe("shenron-streams-sync/v1");
    expect(report.series).toBe("DBS_BEERUS");
    expect(report.checkedEpisodes).toBe(0);
    expect(report.notified).toBe(false);
  });

  test("runDragonBallWebCrawl plans web-engine (--from-db --open-web) + build-vfs + rag-sync in dry-run", async () => {
    const result = await runDragonBallWebCrawl({
      discover: ["Dragon Ball Super Beerus"],
      maxPages: 120,
      dryRun: true,
    });
    expect(result.notified).toBe(false);
    expect(result.steps).toHaveLength(3);
    expect(result.steps[0]!.command).toContain("--from-db");
    expect(result.steps[0]!.command).toContain("--open-web");
    expect(result.steps[0]!.command).toContain("--publish");
    expect(result.steps[1]!.command.join(" ")).toContain("build-vfs.ts");
    expect(result.steps[2]!.command.join(" ")).toContain("rag-sync-shenron.ts");
  });

  test("runDragonBallGamesAssets plans nie-dbxv2-re inventory for dbxv2 and dbfz + R2 upload", async () => {
    const result = await runDragonBallGamesAssets({
      steamRoot: "/srv/xbuild/steam",
      outputDir: "/srv/shenron/games-assets",
      dryRun: true,
    });
    expect(result.steps).toHaveLength(3);
    expect(result.steps[0]!.command).toContain("nie-dbxv2-re");
    expect(result.steps[0]!.command).toContain("inventory");
    expect(result.steps[0]!.command).toContain("/srv/xbuild/steam/dbxv2");
    expect(result.steps[1]!.command).toContain("/srv/xbuild/steam/dbfz");
    expect(result.steps[2]!.command[0]).toBe("rclone");
  });
});
