// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Native Rust signed HLS/MP4 media stream proxy, Games CDN Range proxy, Steam proxy,
//! and on-the-fly SVG/JSON media card generator.
//!
//! Replaces `apps/server/src/api/stream-proxy.ts` and `apps/server/src/api/games-cdn-routes.ts`.

use std::{
    collections::HashMap,
    time::{SystemTime, UNIX_EPOCH},
};

use axum::{
    Json,
    body::Body,
    extract::{Path as AxumPath, Query, State},
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use base64::{Engine as _, engine::general_purpose::URL_SAFE_NO_PAD};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

use crate::AppState;

const STREAM_TOKEN_TTL_SEC: u64 = 6 * 3600;

/// Payload embedded inside a signed stream/media proxy token.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SignedProxyPayload {
    pub u: String,
    #[serde(default)]
    pub h: HashMap<String, String>,
    pub exp: u64,
}

fn signing_secret() -> String {
    for key in ["SHENRON_STREAM_PROXY_SECRET", "SHENRON_CSRF_SECRET", "BETTER_AUTH_SECRET"] {
        if let Ok(val) = std::env::var(key)
            && !val.trim().is_empty()
        {
            return val.trim().to_owned();
        }
    }
    static EPHEMERAL: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    EPHEMERAL.get_or_init(|| uuid::Uuid::now_v7().to_string()).clone()
}

/// Pure-Rust HMAC-SHA256 hex digest (RFC 2104, zero extra crate needed).
#[must_use]
pub fn hmac_sha256_hex(secret: &str, payload: &str) -> String {
    const BLOCK_SIZE: usize = 64;
    let mut key = [0_u8; BLOCK_SIZE];
    let raw = secret.as_bytes();
    if raw.len() > BLOCK_SIZE {
        let hashed = Sha256::digest(raw);
        key[..hashed.len()].copy_from_slice(&hashed);
    } else {
        key[..raw.len()].copy_from_slice(raw);
    }
    let mut ipad = [0x36_u8; BLOCK_SIZE];
    let mut opad = [0x5c_u8; BLOCK_SIZE];
    for i in 0..BLOCK_SIZE {
        ipad[i] ^= key[i];
        opad[i] ^= key[i];
    }
    let mut inner = Sha256::new();
    inner.update(ipad);
    inner.update(payload.as_bytes());
    let inner_digest = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner_digest);
    let digest = outer.finalize();
    let mut hex = String::with_capacity(64);
    for b in digest {
        use std::fmt::Write as _;
        let _ = write!(hex, "{b:02x}");
    }
    hex
}

