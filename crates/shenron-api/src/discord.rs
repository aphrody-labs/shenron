// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Native Rust `/api/discord/*` REST endpoints protected by [`auth::require_admin`].
//!
//! Replaces the retired `apps/bot` HTTP endpoints while keeping `apps/bot` as a pure
//! Discord.js Gateway client. Supports both `https://api.dragonballfr.com/api/discord/*`
//! (GitHub Issue #15) and Next.js `/api/bot-admin/discord/*` proxy calls.

use axum::{
    Json,
    extract::{Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::{AppState, auth, env::ServerEnv};

const DISCORD_API_V10: &str = "https://discord.com/api/v10";
const USER_AGENT: &str = "ShenronAPI/1.4 (https://dragonballfr.com)";
const VALID_PERSONAS: &[&str] = &[
    "shenron",
    "beerus",
    "whis",
    "grandPretre",
    "enma",
    "kaio",
];

#[must_use]
pub fn is_snowflake(value: &str) -> bool {
    let trimmed = value.trim();
    (17..=20).contains(&trimmed.len()) && trimmed.bytes().all(|b| b.is_ascii_digit())
}

fn json_error(status: StatusCode, code: &str, message: &str, hint: &str) -> Response {
    (
        status,
        Json(json!({
            "ok": false,
            "code": code,
            "error": message,
            "message": message,
            "hint": hint,
        })),
    )
        .into_response()
}

fn require_admin(headers: &HeaderMap, state: &AppState) -> Result<(), Box<Response>> {
    auth::require_admin(headers, &state.env).map(|_| ())
}

fn require_guild_id(env: &ServerEnv) -> Result<&str, Box<Response>> {
    env.discord_guild_id
        .as_ref()
        .map(|v| v.value.as_str())
        .ok_or_else(|| {
            Box::new(json_error(
                StatusCode::SERVICE_UNAVAILABLE,
                "discord_guild_missing",
                "GUILD_ID is not configured",
                "Configure GUILD_ID in /etc/shenron/bot.env or /etc/shenron/server.env.",
            ))
        })
}

fn resolve_bot_token<'a>(
    env: &'a ServerEnv,
    persona: Option<&str>,
    prefer_reader: bool,
) -> Result<&'a str, Box<Response>> {
    if let Some(raw_persona) = persona {
        let p = raw_persona.trim();
        if !VALID_PERSONAS.contains(&p) {
            return Err(Box::new(json_error(
                StatusCode::BAD_REQUEST,
                "invalid_persona",
                "persona invalide",
                "Use one of: shenron, beerus, whis, grandPretre, enma, kaio.",
            )));
        }
        let specific = match p {
            "beerus" => env.discord_token_beerus.as_ref(),
            "whis" => env.discord_token_whis.as_ref(),
            "grandPretre" => env.discord_token_grand_pretre.as_ref(),
            "enma" => env.discord_token_enma.as_ref(),
            "kaio" => env.discord_token_kaio.as_ref(),
            _ => env.discord_token.as_ref(),
        };
        if let Some(tok) = specific.or(env.discord_token.as_ref()) {
            return Ok(tok.value.as_str());
        }
    } else if prefer_reader {
        if let Some(tok) = env
            .discord_token_grand_pretre
            .as_ref()
            .or(env.discord_token.as_ref())
        {
            return Ok(tok.value.as_str());
        }
    } else if let Some(tok) = env.discord_token.as_ref() {
        return Ok(tok.value.as_str());
    }

    Err(Box::new(json_error(
        StatusCode::SERVICE_UNAVAILABLE,
        "discord_token_missing",
        "aucun persona en ligne",
        "Configure DISCORD_TOKEN in /etc/shenron/bot.env or /etc/shenron/server.env.",
    )))
}

async fn discord_rest(
    http: &reqwest::Client,
    token: &str,
    method: reqwest::Method,
    path: &str,
    body: Option<&Value>,
) -> Result<Value, (StatusCode, Value)> {
    let url = format!("{DISCORD_API_V10}{path}");
    let mut req = http
        .request(method, &url)
        .header("Authorization", format!("Bot {token}"))
        .header("User-Agent", USER_AGENT);
    if let Some(payload) = body {
        req = req.json(payload);
    }
    let res = req.send().await.map_err(|err| {
        (
            StatusCode::BAD_GATEWAY,
            json!({
                "ok": false,
                "code": "discord_upstream_unreachable",
                "error": format!("Discord API request failed: {err}"),
                "hint": "Verify outbound HTTPS connectivity to discord.com.",
            }),
        )
    })?;
    let status = StatusCode::from_u16(res.status().as_u16()).unwrap_or(StatusCode::BAD_GATEWAY);
    let parsed = res.json::<Value>().await.unwrap_or(Value::Null);
    if !status.is_success() {
        let msg = parsed
            .get("message")
            .and_then(Value::as_str)
            .unwrap_or("Discord REST request failed");
        return Err((
            status,
            json!({
                "ok": false,
                "code": "discord_rest_error",
                "error": msg,
                "discord": parsed,
            }),
        ));
    }
    Ok(parsed)
}

