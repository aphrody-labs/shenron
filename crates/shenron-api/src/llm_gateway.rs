// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Ultra-fast, zero-auth-friction LLM Data & Server Gateway (PostgreSQL + Redis + HTTP Proxy +
//! Zero-Hop Full-Scope Server API).
//!
//! Designed strictly for loopback / isolated control-plane listeners (`shenron dashboard` on
//! `127.0.0.1:5090` and `shenron llm-gateway` on `127.0.0.1:5091`):
//! - **Zero authentication ceremony on loopback**: no OAuth, cookies, CSRF, or session tokens.
//! - **Exact same scope as the server**: shares the live `BackendStore` (`DATABASE_URL` pool +
//!   `REDIS_URL` `ConnectionManager` + `MemoryCache`), pooled HTTP/2 `reqwest::Client`, and
//!   in-process `shenron-api` router (with automatic server-scope bot RPC authorization).
//! - **Never mounted on public internet listeners** (`shenron serve --public`).
//!
//! Endpoints:
//! - `GET  /api/llm/status`          live DB/Redis/API health + endpoint map
//! - `GET  /api/llm/schema`          PostgreSQL tables/columns/row estimates + full server routes
//! - `GET  /api/llm/env`             secret-free server env & alias conflict diagnostics
//! - `GET  /api/llm/providers`       unified Cloud, Storage, Media, Auth & AI provider status (`?probe=1`)
//! - `POST /api/llm/pg`              direct PostgreSQL query (typed JSON rows, optional readOnly/maxRows)
//! - `POST /api/llm/pg/batch`        multi-statement batch with optional atomic transaction
//! - `POST /api/llm/redis`           direct Redis command or pipeline (with MemoryCache fallback)
//! - `POST /api/llm/proxy`           pooled HTTP/2 proxy returning parsed JSON or text/base64
//! - `POST /api/llm/cf`              zero-friction Cloudflare API v4 client (server token + account/zone)
//! - `POST /api/llm/s3`              zero-friction S3 / R2 / Garage SigV4 client (list/head/get/put/delete)
//! - `POST /api/llm/api`             zero-hop in-process single or concurrent batch server API call
//! - `ANY  /api/llm/server/{*path}`  transparent zero-hop passthrough to any server route

use std::{collections::BTreeMap, time::Duration, time::Instant};

use axum::{
    Json, Router,
    body::{Body, to_bytes},
    extract::{Path, Query, Request, State},
    http::{HeaderName, HeaderValue, Method, StatusCode, header},
    response::{IntoResponse, Response},
    routing::{any, get, post},
};
use base64::Engine;
use futures_util::future::join_all;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value, json};
use tokio_postgres::types::Type;
use tower::ServiceExt;

use crate::{
    ALL_BACKEND_ROUTES, AppState,
    providers::{CloudflareRequest, S3Request, execute_cloudflare, execute_s3, providers_status_json},
};

const DEFAULT_MAX_ROWS: usize = 500;
const HARD_MAX_ROWS: usize = 10_000;
const DEFAULT_PROXY_TIMEOUT_MS: u64 = 15_000;
const MAX_PROXY_TIMEOUT_MS: u64 = 60_000;
const DEFAULT_PROXY_MAX_BYTES: usize = 2 * 1024 * 1024;
const HARD_PROXY_MAX_BYTES: usize = 16 * 1024 * 1024;

/// Shared state for the LLM Data & Server Gateway.
#[derive(Clone)]
pub struct LlmGatewayState {
    pub api_state: AppState,
    pub server_router: Router,
}

impl LlmGatewayState {
    /// Construct a gateway state sharing the exact `AppState` (including `ServerEnv`) and server `Router`.
    #[must_use]
    pub fn new(api_state: AppState, server_router: Router) -> Self {
        Self { api_state, server_router }
    }

    /// Pick the appropriate server-scope Bearer token for an internal in-process route.
    #[must_use]
    fn scope_token_for_path(&self, path: &str) -> Option<&str> {
        let env = &self.api_state.env;
        if path.starts_with("/api/v1/admin") || path.starts_with("/api/v1/env") {
            env.admin_token
                .as_ref()
                .or(env.bot_api_token.as_ref())
                .map(|v| v.value.as_str())
        } else {
            env.bot_api_token
                .as_ref()
                .or(env.admin_token.as_ref())
                .map(|v| v.value.as_str())
        }
    }
}

