// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Native Rust subdomain 308 consolidation middleware + UI reverse-proxy fallback.
//!
//! - `dragonballfr.com` is canonical for portal, encyclopedia (`/wiki`), and games.
//! - `dbmedia.fun` is the dedicated first-class media origin (TV, episodes, movies, timeline,
//!   gallery, manga, databooks, gifs, music, publications, embeds, lens, assets, catalog, studio video).
//! - Legacy subdomains (`www.`, `wiki.`, `manga.`, `tv.`, `studio.`, `koharu.`, `games.`, `admin.`,
//!   `mcp.`, `www.dbmedia.fun`, `tv.dbmedia.fun`, `manga.dbmedia.fun`, and non-API paths on `api.`)
//!   issue deterministic 308 Permanent Redirects.
//! - Non-API HTML/UI requests (`/`, `/wiki/*`, `/movies`, static UI assets, `/api/auth/*`) are proxied
//!   cleanly to `--site-upstream` when configured: local development only (`just dev-backend` in front of
//!   the apps/site vinext dev server). In production the `shenron-site` Cloudflare Worker serves them.

use axum::{
    body::{Body, to_bytes},
    extract::Request,
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode, Uri, header},
    middleware::Next,
    response::{IntoResponse, Response},
};

use crate::slugs::resolve_series_meta;

pub const CANONICAL_ORIGIN: &str = "https://dragonballfr.com";
pub const MEDIA_ORIGIN: &str = "https://dbmedia.fun";
pub const TV_ORIGIN: &str = MEDIA_ORIGIN;

const PASSTHROUGH_HOSTS: &[&str] = &[
    "dragonballfr.com",
    "dbmedia.fun",
    "cdn.dbmedia.fun",
    "media.dbmedia.fun",
    "dev.dragonballfr.com",
    "localhost",
    "127.0.0.1",
    "::1",
    "[::1]",
    "cdn.dragonballfr.com",
    "origin-cdn.dragonballfr.com",
    "bot.dragonballfr.com",
];

const WIKI_SECTIONS: &[&str] =
    &["/characters", "/sagas", "/techniques", "/transformations", "/games"];

const MEDIA_ROUTE_PREFIXES: &[&str] = &[
    "/tv",
    "/watch",
    "/series",
    "/movies",
    "/films",
    "/episodes",
    "/timeline",
    "/chronologie",
    "/player",
    "/gallery",
    "/galerie",
    "/manga",
    "/databooks",
    "/gifs",
    "/music",
    "/publications",
    "/embed",
    "/lens",
    "/assets",
    "/catalog",
    "/studio/video",
];

/// Normalize `Host` or `X-Forwarded-Host` header to lowercase hostname without port.
#[must_use]
pub fn normalize_request_host(raw: Option<&str>) -> String {
    let Some(raw) = raw else {
        return String::new();
    };
    let first = raw.split(',').next().unwrap_or("").trim().to_ascii_lowercase();
    if first.is_empty() {
        return String::new();
    }
    if first.starts_with('[') {
        return first.find(']').map_or(first.clone(), |end| first[..=end].to_owned());
    }
    first.split(':').next().unwrap_or("").to_owned()
}

fn is_shared_endpoint(pathname: &str) -> bool {
    pathname == "/mcp"
        || pathname.starts_with("/mcp/")
        || pathname == "/arena-ws"
        || pathname.starts_with("/arena-ws/")
        || pathname.starts_with("/api/")
        || pathname.starts_with("/.well-known/")
        || pathname.starts_with("/_next/")
        || pathname.starts_with("/assets/")
        || pathname.starts_with("/vendor/")
        || pathname == "/favicon.ico"
        || pathname == "/robots.txt"
        || pathname == "/sitemap.xml"
        || pathname == "/manifest.webmanifest"
        || pathname == "/sw.js"
        || pathname == "/apple-icon"
        || pathname == "/icon-192.png"
        || pathname == "/icon-512.png"
        || pathname == "/icon-maskable-512.png"
}

fn is_api_host_endpoint(pathname: &str) -> bool {
    is_shared_endpoint(pathname)
        || pathname.starts_with("/v1/")
        || pathname == "/openapi.json"
        || pathname == "/health"
}

fn strip_locale(pathname: &str) -> &str {
    for prefix in ["/fr", "/en", "/ja"] {
        if let Some(rest) = pathname.strip_prefix(prefix) {
            if rest.is_empty() {
                return "/";
            }
            if rest.starts_with('/') {
                return rest;
            }
        }
    }
    pathname
}

