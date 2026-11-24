// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! 2026 Hybrid RAG Retrieval Pipeline:
//! 1. Concurrent SQLite FTS5 BM25 + Dense Vector Search (`tokio::join!`)
//! 2. Weighted Reciprocal Rank Fusion (`shenron_rag_core::fusion::rrf_weighted`)
//! 3. Source-weight & guaranteed-quota promotion (`apply_source_weights`)
//! 4. Cross-Encoder / BM25 Reranking (`Reranker`)
//! 5. Deduplication & grounded `[n]` context formatting

use std::{
    collections::HashMap,
    sync::Arc,
    time::Instant,
};

use serde::{Deserialize, Serialize};
use shenron_rag_core::fusion::{
    QuotaRule, SourceWeight, WeightedCandidate, apply_source_weights, dedup_by_key, rrf_weighted,
};

use crate::{
    Embedder, RagStore, Result, ScoredChunk,
    reranker::{RerankCandidate, Reranker},
};

/// Tuning parameters for a [`HybridRetriever`] search.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HybridSearchConfig {
    /// Final number of chunks returned.
    pub top_k: usize,
    /// Candidate pool size retrieved per channel before fusion.
    pub candidate_pool: usize,
    /// Reciprocal Rank Fusion constant `k` (standard default: 60.0).
    pub rrf_k: f64,
    /// Weight applied to the FTS5 lexical BM25 list during RRF.
    pub lexical_weight: f64,
    /// Weight applied to the dense vector list during RRF.
    pub vector_weight: f64,
    /// Maximum number of fused candidates sent into the cross-encoder reranker.
    pub rerank_top_n: usize,
    /// Optional multiplicative boosts by source path prefix / kind.
    #[serde(skip)]
    pub source_weights: Vec<SourceWeight>,
    /// Optional guaranteed source quotas.
    #[serde(skip)]
    pub quotas: Vec<QuotaRule>,
}

impl Default for HybridSearchConfig {
    fn default() -> Self {
        Self {
            top_k: 8,
            candidate_pool: 40,
            rrf_k: 60.0,
            lexical_weight: 1.0,
            vector_weight: 1.2,
            rerank_top_n: 24,
            source_weights: Vec::new(),
            quotas: Vec::new(),
        }
    }
}

/// Per-stage latency telemetry for observability in CLI, MCP, and Control Plane.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct HybridTimings {
    /// FTS5 lexical query duration in milliseconds.
    pub lexical_ms: u64,
    /// Dense embedding + vector scan duration in milliseconds.
    pub vector_ms: u64,
    /// RRF + source-weight fusion duration in milliseconds.
    pub fusion_ms: u64,
    /// Cross-encoder / BM25 reranking duration in milliseconds.
    pub rerank_ms: u64,
    /// Total end-to-end retrieval duration in milliseconds.
    pub total_ms: u64,
}

/// Structured result of a hybrid RAG search.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HybridSearchResponse {
    /// Original query string.
    pub query: String,
    /// Pipeline execution mode (`"hybrid-rrf-rerank"`, `"hybrid-rrf"`, `"lexical-rerank"`, `"lexical-only"`).
    pub mode: String,
    /// Embedder model identifier when dense vector search ran.
    pub embedder_model: Option<String>,
    /// Reranker model identifier when reranking ran.
    pub reranker_model: Option<String>,
    /// Number of lexical candidates retrieved.
    pub lexical_hits: usize,
    /// Number of dense vector candidates retrieved.
    pub vector_hits: usize,
    /// Final ranked chunks.
    pub results: Vec<ScoredChunk>,
    /// Per-stage latency breakdown.
    pub timings: HybridTimings,
}

impl HybridSearchResponse {
    /// Format the top results into numbered `[n]` grounded prompt blocks within `max_chars`.
    #[must_use]
    pub fn to_grounded_context(&self, max_chars: usize) -> String {
        let mut out = String::new();
        for (idx, item) in self.results.iter().enumerate() {
            let title = item
                .chunk
                .heading
                .as_deref()
                .filter(|h| !h.is_empty())
                .unwrap_or(&item.chunk.path);
            let block = format!(
                "[{}] {} (source: {}, score: {:.4}, channel: {})\n{}\n\n",
                idx + 1,
                title,
                item.chunk.path,
                item.score,
                item.channel,
                item.chunk.content.trim()
            );
            if !out.is_empty() && out.chars().count() + block.chars().count() > max_chars {
                break;
            }
            out.push_str(&block);
        }
        out.trim().to_owned()
    }
}

/// End-to-end 2026 Hybrid RAG Retriever combining SQLite FTS5, Dense Vectors, RRF, and Reranking.
pub struct HybridRetriever {
    store: RagStore,
    embedder: Option<Arc<dyn Embedder>>,
    reranker: Option<Arc<dyn Reranker>>,
}

