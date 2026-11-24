// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 shenron contributors

//! Manga page processing through Koharu's headless library.

use image::{DynamicImage, ImageFormat, RgbaImage};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use thiserror::Error;

use crate::bubble::SpeechBubble;
#[cfg(any(feature = "koharu", feature = "native-ocr"))]
use crate::bubble::{BoundingBox, BubbleKind, Point, sort_manga_reading_order};

pub const PAGE_RESULT_SCHEMA: &str = "shenron.manga.page-result/v1";

#[derive(Clone, Serialize, Deserialize)]
pub struct MangaPipelineOptions {
    pub target_language: String,
    pub cpu: bool,
    #[cfg(feature = "koharu")]
    #[serde(skip)]
    pub pipeline_config: Option<koharu_library::PipelineConfig>,
    #[cfg(feature = "koharu")]
    #[serde(skip)]
    pub providers_config: Option<koharu_library::ProvidersConfig>,
}

impl Default for MangaPipelineOptions {
    fn default() -> Self {
        Self::new("fr", true)
    }
}

impl MangaPipelineOptions {
    /// Options for one target language and device, with Koharu's own pipeline and provider
    /// configuration. Callers build through this so a `koharu` build adds no field to them.
    #[must_use]
    pub fn new(target_language: impl Into<String>, cpu: bool) -> Self {
        Self {
            target_language: target_language.into(),
            cpu,
            #[cfg(feature = "koharu")]
            pipeline_config: None,
            #[cfg(feature = "koharu")]
            providers_config: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MangaSource {
    pub kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub page_id: Option<String>,
    pub source_sha256: String,
    pub image_sha256: String,
    pub mime: String,
    pub width: u32,
    pub height: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entity_id: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub plate_number: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MangaGeneration {
    pub producer: String,
    pub model: Option<String>,
    pub confidence: Option<f32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MangaPoint {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MangaBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MangaDetectionLabel {
    pub kind: String,
    pub confidence: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MangaText {
    pub id: String,
    pub reading_order: Option<usize>,
    pub source_text: Option<String>,
    pub source_language: Option<String>,
    pub ocr_confidence: Option<f32>,
    pub ocr_provenance: Option<MangaGeneration>,
    pub translated_text: Option<String>,
    pub target_language: Option<String>,
    pub translation_provenance: Option<MangaGeneration>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MangaRegion {
    /// Stable within this page result; Koharu's in-memory UUID is not exposed.
    pub id: String,
    pub kind: String,
    pub label: Option<String>,
    /// Original image pixel coordinates.
    pub bounds: MangaBounds,
    pub polygon: Vec<MangaPoint>,
    pub reading_order: Option<usize>,
    pub detection_labels: Vec<MangaDetectionLabel>,
    pub detection_confidence: Option<f32>,
    pub source_text: Option<String>,
    pub source_language: Option<String>,
    pub ocr_confidence: Option<f32>,
    pub translated_text: Option<String>,
    pub target_language: Option<String>,
    pub provenance: MangaRegionProvenance,
    pub texts: Vec<MangaText>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MangaRegionProvenance {
    pub detection: Option<MangaGeneration>,
    pub ocr: Option<MangaGeneration>,
    pub translation: Option<MangaGeneration>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MangaPipelineProvenance {
    pub name: String,
    pub version: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MangaArtifacts {
    pub cleanup_overlay_sha256: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MangaPageResult {
    pub schema: String,
    pub source: MangaSource,
    pub width: u32,
    pub height: u32,
    pub regions: Vec<MangaRegion>,
    pub bubbles: Vec<SpeechBubble>,
    pub artifacts: MangaArtifacts,
    pub cleanup_provenance: Option<MangaGeneration>,
    pub pipeline: MangaPipelineProvenance,
    pub target_language: String,
}

pub struct MangaPageOutput {
    pub result: MangaPageResult,
    pub psd_bytes: Option<Vec<u8>>,
    pub png_bytes: Option<Vec<u8>>,
    pub cleanup_overlay_png: Option<Vec<u8>>,
    /// OCR model selected by the Koharu pipeline configuration.
    pub ocr_model_id: String,
    /// Actual processing time for the full Koharu stage run, excluding initialization and export.
    pub pipeline_elapsed_ms: u128,
}

#[derive(Debug, Error)]
pub enum MangaPipelineError {
    #[error("Koharu native manga pipeline is unavailable; build with shenron-manga/koharu")]
    Unavailable,
    #[error("unsupported target language: {0}")]
    Language(String),
    #[error("manga image format is unsupported: {0}")]
    ImageFormat(String),
    #[error("manga image encoding failed: {0}")]
    ImageEncode(#[from] image::ImageError),
    #[error("Koharu manga pipeline failed: {0}")]
    Koharu(String),
}

pub struct MangaPipeline;

impl MangaPipeline {
    /// Execute detection, OCR, translation, inpainting, and native PNG/PSD export.
    pub async fn process_image_bytes(
        bytes: &[u8],
        options: &MangaPipelineOptions,
    ) -> Result<MangaPageOutput, MangaPipelineError> {
        Self::run_image_bytes(bytes, options, true).await
    }

    /// Execute the real Koharu detector without loading later stage models.
    pub async fn detect_image_bytes(
        bytes: &[u8],
        options: &MangaPipelineOptions,
    ) -> Result<MangaPageOutput, MangaPipelineError> {
        Self::run_image_bytes(bytes, options, false).await
    }

    /// Process a decoded image when its original encoded bytes are unavailable.
    pub async fn process_page(
        image: &RgbaImage,
        options: &MangaPipelineOptions,
    ) -> Result<(MangaPageResult, Vec<u8>), MangaPipelineError> {
        let mut cursor = std::io::Cursor::new(Vec::new());
        DynamicImage::ImageRgba8(image.clone()).write_to(&mut cursor, ImageFormat::Png)?;
        let output = Self::process_image_bytes(&cursor.into_inner(), options).await?;
        Ok((
            output.result,
            output.psd_bytes.ok_or_else(|| {
                MangaPipelineError::Koharu("Koharu did not export a PSD".to_owned())
            })?,
        ))
    }

    #[cfg(any(feature = "koharu", feature = "native-ocr"))]
    fn mime_of(bytes: &[u8]) -> Result<&'static str, MangaPipelineError> {
        Ok(match image::guess_format(bytes)? {
            ImageFormat::Png => "image/png",
            ImageFormat::Jpeg => "image/jpeg",
            ImageFormat::WebP => "image/webp",
            other => return Err(MangaPipelineError::ImageFormat(format!("{other:?}"))),
        })
    }

    /// Initialize Koharu with the options' (or the persisted) configuration; also returns the
    /// configured OCR model identifier.
    #[cfg(feature = "koharu")]
    async fn open_library(
        options: &MangaPipelineOptions,
    ) -> Result<(koharu_library::Library, String), MangaPipelineError> {
        use koharu_library::{Library, PipelineConfig, ProvidersConfig};

        let mut config = if let Some(config) = options.pipeline_config.clone() {
            config
        } else {
            PipelineConfig::load()
                .and_then(|handle| handle.read().map(|value| value.clone()))
                .map_err(|_| {
                    MangaPipelineError::Koharu("pipeline configuration is unavailable".to_owned())
                })?
        };
        config.translation.target_language = options
            .target_language
            .parse()
            .map_err(|_| MangaPipelineError::Language(options.target_language.clone()))?;
        let providers = if let Some(providers) = options.providers_config.clone() {
            providers
        } else {
            ProvidersConfig::load()
                .and_then(|handle| handle.read().map(|value| value.clone()))
                .map_err(|_| {
                    MangaPipelineError::Koharu("provider configuration is unavailable".to_owned())
                })?
        };
        let ocr_model_id = serde_json::to_value(&config.ocr)
            .ok()
            .and_then(|value| value.get("model")?.as_str().map(str::to_owned))
            .ok_or_else(|| {
                MangaPipelineError::Koharu("OCR model identifier is unavailable".to_owned())
            })?;
        install_shenron_glossary(&config.translation.target_language);
        let library = Library::initialize(config, providers, options.cpu).await.map_err(|_| {
            MangaPipelineError::Koharu("native runtime initialization failed".to_owned())
        })?;
        Ok((library, ocr_model_id))
    }

    /// Inpaint the white pixels of `mask_png` (same dimensions as the page) through Koharu's
    /// configured inpainting model and return the cleaned page as PNG.
    #[cfg(feature = "koharu")]
    pub async fn inpaint_with_mask(
        bytes: &[u8],
        mask_png: &[u8],
        options: &MangaPipelineOptions,
    ) -> Result<Vec<u8>, MangaPipelineError> {
        use koharu_library::{Document, Operation, Request, Stage, pipeline::InpaintingMask};

        Self::mime_of(bytes)?;
        let (library, _) = Self::open_library(options).await?;
        let mut document = Document::memory()
            .await
            .map_err(|_| MangaPipelineError::Koharu("scene creation failed".to_owned()))?;
        let page = document
            .import_raster("page", bytes.to_vec())
            .await
            .map_err(|_| MangaPipelineError::Koharu("image import failed".to_owned()))?;
        let request = Request {
            operation: Operation::Only { stage: Stage::Inpainting },
            inpainting_mask: Some(InpaintingMask { page, png: mask_png.into() }),
            ..Request::default()
        };
        library.process(&mut document, request).await.map_err(|error| {
            MangaPipelineError::Koharu(format!("stage {:?} failed ({:?})", error.stage, error.kind))
        })?;
        let overlay = document
            .page_result(page)
            .await
            .map_err(|_| MangaPipelineError::Koharu("page result extraction failed".to_owned()))?
            .cleanup_layer_png
            .ok_or_else(|| {
                MangaPipelineError::Koharu("Koharu produced no cleanup layer".to_owned())
            })?;
        let mut cleaned = image::load_from_memory(bytes)?.to_rgba8();
        image::imageops::overlay(
            &mut cleaned,
            &image::load_from_memory(&overlay)?.to_rgba8(),
            0,
            0,
        );
        let mut cursor = std::io::Cursor::new(Vec::new());
        DynamicImage::ImageRgba8(cleaned).write_to(&mut cursor, ImageFormat::Png)?;
        Ok(cursor.into_inner())
    }

    /// Unavailable without the `koharu` feature.
    #[cfg(not(feature = "koharu"))]
    pub async fn inpaint_with_mask(
        _bytes: &[u8],
        _mask_png: &[u8],
        _options: &MangaPipelineOptions,
    ) -> Result<Vec<u8>, MangaPipelineError> {
        Err(MangaPipelineError::Unavailable)
    }

    #[cfg(all(not(feature = "koharu"), feature = "native-ocr"))]
    async fn run_image_bytes(
        bytes: &[u8],
        options: &MangaPipelineOptions,
        full: bool,
    ) -> Result<MangaPageOutput, MangaPipelineError> {
        let mime = Self::mime_of(bytes)?;
        let bytes_owned = bytes.to_vec();
        let target_language = options.target_language.clone();

        tokio::task::spawn_blocking(move || {
            let started = std::time::Instant::now();
            let decoded = image::load_from_memory(&bytes_owned)?;
            let rgba = decoded.to_rgba8();
            let (width, height) = rgba.dimensions();
            let digest = sha256_hex(&bytes_owned);

            // 1. Segment manga panels (koma) in Japanese RTL reading order via `shenron-panels`.
            let panels = shenron_panels::segment_panels(
                rgba.as_raw(),
                width as usize,
                height as usize,
                &shenron_panels::SegmentOptions::default(),
            );

            let mut regions = Vec::new();
            let mut bubbles = Vec::new();

            for (idx, panel) in panels.iter().enumerate() {
                let x = f64::from(panel.x);
                let y = f64::from(panel.y);
                let w = f64::from(panel.w);
                let h = f64::from(panel.h);
                regions.push(MangaRegion {
                    id: format!("p{:04}", idx + 1),
                    kind: "dev.shenron.region.panel".to_owned(),
                    label: Some(format!("panel-{}", idx + 1)),
                    bounds: MangaBounds { x, y, width: w, height: h },
                    polygon: vec![
                        MangaPoint { x, y },
                        MangaPoint { x: x + w, y },
                        MangaPoint { x: x + w, y: y + h },
                        MangaPoint { x, y: y + h },
                    ],
                    reading_order: Some(idx + 1),
                    detection_labels: vec![MangaDetectionLabel {
                        kind: "panel".to_owned(),
                        confidence: 1.0,
                    }],
                    detection_confidence: Some(1.0),
                    source_text: None,
                    source_language: None,
                    ocr_confidence: None,
                    translated_text: None,
                    target_language: None,
                    provenance: MangaRegionProvenance {
                        detection: Some(MangaGeneration {
                            producer: "shenron-panels".to_owned(),
                            model: Some("gutter-projection-v1".to_owned()),
                            confidence: Some(1.0),
                        }),
                        ocr: None,
                        translation: None,
                    },
                    texts: Vec::new(),
                });
            }

            // 2. Run native 2026 `oar-ocr` 0.11 (`PP-OCRv6`) text detection + recognition.
            let ocr_model_id = shenron_ocr_core::OarModelSize::Small.model_id().to_owned();
            if full {
                let engine = shenron_ocr_core::NativeOcrEngine::initialize(
                    shenron_ocr_core::OcrPipelineMode::Text(shenron_ocr_core::OarModelSize::Small),
                )
                .map_err(|err| MangaPipelineError::Koharu(err.to_string()))?;
                let ocr_res = engine
                    .recognize_bytes(
                        &bytes_owned,
                        std::path::PathBuf::from("page.png"),
                        "manga:page",
                    )
                    .map_err(|err| MangaPipelineError::Koharu(err.to_string()))?;

                for (idx, block) in ocr_res.blocks.into_iter().enumerate() {
                    let (x, y, w, h, polygon) = if let Some(poly) = block.polygon {
                        let min_x = poly.iter().map(|p| p[0]).fold(f32::INFINITY, f32::min);
                        let min_y = poly.iter().map(|p| p[1]).fold(f32::INFINITY, f32::min);
                        let max_x = poly.iter().map(|p| p[0]).fold(f32::NEG_INFINITY, f32::max);
                        let max_y = poly.iter().map(|p| p[1]).fold(f32::NEG_INFINITY, f32::max);
                        let pts = poly
                            .iter()
                            .map(|p| MangaPoint { x: f64::from(p[0]), y: f64::from(p[1]) })
                            .collect();
                        (
                            f64::from(min_x.max(0.0)),
                            f64::from(min_y.max(0.0)),
                            f64::from((max_x - min_x).max(1.0)),
                            f64::from((max_y - min_y).max(1.0)),
                            pts,
                        )
                    } else {
                        (0.0, 0.0, f64::from(width), f64::from(height), Vec::new())
                    };
                    let mut bubble = SpeechBubble::new(
                        idx + 1,
                        BoundingBox::new(x as f32, y as f32, w as f32, h as f32),
                        BubbleKind::Dialogue,
                        block.confidence.unwrap_or(0.0),
                    );
                    bubble.contour = polygon
                        .iter()
                        .map(|p| Point::new(p.x as f32, p.y as f32))
                        .collect();
                    bubble.source_text = Some(block.text.clone());
                    bubbles.push(bubble);

                    let rid = format!("r{:04}", idx + 1);
                    let ocr_gen = MangaGeneration {
                        producer: "oar-ocr-0.11".to_owned(),
                        model: Some(ocr_model_id.clone()),
                        confidence: block.confidence,
                    };
                    let text_item = MangaText {
                        id: format!("{rid}-t0001"),
                        reading_order: Some(idx + 1),
                        source_text: Some(block.text.clone()),
                        source_language: None,
                        ocr_confidence: block.confidence,
                        ocr_provenance: Some(ocr_gen.clone()),
                        translated_text: None,
                        target_language: Some(target_language.clone()),
                        translation_provenance: None,
                    };
                    regions.push(MangaRegion {
                        id: rid,
                        kind: "dev.koharu.region.bubble".to_owned(),
                        label: block.role,
                        bounds: MangaBounds { x, y, width: w, height: h },
                        polygon,
                        reading_order: Some(idx + 1),
                        detection_labels: vec![MangaDetectionLabel {
                            kind: "text".to_owned(),
                            confidence: block.confidence.unwrap_or(0.0),
                        }],
                        detection_confidence: block.confidence,
                        source_text: Some(block.text),
                        source_language: None,
                        ocr_confidence: block.confidence,
                        translated_text: None,
                        target_language: Some(target_language.clone()),
                        provenance: MangaRegionProvenance {
                            detection: Some(ocr_gen.clone()),
                            ocr: Some(ocr_gen),
                            translation: None,
                        },
                        texts: vec![text_item],
                    });
                }
                sort_manga_reading_order(&mut bubbles);
            }

            let png_bytes = if full {
                let mut cursor = std::io::Cursor::new(Vec::new());
                DynamicImage::ImageRgba8(rgba).write_to(&mut cursor, ImageFormat::Png)?;
                Some(cursor.into_inner())
            } else {
                None
            };

            let pipeline_elapsed_ms = started.elapsed().as_millis();
            let result = MangaPageResult {
                schema: PAGE_RESULT_SCHEMA.to_owned(),
                source: MangaSource {
                    kind: "image".to_owned(),
                    page_id: None,
                    source_sha256: digest.clone(),
                    image_sha256: digest,
                    mime: mime.to_owned(),
                    width,
                    height,
                    entity_id: None,
                    plate_number: None,
                    url: None,
                },
                width,
                height,
                regions,
                bubbles,
                artifacts: MangaArtifacts { cleanup_overlay_sha256: None },
                cleanup_provenance: None,
                pipeline: MangaPipelineProvenance {
                    name: "shenron-oar-panels".to_owned(),
                    version: env!("CARGO_PKG_VERSION").to_owned(),
                },
                target_language,
            };

            Ok(MangaPageOutput {
                result,
                psd_bytes: None,
                png_bytes,
                cleanup_overlay_png: None,
                ocr_model_id,
                pipeline_elapsed_ms,
            })
        })
        .await
        .map_err(|err| MangaPipelineError::Koharu(format!("manga worker join failed: {err}")))?
    }

    #[cfg(all(not(feature = "koharu"), not(feature = "native-ocr")))]
    async fn run_image_bytes(
        _bytes: &[u8],
        _options: &MangaPipelineOptions,
        _full: bool,
    ) -> Result<MangaPageOutput, MangaPipelineError> {
        Err(MangaPipelineError::Unavailable)
    }

    #[cfg(feature = "koharu")]
    async fn run_image_bytes(
        bytes: &[u8],
        options: &MangaPipelineOptions,
        full: bool,
    ) -> Result<MangaPageOutput, MangaPipelineError> {
        use koharu_library::{Document, Operation, Request, Stage};

        let mime = Self::mime_of(bytes)?;
        let (library, ocr_model_id) = Self::open_library(options).await?;
        let mut document = Document::memory()
            .await
            .map_err(|_| MangaPipelineError::Koharu("scene creation failed".to_owned()))?;
        let page = document
            .import_raster("page", bytes.to_vec())
            .await
            .map_err(|_| MangaPipelineError::Koharu("image import failed".to_owned()))?;
        let request = Request {
            operation: if full {
                Operation::Full
            } else {
                Operation::Only { stage: Stage::Detection }
            },
            ..Request::default()
        };
        let started = std::time::Instant::now();
        library.process(&mut document, request).await.map_err(|error| {
            MangaPipelineError::Koharu(format!("stage {:?} failed ({:?})", error.stage, error.kind))
        })?;
        let pipeline_elapsed_ms = started.elapsed().as_millis();
        let page_data = document
            .page_result(page)
            .await
            .map_err(|_| MangaPipelineError::Koharu("page result extraction failed".to_owned()))?;
        let cleanup_overlay_png = page_data.cleanup_layer_png.clone();
        let result = map_page(page_data, bytes, mime, options);
        let psd_bytes = if full {
            Some(
                library
                    .export_psd(&document, page, &koharu_library::PsdExportOptions::default())
                    .await
                    .map_err(|_| MangaPipelineError::Koharu("PSD export failed".to_owned()))?,
            )
        } else {
            None
        };
        let png_bytes = if full {
            Some(
                library
                    .export_png(&document, page)
                    .await
                    .map_err(|_| MangaPipelineError::Koharu("PNG export failed".to_owned()))?,
            )
        } else {
            None
        };
        Ok(MangaPageOutput {
            result,
            psd_bytes,
            png_bytes,
            cleanup_overlay_png,
            ocr_model_id,
            pipeline_elapsed_ms,
        })
    }
}

/// Environment variable naming another lexicon file for the Shenron glossary: a lexicon document
/// (`data/lexicon/terms.json` format, French or English target) or the legacy
/// `[{ "ja", "fr" }]` array (`data/lexique-db-canonique.json`, French target only). Unset, the
/// lexicon embedded by `shenron-lexicon` is used.
pub const LEXICON_ENV: &str = "SHENRON_LEXIQUE";

/// Explicit lexicon file named by [`LEXICON_ENV`], when it is set and readable.
#[must_use]
pub fn lexicon_override() -> Option<std::path::PathBuf> {
    std::env::var_os(LEXICON_ENV)
        .filter(|path| !path.is_empty())
        .map(std::path::PathBuf::from)
        .filter(|path| path.is_file())
}

/// Protect Shenron's canonical terms during French or English translation: the lexicon becomes
/// the process-wide Koharu glossary for that target. A non-empty `KOHARU_GLOSSARY` wins; then
/// [`LEXICON_ENV`] (a legacy array only for French); otherwise the embedded lexicon.
#[cfg(feature = "koharu")]
fn install_shenron_glossary(target: &koharu_library::Language) {
    use koharu_library::translator::{GLOSSARY_ENV, Glossary, set_default_glossary};

    // A set but blank `KOHARU_GLOSSARY` is no glossary (Koharu ignores it too): Shenron's stays.
    if std::env::var_os(GLOSSARY_ENV).is_some_and(|value| !value.is_empty()) {
        return;
    }
    let target = *target;
    let explicit = lexicon_override().and_then(|path| {
        let json = std::fs::read_to_string(&path).ok()?;
        let document = json.trim_start().starts_with('{');
        if !document && target != koharu_library::Language::French {
            return None;
        }
        match Glossary::from_json_for(&json, Some(target)) {
            Ok(glossary) => Some((glossary.for_target(target), path.display().to_string())),
            Err(error) => {
                tracing::warn!(path = %path.display(), %error, "Shenron glossary file ignored");
                None
            },
        }
    });
    let Some((glossary, origin)) = explicit
        .or_else(|| Glossary::shenron(target).map(|glossary| (glossary, "embedded".to_owned())))
    else {
        return;
    };
    tracing::info!(%origin, terms = glossary.len(), %target, "Shenron glossary installed");
    set_default_glossary(Some(std::sync::Arc::new(glossary)));
}

#[must_use]
pub fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect::<String>()
}

#[cfg(feature = "koharu")]
fn map_generation(value: koharu_library::GenerationInfo) -> MangaGeneration {
    MangaGeneration { producer: value.producer, model: value.model, confidence: value.confidence }
}

#[cfg(feature = "koharu")]
fn map_page(
    page: koharu_library::PageResult,
    bytes: &[u8],
    mime: &str,
    options: &MangaPipelineOptions,
) -> MangaPageResult {
    let digest = sha256_hex(bytes);
    let cleanup_overlay_sha256 = page.cleanup_layer_png.as_ref().map(|png| sha256_hex(png));
    let cleanup_provenance = page.cleanup_provenance.map(map_generation);
    let mut bubbles = Vec::new();
    let mut source_regions = page.regions;
    source_regions.sort_by(|left, right| {
        left.bounds[1]
            .total_cmp(&right.bounds[1])
            .then_with(|| right.bounds[2].total_cmp(&left.bounds[2]))
            .then_with(|| left.kind.cmp(&right.kind))
            .then_with(|| left.label.cmp(&right.label))
    });
    let mut regions = Vec::with_capacity(source_regions.len());
    for (index, region) in source_regions.into_iter().enumerate() {
        let id = format!("r{:04}", index + 1);
        let bounds = region.bounds;
        let polygon =
            region.polygon.iter().map(|point| MangaPoint { x: point.x, y: point.y }).collect();
        if region.kind == "dev.koharu.region.bubble" {
            let mut bubble = SpeechBubble::new(
                index + 1,
                BoundingBox::new(
                    bounds[0] as f32,
                    bounds[1] as f32,
                    (bounds[2] - bounds[0]) as f32,
                    (bounds[3] - bounds[1]) as f32,
                ),
                BubbleKind::Unclassified,
                region.confidence.unwrap_or(0.0),
            );
            bubble.contour = region
                .polygon
                .iter()
                .map(|point| Point::new(point.x as f32, point.y as f32))
                .collect();
            bubbles.push(bubble);
        }
        let texts: Vec<MangaText> = region
            .texts
            .into_iter()
            .enumerate()
            .map(|(text_index, text)| MangaText {
                id: format!("{id}-t{:04}", text_index + 1),
                reading_order: text.reading_order.map(|order| order + 1),
                source_text: text.source,
                source_language: text.source_language,
                ocr_confidence: text.ocr_confidence,
                ocr_provenance: text.ocr_provenance.map(map_generation),
                translated_text: text.translation,
                target_language: text.target_language,
                translation_provenance: text.translation_provenance.map(map_generation),
            })
            .collect();
        let first = texts.first();
        regions.push(MangaRegion {
            id: id.clone(),
            kind: region.kind,
            label: region.label,
            bounds: MangaBounds {
                x: bounds[0],
                y: bounds[1],
                width: bounds[2] - bounds[0],
                height: bounds[3] - bounds[1],
            },
            polygon,
            reading_order: first.and_then(|text| text.reading_order),
            detection_labels: region
                .detection_labels
                .into_iter()
                .map(|label| MangaDetectionLabel {
                    kind: label.kind.as_str().to_owned(),
                    confidence: label.confidence,
                })
                .collect(),
            detection_confidence: region.confidence,
            source_text: first.and_then(|text| text.source_text.clone()),
            source_language: first.and_then(|text| text.source_language.clone()),
            ocr_confidence: first.and_then(|text| text.ocr_confidence),
            translated_text: first.and_then(|text| text.translated_text.clone()),
            target_language: first.and_then(|text| text.target_language.clone()),
            provenance: MangaRegionProvenance {
                detection: region.detection_provenance.map(map_generation),
                ocr: first.and_then(|text| text.ocr_provenance.clone()),
                translation: first.and_then(|text| text.translation_provenance.clone()),
            },
            texts,
        });
    }
    sort_manga_reading_order(&mut bubbles);
    MangaPageResult {
        schema: PAGE_RESULT_SCHEMA.to_owned(),
        source: MangaSource {
            kind: "image".to_owned(),
            page_id: None,
            source_sha256: digest.clone(),
            image_sha256: digest,
            mime: mime.to_owned(),
            width: page.width as u32,
            height: page.height as u32,
            entity_id: None,
            plate_number: None,
            url: None,
        },
        width: page.width as u32,
        height: page.height as u32,
        regions,
        bubbles,
        artifacts: MangaArtifacts { cleanup_overlay_sha256 },
        cleanup_provenance,
        pipeline: MangaPipelineProvenance {
            name: "koharu-library".to_owned(),
            version: koharu_library::VERSION.to_owned(),
        },
        target_language: options.target_language.clone(),
    }
}