fn starts_with_section(pathname: &str, section: &str) -> bool {
    pathname == section || pathname.strip_prefix(section).is_some_and(|rest| rest.starts_with('/'))
}

fn is_media_static_asset(pathname: &str) -> bool {
    pathname.starts_with("/wasm/")
        || pathname.starts_with("/fonts/")
        || pathname.starts_with("/brand/")
}

fn map_wiki_media_section(
    path: &str,
    source_section: &str,
    target_section: &str,
    search: &str,
) -> Option<String> {
    let without_wiki = if path.starts_with("/wiki/") { &path[5..] } else { path };
    if without_wiki == source_section {
        return Some(format!("{MEDIA_ORIGIN}{target_section}{search}"));
    }
    if let Some(rest) = without_wiki.strip_prefix(source_section)
        && let Some(sub) = rest.strip_prefix('/')
    {
        return if sub.is_empty() {
            Some(format!("{MEDIA_ORIGIN}{target_section}{search}"))
        } else {
            Some(format!("{MEDIA_ORIGIN}{target_section}/{sub}{search}"))
        };
    }
    None
}

fn map_wiki_destination(path: &str, search: &str) -> String {
    if matches!(path, "/episodes" | "/episodes/" | "/wiki/episodes" | "/wiki/episodes/") {
        return format!("{MEDIA_ORIGIN}/{search}");
    }
    if let Some(rest) = path
        .strip_prefix("/episodes/series/")
        .or_else(|| path.strip_prefix("/wiki/episodes/series/"))
    {
        return format!("{MEDIA_ORIGIN}/series/{rest}{search}");
    }
    if let Some(rest) =
        path.strip_prefix("/episodes/").or_else(|| path.strip_prefix("/wiki/episodes/"))
    {
        return format!("{MEDIA_ORIGIN}/watch/{rest}{search}");
    }
    if let Some(raw_series) =
        path.strip_prefix("/series/").or_else(|| path.strip_prefix("/wiki/series/"))
    {
        let mut parts = raw_series.splitn(2, '/');
        let head = parts.next().unwrap_or("");
        let rest = parts.next();
        let resolved = resolve_series_meta(head).map_or(head, |m| m.slug);
        return match rest {
            Some(r) if !r.is_empty() => format!("{MEDIA_ORIGIN}/series/{resolved}/{r}{search}"),
            _ => format!("{MEDIA_ORIGIN}/series/{resolved}{search}"),
        };
    }
    for &(source, target) in &[
        ("/chronologie", "/timeline"),
        ("/timeline", "/timeline"),
        ("/films", "/movies"),
        ("/movies", "/movies"),
        ("/galerie", "/gallery"),
        ("/gallery", "/gallery"),
        ("/manga", "/manga"),
        ("/databooks", "/databooks"),
        ("/gifs", "/gifs"),
        ("/music", "/music"),
    ] {
        if let Some(dest) = map_wiki_media_section(path, source, target, search) {
            return dest;
        }
    }
    if path == "/" || path == "/wiki" || path.starts_with("/wiki/") {
        let target = if path == "/" { "/wiki" } else { path };
        return format!("{CANONICAL_ORIGIN}{target}{search}");
    }
    if path == "/personnages" {
        return format!("{CANONICAL_ORIGIN}/wiki/characters{search}");
    }
    if let Some(rest) = path.strip_prefix("/personnages/") {
        return format!("{CANONICAL_ORIGIN}/wiki/characters/{rest}{search}");
    }
    if path == "/sources" {
        return format!("{CANONICAL_ORIGIN}/sources{search}");
    }
    if WIKI_SECTIONS.iter().any(|s| starts_with_section(path, s)) {
        return format!("{CANONICAL_ORIGIN}/wiki{path}{search}");
    }
    format!("{CANONICAL_ORIGIN}/wiki{path}{search}")
}

fn map_prefixed_subdomain(path: &str, prefix: &str) -> String {
    if path == "/" {
        prefix.to_owned()
    } else if starts_with_section(path, prefix) {
        path.to_owned()
    } else {
        format!("{prefix}{path}")
    }
}

