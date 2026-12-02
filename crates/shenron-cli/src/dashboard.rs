// SPDX-License-Identifier: Apache-2.0
//! Isolated Shenron Control Plane Dashboard (Web UI + HTTP REST API + Skills Registry + MCP).
//!
//! Serves on its own dedicated loopback/admin port (`shenron dashboard --listen 127.0.0.1:5090`)
//! without modifying a single route or asset of the public site (`dragonballfr.com` / `tv.dragonballfr.com`).
//!
//! Surfaces:
//! - `GET  /`                       complete self-contained Admin / Deploy / Queue / MCP / Skills Web UI
//! - `GET  /api/control/overview`   versions, git HEAD, queue stats, MCP & skills counts
//! - `GET  /api/control/queue`      persistent SQLite job queue list
//! - `POST /api/control/queue`      enqueue + run a job in the parallel background worker pool
//! - `POST /api/control/queue/{id}/cancel` cancel a queued job
//! - `GET  /api/control/bump`       Cargo.toml + package.json version synchronization status
//! - `POST /api/control/bump`       trigger dry-run or live synchronized SemVer bump
//! - `GET  /api/control/deploy/check` run pure-Rust `deploy check`
//! - `GET  /api/control/skills`     discover all `.agents/skills/*/SKILL.md` skills dynamically
//! - `GET  /api/control/skills/{name}` read full `SKILL.md` markdown for one skill
//! - `GET  /api/control/mcp/tools`  list every live registered `shenron-mcp` tool
//! - `ANY  /mcp` & `GET /.well-known/mcp.json` live embedded Streamable HTTP MCP server

use std::fs;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use axum::{
    Json, Router,
    extract::{Path as AxumPath, State},
    http::StatusCode,
    response::{Html, IntoResponse, Response},
    routing::{get, post},
};
use clap::Args;
use miette::{Result, miette};
use serde::{Deserialize, Serialize};

use crate::bump_cmd::{BumpLevel, inspect_or_bump};
use crate::deploy_cmd::validate_environment;
use crate::queue_cmd::{JobQueue, default_queue_db_path};

#[derive(Debug, Args)]
pub struct DashboardArgs {
    /// Dedicated control-plane address (isolated from public site).
    #[arg(long, env = "SHENRON_CONTROL_LISTEN", default_value = "127.0.0.1:5090")]
    pub listen: SocketAddr,

    /// Repository root directory (used for Cargo/package.json bump, deploy check, and `.agents/skills`).
    #[arg(long)]
    pub root: Option<PathBuf>,

    /// Maximum parallel worker concurrency for the embedded job queue.
    #[arg(long, default_value_t = 4)]
    pub concurrency: usize,

    /// Optional bearer token protecting every `/api/*` and `/mcp` route (`SHENRON_CONTROL_TOKEN`).
    /// Required automatically when binding to a non-loopback address.
    #[arg(long, env = "SHENRON_CONTROL_TOKEN")]
    pub token: Option<String>,
}

#[derive(Clone)]
struct ControlState {
    root: Arc<PathBuf>,
    queue: JobQueue,
    concurrency: usize,
}

#[derive(Debug, Serialize)]
pub struct SkillSummary {
    pub name: String,
    pub description: String,
    pub path: String,
    pub bytes: usize,
}

#[derive(Debug, Serialize)]
pub struct McpToolSummary {
    pub name: String,
    pub description: String,
    pub read_only: bool,
}

#[derive(Debug, Deserialize)]
struct EnqueueRequest {
    kind: String,
    lane: Option<String>,
    #[serde(default)]
    payload: serde_json::Value,
}

#[derive(Debug, Deserialize)]
struct BumpRequest {
    level: Option<String>,
    #[serde(default)]
    auto: bool,
    #[serde(default)]
    apply: bool,
}

/// Discover all real skills under `<root>/.agents/skills/*/SKILL.md` and parse YAML frontmatter.
pub fn discover_skills(root: &Path) -> Vec<SkillSummary> {
    let skills_dir = root.join(".agents").join("skills");
    let Ok(entries) = fs::read_dir(&skills_dir) else {
        return Vec::new();
    };
    let mut skills = Vec::new();
    for entry in entries.flatten() {
        let skill_md = entry.path().join("SKILL.md");
        let Ok(content) = fs::read_to_string(&skill_md) else {
            continue;
        };
        let folder = entry.file_name().to_string_lossy().to_string();
        let (name, description) = parse_skill_frontmatter(&content, &folder);
        skills.push(SkillSummary {
            name,
            description,
            path: format!(".agents/skills/{folder}/SKILL.md"),
            bytes: content.len(),
        });
    }
    skills.sort_by(|a, b| a.name.cmp(&b.name));
    skills
}

