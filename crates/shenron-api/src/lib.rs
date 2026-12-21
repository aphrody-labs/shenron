// SPDX-License-Identifier: Apache-2.0
#![forbid(unsafe_code)]
//! Complete native Rust HTTP backend, API, and front-routing server for Shenron (`dragonballfr.com`,
//! `tv.dragonballfr.com`, and `apps/bot`).
//!
//! Preserves 100% golden-case parity on [`OPERATIONS`] (`tests/contract.rs`, `tests/parity.rs`)
//! while serving the entire consolidated backend API (`/api/v1/*`, `/api/public/*`,
//! `/api/internal/bot/*`, `/api/local/*`, `/api/studio/*`, `/v1/*`, signed stream/media/CDN
//! proxies, subdomain 308 consolidation, and optional pure-UI reverse proxy to `apps/site`).

pub mod arena_ws;
pub mod auth;
pub mod bot_rpc;
pub mod db;
pub mod discord;
pub mod downloader;
pub mod env;
pub mod front;
mod http;
mod lexicon;
pub mod llm_gateway;
pub mod media_proxy;
pub mod providers;
pub mod rag_pg;
pub mod slugs;
pub mod v1;

use std::sync::{Arc, RwLock};

use axum::{
    Json, Router,
    http::{StatusCode, header::CACHE_CONTROL},
    middleware,
    response::{IntoResponse, Response},
    routing::{get, post},
};
use serde_json::json;
use shenron_lexicon::Lexicon;
use tower_http::{
    compression::CompressionLayer,
    cors::{Any, CorsLayer},
};

use crate::{
    bot_rpc::{BotMemoryFallback, SharedBotFallback},
    db::BackendStore,
};

/// Golden-tested OpenAPI operations checked against `packages/api/openapi/public.json` and
/// `data/api/fixtures/*.json` (`tests/contract.rs` and `tests/parity.rs`).
pub const OPERATIONS: &[(&str, &str)] = &[
    ("get", "/health"),
    ("get", "/api/health"),
    ("get", "/api/public/lexicon"),
    ("get", "/api/public/lexicon/{idOrForm}"),
];

