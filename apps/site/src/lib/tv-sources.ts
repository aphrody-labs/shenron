// SPDX-License-Identifier: Apache-2.0
import type { VideoSourceOption } from "@/components/tv/TvPlayer";
import { isShenronEpisodeVideoURL } from "@/lib/episode-video-source";

interface TvEpisodeSources {
  id: number;
  video_url: string | null;
  stream_url: string | null;
  players?: ReadonlyArray<{
    name?: string;
    provider?: string;
    embedUrl?: string;
    lang?: string;
  }> | null;
}

function isDirectMediaPath(pathname: string): boolean {
  return /\.(?:mp4|m3u8|webm)$/i.test(pathname);
}

/**
 * Player sources for an episode: prioritizes Shenron CDN direct media,
 * then direct HTTPS streams (HLS/MP4) and playable iframe providers stored in DB.
 */
export function tvSourcesForEpisode(
  ep: TvEpisodeSources,
  options: { includeApiFailover?: boolean } = {},
): VideoSourceOption[] {
  const results: VideoSourceOption[] = [];
  const seen = new Set<string>();

  const pushUnique = (opt: VideoSourceOption) => {
    if (seen.has(opt.url)) return;
    seen.add(opt.url);
    results.push(opt);
  };

  const candidates = [ep.video_url, ep.stream_url, ...(ep.players ?? []).map((p) => p.embedUrl)];
  for (const candidate of candidates) {
    if (!candidate || !URL.canParse(candidate)) continue;
    const url = new URL(candidate);
    if (
      isShenronEpisodeVideoURL(url) &&
      (url.pathname.includes(`/episodes/${ep.id}/`) ||
        (ep.id === 875 && url.pathname.includes("/episodes/beerus-01/")))
    ) {
      pushUnique({
        id: "shenron-cdn",
        name: "Shenron CDN",
        type: "direct",
        url: url.href,
      });
    }
  }

  for (const direct of [ep.video_url, ep.stream_url]) {
    if (!direct || !URL.canParse(direct)) continue;
    const url = new URL(direct);
    if (url.protocol !== "https:" || url.username || url.password) continue;
    if (
      url.hostname === "cdn.dragonballfr.com" &&
      !url.pathname.includes(`/episodes/${ep.id}/`) &&
      !(ep.id === 875 && url.pathname.includes("/episodes/beerus-01/"))
    ) {
      continue;
    }
    if (isDirectMediaPath(url.pathname)) {
      pushUnique({
        id: `direct-${results.length + 1}`,
        name: url.pathname.endsWith(".m3u8") ? "Flux HLS" : "Flux Direct",
        type: "direct",
        url: url.href,
      });
    }
  }

  for (const [idx, player] of (ep.players ?? []).entries()) {
    const raw = player.embedUrl?.trim();
    if (!raw || !URL.canParse(raw)) continue;
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) continue;
    if (url.hostname === "crunchyroll.com" || url.hostname.endsWith(".crunchyroll.com")) continue;
    if (
      url.hostname === "cdn.dragonballfr.com" &&
      !url.pathname.includes(`/episodes/${ep.id}/`) &&
      !(ep.id === 875 && url.pathname.includes("/episodes/beerus-01/"))
    ) {
      continue;
    }
    const rawName = (
      player.name?.trim() ||
      player.provider?.trim() ||
      `Lecteur ${idx + 1}`
    ).replace(/^\s*(VF|VOSTFR|VOST)\s*·\s*/i, "");
    const label = [player.lang?.toUpperCase(), rawName].filter(Boolean).join(" · ");
    pushUnique({
      id: `player-${idx + 1}`,
      name: label,
      type: isDirectMediaPath(url.pathname) ? "direct" : "iframe",
      url: url.href,
    });
  }

  if (options.includeApiFailover && results.length > 0) {
    pushUnique({
      id: `api-stream-${ep.id}`,
      name: "Flux de secours (API)",
      type: "direct",
      url: `/api/v1/stream/episode/${ep.id}`,
    });
  }

  return results;
}
