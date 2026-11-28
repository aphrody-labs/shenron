// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors
#![forbid(unsafe_code)]

//! Pure GPUI Kit Shenron Studio workspace + real headless ML/OCR/Manga/RAG [`StudioEngine`].

pub mod engine;

pub use engine::{LoadedStudioPage, StudioEngine, StudioSnapshot};

use gpui_kit::base::StyledExt;
use gpui_kit::component::description_list::DescriptionList;
use gpui_kit::component::tag::Tag;
use gpui_kit::component::{ActiveTheme, h_flex, v_flex};
use gpui_kit::{Context, IntoElement, ParentElement, Render, Styled, Window, div};

/// GPUI Kit view for Shenron Studio backed by live [`StudioEngine`] state.
pub struct StudioWorkspace {
    engine: StudioEngine,
}

impl StudioWorkspace {
    /// Construct a new Studio workspace wired to the live local Dragon Ball corpus and OCR store.
    pub fn new(_window: &mut Window, _cx: &mut Context<Self>) -> Self {
        let mut engine = StudioEngine::boot(None);
        let _ = engine.search("Super Saiyan Goku", 5);
        Self { engine }
    }

    /// Borrow the live headless studio engine.
    #[must_use]
    pub const fn engine(&self) -> &StudioEngine {
        &self.engine
    }

    /// Mutably borrow the live headless studio engine.
    pub fn engine_mut(&mut self) -> &mut StudioEngine {
        &mut self.engine
    }
}

impl Render for StudioWorkspace {
    fn render(&mut self, _window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let theme = cx.theme();
        let snap = self.engine.snapshot();
        let ocr_summary = snap.ocr_stats.as_ref().map_or_else(
            || "No SQLite OCR DB opened".to_owned(),
            |s| format!("{} pages ({} text, {} review)", s.total(), s.text, s.needs_review),
        );
        let page_summary = snap.active_page.as_ref().map_or_else(
            || "No page loaded".to_owned(),
            |p| format!("{} ({}x{}, {} panels)", p.label, p.width, p.height, p.panels.len()),
        );

        let mut list = DescriptionList::new()
            .item("Runtime", "GPUI Kit 0.10 + Rust 2026 ML Stack", 1)
            .item("BM25 Corpus", format!("{} documents indexed", snap.corpus_docs), 1)
            .item("OCR Corpus", ocr_summary, 1)
            .item("Active Manga Page", page_summary, 1)
            .item("ML / RAG Stack", snap.stack.join(" · "), 2);

        for (idx, hit) in snap.hits.iter().take(4).enumerate() {
            list = list.item(
                format!("Hit #{} ({:.2})", idx + 1, hit.score),
                format!("{} — {}", hit.title, hit.url),
                1,
            );
        }

        v_flex()
            .size_full()
            .p_4()
            .gap_3()
            .bg(theme.background)
            .text_color(theme.foreground)
            .child(
                h_flex()
                    .justify_between()
                    .items_center()
                    .child(div().text_lg().font_bold().child("Shenron Studio"))
                    .child(Tag::info().child(format!("{} corpus docs", snap.corpus_docs))),
            )
            .child(list)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{ImageBuffer, ImageFormat, Rgba};

    #[test]
    fn studio_engine_runs_real_bm25_search_and_manga_panel_segmentation() {
        let mut engine = StudioEngine::boot(None);
        let hits = engine.search("Goku Super Saiyan", 5);
        assert!(!hits.is_empty(), "embedded Dragon Ball lore corpus must return BM25 hits");
        assert!(hits[0].score > 0.0);

        // Synthesize a clean 2-panel manga page (white gutters + two dark ink panels) and verify real segmentation.
        let mut img = ImageBuffer::from_pixel(400, 600, Rgba([255, 255, 255, 255]));
        for y in 30..270 {
            for x in 30..370 {
                img.put_pixel(x, y, Rgba([20, 20, 20, 255]));
            }
        }
        for y in 320..570 {
            for x in 30..370 {
                img.put_pixel(x, y, Rgba([20, 20, 20, 255]));
            }
        }
        let mut png = std::io::Cursor::new(Vec::new());
        image::DynamicImage::ImageRgba8(img)
            .write_to(&mut png, ImageFormat::Png)
            .expect("encode test manga page");
        let page = engine
            .load_page_bytes("db-vol01-p01.png", &png.into_inner())
            .expect("load and segment page");
        assert_eq!(page.width, 400);
        assert_eq!(page.height, 600);
        assert_eq!(page.panels.len(), 2, "expected 2 real segmented panels");

        let snap = engine.snapshot();
        assert!(snap.corpus_docs >= 2);
        assert_eq!(snap.active_page.as_ref().map(|p| p.panels.len()), Some(2));
        assert!(!snap.stack.is_empty());
    }
}
