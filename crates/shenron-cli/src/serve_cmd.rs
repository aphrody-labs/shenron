// SPDX-License-Identifier: Apache-2.0
//! Unified self-hostable server subcommands embedded directly in the single `shenron` binary:
//!
//! - `shenron serve`: unified HTTP server mounting the Rust API (`shenron-api`) + Streamable HTTP
//!   MCP (`/mcp`, `/.well-known/mcp.json`) on one address, with optional in-process Pingora edge
//!   reverse proxy (`--edge-config`, Unix `edge` feature).
//! - `shenron api`: standalone `shenron-api` Axum HTTP server (`--listen`, `--operations`).
//! - `shenron mcp`: stdio or Streamable HTTP MCP server (`--http [ADDR]`, `--public`).
//! - `shenron edge`: Pingora TLS/ACME reverse proxy (`--config <FILE>`, `--check`).

use std::net::SocketAddr;
use std::path::PathBuf;

use clap::Args;
use miette::{Result, miette};

#[derive(Debug, Args)]
pub struct ServeArgs {
    /// Address to bind the unified HTTP API + MCP server on.
    #[arg(long, env = "SHENRON_LISTEN", default_value = "127.0.0.1:5013")]
    pub listen: SocketAddr,

    /// Tiered public MCP policy (read-only for anonymous callers; bearer token or allow-listed IP
    /// unlocks write and admin tools). Required when binding to a non-loopback address.
    #[arg(long, default_value_t = false)]
    pub public: bool,

    /// Disable the Streamable HTTP MCP mount (`/mcp`) on the unified server.
    #[arg(long, default_value_t = false)]
    pub no_mcp: bool,

    /// Optional Pingora edge proxy TOML config to run in-process alongside the HTTP server (Unix).
    #[arg(long, env = "SHENRON_EDGE_CONFIG")]
    pub edge_config: Option<PathBuf>,

    /// Optional site upstream for HTML/UI and Better Auth fallback: local development only (`just dev-backend`
    /// in front of the apps/site vinext dev server on `http://127.0.0.1:3001`). Production serves the site from
    /// the `shenron-site` Cloudflare Worker and sets none.
    #[arg(long, env = "SHENRON_SITE_UPSTREAM")]
    pub site_upstream: Option<String>,
}

#[derive(Debug, Args)]
pub struct ApiArgs {
    /// Address to bind the HTTP API on.
    #[arg(long, env = "SHENRON_API_LISTEN", default_value = "127.0.0.1:5013")]
    pub listen: SocketAddr,

    /// Print the supported OpenAPI operations and exit.
    #[arg(long, default_value_t = false)]
    pub operations: bool,
}

#[derive(Debug, Args)]
pub struct McpArgs {
    /// Run Streamable HTTP instead of stdio. Optional address defaults to `127.0.0.1:8790`.
    #[arg(long, num_args = 0..=1, default_missing_value = "127.0.0.1:8790")]
    pub http: Option<SocketAddr>,

    /// Tiered public MCP policy (required for non-loopback `--http` binds).
    #[arg(long, default_value_t = false)]
    pub public: bool,
}

#[derive(Debug, Args)]
pub struct EdgeArgs {
    /// Path to the Pingora edge TOML configuration file.
    #[arg(short, long, env = "SHENRON_EDGE_CONFIG")]
    pub config: PathBuf,

    /// Validate the configuration file and exit without binding sockets.
    #[arg(long, default_value_t = false)]
    pub check: bool,
}

#[derive(Debug, Args)]
pub struct LlmGatewayArgs {
    /// Dedicated loopback bind address for zero-friction LLM access (PG + Redis + Proxy + Full-Scope Server API + MCP).
    #[arg(long, env = "SHENRON_LLM_GATEWAY_LISTEN", default_value = "127.0.0.1:5091")]
    pub listen: SocketAddr,

    /// Optional Bearer token (`SHENRON_LLM_GATEWAY_TOKEN`). Not needed on loopback; mandatory if binding non-loopback.
    #[arg(long, env = "SHENRON_LLM_GATEWAY_TOKEN")]
    pub token: Option<String>,
}

fn init_tracing() {
    let filter = tracing_subscriber::EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info"));
    let _ =
        tracing_subscriber::fmt().with_writer(std::io::stderr).with_env_filter(filter).try_init();
}

/// Build the unified self-hosted Axum router combining full Rust `shenron-api` and optional `shenron-mcp`.
pub fn build_unified_router(public_mcp: bool, enable_mcp: bool) -> axum::Router {
    build_unified_router_with_site(public_mcp, enable_mcp, None)
}