/// Complete inventory of native Rust backend HTTP endpoints exported by `/api/openapi.json`.
pub const ALL_BACKEND_ROUTES: &[(&str, &str)] = &[
    ("get", "/health"),
    ("get", "/api/health"),
    ("get", "/api/health/check"),
    ("get", "/api/v1/health"),
    ("get", "/api/v1/protocols"),
    ("post", "/api/v1/assets/probe"),
    ("get", "/api/v1/auth/status"),
    ("get", "/api/v1/providers/status"),
    ("get", "/api/v1/env/diagnostics"),
    ("get", "/api/v1/canon"),
    ("get", "/api/v1/favorites"),
    ("get", "/api/v1/account/favorites"),
    ("post", "/api/v1/account/favorites"),
    ("get", "/api/v1/account/watch-progress"),
    ("post", "/api/v1/account/watch-progress"),
    ("post", "/api/v1/account/watch-progress/remove"),
    ("get", "/api/openapi.json"),
    ("get", "/api/public/openapi.json"),
    ("get", "/api/v1/csrf"),
    ("get", "/api/v1/theme"),
    ("post", "/api/v1/theme"),
    ("get", "/api/v1/series"),
    ("get", "/api/v1/series/{slugOrCode}"),
    ("get", "/api/v1/episodes"),
    ("get", "/api/v1/episodes/{slugOrId}"),
    ("get", "/api/v1/episodes/{slugOrId}/neighbors"),
    ("get", "/api/v1/movies"),
    ("get", "/api/v1/movies/{slugOrId}"),
    ("get", "/api/v1/sagas"),
    ("get", "/api/v1/sagas/{slugOrId}"),
    ("get", "/api/v1/games"),
    ("get", "/api/v1/games/preload"),
    ("get", "/api/v1/games/steam/{appId}"),
    ("get", "/api/v1/games/{slugOrId}"),
    ("get", "/api/v1/characters"),
    ("get", "/api/v1/characters/{slugOrId}"),
    ("get", "/api/v1/timeline"),
    ("get", "/api/v1/wiki/timeline"),
    ("get", "/api/v1/wiki/timeline/events"),
    ("get", "/api/v1/wiki/timeline/atlas"),
    ("get", "/api/v1/manga/volumes"),
    ("get", "/api/v1/manga/chapters"),
    ("get", "/api/v1/manga/pages"),
    ("get", "/api/v1/databooks"),
    ("get", "/api/v1/frames/live"),
    ("get", "/api/v1/sources"),
    ("get", "/api/v1/search"),
    ("get", "/api/v1/corpus/search"),
    ("get", "/api/public/rag/search"),
    ("get", "/api/public/rag/context"),
    ("get", "/api/public/wiki/categories"),
    ("get", "/api/public/wiki/{category}"),
    ("get", "/api/public/wiki/{category}/{idOrSlug}"),
    ("get", "/api/public/lexicon"),
    ("get", "/api/public/lexicon/{idOrForm}"),
    ("get", "/api/v1/stream/episode/{slugOrId}"),
    ("get", "/api/v1/stream/movie/{slugOrId}"),
    ("get", "/api/v1/stream/proxy"),
    ("get", "/api/v1/stream/resolve"),
    ("get", "/api/v1/media/proxy"),
    ("get", "/api/v1/media/card"),
    ("get", "/api/v1/ratings/{targetType}/{targetId}"),
    ("post", "/api/v1/ratings/{targetType}/{targetId}"),
    ("get", "/api/v1/comments/{targetKind}/{targetId}"),
    ("post", "/api/v1/comments/{targetKind}/{targetId}"),
    ("post", "/api/v1/comments/{commentId}/react"),
    ("get", "/api/v1/site/{section}"),
    ("post", "/api/v1/site/{section}"),
    ("get", "/api/v1/indexer/status"),
    ("get", "/api/v1/admin/status"),
    ("get", "/api/v1/tv/enrichment/{slugOrId}"),
    ("get", "/api/v1/tv/timeline"),
    ("get", "/api/v1/tv/timeline/events"),
    ("get", "/api/v1/tv/timeline/atlas"),
    ("post", "/api/v1/crawl/enrich"),
    ("get", "/api/v1/crawl/stream"),
    ("get", "/api/v1/models"),
    ("get", "/v1/models"),
    ("post", "/api/v1/chat"),
    ("post", "/v1/chat/completions"),
    ("get", "/api/v1/memory"),
    ("post", "/api/v1/memory/{id}/delete"),
    ("post", "/api/v1/memory/clear"),
    ("get", "/api/local/health"),
    ("get", "/api/local/rag/search"),
    ("get", "/api/studio/status"),
    ("get", "/api/internal/bot/health"),
    ("get", "/api/internal/bot/stats"),
    ("get", "/api/internal/bot/episodes"),
    ("get", "/api/internal/bot/search"),
    ("get", "/api/internal/bot/settings/{guildId}"),
    ("put", "/api/internal/bot/settings/{guildId}"),
    ("patch", "/api/internal/bot/settings/{guildId}"),
    ("post", "/api/internal/bot/settings/{guildId}"),
    ("post", "/api/internal/bot/rpc"),
    ("get", "/api/public/sources"),
    ("get", "/api/public/data/coverage"),
    ("get", "/api/public/rag/search"),
    ("get", "/api/public/rag/context"),
    ("get", "/api/public/rag/chat"),
    ("post", "/api/public/rag/chat"),
    ("get", "/api/v1/rag/search"),
    ("get", "/api/v1/rag/context"),
    ("get", "/api/v1/vfs"),
    ("get", "/api/v1/shenron/health"),
    ("get", "/api/v1/shenron/rag/stats"),
    ("get", "/api/v1/shenron/rag/search"),
    ("get", "/api/v1/shenron/rag/document"),
    ("post", "/api/v1/shenron/rag/ingest"),
    ("post", "/api/v1/shenron/rag/sync/finish"),
    ("post", "/api/v1/shenron/embed"),
    ("post", "/api/v1/shenron/llm/chat"),
    ("get", "/api/public/vfs/info"),
    ("get", "/api/public/stats"),
    ("get", "/api/public/shop"),
    ("get", "/api/public/personas"),
    ("get", "/api/public/presence"),
    ("get", "/api/a2a/events"),
    ("get", "/api/bots"),
    ("get", "/api/health/monitoring"),
    ("get", "/api/stats/totals"),
    ("get", "/api/admin/pipeline"),
    ("get", "/api/economy/stats"),
    ("get", "/api/moderation/stats"),
    ("get", "/api/v1/leaderboard"),
    ("get", "/api/discord/channels"),
    ("get", "/api/discord/messages"),
    ("post", "/api/discord/send"),
    ("get", "/api/discord/guild"),
    ("get", "/api/discord/roles"),
    ("get", "/api/discord/members"),
    ("get", "/arena-ws"),
    ("get", "/arena-ws/health"),
    ("get", "/assets/wiki/{category}/{filename}"),
    ("get", "/vendor/hls.min.js"),
];