fn parse_skill_frontmatter(content: &str, fallback_name: &str) -> (String, String) {
    let mut name = fallback_name.to_owned();
    let mut description = String::new();
    let mut lines = content.lines();
    if lines.next().map(str::trim) == Some("---") {
        for line in lines {
            let trimmed = line.trim();
            if trimmed == "---" {
                break;
            }
            if let Some(rest) = trimmed.strip_prefix("name:") {
                let v = rest.trim().trim_matches('"').trim_matches('\'');
                if !v.is_empty() {
                    name = v.to_owned();
                }
            } else if let Some(rest) = trimmed.strip_prefix("description:") {
                let v = rest.trim().trim_matches('"').trim_matches('\'');
                if !v.is_empty() {
                    description = v.to_owned();
                }
            }
        }
    }
    (name, description)
}

fn list_mcp_tools() -> Vec<McpToolSummary> {
    let router = shenron_mcp::ShenronMcp::all_tools();
    let mut items: Vec<McpToolSummary> = router
        .list_all()
        .into_iter()
        .map(|tool| McpToolSummary {
            name: tool.name.to_string(),
            description: tool.description.map(|d| d.to_string()).unwrap_or_default(),
            read_only: tool.annotations.and_then(|a| a.read_only_hint) == Some(true),
        })
        .collect();
    items.sort_by(|a, b| a.name.cmp(&b.name));
    items
}

fn git_head_summary(root: &Path) -> (String, String) {
    let sha = std::process::Command::new("git")
        .arg("-C")
        .arg(root)
        .args(["rev-parse", "--short", "HEAD"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_owned())
        .unwrap_or_else(|| "unknown".to_owned());
    let branch = std::process::Command::new("git")
        .arg("-C")
        .arg(root)
        .args(["rev-parse", "--abbrev-ref", "HEAD"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_owned())
        .unwrap_or_else(|| "main".to_owned());
    (branch, sha)
}

async fn ui_index() -> Html<&'static str> {
    Html(CONTROL_DASHBOARD_HTML)
}

async fn api_overview(State(state): State<ControlState>) -> Response {
    let (branch, sha) = git_head_summary(&state.root);
    let version = inspect_or_bump(&state.root, None, None, false, false).ok();
    let queue = state.queue.stats().ok();
    let deploy_check = validate_environment(&state.root).ok();
    let skills = discover_skills(&state.root);
    let mcp_tools = list_mcp_tools();

    Json(serde_json::json!({
        "service": "shenron-control",
        "binary_version": env!("CARGO_PKG_VERSION"),
        "git": { "branch": branch, "sha": sha },
        "versions": version,
        "queue": queue,
        "deploy_check": deploy_check,
        "skills_count": skills.len(),
        "mcp_tools_count": mcp_tools.len(),
        "concurrency": state.concurrency,
        "endpoints": {
            "mcp": "/mcp",
            "mcp_discovery": "/.well-known/mcp.json",
            "skills": "/api/control/skills",
            "queue": "/api/control/queue",
            "bump": "/api/control/bump",
            "deploy_check": "/api/control/deploy/check"
        }
    }))
    .into_response()
}

async fn api_queue_list(State(state): State<ControlState>) -> Response {
    match (state.queue.stats(), state.queue.list(50)) {
        (Ok(stats), Ok(jobs)) => {
            Json(serde_json::json!({ "stats": stats, "jobs": jobs })).into_response()
        },
        (Err(e), _) | (_, Err(e)) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "error": format!("{e}") })),
        )
            .into_response(),
    }
}

async fn api_queue_enqueue(
    State(state): State<ControlState>,
    Json(req): Json<EnqueueRequest>,
) -> Response {
    let payload_str = serde_json::to_string(&req.payload).unwrap_or_else(|_| "{}".to_owned());
    match state.queue.enqueue(&req.kind, req.lane.as_deref(), &payload_str) {
        Ok(job) => {
            let queue = state.queue.clone();
            let conc = state.concurrency;
            tokio::spawn(async move {
                let _ = queue.drain_parallel(conc).await;
            });
            (StatusCode::ACCEPTED, Json(job)).into_response()
        },
        Err(err) => {
            (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": format!("{err}") })))
                .into_response()
        },
    }
}

async fn api_queue_cancel(
    State(state): State<ControlState>,
    AxumPath(id): AxumPath<i64>,
) -> Response {
    match state.queue.cancel(id) {
        Ok(cancelled) => {
            Json(serde_json::json!({ "id": id, "cancelled": cancelled })).into_response()
        },
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "error": format!("{err}") })),
        )
            .into_response(),
    }
}

