import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { ADMIN_COOKIE } from "@aphrody/shenron-auth/tokens";
import { resolveVisitor, type Visitor } from "@/lib/proxy-admin";
import { isAdminIp } from "@/lib/admin-ip";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { findEntry, resolveAccess } from "@aphrody/shenron-config/wiki-launch";
import { getMemberRoleIds } from "@/lib/member-roles";
import { SITE_URL, TV_URL } from "@/lib/config";
import { isWorkshopStaffPath } from "@/lib/library";
import { publicLegacyRedirect, staffLegacyRedirect } from "@/lib/legacy-routes";
import migratedInterviewSlugs from "@/data/news/migrated-interview-slugs.json";

const MIGRATED_INTERVIEW_SLUGS = new Set<string>(migratedInterviewSlugs);

import { episodeSeriesSlug, resolveEpisodeSeriesCode } from "@/lib/episode-series-links";

/** Canonical site origin derived from {@link SITE_URL} (single source of truth). */
const CANONICAL_URL = new URL(SITE_URL);
const CANONICAL_HOST = CANONICAL_URL.host;
const CANONICAL_HOSTNAME = CANONICAL_URL.hostname.toLowerCase();
const CANONICAL_ORIGIN = CANONICAL_URL.origin;
/** Canonical media hub origin (`https://dbmedia.fun`, derived from {@link TV_URL}). */
const MEDIA_CANONICAL_URL = new URL(TV_URL);
const MEDIA_HOSTNAME = MEDIA_CANONICAL_URL.hostname.toLowerCase();
const LEGACY_TV_HOSTNAME = `tv.${CANONICAL_HOSTNAME}`;

/** Map a wiki/apex media path (TV, episodes, movies, timeline, gallery, manga, databooks, gifs, music, publications) to `dbmedia.fun`. */
function apexToMediaDomainPath(pathname: string): string | null {
  if (pathname === "/tv" || pathname === "/tv/") return "/";
  if (pathname.startsWith("/tv/")) return pathname.slice("/tv".length);
  if (pathname === "/watch" || pathname === "/watch/") return "/";
  if (pathname.startsWith("/watch/")) return pathname;
  if (
    pathname === "/gallery" ||
    pathname === "/gallery/" ||
    pathname === "/galerie" ||
    pathname === "/galerie/"
  ) {
    return "/gallery";
  }
  if (pathname.startsWith("/gallery/")) {
    return `/gallery/${pathname.slice("/gallery/".length)}`;
  }
  if (pathname.startsWith("/galerie/")) {
    return `/gallery/${pathname.slice("/galerie/".length)}`;
  }
  if (pathname === "/episodes" || pathname === "/episodes/") return "/";
  if (pathname.startsWith("/episodes/")) {
    return `/watch/${pathname.slice("/episodes/".length)}`;
  }
  if (
    pathname === "/movies" ||
    pathname === "/movies/" ||
    pathname === "/films" ||
    pathname === "/films/"
  ) {
    return "/movies";
  }
  if (pathname.startsWith("/movies/")) {
    return `/movies/${pathname.slice("/movies/".length)}`;
  }
  if (pathname.startsWith("/films/")) {
    return `/movies/${pathname.slice("/films/".length)}`;
  }
  if (pathname === "/wiki/episodes" || pathname === "/wiki/episodes/") return "/";
  if (pathname.startsWith("/wiki/episodes/series/")) {
    const rest = pathname.slice("/wiki/episodes/series/".length);
    const [head, ...tail] = rest.split("/");
    const code = resolveEpisodeSeriesCode(head);
    const slug = code ? episodeSeriesSlug(code) : head;
    return tail.length ? `/series/${slug}/${tail.join("/")}` : `/series/${slug}`;
  }
  const epWatchMatch = /^\/wiki\/episodes\/([^/]+)(?:\/watch)?\/?$/.exec(pathname);
  if (epWatchMatch) return `/watch/${epWatchMatch[1]}`;
  if (pathname === "/wiki/movies" || pathname === "/wiki/movies/") return "/movies";
  if (pathname.startsWith("/wiki/movies/")) {
    return `/movies/${pathname.slice("/wiki/movies/".length)}`;
  }
  if (
    pathname === "/wiki/timeline" ||
    pathname === "/wiki/timeline/" ||
    pathname === "/timeline" ||
    pathname === "/timeline/" ||
    pathname === "/chronologie" ||
    pathname === "/chronologie/"
  ) {
    return "/timeline";
  }
  // Manga reader (volumes, chapters, review) — keep `/wiki/manga/interviews` on apex `/wiki/interviews`.
  if (pathname === "/wiki/manga/interviews" || pathname === "/wiki/manga/interviews/") {
    return null;
  }
  if (
    pathname === "/wiki/manga" ||
    pathname === "/wiki/manga/" ||
    pathname === "/manga" ||
    pathname === "/manga/"
  ) {
    return "/manga";
  }
  if (pathname.startsWith("/wiki/manga/")) {
    return `/manga/${pathname.slice("/wiki/manga/".length)}`;
  }
  if (pathname.startsWith("/manga/")) {
    return pathname;
  }
  // Databooks & scan viewer
  if (
    pathname === "/wiki/databooks" ||
    pathname === "/wiki/databooks/" ||
    pathname === "/databooks" ||
    pathname === "/databooks/"
  ) {
    return "/databooks";
  }
  if (pathname.startsWith("/wiki/databooks/")) {
    return `/databooks/${pathname.slice("/wiki/databooks/".length)}`;
  }
  if (pathname.startsWith("/databooks/")) {
    return pathname;
  }
  // GIFs library
  if (
    pathname === "/wiki/gifs" ||
    pathname === "/wiki/gifs/" ||
    pathname === "/gifs" ||
    pathname === "/gifs/"
  ) {
    return "/gifs";
  }
  // Music / OSTs
  if (
    pathname === "/wiki/music" ||
    pathname === "/wiki/music/" ||
    pathname === "/wiki/musiques" ||
    pathname === "/wiki/musiques/" ||
    pathname === "/music" ||
    pathname === "/music/" ||
    pathname === "/musiques" ||
    pathname === "/musiques/"
  ) {
    return "/music";
  }
  // Archived visual publications
  if (pathname.startsWith("/publications/")) {
    return pathname;
  }
  return null;
}