/// Mount all `/api/llm/*` routes onto an Axum router (intended for loopback / isolated admin).
pub fn routes(api_state: AppState, server_router: Router) -> Router {
    let state = LlmGatewayState::new(api_state, server_router);
    Router::new()
        .route("/api/llm/status", get(handle_status))
        .route("/api/llm/schema", get(handle_schema))
        .route("/api/llm/env", get(handle_env))
        .route("/api/llm/providers", get(handle_providers))
        .route("/api/llm/pg", post(handle_pg))
        .route("/api/llm/pg/batch", post(handle_pg_batch))
        .route("/api/llm/redis", post(handle_redis))
        .route("/api/llm/proxy", post(handle_proxy))
        .route("/api/llm/cf", post(handle_cf))
        .route("/api/llm/s3", post(handle_s3))
        .route("/api/llm/api", post(handle_api))
        .route("/api/llm/server/{*path}", any(handle_server_passthrough))
        .with_state(state)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PgQueryRequest {
    sql: String,
    #[serde(default)]
    params: Vec<Value>,
    #[serde(default)]
    read_only: bool,
    max_rows: Option<usize>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PgBatchRequest {
    statements: Vec<PgQueryRequest>,
    #[serde(default = "default_true")]
    transaction: bool,
    #[serde(default)]
    read_only: bool,
}

const fn default_true() -> bool {
    true
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RedisRequest {
    cmd: Option<String>,
    #[serde(default)]
    args: Vec<Value>,
    #[serde(default)]
    pipeline: Vec<Vec<Value>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProxyRequest {
    #[serde(default = "default_get")]
    method: String,
    url: String,
    #[serde(default)]
    headers: BTreeMap<String, String>,
    body: Option<Value>,
    timeout_ms: Option<u64>,
    max_bytes: Option<usize>,
}

fn default_get() -> String {
    "GET".to_owned()
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ApiCallSpec {
    #[serde(default = "default_get")]
    method: String,
    path: String,
    #[serde(default)]
    query: BTreeMap<String, String>,
    #[serde(default)]
    headers: BTreeMap<String, String>,
    body: Option<Value>,
}

#[derive(Debug, Deserialize)]
#[serde(untagged)]
enum ApiRequest {
    Batch { requests: Vec<ApiCallSpec> },
    Single(ApiCallSpec),
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ApiCallResponse {
    ok: bool,
    method: String,
    path: String,
    status: u16,
    content_type: String,
    latency_ms: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    json: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    body: Option<String>,
}

/// `GET /api/llm/status`
async fn handle_status(State(state): State<LlmGatewayState>) -> Response {
    let (database, cache) = tokio::join!(
        state.api_state.store.check_db(),
        state.api_state.store.check_cache()
    );
    Json(json!({
        "ok": true,
        "service": "shenron-llm-gateway",
        "version": env!("CARGO_PKG_VERSION"),
        "scope": "full-server",
        "auth": "zero-friction-loopback",
        "database": database,
        "cache": cache,
        "serverRoutesCount": ALL_BACKEND_ROUTES.len(),
        "endpoints": {
            "status": "GET /api/llm/status",
            "schema": "GET /api/llm/schema",
            "env": "GET /api/llm/env",
            "providers": "GET /api/llm/providers?probe=1",
            "postgres": "POST /api/llm/pg",
            "postgresBatch": "POST /api/llm/pg/batch",
            "redis": "POST /api/llm/redis",
            "proxy": "POST /api/llm/proxy",
            "cloudflare": "POST /api/llm/cf",
            "s3": "POST /api/llm/s3",
            "api": "POST /api/llm/api",
            "serverPassthrough": "ANY /api/llm/server/{*path}",
        },
        "aliasConflicts": state.api_state.env.alias_conflicts.len(),
        "timestamp": chrono::Utc::now().to_rfc3339(),
    }))
    .into_response()
}

/// `GET /api/llm/env` — Secret-free server environment & alias conflict diagnostics.
async fn handle_env(State(state): State<LlmGatewayState>) -> Response {
    Json(state.api_state.env.diagnostics_json()).into_response()
}

#[derive(Debug, Deserialize)]
struct ProvidersQuery {
    probe: Option<String>,
}

/// `GET /api/llm/providers` — Unified cloud, storage, media, auth, and AI provider matrix.
async fn handle_providers(
    State(state): State<LlmGatewayState>,
    Query(q): Query<ProvidersQuery>,
) -> Response {
    let probe = q
        .probe
        .as_deref()
        .is_some_and(|v| matches!(v.trim(), "1" | "true" | "yes"));
    Json(providers_status_json(&state.api_state, probe).await).into_response()
}

/// `POST /api/llm/cf` — Direct zero-friction Cloudflare API v4 proxy using server credentials.
async fn handle_cf(
    State(state): State<LlmGatewayState>,
    Json(req): Json<CloudflareRequest>,
) -> Response {
    let (status, payload) = execute_cloudflare(&state.api_state.http, &state.api_state.env, &req).await;
    (
        StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR),
        Json(payload),
    )
        .into_response()
}

/// `POST /api/llm/s3` — Direct zero-friction S3 / R2 / Garage SigV4 operations using server credentials.
async fn handle_s3(
    State(state): State<LlmGatewayState>,
    Json(req): Json<S3Request>,
) -> Response {
    let (status, payload) = execute_s3(&state.api_state.http, &state.api_state.env, &req).await;
    (
        StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR),
        Json(payload),
    )
        .into_response()
}

/// `GET /api/llm/schema` — Live PostgreSQL catalog + full backend route inventory in 1 call.
async fn handle_schema(State(state): State<LlmGatewayState>) -> Response {
    let started = Instant::now();
    let routes: Vec<Value> = ALL_BACKEND_ROUTES
        .iter()
        .map(|(method, path)| json!({ "method": method.to_uppercase(), "path": path }))
        .collect();

    let pg_tables: Value = match state.api_state.store.pg_client().await {
        Ok(client) => {
            let sql = r#"
                SELECT
                    c.table_schema,
                    c.table_name,
                    COALESCE(s.n_live_tup, 0)::bigint AS approx_rows,
                    json_agg(
                        json_build_object(
                            'name', c.column_name,
                            'type', c.data_type,
                            'nullable', (c.is_nullable = 'YES')
                        ) ORDER BY c.ordinal_position
                    )::text AS columns_json
                FROM information_schema.columns c
                LEFT JOIN pg_stat_user_tables s
                    ON s.schemaname = c.table_schema AND s.relname = c.table_name
                WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema')
                GROUP BY c.table_schema, c.table_name, s.n_live_tup
                ORDER BY c.table_schema, c.table_name
            "#;
            match client.query(sql, &[]).await {
                Ok(rows) => {
                    let items: Vec<Value> = rows
                        .into_iter()
                        .map(|r| {
                            let schema: String = r.get(0);
                            let table: String = r.get(1);
                            let approx_rows: i64 = r.get(2);
                            let cols_raw: String = r.get(3);
                            let columns: Value =
                                serde_json::from_str(&cols_raw).unwrap_or_else(|_| json!([]));
                            json!({
                                "schema": schema,
                                "table": table,
                                "qualified": format!("{schema}.{table}"),
                                "approxRows": approx_rows,
                                "columns": columns,
                            })
                        })
                        .collect();
                    json!({ "connected": true, "count": items.len(), "tables": items })
                },
                Err(err) => json!({ "connected": false, "error": err.to_string(), "tables": [] }),
            }
        },
        Err(err) => json!({ "connected": false, "error": err, "tables": [] }),
    };

    Json(json!({
        "ok": true,
        "latencyMs": started.elapsed().as_millis() as u64,
        "postgres": pg_tables,
        "routes": routes,
    }))
    .into_response()
}

/// `POST /api/llm/pg` — Direct PostgreSQL query execution with full server pool scope.
async fn handle_pg(
    State(state): State<LlmGatewayState>,
    Json(req): Json<PgQueryRequest>,
) -> Response {
    let started = Instant::now();
    let sql = req.sql.trim();
    if sql.is_empty() {
        return bad_request("sql must not be empty");
    }
    let client = match state.api_state.store.pg_client().await {
        Ok(c) => c,
        Err(err) => {
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(json!({ "ok": false, "error": err })),
            )
                .into_response();
        },
    };
    let max_rows = req.max_rows.unwrap_or(DEFAULT_MAX_ROWS).clamp(1, HARD_MAX_ROWS);

    if req.read_only
        && let Err(err) = client.batch_execute("BEGIN TRANSACTION READ ONLY").await
    {
        return pg_err(started, err.to_string());
    }

    let result = exec_pg_statement(&client, sql, &req.params, max_rows).await;

    if req.read_only {
        let _ = client.batch_execute("ROLLBACK").await;
    }

    match result {
        Ok(mut payload) => {
            if let Some(obj) = payload.as_object_mut() {
                obj.insert("latencyMs".to_owned(), json!(started.elapsed().as_millis() as u64));
                obj.insert("readOnly".to_owned(), json!(req.read_only));
            }
            Json(payload).into_response()
        },
        Err(err) => pg_err(started, err),
    }
}

/// `POST /api/llm/pg/batch` — Multi-statement PostgreSQL batch (atomic transaction by default).
async fn handle_pg_batch(
    State(state): State<LlmGatewayState>,
    Json(req): Json<PgBatchRequest>,
) -> Response {
    let started = Instant::now();
    if req.statements.is_empty() {
        return bad_request("statements must not be empty");
    }
    let client = match state.api_state.store.pg_client().await {
        Ok(c) => c,
        Err(err) => {
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(json!({ "ok": false, "error": err })),
            )
                .into_response();
        },
    };

    if req.transaction {
        let begin_sql = if req.read_only { "BEGIN TRANSACTION READ ONLY" } else { "BEGIN" };
        if let Err(err) = client.batch_execute(begin_sql).await {
            return pg_err(started, err.to_string());
        }
    }

    let mut results = Vec::with_capacity(req.statements.len());
    for (idx, stmt) in req.statements.iter().enumerate() {
        let max_rows = stmt.max_rows.unwrap_or(DEFAULT_MAX_ROWS).clamp(1, HARD_MAX_ROWS);
        match exec_pg_statement(&client, stmt.sql.trim(), &stmt.params, max_rows).await {
            Ok(res) => results.push(res),
            Err(err) => {
                if req.transaction {
                    let _ = client.batch_execute("ROLLBACK").await;
                }
                return (
                    StatusCode::BAD_REQUEST,
                    Json(json!({
                        "ok": false,
                        "failedIndex": idx,
                        "rolledBack": req.transaction,
                        "error": err,
                        "latencyMs": started.elapsed().as_millis() as u64,
                    })),
                )
                    .into_response();
            },
        }
    }

    if req.transaction {
        let end_sql = if req.read_only { "ROLLBACK" } else { "COMMIT" };
        if let Err(err) = client.batch_execute(end_sql).await {
            return pg_err(started, err.to_string());
        }
    }

    Json(json!({
        "ok": true,
        "transaction": req.transaction,
        "readOnly": req.read_only,
        "count": results.len(),
        "results": results,
        "latencyMs": started.elapsed().as_millis() as u64,
    }))
    .into_response()
}

async fn exec_pg_statement(
    client: &tokio_postgres::Client,
    sql: &str,
    params: &[Value],
    max_rows: usize,
) -> Result<Value, String> {
    let trimmed = sql.trim().trim_end_matches(';').trim();
    if trimmed.is_empty() {
        return Err("empty SQL statement".to_owned());
    }
    if params.is_empty() {
        // Fast path for SELECT / WITH queries: wrap with PostgreSQL's native `row_to_json`
        // so EVERY PostgreSQL type (JSONB, UUID, NUMERIC, TIMESTAMPTZ, ENUM, ARRAY, etc.)
        // serializes losslessly without needing extra `tokio-postgres` feature flags.
        let head = trimmed
            .split_whitespace()
            .next()
            .unwrap_or("")
            .to_ascii_uppercase();
        if matches!(head.as_str(), "SELECT" | "WITH" | "TABLE" | "VALUES") {
            let wrapped = format!(
                "SELECT row_to_json(_shenron_llm_row)::text FROM ({trimmed}) AS _shenron_llm_row LIMIT {}",
                max_rows.saturating_add(1)
            );
            if let Ok(rows) = client.query(&wrapped, &[]).await {
                let truncated = rows.len() > max_rows;
                let mut out_rows = Vec::with_capacity(rows.len().min(max_rows));
                let mut columns: Vec<Value> = Vec::new();
                for row in rows.into_iter().take(max_rows) {
                    let raw: String = row.get(0);
                    let parsed: Value = serde_json::from_str(&raw).unwrap_or(Value::String(raw));
                    if columns.is_empty()
                        && let Some(obj) = parsed.as_object()
                    {
                        columns = obj
                            .keys()
                            .map(|k| json!({ "name": k, "type": "json" }))
                            .collect();
                    }
                    out_rows.push(parsed);
                }
                return Ok(json!({
                    "ok": true,
                    "columns": columns,
                    "rows": out_rows,
                    "rowCount": out_rows.len(),
                    "truncated": truncated,
                }));
            }
        }

        // General path: EXPLAIN, SHOW, INSERT/UPDATE/DELETE (including RETURNING), DDL.
        let messages = client
            .simple_query(sql)
            .await
            .map_err(|e| e.to_string())?;
        let mut columns: Vec<Value> = Vec::new();
        let mut out_rows: Vec<Value> = Vec::new();
        let mut affected: u64 = 0;
        let mut truncated = false;
        for msg in messages {
            match msg {
                tokio_postgres::SimpleQueryMessage::Row(row) => {
                    if columns.is_empty() {
                        columns = row
                            .columns()
                            .iter()
                            .map(|c| json!({ "name": c.name(), "type": "text" }))
                            .collect();
                    }
                    if out_rows.len() >= max_rows {
                        truncated = true;
                        continue;
                    }
                    let mut obj = Map::with_capacity(row.columns().len());
                    for (i, col) in row.columns().iter().enumerate() {
                        let cell = match row.get(i) {
                            None => Value::Null,
                            Some(s) => Value::String(s.to_owned()),
                        };
                        obj.insert(col.name().to_owned(), cell);
                    }
                    out_rows.push(Value::Object(obj));
                },
                tokio_postgres::SimpleQueryMessage::CommandComplete(n) => {
                    affected = affected.saturating_add(n);
                },
                _ => {},
            }
        }
        return Ok(json!({
            "ok": true,
            "columns": columns,
            "rows": out_rows,
            "rowCount": out_rows.len(),
            "affected": affected,
            "truncated": truncated,
        }));
    }

    // Parameterized path: coerce JSON values to matching PostgreSQL parameter types.
    let stmt = client.prepare(sql).await.map_err(|e| e.to_string())?;
    let expected = stmt.params();
    if expected.len() != params.len() {
        return Err(format!(
            "parameter count mismatch: query expects {}, got {}",
            expected.len(),
            params.len()
        ));
    }

    let boxed = build_pg_params(expected, params)?;
    let refs: Vec<&(dyn tokio_postgres::types::ToSql + Sync)> =
        boxed.iter().map(|b| &**b as &(dyn tokio_postgres::types::ToSql + Sync)).collect();

    if stmt.columns().is_empty() {
        let affected = client.execute(&stmt, &refs).await.map_err(|e| e.to_string())?;
        return Ok(json!({
            "ok": true,
            "columns": [],
            "rows": [],
            "rowCount": 0,
            "affected": affected,
            "truncated": false,
        }));
    }
    let rows = client.query(&stmt, &refs).await.map_err(|e| e.to_string())?;
    Ok(encode_pg_rows(stmt.columns(), &rows, max_rows))
}

fn build_pg_params(
    types: &[Type],
    values: &[Value],
) -> Result<Vec<Box<dyn tokio_postgres::types::ToSql + Sync + Send>>, String> {
    let mut out: Vec<Box<dyn tokio_postgres::types::ToSql + Sync + Send>> =
        Vec::with_capacity(values.len());
    for (idx, (ty, val)) in types.iter().zip(values.iter()).enumerate() {
        let boxed: Box<dyn tokio_postgres::types::ToSql + Sync + Send> = match ty {
            &Type::BOOL => Box::new(val.as_bool()),
            &Type::INT2 => Box::new(val.as_i64().and_then(|v| i16::try_from(v).ok())),
            &Type::INT4 => Box::new(val.as_i64().and_then(|v| i32::try_from(v).ok())),
            &Type::INT8 => Box::new(val.as_i64()),
            &Type::FLOAT4 => Box::new(val.as_f64().map(|v| v as f32)),
            &Type::FLOAT8 => Box::new(val.as_f64()),
            &Type::TEXT_ARRAY | &Type::VARCHAR_ARRAY => {
                if val.is_null() {
                    Box::new(None::<Vec<String>>)
                } else if let Some(arr) = val.as_array() {
                    let items: Vec<String> = arr
                        .iter()
                        .map(|v| v.as_str().map_or_else(|| v.to_string(), str::to_owned))
                        .collect();
                    Box::new(Some(items))
                } else {
                    return Err(format!("param ${} expects JSON array of strings", idx + 1));
                }
            },
            _ => {
                if val.is_null() {
                    Box::new(None::<String>)
                } else if let Some(s) = val.as_str() {
                    Box::new(Some(s.to_owned()))
                } else {
                    Box::new(Some(val.to_string()))
                }
            },
        };
        out.push(boxed);
    }
    Ok(out)
}

fn encode_pg_rows(
    columns: &[tokio_postgres::Column],
    rows: &[tokio_postgres::Row],
    max_rows: usize,
) -> Value {
    let col_meta: Vec<Value> = columns
        .iter()
        .map(|c| json!({ "name": c.name(), "type": c.type_().name() }))
        .collect();
    let truncated = rows.len() > max_rows;
    let take_n = rows.len().min(max_rows);
    let mut encoded = Vec::with_capacity(take_n);
    for row in &rows[..take_n] {
        let mut obj = Map::with_capacity(columns.len());
        for (i, col) in columns.iter().enumerate() {
            obj.insert(col.name().to_owned(), decode_pg_cell(row, i, col.type_()));
        }
        encoded.push(Value::Object(obj));
    }
    json!({
        "ok": true,
        "columns": col_meta,
        "rows": encoded,
        "rowCount": encoded.len(),
        "totalReturned": rows.len(),
        "truncated": truncated,
    })
}

fn decode_pg_cell(row: &tokio_postgres::Row, idx: usize, ty: &Type) -> Value {
    match *ty {
        Type::BOOL => row
            .try_get::<_, Option<bool>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, Value::Bool),
        Type::INT2 => row
            .try_get::<_, Option<i16>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |v| json!(v)),
        Type::INT4 => row
            .try_get::<_, Option<i32>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |v| json!(v)),
        Type::INT8 => row
            .try_get::<_, Option<i64>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |v| json!(v)),
        Type::FLOAT4 => row
            .try_get::<_, Option<f32>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |v| json!(v)),
        Type::FLOAT8 => row
            .try_get::<_, Option<f64>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |v| json!(v)),
        Type::TIMESTAMPTZ | Type::TIMESTAMP => row
            .try_get::<_, Option<std::time::SystemTime>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |st| {
                let dt: chrono::DateTime<chrono::Utc> = st.into();
                Value::String(dt.to_rfc3339())
            }),
        Type::TEXT_ARRAY | Type::VARCHAR_ARRAY | Type::NAME_ARRAY => row
            .try_get::<_, Option<Vec<String>>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |v| json!(v)),
        Type::INT4_ARRAY => row
            .try_get::<_, Option<Vec<i32>>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |v| json!(v)),
        Type::INT8_ARRAY => row
            .try_get::<_, Option<Vec<i64>>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |v| json!(v)),
        Type::BYTEA => row
            .try_get::<_, Option<Vec<u8>>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, |bytes| {
                Value::String(base64::engine::general_purpose::STANDARD.encode(bytes))
            }),
        _ => row
            .try_get::<_, Option<String>>(idx)
            .ok()
            .flatten()
            .map_or(Value::Null, Value::String),
    }
}

