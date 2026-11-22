// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { buildPipelinePlan, buildSearxngUrl } from "./media-pipeline-orchestrator";

describe("media-pipeline-orchestrator", () => {
  test("builds SearXNG JSON discovery URL", () => {
    const url = buildSearxngUrl("http://127.0.0.1:8888", "Dragon Ball Super Beerus");
    expect(url).toContain("/search?");
    expect(url).toContain("format=json");
    expect(url).toContain("language=fr");
  });

  test("builds complete 6-stage deterministic pipeline plan", () => {
    const plan = buildPipelinePlan({
      query: "Dragon Ball Super Beerus",
      sourceUrl: "https://cdn.dragonballfr.com/media/episodes/875/source.mp4",
      outputDir: "/srv/shenron/staging",
    });
    expect(plan.stages.map((s) => s.name)).toEqual([
      "searxng",
      "crawl",
      "yt-dlp",
      "hls-frames",
      "rclone-cdn",
      "rsync-mesh",
    ]);
    expect(plan.stages.every((s) => s.enabled && s.command.length > 0)).toBe(true);
    expect(plan.frameTimecodes.length).toBe(41);
    expect(plan.cdnExampleKey).toMatch(/^_objects\/[0-9a-f]{64}$/);
    expect(plan.cdnShard).toMatch(/^[0-9a-f]{2}$/);
  });
});