/** Canonicalize legacy TV/media aliases on `dbmedia.fun` or `tv.dragonballfr.com` to a clean `dbmedia.fun` path. */
function canonicalMediaDomainSubpath(path: string): string | null {
  if (
    path === "/tv" ||
    path === "/tv/" ||
    path === "/episodes" ||
    path === "/episodes/" ||
    path === "/watch" ||
    path === "/watch/" ||
    path === "/wiki/episodes" ||
    path === "/wiki/episodes/"
  ) {
    return "/";
  }
  if (path.startsWith("/tv/")) return path.slice("/tv".length);
  if (path === "/films" || path === "/films/" || path === "/wiki/movies" || path === "/wiki/movies/")
    return "/movies";
  if (path.startsWith("/films/")) return `/movies/${path.slice("/films/".length)}`;
  if (path.startsWith("/wiki/movies/")) return `/movies/${path.slice("/wiki/movies/".length)}`;
  if (
    path === "/chronologie" ||
    path === "/chronologie/" ||
    path === "/wiki/timeline" ||
    path === "/wiki/timeline/"
  ) {
    return "/timeline";
  }
  if (path === "/galerie" || path === "/galerie/") return "/gallery";
  if (path.startsWith("/galerie/")) return `/gallery/${path.slice("/galerie/".length)}`;
  if (path.startsWith("/wiki/episodes/series/")) {
    const rest = path.slice("/wiki/episodes/series/".length);
    const [head, ...tail] = rest.split("/");
    const code = resolveEpisodeSeriesCode(head);
    const slug = code ? episodeSeriesSlug(code) : head;
    return tail.length ? `/series/${slug}/${tail.join("/")}` : `/series/${slug}`;
  }
  const wikiEp = /^\/wiki\/episodes\/([^/]+)(?:\/watch)?\/?$/.exec(path);
  if (wikiEp) return `/watch/${wikiEp[1]}`;
  const epMatch = /^\/episodes?\/(.+)$/.exec(path);
  if (epMatch) return `/watch/${epMatch[1]}`;
  if (path.startsWith("/player/")) return `/watch/${path.slice("/player/".length)}`;
  if (path === "/wiki/manga" || path === "/wiki/manga/") return "/manga";
  if (path.startsWith("/wiki/manga/") && !path.startsWith("/wiki/manga/interviews")) {
    return `/manga/${path.slice("/wiki/manga/".length)}`;
  }
  if (path === "/wiki/databooks" || path === "/wiki/databooks/") return "/databooks";
  if (path.startsWith("/wiki/databooks/")) return `/databooks/${path.slice("/wiki/databooks/".length)}`;
  if (path === "/wiki/gifs" || path === "/wiki/gifs/") return "/gifs";
  if (
    path === "/wiki/music" ||
    path === "/wiki/music/" ||
    path === "/wiki/musiques" ||
    path === "/wiki/musiques/" ||
    path === "/musiques" ||
    path === "/musiques/"
  ) {
    return "/music";
  }
  return null;
}