/// `POST /api/llm/redis` — Direct Redis 8 command or pipeline with MemoryCache fallback.
async fn handle_redis(
    State(state): State<LlmGatewayState>,
    Json(req): Json<RedisRequest>,
) -> Response {
    let started = Instant::now();
    let commands: Vec<(String, Vec<String>)> = if !req.pipeline.is_empty() {
        let mut list = Vec::with_capacity(req.pipeline.len());
        for entry in &req.pipeline {
            let Some(first) = entry.first() else {
                return bad_request("empty command inside pipeline");
            };
            let cmd_name = value_to_arg(first).to_ascii_uppercase();
            let args = entry[1..].iter().map(value_to_arg).collect();
            list.push((cmd_name, args));
        }
        list
    } else if let Some(cmd) = req.cmd.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        vec![(
            cmd.to_ascii_uppercase(),
            req.args.iter().map(value_to_arg).collect(),
        )]
    } else {
        return bad_request("provide either `cmd` (+ `args`) or `pipeline`");
    };

    let is_pipeline = !req.pipeline.is_empty();

    if let Some(mut conn) = state.api_state.store.redis_conn().await {
        if is_pipeline {
            let mut pipe = redis::pipe();
            for (name, args) in &commands {
                let mut c = redis::cmd(name);
                for a in args {
                    c.arg(a);
                }
                pipe.add_command(c);
            }
            match pipe.query_async::<Vec<redis::Value>>(&mut conn).await {
                Ok(values) => {
                    let results: Vec<Value> = values.iter().map(redis_value_to_json).collect();
                    return Json(json!({
                        "ok": true,
                        "backend": "redis-8",
                        "pipeline": true,
                        "results": results,
                        "latencyMs": started.elapsed().as_millis() as u64,
                    }))
                    .into_response();
                },
                Err(err) => {
                    return (
                        StatusCode::BAD_REQUEST,
                        Json(json!({
                            "ok": false,
                            "backend": "redis-8",
                            "error": err.to_string(),
                            "latencyMs": started.elapsed().as_millis() as u64,
                        })),
                    )
                        .into_response();
                },
            }
        } else {
            let (name, args) = &commands[0];
            let mut c = redis::cmd(name);
            for a in args {
                c.arg(a);
            }
            match c.query_async::<redis::Value>(&mut conn).await {
                Ok(val) => {
                    return Json(json!({
                        "ok": true,
                        "backend": "redis-8",
                        "cmd": name,
                        "result": redis_value_to_json(&val),
                        "latencyMs": started.elapsed().as_millis() as u64,
                    }))
                    .into_response();
                },
                Err(err) => {
                    return (
                        StatusCode::BAD_REQUEST,
                        Json(json!({
                            "ok": false,
                            "backend": "redis-8",
                            "cmd": name,
                            "error": err.to_string(),
                            "latencyMs": started.elapsed().as_millis() as u64,
                        })),
                    )
                        .into_response();
                },
            }
        }
    }

    // Transparent fallback to the server's in-process MemoryCache when REDIS_URL is unset/offline.
    let mut results = Vec::with_capacity(commands.len());
    for (name, args) in &commands {
        let val = exec_memory_redis_cmd(&state.api_state.store, name, args).await;
        results.push(val);
    }

    if is_pipeline {
        Json(json!({
            "ok": true,
            "backend": "memory-lru-10k",
            "pipeline": true,
            "results": results,
            "latencyMs": started.elapsed().as_millis() as u64,
        }))
        .into_response()
    } else {
        Json(json!({
            "ok": true,
            "backend": "memory-lru-10k",
            "cmd": commands[0].0,
            "result": results.into_iter().next().unwrap_or(Value::Null),
            "latencyMs": started.elapsed().as_millis() as u64,
        }))
        .into_response()
    }
}