impl HybridRetriever {
    /// Create a hybrid retriever over `store` with optional dense [`Embedder`] and [`Reranker`].
    #[must_use]
    pub fn new(
        store: RagStore,
        embedder: Option<Arc<dyn Embedder>>,
        reranker: Option<Arc<dyn Reranker>>,
    ) -> Self {
        Self { store, embedder, reranker }
    }

    /// Execute the full hybrid retrieval pipeline for `query`.
    pub async fn search(
        &self,
        query: &str,
        config: &HybridSearchConfig,
    ) -> Result<HybridSearchResponse> {
        let total_started = Instant::now();
        let pool = config.candidate_pool.max(config.top_k).max(1);

        // Stage 1: Concurrent FTS5 lexical BM25 + Dense Vector retrieval
        let lex_fut = async {
            let started = Instant::now();
            let res = self.store.search_lexical(query, pool).await;
            (res, started.elapsed().as_millis() as u64)
        };

        let vec_fut = async {
            let started = Instant::now();
            let Some(embedder) = &self.embedder else {
                return (Ok(Vec::new()), 0_u64);
            };
            let embedding = match embedder.embed_query(query).await {
                Ok(vec) => vec,
                Err(err) => {
                    tracing::warn!(%err, model = embedder.model_id(), "dense query embedding failed; continuing with lexical channel");
                    return (Ok(Vec::new()), started.elapsed().as_millis() as u64);
                },
            };
            let hits = self.store.search_vector(&embedding, embedder.model_id(), pool).await;
            (hits, started.elapsed().as_millis() as u64)
        };

        let ((lex_res, lexical_ms), (vec_res, vector_ms)) = tokio::join!(lex_fut, vec_fut);
        let lexical_chunks = lex_res?;
        let vector_chunks = vec_res?;
        let lexical_hits = lexical_chunks.len();
        let vector_hits = vector_chunks.len();

        // Stage 2: Weighted Reciprocal Rank Fusion + Deduplication + Source Weights/Quotas
        let fusion_started = Instant::now();
        let mut by_id: HashMap<i64, ScoredChunk> = HashMap::new();
        let mut lex_ids = Vec::with_capacity(lexical_chunks.len());
        for item in lexical_chunks {
            lex_ids.push(item.chunk.id);
            by_id.entry(item.chunk.id).or_insert(item);
        }
        let mut vec_ids = Vec::with_capacity(vector_chunks.len());
        for item in vector_chunks {
            vec_ids.push(item.chunk.id);
            by_id.entry(item.chunk.id).or_insert(item);
        }

        let fused = if !vec_ids.is_empty() && !lex_ids.is_empty() {
            rrf_weighted(
                &[
                    (lex_ids.as_slice(), config.lexical_weight),
                    (vec_ids.as_slice(), config.vector_weight),
                ],
                config.rrf_k,
            )
        } else if !vec_ids.is_empty() {
            rrf_weighted(&[(vec_ids.as_slice(), config.vector_weight)], config.rrf_k)
        } else {
            rrf_weighted(&[(lex_ids.as_slice(), config.lexical_weight)], config.rrf_k)
        };

        let channel_label = if vector_hits > 0 && lexical_hits > 0 {
            "hybrid-rrf"
        } else if vector_hits > 0 {
            "vector"
        } else {
            "lexical"
        };

        let mut fused_chunks: Vec<ScoredChunk> = fused
            .into_iter()
            .filter_map(|(id, score)| {
                by_id.get(&id).cloned().map(|mut item| {
                    item.score = score;
                    item.channel = channel_label.to_owned();
                    item
                })
            })
            .collect();

        // Deduplicate identical chunk bodies while keeping highest-ranked copy.
        fused_chunks = dedup_by_key(fused_chunks, |c| c.chunk.id);

        if !config.source_weights.is_empty() || !config.quotas.is_empty() {
            let weighted_inputs: Vec<WeightedCandidate<i64>> = fused_chunks
                .iter()
                .map(|c| WeightedCandidate {
                    id: c.chunk.id,
                    source_id: Some(c.chunk.path.clone()),
                    kind: c.chunk.symbol.clone(),
                    score: c.score,
                })
                .collect();
            let promoted = apply_source_weights(
                weighted_inputs,
                &config.source_weights,
                config.quotas.first(),
                &[],
                config.rerank_top_n.max(config.top_k),
            );
            let map: HashMap<i64, ScoredChunk> =
                fused_chunks.into_iter().map(|c| (c.chunk.id, c)).collect();
            fused_chunks = promoted
                .into_iter()
                .filter_map(|cand| {
                    map.get(&cand.id).cloned().map(|mut item| {
                        item.score = cand.score;
                        item
                    })
                })
                .collect();
        }
        let fusion_ms = fusion_started.elapsed().as_millis() as u64;

        // Stage 3: Cross-Encoder / BM25 Reranking
        let rerank_started = Instant::now();
        let mut reranker_model = None;
        let final_results = if let Some(reranker) = &self.reranker
            && !fused_chunks.is_empty()
        {
            let slice_len = fused_chunks.len().min(config.rerank_top_n.max(config.top_k));
            let candidates: Vec<RerankCandidate> = fused_chunks[..slice_len]
                .iter()
                .map(|c| RerankCandidate {
                    id: c.chunk.id.to_string(),
                    text: c.chunk.content.clone(),
                })
                .collect();
            match reranker.rerank(query, &candidates, config.top_k).await {
                Ok(ranked) if !ranked.is_empty() => {
                    reranker_model = Some(reranker.model_id().to_owned());
                    ranked
                        .into_iter()
                        .filter_map(|item| {
                            fused_chunks.get(item.original_index).cloned().map(|mut chunk| {
                                chunk.score = f64::from(item.score);
                                chunk.channel = format!("{channel_label}+rerank");
                                chunk
                            })
                        })
                        .collect()
                },
                Ok(_) => fused_chunks.into_iter().take(config.top_k).collect(),
                Err(err) => {
                    tracing::warn!(%err, model = reranker.model_id(), "reranker failed; returning RRF order");
                    fused_chunks.into_iter().take(config.top_k).collect()
                },
            }
        } else {
            fused_chunks.into_iter().take(config.top_k).collect()
        };
        let rerank_ms = rerank_started.elapsed().as_millis() as u64;

        let mode = match (vector_hits > 0, reranker_model.is_some()) {
            (true, true) => "hybrid-rrf-rerank",
            (true, false) => "hybrid-rrf",
            (false, true) => "lexical-rerank",
            (false, false) => "lexical-only",
        }
        .to_owned();

        Ok(HybridSearchResponse {
            query: query.to_owned(),
            mode,
            embedder_model: self.embedder.as_ref().map(|e| e.model_id().to_owned()),
            reranker_model,
            lexical_hits,
            vector_hits,
            results: final_results,
            timings: HybridTimings {
                lexical_ms,
                vector_ms,
                fusion_ms,
                rerank_ms,
                total_ms: total_started.elapsed().as_millis() as u64,
            },
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{StubEmbedder, reranker::Bm25Reranker};

    #[tokio::test]
    async fn hybrid_retriever_fuses_lexical_vector_and_rerank() {
        let store = RagStore::open_in_memory().expect("open in memory");
        let embedder = Arc::new(StubEmbedder::new());

        let d1 = store
            .upsert_doc("wiki/goku.md", "h1", Some("Son Goku"), Some("markdown"), 0, 100)
            .await
            .unwrap();
        let c1 = store
            .insert_chunk(
                d1,
                0,
                Some("Kamehameha"),
                None,
                "Son Goku maîtrise le Kamehameha enseigné par Tortue Géniale et atteint le Super Saiyan sur Namek.",
                1,
                3,
                20,
            )
            .await
            .unwrap();

        let d2 = store
            .upsert_doc("wiki/vegeta.md", "h2", Some("Vegeta"), Some("markdown"), 0, 100)
            .await
            .unwrap();
        let c2 = store
            .insert_chunk(
                d2,
                0,
                Some("Final Flash"),
                None,
                "Vegeta est le prince des Saiyans et développe le Canon Garric puis le Final Flash contre Cell.",
                1,
                3,
                20,
            )
            .await
            .unwrap();

        let vecs = embedder
            .embed_batch(&[
                "Son Goku maîtrise le Kamehameha et le Super Saiyan sur Namek.".to_owned(),
                "Vegeta prince des Saiyans Final Flash contre Cell.".to_owned(),
            ])
            .await
            .unwrap();
        store
            .insert_vectors(embedder.model_id(), &[(c1, vecs[0].clone()), (c2, vecs[1].clone())])
            .await
            .unwrap();

        let retriever = HybridRetriever::new(
            store,
            Some(embedder),
            Some(Arc::new(Bm25Reranker)),
        );
        let resp = retriever
            .search("Kamehameha Super Saiyan Namek", &HybridSearchConfig::default())
            .await
            .expect("hybrid search");
        assert_eq!(resp.mode, "hybrid-rrf-rerank");
        assert!(!resp.results.is_empty());
        assert_eq!(resp.results[0].chunk.path, "wiki/goku.md");
        assert!(resp.to_grounded_context(2000).contains("[1] Kamehameha"));
    }
}
