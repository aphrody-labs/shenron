// SPDX-License-Identifier: Apache-2.0
//! Unified multi-protocol media downloader & ingest planner combining:
//! - FluxDown-style concurrent HTTP/2+HTTP/3 segmented Range download planning (`Range: bytes=...`),
//! - MangaDownloader-style ordered chapter/volume page batch planning,
//! - HTTP/3 `Alt-Svc` upgrade advertisement + live protocol capability discovery (`/api/v1/protocols`).

use axum::{
    Json,
    extract::{Request, State},
    http::{HeaderValue, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
};
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::AppState;

const DEFAULT_SEGMENT_BYTES: u64 = 1_048_576; // 1 MiB FluxDown segment
const MIN_SEGMENT_BYTES: u64 = 65_536; // 64 KiB
const MAX_SEGMENTS: usize = 64;

const APPROVED_PROBE_HOSTS: &[&str] = &[
    "dragonballfr.com",
    "www.dragonballfr.com",
    "api.dragonballfr.com",
    "cdn.dragonballfr.com",
    "tv.dragonballfr.com",
    "docs.dragonballfr.com",
    "dbmedia.fun",
    "www.dbmedia.fun",
    "cdn.dbmedia.fun",
    "media.dbmedia.fun",
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ByteSegment {
    pub index: usize,
    pub start: u64,
    pub end: u64,
    pub range_header: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FluxDownSegmentPlan {
    pub total_bytes: u64,
    pub segment_bytes: u64,
    pub concurrency: usize,
    pub segments: Vec<ByteSegment>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MangaPageJob {
    pub page: u32,
    pub url: String,
    pub crop_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MangaBatchPlan {
    pub series: String,
    pub chapter_id: u32,
    pub concurrency: usize,
    pub total_pages: u32,
    pub jobs: Vec<MangaPageJob>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetProbeRequest {
    pub url: String,
    pub segment_bytes: Option<u64>,
    pub concurrency: Option<usize>,
}

/// Split a resource of `total_bytes` into deterministic FluxDown HTTP Range segments.
#[must_use]
pub fn plan_segments(
    total_bytes: u64,
    chunk_bytes: u64,
    concurrency: usize,
) -> FluxDownSegmentPlan {
    if total_bytes == 0 {
        return FluxDownSegmentPlan {
            total_bytes: 0,
            segment_bytes: 0,
            concurrency: 1,
            segments: Vec::new(),
        };
    }

    let min_chunk_for_cap = total_bytes.div_ceil(MAX_SEGMENTS as u64);
    let effective_chunk = chunk_bytes.max(MIN_SEGMENT_BYTES).max(min_chunk_for_cap);
    let mut segments = Vec::new();
    let mut offset = 0_u64;
    let mut index = 0_usize;

    while offset < total_bytes && index < MAX_SEGMENTS {
        let end = offset.saturating_add(effective_chunk).saturating_sub(1).min(total_bytes - 1);
        segments.push(ByteSegment {
            index,
            start: offset,
            end,
            range_header: format!("bytes={offset}-{end}"),
        });
        offset = end.saturating_add(1);
        index += 1;
    }

    FluxDownSegmentPlan {
        total_bytes,
        segment_bytes: effective_chunk,
        concurrency: concurrency.clamp(1, 16).min(segments.len().max(1)),
        segments,
    }
}

/// Build an ordered MangaDownloader-style batch fetch plan for a manga chapter.
#[must_use]
pub fn plan_manga_batch(
    series: &str,
    chapter_id: u32,
    page_count: u32,
    site_origin: &str,
    cdn_origin: &str,
) -> MangaBatchPlan {
    let clean_site = site_origin.trim_end_matches('/');
    let clean_cdn = cdn_origin.trim_end_matches('/');
    let capped = page_count.min(200);
    let jobs = (1..=capped)
        .map(|page| MangaPageJob {
            page,
            url: format!("{clean_cdn}/assets/manga/{series}/ch-{chapter_id}/p-{page:03}.webp"),
            crop_url: format!(
                "{clean_site}/api/assets/crop?chapter={chapter_id}&page={page}&x=0&y=0&w=1&h=1"
            ),
        })
        .collect();

    MangaBatchPlan {
        series: series.to_owned(),
        chapter_id,
        concurrency: 6,
        total_pages: capped,
        jobs,
    }
}

/// Middleware advertising HTTP/3 (QUIC) availability via `Alt-Svc`.
pub async fn http3_alt_svc_middleware(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    let headers = response.headers_mut();
    if !headers.contains_key("alt-svc") {
        headers.insert("alt-svc", HeaderValue::from_static("h3=\":443\"; ma=86400"));
    }
    response
}

/// `GET /api/v1/protocols` — advertise live transport, compression, streaming, and downloader capabilities.
pub async fn handle_protocols() -> Response {
    Json(json!({
        "ok": true,
        "runtime": "rust-axum-0.8",
        "transports": {
            "http1": true,
            "http2": true,
            "http3AltSvc": "h3=\":443\"; ma=86400",
            "websocket": true,
            "sse": true,
            "mcpStreamableHttp": "/mcp"
        },
        "compression": ["zstd", "br", "gzip"],
        "media": {
            "byteRanges": true,
            "cors": "*",
            "fluxdownSegmentedRange": {
                "defaultSegmentBytes": DEFAULT_SEGMENT_BYTES,
                "maxSegments": MAX_SEGMENTS,
                "maxConcurrency": 16
            },
            "mangaDownloaderBatch": {
                "orderedPages": true,
                "panelCropIntegration": "/api/assets/crop"
            }
        }
    }))
    .into_response()
}

/// `POST /api/v1/assets/probe` — probe any approved Shenron media URL and return a FluxDown segment plan.
pub async fn handle_asset_probe(
    State(state): State<AppState>,
    Json(payload): Json<AssetProbeRequest>,
) -> Response {
    let parsed = match url::Url::parse(payload.url.trim()) {
        Ok(u) if u.scheme() == "https" => u,
        _ => {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({ "ok": false, "error": "invalid_https_url" })),
            )
                .into_response();
        },
    };
    let host = parsed.host_str().unwrap_or_default().to_ascii_lowercase();
    if !APPROVED_PROBE_HOSTS.contains(&host.as_str()) {
        return (
            StatusCode::FORBIDDEN,
            Json(json!({ "ok": false, "error": "host_not_approved", "host": host })),
        )
            .into_response();
    }

    let head = match state.http.head(parsed.as_str()).send().await {
        Ok(r) => r,
        Err(err) => {
            return (
                StatusCode::BAD_GATEWAY,
                Json(json!({ "ok": false, "error": "probe_failed", "detail": err.to_string() })),
            )
                .into_response();
        },
    };

    let status = head.status().as_u16();
    let content_type = head
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_owned();
    let content_length = head
        .headers()
        .get("content-length")
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);
    let accept_ranges = head
        .headers()
        .get("accept-ranges")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("none")
        .to_owned();
    let etag = head.headers().get("etag").and_then(|v| v.to_str().ok()).map(str::to_owned);

    let segment_plan = if accept_ranges.eq_ignore_ascii_case("bytes") && content_length > 0 {
        Some(plan_segments(
            content_length,
            payload.segment_bytes.unwrap_or(DEFAULT_SEGMENT_BYTES),
            payload.concurrency.unwrap_or(6),
        ))
    } else {
        None
    };

    Json(json!({
        "ok": (200..400).contains(&status),
        "url": parsed.as_str(),
        "status": status,
        "contentType": content_type,
        "contentLength": content_length,
        "acceptRanges": accept_ranges,
        "etag": etag,
        "fluxdownPlan": segment_plan
    }))
    .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fluxdown_segment_planner_covers_exact_byte_range() {
        let plan = plan_segments(3_145_728, 1_048_576, 4);
        assert_eq!(plan.segments.len(), 3);
        assert_eq!(plan.segments[0].range_header, "bytes=0-1048575");
        assert_eq!(plan.segments[2].end, 3_145_727);
        assert_eq!(plan.concurrency, 3);
    }

    #[test]
    fn manga_batch_planner_generates_ordered_pages_and_crop_urls() {
        let batch =
            plan_manga_batch("db", 1, 3, "https://dragonballfr.com", "https://cdn.dbmedia.fun");
        assert_eq!(batch.total_pages, 3);
        assert_eq!(batch.jobs.len(), 3);
        assert!(batch.jobs[0].url.starts_with("https://cdn.dbmedia.fun/assets/manga/db/"));
        assert!(batch.jobs[0].crop_url.contains("/api/assets/crop?chapter=1&page=1"));
    }

    #[test]
    fn approved_probe_hosts_include_dbmedia_and_legacy_hosts() {
        for host in [
            "dbmedia.fun",
            "www.dbmedia.fun",
            "cdn.dbmedia.fun",
            "media.dbmedia.fun",
            "dragonballfr.com",
            "cdn.dragonballfr.com",
        ] {
            assert!(APPROVED_PROBE_HOSTS.contains(&host), "missing approved host {host}");
        }
    }
}