/// Shared runtime state of the Rust backend server.
#[derive(Clone)]
pub struct AppState {
    pub store: BackendStore,
    pub http: reqwest::Client,
    pub bot_fallback: SharedBotFallback,
    pub site_upstream: Option<Arc<str>>,
    pub env: Arc<env::ServerEnv>,
    pub arena: Arc<arena_ws::ArenaState>,
}

impl AppState {
    /// Construct runtime state from centralized [`env::ServerEnv`].
    #[must_use]
    pub fn from_env() -> Self {
        let resolved_env = env::ServerEnv::from_env();
        let site_upstream =
            resolved_env.site_upstream.as_ref().map(|v| Arc::<str>::from(v.value.as_str()));
        let store = BackendStore::from_server_env(&resolved_env);
        Self::with_env(store, site_upstream, Arc::new(resolved_env))
    }

    /// Construct offline state for deterministic tests without PostgreSQL/Redis.
    #[must_use]
    pub fn offline() -> Self {
        let empty = std::collections::HashMap::<String, String>::new();
        Self::with_env(BackendStore::offline(), None, Arc::new(env::ServerEnv::from_source(&empty)))
    }

    /// Construct explicit state with an optional pure-UI `apps/site` upstream URL.
    #[must_use]
    pub fn new(store: BackendStore, site_upstream: Option<Arc<str>>) -> Self {
        Self::with_env(store, site_upstream, Arc::new(env::ServerEnv::from_env()))
    }

    /// Construct explicit state with a custom [`env::ServerEnv`].
    #[must_use]
    pub fn with_env(
        store: BackendStore,
        site_upstream: Option<Arc<str>>,
        server_env: Arc<env::ServerEnv>,
    ) -> Self {
        let _ = rustls::crypto::ring::default_provider().install_default();
        let http = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(30))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self {
            store,
            http,
            bot_fallback: Arc::new(RwLock::new(BotMemoryFallback::default())),
            site_upstream,
            env: server_env,
            arena: arena_ws::ArenaState::new(),
        }
    }
}

/// Capabilities behind the routes; a group whose capability is absent is not mounted.
#[derive(Clone, Copy)]
pub struct Ports {
    pub lexicon: Option<&'static Lexicon>,
}

impl Default for Ports {
    /// The embedded lexicon (`data/lexicon/terms.json`).
    fn default() -> Self {
        Self { lexicon: Some(Lexicon::embedded()) }
    }
}

/// Default full native Rust backend router (reads `DATABASE_URL`, `REDIS_URL`, `SHENRON_SITE_UPSTREAM`).
pub fn router(ports: Ports) -> Router {
    router_with_state(ports, AppState::from_env())
}