async fn exec_memory_redis_cmd(
    store: &crate::db::BackendStore,
    cmd: &str,
    args: &[String],
) -> Value {
    match cmd {
        "PING" => Value::String(args.first().cloned().unwrap_or_else(|| "PONG".to_owned())),
        "GET" => match args.first() {
            Some(k) => store.read_cache(k).await.map_or(Value::Null, Value::String),
            None => Value::Null,
        },
        "SET" => {
            if let (Some(k), Some(v)) = (args.first(), args.get(1)) {
                let ttl = args
                    .windows(2)
                    .find(|w| w[0].eq_ignore_ascii_case("EX"))
                    .and_then(|w| w[1].parse::<u64>().ok())
                    .unwrap_or(3600);
                store.write_cache(k, v, ttl).await;
                Value::String("OK".to_owned())
            } else {
                json!({ "error": "SET requires key and value" })
            }
        },
        "SETEX" => {
            if let (Some(k), Some(ttl_s), Some(v)) = (args.first(), args.get(1), args.get(2)) {
                let ttl = ttl_s.parse::<u64>().unwrap_or(60);
                store.write_cache(k, v, ttl).await;
                Value::String("OK".to_owned())
            } else {
                json!({ "error": "SETEX requires key, seconds, value" })
            }
        },
        "DEL" => {
            let mut removed = 0usize;
            for k in args {
                if store.delete_memory_cache(k) {
                    removed += 1;
                }
            }
            json!(removed)
        },
        "EXISTS" => {
            let mut count = 0usize;
            for k in args {
                if store.read_cache(k).await.is_some() {
                    count += 1;
                }
            }
            json!(count)
        },
        "KEYS" => {
            let pat = args.first().map_or("*", String::as_str);
            json!(store.list_memory_cache_keys(pat))
        },
        "DBSIZE" => json!(store.memory_cache_len()),
        other => json!({
            "error": format!("command `{other}` requires live REDIS_URL (currently on memory-lru-10k fallback)")
        }),
    }
}

