// SPDX-License-Identifier: Apache-2.0
/**
 * Subdomain detection and canonical cross-subdomain URL builders for:
 *   - `dragonballfr.com`       (Portal Hub)
 *   - `tv.dragonballfr.com`    (YouTube Watch + Crunchyroll Discover)
 *   - `wiki.dragonballfr.com`  (Dragon Ball Encyclopedia)
 *   - `games.dragonballfr.com` (Native WebGPU / WASM / Steam Games Hub)
 *   - `admin.dragonballfr.com` (Runtime Telemetry & Operations)
 *
 * When accessed on localhost / 127.0.0.1 during development or tests, falls back cleanly
 * to path-prefixed routes (`/tv`, `/wiki`, `/games`, `/admin`) with zero DNS requirements.
 */
import { seriesSlugFromCode } from "../api/slugs";
import { type Locale, localizedHref } from "./i18n";

export type SurfaceKind = "portal" | "tv" | "wiki" | "manga" | "games" | "admin";

export interface SurfaceContext {
  surface: SurfaceKind;
  host: string;
  isProdDomain: boolean;
  isDevDomain: boolean;
  locale: Locale;
  origin: string;
  portalUrl(path?: string): string;
  tvUrl(path?: string): string;
  wikiUrl(path?: string): string;
  mangaUrl(path?: string): string;
  gamesUrl(path?: string): string;
  adminUrl(path?: string): string;
  watchEpisodeUrl(slug: string): string;
  watchMovieUrl(slug: string): string;
  tvSeriesUrl(seriesCodeOrSlug: string): string;
  wikiSeriesUrl(seriesCodeOrSlug: string): string;
  wikiEpisodeUrl(slug: string): string;
  wikiMovieUrl(slug: string): string;
  wikiCharacterUrl(slug: string): string;
  wikiSagaUrl(slug: string): string;
  gameDetailUrl(slug: string): string;
  searchUrl(query?: string): string;
}

const APEX_DOMAIN = "dragonballfr.com";

export function extractRequestHost(request: Request, url: URL): string {
  const raw =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    url.host ??
    "";
  return raw.split(",")[0]?.trim().split(":")[0]?.toLowerCase() ?? "";
}

export function detectSurfaceFromHost(host: string): {
  surface: SurfaceKind;
  isProdDomain: boolean;
  isDevDomain: boolean;
} {
  if (host === `tv.${APEX_DOMAIN}`) return { surface: "tv", isProdDomain: true, isDevDomain: false };
  if (host === `wiki.${APEX_DOMAIN}`) return { surface: "wiki", isProdDomain: true, isDevDomain: false };
  if (host === `manga.${APEX_DOMAIN}` || host === `studio.${APEX_DOMAIN}` || host === `koharu.${APEX_DOMAIN}`) {
    return { surface: "manga", isProdDomain: true, isDevDomain: false };
  }
  if (host === `games.${APEX_DOMAIN}`) return { surface: "games", isProdDomain: true, isDevDomain: false };
  if (host === `admin.${APEX_DOMAIN}`) return { surface: "admin", isProdDomain: true, isDevDomain: false };
  if (host === APEX_DOMAIN || host === `www.${APEX_DOMAIN}`) {
    return { surface: "portal", isProdDomain: true, isDevDomain: false };
  }
  const devSuffix = `.dev.${APEX_DOMAIN}`;
  if (host === `dev.${APEX_DOMAIN}` || host.endsWith(devSuffix)) {
    const sub = host === `dev.${APEX_DOMAIN}` ? "" : host.slice(0, -devSuffix.length).split(".").pop() ?? "";
    const surface: SurfaceKind =
      sub === "tv" || sub === "wiki" || sub === "manga" || sub === "studio" || sub === "games" || sub === "admin"
        ? sub === "studio"
          ? "manga"
          : sub
        : "portal";
    return { surface, isProdDomain: false, isDevDomain: true };
  }
  return { surface: "portal", isProdDomain: false, isDevDomain: false };
}

function surfaceOrigin(surface: SurfaceKind, isProdDomain: boolean, fallbackOrigin: string): string {
  if (!isProdDomain) return fallbackOrigin;
  if (surface === "portal") return `https://${APEX_DOMAIN}`;
  return `https://${surface}.${APEX_DOMAIN}`;
}

export function createSurfaceContext(
  request: Request,
  url: URL,
  locale: Locale,
  fallbackPublicOrigin: string,
): SurfaceContext {
  const host = extractRequestHost(request, url);
  const { surface, isProdDomain, isDevDomain } = detectSurfaceFromHost(host);
  const runtimeOrigin = isDevDomain && host ? `https://${host}` : fallbackPublicOrigin;
  const origin = surfaceOrigin(surface, isProdDomain, runtimeOrigin);

  const buildUrl = (target: SurfaceKind, path = "/"): string => {
    const clean = path.startsWith("/") ? path : `/${path}`;
    if (isProdDomain) {
      const targetOrigin = surfaceOrigin(target, true, runtimeOrigin);
      const localized = localizedHref(locale, clean);
      return target === surface ? localized : `${targetOrigin}${localized}`;
    }
    if (target === "portal") return localizedHref(locale, clean);
    const prefix = `/${target}`;
    const combined = clean === "/" ? prefix : `${prefix}${clean}`;
    return localizedHref(locale, combined);
  };

  return {
    surface,
    host,
    isProdDomain,
    isDevDomain,
    locale,
    origin,
    portalUrl: (path = "/") => buildUrl("portal", path),
    tvUrl: (path = "/") => buildUrl("tv", path),
    wikiUrl: (path = "/") => buildUrl("wiki", path),
    mangaUrl: (path = "/") => buildUrl("manga", path),
    gamesUrl: (path = "/") => buildUrl("games", path),
    adminUrl: (path = "/") => buildUrl("admin", path),
    watchEpisodeUrl: (slug) => buildUrl("tv", `/watch/${encodeURIComponent(slug)}`),
    watchMovieUrl: (slug) => buildUrl("tv", `/films/${encodeURIComponent(slug)}`),
    tvSeriesUrl: (codeOrSlug) =>
      buildUrl("tv", `/series/${encodeURIComponent(seriesSlugFromCode(codeOrSlug))}`),
    wikiSeriesUrl: (codeOrSlug) =>
      buildUrl("wiki", `/series/${encodeURIComponent(seriesSlugFromCode(codeOrSlug))}`),
    wikiEpisodeUrl: (slug) => buildUrl("wiki", `/episodes/${encodeURIComponent(slug)}`),
    wikiMovieUrl: (slug) => buildUrl("wiki", `/films/${encodeURIComponent(slug)}`),
    wikiCharacterUrl: (slug) => buildUrl("wiki", `/personnages/${encodeURIComponent(slug)}`),
    wikiSagaUrl: (slug) => buildUrl("wiki", `/sagas/${encodeURIComponent(slug)}`),
    gameDetailUrl: (slug) => buildUrl("games", `/${encodeURIComponent(slug)}`),
    searchUrl: (query) => {
      const base = buildUrl(surface === "tv" ? "tv" : surface === "wiki" ? "wiki" : "portal", "/search");
      return query ? `${base}?q=${encodeURIComponent(query)}` : base;
    },
  };
}