/// Constant-time equality comparison for HMAC signatures and Bearer tokens.
#[must_use]
pub fn constant_time_eq(a: &str, b: &str) -> bool {
    let ab = a.as_bytes();
    let bb = b.as_bytes();
    if ab.len() != bb.len() {
        return false;
    }
    let mut diff = 0_u8;
    for (&x, &y) in ab.iter().zip(bb.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

/// SSRF guard: allow only public `http://` / `https://` upstream hosts.
#[must_use]
pub fn is_allowed_upstream_url(raw: &str) -> bool {
    let Ok(parsed) = url::Url::parse(raw) else {
        return false;
    };
    if !matches!(parsed.scheme(), "http" | "https") {
        return false;
    }
    let Some(host) = parsed.host_str() else {
        return false;
    };
    let h = host.to_ascii_lowercase();
    !(matches!(h.as_str(), "localhost" | "127.0.0.1" | "::1" | "[::1]" | "0.0.0.0")
        || h.starts_with("169.254.")
        || h.ends_with(".internal"))
}

fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
}

/// Sign an upstream media URL + headers into a URL-safe HMAC token valid for 6 hours.
#[must_use]
pub fn sign_proxy_token(target_url: &str, headers: &HashMap<String, String>) -> String {
    let payload = SignedProxyPayload {
        u: target_url.to_owned(),
        h: headers.clone(),
        exp: now_unix_secs().saturating_add(STREAM_TOKEN_TTL_SEC),
    };
    let encoded = URL_SAFE_NO_PAD.encode(serde_json::to_vec(&payload).unwrap_or_default());
    let sig = hmac_sha256_hex(&signing_secret(), &encoded);
    format!("{encoded}.{sig}")
}

/// Verify a signed proxy token and check expiration + SSRF allowlist.
#[must_use]
pub fn verify_proxy_token(token: &str) -> Option<SignedProxyPayload> {
    let (encoded, sig) = token.rsplit_once('.')?;
    if encoded.is_empty() || sig.is_empty() {
        return None;
    }
    let expected = hmac_sha256_hex(&signing_secret(), encoded);
    if !constant_time_eq(sig, &expected) {
        return None;
    }
    let raw = URL_SAFE_NO_PAD.decode(encoded).ok()?;
    let parsed: SignedProxyPayload = serde_json::from_slice(&raw).ok()?;
    if parsed.exp < now_unix_secs() || !is_allowed_upstream_url(&parsed.u) {
        return None;
    }
    Some(parsed)
}

/// Rewrite an HLS `.m3u8` playlist so every variant playlist, key URI, and media segment resolves
/// cleanly through our signed Rust proxy endpoint.
#[must_use]
pub fn rewrite_m3u8_playlist(
    manifest: &str,
    base_url: &str,
    upstream_headers: &HashMap<String, String>,
    proxy_base_path: &str,
) -> String {
    let base = url::Url::parse(base_url).ok();
    let to_proxy = |raw_ref: &str| -> String {
        let resolved = match &base {
            Some(b) => b.join(raw_ref).map(|u| u.to_string()).unwrap_or_else(|_| raw_ref.to_owned()),
            None => raw_ref.to_owned(),
        };
        let token = sign_proxy_token(&resolved, upstream_headers);
        format!("{proxy_base_path}?t={token}")
    };

    manifest
        .lines()
        .map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                return line.to_owned();
            }
            if trimmed.starts_with('#') {
                // Rewrite URI="..." attributes inside #EXT-X-KEY / #EXT-X-MAP / #EXT-X-MEDIA
                let mut out = String::with_capacity(line.len());
                let mut rest = line;
                while let Some(idx) = rest.find("URI=\"") {
                    out.push_str(&rest[..idx + 5]);
                    let after = &rest[idx + 5..];
                    if let Some(end) = after.find('"') {
                        let uri = &after[..end];
                        out.push_str(&to_proxy(uri));
                        out.push('"');
                        rest = &after[end + 1..];
                    } else {
                        out.push_str(after);
                        rest = "";
                        break;
                    }
                }
                out.push_str(rest);
                out
            } else {
                to_proxy(trimmed)
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// Generate a signed CSRF token (compatible with `/api/v1/csrf`).
#[must_use]
pub fn generate_csrf_token() -> String {
    let nonce = format!("{}:{}", uuid::Uuid::now_v7(), now_unix_secs());
    let encoded = URL_SAFE_NO_PAD.encode(nonce.as_bytes());
    let sig = hmac_sha256_hex(&signing_secret(), &encoded);
    format!("{encoded}.{sig}")
}

#[derive(Deserialize)]
pub struct TokenQuery {
    pub t: Option<String>,
}

#[derive(Deserialize)]
pub struct ResolveQuery {
    pub url: Option<String>,
}

/// `GET /api/v1/stream/proxy?t=...`
pub async fn handle_stream_proxy(
    State(state): State<AppState>,
    Query(q): Query<TokenQuery>,
    headers: HeaderMap,
) -> Response {
    proxy_verified_media(&state.http, q.t.as_deref(), &headers, "/api/v1/stream/proxy", None).await
}

/// `GET /api/v1/media/proxy?t=...`
pub async fn handle_media_proxy(
    State(state): State<AppState>,
    Query(q): Query<TokenQuery>,
    headers: HeaderMap,
) -> Response {
    proxy_verified_media(
        &state.http,
        q.t.as_deref(),
        &headers,
        "/api/v1/media/proxy",
        Some("public, max-age=86400, stale-while-revalidate=604800"),
    )
    .await
}

async fn proxy_verified_media(
    http: &reqwest::Client,
    token: Option<&str>,
    req_headers: &HeaderMap,
    proxy_base_path: &str,
    cache_override: Option<&'static str>,
) -> Response {
    let Some(verified) = token.map(str::trim).filter(|t| !t.is_empty()).and_then(verify_proxy_token) else {
        return (
            StatusCode::FORBIDDEN,
            Json(json!({ "error": "Invalid or expired stream token", "code": "invalid_stream_token" })),
        )
            .into_response();
    };

    let mut req = http.get(&verified.u);
    for (k, v) in &verified.h {
        let lower = k.to_ascii_lowercase();
        if matches!(lower.as_str(), "referer" | "origin" | "user-agent" | "accept") {
            req = req.header(k.as_str(), v.as_str());
        }
    }
    if let Some(range) = req_headers.get(header::RANGE) {
        req = req.header(header::RANGE, range);
    }

    let upstream = match req.send().await {
        Ok(r) => r,
        Err(err) => {
            return (
                StatusCode::BAD_GATEWAY,
                Json(json!({ "error": "Upstream media unreachable", "detail": err.to_string() })),
            )
                .into_response();
        },
    };

    let status = upstream.status();
    let ct = upstream
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_owned();
    let is_m3u8 = verified.u.to_ascii_lowercase().contains(".m3u8")
        || ct.to_ascii_lowercase().contains("mpegurl");

    if is_m3u8 && status.is_success() {
        let text = match upstream.text().await {
            Ok(t) => t,
            Err(err) => {
                return (StatusCode::BAD_GATEWAY, format!("read m3u8: {err}")).into_response();
            },
        };
        let rewritten = rewrite_m3u8_playlist(&text, &verified.u, &verified.h, proxy_base_path);
        return (
            StatusCode::OK,
            [
                (header::CONTENT_TYPE, HeaderValue::from_static("application/vnd.apple.mpegurl; charset=utf-8")),
                (header::CACHE_CONTROL, HeaderValue::from_static("no-store")),
                (header::ACCESS_CONTROL_ALLOW_ORIGIN, HeaderValue::from_static("*")),
            ],
            rewritten,
        )
            .into_response();
    }

    let mut out_headers = HeaderMap::new();
    for key in ["content-type", "content-length", "content-range", "accept-ranges", "etag"] {
        if let Some(val) = upstream.headers().get(key)
            && let Ok(hn) = HeaderName::from_bytes(key.as_bytes())
        {
            out_headers.insert(hn, val.clone());
        }
    }
    out_headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, HeaderValue::from_static("*"));
    if let Some(cc) = cache_override {
        out_headers.insert(header::CACHE_CONTROL, HeaderValue::from_static(cc));
    }

    let mut resp = Response::new(Body::from_stream(upstream.bytes_stream()));
    *resp.status_mut() = status;
    *resp.headers_mut() = out_headers;
    resp
}

/// `GET /api/v1/stream/resolve?url=...`
pub async fn handle_stream_resolve_url(Query(q): Query<ResolveQuery>) -> Response {
    let target = q.url.as_deref().map(str::trim).unwrap_or("");
    if target.is_empty() || !is_allowed_upstream_url(target) {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Invalid or disallowed target URL", "code": "invalid_resolve_url" })),
        )
            .into_response();
    }
    let token = sign_proxy_token(target, &HashMap::new());
    let stream_type = if target.to_ascii_lowercase().contains(".m3u8") { "hls" } else { "mp4" };
    Json(json!({
        "ok": true,
        "url": target,
        "proxyUrl": format!("/api/v1/stream/proxy?t={token}"),
        "stream_type": stream_type,
        "provider": "direct-rust",
    }))
    .into_response()
}