/** Route incoming requests on `dbmedia.fun` directly onto internal App Router media pages. */
function handleMediaDomain(request: NextRequest): NextResponse {
  const origin = request.headers.get("origin");
  if (request.method === "OPTIONS" && origin === CANONICAL_ORIGIN) {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": CANONICAL_ORIGIN,
        "access-control-allow-methods": "GET, HEAD, OPTIONS",
        "access-control-allow-headers":
          request.headers.get("access-control-request-headers") ?? "*",
        "access-control-max-age": "86400",
        vary: "Origin",
      },
    });
  }
  const rawPath = request.nextUrl.pathname;
  const path = rawPath.replace(/^\/(?:fr|en|ja)(?=\/|$)/, "") || "/";

  // Rewrite clean `dbmedia.fun` routes to their internal App Router pages.
  const rewriteTo = (internalPath: string, surface = "media") => {
    const url = request.nextUrl.clone();
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
      url.protocol = "http:";
    }
    url.pathname = internalPath;
    const response = NextResponse.rewrite(url);
    response.headers.set("x-shenron-surface", surface);
    response.headers.set("x-shenron-media-domain", MEDIA_HOSTNAME);
    return response;
  };

  // Serve dedicated `dbmedia.fun` crawler endpoints before the static-file passthrough.
  if (path === "/sitemap.xml") return rewriteTo("/media-sitemap.xml", "media");
  if (path === "/robots.txt") return rewriteTo("/media-robots.txt", "media");
  if (path === "/ads.txt") {
    return new NextResponse(null, {
      status: 404,
      headers: {
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }
  if (path === "/sources/sitemap.xml") {
    return NextResponse.redirect(new URL("/sources/sitemap.xml", CANONICAL_URL), 308);
  }

  // Static files with extensions (including `.webmanifest`, `.xml`, `.txt`, `.js`, images) pass through untouched.
  if (/\.[a-z0-9]{2,12}$/i.test(path)) return NextResponse.next();

  // Canonicalize redundant aliases on `dbmedia.fun` via 1-hop 308.
  const redirectMedia = (destPath: string) => {
    const dest = new URL(destPath, MEDIA_CANONICAL_URL);
    for (const [k, v] of request.nextUrl.searchParams) {
      if (!dest.searchParams.has(k)) dest.searchParams.append(k, v);
    }
    return NextResponse.redirect(dest, 308);
  };

  if (path === "/wiki/manga/interviews" || path === "/wiki/manga/interviews/") {
    const apex = new URL("/wiki/interviews", CANONICAL_URL);
    apex.search = request.nextUrl.search;
    return NextResponse.redirect(apex, 308);
  }

  const canonicalAlias = canonicalMediaDomainSubpath(path);
  if (canonicalAlias && canonicalAlias !== path) {
    return redirectMedia(canonicalAlias);
  }

  // TV, episodes, series, movies, timeline, gallery
  if (path === "/" || path === "/series") return rewriteTo("/tv", "tv");
  if (path.startsWith("/watch/") || path.startsWith("/series/")) return rewriteTo(`/tv${path}`, "tv");
  if (path === "/movies" || path.startsWith("/movies/")) return rewriteTo(`/tv${path}`, "tv");
  if (path === "/timeline" || path.startsWith("/timeline/")) return rewriteTo(`/tv${path}`, "tv");
  if (path === "/gallery" || path.startsWith("/gallery/")) return rewriteTo(`/tv${path}`, "tv");

  // Manga, Databooks, GIFs, Music (internally under `/wiki/*`)
  if (path === "/manga" || path.startsWith("/manga/")) {
    return publicSharedCacheResponse(request, `/wiki${path}`, rewriteTo(`/wiki${path}`));
  }
  if (path === "/databooks" || path.startsWith("/databooks/")) {
    return publicSharedCacheResponse(request, `/wiki${path}`, rewriteTo(`/wiki${path}`));
  }
  if (path === "/gifs" || path.startsWith("/gifs/")) {
    return publicSharedCacheResponse(request, `/wiki${path}`, rewriteTo(`/wiki${path}`));
  }
  if (path === "/music" || path.startsWith("/music/")) {
    return publicSharedCacheResponse(request, `/wiki${path}`, rewriteTo(`/wiki${path}`));
  }

  // Direct-path media surfaces (publications, embeds, lens, video studio, admin-gated assets/catalog)
  if (
    path.startsWith("/publications/") ||
    path.startsWith("/embed/episodes/") ||
    path === "/lens" ||
    path === "/studio/video" ||
    path === "/assets" ||
    path === "/catalog" ||
    path.startsWith("/catalog/")
  ) {
    const response = NextResponse.next();
    response.headers.set("x-shenron-surface", "media");
    response.headers.set("x-shenron-media-domain", MEDIA_HOSTNAME);
    return response;
  }

  // Non-media routes (e.g. `/wiki/characters`, `/games`, `/news`, `/signin`, `/admin`) bounce cleanly to `dragonballfr.com`.
  const apex = new URL(path, CANONICAL_URL);
  apex.search = request.nextUrl.search;
  return NextResponse.redirect(apex, 308);
}

function subdomainConsolidatedPath(
  normalizedHost: string,
  rawPath: string,
): { origin: URL; path: string } | null {
  const path = rawPath.replace(/^\/(?:fr|en|ja)(?=\/|$)/, "") || "/";

  // Consolidate `www.dbmedia.fun`, `tv.dbmedia.fun`, and `manga.dbmedia.fun` onto `dbmedia.fun`.
  if (normalizedHost === `www.${MEDIA_HOSTNAME}` || normalizedHost === `tv.${MEDIA_HOSTNAME}`) {
    const alias = canonicalMediaDomainSubpath(path);
    return { origin: MEDIA_CANONICAL_URL, path: alias ?? path };
  }
  if (normalizedHost === `manga.${MEDIA_HOSTNAME}`) {
    if (path === "/") return { origin: MEDIA_CANONICAL_URL, path: "/manga" };
    if (path === "/manga" || path.startsWith("/manga/")) {
      return { origin: MEDIA_CANONICAL_URL, path };
    }
    if (path === "/wiki/manga" || path.startsWith("/wiki/manga/")) {
      return {
        origin: MEDIA_CANONICAL_URL,
        path: path === "/wiki/manga" ? "/manga" : `/manga/${path.slice("/wiki/manga/".length)}`,
      };
    }
    return { origin: MEDIA_CANONICAL_URL, path: `/manga${path}` };
  }

  // Legacy `tv.dragonballfr.com` -> 1-hop 308 to `dbmedia.fun` (or `dragonballfr.com` for non-media paths).
  if (normalizedHost === LEGACY_TV_HOSTNAME) {
    if (/\.[a-z0-9]{2,12}$/i.test(path)) {
      return { origin: MEDIA_CANONICAL_URL, path: rawPath };
    }
    const alias = canonicalMediaDomainSubpath(path);
    const resolved = alias ?? path;
    if (
      resolved === "/" ||
      resolved === "/series" ||
      resolved.startsWith("/watch/") ||
      resolved.startsWith("/series/") ||
      resolved === "/movies" ||
      resolved.startsWith("/movies/") ||
      resolved === "/timeline" ||
      resolved.startsWith("/timeline/") ||
      resolved === "/gallery" ||
      resolved.startsWith("/gallery/") ||
      resolved === "/manga" ||
      resolved.startsWith("/manga/") ||
      resolved === "/databooks" ||
      resolved.startsWith("/databooks/") ||
      resolved === "/gifs" ||
      resolved === "/music" ||
      resolved.startsWith("/publications/") ||
      resolved.startsWith("/embed/episodes/")
    ) {
      return { origin: MEDIA_CANONICAL_URL, path: resolved };
    }
    return { origin: CANONICAL_URL, path: resolved };
  }

  if (normalizedHost === `www.${CANONICAL_HOSTNAME}`) {
    const mediaTarget = apexToMediaDomainPath(path);
    if (mediaTarget) return { origin: MEDIA_CANONICAL_URL, path: mediaTarget };
    return { origin: CANONICAL_URL, path: rawPath };
  }
  if (normalizedHost === `wiki.${CANONICAL_HOSTNAME}`) {
    if (path === "/chronologie" || path === "/timeline")
      return { origin: MEDIA_CANONICAL_URL, path: "/timeline" };
    if (path === "/galerie" || path === "/gallery")
      return { origin: MEDIA_CANONICAL_URL, path: "/gallery" };
    if (path.startsWith("/galerie/"))
      return { origin: MEDIA_CANONICAL_URL, path: `/gallery/${path.slice("/galerie/".length)}` };
    if (path.startsWith("/gallery/")) return { origin: MEDIA_CANONICAL_URL, path };
    if (path === "/films" || path === "/movies")
      return { origin: MEDIA_CANONICAL_URL, path: "/movies" };
    if (path.startsWith("/films/"))
      return { origin: MEDIA_CANONICAL_URL, path: `/movies/${path.slice("/films/".length)}` };
    if (path.startsWith("/movies/")) return { origin: MEDIA_CANONICAL_URL, path };
    if (path === "/episodes") return { origin: MEDIA_CANONICAL_URL, path: "/" };
    if (path.startsWith("/episodes/"))
      return { origin: MEDIA_CANONICAL_URL, path: `/watch/${path.slice("/episodes/".length)}` };
    if (path.startsWith("/series/")) {
      const rest = path.slice("/series/".length);
      const [head, ...tail] = rest.split("/");
      const code = resolveEpisodeSeriesCode(head);
      const slug = code ? episodeSeriesSlug(code) : head;
      return {
        origin: MEDIA_CANONICAL_URL,
        path: tail.length ? `/series/${slug}/${tail.join("/")}` : `/series/${slug}`,
      };
    }
    if (path === "/manga" || path === "/wiki/manga")
      return { origin: MEDIA_CANONICAL_URL, path: "/manga" };
    if (path.startsWith("/manga/")) return { origin: MEDIA_CANONICAL_URL, path };
    if (path.startsWith("/wiki/manga/") && !path.startsWith("/wiki/manga/interviews"))
      return { origin: MEDIA_CANONICAL_URL, path: `/manga/${path.slice("/wiki/manga/".length)}` };
    if (path === "/databooks" || path === "/wiki/databooks")
      return { origin: MEDIA_CANONICAL_URL, path: "/databooks" };
    if (path.startsWith("/databooks/")) return { origin: MEDIA_CANONICAL_URL, path };
    if (path.startsWith("/wiki/databooks/"))
      return {
        origin: MEDIA_CANONICAL_URL,
        path: `/databooks/${path.slice("/wiki/databooks/".length)}`,
      };
    if (path === "/gifs" || path === "/wiki/gifs")
      return { origin: MEDIA_CANONICAL_URL, path: "/gifs" };
    if (path === "/music" || path === "/musiques" || path === "/wiki/music" || path === "/wiki/musiques")
      return { origin: MEDIA_CANONICAL_URL, path: "/music" };
    if (path === "/" || path === "/wiki" || path.startsWith("/wiki/")) {
      return { origin: CANONICAL_URL, path: path === "/" ? "/wiki" : path };
    }
    if (path === "/personnages") return { origin: CANONICAL_URL, path: "/wiki/characters" };
    if (path.startsWith("/personnages/")) {
      return {
        origin: CANONICAL_URL,
        path: `/wiki/characters/${path.slice("/personnages/".length)}`,
      };
    }
    if (path === "/sources") return { origin: CANONICAL_URL, path: "/sources" };
    return { origin: CANONICAL_URL, path: `/wiki${path}` };
  }
  if (normalizedHost === `manga.${CANONICAL_HOSTNAME}`) {
    if (path === "/") return { origin: MEDIA_CANONICAL_URL, path: "/manga" };
    if (path === "/wiki/manga" || path.startsWith("/wiki/manga/")) {
      return {
        origin: MEDIA_CANONICAL_URL,
        path: path === "/wiki/manga" ? "/manga" : `/manga/${path.slice("/wiki/manga/".length)}`,
      };
    }
    if (path === "/manga" || path.startsWith("/manga/")) {
      return { origin: MEDIA_CANONICAL_URL, path };
    }
    return { origin: MEDIA_CANONICAL_URL, path: `/manga${path}` };
  }
  if (
    normalizedHost === `studio.${CANONICAL_HOSTNAME}` ||
    normalizedHost === `koharu.${CANONICAL_HOSTNAME}`
  ) {
    return {
      origin: CANONICAL_URL,
      path:
        path === "/" || path === "/studio" || path.startsWith("/studio/")
          ? path === "/"
            ? "/studio"
            : path
          : `/studio${path}`,
    };
  }
  if (normalizedHost === `games.${CANONICAL_HOSTNAME}`) {
    return {
      origin: CANONICAL_URL,
      path:
        path === "/" || path === "/games" || path.startsWith("/games/")
          ? path === "/"
            ? "/games"
            : path
          : `/games${path}`,
    };
  }
  if (normalizedHost === `admin.${CANONICAL_HOSTNAME}`) {
    return {
      origin: CANONICAL_URL,
      path:
        path === "/" || path === "/admin" || path.startsWith("/admin/")
          ? path === "/"
            ? "/admin"
            : path
          : `/admin${path}`,
    };
  }
  if (normalizedHost === `mcp.${CANONICAL_HOSTNAME}`) {
    return { origin: CANONICAL_URL, path: path === "/" ? "/mcp" : path };
  }
  return null;
}

// proxy.ts = « middleware » de Next 16 (renommé middleware.ts → proxy.ts).
// Trois rôles : (1) canonicalisation du host vers dragonballfr.com ; (2) gating
// de l'espace /admin et des outils staff de l'atelier (`/workshop`), qu'un `redirect()` de layout ne peut PAS protéger sous
// streaming (cf. le bloc dédié plus bas) ; (3) gating bêta des sections non
// publiques (wiki hors catégories ouvertes, + tierlists), avec exception
// admin/owner. Cf. https://nextjs.org/docs/messages/middleware-to-proxy
//
// Les catégories publiques ne sont PLUS codées en dur : elles viennent de la DB
// (`wiki-launch-config`, singleton WikiLaunch, cache TTL) → bascule live depuis
// /admin/launch. Repli défaut = catégories bêta (episodes/films/manga/chrono).

/**
 * Présence d'identifiants d'authentification (session Better Auth, token admin ou en-tête API).
 */
const SESSION_COOKIE_PREFIX = "better-auth";

function hasAuthCredentials(request: NextRequest): boolean {
  if (request.cookies.has(ADMIN_COOKIE)) return true;
  if (request.headers.has("x-admin-token")) return true;
  if (request.headers.has("authorization")) return true;
  if (request.nextUrl.searchParams.has("admin_token")) return true;
  if (
    request.nextUrl.searchParams.has("token") &&
    (request.nextUrl.pathname.startsWith("/admin") || isStaffPath(request.nextUrl.pathname))
  ) {
    return true;
  }
  return getSessionCookie(request, { cookiePrefix: SESSION_COOKIE_PREFIX }) !== null;
}

/**
 * Pages cachées du public mais accessibles aux administrateurs :
 * Galerie, Assets, Explorer les catalogues, Canon, Sagas, Fil d'actualité.
 */
const ADMIN_ONLY_HIDDEN_PREFIXES: readonly string[] = [
  "/gallery",
  "/galerie",
  "/tv/gallery",
  "/assets",
  "/catalog",
  "/wiki/canon",
  "/wiki/sagas",
  "/wiki/arcs",
  "/wiki/events",
  "/news/feed",
  "/wiki/modifications",
];

function isAdminOnlyHiddenPath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/";
  // Media files under `/assets/*.*` (manga scans, dragonballcn, wiki assets) are public even
  // though the `/assets` catalog explorer page itself is restricted to administrators.
  if (clean.startsWith("/assets/") && /\.[a-z0-9]{2,5}$/i.test(clean)) return false;
  return ADMIN_ONLY_HIDDEN_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

/**
 * Outils staff hors `/admin` : l'atelier (`/workshop/…`), les pages cachées
 * réservées aux admins, et toute ancienne adresse staff (`/atelier/traduction`…),
 * gardée AVANT son 308 pour qu'un anonyme n'apprenne rien.
 */
function isStaffPath(pathname: string): boolean {
  return (
    isAdminOnlyHiddenPath(pathname) ||
    isWorkshopStaffPath(pathname) ||
    staffLegacyRedirect(pathname) !== null
  );
}

const ANONYMOUS: Visitor = { isAdmin: false, authenticated: false, discordId: null };
const ADMIN_BY_IP: Visitor = { isAdmin: true, authenticated: true, discordId: null };

/**
 * Identité du visiteur, résolue **en process** (Node.js runtime du proxy) via
 * `resolveVisitor` : token admin OU session Discord
 * (OWNER_ID/OAUTH_ALLOWED_USERS/roleAdmin) — plus de `fetch("/api/me")` fragile
 * (le self-fetch se faisait droper le Cookie au 301 http→https de nginx →
 * l'admin était redirigé). Fast-path sans cookie d'auth = anonyme (coût zéro).
 * Fail-closed : toute erreur → anonyme (jamais d'exposition par défaut).
 */
async function visitorOf(request: NextRequest): Promise<Visitor> {
  // Poste d'administration (`SHENRON_ADMIN_IPS`) : staff, avec ou sans session.
  const byIp = isAdminIp(request.headers);
  if (!hasAuthCredentials(request)) return byIp ? ADMIN_BY_IP : ANONYMOUS;
  try {
    const visitor = await resolveVisitor(request);
    return byIp && !visitor.isAdmin ? { ...visitor, isAdmin: true, authenticated: true } : visitor;
  } catch {
    return byIp ? ADMIN_BY_IP : ANONYMOUS;
  }
}

/**
 * Cache partagé (CDN) du HTML public. Posé ICI et non dans `next.config.ts`
 * parce que la décision dépend du visiteur : une rubrique en mode « public » est
 * identique pour tous, mais le même chemin est rendu différemment pour le staff
 * (rubriques fermées) et redirige un anonyme vers /coming-soon. Un en-tête
 * statique par chemin laisserait un CDN servir la vue d'un camp à l'autre. On ne
 * pose donc `s-maxage` que pour une requête GET/HEAD anonyme (aucun cookie de
 * session, ni jeton, ni poste d'administration) sur le wiki public ou sur une
 * page statique de la liste {@link STATIC_PUBLIC_PATHS} ; toute autre requête
 * garde l'en-tête de `next.config.ts`.
 */
const WIKI_NO_SHARED_CACHE =
  /^\/wiki\/(?:random|search|contribute|corrections|manga\/review)(?:\/|$)/;

/** Pages de balisage statique, identiques pour tout visiteur anonyme. */
const STATIC_PUBLIC_PATHS: ReadonlySet<string> = new Set([
  "/about",
  "/commands",
  "/license",
  "/privacy",
  "/credits",
]);

function isSharedCacheablePath(pathname: string): boolean {
  if (STATIC_PUBLIC_PATHS.has(pathname)) return true;
  return (
    (pathname === "/wiki" || pathname.startsWith("/wiki/")) && !WIKI_NO_SHARED_CACHE.test(pathname)
  );
}

function publicSharedCacheResponse(
  request: NextRequest,
  pathname: string,
  response: NextResponse = NextResponse.next(),
): NextResponse {
  const method = request.method;
  if (
    (method === "GET" || method === "HEAD") &&
    isSharedCacheablePath(pathname) &&
    !hasAuthCredentials(request) &&
    !isAdminIp(request.headers)
  ) {
    response.headers.set(
      "Cache-Control",
      "public, max-age=0, s-maxage=60, stale-while-revalidate=600",
    );
  }
  return response;
}

/** Rubriques retirées → leur hub (redirections permanentes sans donnée). */
const LEGACY_WIKI_REDIRECTS: Readonly<Record<string, string>> = {
  "/wiki/manga/interviews": "/wiki/interviews",
  "/wiki/contributors": "/wiki/staff",
};

/** 308 vers `target`, la requête d'origine conservée (sans écraser celle de la cible). */
function permanentTo(request: NextRequest, target: string) {
  const url = new URL(target, request.url);
  for (const [key, value] of request.nextUrl.searchParams) {
    if (!url.searchParams.has(key)) url.searchParams.append(key, value);
  }
  return NextResponse.redirect(url, 308);
}

const NOINDEX_ROBOTS_HEADER = "noindex, nofollow";

function isNoindexPrivatePath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return (
    clean === "/admin" ||
    clean.startsWith("/admin/") ||
    clean === "/workshop" ||
    clean.startsWith("/workshop/") ||
    clean === "/dashboard" ||
    clean.startsWith("/dashboard/") ||
    clean === "/account" ||
    clean.startsWith("/account/") ||
    clean === "/coming-soon"
  );
}

function isRscPrefetchRequest(request: NextRequest): boolean {
  return (
    request.headers.has("rsc") ||
    request.headers.has("next-router-prefetch") ||
    request.headers.has("next-router-segment-prefetch") ||
    request.headers.has("x-vinext-rsc-render-mode") ||
    request.nextUrl.searchParams.has("_rsc")
  );
}

export async function proxy(request: NextRequest) {
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "")
    .split(",")[0]!
    .trim();
  const normalizedHost = host.toLowerCase().replace(/:\d+$/, "");
  const isDevHost =
    normalizedHost === `dev.${CANONICAL_HOSTNAME}` ||
    normalizedHost.endsWith(`.dev.${CANONICAL_HOSTNAME}`);
  const { pathname } = request.nextUrl;
  const isRscPrefetch = isRscPrefetchRequest(request);

  const response = await routeProxy(request, { host, normalizedHost, isDevHost, isRscPrefetch });
  if (
    isDevHost ||
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    isNoindexPrivatePath(pathname) ||
    isRscPrefetch
  ) {
    response.headers.set("X-Robots-Tag", NOINDEX_ROBOTS_HEADER);
  }
  return response;
}

