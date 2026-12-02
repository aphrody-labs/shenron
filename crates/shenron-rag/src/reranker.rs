// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Cross-Encoder and BM25 reranking for Shenron Hybrid RAG.
//!
//! - `FastReranker` (`feature = "local-ml"`): local ONNX cross-encoder reranking via
//!   `fastembed` 7.8 (`BGERerankerV2M3`, `BGERerankerBase`, `JINARerankerV2BaseMultilingual`).
//! - `Bm25Reranker`: zero-dependency pure-Rust Okapi BM25 fallback via `bm25` 2.3.

use async_trait::async_trait;
use bm25::{Language as Bm25Language, SearchEngineBuilder};
use serde::{Deserialize, Serialize};

use crate::error::Result;

/// A candidate document passed into a [`Reranker`].
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RerankCandidate {
    /// Stable identifier (chunk ID, document ID, etc.).
    pub id: String,
    /// Document text to score against the query.
    pub text: String,
}

/// A reranked candidate with its relevance score and original index.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RerankedItem {
    /// Stable identifier copied from [`RerankCandidate::id`].
    pub id: String,
    /// Original 0-based index in the input candidate slice.
    pub original_index: usize,
    /// Relevance score (higher is more relevant).
    pub score: f32,
}

/// Async reranking abstraction for RAG pipelines.
#[async_trait]
pub trait Reranker: Send + Sync {
    /// Identifier of the reranker backend/model.
    fn model_id(&self) -> &str;

    /// Score and reorder `candidates` for `query`, keeping up to `top_k`.
    async fn rerank(
        &self,
        query: &str,
        candidates: &[RerankCandidate],
        top_k: usize,
    ) -> Result<Vec<RerankedItem>>;
}

/// Pure-Rust zero-dependency Okapi BM25 reranker (`bm25` 2.3).
#[derive(Debug, Clone, Copy, Default)]
pub struct Bm25Reranker;

#[async_trait]
impl Reranker for Bm25Reranker {
    fn model_id(&self) -> &str {
        "bm25-okapi-2.3"
    }

    async fn rerank(
        &self,
        query: &str,
        candidates: &[RerankCandidate],
        top_k: usize,
    ) -> Result<Vec<RerankedItem>> {
        if candidates.is_empty() || top_k == 0 {
            return Ok(Vec::new());
        }
        let docs: Vec<bm25::Document<u32>> = candidates
            .iter()
            .enumerate()
            .map(|(idx, c)| bm25::Document::new(idx as u32, c.text.clone()))
            .collect();
        let engine = SearchEngineBuilder::<u32>::with_documents(Bm25Language::French, docs).build();
        let results = engine.search(query, top_k.min(candidates.len()));

        let mut ranked = Vec::with_capacity(results.len());
        let mut seen = vec![false; candidates.len()];
        for hit in results {
            let idx = hit.document.id as usize;
            if let Some(cand) = candidates.get(idx) {
                seen[idx] = true;
                ranked.push(RerankedItem {
                    id: cand.id.clone(),
                    original_index: idx,
                    score: hit.score,
                });
            }
        }
        // Preserve un-matched tail candidates with score 0 if caller requested more hits than lexical matches.
        if ranked.len() < top_k.min(candidates.len()) {
            for (idx, cand) in candidates.iter().enumerate() {
                if !seen[idx] {
                    ranked.push(RerankedItem {
                        id: cand.id.clone(),
                        original_index: idx,
                        score: 0.0,
                    });
                    if ranked.len() >= top_k {
                        break;
                    }
                }
            }
        }
        Ok(ranked)
    }
}

/// Supported local ONNX Cross-Encoder reranker presets (`fastembed` 7.8).
#[cfg(feature = "local-ml")]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum LocalRerankerPreset {
    /// `rozgo/bge-reranker-v2-m3` — multilingual FR/JA/EN cross-encoder (default).
    #[default]
    BgeRerankerV2M3,
    /// `BAAI/bge-reranker-base` — fast EN/ZH cross-encoder.
    BgeRerankerBase,
    /// `jinaai/jina-reranker-v2-base-multilingual` — multilingual cross-encoder.
    JinaRerankerV2Multilingual,
}