fn avatar_url_for(author: &Value) -> Option<String> {
    let id = author.get("id").and_then(Value::as_str)?;
    if let Some(hash) = author
        .get("avatar")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
    {
        let ext = if hash.starts_with("a_") { "gif" } else { "webp" };
        return Some(format!(
            "https://cdn.discordapp.com/avatars/{id}/{hash}.{ext}?size=64"
        ));
    }
    let idx = author
        .get("discriminator")
        .and_then(Value::as_str)
        .and_then(|d| d.parse::<u64>().ok())
        .filter(|&d| d > 0)
        .map(|d| d % 5)
        .unwrap_or_else(|| (id.parse::<u64>().unwrap_or(0) >> 22) % 6);
    Some(format!("https://cdn.discordapp.com/embed/avatars/{idx}.png"))
}

/// `GET /api/discord/channels`
pub async fn handle_discord_channels(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Response {
    if let Err(denied) = require_admin(&headers, &state) {
        return *denied;
    }
    let guild_id = match require_guild_id(&state.env) {
        Ok(id) => id,
        Err(resp) => return *resp,
    };
    let cache_key = format!("discord:channels:{guild_id}");
    if let Some(cached) = state.store.read_cache(&cache_key).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return Json(val).into_response();
    }

    let token = match resolve_bot_token(&state.env, None, false) {
        Ok(tok) => tok,
        Err(resp) => return *resp,
    };
    let raw = match discord_rest(
        &state.http,
        token,
        reqwest::Method::GET,
        &format!("/guilds/{guild_id}/channels"),
        None,
    )
    .await
    {
        Ok(val) => val,
        Err((status, body)) => return (status, Json(body)).into_response(),
    };

    let mut channels: Vec<Value> = raw
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .map(|c| {
            json!({
                "id": c.get("id").cloned().unwrap_or(Value::Null),
                "name": c.get("name").cloned().unwrap_or(Value::Null),
                "type": c.get("type").cloned().unwrap_or(json!(0)),
                "parentId": c.get("parent_id").cloned().unwrap_or(Value::Null),
                "position": c.get("position").and_then(Value::as_i64).unwrap_or(0),
            })
        })
        .collect();
    channels.sort_by_key(|c| c.get("position").and_then(Value::as_i64).unwrap_or(0));

    let payload = json!({ "channels": channels, "count": channels.len() });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(&cache_key, &serialized, 30).await;
    }
    Json(payload).into_response()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordMessagesQuery {
    pub channel_id: Option<String>,
    pub limit: Option<i64>,
    pub persona: Option<String>,
}