async fn api_bump_get(State(state): State<ControlState>) -> Response {
    match inspect_or_bump(&state.root, None, None, true, false) {
        Ok(status) => Json(status).into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "error": format!("{err}") })),
        )
            .into_response(),
    }
}

async fn api_bump_post(
    State(state): State<ControlState>,
    Json(req): Json<BumpRequest>,
) -> Response {
    let level = match req.level.as_deref() {
        Some("major") => Some(BumpLevel::Major),
        Some("minor") => Some(BumpLevel::Minor),
        Some("patch") => Some(BumpLevel::Patch),
        _ => None,
    };
    match inspect_or_bump(&state.root, level, None, req.auto || level.is_none(), req.apply) {
        Ok(status) => Json(status).into_response(),
        Err(err) => {
            (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": format!("{err}") })))
                .into_response()
        },
    }
}

async fn api_deploy_check(State(state): State<ControlState>) -> Response {
    match validate_environment(&state.root) {
        Ok(report) => Json(report).into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "error": format!("{err}") })),
        )
            .into_response(),
    }
}

async fn api_skills_list(State(state): State<ControlState>) -> Response {
    let skills = discover_skills(&state.root);
    Json(serde_json::json!({ "count": skills.len(), "skills": skills })).into_response()
}

async fn api_skill_detail(
    State(state): State<ControlState>,
    AxumPath(name): AxumPath<String>,
) -> Response {
    if name.contains("..") || name.contains('/') || name.contains('\\') {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "error": "invalid skill name" })),
        )
            .into_response();
    }
    let path = state.root.join(".agents").join("skills").join(&name).join("SKILL.md");
    match fs::read_to_string(&path) {
        Ok(content) => {
            Json(serde_json::json!({ "name": name, "content": content })).into_response()
        },
        Err(_) => (StatusCode::NOT_FOUND, Json(serde_json::json!({ "error": "skill not found" })))
            .into_response(),
    }
}

async fn api_mcp_tools() -> Response {
    let tools = list_mcp_tools();
    Json(serde_json::json!({ "count": tools.len(), "tools": tools })).into_response()
}

#[derive(Debug, Deserialize)]
struct RagSearchRequest {
    query: String,
    #[serde(default = "default_rag_limit")]
    limit: usize,
    kind: Option<String>,
}

fn default_rag_limit() -> usize {
    8
}

async fn api_ml_status() -> Response {
    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    let ai_provider = shenron_rag::AiConfig::resolve_with(&shenron_rag::dragonball::process_env);
    let rag_db_path =
        shenron_rag::dragonball::rag_store_with(&shenron_rag::dragonball::process_env);
    let rag_stats = if rag_db_path.is_file() {
        if let Ok(store) = shenron_rag::RagStore::open(&rag_db_path) {
            store.stats().await.ok()
        } else {
            None
        }
    } else {
        None
    };
    #[cfg(feature = "ocr")]
    let ocr_stats = shenron_home::paths::ocr_dir()
        .ok()
        .map(|d| d.join("results.db"))
        .filter(|p| p.is_file())
        .and_then(|p| shenron_ocr_core::OcrStore::open(&p).ok())
        .and_then(|s| s.stats().ok());
    #[cfg(not(feature = "ocr"))]
    let ocr_stats: Option<serde_json::Value> = None;

    Json(serde_json::json!({
        "engines": {
            "ocr": if cfg!(feature = "ocr") { "oar-ocr 0.11.0 (PP-OCRv6 / PP-StructureV3 on ort 2.0.0-rc.15)" } else { "disabled" },
            "embeddings": if cfg!(feature = "ml") { "fastembed 7.8.0 (MultilingualE5 / BGE-M3 on ort 2.0.0-rc.15)" } else { "remote-only" },
            "reranker": if cfg!(feature = "ml") { "fastembed 7.8.0 (BGE-Reranker-V2-M3) + bm25 2.3.2" } else { "bm25 2.3.2" },
            "manga": if cfg!(feature = "koharu") { "koharu-library + shenron-panels" } else { "shenron-oar-panels (oar-ocr 0.11 + shenron-panels)" },
            "chunker": "text-splitter 0.33.6 + line-addressed AST/Markdown chunkers",
        },
        "local_corpus_docs": corpus.len(),
        "rag_store_path": rag_db_path.display().to_string(),
        "rag_store_stats": rag_stats,
        "ocr_store_stats": ocr_stats,
        "ai_provider": ai_provider,
    }))
    .into_response()
}

