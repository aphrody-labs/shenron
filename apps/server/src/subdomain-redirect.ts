// SPDX-License-Identifier: Apache-2.0
/**
 * Canonical subdomain routing & consolidation redirects (308 Permanent Redirect).
 *
 * - `dragonballfr.com` is the canonical origin for the portal, encyclopedia (`/wiki`), manga, and games.
 * - `tv.dragonballfr.com` is the dedicated first-class TV streaming origin for episodes, movies, and chronology.
 * - Legacy content subdomains (`www.`, `wiki.`, `manga.`, `studio.`, `koharu.`, `games.`,
 *   `admin.`, `mcp.`) redirect cleanly to their canonical origin (`dragonballfr.com` or `tv.dragonballfr.com`)
 *   while preserving query strings and normalizing legacy French slugs.
 */
import { resolveSeriesMeta } from "./api/slugs";

export const CANONICAL_ORIGIN = "https://dragonballfr.com";
export const TV_ORIGIN = "https://tv.dragonballfr.com";

const PASSTHROUGH_HOSTS = new Set([
  "dragonballfr.com",
  "tv.dragonballfr.com",
  "dev.dragonballfr.com",
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
  "cdn.dragonballfr.com",
  "origin-cdn.dragonballfr.com",
  "bot.dragonballfr.com",
]);

const WIKI_SECTIONS = [
  "/episodes",
  "/characters",
  "/sagas",
  "/movies",
  "/techniques",
  "/transformations",
  "/databooks",
  "/manga",
  "/games",
  "/timeline",
] as const;

/** Normalize a Host or X-Forwarded-Host header to lowercase hostname without port. */
export function normalizeRequestHost(raw: string | null | undefined): string {
  if (!raw) return "";
  const first = raw.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!first) return "";
  if (first.startsWith("[")) {
    const end = first.indexOf("]");
    return end >= 0 ? first.slice(0, end + 1) : first;
  }
  const colon = first.indexOf(":");
  return colon >= 0 ? first.slice(0, colon) : first;
}

function isSharedEndpoint(pathname: string): boolean {
  return (
    pathname === "/mcp" ||
    pathname.startsWith("/mcp/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/.well-known/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/vendor/") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt"
  );
}

function isApiHostEndpoint(pathname: string): boolean {
  return (
    isSharedEndpoint(pathname) ||
    pathname.startsWith("/v1/") ||
    pathname === "/openapi.json" ||
    pathname === "/health"
  );
}

function stripLocale(pathname: string): string {
  const stripped = pathname.replace(/^\/(?:fr|en|ja)(?=\/|$)/, "");
  return stripped || "/";
}

function startsWithSection(pathname: string, section: string): boolean {
  return pathname === section || pathname.startsWith(`${section}/`);
}

function mapWikiDestination(path: string, search: string): string {
  if (path === "/chronologie" || path === "/timeline" || path === "/wiki/timeline") {
    return `${TV_ORIGIN}/timeline${search}`;
  }
  if (path === "/films" || path === "/movies" || path === "/wiki/movies") {
    return `${TV_ORIGIN}/movies${search}`;
  }
  if (path.startsWith("/films/")) {
    return `${TV_ORIGIN}/movies/${path.slice("/films/".length)}${search}`;
  }
  if (path.startsWith("/movies/")) {
    return `${TV_ORIGIN}/movies/${path.slice("/movies/".length)}${search}`;
  }
  if (path.startsWith("/wiki/movies/")) {
    return `${TV_ORIGIN}/movies/${path.slice("/wiki/movies/".length)}${search}`;
  }
  if (path === "/episodes" || path === "/wiki/episodes") {
    return `${TV_ORIGIN}/${search}`;
  }
  if (path.startsWith("/episodes/series/")) {
    return `${TV_ORIGIN}/series/${path.slice("/episodes/series/".length)}${search}`;
  }
  if (path.startsWith("/episodes/")) {
    return `${TV_ORIGIN}/watch/${path.slice("/episodes/".length)}${search}`;
  }
  if (path.startsWith("/wiki/episodes/series/")) {
    return `${TV_ORIGIN}/series/${path.slice("/wiki/episodes/series/".length)}${search}`;
  }
  if (path.startsWith("/wiki/episodes/")) {
    return `${TV_ORIGIN}/watch/${path.slice("/wiki/episodes/".length)}${search}`;
  }
  if (path.startsWith("/series/")) {
    const rawSeries = path.slice("/series/".length);
    const [head, ...rest] = rawSeries.split("/");
    const meta = resolveSeriesMeta(head);
    const resolved = meta ? meta.slug : head;
    return rest.length > 0
      ? `${TV_ORIGIN}/series/${resolved}/${rest.join("/")}${search}`
      : `${TV_ORIGIN}/series/${resolved}${search}`;
  }

  if (path === "/" || path === "/wiki" || path.startsWith("/wiki/")) {
    return `${CANONICAL_ORIGIN}${path === "/" ? "/wiki" : path}${search}`;
  }
  if (path === "/personnages") return `${CANONICAL_ORIGIN}/wiki/characters${search}`;
  if (path.startsWith("/personnages/")) {
    return `${CANONICAL_ORIGIN}/wiki/characters/${path.slice("/personnages/".length)}${search}`;
  }
  if (path === "/sources") return `${CANONICAL_ORIGIN}/sources${search}`;
  if (WIKI_SECTIONS.some((section) => startsWithSection(path, section))) {
    return `${CANONICAL_ORIGIN}/wiki${path}${search}`;
  }
  return `${CANONICAL_ORIGIN}/wiki${path}${search}`;
}