fn map_manga_subdomain(clean: &str, search: &str) -> String {
    if clean == "/" {
        format!("{MEDIA_ORIGIN}/manga{search}")
    } else if let Some(rest) = clean.strip_prefix("/wiki/manga")
        && (rest.is_empty() || rest.starts_with('/'))
    {
        format!("{MEDIA_ORIGIN}/manga{rest}{search}")
    } else if starts_with_section(clean, "/manga") {
        format!("{MEDIA_ORIGIN}{clean}{search}")
    } else {
        format!("{MEDIA_ORIGIN}/manga{clean}{search}")
    }
}

fn map_tv_legacy_path(clean: &str) -> String {
    let path = if clean == "/tv" || clean == "/tv/" {
        "/"
    } else if clean.starts_with("/tv/") {
        &clean[3..]
    } else {
        clean
    };

    if matches!(path, "/films" | "/films/") {
        return "/movies".to_owned();
    }
    if let Some(rest) = path.strip_prefix("/films/") {
        return format!("/movies/{rest}");
    }
    if matches!(path, "/chronologie" | "/chronologie/") {
        return "/timeline".to_owned();
    }
    if let Some(rest) = path.strip_prefix("/chronologie/") {
        return format!("/timeline/{rest}");
    }
    if matches!(path, "/galerie" | "/galerie/") {
        return "/gallery".to_owned();
    }
    if let Some(rest) = path.strip_prefix("/galerie/") {
        return format!("/gallery/{rest}");
    }
    if matches!(path, "/episodes" | "/episodes/") {
        return "/".to_owned();
    }
    if let Some(rest) = path.strip_prefix("/episodes/series/") {
        return format!("/series/{rest}");
    }
    if let Some(rest) = path.strip_prefix("/episodes/") {
        return format!("/watch/{rest}");
    }
    path.to_owned()
}

/// Return `true` when `path` is a media route served directly on `dbmedia.fun`.
#[must_use]
pub fn is_media_route(path: &str) -> bool {
    path == "/" || MEDIA_ROUTE_PREFIXES.iter().any(|prefix| starts_with_section(path, prefix))
}

/// Resolve a 308 Permanent Redirect target URL if `headers` + `uri` hit a consolidated subdomain.
#[must_use]
pub fn resolve_subdomain_redirect_location(headers: &HeaderMap, uri: &Uri) -> Option<String> {
    let raw_host = headers
        .get("x-forwarded-host")
        .or_else(|| headers.get(header::HOST))
        .and_then(|v| v.to_str().ok());
    let host = normalize_request_host(raw_host);
    if host.is_empty() || host.ends_with(".dev.dragonballfr.com") {
        return None;
    }

    let pathname = uri.path();
    let search = uri.query().map_or(String::new(), |q| format!("?{q}"));

    if host == "dbmedia.fun" {
        if is_shared_endpoint(pathname) || is_media_static_asset(pathname) {
            return None;
        }
        let clean = strip_locale(pathname);
        if is_media_route(clean) {
            return None;
        }
        return Some(format!("{CANONICAL_ORIGIN}{clean}{search}"));
    }

    if host == "tv.dragonballfr.com" {
        if is_shared_endpoint(pathname) {
            return None;
        }
        let clean = strip_locale(pathname);
        let mapped = map_tv_legacy_path(clean);
        return Some(format!("{MEDIA_ORIGIN}{mapped}{search}"));
    }

    if PASSTHROUGH_HOSTS.contains(&host.as_str()) {
        return None;
    }

    if host == "api.dragonballfr.com" {
        if is_api_host_endpoint(pathname) {
            return None;
        }
        return Some(format!("{CANONICAL_ORIGIN}{pathname}{search}"));
    }

    let is_known_host = matches!(
        host.as_str(),
        "www.dragonballfr.com"
            | "wiki.dragonballfr.com"
            | "manga.dragonballfr.com"
            | "studio.dragonballfr.com"
            | "koharu.dragonballfr.com"
            | "games.dragonballfr.com"
            | "admin.dragonballfr.com"
            | "mcp.dragonballfr.com"
            | "www.dbmedia.fun"
            | "tv.dbmedia.fun"
            | "manga.dbmedia.fun"
    );
    if !is_known_host || is_shared_endpoint(pathname) {
        return None;
    }

    let clean = strip_locale(pathname);
    match host.as_str() {
        "www.dragonballfr.com" => Some(format!("{CANONICAL_ORIGIN}{pathname}{search}")),
        "www.dbmedia.fun" | "tv.dbmedia.fun" => Some(format!("{MEDIA_ORIGIN}{pathname}{search}")),
        "manga.dbmedia.fun" | "manga.dragonballfr.com" => Some(map_manga_subdomain(clean, &search)),
        "wiki.dragonballfr.com" => Some(map_wiki_destination(clean, &search)),
        "studio.dragonballfr.com" | "koharu.dragonballfr.com" => {
            Some(format!("{CANONICAL_ORIGIN}{}{search}", map_prefixed_subdomain(clean, "/studio")))
        },
        "games.dragonballfr.com" => {
            Some(format!("{CANONICAL_ORIGIN}{}{search}", map_prefixed_subdomain(clean, "/games")))
        },
        "admin.dragonballfr.com" => {
            Some(format!("{CANONICAL_ORIGIN}{}{search}", map_prefixed_subdomain(clean, "/admin")))
        },
        "mcp.dragonballfr.com" => {
            let dest = if clean == "/" { "/mcp" } else { clean };
            Some(format!("{CANONICAL_ORIGIN}{dest}{search}"))
        },
        _ => None,
    }
}

