// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Native 2026 Rust OCR engine powered by `oar-ocr` 0.11 (`PP-OCRv6` / `PP-StructureV3` on
//! ONNX Runtime `ort` 2.0) with optional pure-Rust `ocrs` 0.14 (`rten` 0.28) fallback.
//!
//! Replaces homegrown shell-out bridges with direct in-process Rust inference that emits
//! canonical [`OcrResult`] v2 records ready for [`crate::store::OcrStore`] deposit.

use std::{
    path::{Path, PathBuf},
    time::Instant,
};

use image::ImageFormat;
use sha2::{Digest as _, Sha256};

use crate::result::{
    Attempt, AttemptStatus, ImageIdentity, OcrBlock, OcrResult, OcrStatus, Polygon, Quality,
    RESULT_SCHEMA_V2, RunProvenance,
};

/// `PP-OCRv6` model size presets offered by `oar-ocr` 0.11.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum OarModelSize {
    /// Fastest model with compact dictionary (`PpOcrV6Size::Tiny`).
    Tiny,
    /// Balanced speed and Japanese/CJK/French accuracy (`PpOcrV6Size::Small`, default).
    #[default]
    Small,
    /// Highest accuracy for dense databook plates (`PpOcrV6Size::Medium`).
    Medium,
}

impl OarModelSize {
    /// Parse a CLI or config string into a model size preset.
    #[must_use]
    pub fn parse_alias(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "tiny" | "fast" => Some(Self::Tiny),
            "small" | "default" | "balanced" => Some(Self::Small),
            "medium" | "accurate" | "large" => Some(Self::Medium),
            _ => None,
        }
    }

    /// Canonical model identifier written into [`RunProvenance::model_id`].
    #[must_use]
    pub const fn model_id(self) -> &'static str {
        match self {
            Self::Tiny => "pp-ocrv6-tiny",
            Self::Small => "pp-ocrv6-small",
            Self::Medium => "pp-ocrv6-medium",
        }
    }

    #[cfg(feature = "native-ocr")]
    const fn to_oar_size(self) -> oar_ocr::prelude::PpOcrV6Size {
        match self {
            Self::Tiny => oar_ocr::prelude::PpOcrV6Size::Tiny,
            Self::Small => oar_ocr::prelude::PpOcrV6Size::Small,
            Self::Medium => oar_ocr::prelude::PpOcrV6Size::Medium,
        }
    }
}

/// Selected OCR execution pipeline.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum OcrPipelineMode {
    /// Classic high-speed text detection + recognition (`PP-OCRv6`).
    Text(OarModelSize),
    /// Full document structure analysis (`PP-StructureV3`: `PP-DocLayoutV3` + tables + Markdown).
    Structure,
    /// Pure-Rust zero-C++ `ocrs` 0.14 (`rten` 0.28) engine with explicit local `.rten` models.
    #[cfg(feature = "ocrs-fallback")]
    Ocrs {
        /// Path to `text-detection.rten`.
        detection_model: PathBuf,
        /// Path to `text-recognition.rten`.
        recognition_model: PathBuf,
    },
}

impl Default for OcrPipelineMode {
    fn default() -> Self {
        Self::Text(OarModelSize::Small)
    }
}

/// Errors produced by [`NativeOcrEngine`].
#[derive(Debug)]
pub enum OcrEngineError {
    /// Input file could not be read.
    Io(std::io::Error),
    /// Image could not be decoded as PNG, JPEG, or WebP.
    Image(String),
    /// Upstream OCR backend initialization or inference failed.
    Inference(String),
}

impl std::fmt::Display for OcrEngineError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Io(err) => write!(f, "OCR I/O error: {err}"),
            Self::Image(msg) => write!(f, "OCR image decode error: {msg}"),
            Self::Inference(msg) => write!(f, "OCR inference error: {msg}"),
        }
    }
}

impl std::error::Error for OcrEngineError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Io(err) => Some(err),
            Self::Image(_) | Self::Inference(_) => None,
        }
    }
}

