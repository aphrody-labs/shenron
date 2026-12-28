// SPDX-License-Identifier: Apache-2.0
import { DEFAULT_PUBLIC_ORIGINS } from "@aphrody/shenron-config/public-urls";
import type { VideoSourceOption } from "@/components/tv/TvPlayer";
import { isShenronEpisodeVideoURL } from "@/lib/episode-video-source";

const FIRST_PARTY_ROOT_HOSTS = Array.from(
  new Set([
    new URL(DEFAULT_PUBLIC_ORIGINS.site).hostname.toLowerCase(),
    "dragonballfr.com",
    "dbmedia.fun",
  ]),
);

const CDN_MEDIA_HOSTS = new Set(["cdn.dbmedia.fun", "cdn.dragonballfr.com"]);

function isCdnMediaHost(hostname: string): boolean {
  return CDN_MEDIA_HOSTS.has(hostname.toLowerCase());
}

/**
 * Only first-party origins (e.g. `cdn.dbmedia.fun`, `cdn.dragonballfr.com`, `api.dragonballfr.com`)
 * serve CORS headers and stable non-IP-bound tokens required by `<video>` / `hls.js`.
 * Third-party scraped HLS/MP4 URLs fail CORS in real browsers and must never be
 * selected as direct `<video>` sources ahead of playable iframe embeds.
 */
export function isFirstPartyDirectMediaUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return FIRST_PARTY_ROOT_HOSTS.some((root) => host === root || host.endsWith(`.${root}`));
}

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
    if (isExpiredMailRuDirectUrl(url)) continue;
    if (!isFirstPartyDirectMediaUrl(url)) continue;
    if (
      isCdnMediaHost(url.hostname) &&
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
    if (isExpiredMailRuDirectUrl(url)) continue;
    if (url.hostname === "crunchyroll.com" || url.hostname.endsWith(".crunchyroll.com")) continue;
    if (
      isCdnMediaHost(url.hostname) &&
      !url.pathname.includes(`/episodes/${ep.id}/`) &&
      !(ep.id === 875 && url.pathname.includes("/episodes/beerus-01/"))
    ) {
      continue;
    }
    const isDirect = isDirectMediaPath(url.pathname);
    if (isDirect && !isFirstPartyDirectMediaUrl(url)) continue;
    const langTag = player.lang?.trim().toUpperCase() || "";
    const rawName = (player.name?.trim() || player.provider?.trim() || `Lecteur ${idx + 1}`)
      .replace(/^\s*(VF|VOSTFR|VOST)\s*[·:\-–]\s*/i, "")
      .replace(/\s*\((VF|VOSTFR|VOST)\)\s*$/i, "")
      .trim();
    const label = [langTag, rawName].filter(Boolean).join(" · ");
    pushUnique({
      id: `player-${idx + 1}`,
      name: label,
      type: isDirect ? "direct" : "iframe",
      url: url.href,
    });
  }

  const hasFirstPartyDirect = results.some((r) => r.id === "shenron-cdn" || r.type === "direct");
  if (options.includeApiFailover && results.length > 0 && !hasFirstPartyDirect) {
    pushUnique({
      id: `api-stream-${ep.id}`,
      name: "Flux de secours (API)",
      type: "direct",
      url: `/api/v1/stream/episode/${ep.id}`,
    });
  }

  return results;
}

interface TvMovieSources {
  id: number;
  video_url?: string | null;
  stream_url?: string | null;
  players?: ReadonlyArray<{
    name?: string;
    provider?: string;
    embedUrl?: string;
    url?: string;
    lang?: string;
  }> | null;
}

/**
 * Unified player sources for a movie/OVA/special so `tv.dragonballfr.com/movies/[slug]`
 * uses the exact same `TvPlayer` as episodes (direct MP4/HLS + VF/VOSTFR iframe providers).
 */
function isExpiredMailRuDirectUrl(url: URL): boolean {
  return /(^|\.)my\.mail\.ru$/i.test(url.hostname) && /^\/v\//i.test(url.pathname);
}

export interface PreferredTvSource {
  readonly name: string;
  readonly host: string;
  readonly lang: string | null;
  readonly type: VideoSourceOption["type"];
}

function extractLangPrefix(name: string): string | null {
  const m = /^\s*(VF|VOSTFR|VOST)\b/i.exec(name);
  return m ? m[1]!.toUpperCase() : null;
}

function extractHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function extractSourcePreference(src: VideoSourceOption): PreferredTvSource {
  return {
    name: src.name.trim(),
    host: extractHost(src.url),
    lang: extractLangPrefix(src.name),
    type: src.type,
  };
}

/** Pick the best matching source index for the next episode/movie based on the user's saved preference. */
export function pickPreferredSourceIndex(
  sources: readonly VideoSourceOption[],
  pref: PreferredTvSource | null | undefined,
): number {
  if (!pref || sources.length === 0) return 0;
  const exact = sources.findIndex((s) => s.name.trim().toLowerCase() === pref.name.toLowerCase());
  if (exact >= 0) return exact;
  if (pref.lang && pref.host) {
    const langHost = sources.findIndex(
      (s) => extractLangPrefix(s.name) === pref.lang && extractHost(s.url) === pref.host,
    );
    if (langHost >= 0) return langHost;
  }
  if (pref.host) {
    const sameHost = sources.findIndex((s) => extractHost(s.url) === pref.host);
    if (sameHost >= 0) return sameHost;
  }
  if (pref.lang) {
    const sameLang = sources.findIndex((s) => extractLangPrefix(s.name) === pref.lang);
    if (sameLang >= 0) return sameLang;
  }
  return 0;
}

export function tvSourcesForMovie(movie: TvMovieSources): VideoSourceOption[] {
  const results: VideoSourceOption[] = [];
  const seen = new Set<string>();

  const pushUnique = (opt: VideoSourceOption) => {
    if (seen.has(opt.url)) return;
    seen.add(opt.url);
    results.push(opt);
  };

  for (const direct of [movie.video_url, movie.stream_url]) {
    const raw = direct?.trim();
    if (!raw || !URL.canParse(raw)) continue;
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) continue;
    if (isExpiredMailRuDirectUrl(url)) continue;
    if (!isFirstPartyDirectMediaUrl(url)) continue;
    if (isDirectMediaPath(url.pathname)) {
      pushUnique({
        id: `movie-direct-${results.length + 1}`,
        name: url.pathname.endsWith(".m3u8") ? "Flux HLS" : "Flux Direct HD",
        type: "direct",
        url: url.href,
        quality: "HD",
      });
    }
  }

  for (const [idx, player] of (movie.players ?? []).entries()) {
    const raw = (player.embedUrl ?? player.url)?.trim();
    if (!raw || !URL.canParse(raw)) continue;
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) continue;
    if (isExpiredMailRuDirectUrl(url)) continue;
    const isDirect = isDirectMediaPath(url.pathname);
    if (isDirect && !isFirstPartyDirectMediaUrl(url)) continue;
    const rawName = (
      player.name?.trim() ||
      player.provider?.trim() ||
      `Lecteur ${idx + 1}`
    ).replace(/^\s*(VF|VOSTFR|VOST)\s*·\s*/i, "");
    const label = [player.lang?.toUpperCase(), rawName].filter(Boolean).join(" · ");
    pushUnique({
      id: `movie-player-${idx + 1}`,
      name: label,
      type: isDirect ? "direct" : "iframe",
      url: url.href,
    });
  }

  return results;
}
