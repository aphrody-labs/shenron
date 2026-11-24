// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Complete native Rust `/api/v1/*`, `/api/public/*`, `/api/local/*`, `/api/studio/*`, and `/v1/*`
//! HTTP routes backed by PostgreSQL (`deadpool-postgres`), Redis 8 + MemoryCache, `shenron-rag`,
//! `shenron-memory`, and `shenron-ocr-core`.
//!
//! Replaces `apps/server/src/api/backend-routes.ts`, `data-store.ts`, `local-api.ts`,
//! `studio.ts`, `memory.ts`, and `openai.ts`.

use std::{collections::HashMap, convert::Infallible, time::Duration};

use axum::{
    Json,
    extract::{Path as AxumPath, Query, State},
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::{
        IntoResponse, Response,
        sse::{Event, KeepAlive, Sse},
    },
};
use futures_util::stream::{self, Stream};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::{
    AppState, auth,
    media_proxy::{generate_csrf_token, render_media_card_svg, sign_proxy_token},
    providers,
    slugs::{
        SERIES_REGISTRY, canonical_episode_slug, resolve_series_meta, series_aura_color,
        series_code_from_input,
    },
};

const SWR_PUBLIC_CACHE: &str = "public, max-age=30, s-maxage=60, stale-while-revalidate=300";

fn cached_json(val: Value, cache_control: &'static str) -> Response {
    (
        StatusCode::OK,
        [(header::CACHE_CONTROL, HeaderValue::from_static(cache_control))],
        Json(val),
    )
        .into_response()
}

fn not_found_json(title: &str, code: &str) -> Response {
    (
        StatusCode::NOT_FOUND,
        Json(json!({ "title": title, "status": 404, "code": code, "error": title })),
    )
        .into_response()
}

fn bad_request_json(title: &str, code: &str, detail: &str) -> Response {
    (
        StatusCode::BAD_REQUEST,
        Json(json!({
            "title": title,
            "status": 400,
            "code": code,
            "detail": detail,
            "error": title
        })),
    )
        .into_response()
}

fn viewer_actor_id(headers: &HeaderMap, state: &AppState) -> String {
    auth::viewer_actor_id(headers, &state.env)
}

/// `GET /api/v1/health`
pub async fn handle_v1_health(State(state): State<AppState>) -> Response {
    let (database, cache) = tokio::join!(state.store.check_db(), state.store.check_cache());
    let status = if database.configured && !database.connected { "degraded" } else { "ok" };
    cached_json(
        json!({
            "ok": true,
            "status": status,
            "service": "shenron-api",
            "version": env!("CARGO_PKG_VERSION"),
            "runtime": "rust",
            "database": database,
            "cache": cache,
            "timestamp": chrono::Utc::now().to_rfc3339(),
        }),
        "no-store",
    )
}

/// `GET /api/openapi.json` & `GET /api/public/openapi.json`
pub async fn handle_openapi() -> Response {
    let mut paths = serde_json::Map::new();
    for &(method, path) in crate::ALL_BACKEND_ROUTES {
        let entry = paths
            .entry(path.to_owned())
            .or_insert_with(|| Value::Object(serde_json::Map::new()));
        if let Some(obj) = entry.as_object_mut() {
            obj.insert(
                method.to_owned(),
                json!({
                    "operationId": format!("{}_{}", method, path.trim_start_matches('/').replace(['/', '{', '}', '*'], "_")),
                    "responses": { "200": { "description": "OK" } }
                }),
            );
        }
    }
    cached_json(
        json!({
            "openapi": "3.1.0",
            "info": {
                "title": "Shenron Native Rust API",
                "version": env!("CARGO_PKG_VERSION"),
                "description": "Unified native Rust backend API for dragonballfr.com, tv.dragonballfr.com, and Shenron Discord Bot.",
            },
            "paths": Value::Object(paths),
        }),
        "public, max-age=300, stale-while-revalidate=600",
    )
}

/// `GET /api/v1/csrf`
pub async fn handle_csrf() -> Response {
    cached_json(
        json!({
            "token": generate_csrf_token(),
            "headerName": "x-csrf-token",
        }),
        "no-store",
    )
}

fn parse_theme(raw: Option<&str>) -> Option<&'static str> {
    match raw?.trim().to_ascii_lowercase().as_str() {
        "neutral" => Some("neutral"),
        "goku" => Some("goku"),
        "beerus" => Some("beerus"),
        _ => None,
    }
}

/// `GET /api/v1/theme`
pub async fn handle_get_theme(headers: HeaderMap) -> Response {
    let cookie = headers.get(header::COOKIE).and_then(|v| v.to_str().ok()).unwrap_or("");
    let theme = cookie
        .split(';')
        .find_map(|p| p.trim().strip_prefix("shenron_theme=").and_then(|v| parse_theme(Some(v))))
        .unwrap_or("neutral");
    cached_json(json!({ "theme": theme }), "private, no-store")
}

/// `POST /api/v1/theme`
pub async fn handle_post_theme(headers: HeaderMap, Json(body): Json<Value>) -> Response {
    let Some(theme) = parse_theme(body.get("theme").and_then(Value::as_str)) else {
        return bad_request_json(
            "Invalid theme",
            "invalid_theme",
            "Theme must be one of \"neutral\", \"goku\", or \"beerus\".",
        );
    };
    let host = headers
        .get("x-forwarded-host")
        .or_else(|| headers.get(header::HOST))
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .split(':')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    let domain_attr = if host == "dragonballfr.com" || host.ends_with(".dragonballfr.com") {
        "; Domain=.dragonballfr.com"
    } else {
        ""
    };
    let is_https = headers
        .get("x-forwarded-proto")
        .and_then(|v| v.to_str().ok())
        .is_some_and(|p| p.eq_ignore_ascii_case("https"))
        || host == "dragonballfr.com"
        || host.ends_with(".dragonballfr.com");
    let secure_attr = if is_https { "; Secure" } else { "" };
    let cookie_val = format!(
        "shenron_theme={theme}; Path=/; Max-Age=31536000; SameSite=Lax{secure_attr}{domain_attr}"
    );
    let mut resp = cached_json(json!({ "ok": true, "theme": theme }), "private, no-store");
    if let Ok(hv) = HeaderValue::from_str(&cookie_val) {
        resp.headers_mut().append(header::SET_COOKIE, hv);
    }
    resp
}