fn value_to_arg(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        Value::Null => String::new(),
        other => other.to_string(),
    }
}

fn redis_value_to_json(val: &redis::Value) -> Value {
    match val {
        redis::Value::Nil => Value::Null,
        redis::Value::Int(i) => json!(i),
        redis::Value::Double(f) => json!(f),
        redis::Value::Boolean(b) => Value::Bool(*b),
        redis::Value::Okay => Value::String("OK".to_owned()),
        redis::Value::SimpleString(s) | redis::Value::VerbatimString { text: s, .. } => {
            Value::String(s.clone())
        },
        redis::Value::BulkString(bytes) => match std::str::from_utf8(bytes) {
            Ok(text) => Value::String(text.to_owned()),
            Err(_) => json!({
                "encoding": "base64",
                "data": base64::engine::general_purpose::STANDARD.encode(bytes),
            }),
        },
        redis::Value::Array(items) | redis::Value::Set(items) => {
            Value::Array(items.iter().map(redis_value_to_json).collect())
        },
        redis::Value::Map(pairs) => {
            let mut obj = Map::new();
            for (k, v) in pairs {
                let key = match redis_value_to_json(k) {
                    Value::String(s) => s,
                    other => other.to_string(),
                };
                obj.insert(key, redis_value_to_json(v));
            }
            Value::Object(obj)
        },
        other => Value::String(format!("{other:?}")),
    }
}

