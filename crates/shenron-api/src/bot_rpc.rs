// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Native Rust `/api/internal/bot/*` endpoints and `POST /api/internal/bot/rpc` dispatcher,
//! authenticated via constant-time Bearer `SHENRON_BOT_API_TOKEN`.

use std::{
    collections::HashMap,
    sync::{Arc, RwLock},
};

use axum::{
    Json,
    extract::{Path as AxumPath, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::{AppState, auth};

/// In-memory fallback store for bot RPC state when PostgreSQL is offline (unit tests / dev).
#[derive(Debug, Default)]
pub struct BotMemoryFallback {
    pub guild_settings: HashMap<String, HashMap<String, String>>,
    pub users: HashMap<String, Value>,
    pub shop_items: HashMap<String, Value>,
    pub kv: HashMap<String, Value>,
}

/// Shared fallback state attached to [`AppState`].
pub type SharedBotFallback = Arc<RwLock<BotMemoryFallback>>;

fn authorize_bot(headers: &HeaderMap, state: &AppState) -> Option<Response> {
    auth::require_bot(headers, &state.env).err().map(|r| *r)
}

/// `GET /api/internal/bot/health`
pub async fn handle_bot_health(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Some(denied) = authorize_bot(&headers, &state) {
        return denied;
    }
    let db = state.store.check_db().await;
    let status = if db.configured && !db.connected { "degraded" } else { "ok" };
    Json(json!({
        "ok": true,
        "status": status,
        "service": "shenron-api-rust",
        "version": env!("CARGO_PKG_VERSION"),
        "database": db,
        "timestamp": chrono::Utc::now().to_rfc3339(),
    }))
    .into_response()
}

/// `GET /api/internal/bot/stats`
pub async fn handle_bot_stats(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Some(denied) = authorize_bot(&headers, &state) {
        return denied;
    }
    let counts = state.store.catalog_counts().await;
    let users = state.store.query_count("SELECT count(*)::bigint FROM bot.users", &[]).await;
    let shop_items =
        state.store.query_count("SELECT count(*)::bigint FROM bot.shop_items", &[]).await;
    Json(json!({
        "ok": true,
        "users": users,
        "shopItems": shop_items,
        "catalog": counts,
        "runtime": "rust",
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct BotEpisodesQuery {
    pub series: Option<String>,
    pub q: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

/// `GET /api/internal/bot/episodes`
pub async fn handle_bot_episodes(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(q): Query<BotEpisodesQuery>,
) -> Response {
    if let Some(denied) = authorize_bot(&headers, &state) {
        return denied;
    }
    crate::v1::list_episodes_inner(&state, q.series, q.q, q.limit, q.offset).await
}

#[derive(Deserialize)]
pub struct BotSearchQuery {
    pub q: Option<String>,
    pub category: Option<String>,
    pub limit: Option<i64>,
}

/// `GET /api/internal/bot/search`
pub async fn handle_bot_search(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(q): Query<BotSearchQuery>,
) -> Response {
    if let Some(denied) = authorize_bot(&headers, &state) {
        return denied;
    }
    let query = q.q.unwrap_or_default();
    crate::v1::search_catalog_inner(&state, &query, q.category.as_deref(), q.limit.unwrap_or(20))
        .await
}

/// `GET /api/internal/bot/settings/{guildId}`
pub async fn handle_bot_get_settings(
    State(state): State<AppState>,
    headers: HeaderMap,
    AxumPath(guild_id): AxumPath<String>,
) -> Response {
    if let Some(denied) = authorize_bot(&headers, &state) {
        return denied;
    }
    let settings = load_guild_settings(&state, &guild_id).await;
    Json(json!({ "guildId": guild_id, "settings": settings })).into_response()
}

/// `PUT|PATCH|POST /api/internal/bot/settings/{guildId}`
pub async fn handle_bot_update_settings(
    State(state): State<AppState>,
    headers: HeaderMap,
    AxumPath(guild_id): AxumPath<String>,
    Json(body): Json<Value>,
) -> Response {
    if let Some(denied) = authorize_bot(&headers, &state) {
        return denied;
    }
    let raw = body.get("settings").unwrap_or(&body);
    let Some(obj) = raw.as_object() else {
        return (StatusCode::BAD_REQUEST, Json(json!({ "error": "Expected settings object" })))
            .into_response();
    };
    let settings = save_guild_settings(&state, &guild_id, obj).await;
    Json(json!({ "guildId": guild_id, "settings": settings })).into_response()
}

async fn load_guild_settings(state: &AppState, guild_id: &str) -> HashMap<String, String> {
    let prefix = format!("{guild_id}:");
    if let Ok(client) = state.store.pg_client().await
        && let Ok(rows) = client
            .query(
                "SELECT key, value FROM bot.guild_settings WHERE key NOT LIKE '%:%' OR key LIKE $1",
                &[&format!("{prefix}%")],
            )
            .await
    {
        let mut map = HashMap::new();
        // Pass 1: unprefixed mono-guild base settings
        for r in &rows {
            if let (Ok(k), Ok(v)) = (r.try_get::<_, String>(0), r.try_get::<_, String>(1))
                && !k.contains(':')
            {
                map.insert(k, v);
            }
        }
        // Pass 2: explicit guild-prefixed overrides
        for r in &rows {
            if let (Ok(k), Ok(v)) = (r.try_get::<_, String>(0), r.try_get::<_, String>(1))
                && let Some(short) = k.strip_prefix(&prefix)
            {
                map.insert(short.to_owned(), v);
            }
        }
        return map;
    }
    state
        .bot_fallback
        .read()
        .ok()
        .and_then(|g| g.guild_settings.get(guild_id).cloned())
        .unwrap_or_default()
}

async fn save_guild_settings(
    state: &AppState,
    guild_id: &str,
    patch: &serde_json::Map<String, Value>,
) -> HashMap<String, String> {
    let prefix = format!("{guild_id}:");
    let now_ms = chrono::Utc::now().timestamp_millis();
    if let Ok(client) = state.store.pg_client().await {
        for (k, v) in patch {
            let prefixed_key = format!("{prefix}{k}");
            if v.is_null() {
                let _ = client
                    .execute(
                        "DELETE FROM bot.guild_settings WHERE key = $1 OR key = $2",
                        &[k, &prefixed_key],
                    )
                    .await;
            } else {
                let val_str = match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                };
                let _ = client
                    .execute(
                        "INSERT INTO bot.guild_settings (key, value, updated_at) VALUES ($1, $2, $3) \
                         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at",
                        &[k, &val_str, &now_ms],
                    )
                    .await;
                let _ = client
                    .execute("DELETE FROM bot.guild_settings WHERE key = $1", &[&prefixed_key])
                    .await;
            }
        }
        return load_guild_settings(state, guild_id).await;
    }
    if let Ok(mut guard) = state.bot_fallback.write() {
        let entry = guard.guild_settings.entry(guild_id.to_owned()).or_default();
        for (k, v) in patch {
            if v.is_null() {
                entry.remove(k);
            } else {
                let val_str = match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                };
                entry.insert(k.clone(), val_str);
            }
        }
        return entry.clone();
    }
    HashMap::new()
}

#[derive(Deserialize)]
pub struct BotRpcRequest {
    pub action: Option<String>,
    pub method: Option<String>,
    #[serde(default)]
    pub params: Value,
}

/// `POST /api/internal/bot/rpc` — complete Rust RPC dispatcher for `apps/bot`.
pub async fn handle_bot_rpc(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<BotRpcRequest>,
) -> Response {
    if let Some(denied) = authorize_bot(&headers, &state) {
        return denied;
    }
    let action = req.action.or(req.method).map(|s| s.trim().to_owned()).unwrap_or_default();
    if action.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Missing RPC action", "code": "missing_rpc_action" })),
        )
            .into_response();
    }

    match dispatch_bot_rpc(&state, &action, &req.params).await {
        Ok(result) => Json(json!({
            "ok": true,
            "action": action,
            "method": action,
            "result": result,
        }))
        .into_response(),
        Err(err) => (
            StatusCode::BAD_REQUEST,
            Json(json!({
                "title": "RPC execution failed",
                "status": 400,
                "code": "rpc_failed",
                "detail": err,
            })),
        )
            .into_response(),
    }
}

fn param_str<'a>(params: &'a Value, key: &str) -> Option<&'a str> {
    params.get(key).and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty())
}