/// Build the unified self-hosted Axum router with an optional pure-UI `apps/site` upstream proxy.
pub fn build_unified_router_with_site(
    public_mcp: bool,
    enable_mcp: bool,
    site_upstream: Option<String>,
) -> axum::Router {
    let mut state = shenron_api::AppState::from_env();
    if let Some(up) = site_upstream.filter(|s| !s.trim().is_empty()) {
        state.site_upstream = Some(std::sync::Arc::from(up.trim()));
    }
    let api = shenron_api::router_with_state(shenron_api::Ports::default(), state);
    if !enable_mcp {
        return api;
    }
    let mcp_server = if public_mcp {
        shenron_mcp::ShenronMcp::public()
    } else {
        shenron_mcp::ShenronMcp::full()
    };
    let access = shenron_mcp::access::Access::from_env();
    api.merge(shenron_mcp::http::mcp_routes(mcp_server, access))
}

/// Run the all-in-one self-hosted Shenron server (`shenron serve`).
pub async fn run_serve(args: ServeArgs) -> Result<()> {
    init_tracing();
    if !args.no_mcp && !args.listen.ip().is_loopback() && !args.public {
        return Err(miette!(
            "binding unified server with MCP on non-loopback {} requires --public (or --no-mcp)",
            args.listen
        ));
    }

    if !args.no_mcp {
        shenron_mcp::admin::start_background();
    }

    if let Some(edge_path) = args.edge_config {
        spawn_edge_thread(edge_path)?;
    }

    let app = build_unified_router_with_site(args.public, !args.no_mcp, args.site_upstream.clone());
    let listener = tokio::net::TcpListener::bind(args.listen)
        .await
        .map_err(|err| miette!("bind {}: {err}", args.listen))?;
    let local_addr = listener.local_addr().map_err(|err| miette!("local_addr: {err}"))?;
    eprintln!(
        "shenron serve: listening on http://{local_addr} (api=rust, mcp={}, public={}, site_upstream={})",
        if args.no_mcp { "off" } else { "on" },
        args.public,
        args.site_upstream.as_deref().unwrap_or("none")
    );
    axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>())
        .with_graceful_shutdown(shutdown_signal())
        .await
        .map_err(|err| miette!("shenron serve failed: {err}"))
}

/// Run the standalone Rust HTTP API (`shenron api`).
pub async fn run_api(args: ApiArgs) -> Result<()> {
    if args.operations {
        for (method, path) in shenron_api::OPERATIONS {
            println!("{} {path}", method.to_uppercase());
        }
        return Ok(());
    }
    init_tracing();
    let listener = tokio::net::TcpListener::bind(args.listen)
        .await
        .map_err(|err| miette!("bind {}: {err}", args.listen))?;
    eprintln!("shenron api: listening on http://{}", args.listen);
    axum::serve(listener, shenron_api::router(shenron_api::Ports::default()))
        .with_graceful_shutdown(shutdown_signal())
        .await
        .map_err(|err| miette!("shenron api failed: {err}"))
}

/// Run the embedded MCP server (`shenron mcp`) over stdio or Streamable HTTP.
pub async fn run_mcp(args: McpArgs) -> Result<()> {
    use rmcp::ServiceExt as _;

    init_tracing();
    shenron_mcp::admin::start_background();
    let server = if args.public {
        shenron_mcp::ShenronMcp::public()
    } else {
        shenron_mcp::ShenronMcp::full()
    };
    if let Some(bind) = args.http {
        if !bind.ip().is_loopback() && !args.public {
            return Err(miette!(
                "a non-loopback HTTP MCP bind ({bind}) requires --public (read-only unless authorised)"
            ));
        }
        shenron_mcp::http::serve(bind, server)
            .await
            .map_err(|err| miette!("shenron mcp http failed: {err}"))?;
        return Ok(());
    }
    let service = server
        .serve((tokio::io::stdin(), tokio::io::stdout()))
        .await
        .map_err(|err| miette!("shenron mcp stdio init failed: {err}"))?;
    service.waiting().await.map_err(|err| miette!("shenron mcp stdio exited: {err}"))?;
    Ok(())
}

/// Run or validate the embedded Pingora edge reverse proxy (`shenron edge`).
#[cfg(all(unix, feature = "edge"))]
pub fn run_edge(args: EdgeArgs) -> Result<()> {
    init_tracing();
    if args.check {
        shenron_edge::server::check(args.config)
            .map(|()| println!("configuration ok"))
            .map_err(|err| miette!("shenron edge check failed: {err:#}"))
    } else {
        shenron_edge::server::run(args.config)
            .map_err(|err| miette!("shenron edge failed: {err:#}"))
    }
}

