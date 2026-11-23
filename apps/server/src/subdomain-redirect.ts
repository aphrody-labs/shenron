// SPDX-License-Identifier: Apache-2.0
/**
 * Canonical subdomain consolidation redirects (308 Permanent Redirect) to `https://dragonballfr.com`.
 *
 * Legacy content subdomains (`www.`, `tv.`, `wiki.`, `manga.`, `studio.`, `koharu.`, `games.`,
 * `admin.`, `mcp.`) redirect cleanly to their unified route under the apex origin while preserving
 * query strings and normalizing legacy French slugs. `dragonballfr.com`, `dev.dragonballfr.com`,
 * loopback development hosts, and API/MCP endpoints on `api.dragonballfr.com` pass through.
 */
import { resolveSeriesMeta } from "./api/slugs";

export const CANONICAL_ORIGIN = "https://dragonballfr.com";

const PASSTHROUGH_HOSTS = new Set([
  "dragonballfr.com",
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

function mapTvPath(path: string, search: string): { pathname: string; search: string } {
  if (path === "/" || path === "/tv" || path.startsWith("/tv/")) {
    return { pathname: path === "/" ? "/tv" : path, search };
  }
  if (path.startsWith("/watch/")) {
    return { pathname: `/tv${path}`, search };
  }
  if (path.startsWith("/series/")) {
    return { pathname: `/tv${path}`, search };
  }
  const epMatch = /^\/episodes?\/(.+)$/.exec(path);
  if (epMatch) {
    return { pathname: `/tv/watch/${epMatch[1]}`, search };
  }
  if (path.startsWith("/player/")) {
    return { pathname: `/tv/watch/${path.slice("/player/".length)}`, search };
  }
  if (path === "/films" || path === "/movies") {
    const params = new URLSearchParams(search);
    if (!params.has("tab")) params.set("tab", "movies");
    const serialized = params.toString();
    return { pathname: "/tv", search: serialized ? `?${serialized}` : "" };
  }
  if (path.startsWith("/films/")) {
    return { pathname: `/wiki/movies/${path.slice("/films/".length)}`, search };
  }
  if (path.startsWith("/movies/")) {
    return { pathname: `/wiki${path}`, search };
  }
  return { pathname: `/tv${path}`, search };
}

function mapWikiPath(path: string): string {
  if (path === "/" || path === "/wiki" || path.startsWith("/wiki/")) {
    return path === "/" ? "/wiki" : path;
  }
  if (path === "/personnages") return "/wiki/characters";
  if (path.startsWith("/personnages/")) {
    return `/wiki/characters/${path.slice("/personnages/".length)}`;
  }
  if (path === "/chronologie") return "/wiki/timeline";
  if (path === "/films") return "/wiki/movies";
  if (path.startsWith("/films/")) return `/wiki/movies/${path.slice("/films/".length)}`;
  if (path === "/sources") return "/sources";
  if (path.startsWith("/series/")) {
    const rawSeries = path.slice("/series/".length);
    const [head, ...rest] = rawSeries.split("/");
    const meta = resolveSeriesMeta(head);
    const resolved = meta ? meta.code : head;
    return rest.length > 0
      ? `/wiki/episodes/series/${resolved}/${rest.join("/")}`
      : `/wiki/episodes/series/${resolved}`;
  }
  if (WIKI_SECTIONS.some((section) => startsWithSection(path, section))) {
    return `/wiki${path}`;
  }
  return `/wiki${path}`;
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
    host === "tv.dragonballfr.com" ||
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

  if (host === "tv.dragonballfr.com") {
    const mapped = mapTvPath(cleanPath, search);
    return redirectResponse(`${CANONICAL_ORIGIN}${mapped.pathname}${mapped.search}`);
  }

  if (host === "wiki.dragonballfr.com") {
    return redirectResponse(`${CANONICAL_ORIGIN}${mapWikiPath(cleanPath)}${search}`);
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
    return redirectResponse(`${CANONICAL_ORIGIN}${mapPrefixedSubdomain(cleanPath, "/studio")}${search}`);
  }

  if (host === "games.dragonballfr.com") {
    return redirectResponse(`${CANONICAL_ORIGIN}${mapPrefixedSubdomain(cleanPath, "/games")}${search}`);
  }

  if (host === "admin.dragonballfr.com") {
    return redirectResponse(`${CANONICAL_ORIGIN}${mapPrefixedSubdomain(cleanPath, "/admin")}${search}`);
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