/// Axum middleware enforcing canonical 308 subdomain redirects before routing.
pub async fn subdomain_redirect_middleware(req: Request, next: Next) -> Response {
    if let Some(location) = resolve_subdomain_redirect_location(req.headers(), req.uri())
        && let Ok(loc_val) = HeaderValue::from_str(&location)
    {
        return (
            StatusCode::PERMANENT_REDIRECT,
            [
                (header::LOCATION, loc_val),
                (header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=3600")),
                (header::VARY, HeaderValue::from_static("Host, X-Forwarded-Host")),
            ],
        )
            .into_response();
    }
    next.run(req).await
}

const HOP_BY_HOP: &[&str] = &[
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
];

/// Reverse-proxy unmatched UI / Better Auth requests to the pure Bun UI upstream (`apps/site`).
pub async fn proxy_to_site_upstream(
    client: &reqwest::Client,
    upstream_base: &str,
    req: Request,
) -> Response {
    let in_headers = req.headers().clone();
    let raw_path = req.uri().path();
    let query_suffix = req.uri().query().map_or(String::new(), |q| format!("?{q}"));
    // Preserve the raw external path and forward `x-forwarded-host` so Next.js `src/proxy.ts`
    // performs any internal rewrite (`dbmedia.fun` `/` -> `/tv`) itself and keeps SSR
    // and client `usePathname()` identical (preventing React hydration mismatch #418).
    let target = format!("{}{}{}", upstream_base.trim_end_matches('/'), raw_path, query_suffix);
    let method = req.method().clone();

    let body_bytes = match to_bytes(req.into_body(), 32 * 1024 * 1024).await {
        Ok(b) => b,
        Err(err) => {
            return (StatusCode::BAD_REQUEST, format!("request body error: {err}")).into_response();
        },
    };

    let mut out_req = client.request(method, &target);
    for (name, val) in &in_headers {
        let lower = name.as_str().to_ascii_lowercase();
        if HOP_BY_HOP.contains(&lower.as_str()) || lower == "host" {
            continue;
        }
        out_req = out_req.header(name, val);
    }
    if let Some(host) = in_headers.get("x-forwarded-host").or_else(|| in_headers.get(header::HOST))
    {
        out_req = out_req.header("x-forwarded-host", host);
        if !in_headers.contains_key("x-forwarded-proto") {
            let norm = normalize_request_host(host.to_str().ok());
            let proto = if matches!(norm.as_str(), "localhost" | "127.0.0.1" | "::1" | "[::1]") {
                "http"
            } else {
                "https"
            };
            out_req = out_req.header("x-forwarded-proto", proto);
        }
    }
    if !body_bytes.is_empty() {
        out_req = out_req.body(body_bytes);
    }

    match out_req.send().await {
        Ok(upstream) => {
            let status = upstream.status();
            let mut resp_headers = HeaderMap::new();
            for (name, val) in upstream.headers() {
                let lower = name.as_str().to_ascii_lowercase();
                if HOP_BY_HOP.contains(&lower.as_str()) {
                    continue;
                }
                if let Ok(hn) = HeaderName::from_bytes(name.as_str().as_bytes()) {
                    resp_headers.append(hn, val.clone());
                }
            }
            let stream = upstream.bytes_stream();
            let mut resp = Response::new(Body::from_stream(stream));
            *resp.status_mut() = status;
            *resp.headers_mut() = resp_headers;
            resp
        },
        Err(err) => (
            StatusCode::BAD_GATEWAY,
            axum::Json(serde_json::json!({
                "error": "Site UI upstream unreachable",
                "detail": err.to_string(),
                "upstream": upstream_base,
            })),
        )
            .into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn host_headers(host: &'static str) -> HeaderMap {
        let mut h = HeaderMap::new();
        h.insert(header::HOST, HeaderValue::from_static(host));
        h
    }

    #[test]
    fn media_route_matcher_covers_all_dbmedia_paths() {
        for path in [
            "/",
            "/tv",
            "/tv/live",
            "/watch/dbz-001",
            "/series/dragon-ball-z",
            "/movies",
            "/movies/broly",
            "/films/super-hero",
            "/episodes/dbz-001",
            "/timeline",
            "/chronologie",
            "/player",
            "/gallery",
            "/galerie/goku",
            "/manga",
            "/manga/dbs/101",
            "/databooks/daizenshuu-1",
            "/gifs",
            "/music",
            "/publications",
            "/embed/dbz-001",
            "/lens",
            "/assets/frames",
            "/catalog",
            "/studio/video",
            "/studio/video/editor",
        ] {
            assert!(is_media_route(path), "expected media route for {path}");
        }
        for non_media in [
            "/wiki",
            "/wiki/characters/goku",
            "/games",
            "/studio",
            "/studio/audio",
            "/admin",
            "/sources",
        ] {
            assert!(!is_media_route(non_media), "expected non-media route for {non_media}");
        }
    }

    #[test]
    fn dbmedia_serves_media_and_redirects_portal_routes() {
        let h = host_headers("dbmedia.fun");
        for served in [
            "/",
            "/movies",
            "/manga/dbs",
            "/databooks/daizenshuu-1",
            "/gallery/goku",
            "/gifs",
            "/music",
            "/studio/video/project-1",
            "/api/v1/health",
            "/manifest.webmanifest",
            "/sw.js",
            "/wasm/player.wasm",
        ] {
            assert!(
                resolve_subdomain_redirect_location(&h, &served.parse().expect("valid uri"))
                    .is_none(),
                "expected dbmedia.fun to serve {served}"
            );
        }
        assert_eq!(
            resolve_subdomain_redirect_location(
                &h,
                &"/wiki/characters/goku?tab=bio".parse().expect("valid uri")
            )
            .as_deref(),
            Some("https://dragonballfr.com/wiki/characters/goku?tab=bio")
        );
        assert_eq!(
            resolve_subdomain_redirect_location(&h, &"/fr/studio".parse().expect("valid uri"))
                .as_deref(),
            Some("https://dragonballfr.com/studio")
        );

        for cdn_host in ["cdn.dbmedia.fun", "media.dbmedia.fun", "cdn.dragonballfr.com"] {
            let cdn = host_headers(cdn_host);
            assert!(
                resolve_subdomain_redirect_location(
                    &cdn,
                    &"/assets/ext/cover.webp".parse().expect("valid uri")
                )
                .is_none()
            );
        }
    }

    #[test]
    fn dbmedia_alias_subdomains_redirect_in_one_hop() {
        for alias in ["www.dbmedia.fun", "tv.dbmedia.fun"] {
            let h = host_headers(alias);
            assert_eq!(
                resolve_subdomain_redirect_location(
                    &h,
                    &"/movies?lang=fr".parse().expect("valid uri")
                )
                .as_deref(),
                Some("https://dbmedia.fun/movies?lang=fr")
            );
        }

        for manga_host in ["manga.dbmedia.fun", "manga.dragonballfr.com"] {
            let h = host_headers(manga_host);
            assert_eq!(
                resolve_subdomain_redirect_location(&h, &"/".parse().expect("valid uri"))
                    .as_deref(),
                Some("https://dbmedia.fun/manga")
            );
            assert_eq!(
                resolve_subdomain_redirect_location(&h, &"/manga".parse().expect("valid uri"))
                    .as_deref(),
                Some("https://dbmedia.fun/manga")
            );
            assert_eq!(
                resolve_subdomain_redirect_location(
                    &h,
                    &"/manga/dbs/101?p=2".parse().expect("valid uri")
                )
                .as_deref(),
                Some("https://dbmedia.fun/manga/dbs/101?p=2")
            );
            assert_eq!(
                resolve_subdomain_redirect_location(&h, &"/db/vol-1".parse().expect("valid uri"))
                    .as_deref(),
                Some("https://dbmedia.fun/manga/db/vol-1")
            );
            assert_eq!(
                resolve_subdomain_redirect_location(
                    &h,
                    &"/wiki/manga/db".parse().expect("valid uri")
                )
                .as_deref(),
                Some("https://dbmedia.fun/manga/db")
            );
        }
    }

    #[test]
    fn legacy_tv_subdomain_canonicalizes_in_one_hop_to_dbmedia() {
        let h = host_headers("tv.dragonballfr.com");
        assert!(
            resolve_subdomain_redirect_location(
                &h,
                &"/manifest.webmanifest".parse().expect("valid uri")
            )
            .is_none()
        );
        assert!(
            resolve_subdomain_redirect_location(&h, &"/sw.js".parse().expect("valid uri"))
                .is_none()
        );
        assert!(
            resolve_subdomain_redirect_location(&h, &"/api/v1/health".parse().expect("valid uri"))
                .is_none()
        );

        for (input, expected) in [
            ("/", "https://dbmedia.fun/"),
            ("/tv", "https://dbmedia.fun/"),
            ("/tv/movies", "https://dbmedia.fun/movies"),
            ("/tv/films/broly?hd=1", "https://dbmedia.fun/movies/broly?hd=1"),
            ("/films", "https://dbmedia.fun/movies"),
            ("/films/super-hero", "https://dbmedia.fun/movies/super-hero"),
            ("/chronologie", "https://dbmedia.fun/timeline"),
            ("/galerie", "https://dbmedia.fun/gallery"),
            ("/galerie/goku", "https://dbmedia.fun/gallery/goku"),
            ("/episodes", "https://dbmedia.fun/"),
            ("/episodes/series/dbz", "https://dbmedia.fun/series/dbz"),
            ("/episodes/dbz-001", "https://dbmedia.fun/watch/dbz-001"),
            ("/movies", "https://dbmedia.fun/movies"),
        ] {
            assert_eq!(
                resolve_subdomain_redirect_location(&h, &input.parse().expect("valid uri"))
                    .as_deref(),
                Some(expected),
                "tv.dragonballfr.com{input}"
            );
        }
    }

    #[test]
    fn redirects_wiki_media_routes_to_dbmedia_in_one_hop() {
        let h = host_headers("wiki.dragonballfr.com");
        for (input, expected) in [
            ("/episodes", "https://dbmedia.fun/"),
            ("/episodes/dbz-001", "https://dbmedia.fun/watch/dbz-001"),
            ("/episodes/series/dbz", "https://dbmedia.fun/series/dbz"),
            ("/movies", "https://dbmedia.fun/movies"),
            ("/films/broly", "https://dbmedia.fun/movies/broly"),
            ("/timeline", "https://dbmedia.fun/timeline"),
            ("/chronologie", "https://dbmedia.fun/timeline"),
            ("/gallery", "https://dbmedia.fun/gallery"),
            ("/galerie/vegeta", "https://dbmedia.fun/gallery/vegeta"),
            ("/manga", "https://dbmedia.fun/manga"),
            ("/manga/dbs/101", "https://dbmedia.fun/manga/dbs/101"),
            ("/databooks", "https://dbmedia.fun/databooks"),
            ("/databooks/daizenshuu-1", "https://dbmedia.fun/databooks/daizenshuu-1"),
            ("/gifs", "https://dbmedia.fun/gifs"),
            ("/gifs/kamehameha", "https://dbmedia.fun/gifs/kamehameha"),
            ("/music", "https://dbmedia.fun/music"),
            ("/music/cha-la", "https://dbmedia.fun/music/cha-la"),
            ("/personnages/goku", "https://dragonballfr.com/wiki/characters/goku"),
            ("/", "https://dragonballfr.com/wiki"),
        ] {
            assert_eq!(
                resolve_subdomain_redirect_location(&h, &input.parse().expect("valid uri"))
                    .as_deref(),
                Some(expected),
                "wiki.dragonballfr.com{input}"
            );
        }
    }

    #[test]
    fn api_passthrough_and_apex_redirect() {
        let h = host_headers("api.dragonballfr.com");
        assert!(
            resolve_subdomain_redirect_location(&h, &"/api/v1/health".parse().expect("valid uri"))
                .is_none()
        );
        assert_eq!(
            resolve_subdomain_redirect_location(&h, &"/".parse().expect("valid uri")).as_deref(),
            Some("https://dragonballfr.com/")
        );
    }
}