impl From<std::io::Error> for OcrEngineError {
    fn from(err: std::io::Error) -> Self {
        Self::Io(err)
    }
}

/// Compute lowercase hex SHA-256 of raw image bytes.
#[must_use]
pub fn sha256_hex(bytes: &[u8]) -> String {
    let digest = Sha256::digest(bytes);
    let mut out = String::with_capacity(digest.len() * 2);
    for byte in digest {
        use std::fmt::Write as _;
        let _ = write!(out, "{byte:02x}");
    }
    out
}

/// Detect canonical MIME type from encoded image bytes.
#[must_use]
pub fn sniff_media_type(bytes: &[u8]) -> Option<&'static str> {
    match image::guess_format(bytes).ok()? {
        ImageFormat::Png => Some("image/png"),
        ImageFormat::Jpeg => Some("image/jpeg"),
        ImageFormat::WebP => Some("image/webp"),
        ImageFormat::Gif => Some("image/gif"),
        ImageFormat::Tiff => Some("image/tiff"),
        _ => None,
    }
}

/// Normalize arbitrary polygon vertices into a canonical 4-point clockwise quadrilateral.
#[must_use]
pub fn points_to_quad(points: &[(f32, f32)]) -> Option<Polygon> {
    if points.is_empty() {
        return None;
    }
    if points.len() == 4 {
        return Some([
            [points[0].0, points[0].1],
            [points[1].0, points[1].1],
            [points[2].0, points[2].1],
            [points[3].0, points[3].1],
        ]);
    }
    let mut min_x = f32::INFINITY;
    let mut min_y = f32::INFINITY;
    let mut max_x = f32::NEG_INFINITY;
    let mut max_y = f32::NEG_INFINITY;
    for &(x, y) in points {
        if x.is_finite() && y.is_finite() {
            min_x = min_x.min(x);
            min_y = min_y.min(y);
            max_x = max_x.max(x);
            max_y = max_y.max(y);
        }
    }
    if !min_x.is_finite() || !min_y.is_finite() || !max_x.is_finite() || !max_y.is_finite() {
        return None;
    }
    Some([[min_x, min_y], [max_x, min_y], [max_x, max_y], [min_x, max_y]])
}

/// Build a canonical [`OcrResult`] v2 record from extracted blocks, provenance, and timing.
#[must_use]
pub fn build_ocr_result(
    page_id: impl Into<String>,
    image: ImageIdentity,
    provenance: RunProvenance,
    blocks: Vec<OcrBlock>,
    markdown_override: Option<String>,
    elapsed_ms: u128,
) -> OcrResult {
    let mut conf_sum = 0.0_f64;
    let mut conf_count = 0_usize;
    for block in &blocks {
        if let Some(conf) = block.confidence
            && conf.is_finite()
            && (0.0..=1.0).contains(&conf)
        {
            conf_sum += f64::from(conf);
            conf_count += 1;
        }
    }
    #[allow(clippy::cast_possible_truncation, clippy::cast_precision_loss)]
    let mean_confidence = (conf_count > 0).then(|| (conf_sum / conf_count as f64) as f32);

    let markdown = markdown_override
        .map(|s| s.trim().to_owned())
        .filter(|s| !s.is_empty())
        .or_else(|| {
            let joined = blocks
                .iter()
                .map(|b| b.text.trim())
                .filter(|t| !t.is_empty())
                .collect::<Vec<_>>()
                .join("\n");
            (!joined.is_empty()).then_some(joined)
        });

    let mut reasons = Vec::new();
    let status = if markdown.is_none() {
        OcrStatus::NoText
    } else if let Some(mean) = mean_confidence
        && mean < 0.55
    {
        reasons.push(format!("low mean OCR confidence ({mean:.2})"));
        OcrStatus::NeedsReview
    } else {
        OcrStatus::Text
    };

    let quality = Quality { mean_confidence, reasons };
    let attempt = Attempt {
        run: provenance,
        status: AttemptStatus::Completed,
        elapsed_ms,
        quality: quality.clone(),
        error: None,
    };

    OcrResult {
        schema: RESULT_SCHEMA_V2.to_owned(),
        page_id: page_id.into(),
        image,
        attempts: vec![attempt],
        status,
        markdown,
        blocks,
        quality,
        raw: None,
    }
}

