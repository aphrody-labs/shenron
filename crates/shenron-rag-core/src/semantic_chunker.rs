// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! 2026 Unicode/Markdown-aware semantic chunker powered by `text-splitter` 0.33.
//!
//! Splits Markdown or natural-language prose along semantic boundaries (headings, paragraphs,
//! sentences, Unicode grapheme clusters) while preserving exact 1-based line numbers and BLAKE3
//! content hashes for incremental re-embedding.

use text_splitter::{ChunkConfig, MarkdownSplitter, TextSplitter};

use crate::{
    chunk::{Chunk, ChunkKind, ChunkOptions, Chunker},
    text::normalize_newlines,
};

/// Semantic chunker backed by upstream `text-splitter` 0.33.
#[derive(Debug, Clone, Copy, Default)]
pub struct SemanticChunker {
    /// Treat input as Markdown (respect headings, lists, and fenced code blocks).
    pub markdown: bool,
}

impl SemanticChunker {
    /// Create a Markdown-aware semantic chunker.
    #[must_use]
    pub const fn markdown() -> Self {
        Self { markdown: true }
    }

    /// Create a plain-text / prose semantic chunker.
    #[must_use]
    pub const fn prose() -> Self {
        Self { markdown: false }
    }
}

fn line_number_at(source: &str, byte_offset: usize) -> u32 {
    let clamped = byte_offset.min(source.len());
    let newlines = source[..clamped].bytes().filter(|&b| b == b'\n').count();
    u32::try_from(newlines + 1).unwrap_or(u32::MAX)
}

impl Chunker for SemanticChunker {
    fn chunk(&self, _path: &str, source: &str, opts: &ChunkOptions) -> Vec<Chunk> {
        let normalized = normalize_newlines(source);
        if normalized.trim().is_empty() {
            return Vec::new();
        }
        let max_chars = opts.max_chars.max(64);
        #[allow(
            clippy::cast_possible_truncation,
            clippy::cast_sign_loss,
            clippy::cast_precision_loss
        )]
        let overlap = ((max_chars as f32) * opts.overlap_pct.clamp(0.0, 0.5)).round() as usize;
        let overlap = overlap.min(max_chars / 2);
        let cfg = ChunkConfig::new(max_chars)
            .with_overlap(overlap)
            .unwrap_or_else(|_| ChunkConfig::new(max_chars));

        let slices: Vec<(usize, &str)> = if self.markdown {
            MarkdownSplitter::new(cfg).chunk_indices(&normalized).collect()
        } else {
            TextSplitter::new(cfg).chunk_indices(&normalized).collect()
        };

        let mut chunks = Vec::with_capacity(slices.len());
        let mut active_heading: Option<String> = None;

        for (byte_start, piece) in slices {
            let trimmed = piece.trim();
            if trimmed.is_empty() {
                continue;
            }
            for line in trimmed.lines() {
                let s = line.trim_start();
                if let Some(rest) = s.strip_prefix('#') {
                    let h = rest.trim_start_matches('#').trim();
                    if !h.is_empty() {
                        active_heading = Some(h.to_owned());
                        break;
                    }
                }
            }
            let start_line = line_number_at(&normalized, byte_start);
            let end_byte = byte_start.saturating_add(piece.len().saturating_sub(1));
            let end_line = line_number_at(&normalized, end_byte).max(start_line);
            let kind = if self.markdown { ChunkKind::Heading } else { ChunkKind::Prose };
            let ord = u32::try_from(chunks.len()).unwrap_or(u32::MAX);
            chunks.push(Chunk::new(
                ord,
                kind,
                active_heading.clone(),
                start_line,
                end_line,
                trimmed.to_owned(),
            ));
        }
        chunks
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn markdown_semantic_chunker_tracks_headings_and_lines() {
        let doc = "# Son Goku\n\nOriginaire de la planète Vegeta, envoyé sur Terre.\n\n## Super Saiyan\n\nTransformation légendaire atteinte sur Namek contre Freezer après la mort de Krilin.\n";
        let opts = ChunkOptions { max_chars: 90, overlap_pct: 0.15, ..ChunkOptions::default() };
        let chunks = SemanticChunker::markdown().chunk("goku.md", doc, &opts);
        assert!(chunks.len() >= 2);
        assert_eq!(chunks[0].start_line, 1);
        assert!(chunks.iter().any(|c| c.symbol.as_deref() == Some("Super Saiyan")));
        assert!(chunks.iter().all(|c| c.end_line >= c.start_line));
    }
}
