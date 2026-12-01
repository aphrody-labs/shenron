// SPDX-License-Identifier: Apache-2.0
#![forbid(unsafe_code)]
//! The unified self-hostable `shenron` command and its library surface.
//!
//! - `shenron serve|api|mcp|edge`: all-in-one self-hostable HTTP API, Streamable HTTP/stdio MCP
//!   server, and optional Pingora TLS/ACME reverse proxy in one binary.
//! - `shenron doctor|status|rag|train|ocr|web|infra|persona|auth`: the Shenron
//!   bridge ([`shenron_cmd`]): health, RAG, training, databooks OCR bridge.
//! - `shenron dbfr …`: the Dragon Ball FR databooks API (`ocr_dbfr`).
//! - `shenron manga …`: Koharu-backed manga detection, cleanup and PSD export.
//! - `shenron chat|models|conversations|memory`: the shared desktop chat HTTP API.
//!
//! [`run_async`] is the single dispatcher shared by the binary, the C ABI
//! (`shenron-ffi`) and in-process hosts.

use std::ffi::OsString;

use clap::{Parser, Subcommand};

pub mod bump_cmd;
mod chat;
pub mod config;
#[cfg(feature = "serve")]
pub mod dashboard;
pub mod deploy_cmd;
mod host;
mod jev;
mod manga_cmd;
#[cfg(feature = "koharu")]
mod manga_settings_cmd;
#[cfg(feature = "ocr")]
mod ocr_dbfr;
#[cfg(feature = "ocr")]
mod ocr_shenron;
pub mod ops_cmd;
mod output;
mod panels_cmd;
pub mod queue_cmd;
pub mod re_cmd;
mod render;
#[cfg(feature = "serve")]
pub mod serve_cmd;
pub mod shenron_cmd;

/// Shenron (dragonballfr.com): unified self-hostable Dragon Ball server, MCP, databooks and manga tooling.
#[derive(Debug, Parser)]
#[command(name = "shenron", version, about, propagate_version = true)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// Run the unified self-hostable Shenron server (HTTP API + MCP + optional Pingora edge).
    #[cfg(feature = "serve")]
    Serve(serve_cmd::ServeArgs),
    /// Run the embedded Rust HTTP API server (`shenron-api`).
    #[cfg(feature = "serve")]
    Api(serve_cmd::ApiArgs),
    /// Run the embedded MCP server over stdio or Streamable HTTP (`shenron-mcp`).
    #[cfg(feature = "serve")]
    Mcp(serve_cmd::McpArgs),
    /// Run or validate the embedded Pingora reverse proxy (`shenron-edge`).
    #[cfg(feature = "serve")]
    Edge(serve_cmd::EdgeArgs),
    /// Reproducible, automated operations: PostgreSQL/SQLite backups, Drizzle migrations, live verification.
    Ops {
        #[command(subcommand)]
        action: ops_cmd::OpsAction,
    },
    /// Full-Rust infrastructure and deployment engine (check, plan, build, ship, rollback, status, install-garage).
    Deploy {
        #[command(subcommand)]
        action: deploy_cmd::DeployAction,
    },
    /// Automatic SemVer bump & synchronization across `package.json`, `Cargo.toml`, and `crates/shenron-site`.
    Bump(bump_cmd::BumpArgs),
    /// Persistent SQLite parallel job queue & worker pool (auto-deploy, builds, bumps, ops).
    Queue {
        #[command(subcommand)]
        action: queue_cmd::QueueAction,
    },
    /// Isolated Control Plane Dashboard (Web UI + HTTP API + Parallel Queue + Skills Registry + MCP).
    #[cfg(feature = "serve")]
    Dashboard(dashboard::DashboardArgs),
    /// Ultra-fast zero-friction LLM Data & Server Gateway (PostgreSQL + Redis + Proxy + Full-Scope API + MCP).
    #[cfg(feature = "serve")]
    LlmGateway(serve_cmd::LlmGatewayArgs),
    /// Typed decisions and public source reranking through Bun Jev.
    Jev {
        #[command(subcommand)]
        action: jev::JevAction,
    },
    /// Chat with Shenron using the same sources, tools and memory as the desktop.
    Chat(chat::ChatArgs),
    /// List the server's selectable chat models.
    Models(chat::Connection),
    /// Browse the authenticated owner's persisted conversations.
    Conversations {
        #[command(subcommand)]
        action: chat::ConversationAction,
    },
    /// Browse the authenticated owner's persistent chat memory.
    Memory {
        #[command(subcommand)]
        action: chat::MemoryAction,
    },
    #[command(flatten)]
    Shenron(shenron_cmd::ShenronAction),
    /// Dragon Ball FR databooks API: list, progress, plates, transcriptions and deposits.
    #[cfg(feature = "ocr")]
    Dbfr {
        #[command(subcommand)]
        action: ocr_dbfr::DbfrAction,
    },
    /// Manga panels: detect every panel of a page and export each as PNG, SVG and GIF.
    Panels(panels_cmd::PanelsArgs),
    /// Manga pages: detection, cleanup, scanlation and layered PSD export.
    Manga {
        #[command(subcommand)]
        action: manga_cmd::MangaAction,
    },
    /// Dragon Ball reverse-engineering tools (CRIWARE `.cpk` and Unreal `.pak` archive inspection).
    Re {
        #[command(subcommand)]
        action: re_cmd::ReAction,
    },
}