/// Native 2026 Rust OCR engine backed by `oar-ocr` 0.11 (`PP-OCRv6` / `PP-StructureV3`).
#[cfg(feature = "native-ocr")]
pub struct NativeOcrEngine {
    mode: OcrPipelineMode,
    ocr: Option<oar_ocr::prelude::OAROCR>,
    structure: Option<oar_ocr::prelude::OARStructure>,
}

#[cfg(feature = "native-ocr")]
impl NativeOcrEngine {
    /// Initialize a native `oar-ocr` 0.11 engine for the requested [`OcrPipelineMode`].
    ///
    /// Missing model weights are downloaded automatically into `$OAR_HOME` (or cache dir)
    /// via `oar-ocr`'s `auto-download` feature.
    ///
    /// # Errors
    /// Returns [`OcrEngineError::Inference`] if ONNX Runtime or model download fails.
    pub fn initialize(mode: OcrPipelineMode) -> Result<Self, OcrEngineError> {
        use oar_ocr::prelude::{OAROCRBuilder, OARStructureBuilder};

        match &mode {
            OcrPipelineMode::Text(size) => {
                let ocr = OAROCRBuilder::pp_ocrv6(size.to_oar_size())
                    .build()
                    .map_err(|err| OcrEngineError::Inference(format!("oar-ocr init: {err}")))?;
                Ok(Self { mode, ocr: Some(ocr), structure: None })
            },
            OcrPipelineMode::Structure => {
                let structure = OARStructureBuilder::pp_structurev3()
                    .build()
                    .map_err(|err| OcrEngineError::Inference(format!("oar-structure init: {err}")))?;
                Ok(Self { mode, ocr: None, structure: Some(structure) })
            },
            #[cfg(feature = "ocrs-fallback")]
            OcrPipelineMode::Ocrs { .. } => Ok(Self { mode, ocr: None, structure: None }),
        }
    }

    /// Active pipeline mode.
    #[must_use]
    pub const fn mode(&self) -> &OcrPipelineMode {
        &self.mode
    }

    /// Recognize text from an image file on disk.
    ///
    /// # Errors
    /// Returns an [`OcrEngineError`] if reading, decoding, or inference fails.
    pub fn recognize_file(
        &self,
        path: &Path,
        page_id: Option<&str>,
    ) -> Result<OcrResult, OcrEngineError> {
        let bytes = std::fs::read(path)?;
        let resolved_id = page_id.map_or_else(
            || {
                path.file_stem()
                    .map_or_else(|| "page".to_owned(), |s| s.to_string_lossy().into_owned())
            },
            str::to_owned,
        );
        self.recognize_bytes(&bytes, path.to_path_buf(), resolved_id)
    }

    /// Recognize text from encoded PNG/JPEG/WebP image bytes.
    ///
    /// # Errors
    /// Returns an [`OcrEngineError`] if image decoding or ONNX inference fails.
    pub fn recognize_bytes(
        &self,
        bytes: &[u8],
        path: PathBuf,
        page_id: impl Into<String>,
    ) -> Result<OcrResult, OcrEngineError> {
        let digest = sha256_hex(bytes);
        let media_type = sniff_media_type(bytes).map(str::to_owned);
        let rgb = image::load_from_memory(bytes)
            .map_err(|err| OcrEngineError::Image(err.to_string()))?
            .to_rgb8();
        let identity = ImageIdentity { path, sha256: Some(digest), media_type };
        let started = Instant::now();

        match &self.mode {
            OcrPipelineMode::Text(size) => {
                self.recognize_text_mode(*size, rgb, page_id, identity, started)
            },
            OcrPipelineMode::Structure => {
                self.recognize_structure_mode(rgb, page_id, identity, started)
            },
            #[cfg(feature = "ocrs-fallback")]
            OcrPipelineMode::Ocrs { detection_model, recognition_model } => {
                Self::recognize_ocrs_mode(
                    detection_model,
                    recognition_model,
                    &rgb,
                    page_id,
                    identity,
                    started,
                )
            },
        }
    }

