// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Local ONNX Runtime dense embeddings powered by `fastembed` 7.8 (`ort` 2.0).
//!
//! Replaces remote-only / stub embeddings with real, self-contained local inference
//! (multilingual E5, BGE, BGE-M3, MiniLM) with automatic Hugging Face model caching.

use std::{
    path::PathBuf,
    sync::{Arc, Mutex},
};

use async_trait::async_trait;
use fastembed::{EmbeddingModel, TextEmbedding, TextInitOptions};

use super::{Embedder, format_query_or_passage, truncate_and_normalize_mrl};
use crate::error::{RagError, Result};

/// Supported local ONNX embedding presets for Shenron RAG.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum LocalEmbeddingPreset {
    /// `intfloat/multilingual-e5-small` (384 dims, ideal default for FR/JA/EN Dragon Ball corpus).
    #[default]
    MultilingualE5Small,
    /// `intfloat/multilingual-e5-base` (768 dims).
    MultilingualE5Base,
    /// `intfloat/multilingual-e5-large` (1024 dims).
    MultilingualE5Large,
    /// `BAAI/bge-small-en-v1.5` (384 dims, fast English).
    BgeSmallEnV15,
    /// `BAAI/bge-m3` (1024 dims, multilingual dense).
    BgeM3,
    /// `sentence-transformers/all-MiniLM-L6-v2` (384 dims, ultra-lightweight).
    AllMiniLmL6V2,
}

impl LocalEmbeddingPreset {
    /// Parse a short CLI or config alias into a preset.
    #[must_use]
    pub fn parse_alias(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "e5-small" | "multilingual-e5-small" | "intfloat/multilingual-e5-small" => {
                Some(Self::MultilingualE5Small)
            },
            "e5-base" | "multilingual-e5-base" | "intfloat/multilingual-e5-base" => {
                Some(Self::MultilingualE5Base)
            },
            "e5-large" | "multilingual-e5-large" | "intfloat/multilingual-e5-large" => {
                Some(Self::MultilingualE5Large)
            },
            "bge-small" | "bge-small-en-v1.5" | "baai/bge-small-en-v1.5" => {
                Some(Self::BgeSmallEnV15)
            },
            "bge-m3" | "baai/bge-m3" => Some(Self::BgeM3),
            "minilm" | "all-minilm-l6-v2" => Some(Self::AllMiniLmL6V2),
            _ => None,
        }
    }

    /// Map preset to upstream `fastembed::EmbeddingModel`.
    #[must_use]
    pub const fn to_fastembed_model(self) -> EmbeddingModel {
        match self {
            Self::MultilingualE5Small => EmbeddingModel::MultilingualE5Small,
            Self::MultilingualE5Base => EmbeddingModel::MultilingualE5Base,
            Self::MultilingualE5Large => EmbeddingModel::MultilingualE5Large,
            Self::BgeSmallEnV15 => EmbeddingModel::BGESmallENV15,
            Self::BgeM3 => EmbeddingModel::BGEM3,
            Self::AllMiniLmL6V2 => EmbeddingModel::AllMiniLML6V2,
        }
    }

    /// Canonical model identifier recorded in `RagStore` metadata.
    #[must_use]
    pub const fn canonical_id(self) -> &'static str {
        match self {
            Self::MultilingualE5Small => "intfloat/multilingual-e5-small",
            Self::MultilingualE5Base => "intfloat/multilingual-e5-base",
            Self::MultilingualE5Large => "intfloat/multilingual-e5-large",
            Self::BgeSmallEnV15 => "BAAI/bge-small-en-v1.5",
            Self::BgeM3 => "BAAI/bge-m3",
            Self::AllMiniLmL6V2 => "sentence-transformers/all-MiniLM-L6-v2",
        }
    }

    /// Native output dimension of this preset before optional Matryoshka truncation.
    #[must_use]
    pub const fn native_dim(self) -> usize {
        match self {
            Self::MultilingualE5Small | Self::BgeSmallEnV15 | Self::AllMiniLmL6V2 => 384,
            Self::MultilingualE5Base => 768,
            Self::MultilingualE5Large | Self::BgeM3 => 1024,
        }
    }
}