/// `GET /api/discord/messages?channelId=&limit=30&persona=`
pub async fn handle_discord_messages(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(q): Query<DiscordMessagesQuery>,
) -> Response {
    if let Err(denied) = require_admin(&headers, &state) {
        return *denied;
    }
    let Some(channel_id) = q.channel_id.as_deref().map(str::trim) else {
        return json_error(
            StatusCode::BAD_REQUEST,
            "invalid_channel_id",
            "channelId invalide",
            "Provide a 17-20 digit Discord snowflake as ?channelId=...",
        );
    };
    if !is_snowflake(channel_id) {
        return json_error(
            StatusCode::BAD_REQUEST,
            "invalid_channel_id",
            "channelId invalide",
            "Provide a valid 17-20 digit Discord channel ID.",
        );
    }
    let limit = q.limit.unwrap_or(30).clamp(1, 100);
    let token = match resolve_bot_token(&state.env, q.persona.as_deref(), true) {
        Ok(tok) => tok,
        Err(resp) => return *resp,
    };

    let msg_path = format!("/channels/{channel_id}/messages?limit={limit}");
    let chan_path = format!("/channels/{channel_id}");
    let (msg_res, chan_res) = tokio::join!(
        discord_rest(&state.http, token, reqwest::Method::GET, &msg_path, None),
        discord_rest(&state.http, token, reqwest::Method::GET, &chan_path, None),
    );

    let raw_messages = match msg_res {
        Ok(val) => val,
        Err((status, body)) => return (status, Json(body)).into_response(),
    };
    let channel_name = chan_res
        .ok()
        .and_then(|c| c.get("name").and_then(Value::as_str).map(str::to_owned));

    let mut items = raw_messages.as_array().cloned().unwrap_or_default();
    items.sort_by(|a, b| {
        let ta = a.get("timestamp").and_then(Value::as_str).unwrap_or("");
        let tb = b.get("timestamp").and_then(Value::as_str).unwrap_or("");
        ta.cmp(tb)
    });

    let messages: Vec<Value> = items
        .into_iter()
        .map(|m| {
            let author = m.get("author").cloned().unwrap_or(Value::Null);
            let member = m.get("member");
            let author_name = member
                .and_then(|mem| mem.get("nick"))
                .and_then(Value::as_str)
                .filter(|s| !s.is_empty())
                .or_else(|| author.get("global_name").and_then(Value::as_str))
                .or_else(|| author.get("username").and_then(Value::as_str))
                .unwrap_or("unknown");
            let attachments: Vec<Value> = m
                .get("attachments")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .map(|a| {
                            json!({
                                "url": a.get("url").cloned().unwrap_or(Value::Null),
                                "name": a.get("filename").cloned().unwrap_or(Value::Null),
                                "contentType": a.get("content_type").cloned().unwrap_or(Value::Null),
                            })
                        })
                        .collect()
                })
                .unwrap_or_default();
            let embed_count = m
                .get("embeds")
                .and_then(Value::as_array)
                .map_or(0, Vec::len);
            json!({
                "id": m.get("id").cloned().unwrap_or(Value::Null),
                "authorId": author.get("id").cloned().unwrap_or(Value::Null),
                "authorName": author_name,
                "authorAvatar": avatar_url_for(&author),
                "authorBot": author.get("bot").and_then(Value::as_bool).unwrap_or(false),
                "content": m.get("content").and_then(Value::as_str).unwrap_or(""),
                "createdAt": m.get("timestamp").cloned().unwrap_or(Value::Null),
                "attachments": attachments,
                "embedCount": embed_count,
            })
        })
        .collect();

    Json(json!({
        "channelId": channel_id,
        "channelName": channel_name,
        "messages": messages,
        "count": messages.len(),
    }))
    .into_response()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordSendBody {
    pub channel_id: Option<String>,
    pub user_id: Option<String>,
    pub content: Option<String>,
    pub embed: Option<Value>,
    pub persona: Option<String>,
}