    fn recognize_text_mode(
        &self,
        size: OarModelSize,
        rgb: image::RgbImage,
        page_id: impl Into<String>,
        identity: ImageIdentity,
        started: Instant,
    ) -> Result<OcrResult, OcrEngineError> {
        let ocr = self.ocr.as_ref().ok_or_else(|| {
            OcrEngineError::Inference("OAROCR pipeline not initialized".to_owned())
        })?;
        let results = ocr
            .predict(vec![rgb])
            .map_err(|err| OcrEngineError::Inference(format!("oar-ocr predict: {err}")))?;
        let elapsed_ms = started.elapsed().as_millis();
        let mut blocks = Vec::new();
        if let Some(page) = results.into_iter().next() {
            for region in page.text_regions {
                let Some(text) = region.text.as_deref().map(str::trim) else {
                    continue;
                };
                if text.is_empty() {
                    continue;
                }
                let pts: Vec<(f32, f32)> =
                    region.bounding_box.points.iter().map(|p| (p.x, p.y)).collect();
                blocks.push(OcrBlock {
                    text: text.to_owned(),
                    polygon: points_to_quad(&pts),
                    confidence: region.confidence,
                    role: region.label.as_deref().map(str::to_owned),
                });
            }
        }
        let provenance = RunProvenance {
            model_id: size.model_id().to_owned(),
            backend: "oar-ocr-0.11".to_owned(),
            provider: Some("onnx-runtime-2.0".to_owned()),
            model_digest: None,
            prompt_digest: None,
        };
        Ok(build_ocr_result(page_id, identity, provenance, blocks, None, elapsed_ms))
    }

    fn recognize_structure_mode(
        &self,
        rgb: image::RgbImage,
        page_id: impl Into<String>,
        identity: ImageIdentity,
        started: Instant,
    ) -> Result<OcrResult, OcrEngineError> {
        let structure = self.structure.as_ref().ok_or_else(|| {
            OcrEngineError::Inference("OARStructure pipeline not initialized".to_owned())
        })?;
        let res = structure
            .predict_image(rgb)
            .map_err(|err| OcrEngineError::Inference(format!("oar-structure predict: {err}")))?;
        let elapsed_ms = started.elapsed().as_millis();
        let markdown = res.to_markdown();
        let blocks = markdown
            .lines()
            .map(str::trim)
            .filter(|line| !line.is_empty())
            .map(|line| OcrBlock {
                text: line.to_owned(),
                polygon: None,
                confidence: None,
                role: Some("structure".to_owned()),
            })
            .collect();
        let provenance = RunProvenance {
            model_id: "pp-structurev3".to_owned(),
            backend: "oar-ocr-0.11".to_owned(),
            provider: Some("onnx-runtime-2.0".to_owned()),
            model_digest: None,
            prompt_digest: None,
        };
        Ok(build_ocr_result(page_id, identity, provenance, blocks, Some(markdown), elapsed_ms))
    }