#[cfg(feature = "local-ml")]
impl LocalRerankerPreset {
    /// Parse a CLI/config alias into a reranker preset.
    #[must_use]
    pub fn parse_alias(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "bge-v2-m3" | "bge-reranker-v2-m3" | "rozgo/bge-reranker-v2-m3" => {
                Some(Self::BgeRerankerV2M3)
            },
            "bge-base" | "bge-reranker-base" | "baai/bge-reranker-base" => {
                Some(Self::BgeRerankerBase)
            },
            "jina-v2" | "jina-reranker-v2" | "jinaai/jina-reranker-v2-base-multilingual" => {
                Some(Self::JinaRerankerV2Multilingual)
            },
            _ => None,
        }
    }

    /// Map preset to upstream `fastembed::RerankerModel`.
    #[must_use]
    pub const fn to_fastembed_model(self) -> fastembed::RerankerModel {
        match self {
            Self::BgeRerankerV2M3 => fastembed::RerankerModel::BGERerankerV2M3,
            Self::BgeRerankerBase => fastembed::RerankerModel::BGERerankerBase,
            Self::JinaRerankerV2Multilingual => {
                fastembed::RerankerModel::JINARerankerV2BaseMultilingual
            },
        }
    }

    /// Canonical Hugging Face model identifier.
    #[must_use]
    pub const fn canonical_id(self) -> &'static str {
        match self {
            Self::BgeRerankerV2M3 => "rozgo/bge-reranker-v2-m3",
            Self::BgeRerankerBase => "BAAI/bge-reranker-base",
            Self::JinaRerankerV2Multilingual => "jinaai/jina-reranker-v2-base-multilingual",
        }
    }
}

/// Local ONNX Cross-Encoder reranker backed by `fastembed` 7.8.
#[cfg(feature = "local-ml")]
pub struct FastReranker {
    model_id: String,
    inner: std::sync::Arc<std::sync::Mutex<fastembed::TextRerank>>,
}

#[cfg(feature = "local-ml")]
impl FastReranker {
    /// Initialize a local ONNX Cross-Encoder reranker (auto-downloads into cache dir).
    pub fn try_new(
        preset: LocalRerankerPreset,
        cache_dir: Option<std::path::PathBuf>,
    ) -> Result<Self> {
        let cache = cache_dir.unwrap_or_else(crate::embedder::local::default_fastembed_cache_dir);
        std::fs::create_dir_all(&cache)?;
        let options = fastembed::RerankInitOptions::new(preset.to_fastembed_model())
            .with_cache_dir(cache)
            .with_show_download_progress(false);
        let engine = fastembed::TextRerank::try_new(options).map_err(|err| {
            crate::error::RagError::RerankFailed(format!("fastembed rerank init: {err}"))
        })?;
        Ok(Self {
            model_id: preset.canonical_id().to_owned(),
            inner: std::sync::Arc::new(std::sync::Mutex::new(engine)),
        })
    }
}

#[cfg(feature = "local-ml")]
#[async_trait]
impl Reranker for FastReranker {
    fn model_id(&self) -> &str {
        &self.model_id
    }

    async fn rerank(
        &self,
        query: &str,
        candidates: &[RerankCandidate],
        top_k: usize,
    ) -> Result<Vec<RerankedItem>> {
        if candidates.is_empty() || top_k == 0 {
            return Ok(Vec::new());
        }
        let query_owned = query.to_owned();
        let docs: Vec<String> = candidates.iter().map(|c| c.text.clone()).collect();
        let ids: Vec<String> = candidates.iter().map(|c| c.id.clone()).collect();
        let engine = std::sync::Arc::clone(&self.inner);

        let scored = tokio::task::spawn_blocking(move || {
            let mut guard = engine.lock().map_err(|_| {
                crate::error::RagError::RerankFailed("fastembed reranker mutex poisoned".to_owned())
            })?;
            guard.rerank(query_owned, docs, false, None).map_err(|err| {
                crate::error::RagError::RerankFailed(format!("fastembed rerank inference: {err}"))
            })
        })
        .await
        .map_err(|err| {
            crate::error::RagError::RerankFailed(format!("fastembed rerank task join: {err}"))
        })??;

        let mut ranked: Vec<RerankedItem> = scored
            .into_iter()
            .filter_map(|item| {
                ids.get(item.index).map(|id| RerankedItem {
                    id: id.clone(),
                    original_index: item.index,
                    score: item.score,
                })
            })
            .collect();
        ranked.sort_by(|a, b| b.score.total_cmp(&a.score));
        ranked.truncate(top_k);
        Ok(ranked)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn bm25_reranker_promotes_exact_dragon_ball_match() {
        let reranker = Bm25Reranker;
        let candidates = vec![
            RerankCandidate {
                id: "1".into(),
                text: "Recette de cuisine pour faire des nouilles".into(),
            },
            RerankCandidate {
                id: "2".into(),
                text: "Son Goku transforme en Super Saiyan sur la planète Namek face à Freezer"
                    .into(),
            },
            RerankCandidate {
                id: "3".into(),
                text: "Piccolo entraîne Son Gohan avant l'arrivée des Saiyans".into(),
            },
        ];
        let ranked = reranker
            .rerank("Super Saiyan Namek Freezer", &candidates, 2)
            .await
            .expect("bm25 rerank");
        assert_eq!(ranked.len(), 2);
        assert_eq!(ranked[0].id, "2");
        assert!(ranked[0].score > 0.0);
    }
}