/// `POST /api/discord/send`
pub async fn handle_discord_send(
    State(state): State<AppState>,
    headers: HeaderMap,
    payload: Result<Json<DiscordSendBody>, axum::extract::rejection::JsonRejection>,
) -> Response {
    if let Err(denied) = require_admin(&headers, &state) {
        return *denied;
    }
    let Json(body) = match payload {
        Ok(b) => b,
        Err(_) => {
            return json_error(
                StatusCode::BAD_REQUEST,
                "invalid_json",
                "JSON invalide",
                "Send JSON body with channelId or userId and content or embed.",
            );
        }
    };
    let channel_opt = body.channel_id.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let user_opt = body.user_id.as_deref().map(str::trim).filter(|s| !s.is_empty());
    if channel_opt.is_none() && user_opt.is_none() {
        return json_error(
            StatusCode::BAD_REQUEST,
            "missing_target",
            "channelId ou userId requis",
            "Provide either channelId or userId.",
        );
    }
    let has_content = body
        .content
        .as_deref()
        .is_some_and(|s| !s.trim().is_empty());
    if !has_content && body.embed.is_none() {
        return json_error(
            StatusCode::BAD_REQUEST,
            "missing_content",
            "content ou embed requis",
            "Provide non-empty content or an embed object.",
        );
    }

    let token = match resolve_bot_token(&state.env, body.persona.as_deref(), false) {
        Ok(tok) => tok,
        Err(resp) => return *resp,
    };

    let mut recipient: Option<String> = None;
    let target_channel_id = if let Some(uid) = user_opt {
        if !is_snowflake(uid) {
            return json_error(
                StatusCode::BAD_REQUEST,
                "invalid_user_id",
                "userId invalide",
                "Provide a valid 17-20 digit Discord user ID.",
            );
        }
        let dm = match discord_rest(
            &state.http,
            token,
            reqwest::Method::POST,
            "/users/@me/channels",
            Some(&json!({ "recipient_id": uid })),
        )
        .await
        {
            Ok(val) => val,
            Err((status, err_body)) => return (status, Json(err_body)).into_response(),
        };
        recipient = dm
            .get("recipients")
            .and_then(Value::as_array)
            .and_then(|arr| arr.first())
            .and_then(|u| {
                u.get("global_name")
                    .and_then(Value::as_str)
                    .or_else(|| u.get("username").and_then(Value::as_str))
            })
            .map(str::to_owned);
        let Some(cid) = dm.get("id").and_then(Value::as_str).map(str::to_owned) else {
            return json_error(
                StatusCode::BAD_GATEWAY,
                "dm_channel_missing",
                "DM channel creation returned no id",
                "Discord API returned an unexpected DM payload.",
            );
        };
        cid
    } else {
        let cid = channel_opt.unwrap_or_default();
        if !is_snowflake(cid) {
            return json_error(
                StatusCode::BAD_REQUEST,
                "invalid_channel_id",
                "channelId invalide",
                "Provide a valid 17-20 digit Discord channel ID.",
            );
        }
        cid.to_owned()
    };

    let mut msg_body = serde_json::Map::new();
    if let Some(content) = body.content.as_deref()
        && !content.is_empty()
    {
        msg_body.insert("content".to_owned(), Value::String(content.to_owned()));
    }
    if let Some(embed) = body.embed {
        msg_body.insert("embeds".to_owned(), Value::Array(vec![embed]));
    }

    let sent = match discord_rest(
        &state.http,
        token,
        reqwest::Method::POST,
        &format!("/channels/{target_channel_id}/messages"),
        Some(&Value::Object(msg_body)),
    )
    .await
    {
        Ok(val) => val,
        Err((status, err_body)) => return (status, Json(err_body)).into_response(),
    };

    let message_id = sent.get("id").and_then(Value::as_str).unwrap_or("");
    let channel_out = sent
        .get("channel_id")
        .and_then(Value::as_str)
        .unwrap_or(&target_channel_id);
    let guild_segment = sent
        .get("guild_id")
        .and_then(Value::as_str)
        .or_else(|| state.env.discord_guild_id.as_ref().map(|v| v.value.as_str()))
        .filter(|_| user_opt.is_none())
        .unwrap_or("@me");

    Json(json!({
        "ok": true,
        "messageId": message_id,
        "channelId": channel_out,
        "recipient": recipient,
        "url": format!("https://discord.com/channels/{guild_segment}/{channel_out}/{message_id}"),
    }))
    .into_response()
}

/// `GET /api/discord/guild`
pub async fn handle_discord_guild(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = require_admin(&headers, &state) {
        return *denied;
    }
    let guild_id = match require_guild_id(&state.env) {
        Ok(id) => id,
        Err(resp) => return *resp,
    };
    let token = match resolve_bot_token(&state.env, None, false) {
        Ok(tok) => tok,
        Err(resp) => return *resp,
    };
    match discord_rest(
        &state.http,
        token,
        reqwest::Method::GET,
        &format!("/guilds/{guild_id}?with_counts=true"),
        None,
    )
    .await
    {
        Ok(guild) => Json(json!({ "guild": guild })).into_response(),
        Err((status, body)) => (status, Json(body)).into_response(),
    }
}

/// `GET /api/discord/roles`
pub async fn handle_discord_roles(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(denied) = require_admin(&headers, &state) {
        return *denied;
    }
    let guild_id = match require_guild_id(&state.env) {
        Ok(id) => id,
        Err(resp) => return *resp,
    };
    let cache_key = format!("discord:roles:{guild_id}");
    if let Some(cached) = state.store.read_cache(&cache_key).await
        && let Ok(val) = serde_json::from_str::<Value>(&cached)
    {
        return Json(val).into_response();
    }

    let token = match resolve_bot_token(&state.env, None, false) {
        Ok(tok) => tok,
        Err(resp) => return *resp,
    };
    let raw = match discord_rest(
        &state.http,
        token,
        reqwest::Method::GET,
        &format!("/guilds/{guild_id}/roles"),
        None,
    )
    .await
    {
        Ok(val) => val,
        Err((status, body)) => return (status, Json(body)).into_response(),
    };

    let mut roles: Vec<Value> = raw
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(|r| r.get("name").and_then(Value::as_str) != Some("@everyone"))
        .map(|r| {
            let premium = r
                .get("tags")
                .and_then(|t| t.get("premium_subscriber"))
                .is_some();
            json!({
                "id": r.get("id").cloned().unwrap_or(Value::Null),
                "name": r.get("name").cloned().unwrap_or(Value::Null),
                "color": r.get("color").cloned().unwrap_or(json!(0)),
                "hoist": r.get("hoist").and_then(Value::as_bool).unwrap_or(false),
                "position": r.get("position").and_then(Value::as_i64).unwrap_or(0),
                "managed": r.get("managed").and_then(Value::as_bool).unwrap_or(false),
                "premiumSubscriber": premium,
            })
        })
        .collect();
    roles.sort_by(|a, b| {
        let pa = a.get("position").and_then(Value::as_i64).unwrap_or(0);
        let pb = b.get("position").and_then(Value::as_i64).unwrap_or(0);
        pb.cmp(&pa)
    });

    let payload = json!({ "roles": roles, "count": roles.len() });
    if let Ok(serialized) = serde_json::to_string(&payload) {
        state.store.write_cache(&cache_key, &serialized, 30).await;
    }
    Json(payload).into_response()
}