function mapPrefixedSubdomain(path: string, prefix: string): string {
  if (path === "/") return prefix;
  if (startsWithSection(path, prefix)) return path;
  return `${prefix}${path}`;
}

/**
 * Resolve a 308 Permanent Redirect response if `request` targets a consolidated subdomain,
 * or `null` when the request should be handled locally.
 */
export function resolveSubdomainRedirect(request: Request, url: URL): Response | null {
  const host = normalizeRequestHost(
    request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host,
  );
  if (!host || PASSTHROUGH_HOSTS.has(host) || host.endsWith(".dev.dragonballfr.com")) {
    return null;
  }

  const { pathname, search } = url;

  if (host === "api.dragonballfr.com") {
    if (isApiHostEndpoint(pathname)) return null;
    return redirectResponse(`${CANONICAL_ORIGIN}${pathname}${search}`);
  }

  const isKnownContentHost =
    host === "www.dragonballfr.com" ||
    host === "wiki.dragonballfr.com" ||
    host === "manga.dragonballfr.com" ||
    host === "studio.dragonballfr.com" ||
    host === "koharu.dragonballfr.com" ||
    host === "games.dragonballfr.com" ||
    host === "admin.dragonballfr.com" ||
    host === "mcp.dragonballfr.com";
  if (!isKnownContentHost) return null;

  if (isSharedEndpoint(pathname)) return null;

  const cleanPath = stripLocale(pathname);

  if (host === "www.dragonballfr.com") {
    return redirectResponse(`${CANONICAL_ORIGIN}${pathname}${search}`);
  }

  if (host === "wiki.dragonballfr.com") {
    return redirectResponse(mapWikiDestination(cleanPath, search));
  }

  if (host === "manga.dragonballfr.com") {
    if (cleanPath === "/") return redirectResponse(`${CANONICAL_ORIGIN}/wiki/manga${search}`);
    if (startsWithSection(cleanPath, "/wiki/manga")) {
      return redirectResponse(`${CANONICAL_ORIGIN}${cleanPath}${search}`);
    }
    if (startsWithSection(cleanPath, "/manga")) {
      return redirectResponse(`${CANONICAL_ORIGIN}/wiki${cleanPath}${search}`);
    }
    return redirectResponse(`${CANONICAL_ORIGIN}/wiki/manga${cleanPath}${search}`);
  }

  if (host === "studio.dragonballfr.com" || host === "koharu.dragonballfr.com") {
    return redirectResponse(
      `${CANONICAL_ORIGIN}${mapPrefixedSubdomain(cleanPath, "/studio")}${search}`,
    );
  }

  if (host === "games.dragonballfr.com") {
    return redirectResponse(
      `${CANONICAL_ORIGIN}${mapPrefixedSubdomain(cleanPath, "/games")}${search}`,
    );
  }

  if (host === "admin.dragonballfr.com") {
    return redirectResponse(
      `${CANONICAL_ORIGIN}${mapPrefixedSubdomain(cleanPath, "/admin")}${search}`,
    );
  }

  if (host === "mcp.dragonballfr.com") {
    const dest = cleanPath === "/" ? "/agents" : cleanPath;
    return redirectResponse(`${CANONICAL_ORIGIN}${dest}${search}`);
  }

  return null;
}

function redirectResponse(location: string): Response {
  return new Response(null, {
    status: 308,
    headers: {
      location,
      "cache-control": "public, max-age=3600",
      vary: "Host, X-Forwarded-Host",
    },
  });
}