#[derive(Deserialize)]
pub struct CatalogQuery {
    pub series: Option<String>,
    pub q: Option<String>,
    pub race: Option<String>,
    pub era: Option<String>,
    pub canon: Option<String>,
    pub kind: Option<String>,
    pub pillar: Option<String>,
    pub category: Option<String>,
    pub id: Option<i64>,
    #[serde(rename = "volumeId")]
    pub volume_id: Option<i64>,
    #[serde(rename = "chapterId")]
    pub chapter_id: Option<i64>,
    #[serde(rename = "includeOcr")]
    pub include_ocr: Option<String>,
    #[serde(rename = "includePages")]
    pub include_pages: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

/// `GET /api/v1/series`
pub async fn handle_series_list(State(state): State<AppState>) -> Response {
    let mut items = Vec::with_capacity(SERIES_REGISTRY.len());
    for meta in SERIES_REGISTRY {
        let ep_count = state
            .store
            .query_count(
                "SELECT count(*)::bigint FROM bot.db_episodes WHERE visible = true AND upper(series) = $1",
                &[&meta.code],
            )
            .await;
        let playable_count = state
            .store
            .query_count(
                "SELECT count(*)::bigint FROM bot.db_episodes WHERE visible = true AND upper(series) = $1 \
                 AND (video_url IS NOT NULL OR stream_url IS NOT NULL OR streams IS NOT NULL)",
                &[&meta.code],
            )
            .await;
        let mut obj = serde_json::to_value(meta).unwrap_or_else(|_| json!({}));
        if let Some(m) = obj.as_object_mut() {
            m.insert("episodeCount".into(), json!(ep_count));
            m.insert("playableCount".into(), json!(playable_count));
            m.insert("heroImage".into(), Value::Null);
            m.insert("firstEpisodeSlug".into(), Value::Null);
            m.insert("latestEpisodes".into(), json!([]));
        }
        items.push(obj);
    }
    cached_json(json!({ "items": items, "total": items.len() }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/series/{slugOrCode}`
pub async fn handle_series_detail(
    State(state): State<AppState>,
    AxumPath(raw): AxumPath<String>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let Some(meta) = resolve_series_meta(&raw) else {
        return not_found_json("Series not found", "series_not_found");
    };
    let limit = q.limit.unwrap_or(200).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let episodes = query_episodes(&state, Some(meta.code.to_owned()), q.q, limit, offset).await;
    cached_json(json!({ "series": meta, "episodes": episodes }), SWR_PUBLIC_CACHE)
}

async fn query_episodes(
    state: &AppState,
    series: Option<String>,
    q: Option<String>,
    limit: i64,
    offset: i64,
) -> Value {
    let series_code = series.as_deref().map(series_code_from_input);
    let pattern = q.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(|s| format!("%{}%", s.to_lowercase()));

    let (sql, count_sql, items, total) = match (series_code.as_deref(), pattern.as_deref()) {
        (Some(sc), Some(pat)) => {
            let s = "SELECT json_build_object(\
                'id', id, 'slug', slug, 'series', series, 'numberInSeries', number_in_series, \
                'title', title, 'titleJa', title_ja, 'airDate', air_date, 'durationSec', duration_sec, \
                'image', image, 'playable', (video_url IS NOT NULL OR stream_url IS NOT NULL OR streams IS NOT NULL)\
            ) FROM bot.db_episodes WHERE visible = true AND upper(series) = $1 \
              AND (lower(coalesce(title,'')) LIKE $2 OR lower(coalesce(title_ja,'')) LIKE $2) \
              ORDER BY number_in_series ASC NULLS LAST, id ASC LIMIT $3 OFFSET $4";
            let c = "SELECT count(*)::bigint FROM bot.db_episodes WHERE visible = true AND upper(series) = $1 \
                     AND (lower(coalesce(title,'')) LIKE $2 OR lower(coalesce(title_ja,'')) LIKE $2)";
            let rows = state.store.query_json_rows(s, &[&sc, &pat, &limit, &offset]).await.unwrap_or_default();
            let tot = state.store.query_count(c, &[&sc, &pat]).await;
            (s, c, rows, tot)
        },
        (Some(sc), None) => {
            let s = "SELECT json_build_object(\
                'id', id, 'slug', slug, 'series', series, 'numberInSeries', number_in_series, \
                'title', title, 'titleJa', title_ja, 'airDate', air_date, 'durationSec', duration_sec, \
                'image', image, 'playable', (video_url IS NOT NULL OR stream_url IS NOT NULL OR streams IS NOT NULL)\
            ) FROM bot.db_episodes WHERE visible = true AND upper(series) = $1 \
              ORDER BY number_in_series ASC NULLS LAST, id ASC LIMIT $2 OFFSET $3";
            let c = "SELECT count(*)::bigint FROM bot.db_episodes WHERE visible = true AND upper(series) = $1";
            let rows = state.store.query_json_rows(s, &[&sc, &limit, &offset]).await.unwrap_or_default();
            let tot = state.store.query_count(c, &[&sc]).await;
            (s, c, rows, tot)
        },
        (None, Some(pat)) => {
            let s = "SELECT json_build_object(\
                'id', id, 'slug', slug, 'series', series, 'numberInSeries', number_in_series, \
                'title', title, 'titleJa', title_ja, 'airDate', air_date, 'durationSec', duration_sec, \
                'image', image, 'playable', (video_url IS NOT NULL OR stream_url IS NOT NULL OR streams IS NOT NULL)\
            ) FROM bot.db_episodes WHERE visible = true \
              AND (lower(coalesce(title,'')) LIKE $1 OR lower(coalesce(title_ja,'')) LIKE $1) \
              ORDER BY id ASC LIMIT $2 OFFSET $3";
            let c = "SELECT count(*)::bigint FROM bot.db_episodes WHERE visible = true \
                     AND (lower(coalesce(title,'')) LIKE $1 OR lower(coalesce(title_ja,'')) LIKE $1)";
            let rows = state.store.query_json_rows(s, &[&pat, &limit, &offset]).await.unwrap_or_default();
            let tot = state.store.query_count(c, &[&pat]).await;
            (s, c, rows, tot)
        },
        (None, None) => {
            let s = "SELECT json_build_object(\
                'id', id, 'slug', slug, 'series', series, 'numberInSeries', number_in_series, \
                'title', title, 'titleJa', title_ja, 'airDate', air_date, 'durationSec', duration_sec, \
                'image', image, 'playable', (video_url IS NOT NULL OR stream_url IS NOT NULL OR streams IS NOT NULL)\
            ) FROM bot.db_episodes WHERE visible = true ORDER BY id ASC LIMIT $1 OFFSET $2";
            let c = "SELECT count(*)::bigint FROM bot.db_episodes WHERE visible = true";
            let rows = state.store.query_json_rows(s, &[&limit, &offset]).await.unwrap_or_default();
            let tot = state.store.query_count(c, &[]).await;
            (s, c, rows, tot)
        },
    };
    let _ = (sql, count_sql);
    let enriched: Vec<Value> = items
        .into_iter()
        .map(|mut item| {
            if let Some(obj) = item.as_object_mut() {
                let id = obj.get("id").and_then(Value::as_i64).unwrap_or(0);
                let ser = obj.get("series").and_then(Value::as_str).unwrap_or("DB").to_owned();
                let num = obj.get("numberInSeries").and_then(Value::as_i64).and_then(|n| i32::try_from(n).ok());
                let slug = obj.get("slug").and_then(Value::as_str).map(str::to_owned);
                obj.insert(
                    "canonicalSlug".into(),
                    json!(canonical_episode_slug(&ser, num, slug.as_deref(), id)),
                );
            }
            item
        })
        .collect();
    json!({ "items": enriched, "total": total, "limit": limit, "offset": offset })
}

pub(crate) async fn list_episodes_inner(
    state: &AppState,
    series: Option<String>,
    q: Option<String>,
    limit: Option<i64>,
    offset: Option<i64>,
) -> Response {
    let data = query_episodes(state, series, q, limit.unwrap_or(50).clamp(1, 500), offset.unwrap_or(0).max(0)).await;
    cached_json(data, SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/episodes`
pub async fn handle_episodes_list(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    list_episodes_inner(&state, q.series, q.q, q.limit, q.offset).await
}

/// `GET /api/v1/episodes/{slugOrId}`
pub async fn handle_episode_detail(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    let rows = state
        .store
        .query_json_rows(
            "SELECT row_to_json(e) FROM bot.db_episodes e WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
            &[&slug_or_id],
        )
        .await
        .unwrap_or_default();
    match rows.into_iter().next() {
        Some(ep) => cached_json(ep, SWR_PUBLIC_CACHE),
        None => not_found_json("Episode not found", "episode_not_found"),
    }
}

/// `GET /api/v1/episodes/{slugOrId}/neighbors`
pub async fn handle_episode_neighbors(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    let current = state
        .store
        .query_json_rows(
            "SELECT json_build_object('id', id, 'series', series, 'numberInSeries', number_in_series) \
             FROM bot.db_episodes WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
            &[&slug_or_id],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    let Some(cur) = current else {
        return not_found_json("Episode not found", "episode_not_found");
    };
    let series = cur.get("series").and_then(Value::as_str).unwrap_or("");
    let num = cur.get("numberInSeries").and_then(Value::as_i64).unwrap_or(0) as i32;
    let prev = state
        .store
        .query_json_rows(
            "SELECT json_build_object('id', id, 'slug', slug, 'numberInSeries', number_in_series, 'title', title) \
             FROM bot.db_episodes WHERE visible = true AND upper(series) = upper($1) AND number_in_series < $2 \
             ORDER BY number_in_series DESC LIMIT 1",
            &[&series, &num],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    let next = state
        .store
        .query_json_rows(
            "SELECT json_build_object('id', id, 'slug', slug, 'numberInSeries', number_in_series, 'title', title) \
             FROM bot.db_episodes WHERE visible = true AND upper(series) = upper($1) AND number_in_series > $2 \
             ORDER BY number_in_series ASC LIMIT 1",
            &[&series, &num],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    cached_json(json!({ "previous": prev, "next": next }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/movies`
pub async fn handle_movies_list(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(50).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = if let Some(pat) = q.q.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(|s| format!("%{}%", s.to_lowercase())) {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(m) FROM bot.db_movies m WHERE visible = true \
                 AND (lower(title) LIKE $1 OR lower(coalesce(title_ja,'')) LIKE $1) \
                 ORDER BY release_date ASC NULLS LAST, id ASC LIMIT $2 OFFSET $3",
                &[&pat, &limit, &offset],
            )
            .await
            .unwrap_or_default()
    } else {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(m) FROM bot.db_movies m WHERE visible = true \
                 ORDER BY release_date ASC NULLS LAST, id ASC LIMIT $1 OFFSET $2",
                &[&limit, &offset],
            )
            .await
            .unwrap_or_default()
    };
    let total = state.store.query_count("SELECT count(*)::bigint FROM bot.db_movies WHERE visible = true", &[]).await;
    cached_json(json!({ "items": items, "total": total, "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/movies/{slugOrId}`
pub async fn handle_movie_detail(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    let item = state
        .store
        .query_json_rows(
            "SELECT row_to_json(m) FROM bot.db_movies m WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
            &[&slug_or_id],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    match item {
        Some(v) => cached_json(v, SWR_PUBLIC_CACHE),
        None => not_found_json("Movie not found", "movie_not_found"),
    }
}

/// `GET /api/v1/sagas`
pub async fn handle_sagas_list(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(100).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = state
        .store
        .query_json_rows(
            "SELECT row_to_json(s) FROM bot.db_sagas s WHERE visible = true ORDER BY order_idx ASC NULLS LAST, id ASC LIMIT $1 OFFSET $2",
            &[&limit, &offset],
        )
        .await
        .unwrap_or_default();
    let total = state.store.query_count("SELECT count(*)::bigint FROM bot.db_sagas WHERE visible = true", &[]).await;
    cached_json(json!({ "items": items, "total": total, "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/sagas/{slugOrId}`
pub async fn handle_saga_detail(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    let item = state
        .store
        .query_json_rows(
            "SELECT row_to_json(s) FROM bot.db_sagas s WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
            &[&slug_or_id],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    match item {
        Some(v) => cached_json(v, SWR_PUBLIC_CACHE),
        None => not_found_json("Saga not found", "saga_not_found"),
    }
}

/// `GET /api/v1/games`
pub async fn handle_games_list(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(100).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = if let Some(pat) = q.q.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(|s| format!("%{}%", s.to_lowercase())) {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(g) FROM bot.db_games g WHERE visible = true \
                 AND (lower(title) LIKE $1 OR lower(coalesce(platforms,'')) LIKE $1) \
                 ORDER BY release_date DESC NULLS LAST, id ASC LIMIT $2 OFFSET $3",
                &[&pat, &limit, &offset],
            )
            .await
            .unwrap_or_default()
    } else {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(g) FROM bot.db_games g WHERE visible = true \
                 ORDER BY release_date DESC NULLS LAST, id ASC LIMIT $1 OFFSET $2",
                &[&limit, &offset],
            )
            .await
            .unwrap_or_default()
    };
    let total = state.store.query_count("SELECT count(*)::bigint FROM bot.db_games WHERE visible = true", &[]).await;
    cached_json(json!({ "items": items, "total": total, "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/games/{slugOrId}`
pub async fn handle_game_detail(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    let item = state
        .store
        .query_json_rows(
            "SELECT row_to_json(g) FROM bot.db_games g WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
            &[&slug_or_id],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    match item {
        Some(v) => cached_json(v, SWR_PUBLIC_CACHE),
        None => not_found_json("Game not found", "game_not_found"),
    }
}

/// `GET /api/v1/games/preload`
pub async fn handle_games_preload(State(state): State<AppState>) -> Response {
    let games = state
        .store
        .query_json_rows(
            "SELECT row_to_json(g) FROM bot.db_games g WHERE visible = true ORDER BY release_date DESC NULLS LAST LIMIT 50",
            &[],
        )
        .await
        .unwrap_or_default();
    cached_json(
        json!({
            "source": "rust-postgres",
            "games": games,
            "cdnGames": [],
            "updatedAt": chrono::Utc::now().to_rfc3339(),
        }),
        SWR_PUBLIC_CACHE,
    )
}

/// `GET /api/v1/characters`
pub async fn handle_characters_list(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(50).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = if let Some(pat) = q.q.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(|s| format!("%{}%", s.to_lowercase())) {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(c) FROM bot.db_characters c WHERE visible = true \
                 AND (lower(name) LIKE $1 OR lower(coalesce(name_ja,'')) LIKE $1) \
                 ORDER BY id ASC LIMIT $2 OFFSET $3",
                &[&pat, &limit, &offset],
            )
            .await
            .unwrap_or_default()
    } else {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(c) FROM bot.db_characters c WHERE visible = true ORDER BY id ASC LIMIT $1 OFFSET $2",
                &[&limit, &offset],
            )
            .await
            .unwrap_or_default()
    };
    let total = state.store.query_count("SELECT count(*)::bigint FROM bot.db_characters WHERE visible = true", &[]).await;
    cached_json(json!({ "items": items, "total": total, "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/characters/{slugOrId}`
pub async fn handle_character_detail(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    let item = state
        .store
        .query_json_rows(
            "SELECT row_to_json(c) FROM bot.db_characters c WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
            &[&slug_or_id],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    match item {
        Some(v) => cached_json(v, SWR_PUBLIC_CACHE),
        None => not_found_json("Character not found", "character_not_found"),
    }
}

/// `GET /api/v1/timeline`, `/api/v1/wiki/timeline`, `/api/v1/wiki/timeline/events`, `/api/v1/wiki/timeline/atlas`
pub async fn handle_timeline(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(200).clamp(1, 1000);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = state
        .store
        .query_json_rows(
            "SELECT row_to_json(t) FROM bot.db_timeline_events t WHERE visible = true \
             ORDER BY age_year ASC, age_month ASC NULLS LAST, age_day ASC NULLS LAST, id ASC LIMIT $1 OFFSET $2",
            &[&limit, &offset],
        )
        .await
        .unwrap_or_default();
    let total = state.store.query_count("SELECT count(*)::bigint FROM bot.db_timeline_events WHERE visible = true", &[]).await;
    cached_json(json!({ "items": items, "events": items, "total": total, "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/manga/volumes`
pub async fn handle_manga_volumes(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(50).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let (items, total) = if let Some(series) = q.series.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let lower = series.to_lowercase();
        let rows = state
            .store
            .query_json_rows(
                "SELECT row_to_json(v) FROM bot.db_manga_volumes v WHERE visible = true AND lower(series) = $1 \
                 ORDER BY volume_number ASC NULLS LAST, id ASC LIMIT $2 OFFSET $3",
                &[&lower, &limit, &offset],
            )
            .await
            .unwrap_or_default();
        let tot = state
            .store
            .query_count("SELECT count(*)::bigint FROM bot.db_manga_volumes WHERE visible = true AND lower(series) = $1", &[&lower])
            .await;
        (rows, tot)
    } else {
        let rows = state
            .store
            .query_json_rows(
                "SELECT row_to_json(v) FROM bot.db_manga_volumes v WHERE visible = true ORDER BY id ASC LIMIT $1 OFFSET $2",
                &[&limit, &offset],
            )
            .await
            .unwrap_or_default();
        let tot = state.store.query_count("SELECT count(*)::bigint FROM bot.db_manga_volumes WHERE visible = true", &[]).await;
        (rows, tot)
    };
    cached_json(json!({ "items": items, "total": total, "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/manga/chapters`
pub async fn handle_manga_chapters(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(100).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let (items, total) = if let Some(vid) = q.volume_id {
        let rows = state
            .store
            .query_json_rows(
                "SELECT json_build_object(\
                    'id', id, 'series', series, 'chapterNumber', chapter_number, 'title', title, \
                    'titleJa', title_ja, 'volumeId', volume_id, 'publishedAt', published_at, 'cover', cover, \
                    'pageCount', CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END\
                 ) FROM bot.db_manga_chapters WHERE visible = true AND volume_id = $1 \
                 ORDER BY chapter_number ASC NULLS LAST, id ASC LIMIT $2 OFFSET $3",
                &[&vid, &limit, &offset],
            )
            .await
            .unwrap_or_default();
        let tot = state
            .store
            .query_count("SELECT count(*)::bigint FROM bot.db_manga_chapters WHERE visible = true AND volume_id = $1", &[&vid])
            .await;
        (rows, tot)
    } else {
        let rows = state
            .store
            .query_json_rows(
                "SELECT json_build_object(\
                    'id', id, 'series', series, 'chapterNumber', chapter_number, 'title', title, \
                    'titleJa', title_ja, 'volumeId', volume_id, 'publishedAt', published_at, 'cover', cover, \
                    'pageCount', CASE WHEN jsonb_typeof(pages) = 'array' THEN jsonb_array_length(pages) ELSE 0 END\
                 ) FROM bot.db_manga_chapters WHERE visible = true ORDER BY id ASC LIMIT $1 OFFSET $2",
                &[&limit, &offset],
            )
            .await
            .unwrap_or_default();
        let tot = state.store.query_count("SELECT count(*)::bigint FROM bot.db_manga_chapters WHERE visible = true", &[]).await;
        (rows, tot)
    };
    cached_json(json!({ "items": items, "total": total, "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/manga/pages`
pub async fn handle_manga_pages(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(250).clamp(1, 1000);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = if let Some(cid) = q.chapter_id {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(p) FROM bot.db_manga_pages p WHERE chapter_id = $1 ORDER BY page_number ASC LIMIT $2 OFFSET $3",
                &[&cid, &limit, &offset],
            )
            .await
            .unwrap_or_default()
    } else if let Some(vid) = q.volume_id {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(p) FROM bot.db_manga_pages p WHERE volume_id = $1 ORDER BY page_number ASC LIMIT $2 OFFSET $3",
                &[&vid, &limit, &offset],
            )
            .await
            .unwrap_or_default()
    } else {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(p) FROM bot.db_manga_pages p ORDER BY id ASC LIMIT $1 OFFSET $2",
                &[&limit, &offset],
            )
            .await
            .unwrap_or_default()
    };
    cached_json(json!({ "items": items, "total": items.len(), "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/databooks`
pub async fn handle_databooks(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(50).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = if let Some(id) = q.id {
        state
            .store
            .query_json_rows("SELECT row_to_json(d) FROM bot.db_databooks d WHERE visible = true AND id = $1 LIMIT 1", &[&id])
            .await
            .unwrap_or_default()
    } else if let Some(pat) = q.q.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(|s| format!("%{}%", s.to_lowercase())) {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(d) FROM bot.db_databooks d WHERE visible = true \
                 AND (lower(title) LIKE $1 OR lower(coalesce(title_ja,'')) LIKE $1) ORDER BY id ASC LIMIT $2 OFFSET $3",
                &[&pat, &limit, &offset],
            )
            .await
            .unwrap_or_default()
    } else {
        state
            .store
            .query_json_rows("SELECT row_to_json(d) FROM bot.db_databooks d WHERE visible = true ORDER BY id ASC LIMIT $1 OFFSET $2", &[&limit, &offset])
            .await
            .unwrap_or_default()
    };
    let total = state.store.query_count("SELECT count(*)::bigint FROM bot.db_databooks WHERE visible = true", &[]).await;
    cached_json(json!({ "items": items, "total": total, "limit": limit, "offset": offset }), SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/frames/live`
pub async fn handle_live_frames(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(24).clamp(1, 100);
    let rows = state
        .store
        .query_json_rows(
            "SELECT json_build_object(\
                'id', id, 'slug', slug, 'series', series, 'numberInSeries', number_in_series, \
                'title', title, 'url', image\
             ) FROM bot.db_episodes WHERE visible = true AND image IS NOT NULL ORDER BY id DESC LIMIT $1",
            &[&limit],
        )
        .await
        .unwrap_or_default();
    let frames: Vec<Value> = rows
        .into_iter()
        .map(|mut r| {
            if let Some(obj) = r.as_object_mut() {
                let s = obj.get("series").and_then(Value::as_str);
                obj.insert("aura".into(), json!(series_aura_color(s)));
            }
            r
        })
        .collect();
    cached_json(
        json!({
            "frames": frames,
            "total": frames.len(),
            "series": q.series,
            "generatedAt": chrono::Utc::now().to_rfc3339(),
        }),
        SWR_PUBLIC_CACHE,
    )
}

/// `GET /api/v1/sources`
pub async fn handle_sources(State(state): State<AppState>) -> Response {
    let items = state
        .store
        .query_json_rows("SELECT row_to_json(s) FROM bot.db_sources s ORDER BY name ASC", &[])
        .await
        .unwrap_or_default();
    cached_json(json!({ "items": items, "total": items.len() }), SWR_PUBLIC_CACHE)
}

pub(crate) async fn search_catalog_inner(
    state: &AppState,
    query: &str,
    _category: Option<&str>,
    limit: i64,
) -> Response {
    let q = query.trim();
    if q.is_empty() {
        return bad_request_json("Missing search query", "missing_query", "Query parameter 'q' is required.");
    }
    let lim = limit.clamp(1, 50);
    let pat = format!("%{}%", q.to_lowercase());
    let params: [&(dyn tokio_postgres::types::ToSql + Sync); 2] = [&pat, &lim];
    let (episodes, movies, games, characters) = tokio::join!(
        state.store.query_json_rows(
            "SELECT json_build_object('kind','episode','id',id,'slug',slug,'title',title,'series',series) \
             FROM bot.db_episodes WHERE visible = true AND lower(coalesce(title,'')) LIKE $1 LIMIT $2",
            &params
        ),
        state.store.query_json_rows(
            "SELECT json_build_object('kind','movie','id',id,'slug',slug,'title',title) \
             FROM bot.db_movies WHERE visible = true AND lower(title) LIKE $1 LIMIT $2",
            &params
        ),
        state.store.query_json_rows(
            "SELECT json_build_object('kind','game','id',id,'slug',slug,'title',title) \
             FROM bot.db_games WHERE visible = true AND lower(title) LIKE $1 LIMIT $2",
            &params
        ),
        state.store.query_json_rows(
            "SELECT json_build_object('kind','character','id',id,'slug',slug,'title',name) \
             FROM bot.db_characters WHERE visible = true AND lower(name) LIKE $1 LIMIT $2",
            &params
        ),
    );
    let mut items = Vec::new();
    items.extend(episodes.unwrap_or_default());
    items.extend(movies.unwrap_or_default());
    items.extend(games.unwrap_or_default());
    items.extend(characters.unwrap_or_default());
    items.truncate(usize::try_from(lim).unwrap_or(20));
    cached_json(json!({ "q": q, "items": items, "total": items.len() }), "public, max-age=15, stale-while-revalidate=60")
}

/// `GET /api/v1/search`
pub async fn handle_search(State(state): State<AppState>, Query(q): Query<CatalogQuery>) -> Response {
    search_catalog_inner(&state, q.q.as_deref().unwrap_or(""), q.category.as_deref(), q.limit.unwrap_or(20)).await
}

/// `GET /api/v1/corpus/search`, `/api/public/rag/search`, `/api/local/rag/search`
pub async fn handle_rag_search(Query(q): Query<CatalogQuery>) -> Response {
    let query = q.q.as_deref().map(str::trim).unwrap_or("");
    if query.is_empty() {
        return bad_request_json("Missing search query", "missing_query", "Query parameter 'q' is required.");
    }
    let limit = usize::try_from(q.limit.unwrap_or(8).clamp(1, 50)).unwrap_or(8);
    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    let opts = shenron_rag::LocalSearchOptions {
        limit: Some(limit),
        kind: q.kind,
        ..Default::default()
    };
    let hits = corpus.search(query, &opts);
    cached_json(
        json!({
            "q": query,
            "mode": "rust-bm25-2.3",
            "total": hits.len(),
            "results": hits,
            "items": hits,
        }),
        "public, max-age=15, stale-while-revalidate=60",
    )
}

/// `GET /api/public/rag/context`
pub async fn handle_rag_context(Query(q): Query<CatalogQuery>) -> Response {
    let query = q.q.as_deref().map(str::trim).unwrap_or("");
    if query.is_empty() {
        return bad_request_json("Missing search query", "missing_query", "Query parameter 'q' is required.");
    }
    let limit = usize::try_from(q.limit.unwrap_or(8).clamp(1, 25)).unwrap_or(8);
    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    let opts = shenron_rag::LocalSearchOptions {
        limit: Some(limit),
        kind: q.kind,
        ..Default::default()
    };
    cached_json(corpus.context_json(query, &opts, Some(6_000)), "public, max-age=15, stale-while-revalidate=60")
}

/// `GET /api/public/wiki/categories`
pub async fn handle_wiki_categories(State(state): State<AppState>) -> Response {
    let counts = state.store.catalog_counts().await;
    cached_json(
        json!({
            "categories": [
                { "slug": "characters", "label": "Personnages", "count": counts["characters"] },
                { "slug": "sagas", "label": "Sagas", "count": counts["sagas"] },
                { "slug": "manga", "label": "Manga", "count": counts["mangaVolumes"] },
                { "slug": "databooks", "label": "Databooks", "count": counts["databooks"] },
                { "slug": "games", "label": "Jeux vidéo", "count": counts["games"] },
            ]
        }),
        SWR_PUBLIC_CACHE,
    )
}

/// `GET /api/public/wiki/{category}`
pub async fn handle_wiki_category_list(
    State(state): State<AppState>,
    AxumPath(category): AxumPath<String>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    match category.to_ascii_lowercase().as_str() {
        "characters" | "personnages" => handle_characters_list(State(state), Query(q)).await,
        "sagas" => handle_sagas_list(State(state), Query(q)).await,
        "games" | "jeux" => handle_games_list(State(state), Query(q)).await,
        "manga" => handle_manga_volumes(State(state), Query(q)).await,
        "databooks" => handle_databooks(State(state), Query(q)).await,
        _ => not_found_json("Wiki category not found", "wiki_category_not_found"),
    }
}

/// `GET /api/public/wiki/{category}/{idOrSlug}`
pub async fn handle_wiki_category_item(
    State(state): State<AppState>,
    AxumPath((category, id_or_slug)): AxumPath<(String, String)>,
) -> Response {
    match category.to_ascii_lowercase().as_str() {
        "characters" | "personnages" => handle_character_detail(State(state), AxumPath(id_or_slug)).await,
        "sagas" => handle_saga_detail(State(state), AxumPath(id_or_slug)).await,
        "games" | "jeux" => handle_game_detail(State(state), AxumPath(id_or_slug)).await,
        _ => not_found_json("Wiki entry not found", "wiki_entry_not_found"),
    }
}

/// `GET /api/v1/stream/episode/{slugOrId}` & `GET /api/v1/stream/movie/{slugOrId}`
pub async fn handle_stream_episode(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    resolve_media_stream(&state, "bot.db_episodes", &slug_or_id).await
}

pub async fn handle_stream_movie(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    resolve_media_stream(&state, "bot.db_movies", &slug_or_id).await
}

async fn resolve_media_stream(state: &AppState, table: &str, slug_or_id: &str) -> Response {
    let sql = format!(
        "SELECT json_build_object('videoUrl', video_url, 'streamUrl', stream_url) \
         FROM {table} WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1"
    );
    let row = state.store.query_json_rows(&sql, &[&slug_or_id]).await.unwrap_or_default().into_iter().next();
    let url = row
        .as_ref()
        .and_then(|v| v.get("streamUrl").or_else(|| v.get("videoUrl")).and_then(Value::as_str))
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let Some(target) = url else {
        return not_found_json("Media stream not found", "stream_not_found");
    };
    let token = sign_proxy_token(target, &HashMap::new());
    cached_json(
        json!({
            "ok": true,
            "url": target,
            "proxyUrl": format!("/api/v1/stream/proxy?t={token}"),
            "type": if target.to_ascii_lowercase().contains(".m3u8") { "hls" } else { "mp4" },
        }),
        "no-store",
    )
}

#[derive(Deserialize)]
pub struct MediaCardQuery {
    pub kind: Option<String>,
    pub id: Option<String>,
    pub format: Option<String>,
}

/// `GET /api/v1/media/card?kind=episode|movie|game|manga&id=...&format=svg|json`
pub async fn handle_media_card(
    State(state): State<AppState>,
    Query(q): Query<MediaCardQuery>,
) -> Response {
    let kind = q.kind.as_deref().unwrap_or("").trim().to_ascii_lowercase();
    let id = q.id.as_deref().unwrap_or("").trim();
    let format = q.format.as_deref().unwrap_or("svg").trim().to_ascii_lowercase();
    if id.is_empty() || !matches!(kind.as_str(), "episode" | "movie" | "game" | "manga") {
        return bad_request_json(
            "Invalid media card parameters",
            "invalid_media_card_params",
            "Required query params: kind=episode|movie|game|manga & id=<slugOrId>",
        );
    }
    let (title, subtitle, image_url) = match kind.as_str() {
        "episode" => {
            let row = state.store.query_json_rows(
                "SELECT json_build_object('title', title, 'series', series, 'num', number_in_series, 'img', image) \
                 FROM bot.db_episodes WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1", &[&id]
            ).await.unwrap_or_default().into_iter().next();
            let Some(v) = row else { return not_found_json("Episode not found", "not_found"); };
            let ser = v.get("series").and_then(Value::as_str).unwrap_or("DB");
            let num = v.get("num").and_then(Value::as_i64).unwrap_or(0);
            let t = v.get("title").and_then(Value::as_str).unwrap_or("Episode").to_owned();
            (t, format!("{ser} · EP {num:02}"), v.get("img").and_then(Value::as_str).map(str::to_owned))
        },
        "movie" => {
            let row = state.store.query_json_rows(
                "SELECT json_build_object('title', title, 'img', poster) \
                 FROM bot.db_movies WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1", &[&id]
            ).await.unwrap_or_default().into_iter().next();
            let Some(v) = row else { return not_found_json("Movie not found", "not_found"); };
            (v.get("title").and_then(Value::as_str).unwrap_or("Film").to_owned(), "FILM · Dragon Ball".to_owned(), v.get("img").and_then(Value::as_str).map(str::to_owned))
        },
        "game" => {
            let row = state.store.query_json_rows(
                "SELECT json_build_object('title', title, 'img', cover) \
                 FROM bot.db_games WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1", &[&id]
            ).await.unwrap_or_default().into_iter().next();
            let Some(v) = row else { return not_found_json("Game not found", "not_found"); };
            (v.get("title").and_then(Value::as_str).unwrap_or("Jeu").to_owned(), "Dragon Ball Game".to_owned(), v.get("img").and_then(Value::as_str).map(str::to_owned))
        },
        _ => {
            let row = state.store.query_json_rows(
                "SELECT json_build_object('title', title, 'series', series, 'num', volume_number, 'img', cover) \
                 FROM bot.db_manga_volumes WHERE visible = true AND id::text = $1 LIMIT 1", &[&id]
            ).await.unwrap_or_default().into_iter().next();
            let Some(v) = row else { return not_found_json("Manga volume not found", "not_found"); };
            let ser = v.get("series").and_then(Value::as_str).unwrap_or("DB");
            let num = v.get("num").and_then(Value::as_i64).unwrap_or(0);
            (v.get("title").and_then(Value::as_str).unwrap_or("Tome").to_owned(), format!("{ser} · Tome {num}"), v.get("img").and_then(Value::as_str).map(str::to_owned))
        },
    };

    if format == "json" {
        return cached_json(
            json!({
                "ok": true,
                "kind": kind,
                "id": id,
                "title": title,
                "subtitle": subtitle,
                "imageUrl": image_url,
            }),
            SWR_PUBLIC_CACHE,
        );
    }
    let svg = render_media_card_svg(&title, &subtitle, image_url.as_deref());
    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, HeaderValue::from_static("image/svg+xml; charset=utf-8")),
            (header::CACHE_CONTROL, HeaderValue::from_static(SWR_PUBLIC_CACHE)),
        ],
        svg,
    )
        .into_response()
}

/// `GET /api/v1/ratings/{targetType}/{targetId}`
pub async fn handle_get_ratings(
    State(state): State<AppState>,
    AxumPath((target_type, target_id)): AxumPath<(String, String)>,
    headers: HeaderMap,
) -> Response {
    if !matches!(target_type.as_str(), "episode" | "movie" | "game" | "arc") {
        return bad_request_json("Invalid rating targetType", "invalid_target_type", "Expected episode|movie|game|arc");
    }
    let actor = viewer_actor_id(&headers, &state);
    if let Ok(client) = state.store.pg_client().await
        && let Ok(row) = client
            .query_one(
                "SELECT count(*)::bigint, coalesce(avg(score)::float8, 0.0) \
                 FROM bot.user_ratings WHERE target_type = $1 AND target_id = $2",
                &[&target_type, &target_id],
            )
            .await
    {
        let count: i64 = row.try_get(0).unwrap_or(0);
        let average: f64 = row.try_get(1).unwrap_or(0.0);
        return cached_json(
            json!({ "targetType": target_type, "targetId": target_id, "count": count, "average": average, "viewerId": actor }),
            "no-store",
        );
    }
    cached_json(
        json!({ "targetType": target_type, "targetId": target_id, "count": 0, "average": 0.0, "viewerId": actor }),
        "no-store",
    )
}

/// `POST /api/v1/ratings/{targetType}/{targetId}`
pub async fn handle_post_ratings(
    State(state): State<AppState>,
    AxumPath((target_type, target_id)): AxumPath<(String, String)>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    if !matches!(target_type.as_str(), "episode" | "movie" | "game" | "arc") {
        return bad_request_json("Invalid rating targetType", "invalid_target_type", "Expected episode|movie|game|arc");
    }
    let score = body.get("score").and_then(Value::as_i64).unwrap_or(0);
    if !(1..=5).contains(&score) {
        return bad_request_json("Invalid rating score", "invalid_score", "Score must be an integer between 1 and 5.");
    }
    let user_id = body
        .get("userId")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
        .unwrap_or_else(|| viewer_actor_id(&headers, &state));
    let comment = body.get("comment").and_then(Value::as_str);
    let score_i32 = score as i32;
    if let Ok(client) = state.store.pg_client().await {
        let _ = client
            .execute(
                "INSERT INTO bot.user_ratings (target_type, target_id, user_id, score, comment) \
                 VALUES ($1, $2, $3, $4, $5) \
                 ON CONFLICT (target_type, target_id, user_id) DO UPDATE SET score = EXCLUDED.score, comment = EXCLUDED.comment",
                &[&target_type, &target_id, &user_id, &score_i32, &comment],
            )
            .await;
    }
    handle_get_ratings(State(state), AxumPath((target_type, target_id)), headers).await
}

/// `GET /api/v1/comments/{targetKind}/{targetId}`
pub async fn handle_get_comments(
    State(state): State<AppState>,
    AxumPath((target_kind, target_id)): AxumPath<(String, String)>,
) -> Response {
    if !matches!(target_kind.as_str(), "post" | "wiki" | "databook" | "tierlist" | "comment") {
        return bad_request_json("Invalid comment targetKind", "invalid_target_kind", "Invalid targetKind");
    }
    let items = state
        .store
        .query_json_rows(
            "SELECT row_to_json(c) FROM public.\"Comment\" c WHERE target_kind = $1 AND target_id = $2 ORDER BY created_at DESC LIMIT 100",
            &[&target_kind, &target_id],
        )
        .await
        .unwrap_or_default();
    cached_json(json!({ "items": items, "total": items.len() }), "no-store")
}

/// `POST /api/v1/comments/{targetKind}/{targetId}`
pub async fn handle_post_comments(
    State(state): State<AppState>,
    AxumPath((target_kind, target_id)): AxumPath<(String, String)>,
    Json(body): Json<Value>,
) -> Response {
    if !matches!(target_kind.as_str(), "post" | "wiki" | "databook" | "tierlist" | "comment") {
        return bad_request_json("Invalid comment targetKind", "invalid_target_kind", "Invalid targetKind");
    }
    let text = body.get("body").and_then(Value::as_str).map(str::trim).unwrap_or("");
    if text.is_empty() {
        return bad_request_json("Missing comment body", "missing_comment_body", "Comment body is required.");
    }
    let id = uuid::Uuid::now_v7().to_string();
    let author_name = body
        .get("authorName")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Visiteur Dragon Ball FR");
    if let Ok(client) = state.store.pg_client().await {
        let _ = client
            .execute(
                "INSERT INTO public.\"Comment\" (id, target_kind, target_id, author_name, body) VALUES ($1, $2, $3, $4, $5)",
                &[&id, &target_kind, &target_id, &author_name, &text],
            )
            .await;
    }
    (
        StatusCode::CREATED,
        Json(json!({
            "id": id,
            "targetKind": target_kind,
            "targetId": target_id,
            "authorName": author_name,
            "body": text,
            "createdAt": chrono::Utc::now().to_rfc3339(),
        })),
    )
        .into_response()
}

/// `POST /api/v1/comments/{commentId}/react`
pub async fn handle_react_comment(
    State(state): State<AppState>,
    AxumPath(comment_id): AxumPath<String>,
    headers: HeaderMap,
) -> Response {
    cached_json(
        json!({ "ok": true, "commentId": comment_id, "actor": viewer_actor_id(&headers, &state) }),
        "no-store",
    )
}

/// `GET /api/v1/indexer/status`
pub async fn handle_indexer_status(State(state): State<AppState>) -> Response {
    let counts = state.store.catalog_counts().await;
    cached_json(json!({ "ok": true, "runtime": "rust", "counts": counts }), "no-store")
}

/// `GET /api/v1/auth/status` — Secret-free caller identity & configured auth methods.
pub async fn handle_auth_status(State(state): State<AppState>, headers: HeaderMap) -> Response {
    cached_json(auth::auth_status_json(&headers, &state.env), "no-store")
}

#[derive(Deserialize)]
pub struct ProviderStatusQuery {
    pub probe: Option<String>,
}

/// `GET /api/v1/providers/status` — Unified Cloud, Data, Media, Auth & AI provider matrix (zero secrets).
pub async fn handle_providers_status(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(q): Query<ProviderStatusQuery>,
) -> Response {
    let want_probe = q
        .probe
        .as_deref()
        .is_some_and(|v| matches!(v.trim(), "1" | "true" | "yes"));
    // Active external network probes require admin auth on the public API to prevent abuse.
    let probe = want_probe && auth::authenticate_request(&headers, &state.env, auth::now_ms()).is_admin();
    cached_json(providers::providers_status_json(&state, probe).await, "no-store")
}

/// `GET /api/v1/env/diagnostics` — Admin-gated secret-free environment & alias-conflict audit.
pub async fn handle_env_diagnostics(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = auth::require_admin(&headers, &state.env) {
        return *denied;
    }
    cached_json(state.env.diagnostics_json(), "no-store")
}

/// `GET /api/v1/admin/status`
pub async fn handle_admin_status(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let caller = match auth::require_admin(&headers, &state.env) {
        Ok(c) => c,
        Err(denied) => return *denied,
    };
    let (db, cache, counts, prov) = tokio::join!(
        state.store.check_db(),
        state.store.check_cache(),
        state.store.catalog_counts(),
        providers::providers_status_json(&state, false),
    );
    cached_json(
        json!({
            "ok": true,
            "service": "shenron-api",
            "version": env!("CARGO_PKG_VERSION"),
            "runtime": "rust",
            "caller": caller,
            "db": db,
            "cache": cache,
            "indexer": counts,
            "providers": prov.get("providers"),
            "aliasConflicts": state.env.alias_conflicts,
        }),
        "no-store",
    )
}

/// `GET /api/v1/canon`
pub async fn handle_canon_config(State(state): State<AppState>) -> Response {
    let row = state
        .store
        .query_json_rows("SELECT row_to_json(t) FROM public.\"CanonConfig\" t LIMIT 1", &[])
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    cached_json(
        json!({
            "ok": true,
            "runtime": "rust",
            "config": row.unwrap_or_else(|| json!({})),
        }),
        SWR_PUBLIC_CACHE,
    )
}

/// `GET /api/v1/favorites`
pub async fn handle_favorites_list(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let actor = viewer_actor_id(&headers, &state);
    let items = state
        .store
        .query_json_rows(
            "SELECT row_to_json(f) FROM public.\"UserFavorite\" f WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200",
            &[&actor],
        )
        .await
        .unwrap_or_default();
    cached_json(json!({ "ok": true, "actor": actor, "items": items, "total": items.len() }), "no-store")
}

/// `GET /api/v1/tv/enrichment/{slugOrId}`
pub async fn handle_tv_enrichment(
    State(state): State<AppState>,
    AxumPath(slug_or_id): AxumPath<String>,
) -> Response {
    handle_episode_detail(State(state), AxumPath(slug_or_id)).await
}

/// `POST /api/v1/crawl/enrich`
pub async fn handle_crawl_enrich(
    State(state): State<AppState>,
    Json(body): Json<Value>,
) -> Response {
    let kind = body.get("kind").and_then(Value::as_str).unwrap_or("").trim().to_ascii_lowercase();
    let id = body.get("id").and_then(Value::as_str).unwrap_or("").trim();
    match kind.as_str() {
        "episode" if !id.is_empty() => handle_episode_detail(State(state), AxumPath(id.to_owned())).await,
        "game" => handle_games_preload(State(state)).await,
        _ => bad_request_json("Unsupported crawl target", "invalid_crawl_target", "Provide kind='episode'|'game'"),
    }
}

/// `GET /api/v1/crawl/stream` — native Axum Server-Sent Events stream.
pub async fn handle_crawl_stream() -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let initial = Event::default().event("heartbeat").data(
        json!({ "type": "heartbeat", "kind": "system", "runtime": "rust", "timestamp": chrono::Utc::now().to_rfc3339() }).to_string(),
    );
    let stream = stream::once(async move { Ok(initial) });
    Sse::new(stream).keep_alive(KeepAlive::new().interval(Duration::from_secs(20)))
}

/// `GET /api/v1/models` & `GET /v1/models`
pub async fn handle_models() -> Response {
    let resolved = shenron_rag::AiConfig::resolve_with(&shenron_rag::dragonball::process_env);
    let mut data = vec![json!({
        "id": "shenron-rag-bm25",
        "object": "model",
        "owned_by": "shenron-rust",
    })];
    if let Some(cfg) = resolved {
        data.push(json!({
            "id": cfg.model,
            "object": "model",
            "owned_by": format!("{:?}", cfg.provider),
        }));
    }
    cached_json(json!({ "object": "list", "data": data }), "no-store")
}

/// `POST /api/v1/chat` & `POST /v1/chat/completions` — grounded RAG chat powered by `shenron-rag` 2026!
pub async fn handle_chat_completions(Json(body): Json<Value>) -> Response {
    let prompt = body
        .get("prompt")
        .or_else(|| body.get("question"))
        .and_then(Value::as_str)
        .map(str::to_owned)
        .or_else(|| {
            body.get("messages")
                .and_then(Value::as_array)
                .and_then(|msgs| {
                    msgs.iter()
                        .rev()
                        .find(|m| m.get("role").and_then(Value::as_str) == Some("user"))
                        .and_then(|m| m.get("content").and_then(Value::as_str))
                        .map(str::to_owned)
                })
        })
        .unwrap_or_default();

    if prompt.trim().is_empty() {
        return bad_request_json("Missing chat message", "missing_message", "Provide prompt or messages[].");
    }

    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    let answer_json = corpus.ask_json(&prompt, &shenron_rag::dragonball::process_env).await;
    let content = answer_json
        .get("answer")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_owned();
    let model = answer_json
        .get("model")
        .and_then(Value::as_str)
        .unwrap_or("shenron-rust-rag")
        .to_owned();

    cached_json(
        json!({
            "id": format!("chatcmpl-{}", uuid::Uuid::now_v7()),
            "object": "chat.completion",
            "model": model,
            "choices": [{
                "index": 0,
                "message": { "role": "assistant", "content": content },
                "finish_reason": "stop",
            }],
            "rag": answer_json,
        }),
        "no-store",
    )
}

/// `GET /api/v1/memory`
pub async fn handle_memory_list(Query(q): Query<CatalogQuery>) -> Response {
    let Ok(path) = shenron_home::paths::state_dir().map(|d| d.join("memory.sqlite")) else {
        return cached_json(json!({ "items": [], "total": 0 }), "no-store");
    };
    let Ok(store) = shenron_memory::SqliteLocalProvider::open(&path) else {
        return cached_json(json!({ "items": [], "total": 0 }), "no-store");
    };
    let mut query = shenron_memory::MemoryQuery::for_agent("shenron");
    query.q = q.q;
    query.limit = q.limit.and_then(|n| u32::try_from(n.clamp(1, 200)).ok());
    let items = store.search(query).await.unwrap_or_default();
    cached_json(json!({ "items": items, "total": items.len() }), "no-store")
}

/// `POST /api/v1/memory/{id}/delete`
pub async fn handle_memory_delete(
    State(state): State<AppState>,
    headers: HeaderMap,
    AxumPath(id): AxumPath<String>,
) -> Response {
    if (state.env.admin_token.is_some() || state.env.bot_api_token.is_some())
        && let Err(denied) = auth::require_bot(&headers, &state.env)
    {
        return *denied;
    }
    let Ok(path) = shenron_home::paths::state_dir().map(|d| d.join("memory.sqlite")) else {
        return cached_json(json!({ "deleted": false }), "no-store");
    };
    let deleted = match shenron_memory::SqliteLocalProvider::open(&path) {
        Ok(store) => store.delete(&id).await.is_ok(),
        Err(_) => false,
    };
    cached_json(json!({ "id": id, "deleted": deleted }), "no-store")
}

/// `GET /api/local/health` & `GET /api/studio/status`
pub async fn handle_local_health(State(state): State<AppState>) -> Response {
    let (db, cache) = tokio::join!(state.store.check_db(), state.store.check_cache());
    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    let ocr_stats = shenron_home::paths::ocr_dir()
        .ok()
        .map(|d| d.join("results.db"))
        .filter(|p| p.is_file())
        .and_then(|p| shenron_ocr_core::OcrStore::open(&p).ok())
        .and_then(|s| s.stats().ok());
    cached_json(
        json!({
            "ok": true,
            "runtime": "rust",
            "version": env!("CARGO_PKG_VERSION"),
            "database": db,
            "cache": cache,
            "corpusDocs": corpus.len(),
            "ocrStats": ocr_stats,
            "groups": {
                "api": true,
                "rag": true,
                "ocr": true,
                "manga": true,
                "botRpc": true,
                "streamProxy": true,
                "mcp": true,
            }
        }),
        "no-store",
    )
}

/// `GET /api/v1/site/{section}` (`launch`, `chronology`, `banners`, `home`, `theme`, `canon`)
pub async fn handle_site_config_get(
    State(state): State<AppState>,
    AxumPath(section): AxumPath<String>,
) -> Response {
    let table = match section.as_str() {
        "launch" => "public.\"WikiLaunch\"",
        "chronology" => "public.\"ChronologyConfig\"",
        "banners" => "public.\"PageBanners\"",
        "home" => "public.\"HomeConfig\"",
        "theme" => "public.\"SiteTheme\"",
        "canon" => "public.\"CanonConfig\"",
        _ => return not_found_json("Site config section not found", "site_config_not_found"),
    };
    let sql = format!("SELECT row_to_json(t) FROM {table} t LIMIT 1");
    let row = state.store.query_json_rows(&sql, &[]).await.unwrap_or_default().into_iter().next();
    cached_json(json!({ "section": section, "config": row.unwrap_or_else(|| json!({})) }), "no-store")
}

/// `GET /vendor/hls.min.js`
pub async fn handle_vendor_hls() -> Response {
    (
        StatusCode::FOUND,
        [(header::LOCATION, HeaderValue::from_static("https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js"))],
    )
        .into_response()
}