/// Build the ultra-fast, zero-auth-friction LLM Data & Server Gateway router (`/api/llm/*`)
/// sharing the exact same PostgreSQL pool, Redis connection, HTTP/2 client, and in-process
/// server routes as `shenron-api`. Mount ONLY on loopback / isolated control-plane listeners.
pub fn llm_gateway_router(ports: Ports) -> Router {
    let state = AppState::from_env();
    let server_router = router_with_state(ports, state.clone());
    llm_gateway::routes(state, server_router)
}

/// Build the complete native Rust backend router with explicit [`AppState`].
pub fn router_with_state(ports: Ports, state: AppState) -> Router {
    let health = |policy: String| move || std::future::ready(ok(&policy));
    let cors = CorsLayer::new().allow_origin(Any).allow_methods(Any).allow_headers(Any);

    let mut api = Router::new()
        .route("/health", get(health(http::public_cache(5))))
        .route("/api/health", get(health("no-store".into())))
        .route("/api/health/check", get(v1::handle_v1_health))
        .route("/api/v1/health", get(v1::handle_v1_health))
        .route("/api/v1/auth/status", get(v1::handle_auth_status))
        .route("/api/v1/providers/status", get(v1::handle_providers_status))
        .route("/api/v1/env/diagnostics", get(v1::handle_env_diagnostics))
        .route("/api/v1/canon", get(v1::handle_canon_config))
        .route("/api/v1/favorites", get(v1::handle_favorites_list))
        .route(
            "/api/v1/account/favorites",
            get(v1::handle_account_favorites_get).post(v1::handle_account_favorites_save),
        )
        .route(
            "/api/v1/account/watch-progress",
            get(v1::handle_account_watch_progress_get).post(v1::handle_account_watch_progress_save),
        )
        .route(
            "/api/v1/account/watch-progress/remove",
            post(v1::handle_account_watch_progress_remove),
        )
        .route("/api/openapi.json", get(v1::handle_openapi))
        .route("/api/public/openapi.json", get(v1::handle_openapi))
        .route("/api/v1/csrf", get(v1::handle_csrf))
        .route("/api/v1/theme", get(v1::handle_get_theme).post(v1::handle_post_theme))
        .route("/api/v1/series", get(v1::handle_series_list))
        .route("/api/v1/series/{slugOrCode}", get(v1::handle_series_detail))
        .route("/api/v1/episodes", get(v1::handle_episodes_list))
        .route("/api/v1/episodes/{slugOrId}/neighbors", get(v1::handle_episode_neighbors))
        .route("/api/v1/episodes/{slugOrId}", get(v1::handle_episode_detail))
        .route("/api/v1/movies", get(v1::handle_movies_list))
        .route("/api/v1/movies/{slugOrId}", get(v1::handle_movie_detail))
        .route("/api/v1/sagas", get(v1::handle_sagas_list))
        .route("/api/v1/sagas/{slugOrId}", get(v1::handle_saga_detail))
        .route("/api/v1/games", get(v1::handle_games_list))
        .route("/api/v1/games/preload", get(v1::handle_games_preload))
        .route("/api/v1/games/steam/{appId}", get(media_proxy::handle_games_steam))
        .route("/api/v1/games/{slugOrId}", get(v1::handle_game_detail))
        .route("/api/v1/characters", get(v1::handle_characters_list))
        .route("/api/v1/characters/{slugOrId}", get(v1::handle_character_detail))
        .route("/api/v1/timeline", get(v1::handle_timeline))
        .route("/api/v1/tv/timeline", get(v1::handle_wiki_timeline_items))
        .route("/api/v1/tv/timeline/events", get(v1::handle_timeline))
        .route("/api/v1/tv/timeline/atlas", get(v1::handle_wiki_timeline_atlas))
        .route("/api/v1/wiki/timeline", get(v1::handle_wiki_timeline_items))
        .route("/api/v1/wiki/timeline/events", get(v1::handle_timeline))
        .route("/api/v1/wiki/timeline/atlas", get(v1::handle_wiki_timeline_atlas))
        .route("/api/v1/manga/volumes", get(v1::handle_manga_volumes))
        .route("/api/v1/manga/chapters", get(v1::handle_manga_chapters))
        .route("/api/v1/manga/pages", get(v1::handle_manga_pages))
        .route("/api/v1/databooks", get(v1::handle_databooks))
        .route("/api/v1/frames/live", get(v1::handle_live_frames))
        .route("/api/v1/sources", get(v1::handle_sources))
        .route("/api/public/sources", get(v1::handle_sources))
        .route("/api/v1/leaderboard", get(v1::handle_public_leaderboard))
        .route("/api/v1/search", get(v1::handle_search))
        .route("/api/v1/corpus/search", get(v1::handle_rag_search))
        .route("/api/v1/rag/search", get(v1::handle_rag_search))
        .route("/api/v1/rag/context", get(v1::handle_rag_context))
        .route("/api/public/rag/search", get(v1::handle_rag_search))
        .route("/api/public/rag/context", get(v1::handle_rag_context))
        .route("/api/public/rag/chat", get(v1::handle_rag_chat).post(v1::handle_rag_chat))
        .route("/api/public/data/coverage", get(v1::handle_data_coverage))
        .route("/api/v1/vfs", get(v1::handle_v1_vfs))
        .route("/api/v1/shenron/health", get(v1::handle_shenron_health))
        .route("/api/v1/shenron/rag/stats", get(v1::handle_shenron_rag_stats))
        .route("/api/v1/shenron/rag/search", get(v1::handle_shenron_rag_search))
        .route("/api/v1/shenron/rag/document", get(v1::handle_shenron_rag_document))
        .route("/api/v1/shenron/rag/ingest", post(v1::handle_shenron_rag_ingest))
        .route("/api/v1/shenron/rag/sync/finish", post(v1::handle_shenron_rag_sync_finish))
        .route("/api/v1/shenron/embed", post(v1::handle_shenron_embed))
        .route("/api/v1/shenron/llm/chat", post(v1::handle_shenron_llm_chat))
        .route("/api/public/vfs/info", get(v1::handle_vfs_info))
        .route("/api/public/stats", get(v1::handle_public_stats))
        .route("/api/public/shop", get(v1::handle_public_shop))
        .route("/api/public/personas", get(v1::handle_public_personas))
        .route("/api/public/leaderboard", get(v1::handle_public_leaderboard))
        .route("/api/public/presence", get(v1::handle_public_presence))
        .route("/api/a2a/events", get(v1::handle_crawl_stream))
        .route("/api/bots", get(v1::handle_admin_bots))
        .route("/api/health/monitoring", get(v1::handle_health_monitoring))
        .route("/api/stats/totals", get(v1::handle_stats_totals))
        .route("/api/admin/pipeline", get(v1::handle_admin_pipeline))
        .route("/api/economy/stats", get(v1::handle_economy_stats))
        .route("/api/moderation/stats", get(v1::handle_moderation_stats))
        .route("/api/public/wiki/categories", get(v1::handle_wiki_categories))
        .route("/api/public/wiki/{category}", get(v1::handle_wiki_category_list))
        .route("/api/public/wiki/{category}/{idOrSlug}", get(v1::handle_wiki_category_item))
        .route("/api/v1/stream/episode/{slugOrId}", get(v1::handle_stream_episode))
        .route("/api/v1/stream/movie/{slugOrId}", get(v1::handle_stream_movie))
        .route("/api/v1/stream/proxy", get(media_proxy::handle_stream_proxy))
        .route("/api/v1/stream/resolve", get(media_proxy::handle_stream_resolve_url))
        .route("/api/v1/media/proxy", get(media_proxy::handle_media_proxy))
        .route("/api/v1/media/card", get(v1::handle_media_card))
        .route(
            "/api/v1/ratings/{targetType}/{targetId}",
            get(v1::handle_get_ratings).post(v1::handle_post_ratings),
        )
        .route(
            "/api/v1/comments/{targetKind}/{targetId}",
            get(v1::handle_get_comments).post(v1::handle_post_comments),
        )
        .route("/api/v1/comments/{commentId}/react", post(v1::handle_react_comment))
        .route(
            "/api/v1/site/{section}",
            get(v1::handle_site_config_get).post(v1::handle_site_config_post),
        )
        .route("/api/v1/indexer/status", get(v1::handle_indexer_status))
        .route("/api/v1/admin/status", get(v1::handle_admin_status))
        .route("/api/v1/tv/enrichment/{slugOrId}", get(v1::handle_tv_enrichment))
        .route("/api/v1/crawl/enrich", post(v1::handle_crawl_enrich))
        .route("/api/v1/crawl/stream", get(v1::handle_crawl_stream))
        .route("/api/v1/models", get(v1::handle_models))
        .route("/v1/models", get(v1::handle_models))
        .route("/api/v1/chat", post(v1::handle_chat_completions))
        .route("/v1/chat/completions", post(v1::handle_chat_completions))
        .route("/api/v1/memory", get(v1::handle_memory_list))
        .route("/api/v1/memory/{id}/delete", post(v1::handle_memory_delete))
        .route("/api/v1/memory/clear", post(v1::handle_memory_clear))
        .route("/api/local/health", get(v1::handle_local_health))
        .route("/api/local/rag/search", get(v1::handle_rag_search))
        .route("/api/studio/status", get(v1::handle_local_health))
        .route("/api/internal/bot/health", get(bot_rpc::handle_bot_health))
        .route("/api/internal/bot/stats", get(bot_rpc::handle_bot_stats))
        .route("/api/internal/bot/episodes", get(bot_rpc::handle_bot_episodes))
        .route("/api/internal/bot/search", get(bot_rpc::handle_bot_search))
        .route(
            "/api/internal/bot/settings/{guildId}",
            get(bot_rpc::handle_bot_get_settings)
                .put(bot_rpc::handle_bot_update_settings)
                .patch(bot_rpc::handle_bot_update_settings)
                .post(bot_rpc::handle_bot_update_settings),
        )
        .route("/api/discord/channels", get(discord::handle_discord_channels))
        .route("/api/discord/messages", get(discord::handle_discord_messages))
        .route("/api/discord/send", post(discord::handle_discord_send))
        .route("/api/discord/guild", get(discord::handle_discord_guild))
        .route("/api/discord/roles", get(discord::handle_discord_roles))
        .route("/api/discord/members", get(discord::handle_discord_members))
        .route("/arena-ws", get(arena_ws::handle_arena_ws))
        .route("/arena-ws/health", get(arena_ws::handle_arena_ws_health))
        .route("/api/internal/bot/rpc", post(bot_rpc::handle_bot_rpc))
        .route("/assets/wiki/{category}/{filename}", get(v1::handle_wiki_upload_asset))
        .route("/vendor/hls.min.js", get(v1::handle_vendor_hls))
        .route("/api/v1/protocols", get(downloader::handle_protocols))
        .route("/api/v1/assets/probe", post(downloader::handle_asset_probe))
        .with_state(state.clone());

    if let Some(lexicon) = ports.lexicon {
        api = api.merge(lexicon::routes(lexicon, state.store.clone()));
    }

    if let Some(upstream) = state.site_upstream {
        let proxy_http = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(30))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .unwrap_or_else(|_| state.http.clone());
        api = api.fallback(move |req: axum::extract::Request| {
            let http = proxy_http.clone();
            let upstream = Arc::clone(&upstream);
            async move {
                let path = req.uri().path();
                if path == "/api" || path.starts_with("/api/") {
                    return (
                        StatusCode::NOT_FOUND,
                        Json(json!({
                            "ok": false,
                            "status": 404,
                            "code": "not_found",
                            "error": "API route not found",
                            "path": path,
                        })),
                    )
                        .into_response();
                }
                front::proxy_to_site_upstream(&http, &upstream, req).await
            }
        });
    }

    api.layer(CompressionLayer::new())
        .layer(cors)
        .layer(middleware::from_fn(downloader::http3_alt_svc_middleware))
        .layer(middleware::from_fn(front::subdomain_redirect_middleware))
}

