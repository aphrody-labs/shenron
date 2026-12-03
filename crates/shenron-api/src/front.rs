// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Native Rust subdomain 308 consolidation middleware + UI reverse-proxy fallback.
//!
//! - `dragonballfr.com` is canonical for portal, encyclopedia (`/wiki`), manga, and games.
//! - `tv.dragonballfr.com` is the dedicated first-class TV streaming origin (episodes, movies, timeline).
//! - Legacy subdomains (`www.`, `wiki.`, `manga.`, `studio.`, `koharu.`, `games.`, `admin.`, `mcp.`,
//!   and non-API paths on `api.`) issue deterministic 308 Permanent Redirects.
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
pub const TV_ORIGIN: &str = "https://tv.dragonballfr.com";

const PASSTHROUGH_HOSTS: &[&str] = &[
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
];

const WIKI_SECTIONS: &[&str] = &[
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

fn map_wiki_destination(path: &str, search: &str) -> String {
    if matches!(path, "/chronologie" | "/timeline" | "/wiki/timeline") {
        return format!("{TV_ORIGIN}/timeline{search}");
    }
    if matches!(path, "/films" | "/movies" | "/wiki/movies") {
        return format!("{TV_ORIGIN}/movies{search}");
    }
    if let Some(rest) = path.strip_prefix("/films/") {
        return format!("{TV_ORIGIN}/movies/{rest}{search}");
    }
    if let Some(rest) = path.strip_prefix("/movies/") {
        return format!("{TV_ORIGIN}/movies/{rest}{search}");
    }
    if let Some(rest) = path.strip_prefix("/wiki/movies/") {
        return format!("{TV_ORIGIN}/movies/{rest}{search}");
    }
    if matches!(path, "/episodes" | "/wiki/episodes") {
        return format!("{TV_ORIGIN}/{search}");
    }
    if let Some(rest) = path.strip_prefix("/episodes/series/") {
        return format!("{TV_ORIGIN}/series/{rest}{search}");
    }
    if let Some(rest) = path.strip_prefix("/episodes/") {
        return format!("{TV_ORIGIN}/watch/{rest}{search}");
    }
    if let Some(rest) = path.strip_prefix("/wiki/episodes/series/") {
        return format!("{TV_ORIGIN}/series/{rest}{search}");
    }
    if let Some(rest) = path.strip_prefix("/wiki/episodes/") {
        return format!("{TV_ORIGIN}/watch/{rest}{search}");
    }
    if let Some(raw_series) = path.strip_prefix("/series/") {
        let mut parts = raw_series.splitn(2, '/');
        let head = parts.next().unwrap_or("");
        let rest = parts.next();
        let resolved = resolve_series_meta(head).map_or(head, |m| m.slug);
        return match rest {
            Some(r) if !r.is_empty() => format!("{TV_ORIGIN}/series/{resolved}/{r}{search}"),
            _ => format!("{TV_ORIGIN}/series/{resolved}{search}"),
        };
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

fn is_tv_route(clean: &str) -> bool {
    clean == "/"
        || starts_with_section(clean, "/tv")
        || starts_with_section(clean, "/watch")
        || starts_with_section(clean, "/series")
        || starts_with_section(clean, "/movies")
        || starts_with_section(clean, "/films")
        || starts_with_section(clean, "/episodes")
        || starts_with_section(clean, "/timeline")
        || starts_with_section(clean, "/chronologie")
        || starts_with_section(clean, "/player")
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

    if host == "tv.dragonballfr.com" {
        if is_shared_endpoint(pathname)
            || pathname.starts_with("/wasm/")
            || pathname.starts_with("/fonts/")
            || pathname.starts_with("/brand/")
        {
            return None;
        }
        let clean = strip_locale(pathname);
        if is_tv_route(clean) {
            return None;
        }
        return Some(format!("{CANONICAL_ORIGIN}{clean}{search}"));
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
    );
    if !is_known_host || is_shared_endpoint(pathname) {
        return None;
    }

    let clean = strip_locale(pathname);
    match host.as_str() {
        "www.dragonballfr.com" => Some(format!("{CANONICAL_ORIGIN}{pathname}{search}")),
        "wiki.dragonballfr.com" => Some(map_wiki_destination(clean, &search)),
        "manga.dragonballfr.com" => {
            if clean == "/" {
                Some(format!("{CANONICAL_ORIGIN}/wiki/manga{search}"))
            } else if starts_with_section(clean, "/wiki/manga") {
                Some(format!("{CANONICAL_ORIGIN}{clean}{search}"))
            } else if starts_with_section(clean, "/manga") {
                Some(format!("{CANONICAL_ORIGIN}/wiki{clean}{search}"))
            } else {
                Some(format!("{CANONICAL_ORIGIN}/wiki/manga{clean}{search}"))
            }
        },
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
    // performs any internal rewrite (`tv.dragonballfr.com` `/` -> `/tv`) itself and keeps SSR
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

    #[test]
    fn redirects_wiki_episodes_movies_timeline_to_tv_subdomain() {
        let mut h = HeaderMap::new();
        h.insert(header::HOST, HeaderValue::from_static("wiki.dragonballfr.com"));
        assert_eq!(
            resolve_subdomain_redirect_location(&h, &"/episodes".parse().unwrap()).as_deref(),
            Some("https://tv.dragonballfr.com/")
        );
        assert_eq!(
            resolve_subdomain_redirect_location(&h, &"/movies".parse().unwrap()).as_deref(),
            Some("https://tv.dragonballfr.com/movies")
        );
        assert_eq!(
            resolve_subdomain_redirect_location(&h, &"/timeline".parse().unwrap()).as_deref(),
            Some("https://tv.dragonballfr.com/timeline")
        );
        assert_eq!(
            resolve_subdomain_redirect_location(&h, &"/personnages/goku".parse().unwrap())
                .as_deref(),
            Some("https://dragonballfr.com/wiki/characters/goku")
        );
    }

    #[test]
    fn api_and_tv_passthrough_cleanly() {
        let mut h = HeaderMap::new();
        h.insert(header::HOST, HeaderValue::from_static("api.dragonballfr.com"));
        assert!(
            resolve_subdomain_redirect_location(&h, &"/api/v1/health".parse().unwrap()).is_none()
        );
        assert_eq!(
            resolve_subdomain_redirect_location(&h, &"/".parse().unwrap()).as_deref(),
            Some("https://dragonballfr.com/")
        );
        h.insert(header::HOST, HeaderValue::from_static("tv.dragonballfr.com"));
        assert!(resolve_subdomain_redirect_location(&h, &"/movies".parse().unwrap()).is_none());
        assert!(
            resolve_subdomain_redirect_location(&h, &"/manifest.webmanifest".parse().unwrap())
                .is_none()
        );
        assert!(resolve_subdomain_redirect_location(&h, &"/sw.js".parse().unwrap()).is_none());
    }
}