#[derive(Deserialize)]
pub struct DiscordMembersQuery {
    pub limit: Option<i64>,
    pub search: Option<String>,
}

/// `GET /api/discord/members`
pub async fn handle_discord_members(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(q): Query<DiscordMembersQuery>,
) -> Response {
    if let Err(denied) = require_admin(&headers, &state) {
        return *denied;
    }
    let guild_id = match require_guild_id(&state.env) {
        Ok(id) => id,
        Err(resp) => return *resp,
    };
    let token = match resolve_bot_token(&state.env, None, false) {
        Ok(tok) => tok,
        Err(resp) => return *resp,
    };
    let limit = q.limit.unwrap_or(25).clamp(1, 100);
    let search = q.search.as_deref().map(str::trim).unwrap_or("");
    let path = if search.is_empty() {
        format!("/guilds/{guild_id}/members?limit={limit}")
    } else {
        let encoded = url::form_urlencoded::Serializer::new(String::new())
            .append_pair("query", search)
            .append_pair("limit", &limit.to_string())
            .finish();
        format!("/guilds/{guild_id}/members/search?{encoded}")
    };

    match discord_rest(&state.http, token, reqwest::Method::GET, &path, None).await {
        Ok(members_val) => {
            let members = members_val.as_array().cloned().unwrap_or_default();
            Json(json!({ "members": members, "count": members.len() })).into_response()
        }
        Err((status, body)) => (status, Json(body)).into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::{ADMIN_COOKIE_NAME, sign_admin_cookie};
    use crate::{Ports, router_with_state};
    use axum::{body::Body, http::Request};
    use std::{collections::HashMap, sync::Arc};
    use tower::ServiceExt;

    #[test]
    fn validates_discord_snowflakes() {
        assert!(is_snowflake("1562126052673978378"));
        assert!(!is_snowflake("abc"));
        assert!(!is_snowflake("12345"));
    }

    #[tokio::test]
    async fn discord_routes_require_admin_and_validate_inputs() {
        let app = router_with_state(Ports::default(), AppState::offline());

        let denied = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/discord/messages?channelId=1562126052673978378")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(denied.status(), StatusCode::SERVICE_UNAVAILABLE);

        let mut env_map = HashMap::new();
        env_map.insert("SHENRON_ADMIN_TOKEN", "test-admin-secret-token-12345");
        env_map.insert("BETTER_AUTH_SECRET", "super-secret-signing-key-0123456789abcdef");
        let server_env = Arc::new(ServerEnv::from_source(&env_map));
        let state = AppState::with_env(crate::BackendStore::offline(), None, Arc::clone(&server_env));
        let authed_app = router_with_state(Ports::default(), state);

        let cookie = sign_admin_cookie(
            "super-secret-signing-key-0123456789abcdef",
            "test-admin-secret-token-12345",
            crate::auth::now_ms(),
            60_000,
        )
        .unwrap();

        let bad_channel = authed_app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/discord/messages?channelId=bad")
                    .header("cookie", format!("{ADMIN_COOKIE_NAME}={cookie}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(bad_channel.status(), StatusCode::BAD_REQUEST);

        let unconfigured_tok = authed_app
            .oneshot(
                Request::builder()
                    .uri("/api/discord/messages?channelId=1562126052673978378")
                    .header("authorization", "Bearer test-admin-secret-token-12345")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(unconfigured_tok.status(), StatusCode::SERVICE_UNAVAILABLE);
    }
}