/// Parse `argv` (program name first) and run the command; returns the process exit code.
pub async fn run_async<I, T>(argv: I) -> i32
where
    I: IntoIterator<Item = T>,
    T: Into<OsString> + Clone,
{
    let cli = match Cli::try_parse_from(argv) {
        Ok(cli) => cli,
        Err(error) => {
            let code = error.exit_code();
            // `--help` and `--version` are successful parses printed on stdout.
            error.print().ok();
            return code;
        },
    };
    let outcome = match cli.command {
        #[cfg(feature = "serve")]
        Command::Serve(args) => serve_cmd::run_serve(args).await,
        #[cfg(feature = "serve")]
        Command::Api(args) => serve_cmd::run_api(args).await,
        #[cfg(feature = "serve")]
        Command::Mcp(args) => serve_cmd::run_mcp(args).await,
        #[cfg(feature = "serve")]
        Command::Edge(args) => serve_cmd::run_edge(args),
        Command::Ops { action } => ops_cmd::run(action).await,
        Command::Deploy { action } => deploy_cmd::run(action).await,
        Command::Bump(args) => bump_cmd::run(args),
        Command::Queue { action } => queue_cmd::run(action).await,
        #[cfg(feature = "serve")]
        Command::Dashboard(args) => dashboard::run(args).await,
        #[cfg(feature = "serve")]
        Command::LlmGateway(args) => serve_cmd::run_llm_gateway(args).await,
        Command::Jev { action } => jev::run(action).await,
        Command::Chat(args) => chat::run(args).await,
        Command::Models(connection) => connection.report("/api/v1/models", &[]).await,
        Command::Conversations { action } => chat::conversations(action).await,
        Command::Memory { action } => chat::memory(action).await,
        Command::Shenron(action) => shenron_cmd::run(action).await,
        #[cfg(feature = "ocr")]
        Command::Dbfr { action } => ocr_dbfr::run(action).await,
        Command::Panels(args) => panels_cmd::run(args).await,
        Command::Manga { action } => manga_cmd::run(action).await,
        Command::Re { action } => re_cmd::run(action),
    };
    match outcome {
        Ok(()) => 0,
        Err(report) => {
            eprintln!("{report:?}");
            1
        },
    }
}

/// Install the process-wide TLS provider used by every HTTP client of the command.
pub fn install_tls_provider() {
    rustls::crypto::ring::default_provider().install_default().ok();
}
