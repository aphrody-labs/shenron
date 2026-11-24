// SPDX-License-Identifier: Apache-2.0
//! Native PyO3 Python extension (`import shenron_py`) for Shenron's Rust core:
//! - RAG Markdown chunking (`shenron-rag-core`)
//! - Offline Dragon Ball canon corpus search (`shenron-rag`)
//! - System 1 Jev typed decisions, passage reranking & confidence validation (`shenron-jev`)
//!
//! All blocking Rust/Tokio work releases the Python GIL via `py.detach(...)`.

#![forbid(unsafe_code)]

use std::sync::OnceLock;

use pyo3::exceptions::{PyRuntimeError, PyValueError};
use pyo3::prelude::*;

fn runtime() -> &'static tokio::runtime::Runtime {
    static RT: OnceLock<tokio::runtime::Runtime> = OnceLock::new();
    RT.get_or_init(|| {
        tokio::runtime::Builder::new_multi_thread()
            .enable_all()
            .thread_stack_size(4 * 1024 * 1024)
            .build()
            .expect("shenron-py: failed to initialize tokio runtime")
    })
}

/// Return the Shenron native ABI revision shared with `shenron-ffi`.
#[pyfunction]
fn abi_version() -> u32 {
    6
}

/// Return build identity JSON for the PyO3 extension.
#[pyfunction]
fn build_info_json() -> String {
    serde_json::json!({
        "bridge": "pyo3",
        "crate": env!("CARGO_PKG_NAME"),
        "version": env!("CARGO_PKG_VERSION"),
        "abi": 6,
    })
    .to_string()
}

/// Chunk Markdown text using Rust `shenron-rag-core` and return a JSON array of chunks.
#[pyfunction]
#[pyo3(signature = (markdown, max_chars=1200, overlap_pct=0.15))]
fn rag_chunk_json(py: Python<'_>, markdown: &str, max_chars: usize, overlap_pct: f32) -> PyResult<String> {
    let md = markdown.to_owned();
    let result = py.detach(move || {
        use shenron_rag_core::Chunker;
        let mut options = shenron_rag_core::ChunkOptions::shenron_parity();
        options.max_chars = max_chars.max(1);
        options.overlap_pct = overlap_pct.clamp(0.0, 1.0);
        let chunks: Vec<serde_json::Value> = shenron_rag_core::MarkdownChunker
            .chunk("input.md", &md, &options)
            .into_iter()
            .map(|c| {
                serde_json::json!({
                    "content": c.text,
                    "section": c.symbol.unwrap_or_default(),
                    "startLine": c.start_line,
                    "endLine": c.end_line,
                })
            })
            .collect();
        serde_json::to_string(&chunks).map_err(|e| e.to_string())
    });
    result.map_err(PyRuntimeError::new_err)
}

/// Search the offline embedded Dragon Ball canon corpus in Rust and return JSON hits.
#[pyfunction]
#[pyo3(signature = (query, limit=8, kind=None))]
fn local_search_json(
    py: Python<'_>,
    query: &str,
    limit: usize,
    kind: Option<&str>,
) -> PyResult<String> {
    let q = query.to_owned();
    let k = kind.map(str::to_owned);
    let result = py.detach(move || {
        let corpus = shenron_rag::LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
        let opts = shenron_rag::LocalSearchOptions {
            limit: Some(limit),
            lang: None,
            entity: None,
            kind: k,
        };
        let value = corpus.search_json(&q, &opts);
        serde_json::to_string(&value).map_err(|e| e.to_string())
    });
    result.map_err(PyRuntimeError::new_err)
}

/// Run a typed System 1 Jev decision through Rust `shenron_rag::jev::decide` (GIL released).
#[pyfunction]
fn jev_decide_json(py: Python<'_>, request_json: &str) -> PyResult<String> {
    let raw = request_json.to_owned();
    let result = py.detach(move || -> Result<String, String> {
        let req: shenron_rag::jev::DecideRequest =
            serde_json::from_str(&raw).map_err(|e| format!("invalid DecideRequest JSON: {e}"))?;
        let router = shenron_rag::jev::configured_router()
            .map_err(|e| shenron_rag::jev::client_error(&e).to_owned())?;
        let outcome = runtime()
            .block_on(shenron_rag::jev::decide(&router, &req))
            .map_err(|e| shenron_rag::jev::client_error(&e).to_owned())?;
        serde_json::to_string(&outcome).map_err(|e| e.to_string())
    });
    result.map_err(PyRuntimeError::new_err)
}

/// Rerank & injection-filter public passages through Rust `shenron_rag::jev::rerank` (GIL released).
#[pyfunction]
fn jev_rerank_json(py: Python<'_>, request_json: &str) -> PyResult<String> {
    let raw = request_json.to_owned();
    let result = py.detach(move || -> Result<String, String> {
        let req: shenron_rag::jev::RerankRequest =
            serde_json::from_str(&raw).map_err(|e| format!("invalid RerankRequest JSON: {e}"))?;
        let router = shenron_rag::jev::configured_router()
            .map_err(|e| shenron_rag::jev::client_error(&e).to_owned())?;
        let outcome = runtime()
            .block_on(shenron_rag::jev::rerank(&router, &req))
            .map_err(|e| shenron_rag::jev::client_error(&e).to_owned())?;
        serde_json::to_string(&outcome).map_err(|e| e.to_string())
    });
    result.map_err(PyRuntimeError::new_err)
}

/// Validate a Jev Request + Response pair in-process and return confidence-gated selections JSON.
#[pyfunction]
#[pyo3(signature = (request_json, response_json, minimum_confidence=0.8))]
fn jev_confident_choices_json(
    request_json: &str,
    response_json: &str,
    minimum_confidence: f64,
) -> PyResult<String> {
    let request: shenron_jev::Request = serde_json::from_str(request_json)
        .map_err(|e| PyValueError::new_err(format!("invalid Jev Request: {e}")))?;
    let response: shenron_jev::Response = serde_json::from_str(response_json)
        .map_err(|e| PyValueError::new_err(format!("invalid Jev Response: {e}")))?;
    let selections = shenron_jev::confident_choices(&request, &response, minimum_confidence)
        .map_err(|e| PyValueError::new_err(e.to_string()))?;
    serde_json::to_string(&selections).map_err(|e| PyRuntimeError::new_err(e.to_string()))
}

#[pymodule]
fn shenron_py(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(abi_version, m)?)?;
    m.add_function(wrap_pyfunction!(build_info_json, m)?)?;
    m.add_function(wrap_pyfunction!(rag_chunk_json, m)?)?;
    m.add_function(wrap_pyfunction!(local_search_json, m)?)?;
    m.add_function(wrap_pyfunction!(jev_decide_json, m)?)?;
    m.add_function(wrap_pyfunction!(jev_rerank_json, m)?)?;
    m.add_function(wrap_pyfunction!(jev_confident_choices_json, m)?)?;
    Ok(())
}
