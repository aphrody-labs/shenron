// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Real headless Shenron Studio Engine:
//! - Live BM25 Dragon Ball corpus (`shenron_rag::LocalCorpus`)
//! - Live SQLite OCR corpus stats (`shenron_ocr_core::OcrStore`)
//! - Real manga page loading & panel (koma) segmentation (`shenron_panels::segment_panels`)
//! - Serializable `StudioSnapshot` shared by GPUI desktop and Control Plane HTTP/Web.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use shenron_ocr_core::{OcrStore, StoreStats};
use shenron_panels::{PanelRect, SegmentOptions, segment_panels};
use shenron_rag::{LocalCorpus, LocalHit, LocalSearchOptions};

/// Active manga or databook page loaded inside Shenron Studio.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoadedStudioPage {
    /// Source file path or label.
    pub label: String,
    /// Image width in pixels.
    pub width: u32,
    /// Image height in pixels.
    pub height: u32,
    /// Detected manga panels (`koma`) in Japanese RTL reading order (`[x, y, w, h]`).
    pub panels: Vec<[f32; 4]>,
}

/// Complete live telemetry & workspace snapshot for Shenron Studio.
#[derive(Debug, Clone, Serialize)]
pub struct StudioSnapshot {
    /// Number of documents indexed in the local BM25 Dragon Ball corpus.
    pub corpus_docs: usize,
    /// SQLite OCR store statistics (if opened).
    pub ocr_stats: Option<StoreStats>,
    /// Last query executed in Studio search.
    pub last_query: Option<String>,
    /// Ranked BM25 hits for `last_query`.
    pub hits: Vec<LocalHit>,
    /// Active loaded manga/databook page with segmented panels.
    pub active_page: Option<LoadedStudioPage>,
    /// Active 2026 Rust ML/OCR/RAG stack identifiers.
    pub stack: Vec<String>,
}

/// Stateful, headless Rust Studio engine driving both GPUI Kit and HTTP/Control Plane.
pub struct StudioEngine {
    corpus: LocalCorpus,
    ocr_db_path: Option<PathBuf>,
    last_query: Option<String>,
    hits: Vec<LocalHit>,
    active_page: Option<LoadedStudioPage>,
}

impl StudioEngine {
    /// Boot the Studio engine from the current environment (`SHENRON_HOME`, corpus, OCR SQLite).
    #[must_use]
    pub fn boot(ocr_db_path: Option<PathBuf>) -> Self {
        let corpus = LocalCorpus::load_with(&shenron_rag::dragonball::process_env);
        Self { corpus, ocr_db_path, last_query: None, hits: Vec::new(), active_page: None }
    }

    /// Boot from an explicit corpus (deterministic tests and offline workspaces).
    #[must_use]
    pub fn from_corpus(corpus: LocalCorpus, ocr_db_path: Option<PathBuf>) -> Self {
        Self { corpus, ocr_db_path, last_query: None, hits: Vec::new(), active_page: None }
    }

    /// Execute a real BM25 search over the loaded Dragon Ball corpus and store the hits.
    pub fn search(&mut self, query: &str, limit: usize) -> &[LocalHit] {
        self.last_query = Some(query.to_owned());
        self.hits = self.corpus.search(
            query,
            &LocalSearchOptions { limit: Some(limit.max(1)), ..Default::default() },
        );
        &self.hits
    }

    /// Load an encoded PNG/JPEG/WebP manga page from bytes and run real panel (`koma`) segmentation.
    pub fn load_page_bytes(
        &mut self,
        label: impl Into<String>,
        bytes: &[u8],
    ) -> Result<&LoadedStudioPage, image::ImageError> {
        let rgba = image::load_from_memory(bytes)?.to_rgba8();
        let (width, height) = rgba.dimensions();
        let rects: Vec<PanelRect> = segment_panels(
            rgba.as_raw(),
            width as usize,
            height as usize,
            &SegmentOptions::default(),
        );
        let panels = rects.into_iter().map(|r| [r.x, r.y, r.w, r.h]).collect();
        self.active_page = Some(LoadedStudioPage { label: label.into(), width, height, panels });
        Ok(self.active_page.as_ref().expect("active_page was just set"))
    }

    /// Load a manga page from disk and segment its panels.
    pub fn load_page_file(&mut self, path: &Path) -> Result<&LoadedStudioPage, String> {
        let bytes = std::fs::read(path).map_err(|e| format!("read {}: {e}", path.display()))?;
        let label = path
            .file_name()
            .map_or_else(|| "page".to_owned(), |s| s.to_string_lossy().into_owned());
        self.load_page_bytes(label, &bytes).map_err(|e| format!("decode {}: {e}", path.display()))
    }

    /// Produce an immutable [`StudioSnapshot`] for rendering in GPUI or JSON APIs.
    #[must_use]
    pub fn snapshot(&self) -> StudioSnapshot {
        let ocr_stats = self
            .ocr_db_path
            .as_deref()
            .filter(|p| p.is_file())
            .and_then(|p| OcrStore::open(p).ok())
            .and_then(|store| store.stats().ok());

        StudioSnapshot {
            corpus_docs: self.corpus.len(),
            ocr_stats,
            last_query: self.last_query.clone(),
            hits: self.hits.clone(),
            active_page: self.active_page.clone(),
            stack: vec![
                "oar-ocr 0.11 (PP-OCRv6 / PP-StructureV3)".to_owned(),
                "fastembed 7.8 (E5 / BGE-M3 / BGE-Reranker-V2-M3)".to_owned(),
                "bm25 2.3 + SQLite FTS5 Hybrid RRF".to_owned(),
                "shenron-panels RTL Koma Segmenter".to_owned(),
                "gpui-kit 0.10 GPU Desktop".to_owned(),
            ],
        }
    }
}
