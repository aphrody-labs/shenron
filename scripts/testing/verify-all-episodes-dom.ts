#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Exhaustive Video Player DOM & Stream Integrity Audit across ALL episodes (live HTTP/dev/prod).
 *
 * Fetches every visible episode from `/api/v1/episodes?limit=1000`, requests each `/watch/:slug`
 * page HTML on the TV surface, verifies the Cinema Player DOM (`#sr-cinema-player`, `#sr-video`,
 * `#sr-iframe-host`, `#sr-player-controls`, `#sr-host-select`, `#sr-ep-select`, `data-sources`,
 * poster image), flags any fictional/raw-YouTube-direct/broken hotlink URLs, and optionally
 * probes `/api/v1/stream/episode/:slug` health across sampled or all episodes.
 *
 * Usage:
 *   bun scripts/testing/verify-all-episodes-dom.ts --base-url http://127.0.0.1:3100 [--probe-streams] [--concurrency 16] [--out var/reports/dom-audit-all-episodes.json]
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";

interface EpisodeSummaryRow {
  id: number;
  canonicalSlug: string;
  series: string;
  numberInSeries: number | null;
  title: string | null;
  playable: boolean;
  image: string | null;
}

interface SourceEntry {
  id: string;
  label: string;
  kind: "direct" | "hls" | "embed" | "official";
  url: string;
  lang: string;
  provider: string;
}

interface EpisodeDomFailure {
  id: number;
  slug: string;
  series: string;
  status: number;
  reasons: string[];
}

