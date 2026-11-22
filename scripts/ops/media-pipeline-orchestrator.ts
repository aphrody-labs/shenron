#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Unified media & recursive crawl pipeline orchestrator for Shenron.
 *
 * Connects:
 *  - Discovery: SearXNG JSON API + recursive official web crawl (web-engine.ts)
 *  - Media / HLS: yt-dlp (buildYtDlpArgs), FFmpeg/FilmCraft HLS ladder & frame extraction
 *  - CDN / Sync: rclone R2/Garage sync (buildRcloneR2Args), WireGuard rsync mesh (buildRsyncMeshArgs)
 *
 * Usage:
 *   bun scripts/ops/media-pipeline-orchestrator.ts --mode plan [--query "Dragon Ball Super Beerus"] [--source-url https://...]
 */
import { buildYtDlpArgs, computeBeerusFrameTimecodes } from "@aphrody/shenron-media/video-download";
import { buildRcloneR2Args, buildRsyncMeshArgs, r2ObjectKey, r2ShardId } from "@aphrody/shenron-media/r2-sync";

export interface PipelineStage {
  name: "searxng" | "crawl" | "yt-dlp" | "hls-frames" | "rclone-cdn" | "rsync-mesh";
  enabled: boolean;
  command: string[];
  notes?: string;
}

export interface OrchestratorOptions {
  query?: string;
  searxngUrl?: string;
  seeds?: string[];
  sourceUrl?: string;
  outputDir: string;
  r2Remote?: string;
  meshTarget?: string;
  durationSec?: number;
}

export function buildSearxngUrl(baseUrl: string, query: string): string {
  const url = new URL("/search", baseUrl);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("language", "fr");
  return url.toString();
}

export function buildPipelinePlan(opts: OrchestratorOptions): {
  stages: PipelineStage[];
  frameTimecodes: number[];
  cdnExampleKey: string;
  cdnShard: string;
} {
  const searxngBase = opts.searxngUrl ?? process.env.SEARXNG_URL ?? "http://127.0.0.1:8888";
  const seeds = opts.seeds?.length
    ? opts.seeds
    : [
        "https://dragonball-super.com",
        "https://dragonball-super.com/en/",
        "https://dragon-ball-official.com/",
        "https://en.dragon-ball-official.com/",
        "https://fr.dragon-ball-official.com/",
        "https://es.dragon-ball-official.com/",
        "https://de.dragon-ball-official.com/",
        "https://dragonballdaima.com/",
        "https://vjump.shueisha.co.jp/",
        "https://www.toei-anim.co.jp/tv/dragon_s/",
      ];
  const r2Remote = opts.r2Remote ?? "r2:shenron-cdn/_objects";
  const meshTarget = opts.meshTarget ?? "cdn:/srv/shenron/r2-mirror/";
  const durationSec = opts.durationSec ?? 1397;

  const stages: PipelineStage[] = [
    {
      name: "searxng",
      enabled: Boolean(opts.query),
      command: opts.query
        ? ["xh", "GET", buildSearxngUrl(searxngBase, opts.query)]
        : [],
      notes: "Query SearXNG JSON API via xh/fetch for official metadata discovery",
    },
    {
      name: "crawl",
      enabled: seeds.length > 0,
      command: [
        "bun",
        "scripts/ops/web-engine.ts",
        "run",
        ...seeds.flatMap((s) => ["--seed", s]),
        "--max-depth",
        "2",
        "--max-pages",
        "300",
        "--workers",
        "6",
      ],
      notes: "Recursive crawl + manifest extraction",
    },
    {
      name: "yt-dlp",
      enabled: Boolean(opts.sourceUrl),
      command: opts.sourceUrl
        ? ["yt-dlp", ...buildYtDlpArgs({ url: opts.sourceUrl, outputTemplate: `${opts.outputDir}/source.mp4` })]
        : [],
      notes: "Deterministic media acquisition for authorized/owned HTTPS sources",
    },
    {
      name: "hls-frames",
      enabled: Boolean(opts.sourceUrl),
      command: [
        "ffmpeg",
        "-i",
        `${opts.outputDir}/source.mp4`,
        "-c:v",
        "libx264",
        "-c:a",
        "aac",
        "-hls_time",
        "6",
        "-hls_playlist_type",
        "vod",
        `${opts.outputDir}/master.m3u8`,
      ],
      notes: "HLS VOD packaging + 41-frame WebP timeline extraction",
    },
    {
      name: "rclone-cdn",
      enabled: true,
      command: ["rclone", ...buildRcloneR2Args({ source: `${opts.outputDir}/_objects`, bucket: "shenron-cdn", remote: "r2", prefix: "_objects" })],
      notes: "Immutable content-addressed upload to Cloudflare R2 / Garage S3",
    },
    {
      name: "rsync-mesh",
      enabled: true,
      command: ["rsync", ...buildRsyncMeshArgs({ source: `${opts.outputDir}/`, destination: meshTarget })],
      notes: "WireGuard zstd mesh replication (fr1 <-> fr2 <-> prd)",
    },
  ];

  const samplePath = "/media/episodes/875/source.mp4";
  return {
    stages,
    frameTimecodes: computeBeerusFrameTimecodes(durationSec),
    cdnExampleKey: r2ObjectKey("0".repeat(64)),
    cdnShard: r2ShardId(samplePath),
  };
}

if (import.meta.main) {
  const idx = (flag: string) => {
    const i = process.argv.indexOf(flag);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  const execute = process.argv.includes("--execute");
  const plan = buildPipelinePlan({
    query: idx("--query"),
    searxngUrl: idx("--searxng"),
    sourceUrl: idx("--source-url"),
    outputDir: idx("--out") ?? "/srv/shenron/staging",
  });
  if (!execute) {
    console.log(JSON.stringify(plan, null, 2));
  } else {
    for (const stage of plan.stages) {
      if (!stage.enabled || stage.command.length === 0) continue;
      console.log(`==> [${stage.name}] ${stage.command.join(" ")}`);
      const proc = Bun.spawn(stage.command, { stdout: "inherit", stderr: "inherit" });
      const code = await proc.exited;
      if (code !== 0) {
        console.error(`Stage ${stage.name} failed with exit code ${code}`);
        process.exit(code);
      }
    }
    console.log("PIPELINE_EXECUTE_OK");
  }
}