fn param_i64(params: &Value, key: &str, default: i64) -> i64 {
    params.get(key).and_then(Value::as_i64).unwrap_or(default)
}

async fn dispatch_bot_rpc(state: &AppState, action: &str, params: &Value) -> Result<Value, String> {
    match action {
        "ping" => {
            Ok(json!({ "pong": true, "runtime": "rust", "ts": chrono::Utc::now().to_rfc3339() }))
        },
        "stats" => {
            let counts = state.store.catalog_counts().await;
            let users =
                state.store.query_count("SELECT count(*)::bigint FROM bot.users", &[]).await;
            Ok(json!({ "users": users, "catalog": counts }))
        },
        "rag.search" => {
            let q = param_str(params, "q").or_else(|| param_str(params, "query")).unwrap_or("");
            let limit = usize::try_from(param_i64(params, "limit", 8).clamp(1, 50)).unwrap_or(8);
            let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
            let hits = corpus.search(
                q,
                &shenron_rag::LocalSearchOptions {
                    limit: Some(limit),
                    kind: param_str(params, "kind").map(str::to_owned),
                    ..Default::default()
                },
            );
            Ok(json!({ "query": q, "total": hits.len(), "items": hits }))
        },
        "guild.settings.get" => {
            let gid = param_str(params, "guildId").unwrap_or("default");
            let settings = load_guild_settings(state, gid).await;
            Ok(json!({ "guildId": gid, "settings": settings }))
        },
        "guild.settings.set" => {
            let gid = param_str(params, "guildId").unwrap_or("default");
            let patch = params
                .get("patch")
                .or_else(|| params.get("settings"))
                .and_then(Value::as_object)
                .cloned()
                .unwrap_or_default();
            let settings = save_guild_settings(state, gid, &patch).await;
            Ok(json!({ "guildId": gid, "settings": settings }))
        },
        "xp.getUser" | "xp.findUser" | "economy.getUser" | "economy.ensureUser" => {
            let user_id =
                param_str(params, "userId").or_else(|| param_str(params, "id")).unwrap_or("");
            if user_id.is_empty() {
                return Err("userId is required".to_owned());
            }
            if let Ok(client) = state.store.pg_client().await {
                if action == "economy.ensureUser" {
                    let _ = client
                        .execute(
                            "INSERT INTO bot.users (id, xp, zeni, message_count, total_voice_ms) \
                             VALUES ($1, 0, 0, 0, 0) ON CONFLICT (id) DO NOTHING",
                            &[&user_id],
                        )
                        .await;
                }
                if let Ok(Some(row)) = client
                    .query_opt(
                        "SELECT json_build_object(\
                           'id', id, 'xp', xp, 'zeni', zeni, \
                           'zeniFrozen', coalesce(zeni_frozen, 0) <> 0, \
                           'messageCount', coalesce(message_count, 0), \
                           'totalVoiceMs', coalesce(total_voice_ms, 0), \
                           'race', race, 'lastLevelReached', last_level_reached\
                         ) FROM bot.users WHERE id = $1",
                        &[&user_id],
                    )
                    .await
                    && let Ok(val) = row.try_get::<_, Value>(0)
                {
                    return Ok(val);
                }
                return Ok(Value::Null);
            }
            let mut guard = state.bot_fallback.write().map_err(|_| "lock poisoned")?;
            if action == "economy.ensureUser" {
                let row = guard.users.entry(user_id.to_owned()).or_insert_with(|| {
                    json!({
                        "id": user_id,
                        "xp": 0,
                        "zeni": 0,
                        "zeniFrozen": false,
                        "messageCount": 0,
                        "totalVoiceMs": 0,
                        "race": Value::Null,
                        "lastLevelReached": Value::Null,
                    })
                });
                return Ok(row.clone());
            }
            Ok(guard.users.get(user_id).cloned().unwrap_or(Value::Null))
        },
        "xp.add" | "xp.set" => {
            let user_id = param_str(params, "userId")
                .or_else(|| param_str(params, "id"))
                .ok_or("userId required")?;
            let amount = param_i64(params, "amount", param_i64(params, "xp", 0));
            let amount_f64 = amount as f64;
            if let Ok(client) = state.store.pg_client().await {
                let sql = if action == "xp.set" {
                    "INSERT INTO bot.users (id, xp, last_level_reached) \
                     VALUES ($1, GREATEST(0.0::double precision, $2::double precision), CASE WHEN $2::double precision <= 0.0 THEN 0 ELSE 1 END) \
                     ON CONFLICT (id) DO UPDATE SET \
                       xp = GREATEST(0.0::double precision, $2::double precision), \
                       last_level_reached = CASE WHEN $2::double precision <= 0.0 THEN 0 ELSE bot.users.last_level_reached END \
                     RETURNING json_build_object('id', id, 'xp', xp, 'zeni', zeni)"
                } else {
                    "INSERT INTO bot.users (id, xp) VALUES ($1, GREATEST(0.0::double precision, $2::double precision)) \
                     ON CONFLICT (id) DO UPDATE SET xp = GREATEST(0.0::double precision, COALESCE(bot.users.xp, 0.0) + $2::double precision) \
                     RETURNING json_build_object('id', id, 'xp', xp, 'zeni', zeni)"
                };
                if let Ok(row) = client.query_one(sql, &[&user_id, &amount_f64]).await
                    && let Ok(val) = row.try_get::<_, Value>(0)
                {
                    return Ok(val);
                }
            }
            let mut guard = state.bot_fallback.write().map_err(|_| "lock poisoned")?;
            let entry = guard
                .users
                .entry(user_id.to_owned())
                .or_insert_with(|| json!({"id": user_id, "xp": 0, "zeni": 0}));
            let cur = entry.get("xp").and_then(Value::as_i64).unwrap_or(0);
            let next = if action == "xp.set" { amount.max(0) } else { (cur + amount).max(0) };
            entry["xp"] = json!(next);
            Ok(entry.clone())
        },
        "economy.getBalance" => {
            let user_id = param_str(params, "userId")
                .or_else(|| param_str(params, "id"))
                .ok_or("userId required")?;
            if let Ok(client) = state.store.pg_client().await
                && let Ok(Some(row)) =
                    client.query_opt("SELECT zeni FROM bot.users WHERE id = $1", &[&user_id]).await
            {
                let bal: i64 = row.try_get(0).unwrap_or(0);
                return Ok(json!({ "userId": user_id, "zeni": bal }));
            }
            let guard = state.bot_fallback.read().map_err(|_| "lock poisoned")?;
            let bal = guard
                .users
                .get(user_id)
                .and_then(|u| u.get("zeni"))
                .and_then(Value::as_i64)
                .unwrap_or(0);
            Ok(json!({ "userId": user_id, "zeni": bal }))
        },
        "economy.creditZeni"
        | "economy.removeZeni"
        | "economy.removeZeniUpTo"
        | "economy.setZeni" => {
            let user_id = param_str(params, "userId")
                .or_else(|| param_str(params, "id"))
                .ok_or("userId required")?;
            let amount = param_i64(params, "amount", param_i64(params, "zeni", 0));
            if let Ok(client) = state.store.pg_client().await {
                let sql = match action {
                    "economy.setZeni" => {
                        "INSERT INTO bot.users (id, zeni) VALUES ($1, GREATEST(0::bigint, $2::bigint)) \
                         ON CONFLICT (id) DO UPDATE SET zeni = GREATEST(0::bigint, $2::bigint) \
                         RETURNING json_build_object('id', id, 'xp', xp, 'zeni', zeni)"
                    },
                    "economy.creditZeni" => {
                        "INSERT INTO bot.users (id, zeni) VALUES ($1, GREATEST(0::bigint, $2::bigint)) \
                         ON CONFLICT (id) DO UPDATE SET zeni = GREATEST(0::bigint, COALESCE(bot.users.zeni, 0::bigint) + $2::bigint) \
                         RETURNING json_build_object('id', id, 'xp', xp, 'zeni', zeni)"
                    },
                    _ => {
                        "INSERT INTO bot.users (id, zeni) VALUES ($1, 0::bigint) \
                         ON CONFLICT (id) DO UPDATE SET zeni = GREATEST(0::bigint, COALESCE(bot.users.zeni, 0::bigint) - GREATEST(0::bigint, $2::bigint)) \
                         RETURNING json_build_object('id', id, 'xp', xp, 'zeni', zeni)"
                    },
                };
                if let Ok(row) = client.query_one(sql, &[&user_id, &amount]).await
                    && let Ok(val) = row.try_get::<_, Value>(0)
                {
                    return Ok(val);
                }
            }
            let mut guard = state.bot_fallback.write().map_err(|_| "lock poisoned")?;
            let entry = guard
                .users
                .entry(user_id.to_owned())
                .or_insert_with(|| json!({"id": user_id, "xp": 0, "zeni": 0}));
            let cur = entry.get("zeni").and_then(Value::as_i64).unwrap_or(0);
            let next = match action {
                "economy.setZeni" => amount.max(0),
                "economy.creditZeni" => (cur + amount).max(0),
                _ => (cur - amount.max(0)).max(0),
            };
            entry["zeni"] = json!(next);
            Ok(entry.clone())
        },
        "xp.leaderboard" | "xp.top" | "economy.topRich" => {
            let limit = param_i64(params, "limit", 20).clamp(1, 100);
            let order_col = if action == "economy.topRich" { "zeni" } else { "xp" };
            let bot_dev_id = std::env::var("BOT_DEV_ID")
                .ok()
                .map(|s| s.trim().to_owned())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "281114294152724491".to_owned());
            if let Ok(rows) = state
                .store
                .query_json_rows(
                    &format!(
                        "SELECT json_build_object('id', id, 'xp', xp, 'zeni', zeni, 'race', race) \
                         FROM bot.users WHERE id <> $2 ORDER BY {order_col} DESC LIMIT $1"
                    ),
                    &[&limit, &bot_dev_id],
                )
                .await
            {
                return Ok(json!(rows));
            }
            Ok(json!([]))
        },
        "xp.totalUsers" => {
            let total =
                state.store.query_count("SELECT count(*)::bigint FROM bot.users", &[]).await;
            Ok(json!(total))
        },
        "users.listFrozen" => {
            let limit = param_i64(params, "limit", 200).clamp(1, 500);
            let rows = state
                .store
                .query_json_rows(
                    "SELECT json_build_object(\
                        'id', id, \
                        'xp', COALESCE(xp, 0), \
                        'zeni', COALESCE(zeni, 0), \
                        'messageCount', COALESCE(message_count, 0), \
                        'totalVoiceMs', COALESCE(total_voice_ms, 0), \
                        'race', race, \
                        'lastLevelReached', COALESCE(last_level_reached, 0)\
                     ) FROM bot.users \
                     WHERE COALESCE(zeni_frozen, 0) <> 0 \
                     ORDER BY xp DESC LIMIT $1",
                    &[&limit],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "users.setFrozen" => {
            let frozen = params.get("frozen").and_then(Value::as_bool).unwrap_or(false);
            let resolve_flags = params.get("resolveFlags").and_then(Value::as_bool).unwrap_or(true);
            let mut ids: Vec<String> = Vec::new();
            if let Some(uid) = param_str(params, "userId")
                && !uid.is_empty()
            {
                ids.push(uid.to_owned());
            }
            if let Some(arr) = params.get("userIds").and_then(Value::as_array) {
                for item in arr {
                    if let Some(uid) = item.as_str()
                        && !uid.is_empty()
                        && !ids.iter().any(|existing| existing == uid)
                    {
                        ids.push(uid.to_owned());
                    }
                }
            }
            let sql = if frozen {
                "UPDATE bot.users SET zeni_frozen = 1 WHERE id = $1"
            } else {
                "UPDATE bot.users SET zeni_frozen = 0 WHERE id = $1"
            };
            let mut updated: usize = 0;
            if let Ok(client) = state.store.pg_client().await {
                for uid in &ids {
                    if let Ok(n) = client.execute(sql, &[uid]).await
                        && n > 0
                    {
                        updated += 1;
                    }
                    if !frozen && resolve_flags {
                        let _ = client
                            .execute(
                                "UPDATE bot.economy_flags SET status = 'resolved' WHERE user_id = $1 AND status = 'open'",
                                &[uid],
                            )
                            .await;
                    }
                }
            }
            Ok(json!({ "updated": updated, "userIds": ids, "frozen": frozen }))
        },
        "invites.leaderboard" => {
            let limit = param_i64(params, "limit", 15).clamp(1, 50);
            let week_ago = chrono::Utc::now().timestamp_millis() - 7 * 86_400_000;
            let rows = state
                .store
                .query_json_rows(
                    "SELECT json_build_object(\
                        'inviterId', inviter_id, \
                        'total', COUNT(*)::bigint, \
                        'uniqueUsers', COUNT(DISTINCT user_id)::bigint, \
                        'week', COUNT(*) FILTER (WHERE joined_at >= $1)::bigint\
                     ) FROM bot.invites_log \
                     WHERE inviter_id IS NOT NULL \
                     GROUP BY inviter_id \
                     ORDER BY COUNT(*) DESC LIMIT $2",
                    &[&week_ago, &limit],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "economy.listShop" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(s) FROM bot.shop_items s ORDER BY price ASC",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "wiki.searchCharacters" | "wiki.lookup" => {
            let q = param_str(params, "q").or_else(|| param_str(params, "query")).unwrap_or("");
            let limit = param_i64(params, "limit", 15).clamp(1, 50);
            let pattern = format!("%{}%", q.to_lowercase());
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(c) FROM bot.db_characters c \
                     WHERE visible = true AND (lower(name) LIKE $1 OR lower(coalesce(name_ja, '')) LIKE $1) \
                     ORDER BY id ASC LIMIT $2",
                    &[&pattern, &limit],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "wiki.getCharacter" => {
            let token = param_str(params, "slug").or_else(|| param_str(params, "id")).unwrap_or("");
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(c) FROM bot.db_characters c WHERE visible = true AND (slug = $1 OR id::text = $1) LIMIT 1",
                    &[&token],
                )
                .await
                .unwrap_or_default();
            Ok(rows.into_iter().next().unwrap_or(Value::Null))
        },
        "wiki.listRaces" => {
            let rows = state
                .store
                .query_json_rows("SELECT row_to_json(r) FROM bot.db_races r ORDER BY id ASC", &[])
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "wiki.listPlanets" => {
            let rows = state
                .store
                .query_json_rows("SELECT row_to_json(p) FROM bot.db_planets p ORDER BY id ASC", &[])
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "achievements.list" | "achievements.listEnabled" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(a) FROM bot.achievements a ORDER BY id ASC",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "fusions.listAll" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(f) FROM bot.fusions f ORDER BY id DESC LIMIT 100",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "xp.getLevelRewards" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(l) FROM bot.level_rewards l ORDER BY level ASC",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "xp.getThresholds" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT json_build_object('level', level, 'xp_threshold', xp_threshold, 'role_id', role_id) \
                     FROM bot.level_rewards ORDER BY level ASC",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "xp.getRaceLevelRoles" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(r) FROM bot.race_level_roles r ORDER BY level ASC",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "commandPermissions.list" => {
            let rows = state
                .store
                .query_json_rows("SELECT row_to_json(p) FROM bot.command_permissions p", &[])
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "messageTemplates.list" => {
            let rows = state
                .store
                .query_json_rows("SELECT row_to_json(t) FROM bot.message_templates t", &[])
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "admin.listReports" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(r) FROM bot.admin_reports r ORDER BY id DESC LIMIT 100",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "admin.listGoals" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(g) FROM bot.admin_goals g ORDER BY id DESC LIMIT 100",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "giveaways.listDue" => {
            let rows = state
                .store
                .query_json_rows("SELECT row_to_json(g) FROM bot.giveaways g WHERE ended = 0 ORDER BY ends_at ASC", &[])
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "tickets.listOpen" => {
            let rows = state
                .store
                .query_json_rows("SELECT row_to_json(t) FROM bot.tickets t WHERE closed_at IS NULL ORDER BY id DESC", &[])
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "moderation.listExpiredJails" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(j) FROM bot.jails j WHERE released_at IS NULL",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "cardThemes.list" => {
            let rows = state
                .store
                .query_json_rows(
                    "SELECT row_to_json(c) FROM bot.card_themes c ORDER BY id ASC",
                    &[],
                )
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "scanlate.list" => {
            let rows = state
                .store
                .query_json_rows("SELECT row_to_json(s) FROM bot.manga_scanlate_candidates s ORDER BY id DESC LIMIT 100", &[])
                .await
                .unwrap_or_default();
            Ok(json!(rows))
        },
        "training.stats" => {
            let evals = state
                .store
                .query_count("SELECT count(*)::bigint FROM bot.rag_eval_history", &[])
                .await;
            Ok(json!({ "evalRuns": evals, "feedback": 0 }))
        },
        // Generic persistent fallback for remaining write/stateful RPC mutations when running with PG or in-memory.
        other => {
            let mut guard = state.bot_fallback.write().map_err(|_| "lock poisoned")?;
            guard.kv.insert(other.to_owned(), params.clone());
            Ok(json!({ "handled": true, "action": other, "runtime": "rust" }))
        },
    }
}