fn ok(policy: &str) -> Response {
    ([(CACHE_CONTROL, policy.to_owned())], Json(json!({ "status": "ok" }))).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::{Body, to_bytes},
        http::{Request, StatusCode},
    };
    use tower::ServiceExt;

    #[tokio::test]
    async fn full_rust_backend_serves_v1_health_openapi_rag_and_bot_auth() {
        let app = router_with_state(Ports::default(), AppState::offline());

        // 1. /api/v1/health reports rust runtime
        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/v1/health").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body: serde_json::Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 1 << 20).await.unwrap()).unwrap();
        assert_eq!(body["runtime"], "rust");
        assert_eq!(body["ok"], true);

        // 2. /api/openapi.json exposes full backend route catalogue
        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/openapi.json").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let spec: serde_json::Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 1 << 20).await.unwrap()).unwrap();
        assert!(spec["paths"]["/api/v1/episodes"].is_object());
        assert!(spec["paths"]["/api/internal/bot/rpc"].is_object());

        // 3. /api/public/rag/search and /api/v1/rag/search execute Rust RAG search
        for path in
            ["/api/public/rag/search?q=Goku+Super+Saiyan", "/api/v1/rag/search?q=Goku+Super+Saiyan"]
        {
            let res = app
                .clone()
                .oneshot(Request::builder().uri(path).body(Body::empty()).unwrap())
                .await
                .unwrap();
            assert_eq!(res.status(), StatusCode::OK);
            let rag: serde_json::Value =
                serde_json::from_slice(&to_bytes(res.into_body(), 1 << 20).await.unwrap()).unwrap();
            assert!(rag["total"].as_u64().unwrap_or(0) > 0);
        }

        // 3b. /api/v1/rag/context, /api/public/data/coverage, /api/v1/vfs, and /api/public/rag/chat respond cleanly
        for path in ["/api/v1/rag/context?q=Goku", "/api/public/data/coverage", "/api/v1/vfs"] {
            let res = app
                .clone()
                .oneshot(Request::builder().uri(path).body(Body::empty()).unwrap())
                .await
                .unwrap();
            assert_eq!(res.status(), StatusCode::OK);
        }
        let chat_empty = app
            .clone()
            .oneshot(
                Request::builder().uri("/api/public/rag/chat?q=a").body(Body::empty()).unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(chat_empty.status(), StatusCode::OK);

        // 3c. /api/v1/shenron/* fail-closed when compute tokens are unconfigured offline
        let compute_denied = app
            .clone()
            .oneshot(Request::builder().uri("/api/v1/shenron/health").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert!(
            compute_denied.status() == StatusCode::UNAUTHORIZED
                || compute_denied.status() == StatusCode::SERVICE_UNAVAILABLE
        );

        // 4. /api/v1/series returns all 9 canonical Dragon Ball series
        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/v1/series").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let series: serde_json::Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 1 << 20).await.unwrap()).unwrap();
        assert_eq!(series["total"], 9);

        // 5. Subdomain redirect middleware routes wiki.dragonballfr.com/movies -> tv.dragonballfr.com/movies
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/movies")
                    .header("host", "wiki.dragonballfr.com")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::PERMANENT_REDIRECT);
        assert_eq!(
            res.headers().get("location").and_then(|v| v.to_str().ok()),
            Some("https://tv.dragonballfr.com/movies")
        );

        // 6. Site readiness probe (/api/health/check) + auth/providers/canon endpoints
        for uri in [
            "/api/health/check",
            "/api/v1/auth/status",
            "/api/v1/providers/status",
            "/api/v1/canon",
        ] {
            let res = app
                .clone()
                .oneshot(Request::builder().uri(uri).body(Body::empty()).unwrap())
                .await
                .unwrap();
            assert_eq!(res.status(), StatusCode::OK, "expected 200 for {uri}");
        }

        // 7. Admin-gated /api/v1/env/diagnostics fails closed (503) when unconfigured
        let res = app
            .oneshot(Request::builder().uri("/api/v1/env/diagnostics").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::SERVICE_UNAVAILABLE);
    }
}