async fn api_rag_search(Json(req): Json<RagSearchRequest>) -> Response {
    let query = req.query.trim();
    if query.len() < 2 || query.len() > 512 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "error": "query must be 2..=512 chars" })),
        )
            .into_response();
    }
    let limit = req.limit.clamp(1, 25);
    let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
    let bm25_hits = corpus.search(
        query,
        &shenron_rag::LocalSearchOptions {
            limit: Some(limit),
            kind: req.kind.clone(),
            ..Default::default()
        },
    );

    let rag_db_path =
        shenron_rag::dragonball::rag_store_with(&shenron_rag::dragonball::process_env);
    let hybrid = if rag_db_path.is_file() {
        if let Ok(store) = shenron_rag::RagStore::open(&rag_db_path) {
            let retriever = shenron_rag::HybridRetriever::new(
                store,
                None,
                Some(std::sync::Arc::new(shenron_rag::Bm25Reranker)),
            );
            retriever
                .search(
                    query,
                    &shenron_rag::HybridSearchConfig { top_k: limit, ..Default::default() },
                )
                .await
                .ok()
        } else {
            None
        }
    } else {
        None
    };

    Json(serde_json::json!({
        "query": query,
        "engine": "bm25-2.3 + sqlite-fts5-hybrid-rrf",
        "local_corpus_docs": corpus.len(),
        "bm25_hits": bm25_hits,
        "hybrid_store": hybrid,
    }))
    .into_response()
}

/// Build the complete isolated Control Plane router (Web UI + HTTP API + Skills + Queue + ML/RAG + MCP).
pub fn build_dashboard_router(
    root: PathBuf,
    queue: JobQueue,
    concurrency: usize,
    token: Option<String>,
) -> Router {
    let state = ControlState { root: Arc::new(root), queue, concurrency: concurrency.max(1) };
    let mcp_router = shenron_mcp::http::mcp_routes(
        shenron_mcp::ShenronMcp::full(),
        shenron_mcp::access::Access::from_env(),
    );
    let llm_router = shenron_api::llm_gateway_router(shenron_api::Ports::default());

    let protected = Router::new()
        .route("/api/control/overview", get(api_overview))
        .route("/api/control/queue", get(api_queue_list).post(api_queue_enqueue))
        .route("/api/control/queue/{id}/cancel", post(api_queue_cancel))
        .route("/api/control/bump", get(api_bump_get).post(api_bump_post))
        .route("/api/control/deploy/check", get(api_deploy_check))
        .route("/api/control/skills", get(api_skills_list))
        .route("/api/control/skills/{name}", get(api_skill_detail))
        .route("/api/control/mcp/tools", get(api_mcp_tools))
        .route("/api/control/ml/status", get(api_ml_status))
        .route("/api/control/rag/search", post(api_rag_search))
        .with_state(state)
        .merge(llm_router)
        .merge(mcp_router);
    // One bearer guard over every control, LLM gateway and MCP route; only the UI shell and
    // `/health` stay public so the browser can load the page and prompt for the token.
    let protected = crate::serve_cmd::require_bearer(protected, token, "shenron-control");
    Router::new()
        .route("/", get(ui_index))
        .route(
            "/health",
            get(|| async {
                Json(serde_json::json!({ "status": "ok", "service": "shenron-control" }))
            }),
        )
        .merge(protected)
}