    #[cfg(feature = "ocrs-fallback")]
    fn recognize_ocrs_mode(
        detection_model: &Path,
        recognition_model: &Path,
        rgb: &image::RgbImage,
        page_id: impl Into<String>,
        identity: ImageIdentity,
        started: Instant,
    ) -> Result<OcrResult, OcrEngineError> {
        use ocrs::{ImageSource, OcrEngine, OcrEngineParams};
        use rten::Model;

        let det = Model::load_file(detection_model)
            .map_err(|err| OcrEngineError::Inference(format!("ocrs det model load: {err}")))?;
        let rec = Model::load_file(recognition_model)
            .map_err(|err| OcrEngineError::Inference(format!("ocrs rec model load: {err}")))?;
        let engine = OcrEngine::new(OcrEngineParams {
            detection_model: Some(det),
            recognition_model: Some(rec),
            ..Default::default()
        })
        .map_err(|err| OcrEngineError::Inference(format!("ocrs init: {err}")))?;
        let source = ImageSource::from_bytes(rgb.as_raw(), rgb.dimensions())
            .map_err(|err| OcrEngineError::Image(format!("ocrs image source: {err}")))?;
        let input = engine
            .prepare_input(source)
            .map_err(|err| OcrEngineError::Inference(format!("ocrs prepare: {err}")))?;
        let word_rects = engine
            .detect_words(&input)
            .map_err(|err| OcrEngineError::Inference(format!("ocrs detect: {err}")))?;
        let line_rects = engine.find_text_lines(&input, &word_rects);
        let line_texts = engine
            .recognize_text(&input, &line_rects)
            .map_err(|err| OcrEngineError::Inference(format!("ocrs recognize: {err}")))?;
        let elapsed_ms = started.elapsed().as_millis();
        let blocks: Vec<OcrBlock> = line_texts
            .into_iter()
            .flatten()
            .map(|line| line.to_string())
            .filter(|text| !text.trim().is_empty())
            .map(|text| OcrBlock {
                text,
                polygon: None,
                confidence: None,
                role: Some("line".to_owned()),
            })
            .collect();
        let provenance = RunProvenance {
            model_id: "ocrs-rten".to_owned(),
            backend: "ocrs-0.14".to_owned(),
            provider: Some("rten-0.28".to_owned()),
            model_digest: None,
            prompt_digest: None,
        };
        Ok(build_ocr_result(page_id, identity, provenance, blocks, None, elapsed_ms))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn points_to_quad_handles_quad_and_arbitrary_polygon() {
        let quad = points_to_quad(&[(1.0, 2.0), (10.0, 2.0), (10.0, 8.0), (1.0, 8.0)])
            .expect("quad");
        assert_eq!(quad, [[1.0, 2.0], [10.0, 2.0], [10.0, 8.0], [1.0, 8.0]]);

        let poly = points_to_quad(&[(2.0, 5.0), (12.0, 1.0), (6.0, 9.0)]).expect("bbox");
        assert_eq!(poly, [[2.0, 1.0], [12.0, 1.0], [12.0, 9.0], [2.0, 9.0]]);
        assert!(points_to_quad(&[]).is_none());
    }

    #[test]
    fn build_ocr_result_computes_mean_confidence_and_status() {
        let blocks = vec![
            OcrBlock {
                text: "孫悟空".to_owned(),
                polygon: Some([[0.0, 0.0], [50.0, 0.0], [50.0, 20.0], [0.0, 20.0]]),
                confidence: Some(0.95),
                role: Some("text".to_owned()),
            },
            OcrBlock {
                text: "かめはめ波".to_owned(),
                polygon: None,
                confidence: Some(0.85),
                role: Some("text".to_owned()),
            },
        ];
        let result = build_ocr_result(
            "databook:312:1",
            ImageIdentity::from_path(PathBuf::from("0001.jpg")),
            RunProvenance {
                model_id: "pp-ocrv6-small".to_owned(),
                backend: "oar-ocr-0.11".to_owned(),
                provider: Some("onnx-runtime-2.0".to_owned()),
                model_digest: None,
                prompt_digest: None,
            },
            blocks,
            None,
            42,
        );
        assert_eq!(result.status, OcrStatus::Text);
        assert_eq!(result.markdown.as_deref(), Some("孫悟空\nかめはめ波"));
        let mean = result.quality.mean_confidence.expect("mean");
        assert!((mean - 0.90).abs() < 1e-4);
    }

    #[test]
    fn model_size_alias_parsing() {
        assert_eq!(OarModelSize::parse_alias("tiny"), Some(OarModelSize::Tiny));
        assert_eq!(OarModelSize::parse_alias("small"), Some(OarModelSize::Small));
        assert_eq!(OarModelSize::parse_alias("medium"), Some(OarModelSize::Medium));
        assert!(OarModelSize::parse_alias("invalid").is_none());
    }
}