#[cfg(not(all(unix, feature = "edge")))]
pub fn run_edge(_args: EdgeArgs) -> Result<()> {
    Err(miette!(
        "shenron edge requires a Unix build compiled with `--features selfhost` (or `--features edge`)"
    ))
}

#[cfg(all(unix, feature = "edge"))]
fn spawn_edge_thread(path: PathBuf) -> Result<()> {
    shenron_edge::server::check(path.clone())
        .map_err(|err| miette!("invalid edge config {}: {err:#}", path.display()))?;
    std::thread::Builder::new()
        .name("shenron-edge".to_owned())
        .spawn(move || {
            if let Err(err) = shenron_edge::server::run(path) {
                eprintln!("shenron edge exited: {err:#}");
            }
        })
        .map_err(|err| miette!("failed to spawn shenron-edge thread: {err}"))?;
    Ok(())
}

#[cfg(not(all(unix, feature = "edge")))]
fn spawn_edge_thread(_path: PathBuf) -> Result<()> {
    Err(miette!(
        "--edge-config requires a Unix build compiled with `--features selfhost` (or `--features edge`)"
    ))
}

/// Run the dedicated ultra-fast LLM Data & Server Gateway (`shenron llm-gateway`).
///
/// Zero auth friction on loopback (`127.0.0.1` / `::1`) with exact server scope
/// (`DATABASE_URL`, `REDIS_URL`, HTTP/2 proxy, zero-hop `/api/llm/api`, `/api/llm/server/*`, and `/mcp`).
pub async fn run_llm_gateway(args: LlmGatewayArgs) -> Result<()> {
    init_tracing();
    if !args.listen.ip().is_loopback() && args.token.as_deref().unwrap_or("").trim().is_empty() {
        return Err(miette!(
            "binding shenron llm-gateway on non-loopback {} requires --token or SHENRON_LLM_GATEWAY_TOKEN",
            args.listen
        ));
    }

    shenron_mcp::admin::start_background();
    let mcp_router = shenron_mcp::http::mcp_routes(
        shenron_mcp::ShenronMcp::full(),
        shenron_mcp::access::Access::from_env(),
    );
    let app = shenron_api::llm_gateway_router(shenron_api::Ports::default()).merge(mcp_router);

    let app = require_bearer(app, args.token, "shenron-llm-gateway");

    let listener = tokio::net::TcpListener::bind(args.listen)
        .await
        .map_err(|err| miette!("failed to bind llm-gateway on {}: {err}", args.listen))?;
    let local = listener.local_addr().map_err(|err| miette!("local_addr: {err}"))?;
    eprintln!(
        "shenron llm-gateway: http://{local} (zero-friction PG + Redis + Proxy + Full-Scope Server API + MCP)"
    );
    axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>())
        .with_graceful_shutdown(shutdown_signal())
        .await
        .map_err(|err| miette!("shenron llm-gateway failed: {err}"))?;
    Ok(())
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unified_router_mounts_api_and_mcp_without_route_collision() {
        // Merging shenron_api::router + shenron_mcp::http::mcp_routes must never panic on `/health`.
        let _router_full = build_unified_router(false, true);
        let _router_public = build_unified_router(true, true);
        let _router_api_only = build_unified_router(false, false);
    }
}

/// Guard every route of `app` with a constant-time bearer check when `token` is set (non-empty).
pub(crate) fn require_bearer(
    app: axum::Router,
    token: Option<String>,
    realm: &'static str,
) -> axum::Router {
    use axum::{
        Json,
        extract::Request,
        http::{StatusCode, header},
        middleware::{self, Next},
        response::IntoResponse,
    };

    let Some(expected) = token.map(|t| t.trim().to_owned()).filter(|t| !t.is_empty()) else {
        return app;
    };
    let expected = std::sync::Arc::<str>::from(expected);
    let challenge = format!("Bearer realm=\"{realm}\"");
    app.layer(middleware::from_fn(move |req: Request, next: Next| {
        let expected = std::sync::Arc::clone(&expected);
        let challenge = challenge.clone();
        async move {
            let supplied = shenron_api::auth::extract_token(req.headers());
            if !supplied.is_some_and(|tok| shenron_api::auth::constant_time_eq(tok, &expected)) {
                return (
                    StatusCode::UNAUTHORIZED,
                    [(header::WWW_AUTHENTICATE, challenge)],
                    Json(serde_json::json!({ "ok": false, "error": "unauthorized" })),
                )
                    .into_response();
            }
            next.run(req).await
        }
    }))
}
