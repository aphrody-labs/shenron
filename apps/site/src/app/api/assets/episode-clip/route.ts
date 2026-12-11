// SPDX-License-Identifier: Apache-2.0
/**
 * GET /api/assets/episode-clip — Unified on-the-fly episode frame, animated GIF, or
 * HTTP byte-range MP4 video extractor across all 881 Dragon Ball episodes.
 *
 * Query params:
 * - `episode`: numeric episode ID (required)
 * - `kind`: `"frame"` | `"gif"` | `"video"` (default `"frame"`)
 * - `index`, `duration`, `fps`, `width`: forwarded to episode timeline generator for `frame`/`gif`
 * - `Range` header (or `start`/`end` byte query params for `video`)
 */
import { join } from "node:path";
import { dbUniverse } from "@/lib/db-universe";
import { lookupPublicEpisode } from "@/lib/episode-api-read";
import { episodeMp4Source } from "@/lib/episode-playback";
import { createEpisodeTimelineHandler } from "@/lib/episode-video-generation";
import { streamEpisodeVideo } from "@/lib/episode-video-proxy";
import { env } from "@/lib/env";
import { PUBLIC_ASSET_CORS } from "@aphrody/shenron-ui/toriyama-svg/render";

const episodeTimeline = createEpisodeTimelineHandler(
  {},
  env.SHENRON_HOME ? join(env.SHENRON_HOME, "cache", "episode-video") : undefined,
);

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const episodeRaw = url.searchParams.get("episode");
  if (!episodeRaw || !/^[1-9]\d{0,9}$/.test(episodeRaw)) {
    return Response.json(
      { error: "invalid_episode_id" },
      { status: 400, headers: PUBLIC_ASSET_CORS },
    );
  }
  const episodeId = Number(episodeRaw);
  const kind = (url.searchParams.get("kind") ?? "frame").toLowerCase();

  if (kind === "video") {
    const lookup = await lookupPublicEpisode(episodeId);
    if (lookup.status === "unavailable") {
      return Response.json(
        { error: "episode_temporarily_unavailable" },
        { status: 503, headers: { ...PUBLIC_ASSET_CORS, "Cache-Control": "no-store" } },
      );
    }
    const start = url.searchParams.get("start");
    const end = url.searchParams.get("end");
    let effectiveReq = request;
    if (!request.headers.has("range") && start !== null && /^\d+$/.test(start)) {
      const hdrs = new Headers(request.headers);
      hdrs.set("Range", `bytes=${start}-${end && /^\d+$/.test(end) ? end : ""}`);
      effectiveReq = new Request(request.url, { method: request.method, headers: hdrs });
    }
    return streamEpisodeVideo(
      effectiveReq,
      lookup.status === "found" ? (episodeMp4Source(lookup.episode)?.href ?? null) : null,
    );
  }

  try {
    const episode = await dbUniverse.episode(episodeId);
    const res = await episodeTimeline(request, episodeId, episode?.players ?? null);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(PUBLIC_ASSET_CORS)) {
      if (!headers.has(k)) headers.set(k, v);
    }
    return new Response(request.method === "HEAD" ? null : res.body, {
      status: res.status,
      headers,
    });
  } catch {
    return Response.json(
      { error: "generation_failed" },
      { status: 502, headers: { ...PUBLIC_ASSET_CORS, "Cache-Control": "no-store" } },
    );
  }
}

export const HEAD = GET;