/// `POST /api/llm/proxy` — Ultra-fast HTTP/2 pooled proxy for LLMs.
async fn handle_proxy(
    State(state): State<LlmGatewayState>,
    Json(req): Json<ProxyRequest>,
) -> Response {
    let started = Instant::now();
    let parsed = match url::Url::parse(req.url.trim()) {
        Ok(u) if matches!(u.scheme(), "http" | "https") => u,
        _ => return bad_request("url must be a valid http:// or https:// URL"),
    };
    let method = match Method::from_bytes(req.method.trim().to_ascii_uppercase().as_bytes()) {
        Ok(m) => m,
        Err(_) => return bad_request("invalid HTTP method"),
    };
    let timeout_ms = req
        .timeout_ms
        .unwrap_or(DEFAULT_PROXY_TIMEOUT_MS)
        .clamp(250, MAX_PROXY_TIMEOUT_MS);
    let max_bytes = req
        .max_bytes
        .unwrap_or(DEFAULT_PROXY_MAX_BYTES)
        .clamp(1024, HARD_PROXY_MAX_BYTES);

    let mut builder = state
        .api_state
        .http
        .request(method, parsed.as_str())
        .timeout(Duration::from_millis(timeout_ms));

    for (k, v) in &req.headers {
        builder = builder.header(k, v);
    }
    if let Some(body) = req.body {
        match body {
            Value::String(raw) => {
                builder = builder.body(raw);
            },
            other => {
                builder = builder.json(&other);
            },
        }
    }

    match builder.send().await {
        Ok(resp) => {
            let status = resp.status().as_u16();
            let content_type = resp
                .headers()
                .get(header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("application/octet-stream")
                .to_owned();
            let mut headers_map = Map::new();
            for (name, val) in resp.headers() {
                if let Ok(s) = val.to_str() {
                    headers_map.insert(name.as_str().to_owned(), Value::String(s.to_owned()));
                }
            }
            let bytes = match resp.bytes().await {
                Ok(b) => b,
                Err(err) => {
                    return (
                        StatusCode::BAD_GATEWAY,
                        Json(json!({
                            "ok": false,
                            "error": format!("read upstream body: {err}"),
                            "latencyMs": started.elapsed().as_millis() as u64,
                        })),
                    )
                        .into_response();
                },
            };
            let truncated = bytes.len() > max_bytes;
            let slice = &bytes[..bytes.len().min(max_bytes)];
            let is_json = content_type.contains("json");
            let mut out = json!({
                "ok": (200..400).contains(&status),
                "status": status,
                "url": parsed.as_str(),
                "contentType": content_type,
                "headers": headers_map,
                "bytes": bytes.len(),
                "truncated": truncated,
                "latencyMs": started.elapsed().as_millis() as u64,
            });
            if let Some(obj) = out.as_object_mut() {
                if is_json && let Ok(parsed_json) = serde_json::from_slice::<Value>(slice) {
                    obj.insert("json".to_owned(), parsed_json);
                } else if let Ok(text) = std::str::from_utf8(slice) {
                    obj.insert("body".to_owned(), Value::String(text.to_owned()));
                } else {
                    obj.insert("encoding".to_owned(), Value::String("base64".to_owned()));
                    obj.insert(
                        "body".to_owned(),
                        Value::String(base64::engine::general_purpose::STANDARD.encode(slice)),
                    );
                }
            }
            Json(out).into_response()
        },
        Err(err) => (
            StatusCode::BAD_GATEWAY,
            Json(json!({
                "ok": false,
                "url": parsed.as_str(),
                "error": err.to_string(),
                "latencyMs": started.elapsed().as_millis() as u64,
            })),
        )
            .into_response(),
    }
}

/// `POST /api/llm/api` — Zero-hop in-process Server API invocation (single or concurrent batch).
async fn handle_api(
    State(state): State<LlmGatewayState>,
    Json(req): Json<ApiRequest>,
) -> Response {
    match req {
        ApiRequest::Single(spec) => {
            let res = dispatch_in_process(&state, &spec).await;
            Json(res).into_response()
        },
        ApiRequest::Batch { requests } => {
            if requests.is_empty() {
                return bad_request("requests must not be empty");
            }
            let started = Instant::now();
            let futs = requests.iter().map(|spec| dispatch_in_process(&state, spec));
            let results = join_all(futs).await;
            Json(json!({
                "ok": results.iter().all(|r| r.ok),
                "count": results.len(),
                "latencyMs": started.elapsed().as_millis() as u64,
                "results": results,
            }))
            .into_response()
        },
    }
}

/// `ANY /api/llm/server/{*path}` — Transparent zero-hop passthrough to any server route with full scope.
async fn handle_server_passthrough(
    State(state): State<LlmGatewayState>,
    Path(raw_path): Path<String>,
    req: Request,
) -> Response {
    let method = req.method().clone();
    let query = req.uri().query().map_or(String::new(), |q| format!("?{q}"));
    let target_uri = format!("/{}{query}", raw_path.trim_start_matches('/'));
    let in_headers = req.headers().clone();
    let body_bytes = match to_bytes(req.into_body(), 16 * 1024 * 1024).await {
        Ok(b) => b,
        Err(err) => return bad_request(&format!("body error: {err}")),
    };

    let mut builder = Request::builder().method(method).uri(&target_uri);
    for (k, v) in &in_headers {
        if k == header::HOST {
            continue;
        }
        builder = builder.header(k, v);
    }
    if !in_headers.contains_key(header::AUTHORIZATION)
        && let Some(token) = state.scope_token_for_path(&target_uri)
        && let Ok(val) = HeaderValue::from_str(&format!("Bearer {token}"))
    {
        builder = builder.header(header::AUTHORIZATION, val);
    }
    let inner_req = match builder.body(Body::from(body_bytes)) {
        Ok(r) => r,
        Err(err) => return bad_request(&format!("invalid inner request: {err}")),
    };

    match state.server_router.clone().oneshot(inner_req).await {
        Ok(resp) => resp,
        Err(infallible) => match infallible {},
    }
}

async fn dispatch_in_process(state: &LlmGatewayState, spec: &ApiCallSpec) -> ApiCallResponse {
    let started = Instant::now();
    let method_str = spec.method.trim().to_ascii_uppercase();
    let method = Method::from_bytes(method_str.as_bytes()).unwrap_or(Method::GET);

    let mut uri = if spec.path.starts_with('/') {
        spec.path.clone()
    } else {
        format!("/{}", spec.path)
    };
    if !spec.query.is_empty() {
        let mut qs = url::form_urlencoded::Serializer::new(String::new());
        for (k, v) in &spec.query {
            qs.append_pair(k, v);
        }
        let encoded = qs.finish();
        if uri.contains('?') {
            uri.push('&');
        } else {
            uri.push('?');
        }
        uri.push_str(&encoded);
    }

    let mut builder = Request::builder().method(method).uri(&uri);
    let mut has_auth = false;
    let mut has_ct = false;
    for (k, v) in &spec.headers {
        if k.eq_ignore_ascii_case("authorization") {
            has_auth = true;
        }
        if k.eq_ignore_ascii_case("content-type") {
            has_ct = true;
        }
        if let (Ok(hn), Ok(hv)) = (HeaderName::from_bytes(k.as_bytes()), HeaderValue::from_str(v)) {
            builder = builder.header(hn, hv);
        }
    }
    // Auto-inject exact server-scope credentials (admin or bot) so LLMs never fight auth headers on localhost.
    if !has_auth
        && let Some(token) = state.scope_token_for_path(&uri)
        && let Ok(hv) = HeaderValue::from_str(&format!("Bearer {token}"))
    {
        builder = builder.header(header::AUTHORIZATION, hv);
    }

    let body = match &spec.body {
        Some(Value::String(s)) => Body::from(s.clone()),
        Some(other) => {
            if !has_ct {
                builder = builder.header(header::CONTENT_TYPE, "application/json");
            }
            Body::from(serde_json::to_vec(other).unwrap_or_default())
        },
        None => Body::empty(),
    };

    let req = match builder.body(body) {
        Ok(r) => r,
        Err(err) => {
            return ApiCallResponse {
                ok: false,
                method: method_str,
                path: uri,
                status: 400,
                content_type: "application/json".to_owned(),
                latency_ms: started.elapsed().as_millis() as u64,
                json: Some(json!({ "error": err.to_string() })),
                body: None,
            };
        },
    };

    match state.server_router.clone().oneshot(req).await {
        Ok(resp) => {
            let status = resp.status().as_u16();
            let content_type = resp
                .headers()
                .get(header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("application/octet-stream")
                .to_owned();
            let bytes = to_bytes(resp.into_body(), 16 * 1024 * 1024)
                .await
                .unwrap_or_default();
            let (json_val, text_val) = if content_type.contains("json")
                && let Ok(v) = serde_json::from_slice::<Value>(&bytes)
            {
                (Some(v), None)
            } else {
                (None, Some(String::from_utf8_lossy(&bytes).into_owned()))
            };
            ApiCallResponse {
                ok: (200..400).contains(&status),
                method: method_str,
                path: uri,
                status,
                content_type,
                latency_ms: started.elapsed().as_millis() as u64,
                json: json_val,
                body: text_val,
            }
        },
        Err(infallible) => match infallible {},
    }
}

fn bad_request(msg: &str) -> Response {
    (StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": msg }))).into_response()
}

fn pg_err(started: Instant, err: String) -> Response {
    (
        StatusCode::BAD_REQUEST,
        Json(json!({
            "ok": false,
            "error": err,
            "latencyMs": started.elapsed().as_millis() as u64,
        })),
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Ports, router};

    #[tokio::test]
    async fn zero_friction_gateway_serves_status_redis_fallback_and_batch_api() {
        let api_state = AppState::offline();
        let server_router = router(Ports::default());
        let app = routes(api_state, server_router);

        // 1. Status endpoint
        let res = app
            .clone()
            .oneshot(Request::get("/api/llm/status").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body: Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 1024 * 1024).await.unwrap()).unwrap();
        assert_eq!(body["ok"], json!(true));
        assert_eq!(body["service"], json!("shenron-llm-gateway"));
        assert_eq!(body["scope"], json!("full-server"));

        // 2. Redis pipeline on MemoryCache fallback (SET + GET + KEYS + DEL)
        let redis_req = Request::post("/api/llm/redis")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(
                json!({
                    "pipeline": [
                        ["SET", "llm:test:k1", "goku", "EX", 120],
                        ["GET", "llm:test:k1"],
                        ["KEYS", "llm:test:*"],
                        ["DEL", "llm:test:k1"]
                    ]
                })
                .to_string(),
            ))
            .unwrap();
        let res = app.clone().oneshot(redis_req).await.unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body: Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 1024 * 1024).await.unwrap()).unwrap();
        assert_eq!(body["ok"], json!(true));
        assert_eq!(body["results"][0], json!("OK"));
        assert_eq!(body["results"][1], json!("goku"));
        assert_eq!(body["results"][2], json!(["llm:test:k1"]));
        assert_eq!(body["results"][3], json!(1));

        // 3. Zero-hop concurrent batch Server API call
        let batch_req = Request::post("/api/llm/api")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(
                json!({
                    "requests": [
                        { "method": "GET", "path": "/api/v1/health" },
                        { "method": "GET", "path": "/api/v1/series" },
                        { "method": "GET", "path": "/api/public/rag/search", "query": { "q": "goku", "limit": "2" } }
                    ]
                })
                .to_string(),
            ))
            .unwrap();
        let res = app.clone().oneshot(batch_req).await.unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body: Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 1024 * 1024).await.unwrap()).unwrap();
        assert_eq!(body["ok"], json!(true));
        assert_eq!(body["count"], json!(3));
        assert_eq!(body["results"][0]["status"], json!(200));
        assert_eq!(body["results"][0]["json"]["runtime"], json!("rust"));
        assert_eq!(body["results"][1]["status"], json!(200));
        assert_eq!(body["results"][2]["status"], json!(200));

        // 4. Transparent zero-hop server passthrough
        let pass_req = Request::get("/api/llm/server/api/v1/series")
            .body(Body::empty())
            .unwrap();
        let res = app.clone().oneshot(pass_req).await.unwrap();
        assert_eq!(res.status(), StatusCode::OK);

        // 5. Env & provider diagnostics endpoints (zero secrets)
        let res = app
            .clone()
            .oneshot(Request::get("/api/llm/env").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let env_body: Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 1024 * 1024).await.unwrap()).unwrap();
        assert!(env_body["domains"]["cloudflare"].is_object());
        assert!(env_body["domains"]["storage"].is_object());

        let res = app
            .clone()
            .oneshot(Request::get("/api/llm/providers").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let prov_body: Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 1024 * 1024).await.unwrap()).unwrap();
        assert!(prov_body["providers"]["s3Storage"].is_object());
        assert!(prov_body["providers"]["cloudflareApi"].is_object());

        // 6. Unconfigured CF & S3 fail cleanly with 503
        let cf_req = Request::post("/api/llm/cf")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(json!({ "path": "/user/tokens/verify" }).to_string()))
            .unwrap();
        let res = app.clone().oneshot(cf_req).await.unwrap();
        assert_eq!(res.status(), StatusCode::SERVICE_UNAVAILABLE);

        let s3_req = Request::post("/api/llm/s3")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(json!({ "op": "list" }).to_string()))
            .unwrap();
        let res = app.oneshot(s3_req).await.unwrap();
        assert_eq!(res.status(), StatusCode::SERVICE_UNAVAILABLE);
    }
}