function decodeHtmlAttr(raw: string): string {
  return raw
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function isFictionalOrBrokenSource(src: SourceEntry): string | null {
  const lower = src.url.toLowerCase();
  if (
    lower.includes("preview.mp4") ||
    lower.includes("example.com") ||
    lower.includes("example.invalid")
  ) {
    return `fictional_url:${src.url}`;
  }
  if (
    (src.kind === "direct" || src.kind === "hls") &&
    (lower.includes("youtube.com/watch") || lower.includes("youtu.be/"))
  ) {
    return `raw_youtube_direct:${src.url}`;
  }
  return null;
}

export async function auditAllEpisodesDom(options: {
  baseUrl: string;
  hostHeader?: string;
  concurrency?: number;
  probeStreams?: boolean;
  limit?: number;
}) {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const headers: Record<string, string> = options.hostHeader ? { Host: options.hostHeader } : {};

  const allItems: EpisodeSummaryRow[] = [];
  let totalListed = 0;
  for (let offset = 0; offset < 5000; offset += 200) {
    const listRes = await fetch(`${baseUrl}/api/v1/episodes?limit=200&offset=${offset}`, {
      headers,
    });
    if (!listRes.ok) {
      throw new Error(
        `Failed to list episodes from ${baseUrl}/api/v1/episodes: HTTP ${listRes.status}`,
      );
    }
    const listJson = (await listRes.json()) as { items: EpisodeSummaryRow[]; total: number };
    totalListed = listJson.total;
    if (!listJson.items.length) break;
    allItems.push(...listJson.items);
    if (allItems.length >= totalListed || (options.limit && allItems.length >= options.limit))
      break;
  }
  const episodes = options.limit ? allItems.slice(0, options.limit) : allItems;

  let passed = 0;
  let playableEpisodes = 0;
  let hlsOrDirectCount = 0;
  let embedOnlyCount = 0;
  let fallbackPanelCount = 0;
  const failures: EpisodeDomFailure[] = [];

  const queue = [...episodes];
  const workers = Math.max(1, Math.min(32, options.concurrency ?? 16));

  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (queue.length > 0) {
        const ep = queue.shift()!;
        const reasons: string[] = [];
        const watchPath = baseUrl.includes("://tv.")
          ? `/watch/${encodeURIComponent(ep.canonicalSlug)}`
          : `/tv/watch/${encodeURIComponent(ep.canonicalSlug)}`;
        let status = 0;
        try {
          const res = await fetch(`${baseUrl}${watchPath}`, {
            headers,
            signal: AbortSignal.timeout(15_000),
          });
          status = res.status;
          const html = await res.text();
          if (status !== 200) {
            reasons.push(`http_${status}`);
          } else {
            const hasQuickbar =
              html.includes('id="sr-host-select"') && html.includes('id="sr-ep-select"');
            if (!hasQuickbar) reasons.push("missing_quickbar_dom");

            const hasCinemaPlayer = html.includes('id="sr-cinema-player"');
            const hasVideoEl = html.includes('<video id="sr-video"');
            const hasIframeHost = html.includes('id="sr-iframe-host"');
            const hasControls = html.includes('id="sr-player-controls"');
            const hasFallbackStage = html.includes("sr-player-fallback");

            if (
              html.includes("https://dragonball-super.com/img/story/") ||
              html.includes("http://dragonball-super.com/img/story/")
            ) {
              reasons.push("unmirrored_dbs_hotlink_image");
            }
            if (html.includes("/preview.mp4")) {
              reasons.push("fictional_preview_mp4");
            }

            if (hasCinemaPlayer) {
              playableEpisodes++;
              if (!hasVideoEl || !hasIframeHost || !hasControls) {
                reasons.push("incomplete_player_dom_elements");
              }
              const dsMatch = /data-sources="([^"]*)"/.exec(html);
              if (!dsMatch?.[1]) {
                reasons.push("missing_data_sources_attr");
              } else {
                try {
                  const sources = JSON.parse(decodeHtmlAttr(dsMatch[1])) as SourceEntry[];
                  const playable = sources.filter((s) => s.kind !== "official");
                  if (playable.length === 0) reasons.push("empty_playable_sources");
                  for (const src of playable) {
                    const bad = isFictionalOrBrokenSource(src);
                    if (bad) reasons.push(bad);
                  }
                  if (playable.some((s) => s.kind === "direct" || s.kind === "hls"))
                    hlsOrDirectCount++;
                  else embedOnlyCount++;
                } catch {
                  reasons.push("invalid_data_sources_json");
                }
              }
            } else if (hasFallbackStage) {
              fallbackPanelCount++;
            } else {
              reasons.push("missing_cinema_player_and_fallback");
            }

            if (options.probeStreams && hasCinemaPlayer) {
              const sRes = await fetch(
                `${baseUrl}/api/v1/stream/episode/${encodeURIComponent(ep.canonicalSlug)}`,
                {
                  method: "HEAD",
                  headers,
                  signal: AbortSignal.timeout(12_000),
                },
              ).catch(() => null);
              if (!sRes || (sRes.status >= 400 && sRes.status !== 405)) {
                reasons.push(`stream_probe_http_${sRes?.status ?? 0}`);
              }
            }
          }
        } catch (err) {
          reasons.push(`fetch_err:${err instanceof Error ? err.message : String(err)}`);
        }

        if (reasons.length === 0) passed++;
        else
          failures.push({ id: ep.id, slug: ep.canonicalSlug, series: ep.series, status, reasons });
      }
    }),
  );

  return {
    schema: "shenron-episodes-dom-audit/v1",
    baseUrl,
    totalListed,
    checked: episodes.length,
    passed,
    failed: failures.length,
    playableEpisodes,
    hlsOrDirectCount,
    embedOnlyCount,
    fallbackPanelCount,
    failures: failures.slice(0, 50),
  };
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    strict: true,
    options: {
      "base-url": { type: "string", default: "http://127.0.0.1:3000" },
      host: { type: "string" },
      concurrency: { type: "string", default: "16" },
      "probe-streams": { type: "boolean", default: false },
      limit: { type: "string" },
      out: { type: "string", default: "var/reports/dom-audit-all-episodes.json" },
    },
  });
  const report = await auditAllEpisodesDom({
    baseUrl: values["base-url"],
    hostHeader: values.host,
    concurrency: Number(values.concurrency),
    probeStreams: values["probe-streams"],
    limit: values.limit ? Number(values.limit) : undefined,
  });
  const outPath = resolve(process.cwd(), values.out);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(report, null, 2));
  if (report.failed > 0) process.exit(1);
}
