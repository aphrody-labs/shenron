// SPDX-License-Identifier: Apache-2.0
#![forbid(unsafe_code)]
//! Shenron Dragon Ball knowledge.
//!
//! - [`dragonball`]: corpus paths, the offline in-memory index, the single-bot
//!   persona and the grounded local answer behind the `dragonball.*` MCP tools,
//!   the studio and the C ABI.
//! - [`corpus`]: the Shenron corpus format and its ingestion into the SQLite RAG [`store`]
//!   (FTS5 lexical index plus optional dense vectors from an [`embedder`]).

pub mod ai_client;
pub mod ai_env;
pub mod corpus;
pub mod dragonball;
pub mod embedder;
pub mod error;
pub mod hybrid;
pub mod jev;
pub mod reranker;
pub mod store;

pub use ai_client::{AiClient, AiConfig, AiMessage, AiProvider, AiRequest, AiResponse};
pub use corpus::{
    ShenronCorpusDoc, ShenronIngestOptions, ShenronIngestStats, ingest_shenron_docs,
    load_shenron_corpus,
};
pub use dragonball::{LocalCorpus, LocalHit, LocalSearchOptions};
pub use embedder::{Embedder, OpenAiCompatEmbedder, StubEmbedder};
#[cfg(feature = "local-ml")]
pub use embedder::{FastEmbedder, LocalEmbeddingPreset};
pub use error::{RagError, Result};
pub use hybrid::{HybridRetriever, HybridSearchConfig, HybridSearchResponse, HybridTimings};
pub use reranker::{Bm25Reranker, RerankCandidate, RerankedItem, Reranker};
#[cfg(feature = "local-ml")]
pub use reranker::{FastReranker, LocalRerankerPreset};
pub use store::{ChunkRecord, DocRecord, RagStats, RagStore, ScoredChunk};