/// Resolve the default model cache directory for `fastembed` under `SHENRON_HOME`.
#[must_use]
pub fn default_fastembed_cache_dir() -> PathBuf {
    if let Ok(explicit) = std::env::var("FASTEMBED_CACHE_DIR")
        && !explicit.trim().is_empty()
    {
        return PathBuf::from(explicit.trim());
    }
    if let Ok(home) = std::env::var("SHENRON_HOME")
        && !home.trim().is_empty()
    {
        return PathBuf::from(home.trim()).join("models").join("fastembed");
    }
    dirs::home_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join(".shenron")
        .join("models")
        .join("fastembed")
}

/// Local ONNX dense text embedder backed by `fastembed` 7.8.
pub struct FastEmbedder {
    model_id: String,
    dimension: usize,
    inner: Arc<Mutex<TextEmbedding>>,
}

impl FastEmbedder {
    /// Initialize a local ONNX embedding model (downloads weights on first use into `cache_dir`).
    pub fn try_new(
        preset: LocalEmbeddingPreset,
        cache_dir: Option<PathBuf>,
        mrl_dim: Option<usize>,
    ) -> Result<Self> {
        let cache = cache_dir.unwrap_or_else(default_fastembed_cache_dir);
        std::fs::create_dir_all(&cache)?;
        let options = TextInitOptions::new(preset.to_fastembed_model())
            .with_cache_dir(cache)
            .with_show_download_progress(false);
        let engine = TextEmbedding::try_new(options)
            .map_err(|err| RagError::EmbeddingFailed(format!("fastembed init failed: {err}")))?;
        let native_dim = preset.native_dim();
        let dimension = mrl_dim.map_or(native_dim, |d| d.min(native_dim).max(1));
        Ok(Self {
            model_id: preset.canonical_id().to_owned(),
            dimension,
            inner: Arc::new(Mutex::new(engine)),
        })
    }
}

#[async_trait]
impl Embedder for FastEmbedder {
    fn model_id(&self) -> &str {
        &self.model_id
    }

    fn dimension(&self) -> usize {
        self.dimension
    }

    async fn embed(&self, texts: &[String], is_query: bool) -> Result<Vec<Vec<f32>>> {
        if texts.is_empty() {
            return Ok(Vec::new());
        }
        let formatted: Vec<String> = texts
            .iter()
            .map(|text| format_query_or_passage(&self.model_id, text, is_query))
            .collect();
        let engine = Arc::clone(&self.inner);
        let target_dim = self.dimension;

        let mut vectors = tokio::task::spawn_blocking(move || {
            let mut guard = engine.lock().map_err(|_| {
                RagError::EmbeddingFailed("fastembed mutex poisoned".to_owned())
            })?;
            guard
                .embed(formatted, None)
                .map_err(|err| RagError::EmbeddingFailed(format!("fastembed inference: {err}")))
        })
        .await
        .map_err(|err| RagError::EmbeddingFailed(format!("fastembed task join: {err}")))??;

        for vec in &mut vectors {
            if target_dim < vec.len() {
                truncate_and_normalize_mrl(vec, target_dim);
            } else {
                shenron_rag_core::fusion::l2_normalize(vec);
            }
            if vec.len() != target_dim {
                return Err(RagError::DimensionMismatch {
                    expected: target_dim,
                    found: vec.len(),
                });
            }
        }
        Ok(vectors)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preset_aliases_and_dimensions() {
        assert_eq!(
            LocalEmbeddingPreset::parse_alias("e5-small"),
            Some(LocalEmbeddingPreset::MultilingualE5Small)
        );
        assert_eq!(
            LocalEmbeddingPreset::parse_alias("bge-m3"),
            Some(LocalEmbeddingPreset::BgeM3)
        );
        assert_eq!(LocalEmbeddingPreset::MultilingualE5Small.native_dim(), 384);
        assert_eq!(LocalEmbeddingPreset::BgeM3.native_dim(), 1024);
        assert!(LocalEmbeddingPreset::parse_alias("unknown-model").is_none());
    }
}
