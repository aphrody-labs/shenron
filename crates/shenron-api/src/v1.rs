// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Complete native Rust `/api/v1/*`, `/api/public/*`, `/api/local/*`, `/api/studio/*`, and `/v1/*`
//! HTTP routes backed by PostgreSQL (`deadpool-postgres`), Redis 8 + MemoryCache, `shenron-rag`,
//! `shenron-memory`, and `shenron-ocr-core`.

use std::{collections::HashMap, convert::Infallible, time::Duration};

use axum::{
    Json,
    body::Bytes,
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
    providers, rag_pg,
    slugs::{
        SERIES_REGISTRY, canonical_episode_slug, resolve_series_meta, series_aura_color,
        series_code_from_input,
    },
};

const SWR_PUBLIC_CACHE: &str = "public, max-age=30, s-maxage=60, stale-while-revalidate=300";

fn cached_json(val: Value, cache_control: &'static str) -> Response {
    (StatusCode::OK, [(header::CACHE_CONTROL, HeaderValue::from_static(cache_control))], Json(val))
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
        let entry =
            paths.entry(path.to_owned()).or_insert_with(|| Value::Object(serde_json::Map::new()));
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
    #[serde(rename = "maxChars")]
    pub max_chars: Option<usize>,
    pub lang: Option<String>,
    pub metric: Option<String>,
    pub period: Option<String>,
    pub entity: Option<String>,
    #[serde(rename = "sourceId")]
    pub source_id: Option<String>,
    pub persona: Option<String>,
    pub context: Option<String>,
    pub session: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

/// `GET /api/v1/series`
pub async fn handle_series_list(State(state): State<AppState>) -> Response {
    const CACHE_KEY: &str = "v1:series:list";
    if let Some(cached) = state.store.read_cache(CACHE_KEY).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return cached_json(val, SWR_PUBLIC_CACHE);
    }
    let mut counts: HashMap<String, (i64, i64)> = HashMap::new();
    if let Ok(client) = state.store.pg_client().await
        && let Ok(rows) = client
            .query(
                "SELECT upper(series), count(*)::bigint, \
                        count(*) FILTER (WHERE video_url IS NOT NULL OR stream_url IS NOT NULL OR streams IS NOT NULL)::bigint \
                 FROM bot.db_episodes WHERE visible = true GROUP BY upper(series)",
                &[],
            )
            .await
    {
        for row in rows {
            if let Ok(code) = row.try_get::<_, String>(0) {
                let ep: i64 = row.try_get(1).unwrap_or(0);
                let playable: i64 = row.try_get(2).unwrap_or(0);
                counts.insert(code, (ep, playable));
            }
        }
    }
    let mut items = Vec::with_capacity(SERIES_REGISTRY.len());
    for meta in SERIES_REGISTRY {
        let (ep_count, playable_count) = counts.get(meta.code).copied().unwrap_or((0, 0));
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
    let payload = json!({ "items": items, "total": items.len() });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(CACHE_KEY, &serialized, 60).await;
    }
    cached_json(payload, SWR_PUBLIC_CACHE)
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
    let pattern = q
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| format!("%{}%", s.to_lowercase()));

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
            let rows = state
                .store
                .query_json_rows(s, &[&sc, &pat, &limit, &offset])
                .await
                .unwrap_or_default();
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
            let rows =
                state.store.query_json_rows(s, &[&sc, &limit, &offset]).await.unwrap_or_default();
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
            let rows =
                state.store.query_json_rows(s, &[&pat, &limit, &offset]).await.unwrap_or_default();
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
                let num = obj
                    .get("numberInSeries")
                    .and_then(Value::as_i64)
                    .and_then(|n| i32::try_from(n).ok());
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
    let data = query_episodes(
        state,
        series,
        q,
        limit.unwrap_or(50).clamp(1, 500),
        offset.unwrap_or(0).max(0),
    )
    .await;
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
    let items = if let Some(pat) =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| format!("%{}%", s.to_lowercase()))
    {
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
    let total = state
        .store
        .query_count("SELECT count(*)::bigint FROM bot.db_movies WHERE visible = true", &[])
        .await;
    cached_json(
        json!({ "items": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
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
    let total = state
        .store
        .query_count("SELECT count(*)::bigint FROM bot.db_sagas WHERE visible = true", &[])
        .await;
    cached_json(
        json!({ "items": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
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
    let items = if let Some(pat) =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| format!("%{}%", s.to_lowercase()))
    {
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
    let total = state
        .store
        .query_count("SELECT count(*)::bigint FROM bot.db_games WHERE visible = true", &[])
        .await;
    cached_json(
        json!({ "items": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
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
    let items = if let Some(pat) =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| format!("%{}%", s.to_lowercase()))
    {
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
    let total = state
        .store
        .query_count("SELECT count(*)::bigint FROM bot.db_characters WHERE visible = true", &[])
        .await;
    cached_json(
        json!({ "items": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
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

fn timeline_era_of(series: Option<&str>) -> &'static str {
    let s = series.unwrap_or("").trim().to_ascii_uppercase();
    match s.as_str() {
        "DB" | "DRAGON BALL" => "DB",
        "DBZ" | "DBK" | "DBZ KAI" | "DRAGON BALL Z" | "DRAGON BALL Z KAI" => "DBZ",
        "DBGT" | "GT" | "DRAGON BALL GT" => "GT",
        "DBS" | "SUPER" | "DRAGON BALL SUPER" | "DBS-BEERUS" | "DBS_BEERUS" => "Super",
        "DBD" | "DAIMA" | "DRAGON BALL DAIMA" => "Daima",
        "MANGA" => "Manga",
        _ => "Autre",
    }
}

/// `GET /api/v1/timeline` & `/api/v1/wiki/timeline/events`
pub async fn handle_timeline(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(200).clamp(1, 1000);
    let offset = q.offset.unwrap_or(0).max(0);
    let era = q.era.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_owned);
    let (items_res, total) = if let Some(era_val) = era {
        let params: [&(dyn tokio_postgres::types::ToSql + Sync); 3] = [&era_val, &limit, &offset];
        let count_params: [&(dyn tokio_postgres::types::ToSql + Sync); 1] = [&era_val];
        tokio::join!(
            state.store.query_json_rows(
                "SELECT json_build_object(\
                    'id', t.id, 'age_year', t.age_year, 'age_month', t.age_month, 'age_day', t.age_day, \
                    'era', t.era, 'title', t.title, 'title_ja', t.title_ja, 'description', coalesce(t.description, ''), \
                    'characters_involved', t.characters_involved, 'source_ref', t.source_ref, \
                    'canon', (t.canon::text IN ('true', 't', '1')), 'order_idx', coalesce(t.order_idx, 0)\
                 ) FROM bot.db_timeline_events t WHERE visible = true AND lower(coalesce(t.era, '')) = lower($1) \
                 ORDER BY age_year ASC, age_month ASC NULLS LAST, age_day ASC NULLS LAST, id ASC LIMIT $2 OFFSET $3",
                &params,
            ),
            state.store.query_count(
                "SELECT count(*)::bigint FROM bot.db_timeline_events WHERE visible = true AND lower(coalesce(era, '')) = lower($1)",
                &count_params,
            ),
        )
    } else {
        let params: [&(dyn tokio_postgres::types::ToSql + Sync); 2] = [&limit, &offset];
        tokio::join!(
            state.store.query_json_rows(
                "SELECT json_build_object(\
                    'id', t.id, 'age_year', t.age_year, 'age_month', t.age_month, 'age_day', t.age_day, \
                    'era', t.era, 'title', t.title, 'title_ja', t.title_ja, 'description', coalesce(t.description, ''), \
                    'characters_involved', t.characters_involved, 'source_ref', t.source_ref, \
                    'canon', (t.canon::text IN ('true', 't', '1')), 'order_idx', coalesce(t.order_idx, 0)\
                 ) FROM bot.db_timeline_events t WHERE visible = true \
                 ORDER BY age_year ASC, age_month ASC NULLS LAST, age_day ASC NULLS LAST, id ASC LIMIT $1 OFFSET $2",
                &params,
            ),
            state.store.query_count("SELECT count(*)::bigint FROM bot.db_timeline_events WHERE visible = true", &[]),
        )
    };
    let items = items_res.unwrap_or_default();
    cached_json(
        json!({ "items": items, "events": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
}

/// `GET /api/v1/wiki/timeline` — unified chronology items (episodes + movies + canonical manga volumes).
pub async fn handle_wiki_timeline_items(State(state): State<AppState>) -> Response {
    const CACHE_KEY: &str = "v1:wiki:timeline:items";
    if let Some(cached) = state.store.read_cache(CACHE_KEY).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return cached_json(val, SWR_PUBLIC_CACHE);
    }
    let (eps_res, movs_res, vols_res) = tokio::join!(
        state.store.query_json_rows(
            "SELECT json_build_object(\
                'id', id, 'series', coalesce(series, ''), 'number', number_in_series, \
                'title', coalesce(title, ''), 'titleJa', title_ja, 'date', air_date, \
                'image', image, 'players', players\
             ) FROM bot.db_episodes WHERE visible = true ORDER BY id ASC",
            &[],
        ),
        state.store.query_json_rows(
            "SELECT json_build_object(\
                'id', id, 'slug', slug, 'series', coalesce(series, ''), \
                'title', coalesce(title, ''), 'titleJa', title_ja, 'date', release_date, \
                'poster', poster, 'players', players\
             ) FROM bot.db_movies WHERE visible = true ORDER BY id ASC",
            &[],
        ),
        state.store.query_json_rows(
            "SELECT json_build_object(\
                'id', id, 'series', coalesce(series, ''), 'number', volume_number, \
                'title', title, 'titleJa', title_ja, 'date', published_at, 'cover', cover\
             ) FROM bot.db_manga_volumes WHERE visible = true AND series IN ('DB', 'DBS') ORDER BY id ASC",
            &[],
        ),
    );

    let parse_langs = |v: &Value| -> (bool, bool) {
        let Some(arr) = v.get("players").and_then(Value::as_array) else {
            return (false, false);
        };
        let mut vf = false;
        let mut vostfr = false;
        for p in arr {
            match p.get("lang").and_then(Value::as_str) {
                Some("vf") => vf = true,
                Some("vostfr") => vostfr = true,
                _ => {},
            }
        }
        (vf, vostfr)
    };

    let eps = eps_res.unwrap_or_default();
    let movs = movs_res.unwrap_or_default();
    let vols = vols_res.unwrap_or_default();
    let mut items = Vec::with_capacity(eps.len() + movs.len() + vols.len());

    for e in eps {
        let id = e.get("id").and_then(Value::as_i64).unwrap_or(0);
        let series = e.get("series").and_then(Value::as_str).unwrap_or("");
        let (has_vf, has_vostfr) = parse_langs(&e);
        items.push(json!({
            "kind": "episode",
            "id": id,
            "href": format!("/tv/watch/{id}"),
            "title": e.get("title").and_then(Value::as_str).unwrap_or(""),
            "titleJa": e.get("titleJa").cloned().unwrap_or(Value::Null),
            "series": series,
            "era": timeline_era_of(Some(series)),
            "number": e.get("number").cloned().unwrap_or(Value::Null),
            "date": e.get("date").cloned().unwrap_or(Value::Null),
            "image": e.get("image").cloned().unwrap_or(Value::Null),
            "hasVf": has_vf,
            "hasVostfr": has_vostfr,
        }));
    }
    for m in movs {
        let id = m.get("id").and_then(Value::as_i64).unwrap_or(0);
        let series = m.get("series").and_then(Value::as_str).unwrap_or("");
        let slug = m
            .get("slug")
            .and_then(Value::as_str)
            .map(str::to_owned)
            .unwrap_or_else(|| id.to_string());
        let (has_vf, has_vostfr) = parse_langs(&m);
        items.push(json!({
            "kind": "movie",
            "id": id,
            "href": format!("/tv/movies/{slug}"),
            "title": m.get("title").and_then(Value::as_str).unwrap_or(""),
            "titleJa": m.get("titleJa").cloned().unwrap_or(Value::Null),
            "series": series,
            "era": timeline_era_of(Some(series)),
            "number": Value::Null,
            "date": m.get("date").cloned().unwrap_or(Value::Null),
            "image": m.get("poster").cloned().unwrap_or(Value::Null),
            "hasVf": has_vf,
            "hasVostfr": has_vostfr,
        }));
    }
    for v in vols {
        let id = v.get("id").and_then(Value::as_i64).unwrap_or(0);
        let series = v.get("series").and_then(Value::as_str).unwrap_or("");
        let number = v.get("number").and_then(Value::as_i64);
        let title =
            v.get("title").and_then(Value::as_str).map(str::to_owned).unwrap_or_else(|| {
                format!("Tome {}", number.map(|n| n.to_string()).unwrap_or_else(|| "?".to_owned()))
            });
        items.push(json!({
            "kind": "manga",
            "id": id,
            "href": format!("/wiki/manga/volume/{id}"),
            "title": title,
            "titleJa": v.get("titleJa").cloned().unwrap_or(Value::Null),
            "series": series,
            "era": "Manga",
            "number": number,
            "date": v.get("date").cloned().unwrap_or(Value::Null),
            "image": v.get("cover").cloned().unwrap_or(Value::Null),
            "hasVf": false,
            "hasVostfr": false,
        }));
    }

    let payload = json!({ "items": items });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(CACHE_KEY, &serialized, 120).await;
    }
    cached_json(payload, SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/wiki/timeline/atlas` — sagas, arcs, and databooks for chronology atlas.
pub async fn handle_wiki_timeline_atlas(State(state): State<AppState>) -> Response {
    const CACHE_KEY: &str = "v1:wiki:timeline:atlas";
    if let Some(cached) = state.store.read_cache(CACHE_KEY).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return cached_json(val, SWR_PUBLIC_CACHE);
    }
    let (sagas_res, arcs_res, databooks_res) = tokio::join!(
        state.store.query_json_rows(
            "SELECT json_build_object(\
                'id', id, 'slug', slug, 'name', name, 'series', coalesce(series, ''), \
                'description', description, 'image', image\
             ) FROM bot.db_sagas WHERE visible = true ORDER BY order_idx ASC NULLS LAST, id ASC",
            &[],
        ),
        state.store.query_json_rows(
            "SELECT json_build_object(\
                'id', a.id, 'saga_id', s.id, 'slug', a.slug, 'name', a.name\
             ) FROM bot.db_arcs a INNER JOIN bot.db_sagas s ON a.saga_id = s.id \
             WHERE a.visible = true AND s.visible = true \
             ORDER BY s.order_idx ASC NULLS LAST, a.order_idx ASC NULLS LAST, a.id ASC",
            &[],
        ),
        state.store.query_json_rows(
            "SELECT json_build_object(\
                'id', id, 'title', title, 'cover', cover, 'category', category, 'kind', coalesce(kind, '')\
             ) FROM bot.db_databooks WHERE visible = true ORDER BY published_at ASC NULLS LAST, id ASC",
            &[],
        ),
    );
    let payload = json!({
        "sagas": sagas_res.unwrap_or_default(),
        "arcs": arcs_res.unwrap_or_default(),
        "databooks": databooks_res.unwrap_or_default(),
    });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(CACHE_KEY, &serialized, 120).await;
    }
    cached_json(payload, SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/manga/volumes`
pub async fn handle_manga_volumes(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(50).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let (items, total) = if let Some(series) =
        q.series.as_deref().map(str::trim).filter(|s| !s.is_empty())
    {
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
        let tot = state
            .store
            .query_count(
                "SELECT count(*)::bigint FROM bot.db_manga_volumes WHERE visible = true",
                &[],
            )
            .await;
        (rows, tot)
    };
    cached_json(
        json!({ "items": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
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
        let tot = state
            .store
            .query_count(
                "SELECT count(*)::bigint FROM bot.db_manga_chapters WHERE visible = true",
                &[],
            )
            .await;
        (rows, tot)
    };
    cached_json(
        json!({ "items": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
}

/// `GET /api/v1/manga/pages`
pub async fn handle_manga_pages(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(250).clamp(1, 1000);
    let offset = q.offset.unwrap_or(0).max(0);
    let items = if let Some(vid) = q.volume_id {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(p) FROM bot.db_manga_pages p \
                 INNER JOIN bot.db_manga_volumes v ON lower(v.series) = lower(p.series) AND v.volume_number = p.tome \
                 WHERE v.id = $1 ORDER BY p.planche ASC, p.id ASC LIMIT $2 OFFSET $3",
                &[&vid, &limit, &offset],
            )
            .await
            .unwrap_or_default()
    } else if let Some(series) = q.series.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let lower = series.to_lowercase();
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(p) FROM bot.db_manga_pages p WHERE lower(p.series) = $1 \
                 ORDER BY p.tome ASC, p.planche ASC, p.id ASC LIMIT $2 OFFSET $3",
                &[&lower, &limit, &offset],
            )
            .await
            .unwrap_or_default()
    } else {
        state
            .store
            .query_json_rows(
                "SELECT row_to_json(p) FROM bot.db_manga_pages p ORDER BY p.series ASC, p.tome ASC, p.planche ASC, p.id ASC LIMIT $1 OFFSET $2",
                &[&limit, &offset],
            )
            .await
            .unwrap_or_default()
    };
    cached_json(
        json!({ "items": items, "total": items.len(), "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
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
    } else if let Some(pat) =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| format!("%{}%", s.to_lowercase()))
    {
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
    let total = state
        .store
        .query_count("SELECT count(*)::bigint FROM bot.db_databooks WHERE visible = true", &[])
        .await;
    cached_json(
        json!({ "items": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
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
        return bad_request_json(
            "Missing search query",
            "missing_query",
            "Query parameter 'q' is required.",
        );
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
    cached_json(
        json!({ "q": q, "items": items, "total": items.len() }),
        "public, max-age=15, stale-while-revalidate=60",
    )
}

/// `GET /api/v1/search`
pub async fn handle_search(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    search_catalog_inner(
        &state,
        q.q.as_deref().unwrap_or(""),
        q.category.as_deref(),
        q.limit.unwrap_or(20),
    )
    .await
}

/// `GET /api/v1/corpus/search`, `/api/v1/rag/search`, `/api/public/rag/search`, `/api/local/rag/search`
pub async fn handle_rag_search(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let query = q.q.as_deref().map(str::trim).unwrap_or("");
    if query.is_empty() {
        return cached_json(
            json!({
                "q": "",
                "mode": "lexical",
                "total": 0,
                "results": [],
                "items": [],
            }),
            "public, max-age=15, stale-while-revalidate=60",
        );
    }
    let limit = usize::try_from(q.limit.unwrap_or(8).clamp(1, 50)).unwrap_or(8);
    let outcome = rag_pg::hybrid_search(
        &state,
        &rag_pg::RagQueryParams {
            q: query.to_owned(),
            limit,
            lang: q.lang,
            kind: q.kind,
            source_id: q.source_id,
            entity: q.entity,
            include_content: false,
        },
    )
    .await;
    cached_json(
        json!({
            "q": outcome.q,
            "mode": outcome.mode,
            "backend": outcome.backend,
            "total": outcome.total,
            "results": outcome.results,
            "items": outcome.results,
        }),
        "public, max-age=15, stale-while-revalidate=60",
    )
}

/// `GET /api/public/rag/context` & `/api/v1/rag/context`
pub async fn handle_rag_context(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let query = q.q.as_deref().map(str::trim).unwrap_or("");
    if query.is_empty() {
        return cached_json(
            json!({
                "q": "",
                "mode": "lexical",
                "context": "",
                "sources": [],
            }),
            "public, max-age=15, stale-while-revalidate=60",
        );
    }
    let limit = usize::try_from(q.limit.unwrap_or(8).clamp(1, 25)).unwrap_or(8);
    let max_chars = q.max_chars.map(|n| n.clamp(500, 32_000)).unwrap_or(6_000);
    let outcome = rag_pg::hybrid_search(
        &state,
        &rag_pg::RagQueryParams {
            q: query.to_owned(),
            limit,
            lang: q.lang,
            kind: q.kind,
            source_id: q.source_id,
            entity: q.entity,
            include_content: true,
        },
    )
    .await;

    let mut context = String::new();
    let mut sources = Vec::with_capacity(outcome.results.len());
    for hit in &outcome.results {
        let n = sources.len() + 1;
        let text = hit.content.as_deref().unwrap_or(&hit.snippet);
        let block = format!("[{n}] {}\n{text}\nSource: {}\n\n", hit.title, hit.url);
        if !context.is_empty() && context.len() + block.len() > max_chars {
            break;
        }
        context.push_str(&block);
        sources.push(json!({
            "n": n,
            "rowid": hit.rowid,
            "title": hit.title,
            "url": hit.url,
            "kind": hit.kind,
            "score": hit.score,
            "sourceId": hit.source_id,
            "lang": hit.lang,
        }));
    }

    cached_json(
        json!({
            "q": outcome.q,
            "mode": outcome.mode,
            "backend": outcome.backend,
            "context": context.trim(),
            "sources": sources,
        }),
        "public, max-age=15, stale-while-revalidate=60",
    )
}

/// `GET` / `POST /api/public/rag/chat`
pub async fn handle_rag_chat(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
    body: Bytes,
) -> Response {
    let body_json: Value = if body.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&body).unwrap_or(Value::Null)
    };
    let pick_str = |query_val: Option<&str>, keys: &[&str]| -> Option<String> {
        if let Some(s) = query_val.map(str::trim).filter(|s| !s.is_empty()) {
            return Some(s.to_owned());
        }
        for key in keys {
            if let Some(s) =
                body_json.get(*key).and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty())
            {
                return Some(s.to_owned());
            }
        }
        None
    };

    let question = pick_str(q.q.as_deref(), &["q", "prompt", "question", "message"])
        .or_else(|| {
            body_json.get("messages").and_then(Value::as_array).and_then(|msgs| {
                msgs.iter()
                    .rev()
                    .find(|m| m.get("role").and_then(Value::as_str) == Some("user"))
                    .and_then(|m| m.get("content").and_then(Value::as_str))
                    .map(|s| s.trim().to_owned())
            })
        })
        .unwrap_or_default();

    let persona = pick_str(q.persona.as_deref(), &["persona"]).unwrap_or_else(|| "whis".to_owned());
    let page_context = pick_str(q.context.as_deref(), &["context"]).unwrap_or_default();
    let lang = pick_str(q.lang.as_deref(), &["lang"]);
    let entity = pick_str(q.entity.as_deref(), &["entity", "entityFilter"]);
    let source_id = pick_str(q.source_id.as_deref(), &["sourceId"]);
    let kind = pick_str(q.kind.as_deref(), &["kind"]);

    match rag_pg::rag_chat(
        &state,
        &rag_pg::RagChatRequest {
            q: question,
            persona,
            page_context,
            lang,
            entity,
            source_id,
            kind,
        },
    )
    .await
    {
        rag_pg::RagChatOutcome::EmptyQuery => cached_json(
            json!({
                "answer": "Posez une question un peu plus précise, jeune guerrier.",
                "hits": [],
                "citations": [],
                "refusal": false,
                "mode": "lexical",
            }),
            "no-store",
        ),
        rag_pg::RagChatOutcome::Ok { answer, citations, refusal, lang, hits, mode, model } => {
            cached_json(
                json!({
                    "answer": answer,
                    "citations": citations,
                    "refusal": refusal,
                    "lang": lang,
                    "hits": hits,
                    "mode": mode,
                    "model": model,
                }),
                "no-store",
            )
        },
        rag_pg::RagChatOutcome::LlmUnavailable { answer, hits, mode } => (
            StatusCode::SERVICE_UNAVAILABLE,
            [
                (header::CACHE_CONTROL, HeaderValue::from_static("no-store")),
                (header::RETRY_AFTER, HeaderValue::from_static("30")),
            ],
            Json(json!({
                "error": "llm_unavailable",
                "answer": answer,
                "hits": hits,
                "mode": mode,
            })),
        )
            .into_response(),
    }
}

/// `GET /api/public/data/coverage`
pub async fn handle_data_coverage(State(state): State<AppState>) -> Response {
    cached_json(rag_pg::build_data_coverage(&state).await, SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/vfs`
pub async fn handle_v1_vfs(State(state): State<AppState>) -> Response {
    cached_json(rag_pg::build_vfs_info(&state).await, SWR_PUBLIC_CACHE)
}

/// `GET /api/v1/shenron/health`
pub async fn handle_shenron_health(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = auth::require_compute(&headers, &state.env) {
        return *denied;
    }
    let llm_ready =
        shenron_rag::AiConfig::resolve_with(&shenron_rag::dragonball::process_env).is_some();
    cached_json(
        json!({
            "ok": true,
            "status": "ok",
            "capabilities": {
                "rag": true,
                "llm": llm_ready,
                "ocr": false,
            }
        }),
        "no-store",
    )
}

/// `GET /api/v1/shenron/rag/stats`
pub async fn handle_shenron_rag_stats(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Response {
    if let Err(denied) = auth::require_compute(&headers, &state.env) {
        return *denied;
    }
    if let Some(stats) = rag_pg::query_pg_stats(&state.store).await {
        let sources: Vec<Value> = stats
            .sources
            .into_iter()
            .map(|s| {
                json!({
                    "sourceId": s.source_id,
                    "kind": s.kind,
                    "count": s.n,
                })
            })
            .collect();
        return cached_json(
            json!({
                "chunks": stats.visible_docs,
                "vectors": stats.vectors_384,
                "vectorsStored": stats.vectors_384,
                "sources": sources,
            }),
            "no-store",
        );
    }
    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    cached_json(
        json!({
            "chunks": corpus.len(),
            "vectors": 0,
            "vectorsStored": 0,
            "sources": [{ "sourceId": "embedded-lore", "kind": "lore", "count": corpus.len() }],
        }),
        "no-store",
    )
}

/// `GET /api/v1/shenron/rag/search`
pub async fn handle_shenron_rag_search(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(q): Query<CatalogQuery>,
) -> Response {
    if let Err(denied) = auth::require_compute(&headers, &state.env) {
        return *denied;
    }
    let query = q.q.as_deref().map(str::trim).unwrap_or("");
    if query.is_empty() {
        return cached_json(json!({ "results": [], "mode": "lexical" }), "no-store");
    }
    let limit = usize::try_from(q.limit.unwrap_or(8).clamp(1, 50)).unwrap_or(8);
    let entity_filter = q.entity.clone();
    let outcome = rag_pg::hybrid_search(
        &state,
        &rag_pg::RagQueryParams {
            q: query.to_owned(),
            limit,
            lang: q.lang,
            kind: q.kind,
            source_id: q.source_id,
            entity: q.entity,
            include_content: true,
        },
    )
    .await;
    let results: Vec<Value> = outcome
        .results
        .into_iter()
        .map(|h| {
            json!({
                "sourceId": h.source_id.clone().unwrap_or_else(|| format!("shenron:{}", h.rowid)),
                "title": h.title,
                "url": h.url,
                "snippet": h.snippet,
                "content": h.content,
                "score": h.score,
                "kind": h.kind,
                "lang": h.lang,
                "originSourceId": h.source_id,
                "entity": entity_filter,
            })
        })
        .collect();
    cached_json(json!({ "results": results, "mode": outcome.mode }), "no-store")
}

/// `GET /api/v1/shenron/rag/document`
pub async fn handle_shenron_rag_document(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(q): Query<CatalogQuery>,
) -> Response {
    if let Err(denied) = auth::require_compute(&headers, &state.env) {
        return *denied;
    }
    let key = q.source_id.as_deref().or(q.q.as_deref()).map(str::trim).unwrap_or("");
    match rag_pg::lookup_document(&state.store, key).await {
        Some(doc) => cached_json(json!({ "document": doc }), "no-store"),
        None => not_found_json("Document not found", "document_not_found"),
    }
}

/// `POST /api/v1/shenron/rag/ingest`
pub async fn handle_shenron_rag_ingest(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<rag_pg::IngestDocPayload>,
) -> Response {
    if let Err(denied) = auth::require_compute(&headers, &state.env) {
        return *denied;
    }
    match rag_pg::ingest_document(&state.store, &payload).await {
        Ok(res) => cached_json(res, "no-store"),
        Err(err) => bad_request_json("RAG ingest error", "ingest_error", &err),
    }
}

/// `POST /api/v1/shenron/rag/sync/finish`
pub async fn handle_shenron_rag_sync_finish(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    if let Err(denied) = auth::require_compute(&headers, &state.env) {
        return *denied;
    }
    let origin = body.get("originSourceId").and_then(Value::as_str).unwrap_or("").trim();
    let sync_gen = body.get("syncGeneration").and_then(Value::as_str).unwrap_or("").trim();
    let expected = body.get("expectedCount").and_then(Value::as_i64).unwrap_or(0);
    if origin.is_empty() || sync_gen.is_empty() {
        return bad_request_json(
            "Missing sync params",
            "invalid_sync_finish",
            "originSourceId and syncGeneration are required.",
        );
    }
    match rag_pg::finish_sync_generation(&state.store, origin, sync_gen, expected).await {
        Ok(res) => cached_json(res, "no-store"),
        Err(err) => (
            StatusCode::CONFLICT,
            [(header::CACHE_CONTROL, HeaderValue::from_static("no-store"))],
            Json(json!({ "error": err })),
        )
            .into_response(),
    }
}

/// `POST /api/v1/shenron/embed`
pub async fn handle_shenron_embed(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    if let Err(denied) = auth::require_compute(&headers, &state.env) {
        return *denied;
    }
    let texts: Vec<String> = body
        .get("texts")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().filter_map(Value::as_str).map(str::to_owned).collect())
        .unwrap_or_default();
    let is_query = body.get("kind").and_then(Value::as_str) == Some("query");
    match rag_pg::embed_texts(&texts, is_query).await {
        Ok((model, vectors)) => {
            cached_json(json!({ "model": model, "vectors": vectors }), "no-store")
        },
        Err(err) => (
            StatusCode::SERVICE_UNAVAILABLE,
            [(header::CACHE_CONTROL, HeaderValue::from_static("no-store"))],
            Json(json!({ "error": err })),
        )
            .into_response(),
    }
}

/// `POST /api/v1/shenron/llm/chat`
pub async fn handle_shenron_llm_chat(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    if let Err(denied) = auth::require_compute(&headers, &state.env) {
        return *denied;
    }
    let messages: Vec<(String, String)> = body
        .get("messages")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|m| {
                    let role = m.get("role").and_then(Value::as_str)?.to_owned();
                    let content = m.get("content").and_then(Value::as_str)?.to_owned();
                    Some((role, content))
                })
                .collect()
        })
        .unwrap_or_default();
    if messages.is_empty() {
        return bad_request_json(
            "Missing messages",
            "missing_messages",
            "Provide non-empty messages[].",
        );
    }
    let max_tokens = body
        .get("maxOutputTokens")
        .and_then(Value::as_u64)
        .and_then(|v| u32::try_from(v).ok())
        .unwrap_or(900);
    match rag_pg::compute_llm_chat(&messages, max_tokens).await {
        Ok((answer, model)) => cached_json(json!({ "answer": answer, "model": model }), "no-store"),
        Err(err) => (
            StatusCode::SERVICE_UNAVAILABLE,
            [(header::CACHE_CONTROL, HeaderValue::from_static("no-store"))],
            Json(json!({ "error": err })),
        )
            .into_response(),
    }
}

/// `GET /api/public/wiki/categories`
pub async fn handle_wiki_categories(State(state): State<AppState>) -> Response {
    let counts = state.store.catalog_counts().await;
    cached_json(
        json!({
            "categories": [
                { "name": "characters", "slug": "characters", "label": "Personnages", "total": counts["characters"], "count": counts["characters"] },
                { "name": "sagas", "slug": "sagas", "label": "Sagas", "total": counts["sagas"], "count": counts["sagas"] },
                { "name": "manga", "slug": "manga", "label": "Manga", "total": counts["mangaVolumes"], "count": counts["mangaVolumes"] },
                { "name": "databooks", "slug": "databooks", "label": "Databooks", "total": counts["databooks"], "count": counts["databooks"] },
                { "name": "games", "slug": "games", "label": "Jeux vidéo", "total": counts["games"], "count": counts["games"] },
            ]
        }),
        SWR_PUBLIC_CACHE,
    )
}

async fn query_generic_wiki_table(
    state: &AppState,
    category: &str,
    table: &str,
    search_col: &str,
    q: CatalogQuery,
) -> Response {
    let limit = q.limit.unwrap_or(100).clamp(1, 500);
    let offset = q.offset.unwrap_or(0).max(0);
    let (items_res, total) = if let Some(pat) =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| format!("%{}%", s.to_lowercase()))
    {
        let list_sql = format!(
            "SELECT row_to_json(t) FROM {table} t WHERE visible = true AND lower(coalesce({search_col}, '')) LIKE $1 \
             ORDER BY id ASC LIMIT $2 OFFSET $3"
        );
        let filtered_count_sql = format!(
            "SELECT count(*)::bigint FROM {table} WHERE visible = true AND lower(coalesce({search_col}, '')) LIKE $1"
        );
        let params: [&(dyn tokio_postgres::types::ToSql + Sync); 3] = [&pat, &limit, &offset];
        let count_params: [&(dyn tokio_postgres::types::ToSql + Sync); 1] = [&pat];
        tokio::join!(
            state.store.query_json_rows(&list_sql, &params),
            state.store.query_count(&filtered_count_sql, &count_params),
        )
    } else {
        let count_sql = format!("SELECT count(*)::bigint FROM {table} WHERE visible = true");
        let list_sql = format!(
            "SELECT row_to_json(t) FROM {table} t WHERE visible = true ORDER BY id ASC LIMIT $1 OFFSET $2"
        );
        let params: [&(dyn tokio_postgres::types::ToSql + Sync); 2] = [&limit, &offset];
        tokio::join!(
            state.store.query_json_rows(&list_sql, &params),
            state.store.query_count(&count_sql, &[]),
        )
    };
    let items = items_res.unwrap_or_default();
    cached_json(
        json!({ "category": category, "items": items, "total": total, "limit": limit, "offset": offset }),
        SWR_PUBLIC_CACHE,
    )
}

async fn query_generic_wiki_item(
    state: &AppState,
    table: &str,
    id_or_slug: &str,
    code: &str,
) -> Response {
    let sql = format!(
        "SELECT row_to_json(t) FROM {table} t WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1"
    );
    let item = state
        .store
        .query_json_rows(&sql, &[&id_or_slug])
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
    match item {
        Some(v) => cached_json(v, SWR_PUBLIC_CACHE),
        None => not_found_json("Wiki entry not found", code),
    }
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
        "episodes" => handle_episodes_list(State(state), Query(q)).await,
        "movies" | "films" => handle_movies_list(State(state), Query(q)).await,
        "sources" => handle_sources(State(state)).await,
        "techniques" => {
            query_generic_wiki_table(&state, "techniques", "bot.db_techniques", "name", q).await
        },
        "transformations" => {
            query_generic_wiki_table(&state, "transformations", "bot.db_transformations", "name", q)
                .await
        },
        "races" => query_generic_wiki_table(&state, "races", "bot.db_races", "name", q).await,
        "items" | "objets" => {
            query_generic_wiki_table(&state, "items", "bot.db_items", "name", q).await
        },
        "locations" | "lieux" | "planets" => {
            query_generic_wiki_table(&state, "locations", "bot.db_planets", "name", q).await
        },
        "arcs" => query_generic_wiki_table(&state, "arcs", "bot.db_arcs", "name", q).await,
        "events" | "timeline" => handle_timeline(State(state), Query(q)).await,
        _ => not_found_json("Wiki category not found", "wiki_category_not_found"),
    }
}

/// `GET /api/public/wiki/{category}/{idOrSlug}`
pub async fn handle_wiki_category_item(
    State(state): State<AppState>,
    AxumPath((category, id_or_slug)): AxumPath<(String, String)>,
) -> Response {
    match category.to_ascii_lowercase().as_str() {
        "characters" | "personnages" => {
            handle_character_detail(State(state), AxumPath(id_or_slug)).await
        },
        "sagas" => handle_saga_detail(State(state), AxumPath(id_or_slug)).await,
        "games" | "jeux" => handle_game_detail(State(state), AxumPath(id_or_slug)).await,
        "episodes" => handle_episode_detail(State(state), AxumPath(id_or_slug)).await,
        "movies" | "films" => handle_movie_detail(State(state), AxumPath(id_or_slug)).await,
        "databooks" => {
            let item = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(d) FROM bot.db_databooks d WHERE visible = true AND id::text = $1 LIMIT 1",
                    &[&id_or_slug],
                )
                .await
                .unwrap_or_default()
                .into_iter()
                .next();
            match item {
                Some(v) => cached_json(v, SWR_PUBLIC_CACHE),
                None => not_found_json("Databook not found", "databook_not_found"),
            }
        },
        "manga" => {
            let item = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(v) FROM bot.db_manga_volumes v WHERE visible = true AND id::text = $1 LIMIT 1",
                    &[&id_or_slug],
                )
                .await
                .unwrap_or_default()
                .into_iter()
                .next();
            match item {
                Some(v) => cached_json(v, SWR_PUBLIC_CACHE),
                None => not_found_json("Manga volume not found", "manga_not_found"),
            }
        },
        "techniques" => {
            query_generic_wiki_item(&state, "bot.db_techniques", &id_or_slug, "technique_not_found")
                .await
        },
        "transformations" => {
            query_generic_wiki_item(
                &state,
                "bot.db_transformations",
                &id_or_slug,
                "transformation_not_found",
            )
            .await
        },
        "races" => {
            query_generic_wiki_item(&state, "bot.db_races", &id_or_slug, "race_not_found").await
        },
        "items" | "objets" => {
            query_generic_wiki_item(&state, "bot.db_items", &id_or_slug, "item_not_found").await
        },
        "locations" | "lieux" | "planets" => {
            query_generic_wiki_item(&state, "bot.db_planets", &id_or_slug, "location_not_found")
                .await
        },
        "arcs" => {
            query_generic_wiki_item(&state, "bot.db_arcs", &id_or_slug, "arc_not_found").await
        },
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
    let row = state
        .store
        .query_json_rows(&sql, &[&slug_or_id])
        .await
        .unwrap_or_default()
        .into_iter()
        .next();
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
            let Some(v) = row else {
                return not_found_json("Episode not found", "not_found");
            };
            let ser = v.get("series").and_then(Value::as_str).unwrap_or("DB");
            let num = v.get("num").and_then(Value::as_i64).unwrap_or(0);
            let t = v.get("title").and_then(Value::as_str).unwrap_or("Episode").to_owned();
            (
                t,
                format!("{ser} · EP {num:02}"),
                v.get("img").and_then(Value::as_str).map(str::to_owned),
            )
        },
        "movie" => {
            let row = state
                .store
                .query_json_rows(
                    "SELECT json_build_object('title', title, 'img', poster) \
                 FROM bot.db_movies WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
                    &[&id],
                )
                .await
                .unwrap_or_default()
                .into_iter()
                .next();
            let Some(v) = row else {
                return not_found_json("Movie not found", "not_found");
            };
            (
                v.get("title").and_then(Value::as_str).unwrap_or("Film").to_owned(),
                "FILM · Dragon Ball".to_owned(),
                v.get("img").and_then(Value::as_str).map(str::to_owned),
            )
        },
        "game" => {
            let row = state
                .store
                .query_json_rows(
                    "SELECT json_build_object('title', title, 'img', cover) \
                 FROM bot.db_games WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
                    &[&id],
                )
                .await
                .unwrap_or_default()
                .into_iter()
                .next();
            let Some(v) = row else {
                return not_found_json("Game not found", "not_found");
            };
            (
                v.get("title").and_then(Value::as_str).unwrap_or("Jeu").to_owned(),
                "Dragon Ball Game".to_owned(),
                v.get("img").and_then(Value::as_str).map(str::to_owned),
            )
        },
        _ => {
            let row = state.store.query_json_rows(
                "SELECT json_build_object('title', title, 'series', series, 'num', volume_number, 'img', cover) \
                 FROM bot.db_manga_volumes WHERE visible = true AND id::text = $1 LIMIT 1", &[&id]
            ).await.unwrap_or_default().into_iter().next();
            let Some(v) = row else {
                return not_found_json("Manga volume not found", "not_found");
            };
            let ser = v.get("series").and_then(Value::as_str).unwrap_or("DB");
            let num = v.get("num").and_then(Value::as_i64).unwrap_or(0);
            (
                v.get("title").and_then(Value::as_str).unwrap_or("Tome").to_owned(),
                format!("{ser} · Tome {num}"),
                v.get("img").and_then(Value::as_str).map(str::to_owned),
            )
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
        return bad_request_json(
            "Invalid rating targetType",
            "invalid_target_type",
            "Expected episode|movie|game|arc",
        );
    }
    let actor = viewer_actor_id(&headers, &state);
    if let Ok(client) = state.store.pg_client().await
        && let Ok(row) = client
            .query_one(
                "SELECT count(*)::bigint, coalesce(avg(CASE WHEN \"updatedAt\" < '2026-12-21T13:55:00.000Z'::timestamp AND score <= 5 THEN score * 2 ELSE score END)::float8, 0.0) \
                 FROM public.site_ratings WHERE \"targetType\" = $1 AND \"targetId\" = $2",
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
        return bad_request_json(
            "Invalid rating targetType",
            "invalid_target_type",
            "Expected episode|movie|game|arc",
        );
    }
    let score = body.get("score").and_then(Value::as_i64).unwrap_or(0);
    if !(1..=10).contains(&score) {
        return bad_request_json(
            "Invalid rating score",
            "invalid_score",
            "Score must be an integer between 1 and 10.",
        );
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
        let id = uuid::Uuid::now_v7().to_string();
        let _ = client
            .execute(
                "INSERT INTO public.site_ratings (id, \"targetType\", \"targetId\", \"userId\", score, comment, \"createdAt\", \"updatedAt\") \
                 VALUES ($1, $2, $3, $4, $5, $6, now(), now()) \
                 ON CONFLICT (\"targetType\", \"targetId\", \"userId\") \
                 DO UPDATE SET score = EXCLUDED.score, comment = EXCLUDED.comment, \"updatedAt\" = now()",
                &[&id, &target_type, &target_id, &user_id, &score_i32, &comment],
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
        return bad_request_json(
            "Invalid comment targetKind",
            "invalid_target_kind",
            "Invalid targetKind",
        );
    }
    let items = state
        .store
        .query_json_rows(
            "SELECT row_to_json(c) FROM public.\"ContentComment\" c \
             WHERE \"targetKind\" = $1 AND \"targetId\" = $2 ORDER BY \"createdAt\" DESC LIMIT 100",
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
        return bad_request_json(
            "Invalid comment targetKind",
            "invalid_target_kind",
            "Invalid targetKind",
        );
    }
    let text = body.get("body").and_then(Value::as_str).map(str::trim).unwrap_or("");
    if text.is_empty() {
        return bad_request_json(
            "Missing comment body",
            "missing_comment_body",
            "Comment body is required.",
        );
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
                "INSERT INTO public.\"ContentComment\" (id, \"targetKind\", \"targetId\", \"authorName\", body, \"createdAt\") \
                 VALUES ($1, $2, $3, $4, $5, now())",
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
    let want_probe = q.probe.as_deref().is_some_and(|v| matches!(v.trim(), "1" | "true" | "yes"));
    // Active external network probes require admin auth on the public API to prevent abuse.
    let probe =
        want_probe && auth::authenticate_request(&headers, &state.env, auth::now_ms()).is_admin();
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
    let pref_key = format!("u:{actor}");
    let items: Vec<Value> = state
        .store
        .query_json_rows(
            "SELECT coalesce(prefs->'favorites', '[]'::jsonb) FROM public.user_preferences \
             WHERE identity = $1 OR identity = $2 LIMIT 1",
            &[&pref_key, &actor],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next()
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default();
    cached_json(
        json!({ "ok": true, "actor": actor, "items": items, "total": items.len() }),
        "no-store",
    )
}

/// Resolve an authenticated reader user ID from Better Auth session cookies, Bearer session token,
/// or signed `x-acting-user` headers. Returns `None` for anonymous visitors.
async fn resolve_reader_user_id(state: &AppState, headers: &HeaderMap) -> Option<String> {
    if let Some(secret) = state.env.acting_user_secret.as_ref()
        && let Some(acting) =
            auth::verify_acting_user(headers, &secret.value, auth::now_ms() as i64)
    {
        return Some(acting);
    }

    let raw_token = auth::read_cookie(headers, "__Secure-better-auth.session_token")
        .or_else(|| auth::read_cookie(headers, "better-auth.session_token"))
        .or_else(|| auth::extract_token(headers).map(str::to_owned))?;

    let token_core = raw_token.split('.').next().unwrap_or(raw_token.as_str()).trim();
    if token_core.is_empty() {
        return None;
    }

    let client = state.store.pg_client().await.ok()?;
    let row = client
        .query_opt(
            "SELECT \"userId\" FROM public.ba_session \
             WHERE (token = $1 OR token = $2) AND \"expiresAt\" > NOW() LIMIT 1",
            &[&token_core, &raw_token],
        )
        .await
        .ok()??;
    row.try_get::<_, String>(0).ok().filter(|id| !id.trim().is_empty())
}

fn sanitize_internal_href(value: &str) -> Option<String> {
    let trimmed = value.trim();
    if trimmed.is_empty()
        || trimmed.len() > 300
        || !trimmed.starts_with('/')
        || trimmed.starts_with("//")
        || trimmed.contains('\\')
    {
        return None;
    }
    Some(trimmed.to_owned())
}

/// `GET /api/v1/account/favorites`
pub async fn handle_account_favorites_get(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Response {
    let Some(user_id) = resolve_reader_user_id(&state, &headers).await else {
        return cached_json(json!({ "favorites": [] }), "private, no-store");
    };
    let pref_key = format!("u:{user_id}");
    let favorites: Vec<Value> = state
        .store
        .query_json_rows(
            "SELECT coalesce(prefs->'favorites', '[]'::jsonb) FROM public.user_preferences \
             WHERE identity = $1 LIMIT 1",
            &[&pref_key],
        )
        .await
        .unwrap_or_default()
        .into_iter()
        .next()
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default();
    cached_json(json!({ "favorites": favorites }), "private, no-store")
}

/// `POST /api/v1/account/favorites`
pub async fn handle_account_favorites_save(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    let Some(user_id) = resolve_reader_user_id(&state, &headers).await else {
        return (
            StatusCode::UNAUTHORIZED,
            [(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"))],
            Json(json!({ "error": "Unauthorized" })),
        )
            .into_response();
    };
    let Some(raw_list) = body.get("favorites").and_then(Value::as_array) else {
        return bad_request_json(
            "Invalid favorites payload",
            "invalid_favorites",
            "favorites array required",
        );
    };
    const ALLOWED_KINDS: &[&str] = &[
        "character",
        "technique",
        "transformation",
        "saga",
        "episode",
        "movie",
        "manga",
        "databook",
        "game",
        "item",
        "location",
        "race",
        "interview",
        "card",
        "news",
    ];
    let now_ms = auth::now_ms() as f64;
    let mut sanitized: Vec<Value> = Vec::with_capacity(raw_list.len().min(200));
    let mut seen = std::collections::HashSet::<String>::new();
    for item in raw_list.iter().take(400) {
        let Some(obj) = item.as_object() else { continue };
        let Some(kind) = obj.get("kind").and_then(Value::as_str).map(str::trim) else { continue };
        if !ALLOWED_KINDS.contains(&kind) {
            continue;
        }
        let Some(id) = obj
            .get("id")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty() && s.len() <= 64)
        else {
            continue;
        };
        let Some(title) = obj
            .get("title")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty() && s.len() <= 200)
        else {
            continue;
        };
        let Some(href) = obj.get("href").and_then(Value::as_str).and_then(sanitize_internal_href)
        else {
            continue;
        };
        let key = format!("{kind}:{id}");
        if !seen.insert(key) {
            continue;
        }
        let at = obj.get("at").and_then(Value::as_f64).filter(|v| v.is_finite()).unwrap_or(now_ms);
        let image = obj
            .get("image")
            .and_then(Value::as_str)
            .map(|s| s.trim().chars().take(500).collect::<String>());
        let caption = obj
            .get("caption")
            .and_then(Value::as_str)
            .map(|s| s.trim().chars().take(200).collect::<String>());
        sanitized.push(json!({
            "kind": kind,
            "id": id,
            "title": title,
            "href": href,
            "image": image,
            "caption": caption,
            "at": at,
        }));
        if sanitized.len() >= 200 {
            break;
        }
    }

    let Ok(client) = state.store.pg_client().await else {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            [(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"))],
            Json(json!({ "error": "Database unavailable" })),
        )
            .into_response();
    };
    let identity = format!("u:{user_id}");
    let row_id = format!("up_{}", &auth::sha256_hex(identity.as_bytes())[..24]);
    let patch_json = json!({ "favorites": sanitized }).to_string();
    if let Err(err) = client
        .execute(
            "INSERT INTO public.user_preferences (id, identity, \"userId\", prefs, \"eventCount\", \"updatedAt\") \
             VALUES ($1, $2, $3, $4::text::jsonb, 0, NOW()) \
             ON CONFLICT (identity) DO UPDATE SET \
               prefs = coalesce(public.user_preferences.prefs, '{}'::jsonb) || EXCLUDED.prefs, \
               \"userId\" = EXCLUDED.\"userId\", \
               \"updatedAt\" = NOW()",
            &[&row_id, &identity, &user_id, &patch_json],
        )
        .await
    {
        tracing::warn!(%err, "failed to save account favorites");
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            [(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"))],
            Json(json!({ "error": "Failed to save favorites" })),
        )
            .into_response();
    }
    cached_json(json!({ "ok": true, "count": sanitized.len() }), "private, no-store")
}

/// `GET /api/v1/account/watch-progress`
pub async fn handle_account_watch_progress_get(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Response {
    let Some(user_id) = resolve_reader_user_id(&state, &headers).await else {
        return cached_json(json!({ "entries": [] }), "private, no-store");
    };
    let Ok(client) = state.store.pg_client().await else {
        return cached_json(json!({ "entries": [] }), "private, no-store");
    };
    let rows = client
        .query(
            "SELECT kind, \"itemId\", seconds, duration, completed, language, title, href, image, caption, \"updatedAtMs\" \
             FROM public.site_watch_progress \
             WHERE \"userId\" = $1 \
             ORDER BY \"updatedAtMs\" DESC \
             LIMIT 200",
            &[&user_id],
        )
        .await
        .unwrap_or_default();
    let entries: Vec<Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "kind": r.get::<_, String>(0),
                "id": r.get::<_, String>(1),
                "seconds": r.get::<_, i32>(2),
                "duration": r.get::<_, i32>(3),
                "completed": r.get::<_, bool>(4),
                "language": r.get::<_, Option<String>>(5),
                "title": r.get::<_, String>(6),
                "href": r.get::<_, String>(7),
                "image": r.get::<_, Option<String>>(8),
                "caption": r.get::<_, Option<String>>(9),
                "at": r.get::<_, i64>(10),
            })
        })
        .collect();
    cached_json(json!({ "entries": entries }), "private, no-store")
}

/// `POST /api/v1/account/watch-progress`
pub async fn handle_account_watch_progress_save(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    let Some(user_id) = resolve_reader_user_id(&state, &headers).await else {
        return (
            StatusCode::UNAUTHORIZED,
            [(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"))],
            Json(json!({ "error": "Unauthorized" })),
        )
            .into_response();
    };
    let Some(raw_entries) = body.get("entries").and_then(Value::as_array) else {
        return bad_request_json(
            "Invalid watch progress payload",
            "invalid_progress",
            "entries array required",
        );
    };
    let Ok(client) = state.store.pg_client().await else {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            [(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"))],
            Json(json!({ "error": "Database unavailable" })),
        )
            .into_response();
    };
    let now_ms = auth::now_ms() as i64;
    for raw in raw_entries.iter().take(200) {
        let Some(obj) = raw.as_object() else { continue };
        let Some(kind) =
            obj.get("kind").and_then(Value::as_str).filter(|k| *k == "episode" || *k == "movie")
        else {
            continue;
        };
        let Some(id) = obj
            .get("id")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty() && s.len() <= 64)
        else {
            continue;
        };
        let Some(title) = obj
            .get("title")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty() && s.len() <= 200)
        else {
            continue;
        };
        let Some(href) = obj.get("href").and_then(Value::as_str).and_then(sanitize_internal_href)
        else {
            continue;
        };
        let Some(duration_f) =
            obj.get("duration").and_then(Value::as_f64).filter(|v| v.is_finite() && *v >= 1.0)
        else {
            continue;
        };
        let Some(seconds_f) =
            obj.get("seconds").and_then(Value::as_f64).filter(|v| v.is_finite() && *v >= 0.0)
        else {
            continue;
        };
        let duration = (duration_f.floor() as i64).clamp(1, i32::MAX as i64) as i32;
        let ended = obj.get("completed").and_then(Value::as_bool).unwrap_or(false);
        let seconds = if ended {
            duration
        } else {
            (seconds_f.floor() as i64).clamp(0, duration as i64) as i32
        };
        let completed = ended || (f64::from(seconds) / f64::from(duration)) >= 0.95;
        let language = obj
            .get("language")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.chars().take(16).collect::<String>());
        let image = obj
            .get("image")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.chars().take(500).collect::<String>());
        let caption = obj
            .get("caption")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.chars().take(200).collect::<String>());
        let at_raw = obj
            .get("at")
            .and_then(Value::as_f64)
            .filter(|v| v.is_finite())
            .map(|v| v.floor() as i64)
            .unwrap_or(now_ms);
        let updated_at_ms = at_raw.min(now_ms + 60_000);
        let _ = client
            .execute(
                "INSERT INTO public.site_watch_progress \
                 (\"userId\", kind, \"itemId\", seconds, duration, completed, language, title, href, image, caption, \"updatedAtMs\") \
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) \
                 ON CONFLICT (\"userId\", kind, \"itemId\") DO UPDATE SET \
                   seconds = EXCLUDED.seconds, \
                   duration = EXCLUDED.duration, \
                   completed = EXCLUDED.completed, \
                   language = EXCLUDED.language, \
                   title = EXCLUDED.title, \
                   href = EXCLUDED.href, \
                   image = EXCLUDED.image, \
                   caption = EXCLUDED.caption, \
                   \"updatedAtMs\" = EXCLUDED.\"updatedAtMs\" \
                 WHERE EXCLUDED.\"updatedAtMs\" > public.site_watch_progress.\"updatedAtMs\"",
                &[
                    &user_id,
                    &kind,
                    &id,
                    &seconds,
                    &duration,
                    &completed,
                    &language,
                    &title,
                    &href,
                    &image,
                    &caption,
                    &updated_at_ms,
                ],
            )
            .await;
    }
    let count: i64 = client
        .query_one(
            "SELECT count(*)::bigint FROM public.site_watch_progress WHERE \"userId\" = $1",
            &[&user_id],
        )
        .await
        .map(|r| r.get::<_, i64>(0))
        .unwrap_or(0);
    cached_json(json!({ "ok": true, "count": count }), "private, no-store")
}

/// `POST /api/v1/account/watch-progress/remove`
pub async fn handle_account_watch_progress_remove(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    let Some(user_id) = resolve_reader_user_id(&state, &headers).await else {
        return (
            StatusCode::UNAUTHORIZED,
            [(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"))],
            Json(json!({ "error": "Unauthorized" })),
        )
            .into_response();
    };
    let Some(items) = body.get("items").and_then(Value::as_array) else {
        return bad_request_json(
            "Invalid watch progress removal payload",
            "invalid_remove",
            "items array required",
        );
    };
    let Ok(client) = state.store.pg_client().await else {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            [(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"))],
            Json(json!({ "error": "Database unavailable" })),
        )
            .into_response();
    };
    let mut removed: u64 = 0;
    for raw in items.iter().take(200) {
        let Some(obj) = raw.as_object() else { continue };
        let Some(kind) =
            obj.get("kind").and_then(Value::as_str).filter(|k| *k == "episode" || *k == "movie")
        else {
            continue;
        };
        let Some(id) = obj
            .get("id")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty() && s.len() <= 64)
        else {
            continue;
        };
        if let Ok(n) = client
            .execute(
                "DELETE FROM public.site_watch_progress WHERE \"userId\" = $1 AND kind = $2 AND \"itemId\" = $3",
                &[&user_id, &kind, &id],
            )
            .await
        {
            removed += n;
        }
    }
    cached_json(json!({ "ok": true, "removed": removed }), "private, no-store")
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
        "episode" if !id.is_empty() => {
            handle_episode_detail(State(state), AxumPath(id.to_owned())).await
        },
        "game" => handle_games_preload(State(state)).await,
        _ => bad_request_json(
            "Unsupported crawl target",
            "invalid_crawl_target",
            "Provide kind='episode'|'game'",
        ),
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

/// `POST /api/v1/chat` & `POST /v1/chat/completions` — grounded RAG chat powered by PG 18 + `shenron-rag`!
pub async fn handle_chat_completions(
    State(state): State<AppState>,
    Json(body): Json<Value>,
) -> Response {
    let prompt = body
        .get("message")
        .or_else(|| body.get("prompt"))
        .or_else(|| body.get("question"))
        .and_then(Value::as_str)
        .map(str::to_owned)
        .or_else(|| {
            body.get("messages").and_then(Value::as_array).and_then(|msgs| {
                msgs.iter()
                    .rev()
                    .find(|m| m.get("role").and_then(Value::as_str) == Some("user"))
                    .and_then(|m| m.get("content").and_then(Value::as_str))
                    .map(str::to_owned)
            })
        })
        .unwrap_or_default();

    if prompt.trim().is_empty() {
        return bad_request_json(
            "Missing chat message",
            "missing_message",
            "Provide prompt or messages[].",
        );
    }

    let persona = body.get("persona").and_then(Value::as_str).unwrap_or("shenron").to_owned();
    let outcome = rag_pg::rag_chat(
        &state,
        &rag_pg::RagChatRequest {
            q: prompt.clone(),
            persona,
            page_context: String::new(),
            lang: body.get("lang").and_then(Value::as_str).map(str::to_owned),
            entity: body.get("entity").and_then(Value::as_str).map(str::to_owned),
            source_id: body.get("sourceId").and_then(Value::as_str).map(str::to_owned),
            kind: body.get("kind").and_then(Value::as_str).map(str::to_owned),
        },
    )
    .await;

    let (content, model, rag_meta) = match outcome {
        rag_pg::RagChatOutcome::Ok { answer, citations, refusal, hits, mode, model, .. } => (
            answer.clone(),
            model,
            json!({ "answer": answer, "citations": citations, "refusal": refusal, "hits": hits, "mode": mode }),
        ),
        _ => {
            let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
            let answer_json = corpus.ask_json(&prompt, &shenron_rag::dragonball::process_env).await;
            let content =
                answer_json.get("answer").and_then(Value::as_str).unwrap_or("").to_owned();
            let model = answer_json
                .get("model")
                .and_then(Value::as_str)
                .unwrap_or("shenron-rust-rag")
                .to_owned();
            (content, model, answer_json)
        },
    };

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
            "rag": rag_meta,
        }),
        "no-store",
    )
}

/// `GET /api/v1/memory`
pub async fn handle_memory_list(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(q): Query<CatalogQuery>,
) -> Response {
    if let Err(denied) = auth::require_bot(&headers, &state.env) {
        return *denied;
    }
    let Ok(path) = shenron_home::paths::state_dir().map(|d| d.join("memory.sqlite")) else {
        return cached_json(json!({ "memories": [], "items": [], "total": 0 }), "no-store");
    };
    let Ok(store) = shenron_memory::SqliteLocalProvider::open(&path) else {
        return cached_json(json!({ "memories": [], "items": [], "total": 0 }), "no-store");
    };
    let mut query = shenron_memory::MemoryQuery::for_agent("shenron");
    query.q = q.q;
    query.limit = q.limit.and_then(|n| u32::try_from(n.clamp(1, 200)).ok());
    let items = store.search(query).await.unwrap_or_default();
    cached_json(json!({ "memories": items, "items": items, "total": items.len() }), "no-store")
}

/// `POST /api/v1/memory/{id}/delete`
pub async fn handle_memory_delete(
    State(state): State<AppState>,
    headers: HeaderMap,
    AxumPath(id): AxumPath<String>,
) -> Response {
    if let Err(denied) = auth::require_bot(&headers, &state.env) {
        return *denied;
    }
    let Ok(path) = shenron_home::paths::state_dir().map(|d| d.join("memory.sqlite")) else {
        return cached_json(json!({ "ok": false, "deleted": false }), "no-store");
    };
    let deleted = match shenron_memory::SqliteLocalProvider::open(&path) {
        Ok(store) => store.delete(&id).await.is_ok(),
        Err(_) => false,
    };
    cached_json(json!({ "ok": deleted, "id": id, "deleted": deleted }), "no-store")
}

/// `POST /api/v1/memory/clear`
pub async fn handle_memory_clear(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = auth::require_bot(&headers, &state.env) {
        return *denied;
    }
    let Ok(path) = shenron_home::paths::state_dir().map(|d| d.join("memory.sqlite")) else {
        return cached_json(json!({ "ok": true, "cleared": 0 }), "no-store");
    };
    let mut cleared = 0usize;
    if let Ok(store) = shenron_memory::SqliteLocalProvider::open(&path) {
        let mut query = shenron_memory::MemoryQuery::for_agent("shenron");
        query.limit = Some(1000);
        for item in store.search(query).await.unwrap_or_default() {
            if store.delete(&item.id).await.is_ok() {
                cleared += 1;
            }
        }
    }
    cached_json(json!({ "ok": true, "cleared": cleared }), "no-store")
}

/// `GET /api/local/health` & `GET /api/studio/status`
pub async fn handle_local_health(State(state): State<AppState>) -> Response {
    let (db, cache, pg_stats) = tokio::join!(
        state.store.check_db(),
        state.store.check_cache(),
        rag_pg::query_pg_stats(&state.store),
    );
    let corpus_docs = pg_stats.as_ref().map_or_else(
        || {
            i64::try_from(
                shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env).len(),
            )
            .unwrap_or(0)
        },
        |stats| stats.visible_docs,
    );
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
            "corpusDocs": corpus_docs,
            "vectors384": pg_stats.as_ref().map_or(0, |s| s.vectors_384),
            "ragBackend": if pg_stats.is_some() { "pg18-pgvector" } else { "local-corpus" },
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

fn site_config_table(section: &str) -> Option<&'static str> {
    match section {
        "launch" => Some("public.\"WikiLaunch\""),
        "chronology" => Some("public.\"ChronologyConfig\""),
        "banners" => Some("public.\"PageBanners\""),
        "home" => Some("public.\"HomeConfig\""),
        "theme" => Some("public.\"SiteTheme\""),
        "canon" => Some("public.\"CanonConfig\""),
        _ => None,
    }
}

/// `GET /api/v1/site/{section}` (`launch`, `chronology`, `banners`, `home`, `theme`, `canon`)
pub async fn handle_site_config_get(
    State(state): State<AppState>,
    AxumPath(section): AxumPath<String>,
) -> Response {
    let Some(table) = site_config_table(&section) else {
        return not_found_json("Site config section not found", "site_config_not_found");
    };
    let cache_key = format!("v1:site:{section}");
    if let Some(cached) = state.store.read_cache(&cache_key).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return cached_json(val, "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
    }
    let sql = format!("SELECT data FROM {table} WHERE id = 'default' LIMIT 1");
    let config = state
        .store
        .query_json_rows(&sql, &[])
        .await
        .unwrap_or_default()
        .into_iter()
        .next()
        .unwrap_or_else(|| json!({}));
    let payload = json!({ "section": section, "config": config });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(&cache_key, &serialized, 60).await;
    }
    cached_json(payload, "public, max-age=30, s-maxage=60, stale-while-revalidate=300")
}

/// `POST /api/v1/site/{section}` — persist singleton site config (`launch`, `chronology`, `banners`, `home`, `theme`, `canon`).
pub async fn handle_site_config_post(
    State(state): State<AppState>,
    headers: HeaderMap,
    AxumPath(section): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    let Some(table) = site_config_table(&section) else {
        return not_found_json("Site config section not found", "site_config_not_found");
    };
    if let Err(denied) = auth::require_bot(&headers, &state.env) {
        return *denied;
    }
    let config_val = body.get("config").cloned().unwrap_or(body);
    let Ok(serialized_cfg) = serde_json::to_string(&config_val) else {
        return bad_request_json(
            "Invalid JSON payload",
            "invalid_json",
            "Config payload could not be serialized.",
        );
    };
    let updated_by = headers.get("x-admin-actor").and_then(|v| v.to_str().ok()).unwrap_or("admin");
    let client = match state.store.pg_client().await {
        Ok(c) => c,
        Err(err) => {
            tracing::warn!(%err, %section, "postgres unavailable for site config save");
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(json!({ "error": "pg_unavailable", "detail": "Database connection unavailable." })),
            )
                .into_response();
        },
    };
    let sql = format!(
        "INSERT INTO {table} (id, data, \"updatedBy\", \"updatedAt\") \
         VALUES ('default', $1::text::jsonb, $2, now()) \
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, \"updatedBy\" = EXCLUDED.\"updatedBy\", \"updatedAt\" = now()"
    );
    if let Err(err) = client.execute(&sql, &[&serialized_cfg, &updated_by]).await {
        tracing::warn!(%err, %section, "failed to persist site config");
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": "site_config_save_failed", "detail": err.to_string() })),
        )
            .into_response();
    }
    let payload = json!({ "ok": true, "section": section, "config": config_val });
    if let Ok(cached_val) =
        serde_json::to_string(&json!({ "section": section, "config": config_val }))
    {
        state.store.write_cache(&format!("v1:site:{section}"), &cached_val, 60).await;
    }
    cached_json(payload, "no-store")
}

/// `GET /api/public/vfs/info`
pub async fn handle_vfs_info(State(state): State<AppState>) -> Response {
    if let Some(stats) = rag_pg::query_pg_stats(&state.store).await {
        return cached_json(
            json!({
                "ok": true,
                "available": true,
                "rag": {
                    "chunks": stats.visible_docs,
                    "documents": stats.visible_docs,
                    "vectorsF32": stats.vectors_384,
                    "model": stats.e5_model,
                    "kinds": stats.kinds,
                },
                "catalog": stats.wiki,
            }),
            SWR_PUBLIC_CACHE,
        );
    }
    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    let counts = state.store.catalog_counts().await;
    cached_json(
        json!({
            "ok": true,
            "available": true,
            "rag": { "chunks": corpus.len(), "documents": corpus.len() },
            "catalog": counts,
        }),
        SWR_PUBLIC_CACHE,
    )
}

/// `GET /api/bots`
pub async fn handle_admin_bots(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = auth::require_admin(&headers, &state.env) {
        return *denied;
    }
    let (db, users) = tokio::join!(
        state.store.check_db(),
        state.store.query_count("SELECT count(*)::bigint FROM bot.users", &[]),
    );
    cached_json(
        json!({
            "bots": [{
                "id": "shenron-bot",
                "name": "Shenron",
                "status": if db.connected { "online" } else { "degraded" },
                "runtime": "bun-gateway-rust-api",
                "users": users,
            }],
            "total": 1,
        }),
        "no-store",
    )
}

/// `GET /api/health/monitoring`
pub async fn handle_health_monitoring(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Response {
    if let Err(denied) = auth::require_admin(&headers, &state.env) {
        return *denied;
    }
    let (db, cache, counts) = tokio::join!(
        state.store.check_db(),
        state.store.check_cache(),
        state.store.catalog_counts(),
    );
    cached_json(
        json!({
            "ok": db.connected,
            "status": if db.connected { "healthy" } else { "degraded" },
            "runtime": "rust",
            "version": env!("CARGO_PKG_VERSION"),
            "database": db,
            "cache": cache,
            "catalog": counts,
        }),
        "no-store",
    )
}

/// `GET /api/stats/totals`
pub async fn handle_stats_totals(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = auth::require_admin(&headers, &state.env) {
        return *denied;
    }
    let (counts, users, shop_items, tickets) = tokio::join!(
        state.store.catalog_counts(),
        state.store.query_count("SELECT count(*)::bigint FROM bot.users", &[]),
        state.store.query_count("SELECT count(*)::bigint FROM bot.shop_items", &[]),
        state.store.query_count("SELECT count(*)::bigint FROM bot.tickets", &[]),
    );
    cached_json(
        json!({
            "users": users,
            "shopItems": shop_items,
            "tickets": tickets,
            "catalog": counts,
        }),
        "no-store",
    )
}

/// `GET /api/admin/pipeline`
pub async fn handle_admin_pipeline(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = auth::require_admin(&headers, &state.env) {
        return *denied;
    }
    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    let (counts, manga_pages) = tokio::join!(
        state.store.catalog_counts(),
        state.store.query_count("SELECT count(*)::bigint FROM bot.db_manga_pages", &[]),
    );
    cached_json(
        json!({
            "ok": true,
            "runtime": "rust",
            "ragChunks": corpus.len(),
            "mangaPages": manga_pages,
            "catalog": counts,
        }),
        "no-store",
    )
}

/// `GET /api/economy/stats`
pub async fn handle_economy_stats(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = auth::require_admin(&headers, &state.env) {
        return *denied;
    }
    let (users, shop_items) = tokio::join!(
        state.store.query_count("SELECT count(*)::bigint FROM bot.users", &[]),
        state.store.query_count("SELECT count(*)::bigint FROM bot.shop_items", &[]),
    );
    let mut total_zeni: i64 = 0;
    if let Ok(client) = state.store.pg_client().await
        && let Ok(row) = client
            .query_one("SELECT coalesce(sum(coalesce(zeni, 0))::bigint, 0) FROM bot.users", &[])
            .await
    {
        total_zeni = row.try_get(0).unwrap_or(0);
    }
    cached_json(
        json!({
            "totalUsers": users,
            "totalZeni": total_zeni,
            "shopItems": shop_items,
        }),
        "no-store",
    )
}

/// `GET /api/moderation/stats`
pub async fn handle_moderation_stats(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Response {
    if let Err(denied) = auth::require_admin(&headers, &state.env) {
        return *denied;
    }
    let (open_tickets, total_tickets) = tokio::join!(
        state
            .store
            .query_count("SELECT count(*)::bigint FROM bot.tickets WHERE closed_at IS NULL", &[]),
        state.store.query_count("SELECT count(*)::bigint FROM bot.tickets", &[]),
    );
    cached_json(
        json!({
            "openTickets": open_tickets,
            "totalTickets": total_tickets,
        }),
        "no-store",
    )
}

/// `GET /api/public/stats`
pub async fn handle_public_stats(State(state): State<AppState>) -> Response {
    const CACHE_KEY: &str = "v1:public:stats";
    if let Some(cached) = state.store.read_cache(CACHE_KEY).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return cached_json(val, SWR_PUBLIC_CACHE);
    }
    let (users, shop_items, achievements) = tokio::join!(
        state.store.query_count("SELECT count(*)::bigint FROM bot.users", &[]),
        state.store.query_count("SELECT count(*)::bigint FROM bot.shop_items", &[]),
        state.store.query_count("SELECT count(*)::bigint FROM bot.achievements", &[]),
    );
    let (mut total_xp, mut total_zeni) = (0_i64, 0_i64);
    if let Ok(client) = state.store.pg_client().await
        && let Ok(row) = client
            .query_one(
                "SELECT coalesce(sum(coalesce(xp, 0))::bigint, 0), \
                        coalesce(sum(coalesce(zeni, 0))::bigint, 0) FROM bot.users",
                &[],
            )
            .await
    {
        total_xp = row.try_get(0).unwrap_or(0);
        total_zeni = row.try_get(1).unwrap_or(0);
    }
    let payload = json!({
        "users": users,
        "totalXp": total_xp,
        "totalZeni": total_zeni,
        "achievementsUnlocked": achievements,
        "shopItems": shop_items,
        "inventoryItems": 0,
    });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(CACHE_KEY, &serialized, 60).await;
    }
    cached_json(payload, SWR_PUBLIC_CACHE)
}

/// `GET /api/public/shop` — public cosmetics catalog from `bot.shop_items`.
pub async fn handle_public_shop(State(state): State<AppState>) -> Response {
    const CACHE_KEY: &str = "v1:public:shop";
    if let Some(cached) = state.store.read_cache(CACHE_KEY).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return cached_json(val, SWR_PUBLIC_CACHE);
    }
    let mut items: Vec<Value> = Vec::new();
    if let Ok(client) = state.store.pg_client().await
        && let Ok(rows) = client
            .query(
                "SELECT key, type, name, description, price, role_id, meta \
                 FROM bot.shop_items WHERE enabled = 1 ORDER BY price ASC, name ASC",
                &[],
            )
            .await
    {
        for row in rows {
            let key: String = row.try_get(0).unwrap_or_default();
            let item_type: String = row.try_get(1).unwrap_or_default();
            let name: String = row.try_get(2).unwrap_or_default();
            let description: Option<String> = row.try_get(3).ok();
            let price: i64 = row.try_get(4).unwrap_or(0);
            let role_id: Option<String> = row.try_get(5).ok();
            let meta_raw: Option<String> = row.try_get(6).ok();
            let meta: Value = meta_raw
                .as_deref()
                .and_then(|s| serde_json::from_str(s).ok())
                .unwrap_or_else(|| json!({}));
            let preview = meta
                .get("preview")
                .or_else(|| meta.get("bannerPath"))
                .or_else(|| meta.get("badgePath"))
                .or_else(|| meta.get("cardPath"))
                .and_then(Value::as_str)
                .map(|raw| {
                    let trimmed = raw.trim().trim_start_matches("assets/");
                    if trimmed.starts_with("http://")
                        || trimmed.starts_with("https://")
                        || trimmed.starts_with('/')
                    {
                        trimmed.to_string()
                    } else {
                        format!("/{trimmed}")
                    }
                });
            let role_color = meta
                .get("roleColor")
                .or_else(|| meta.get("color"))
                .and_then(Value::as_str)
                .map(str::to_string);
            items.push(json!({
                "key": key,
                "type": item_type,
                "name": name,
                "description": description,
                "price": price,
                "effectivePrice": price,
                "roleId": role_id,
                "roleColor": role_color,
                "preview": preview,
            }));
        }
    }
    let payload = json!({ "items": items, "economy": Value::Null });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(CACHE_KEY, &serialized, 60).await;
    }
    cached_json(payload, SWR_PUBLIC_CACHE)
}

/// `GET /api/public/personas`
pub async fn handle_public_personas() -> Response {
    cached_json(
        json!({
            "personas": [
                { "id": "shenron", "name": "Shenron", "avatar": null, "online": true }
            ]
        }),
        SWR_PUBLIC_CACHE,
    )
}

/// `GET /api/public/leaderboard`
pub async fn handle_public_leaderboard(
    State(state): State<AppState>,
    Query(q): Query<CatalogQuery>,
) -> Response {
    let limit = q.limit.unwrap_or(12).clamp(1, 100);
    let metric = if q.metric.as_deref() == Some("zeni") { "zeni" } else { "xp" };
    let period = if q.period.as_deref() == Some("month") { "month" } else { "general" };
    let cache_key = format!("v1:public:leaderboard:{metric}:{period}:{limit}");
    if let Some(cached) = state.store.read_cache(&cache_key).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return cached_json(val, SWR_PUBLIC_CACHE);
    }
    let order_expr = if metric == "zeni" {
        "coalesce(u.zeni, 0) DESC, coalesce(u.xp, 0) DESC, u.id ASC"
    } else {
        "coalesce(u.xp, 0) DESC, coalesce(u.zeni, 0) DESC, u.id ASC"
    };
    let period_filter = if period == "month" {
        "AND ( \
            (coalesce(u.updated_at, u.last_message_at, 0) >= extract(epoch from date_trunc('month', now() at time zone 'UTC'))::bigint \
                AND coalesce(u.updated_at, u.last_message_at, 0) < 10000000000) \
            OR coalesce(u.updated_at, u.last_message_at, 0) >= (extract(epoch from date_trunc('month', now() at time zone 'UTC'))::bigint * 1000) \
        )"
    } else {
        ""
    };
    let bot_dev_id = std::env::var("BOT_DEV_ID")
        .ok()
        .map(|s| s.trim().to_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "281114294152724491".to_owned());
    let query = format!(
        "SELECT json_build_object(\
            'rank', row_number() OVER (ORDER BY {order_expr}), \
            'discordId', u.id, \
            'username', coalesce(nullif(dm.nickname, ''), nullif(dm.global_name, ''), nullif(dm.username, ''), u.id), \
            'avatarUrl', CASE WHEN dm.avatar_hash IS NOT NULL AND dm.avatar_hash <> '' \
                THEN 'https://cdn.discordapp.com/avatars/' || u.id || '/' || dm.avatar_hash || '.webp?size=128' \
                ELSE NULL END, \
            'xp', coalesce(u.xp, 0), \
            'zeni', coalesce(u.zeni, 0), \
            'level', CASE WHEN coalesce(u.xp, 0) <= 0 THEN 0 ELSE coalesce(u.last_level_reached, 1) END\
         ) FROM bot.users u \
         LEFT JOIN bot.discord_members dm ON dm.user_id = u.id \
         WHERE coalesce(dm.bot, 0) = 0 AND u.id <> $2 {period_filter} \
         ORDER BY {order_expr} LIMIT $1"
    );
    let rows = state.store.query_json_rows(&query, &[&limit, &bot_dev_id]).await.unwrap_or_default();
    let payload = json!({ "leaderboard": rows });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(&cache_key, &serialized, 60).await;
    }
    cached_json(payload, SWR_PUBLIC_CACHE)
}

/// `GET /api/public/presence`
pub async fn handle_public_presence(State(state): State<AppState>) -> Response {
    let total = state.store.query_count("SELECT count(*)::bigint FROM bot.users", &[]).await;
    cached_json(
        json!({
            "total": total,
            "online": 0,
            "members": [],
        }),
        "public, max-age=15, stale-while-revalidate=60",
    )
}

/// `GET /assets/wiki/{category}/{filename}` — serve uploaded wiki artwork (cards, databooks, characters, games, etc.).
pub async fn handle_wiki_upload_asset(
    AxumPath((category, filename)): AxumPath<(String, String)>,
) -> Response {
    let valid_cat = !category.is_empty()
        && category.len() <= 32
        && category
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-' || b == b'_');
    let valid_file = !filename.is_empty()
        && filename.len() <= 128
        && !filename.contains("..")
        && filename.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.'));
    if !valid_cat || !valid_file {
        return not_found_json("Asset not found", "asset_not_found");
    }
    let root = std::env::var("SHENRON_WIKI_UPLOADS_DIR")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "/srv/shenron/data/bot/data/wiki-uploads".to_owned());
    let path = std::path::PathBuf::from(root).join(&category).join(&filename);
    let Ok(bytes) = tokio::fs::read(&path).await else {
        return not_found_json("Asset not found", "asset_not_found");
    };
    let lower = filename.to_ascii_lowercase();
    let content_type = if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".gif") {
        "image/gif"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else if lower.ends_with(".avif") {
        "image/avif"
    } else {
        "application/octet-stream"
    };
    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, HeaderValue::from_static(content_type)),
            (
                header::CACHE_CONTROL,
                HeaderValue::from_static("public, max-age=31536000, immutable"),
            ),
            (header::ACCESS_CONTROL_ALLOW_ORIGIN, HeaderValue::from_static("*")),
        ],
        bytes,
    )
        .into_response()
}

/// `GET /vendor/hls.min.js`
pub async fn handle_vendor_hls() -> Response {
    (
        StatusCode::FOUND,
        [(
            header::LOCATION,
            HeaderValue::from_static("https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js"),
        )],
    )
        .into_response()
}