pub async fn run(args: DashboardArgs) -> Result<()> {
    if !args.listen.ip().is_loopback() && args.token.as_deref().unwrap_or("").trim().is_empty() {
        return Err(miette!(
            "binding Shenron control dashboard on non-loopback {} requires --token or SHENRON_CONTROL_TOKEN",
            args.listen
        ));
    }
    let root = match args.root {
        Some(r) => r,
        None => std::env::current_dir().map_err(|e| miette!("cwd: {e}"))?,
    };
    let queue = JobQueue::open(default_queue_db_path())?;
    shenron_mcp::admin::start_background();

    let app = build_dashboard_router(root, queue, args.concurrency, args.token);
    let listener = tokio::net::TcpListener::bind(args.listen)
        .await
        .map_err(|err| miette!("bind {}: {err}", args.listen))?;
    let local = listener.local_addr().map_err(|err| miette!("local_addr: {err}"))?;
    eprintln!(
        "shenron dashboard: http://{local} (isolated control plane: Web UI + HTTP API + Queue + Skills + MCP)"
    );
    axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>())
        .await
        .map_err(|err| miette!("dashboard server failed: {err}"))
}

const CONTROL_DASHBOARD_HTML: &str = r##"<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Shenron Control Plane — Auto-Deploy, Queue, Bump, Skills & MCP</title>
<style>
:root{color-scheme:dark;--bg:#121317;--surface:#18191d;--elevated:#212226;--border:#2f3034;--text:#f8f9fc;--muted:#b2bbc5;--accent:#edc760;--sky:#7db3f0;--ok:#4ade80;--err:#ff6b6b;--font:Inter,system-ui,-apple-system,sans-serif;--mono:"JetBrains Mono",ui-monospace,monospace}
*{box-sizing:border-box}
html{caret-color:var(--accent);scrollbar-color:var(--border) transparent;text-underline-offset:.22em}
::selection{background:rgba(237,199,96,.28);color:var(--text)}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--font);line-height:1.5}
h1,h2,h3,strong{text-wrap:balance}
:focus-visible{outline:2px solid var(--sky);outline-offset:2px}
header{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 24px;background:rgba(18,19,23,.94);border-bottom:1px solid var(--border)}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:-.02em}
.dot{width:10px;height:10px;border-radius:999px;background:var(--ok)}
.tabs{display:flex;gap:8px;flex-wrap:wrap}
button{cursor:pointer;font-family:inherit;font-weight:600;border-radius:10px;border:1px solid var(--border);background:var(--elevated);color:var(--text);min-height:44px;padding:0 14px;transition:border-color .15s ease,background-color .15s ease}
button:hover{border-color:var(--accent)}
button.primary,button.active{background:var(--accent);color:#121317;border-color:transparent}
main{max-width:1400px;margin:0 auto;padding:24px;display:grid;gap:20px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px}
.k{font-size:12px;color:var(--muted);font-weight:600}
.v{font-size:26px;font-weight:750;font-variant-numeric:tabular-nums;margin-top:4px;letter-spacing:-.02em}
.sub{font-size:13px;color:var(--muted);margin-top:4px}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--border);vertical-align:top}
th{color:var(--muted);font-weight:600}
.pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;font-family:var(--mono)}
.succeeded,.ok{background:rgba(74,222,128,.16);color:var(--ok)}
.failed,.err{background:rgba(255,107,107,.16);color:var(--err)}
.queued,.running{background:rgba(125,179,240,.16);color:var(--sky)}
.cancelled{background:rgba(178,187,197,.14);color:var(--muted)}
input[type=search]{width:min(360px,100%);min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--border);background:var(--elevated);color:var(--text)}
pre{background:#0d0e11;border:1px solid var(--border);border-radius:12px;padding:14px;overflow:auto;font-family:var(--mono);font-size:12px;max-height:360px;white-space:pre-wrap}
.hidden{display:none}
.row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
@media(prefers-reduced-motion:reduce){button{transition:none}}
</style>
</head>
<body>
<header>
  <div class="brand"><span class="dot" aria-hidden="true"></span><span>Shenron Control Plane</span><span id="hdr-rev" class="pill queued">…</span></div>
  <nav class="tabs" role="tablist" aria-label="Control Plane Sections">
    <button role="tab" aria-selected="true" class="active" data-tab="overview">Overview &amp; Deploy</button>
    <button role="tab" aria-selected="false" data-tab="llm">LLM Gateway</button>
    <button role="tab" aria-selected="false" data-tab="queue">Parallel Queue</button>
    <button role="tab" aria-selected="false" data-tab="studio">ML / RAG / OCR Studio</button>
    <button role="tab" aria-selected="false" data-tab="mcp">MCP Tools</button>
    <button role="tab" aria-selected="false" data-tab="skills">Skills Registry</button>
  </nav>
</header>
<main>
  <section id="tab-overview">
    <div class="grid" id="kpi-grid"></div>
    <div class="card" style="margin-top:16px">
      <div class="row"><strong>Zero-Block Auto-Deploy, Bump &amp; Ops Actions</strong><span class="sub">Isolé du site public — exécuté par le binaire unique <code>shenron</code></span></div>
      <div class="actions">
        <button class="primary" onclick="enqueue('deploy',{apply:false})">Plan Auto-Deploy</button>
        <button onclick="enqueue('check',{})">Deploy Check (Rust)</button>
        <button onclick="enqueue('verify',{})">Live Verify (API + TV)</button>
        <button onclick="enqueue('backup-pg',{dry_run:true})">Backup PG (Dry-Run)</button>
        <button onclick="triggerBump('patch',false)">Preview Bump Patch</button>
        <button onclick="triggerBump('minor',false)">Preview Bump Minor</button>
        <button onclick="triggerBump('patch',true)">Apply Synced Patch Bump</button>
      </div>
      <pre id="action-out" style="margin-top:14px">Ready.</pre>
    </div>
  </section>

  <section id="tab-llm" class="hidden">
    <div class="card">
      <div class="row"><strong>Zero-Friction LLM Gateway (PostgreSQL · Redis · HTTP Proxy · Full-Scope API)</strong><button onclick="loadLlmStatus()">Refresh Status</button></div>
      <div class="actions">
        <button class="primary" onclick="runLlmSample('status')">GET /api/llm/status</button>
        <button onclick="runLlmSample('schema')">GET /api/llm/schema</button>
        <button onclick="runLlmSample('redis')">POST /api/llm/redis (PING)</button>
        <button onclick="runLlmSample('api')">POST /api/llm/api (Batch)</button>
      </div>
      <div style="display:grid;gap:10px;margin-top:14px">
        <div class="row" style="margin-bottom:0"><input id="llm-sql" type="search" style="width:100%" value="SELECT 1 AS ok, now() AS server_time" placeholder="SQL PostgreSQL…" /><button class="primary" onclick="runLlmSql()">Run SQL (POST /api/llm/pg)</button></div>
        <pre id="llm-out">Zero auth ceremony on loopback — exact same PostgreSQL, Redis, Proxy &amp; Server API scope.</pre>
      </div>
    </div>
  </section>

  <section id="tab-queue" class="hidden">
    <div class="card">
      <div class="row"><strong>Persistent SQLite Parallel Queue</strong><button onclick="loadQueue()">Refresh</button></div>
      <table><thead><tr><th>ID</th><th>Kind</th><th>Lane</th><th>Status</th><th>Duration</th><th>Output</th></tr></thead><tbody id="queue-body"></tbody></table>
    </div>
  </section>

  <section id="tab-studio" class="hidden">
    <div class="card">
      <div class="row"><strong>2026 Rust ML / AI / RAG / OCR / Manga Stack</strong><button onclick="loadMlStatus()">Refresh</button></div>
      <pre id="ml-status-out">Loading…</pre>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="row"><strong>Live BM25 &amp; Hybrid RAG Search</strong><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="rag-q" type="search" value="Son Goku Super Saiyan Namek" placeholder="Requête Dragon Ball RAG…" /><button class="primary" onclick="runRagSearch()">Search RAG</button></div></div>
      <pre id="rag-out">Run a query to inspect live BM25 + SQLite FTS5 Hybrid RRF hits.</pre>
    </div>
  </section>

  <section id="tab-mcp" class="hidden">
    <div class="card">
      <div class="row"><strong>Embedded Streamable HTTP MCP Server (<code>/mcp</code>)</strong><input id="mcp-q" type="search" placeholder="Filtrer les outils MCP…" oninput="renderMcp()" /></div>
      <table><thead><tr><th>Tool</th><th>Tier</th><th>Description</th></tr></thead><tbody id="mcp-body"></tbody></table>
    </div>
  </section>

  <section id="tab-skills" class="hidden">
    <div class="card">
      <div class="row"><strong>Monorepo Skills Registry (<code>.agents/skills/*/SKILL.md</code>)</strong><input id="skill-q" type="search" placeholder="Rechercher un skill…" oninput="renderSkills()" /></div>
      <table><thead><tr><th>Skill</th><th>Path</th><th>Description</th><th></th></tr></thead><tbody id="skills-body"></tbody></table>
      <pre id="skill-viewer" class="hidden" style="margin-top:14px"></pre>
    </div>
  </section>
</main>
<script>
let MCP_TOOLS=[], SKILLS=[];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
document.querySelectorAll('header nav button').forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll('header nav button').forEach(b=>{b.classList.remove('active');b.setAttribute('aria-selected','false');});
    btn.classList.add('active');
    btn.setAttribute('aria-selected','true');
    document.querySelectorAll('main > section').forEach(s=>s.classList.add('hidden'));
    document.getElementById('tab-'+btn.dataset.tab).classList.remove('hidden');
  };
});
async function api(url,opt={}){const h=new Headers(opt.headers||{});const t=sessionStorage.getItem('shenron-control-token');if(t)h.set('authorization','Bearer '+t);const r=await fetch(url,{...opt,headers:h});if(r.status===401){const n=prompt('Shenron control token');if(n){sessionStorage.setItem('shenron-control-token',n);return api(url,opt);}}return r.json();}
async function loadOverview(){
  const d=await api('/api/control/overview');
  document.getElementById('hdr-rev').textContent=`${d.git.branch}@${d.git.sha} · v${d.binary_version}`;
  const v=d.versions||{}; const q=d.queue||{}; const dc=d.deploy_check||{};
  document.getElementById('kpi-grid').innerHTML=[
    ['Version Sync', v.current||'?', `Cargo=${v.cargo_workspace||'?'} · pkg=${v.package_json||'?'} · ${v.synchronized?'SYNCED':'DRIFT'}`],
    ['Deploy Preflight', dc.ok?'PASS':'DRIFT', `${dc.units_checked||0} systemd units · ${dc.tracked_top_level||0} paths`],
    ['Parallel Queue', `${q.succeeded||0} OK`, `queued=${q.queued||0} running=${q.running||0} failed=${q.failed||0} (workers=${d.concurrency})`],
    ['MCP + Skills', `${d.mcp_tools_count} / ${d.skills_count}`, 'Streamable HTTP /mcp · .agents/skills'],
  ].map(([k,val,sub])=>`<div class="card"><div class="k">${esc(k)}</div><div class="v">${esc(val)}</div><div class="sub">${esc(sub)}</div></div>`).join('');
}
async function loadQueue(){
  const d=await api('/api/control/queue');
  document.getElementById('queue-body').innerHTML=(d.jobs||[]).map(j=>`<tr><td>#${esc(j.id)}</td><td><code>${esc(j.kind)}</code></td><td>${esc(j.lane)}</td><td><span class="pill ${esc(j.status)}">${esc(j.status)}</span></td><td>${esc(j.duration_ms??'-')} ms</td><td><pre style="margin:0;max-height:110px">${esc((j.output||'').slice(0,400))}</pre></td></tr>`).join('')||'<tr><td colspan="6">No jobs yet.</td></tr>';
}
async function enqueue(kind,payload){
  const res=await api('/api/control/queue',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind,payload})});
  document.getElementById('action-out').textContent=JSON.stringify(res,null,2);
  setTimeout(()=>{loadOverview();loadQueue();},900);
}
async function triggerBump(level,apply){
  const res=await api('/api/control/bump',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({level,apply})});
  document.getElementById('action-out').textContent=JSON.stringify(res,null,2);
  loadOverview();
}
function renderMcp(){
  const q=(document.getElementById('mcp-q').value||'').toLowerCase();
  const rows=MCP_TOOLS.filter(t=>!q||t.name.toLowerCase().includes(q)||t.description.toLowerCase().includes(q));
  document.getElementById('mcp-body').innerHTML=rows.map(t=>`<tr><td><code>${t.name}</code></td><td><span class="pill ${t.read_only?'ok':'queued'}">${t.read_only?'public':'admin/write'}</span></td><td>${t.description}</td></tr>`).join('');
}
function renderSkills(){
  const q=(document.getElementById('skill-q').value||'').toLowerCase();
  const rows=SKILLS.filter(s=>!q||s.name.toLowerCase().includes(q)||s.description.toLowerCase().includes(q));
  document.getElementById('skills-body').innerHTML=rows.map(s=>`<tr><td><strong>${s.name}</strong></td><td><code>${s.path}</code></td><td>${s.description}</td><td><button onclick="openSkill('${s.name}')">Lire</button></td></tr>`).join('');
}
async function openSkill(name){
  const d=await api('/api/control/skills/'+encodeURIComponent(name));
  const v=document.getElementById('skill-viewer');
  v.classList.remove('hidden'); v.textContent=d.content||d.error||'';
}
async function loadMlStatus(){
  const d=await api('/api/control/ml/status');
  document.getElementById('ml-status-out').textContent=JSON.stringify(d,null,2);
}
async function loadLlmStatus(){
  const d=await api('/api/llm/status');
  document.getElementById('llm-out').textContent=JSON.stringify(d,null,2);
}
async function runLlmSample(kind){
  let d;
  if(kind==='status') d=await api('/api/llm/status');
  else if(kind==='schema') d=await api('/api/llm/schema');
  else if(kind==='redis') d=await api('/api/llm/redis',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({cmd:'PING'})});
  else d=await api('/api/llm/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requests:[{method:'GET',path:'/api/v1/health'},{method:'GET',path:'/api/v1/series'}]})});
  document.getElementById('llm-out').textContent=JSON.stringify(d,null,2);
}
async function runLlmSql(){
  const sql=(document.getElementById('llm-sql').value||'').trim();
  const d=await api('/api/llm/pg',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sql,readOnly:true})});
  document.getElementById('llm-out').textContent=JSON.stringify(d,null,2);
}
async function runRagSearch(){
  const q=(document.getElementById('rag-q').value||'').trim();
  const d=await api('/api/control/rag/search',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:q,limit:6})});
  document.getElementById('rag-out').textContent=JSON.stringify(d,null,2);
}
(async()=>{
  await Promise.all([loadOverview(),loadQueue(),loadMlStatus(),api('/api/control/mcp/tools').then(d=>{MCP_TOOLS=d.tools||[];renderMcp();}),api('/api/control/skills').then(d=>{SKILLS=d.skills||[];renderSkills();})]);
  setInterval(()=>{loadOverview();loadQueue();},5000);
})();
</script>
</body>
</html>"##;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn discovers_real_skills_frontmatter() {
        let dir = tempfile::tempdir().expect("tempdir");
        let sdir = dir.path().join(".agents/skills/shenron-ops");
        fs::create_dir_all(&sdir).expect("mkdir");
        fs::write(
            sdir.join("SKILL.md"),
            "---\nname: shenron-ops\ndescription: Rust deploy gates\n---\n# Body\n",
        )
        .expect("write skill");

        let skills = discover_skills(dir.path());
        assert_eq!(skills.len(), 1);
        assert_eq!(skills[0].name, "shenron-ops");
        assert_eq!(skills[0].description, "Rust deploy gates");
    }

    #[test]
    fn dashboard_router_builds_with_embedded_mcp_without_route_collision() {
        let dir = tempfile::tempdir().expect("tempdir");
        let queue = JobQueue::open(dir.path().join("q.sqlite")).expect("open queue");
        let _app = build_dashboard_router(dir.path().to_path_buf(), queue, 4, None);
    }

    #[tokio::test]
    async fn token_guards_control_llm_gateway_and_mcp_routes() {
        use axum::body::Body;
        use axum::http::Request;
        use tower::ServiceExt;

        let dir = tempfile::tempdir().expect("tempdir");
        let queue = JobQueue::open(dir.path().join("q.sqlite")).expect("open queue");
        let app =
            build_dashboard_router(dir.path().to_path_buf(), queue, 1, Some("secret".to_owned()));
        let status = |method: &str, uri: &str, bearer: Option<&str>| {
            let app = app.clone();
            let mut req = Request::builder().method(method).uri(uri);
            if let Some(token) = bearer {
                req = req.header("authorization", format!("Bearer {token}"));
            }
            let req = req
                .header("content-type", "application/json")
                .body(Body::from(r#"{"sql":"SELECT 1"}"#))
                .expect("request");
            async move { app.oneshot(req).await.expect("response").status() }
        };

        assert_eq!(status("GET", "/health", None).await, StatusCode::OK);
        for (method, uri) in [
            ("POST", "/api/llm/pg"),
            ("POST", "/api/llm/proxy"),
            ("GET", "/api/control/overview"),
            ("POST", "/mcp"),
        ] {
            assert_eq!(status(method, uri, None).await, StatusCode::UNAUTHORIZED, "{uri}");
            assert_eq!(status(method, uri, Some("wrong")).await, StatusCode::UNAUTHORIZED, "{uri}");
        }
        assert_ne!(
            status("GET", "/api/control/skills", Some("secret")).await,
            StatusCode::UNAUTHORIZED
        );
    }
}