async function routeProxy(
  request: NextRequest,
  ctx: { host: string; normalizedHost: string; isDevHost: boolean; isRscPrefetch: boolean },
): Promise<NextResponse> {
  const { host, normalizedHost, isDevHost, isRscPrefetch } = ctx;
  // API handlers enforce their own guards.
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();

  const isLoopback = normalizedHost === "localhost" || normalizedHost === "127.0.0.1";
  const isMediaHost =
    normalizedHost === MEDIA_HOSTNAME || normalizedHost === `tv.dev.${CANONICAL_HOSTNAME}`;

  if (isMediaHost) {
    const mediaCleanPath =
      request.nextUrl.pathname.replace(/^\/(?:fr|en|ja)(?=\/|$)/, "").replace(/\/+$/, "") || "/";
    if (
      mediaCleanPath === "/gallery" ||
      mediaCleanPath.startsWith("/gallery/") ||
      mediaCleanPath === "/galerie" ||
      mediaCleanPath.startsWith("/galerie/") ||
      mediaCleanPath === "/assets" ||
      mediaCleanPath === "/catalog" ||
      mediaCleanPath.startsWith("/catalog/")
    ) {
      const visitor = await visitorOf(request);
      if (!visitor.isAdmin) {
        return NextResponse.redirect(new URL("/", CANONICAL_URL));
      }
    }
    return handleMediaDomain(request);
  }

  const subdomainTarget = subdomainConsolidatedPath(normalizedHost, request.nextUrl.pathname);
  if (subdomainTarget) {
    const dest = new URL(subdomainTarget.path, subdomainTarget.origin);
    for (const [k, v] of request.nextUrl.searchParams) {
      if (!dest.searchParams.has(k)) dest.searchParams.append(k, v);
    }
    return NextResponse.redirect(dest, 308);
  }

  // Redirect to the single canonical domain if the request comes from another host,
  // while still allowing localhost and dev.dragonballfr.com.
  if (host && normalizedHost !== CANONICAL_HOSTNAME && !isDevHost && !isLoopback) {
    const url = request.nextUrl.clone();
    url.host = CANONICAL_HOST;
    url.protocol = "https";
    return NextResponse.redirect(url, 308);
  }

  const { pathname } = request.nextUrl;

  // Apex crawler metadata routes pass straight through to App Router handlers.
  if (pathname === "/sitemap.xml" || pathname === "/robots.txt") {
    return NextResponse.next();
  }

  // Media pages (episodes, movies, chronology, manga, databooks, gifs, music, publications) live on `dbmedia.fun`.
  // Skip cross-origin 308 on Next.js RSC prefetch requests so Chrome does not log CORS errors.
  if (normalizedHost === CANONICAL_HOSTNAME && !isRscPrefetch) {
    const mediaDestPath = apexToMediaDomainPath(pathname);
    if (mediaDestPath) {
      const dest = new URL(mediaDestPath, MEDIA_CANONICAL_URL);
      for (const [k, v] of request.nextUrl.searchParams) {
        if (!dest.searchParams.has(k)) dest.searchParams.append(k, v);
      }
      return NextResponse.redirect(dest, 308);
    }
  }

  // Anciennes rubriques dont la page n'est plus qu'un `permanentRedirect()` de
  // composant. Sous le layout `/wiki` (streaming), ce redirect dégrade en
  // **200 + `<meta http-equiv="refresh">`** — mesuré le 2026-09-23 sur
  // /wiki/cosmologie, /wiki/planetes (308 vers cosmologie puis 200) et
  // /wiki/manga/interviews : une page vide, sans `<h1>`, indexable. Le 308 est
  // donc rendu ICI, avant tout rendu ; les composants restent en défense.
  const legacyTarget = LEGACY_WIKI_REDIRECTS[pathname];
  if (legacyTarget) {
    return NextResponse.redirect(new URL(legacyTarget, request.url), 308);
  }
  if (pathname === "/databooks" || pathname === "/databooks/") {
    return permanentTo(request, "/wiki/databooks");
  }
  if (pathname.startsWith("/databooks/")) {
    return permanentTo(request, `/wiki${pathname}`);
  }

  // Actualités et bulletins WDBN déplacés de /wiki/interviews/<slug> vers /news/<slug>.
  if (pathname.startsWith("/wiki/interviews/")) {
    const interviewSlug = pathname.slice("/wiki/interviews/".length).replace(/\/+$/, "");
    if (interviewSlug && MIGRATED_INTERVIEW_SLUGS.has(interviewSlug)) {
      return permanentTo(request, `/news/${interviewSlug}`);
    }
  }

  // Anciennes adresses publiques en français (`/wiki/personnages`, `/jeux`…) : leur 308
  // part de `redirects()` dans `next.config.ts`, qui passe AVANT le proxy. Cette table
  // est la même (`lib/legacy-routes.ts`) ; elle sert ici de défense si la requête arrive
  // jusqu'au proxy (serveur sans la config de redirection).
  const publicTarget = publicLegacyRedirect(pathname);
  if (publicTarget) return permanentTo(request, publicTarget);

  // Journal / News : l'ancienne pagination `?page=N` est morte. Lire `searchParams`
  // dans une page la rend dynamique sous Next 16 (`no-store`), donc l'index le
  // plus crawlé du site n'était jamais caché — la pagination vit maintenant sous
  // `/news/page/N`, prérendue. La récupération des vieux liens se fait ICI
  // et pas dans `redirects()` de next.config : Next y recopie la query dans la
  // destination, ce qui reboucle à l'infini sur `?page=1`.
  if (
    (pathname === "/news" || pathname === "/actualites") &&
    request.nextUrl.searchParams.has("page")
  ) {
    const raw = request.nextUrl.searchParams.get("page") ?? "1";
    const n = /^[0-9]+$/.test(raw) ? Number(raw) : 1;
    const target = new URL(n >= 2 ? `/news/page/${n}` : "/news", request.url);
    return NextResponse.redirect(target, 308);
  }

  // Espaces membres (`/dashboard`, `/account/billing`) : sans aucun identifiant, 307 vers la
  // connexion AVANT le rendu (un `redirect()` de page dégradait en 200 + `<meta refresh>` sous
  // le streaming). Un cookie présent mais périmé traverse : la page le revérifie.
  if (
    (pathname === "/dashboard" || pathname === "/account/billing") &&
    !hasAuthCredentials(request)
  ) {
    const target = new URL("/signin", request.url);
    target.searchParams.set("callbackURL", pathname);
    return NextResponse.redirect(target, 307);
  }

  // Espace d'administration : arbitré ICI, avant tout rendu.
  //
  // `app/admin/layout.tsx` appelle bien `requireAdmin()`, mais sous Next 16 le
  // layout et ses enfants sont **streamés en parallèle** : le `redirect()` du
  // layout part dans le flux RSC alors que les pages ont déjà été rendues et
  // que leur charge utile est déjà émise. Un anonyme recevait donc un 200 avec
  // les données — mesuré le 2026-08-22 sur la prod : 851 Kio de titres sur
  // /admin/db-universe/databooks, et 470 Kio contenant 7 032 segments de
  // japonais transcrit sur /admin/databooks/19 (aujourd'hui /workshop/databooks/19).
  //
  // C'est la même mécanique que le 308 de `/wiki/dragon-ball`, qui a dû quitter
  // le composant pour `next.config` : sous streaming, une redirection de layout
  // n'empêche pas le rendu de ce qu'elle est censée protéger. Seul le proxy
  // s'exécute avant le rendu.
  //
  // `requireAdmin()` reste en place dans le layout — défense en profondeur, et
  // il couvre les chemins qui n'entrent pas dans le matcher du proxy.
  //
  // Les outils staff de l'atelier (transcription, traduction, relecture) ont quitté
  // `/admin` pour l'espace Bibliothèque (`/workshop`) : ils passent par la même garde.
  // Les anciennes adresses (`/admin/databooks`, `/atelier/traduction`, `/admin/ai`…)
  // répondent un 308, APRÈS la garde (un anonyme ne découvre rien).
  if (pathname === "/admin" || pathname.startsWith("/admin/") || isStaffPath(pathname)) {
    const visitor = await visitorOf(request);
    if (!visitor.isAdmin) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    const moved = staffLegacyRedirect(pathname);
    if (moved) return permanentTo(request, moved);
    return NextResponse.next();
  }

  // Contrôle d'accès par rubrique : chaque catégorie wiki et chaque section du
  // site porte un mode (public / connectés / rôles Discord / staff) piloté depuis
  // /admin/launch. Le code des pages reste intact — seul l'accès est arbitré
  // ici. Le staff traverse tout.
  const entry = findEntry(pathname);
  // `/wiki` EXACTEMENT — le sommaire de l'encyclopédie — est public. Il n'a pas
  // d'entrée au registre (une entrée de préfixe `/wiki` ouvrirait aussi tous
  // ses enfants, y compris les rubriques fermées), et retombait donc sur la
  // règle « hors registre sous /wiki ⇒ fermé » : la page d'accueil du wiki
  // renvoyait tout le monde sur le teaser « En préparation », alors qu'elle ne
  // fait que lister des rubriques dont chacune est déjà gardée par la sienne.
  if (pathname === "/wiki") return publicSharedCacheResponse(request, pathname);
  // Un FICHIER sous /wiki/ n'est pas une rubrique : c'est un asset de
  // `public/wiki/` (poster de scène, vignette de personnage, planche de
  // databook). La règle « hors registre sous /wiki ⇒ fermé » l'attrapait, et
  // `dragonballfr.com/wiki/taopaipai.poster.webp` répondait 307 vers le teaser
  // en PRODUCTION — mesuré, pas supposé. En cascade, `next/image` échouait à
  // charger le poster et le héros de l'accueil tombait sur sa frontière
  // d'erreur un tirage sur deux (les clips de fond sont pioches au hasard).
  //
  // L'extension est le bon discriminant : aucune rubrique du registre n'en
  // porte, et le dernier segment d'une page wiki est un slug (`/wiki/manga`,
  // `/wiki/characters/son-goku`). Les points d'un slug — il n'y en a pas —
  // seraient de toute façon rattrapés par le registre, qui passe avant.
  if (/\.[a-z0-9]{2,5}$/i.test(pathname)) return NextResponse.next();
  const isWiki = pathname.startsWith("/wiki/");

  // Une page WikiPage transversale peut avoir un slug sans rubrique dédiée dans
  // le registre (pages sources, archives et dossiers enrichis). Si elle existe,
  // la route dynamique la résout ; le proxy ne doit pas la masquer derrière le
  // teaser. Les rubriques enregistrées restent soumises à leur règle d'accès.
  if (!entry && isWiki) return NextResponse.next();
  // Hors registre, partout ailleurs la page est publique (accueil, à propos,
  // crédits…).
  if (!entry && !isWiki) return publicSharedCacheResponse(request, pathname);

  const cfg = await getLaunchConfig();
  const rule = entry ? resolveAccess(entry.key, cfg) : ({ mode: "admin", roleIds: [] } as const);

  if (rule.mode === "public") return publicSharedCacheResponse(request, pathname);

  const visitor = await visitorOf(request);
  let allowed = visitor.isAdmin;
  if (!allowed && rule.mode === "members") {
    allowed = visitor.authenticated;
  } else if (!allowed && rule.mode === "roles" && visitor.discordId) {
    const held = await getMemberRoleIds(visitor.discordId);
    allowed = held.some((r) => rule.roleIds.includes(r));
  }

  if (!allowed) {
    // Au lieu de renvoyer silencieusement le visiteur sur la marketing home
    // (aucun contexte, dead-end), on le redirige vers un écran « en préparation »
    // dédié (noindex) qui explique et propose les sections déjà ouvertes. On
    // construit la cible depuis `request.url` (Host nginx = dragonballfr.com) et
    // non `nextUrl.clone()` (host interne localhost:3000 → tentative de proxy
    // externe ECONNREFUSED). Le contenu gated n'est jamais rendu.
    return NextResponse.redirect(
      new URL(`/coming-soon?from=${encodeURIComponent(pathname)}`, request.url),
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/:path*",
    /*
     * Apply proxy on all routes except:
     * - api (selected separately above: unchanged site fast path, narrowed game profile)
     * - _next/static (Next.js static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * `sitemap.xml` and `robots.txt` flow through so `dbmedia.fun` rewrites to dedicated media routes.
     */
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
};