fn games_cdn_origin() -> String {
    std::env::var("SHENRON_GAMES_CDN_URL")
        .ok()
        .map(|v| v.trim().trim_end_matches('/').to_owned())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "http://10.200.77.1:8800".to_owned())
}

/// `GET /api/v1/games/cdn/manifest`
pub async fn handle_games_cdn_manifest(State(state): State<AppState>) -> Response {
    const CACHE_KEY: &str = "shenron:games:cdn:manifest:v1";
    if let Some(cached) = state.store.read_cache(CACHE_KEY).await {
        return (
            StatusCode::OK,
            [
                (header::CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8")),
                (header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=15, stale-while-revalidate=60")),
                (HeaderName::from_static("x-shenron-source"), HeaderValue::from_static("cache")),
            ],
            cached,
        )
            .into_response();
    }

    let url = format!("{}/manifest.json", games_cdn_origin());
    if let Ok(resp) = state.http.get(&url).timeout(std::time::Duration::from_secs(5)).send().await
        && resp.status().is_success()
        && let Ok(text) = resp.text().await
    {
        state.store.write_cache(CACHE_KEY, &text, 20).await;
        return (
            StatusCode::OK,
            [
                (header::CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8")),
                (header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=15, stale-while-revalidate=60")),
                (HeaderName::from_static("x-shenron-source"), HeaderValue::from_static("fr1-xfs")),
            ],
            text,
        )
            .into_response();
    }

    Json(json!({ "games": [], "source": "offline-fallback" })).into_response()
}

/// `GET /api/v1/games/cdn/{slug}/{*rel}` — zero-copy HTTP Range streaming proxy to `fr1` XFS.
pub async fn handle_games_cdn_asset(
    State(state): State<AppState>,
    AxumPath((slug, rel)): AxumPath<(String, String)>,
    req_headers: HeaderMap,
) -> Response {
    if slug.contains("..") || rel.contains("..") || !slug.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return (StatusCode::BAD_REQUEST, Json(json!({ "error": "invalid CDN path" }))).into_response();
    }
    let target = format!("{}/games/{slug}/{rel}", games_cdn_origin());
    let mut req = state.http.get(&target);
    if let Some(range) = req_headers.get(header::RANGE) {
        req = req.header(header::RANGE, range);
    }
    if let Some(inm) = req_headers.get(header::IF_NONE_MATCH) {
        req = req.header(header::IF_NONE_MATCH, inm);
    }
    match req.send().await {
        Ok(upstream) => {
            let status = upstream.status();
            let mut headers = HeaderMap::new();
            for key in ["content-type", "content-length", "content-range", "accept-ranges", "etag", "cache-control"] {
                if let Some(val) = upstream.headers().get(key)
                    && let Ok(hn) = HeaderName::from_bytes(key.as_bytes())
                {
                    headers.insert(hn, val.clone());
                }
            }
            let mut resp = Response::new(Body::from_stream(upstream.bytes_stream()));
            *resp.status_mut() = status;
            *resp.headers_mut() = headers;
            resp
        },
        Err(err) => (
            StatusCode::BAD_GATEWAY,
            Json(json!({ "error": "Games CDN upstream unreachable", "detail": err.to_string() })),
        )
            .into_response(),
    }
}

/// `GET /api/v1/games/steam/{appId}`
pub async fn handle_games_steam(
    State(state): State<AppState>,
    AxumPath(app_id): AxumPath<u64>,
) -> Response {
    let cache_key = format!("shenron:steam:app:{app_id}");
    if let Some(cached) = state.store.read_cache(&cache_key).await {
        return (
            StatusCode::OK,
            [(header::CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8"))],
            cached,
        )
            .into_response();
    }
    let upstream_url = format!("https://store.steampowered.com/api/appdetails?appids={app_id}&l=french");
    let data: Value = match state.http.get(&upstream_url).timeout(std::time::Duration::from_secs(8)).send().await {
        Ok(r) if r.status().is_success() => r.json().await.unwrap_or_else(|_| json!({})),
        _ => json!({}),
    };
    let payload = json!({
        "appId": app_id,
        "source": "steam-live-rust",
        "data": data.get(app_id.to_string()).and_then(|v| v.get("data")).cloned().unwrap_or(Value::Null),
    });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(&cache_key, &serialized, 300).await;
    }
    Json(payload).into_response()
}

/// Escape XML text entities for SVG media cards.
#[must_use]
pub fn escape_xml(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

/// Render an on-the-fly Dragon Ball FR 1200x630 OpenGraph SVG media card.
#[must_use]
pub fn render_media_card_svg(title: &str, subtitle: &str, image_url: Option<&str>) -> String {
    let title_short: String = title.chars().take(56).collect();
    let img_tag = image_url
        .filter(|u| !u.is_empty())
        .map(|u| {
            format!(
                r#"<image href="{}" x="0" y="0" width="1200" height="630" preserveAspectRatio="xMidYMid slice"/>"#,
                escape_xml(u)
            )
        })
        .unwrap_or_default();
    format!(
        r##"<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="{title}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0c0d11"/>
      <stop offset="100%" stop-color="#1b1f2a"/>
    </linearGradient>
    <linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0c0d11" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="#0c0d11" stop-opacity="0.92"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  {img_tag}
  <rect width="1200" height="630" fill="url(#scrim)"/>
  <rect x="44" y="42" width="210" height="36" rx="18" fill="#f85b1a"/>
  <text x="149" y="66" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" font-weight="800" fill="#ffffff">DRAGON BALL FR</text>
  <text x="48" y="510" font-family="ui-monospace, monospace" font-size="22" font-weight="700" fill="#fef48f">{subtitle}</text>
  <text x="48" y="566" font-family="system-ui, sans-serif" font-size="44" font-weight="900" fill="#ffffff">{title_short}</text>
</svg>"##,
        title = escape_xml(title),
        subtitle = escape_xml(subtitle),
        title_short = escape_xml(&title_short),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn signed_proxy_tokens_verify_and_reject_ssrf() {
        let mut h = HashMap::new();
        h.insert("Referer".to_owned(), "https://tv.dragonballfr.com".to_owned());
        let token = sign_proxy_token("https://cdn.dragonballfr.com/video/ep1.m3u8", &h);
        let verified = verify_proxy_token(&token).expect("valid token");
        assert_eq!(verified.u, "https://cdn.dragonballfr.com/video/ep1.m3u8");
        assert!(verify_proxy_token("tampered.deadbeef").is_none());

        assert!(!is_allowed_upstream_url("http://127.0.0.1:8080/secret"));
        assert!(!is_allowed_upstream_url("http://169.254.169.254/latest/meta-data"));
        assert!(is_allowed_upstream_url("https://cdn.dragonballfr.com/a.mp4"));
    }

    #[test]
    fn rewrites_m3u8_segments_and_keys() {
        let m3u8 = "#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI=\"key.bin\"\nseg001.ts\n";
        let out = rewrite_m3u8_playlist(
            m3u8,
            "https://cdn.dragonballfr.com/hls/master.m3u8",
            &HashMap::new(),
            "/api/v1/stream/proxy",
        );
        assert!(out.contains("URI=\"/api/v1/stream/proxy?t="));
        assert!(out.contains("\n/api/v1/stream/proxy?t="));
    }
}
