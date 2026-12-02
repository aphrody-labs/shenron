// SPDX-License-Identifier: Apache-2.0
//! `shenron ocr …` — native bridge to the sibling `shenron` checkout.
//!
//! `shenron` already expects exactly this shape: `depose-transcriptions.ts`
//! (`apps/site/scripts/depose-transcriptions.ts` of the shenron checkout) opens with "Entrée
//! : le JSONL qu'écrit `shenron ocr batch`" and reads `<databookId>-<page>.ext`
//! file names. The two repos were designed to meet here; this module is what
//! actually walks shenron across that meeting point instead of leaving it as a
//! shape two humans have to remember to match.
//!
//! # Division of authority
//!
//! shenron owns the read: two local OCR engines, a measured contract for what
//! counts as text (`shenron-ocr-core::result`), a corpus database. `shenron`
//! owns the write: it is `shenron/plugins/dragon-ball/skills/databooks-ocr`
//! that says it plainly — "Shenron reste l'unique validateur et écrivain du
//! corpus" — and its own `databooks.ts verifie`/`depose` run `classerDefaut`,
//! a second, independent judge, before anything reaches the API. This module
//! shells into that judge rather than reimplementing it: two different
//! quality gates written by two different sessions are worth more than one
//! gate trusted twice.
//!
//! # Platform gating
//!
//! Native-only: it locates a sibling checkout and spawns `bun`.

use std::path::{Path, PathBuf};

use shenron_ocr_core::{OcrStatus, store::OcrStore};

use crate::ocr_dbfr::plate_number;

/// Actions for `shenron ocr`.
#[derive(clap::Subcommand, Debug, Clone)]
pub(crate) enum ShenronAction {
    /// Run native 2026 Rust OCR (`oar-ocr` 0.11 `PP-OCRv6` or `PP-StructureV3`) on one image.
    ///
    /// Example: shenron ocr recognize scan.jpg --size small --deposit --json
    Recognize {
        /// Path to the scan image (PNG, JPEG, WebP).
        image: PathBuf,
        /// PP-OCRv6 model size (`tiny`, `small`, `medium`).
        #[arg(long, default_value = "small")]
        size: String,
        /// Run full PP-StructureV3 document layout + Markdown analysis instead of line OCR.
        #[arg(long)]
        structure: bool,
        /// Optional canonical page ID (defaults to file stem).
        #[arg(long)]
        page_id: Option<String>,
        /// Persist the resulting OCR v2 record into the local SQLite corpus (`results.db`).
        #[arg(long)]
        deposit: bool,
        /// Corpus database. Defaults to `<state>/ocr/results.db`.
        #[arg(long)]
        db: Option<PathBuf>,
        /// Emit full `shenron.ocr.result/v2` JSON.
        #[arg(long)]
        json: bool,
    },
    /// Batch-recognize every PNG/JPEG/WebP scan in a directory with native Rust `oar-ocr` 0.11.
    ///
    /// Example: shenron ocr batch ./lots/312 --size small --deposit
    Batch {
        /// Directory containing scan images.
        dir: PathBuf,
        /// PP-OCRv6 model size (`tiny`, `small`, `medium`).
        #[arg(long, default_value = "small")]
        size: String,
        /// Run full PP-StructureV3 layout analysis.
        #[arg(long)]
        structure: bool,
        /// Persist every OCR v2 result into the local SQLite corpus.
        #[arg(long)]
        deposit: bool,
        /// Corpus database. Defaults to `<state>/ocr/results.db`.
        #[arg(long)]
        db: Option<PathBuf>,
        /// Emit summary as JSON.
        #[arg(long)]
        json: bool,
    },
    /// Show statistics from the local SQLite OCR corpus (`results.db`).
    Stats {
        /// Corpus database. Defaults to `<state>/ocr/results.db`.
        #[arg(long)]
        db: Option<PathBuf>,
        /// Emit JSON.
        #[arg(long)]
        json: bool,
    },
    /// Report native Rust OCR (`oar-ocr` 0.11), SQLite corpus and optional bridge readiness.
    ///
    /// Example: shenron ocr doctor
    Doctor,
    /// Write one databook's stored transcriptions as a `shenron`-shaped
    /// `resultats.jsonl`, without depositing anything.
    ///
    /// The file names inside it — `<databookId>-<page>.jpg` — are exactly what
    /// `shenron`'s own `depose-transcriptions.ts` parses; nothing downstream
    /// needs to know these files never existed on disk.
    ///
    /// Example: shenron ocr emit 312 --out var/shenron-bridge/312
    Emit {
        /// Databook identifier.
        id: u64,
        /// Directory to write `resultats.jsonl` into. Created if needed.
        #[arg(long)]
        out: PathBuf,
        /// Corpus database. Defaults to `<state>/ocr/results.db`.
        #[arg(long)]
        db: Option<PathBuf>,
    },
    /// Run `shenron`'s own quality judge over an emitted lot.
    ///
    /// This is the second gate: shenron's `content_score`/`is_page_furniture`
    /// already refused what it could tell was wrong, but `shenron`'s
    /// `classerDefaut` was tuned against the corpus's own history and catches
    /// what shenron's rules do not know to look for.
    ///
    /// Example: shenron ocr verify var/shenron-bridge/312
    Verify {
        /// Lot directory written by `emit`, or its `resultats.jsonl` directly.
        lot: PathBuf,
    },
    /// Emit, then hand the lot to `shenron`'s own depositor.
    ///
    /// `shenron depose` refuses a lot carrying a defect unless `--force` is
    /// passed, and resolves its own API token from `apps/site/.env` — no
    /// secret crosses from shenron into this command.
    ///
    /// Example: shenron ocr deposit 312 --apply
    Deposit {
        /// Databook identifier.
        id: u64,
        /// Send the deposit. Without it `shenron depose --simulation` runs:
        /// the quality judge and the API payload are computed, nothing is
        /// written.
        #[arg(long)]
        apply: bool,
        /// Deposit despite a quality-judge defect. `shenron`'s own escape
        /// hatch, forwarded as-is — shenron adds no separate override.
        #[arg(long)]
        force: bool,
        /// Directory to stage the bridge lot in. Defaults to
        /// `<root>/apps/site/var/shenron-bridge/<id>` inside the monorepo
        /// checkout, so `shenron`'s own tooling can find it without a path
        /// argument crossing back into shenron's tree.
        #[arg(long)]
        out: Option<PathBuf>,
        /// Corpus database. Defaults to `<state>/ocr/results.db`.
        #[arg(long)]
        db: Option<PathBuf>,
    },
    /// Deposit every databook the local corpus holds readable text for.
    ///
    /// No confirmation, no dry-run gate of its own: the safety rail is
    /// `shenron`'s own judge on every lot, run once per databook. A databook
    /// whose lot fails that judge is reported and skipped, not force-deposited
    /// — `--force` stays a per-databook, explicit choice.
    ///
    /// Example: shenron ocr pipeline --apply
    Pipeline {
        /// Send every deposit. Without it, every lot runs as a simulation.
        #[arg(long)]
        apply: bool,
        /// Corpus database. Defaults to `<state>/ocr/results.db`.
        #[arg(long)]
        db: Option<PathBuf>,
    },
}

/// Locate the Shenron source root.
///
/// `$SHENRON_ROOT` wins when set. Otherwise search current-directory ancestors
/// for the integrated monorepo layout, then for a legacy sibling checkout.
///
/// # Errors
///
/// A `miette` report naming the environment variable and supported layouts
/// when neither resolves to a real source tree.
pub(crate) fn locate() -> miette::Result<PathBuf> {
    if let Ok(explicit) = std::env::var("SHENRON_ROOT") {
        let path = PathBuf::from(explicit.trim());
        if scripts_dir(&path).is_dir() {
            return Ok(path);
        }
        return Err(miette::miette!(
            "$SHENRON_ROOT is set to {} but it has no Shenron databooks script",
            path.display()
        ));
    }
    let dir = std::env::current_dir()
        .map_err(|e| miette::miette!("locate the current directory: {e}"))?;
    for ancestor in dir.ancestors() {
        if scripts_dir(ancestor).is_dir() {
            return Ok(ancestor.to_path_buf());
        }
        // Preserve compatibility with the pre-monorepo sibling checkout.
        let candidate = ancestor.join("shenron");
        if scripts_dir(&candidate).is_dir() {
            return Ok(candidate);
        }
    }
    Err(miette::miette!(
        "no Shenron source found: set $SHENRON_ROOT or run from within the Shenron monorepo"
    ))
}

/// The directory containing Shenron's site app.
fn site_dir(shenron_root: &Path) -> PathBuf {
    let integrated = shenron_root.join("apps").join("shenron").join("site");
    if integrated.is_dir() { integrated } else { shenron_root.join("apps").join("site") }
}

/// The directory Shenron's databooks scripts live in.
fn scripts_dir(shenron_root: &Path) -> PathBuf {
    site_dir(shenron_root).join("scripts")
}

/// Make `path` absolute without requiring it to exist.
///
/// Every path this module hands to `bun` is a bridge artifact shenron wrote,
/// and `run_bun` spawns the child with its own working directory
/// (`<shenron>/apps/site`, or the legacy `<shenron>/apps/site`) — a
/// relative path built against Shenron's cwd would
/// silently resolve against the wrong tree once it crosses that boundary.
fn absolute(path: &Path) -> miette::Result<PathBuf> {
    std::path::absolute(path).map_err(|e| miette::miette!("resolve {}: {e}", path.display()))
}

/// Run `bun <script> …args` inside Shenron's site app, streaming output.
///
/// # Errors
///
/// A `miette` report when `bun` cannot be spawned, or exits non-zero.
fn run_bun(shenron_root: &Path, script: &str, args: &[&str]) -> miette::Result<()> {
    let site_dir = site_dir(shenron_root);
    let script_path = scripts_dir(shenron_root).join(script);
    let status = crate::host::bun_command_in(&site_dir, [script_path.as_os_str()])
        .args(args)
        .status()
        .map_err(|e| miette::miette!("spawn bun {}: {e}", script_path.display()))?;
    if !status.success() {
        return Err(miette::miette!("bun {} exited with {status}", script_path.display()));
    }
    Ok(())
}

/// Run an `ocr shenron` action.
pub(crate) fn run(action: ShenronAction) -> miette::Result<()> {
    match action {
        ShenronAction::Recognize { image, size, structure, page_id, deposit, db, json } => {
            recognize_one(
                &image,
                &size,
                structure,
                page_id.as_deref(),
                deposit,
                db.as_deref(),
                json,
            )
        },
        ShenronAction::Batch { dir, size, structure, deposit, db, json } => {
            recognize_batch(&dir, &size, structure, deposit, db.as_deref(), json)
        },
        ShenronAction::Stats { db, json } => {
            let store = open_store(db.as_deref())?;
            let stats = store.stats().map_err(|e| miette::miette!("ocr stats: {e}"))?;
            if json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&stats)
                        .map_err(|e| miette::miette!("serialize stats: {e}"))?
                );
            } else {
                println!(
                    "OCR SQLite store: total={} text={} no_text={} unreadable={} needs_review={} error={}",
                    stats.total(),
                    stats.text,
                    stats.no_text,
                    stats.unreadable,
                    stats.needs_review,
                    stats.processing_error
                );
            }
            Ok(())
        },
        ShenronAction::Doctor => doctor(),
        ShenronAction::Emit { id, out, db } => {
            let store = open_store(db.as_deref())?;
            let report = emit(&store, id, &out)?;
            println!(
                "wrote {} plate(s) to {} ({} skipped: {})",
                report.written,
                out.join("resultats.jsonl").display(),
                report.skipped_number + report.skipped_empty,
                skip_reasons(&report)
            );
            Ok(())
        },
        ShenronAction::Verify { lot } => {
            let shenron_root = locate()?;
            let target = if lot.is_dir() { lot.join("resultats.jsonl") } else { lot };
            let target = absolute(&target)?;
            run_bun(&shenron_root, "databooks.ts", &["verifie", &target.to_string_lossy()])
        },
        ShenronAction::Deposit { id, apply, force, out, db } => {
            let shenron_root = locate()?;
            let store = open_store(db.as_deref())?;
            let staging = match out {
                Some(path) => absolute(&path)?,
                None => shenron_root
                    .join("apps")
                    .join("site")
                    .join("var")
                    .join("shenron-bridge")
                    .join(id.to_string()),
            };
            let report = emit(&store, id, &staging)?;
            if report.written == 0 {
                println!(
                    "nothing to deposit for databook {id}: 0 plate(s) stored as readable text ({} \
                     held back: {})",
                    report.skipped_number + report.skipped_empty,
                    skip_reasons(&report)
                );
                return Ok(());
            }
            let mut args = vec!["depose".to_owned(), staging.to_string_lossy().into_owned()];
            if !apply {
                args.push("--simulation".to_owned());
            }
            if force {
                args.push("--force".to_owned());
            }
            let args_ref: Vec<&str> = args.iter().map(String::as_str).collect();
            run_bun(&shenron_root, "databooks.ts", &args_ref)
        },
        ShenronAction::Pipeline { apply, db } => pipeline(apply, db.as_deref()),
    }
}

fn parse_ocr_mode(
    size: &str,
    structure: bool,
) -> miette::Result<shenron_ocr_core::OcrPipelineMode> {
    if structure {
        return Ok(shenron_ocr_core::OcrPipelineMode::Structure);
    }
    let parsed = shenron_ocr_core::OarModelSize::parse_alias(size).ok_or_else(|| {
        miette::miette!("unknown PP-OCRv6 size '{size}' (expected: tiny, small, medium)")
    })?;
    Ok(shenron_ocr_core::OcrPipelineMode::Text(parsed))
}

fn recognize_one(
    image: &Path,
    size: &str,
    structure: bool,
    page_id: Option<&str>,
    deposit: bool,
    db: Option<&Path>,
    json: bool,
) -> miette::Result<()> {
    let mode = parse_ocr_mode(size, structure)?;
    let engine = shenron_ocr_core::NativeOcrEngine::initialize(mode)
        .map_err(|e| miette::miette!("initialize native oar-ocr 0.11: {e}"))?;
    let result = engine
        .recognize_file(image, page_id)
        .map_err(|e| miette::miette!("OCR failed on {}: {e}", image.display()))?;
    if deposit {
        let mut store = open_store(db)?;
        store
            .deposit(&result, Some("oar-ocr-0.11"))
            .map_err(|e| miette::miette!("deposit OCR result: {e}"))?;
    }
    if json {
        println!(
            "{}",
            serde_json::to_string_pretty(&result)
                .map_err(|e| miette::miette!("serialize OCR result: {e}"))?
        );
    } else {
        println!(
            "Page: {} | status={:?} | blocks={} | mean_conf={}",
            result.page_id,
            result.status,
            result.blocks.len(),
            result.quality.mean_confidence.map_or_else(|| "-".to_owned(), |c| format!("{c:.3}"))
        );
        if let Some(md) = &result.markdown {
            println!("{md}");
        }
    }
    Ok(())
}

fn recognize_batch(
    dir: &Path,
    size: &str,
    structure: bool,
    deposit: bool,
    db: Option<&Path>,
    json: bool,
) -> miette::Result<()> {
    let mode = parse_ocr_mode(size, structure)?;
    let engine = shenron_ocr_core::NativeOcrEngine::initialize(mode)
        .map_err(|e| miette::miette!("initialize native oar-ocr 0.11: {e}"))?;
    let mut store = if deposit { Some(open_store(db)?) } else { None };
    let mut files: Vec<PathBuf> = std::fs::read_dir(dir)
        .map_err(|e| miette::miette!("read {}: {e}", dir.display()))?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.is_file()
                && path.extension().and_then(|e| e.to_str()).is_some_and(|ext| {
                    matches!(ext.to_ascii_lowercase().as_str(), "png" | "jpg" | "jpeg" | "webp")
                })
        })
        .collect();
    files.sort();
    let mut ok = 0_usize;
    let mut failed = 0_usize;
    let mut results = Vec::new();
    for file in &files {
        match engine.recognize_file(file, None) {
            Ok(res) => {
                if let Some(ref mut s) = store {
                    s.deposit(&res, Some("oar-ocr-0.11"))
                        .map_err(|e| miette::miette!("deposit {}: {e}", file.display()))?;
                }
                ok += 1;
                if json {
                    results.push(res);
                } else {
                    println!(
                        "  [OK] {} -> {:?} ({} blocks)",
                        file.display(),
                        res.status,
                        res.blocks.len()
                    );
                }
            },
            Err(err) => {
                failed += 1;
                eprintln!("  [ERR] {}: {err}", file.display());
            },
        }
    }
    if json {
        println!(
            "{}",
            serde_json::to_string_pretty(&serde_json::json!({
                "dir": dir.display().to_string(),
                "total": files.len(),
                "ok": ok,
                "failed": failed,
                "deposited": deposit,
                "results": results,
            }))
            .map_err(|e| miette::miette!("serialize batch: {e}"))?
        );
    } else {
        println!("OCR batch finished: {ok}/{} succeeded ({failed} failed)", files.len());
    }
    Ok(())
}

fn doctor() -> miette::Result<()> {
    println!("native Rust OCR engine: oar-ocr 0.11 (PP-OCRv6 / PP-StructureV3 on ort 2.0)");
    match open_store(None) {
        Ok(store) => {
            if let Ok(stats) = store.stats() {
                println!(
                    "SQLite OCR corpus: ready (total={}, text={}, needs_review={})",
                    stats.total(),
                    stats.text,
                    stats.needs_review
                );
            }
        },
        Err(err) => println!("SQLite OCR corpus: unavailable ({err})"),
    }
    match locate() {
        Ok(root) => {
            println!("shenron checkout: {}", root.display());
            let has_bun = crate::host::bun_command(["--version"])
                .output()
                .is_ok_and(|output| output.status.success());
            println!("bun bridge (legacy deposit): {}", if has_bun { "yes" } else { "no" });
            let depositor = scripts_dir(&root).join("depose-transcriptions.ts");
            println!(
                "depose-transcriptions.ts: {}",
                if depositor.is_file() { "found" } else { "not present" }
            );
        },
        Err(_) => println!("shenron legacy bun bridge: not present (native Rust OCR active)"),
    }
    Ok(())
}

/// Open the corpus, creating it on first use.
fn open_store(db: Option<&Path>) -> miette::Result<OcrStore> {
    let path = match db {
        Some(path) => path.to_path_buf(),
        None => shenron_home::paths::ocr_dir()
            .map_err(|e| miette::miette!("locate the shenron state directory: {e}"))?
            .join("results.db"),
    };
    OcrStore::open(&path).map_err(|e| miette::miette!("open {}: {e}", path.display()))
}

/// What `emit` did for one databook.
///
/// Every page it looks at is already `Text`-status — `emit` queries the store
/// pre-filtered — so the only ways a page fails to become a line are the two
/// counted here.
struct EmitReport {
    written: usize,
    skipped_number: usize,
    skipped_empty: usize,
}

fn skip_reasons(report: &EmitReport) -> String {
    format!("{} without a plate number, {} empty", report.skipped_number, report.skipped_empty)
}

/// Whether `path` belongs to databook `id`'s lot, under any of the roots this
/// pipeline writes into (`ocr-lots`, `ocr-lots-mute`, `ocr-lots-oversized`,
/// …). The id must be a whole path component, not a substring: databook `3`
/// must not match a path that merely contains `312`.
fn lot_id_matches(path: &Path, id: &str) -> bool {
    path.components().any(|component| component.as_os_str() == id)
}

/// Write `<out>/resultats.jsonl` in `shenron`'s exact legacy contract:
/// `{"image":"<databookId>-<page>.jpg","text":{"kind":"text","markdown":"…"}}`.
///
/// Only pages stored as [`OcrStatus::Text`] are written — the same rule
/// `shenron dbfr push` applies, restated here because this path never
/// touches the public API and so never gets that check for free.
fn emit(store: &OcrStore, id: u64, out: &Path) -> miette::Result<EmitReport> {
    use shenron_ocr_core::store::ListFilter;

    std::fs::create_dir_all(out).map_err(|e| miette::miette!("create {}: {e}", out.display()))?;
    let id_str = id.to_string();
    let pages = store
        .list(&ListFilter::default().status(OcrStatus::Text))
        .map_err(|e| miette::miette!("read corpus: {e}"))?;

    let mut report = EmitReport { written: 0, skipped_number: 0, skipped_empty: 0 };
    let mut lines = Vec::new();
    let mut matched = 0_usize;
    for page in &pages {
        // Matches any lot root this pipeline writes into — `ocr-lots`,
        // `ocr-lots-mute` (the PP-OCR pass), `ocr-lots-oversized` — as long as
        // the databook id is one whole path component, not a substring: id 3
        // must not match a path that merely contains "312".
        if !lot_id_matches(&page.path, &id_str) {
            continue;
        }
        matched += 1;
        let Some(number) = plate_number(&page.path) else {
            report.skipped_number += 1;
            continue;
        };
        let record = store
            .record(&page.page_id, None)
            .map_err(|e| miette::miette!("{e}"))?
            .or(store.record(&page.page_id, Some("")).map_err(|e| miette::miette!("{e}"))?);
        let text = record.as_ref().and_then(|record| {
            record.markdown.clone().or_else(|| {
                let joined = record
                    .blocks
                    .iter()
                    .map(|block| block.text.as_str())
                    .collect::<Vec<_>>()
                    .join("\n");
                (!joined.trim().is_empty()).then_some(joined)
            })
        });
        match text {
            Some(text) if !text.trim().is_empty() => {
                let line = serde_json::json!({
                    "image": format!("{id}-{number}.jpg"),
                    "text": { "kind": "text", "markdown": text },
                });
                lines.push(line.to_string());
                report.written += 1;
            },
            _ => report.skipped_empty += 1,
        }
    }
    debug_assert_eq!(matched, report.written + report.skipped_number + report.skipped_empty);

    std::fs::write(out.join("resultats.jsonl"), lines.join("\n") + "\n")
        .map_err(|e| miette::miette!("write {}: {e}", out.join("resultats.jsonl").display()))?;
    Ok(report)
}

/// Deposit every databook the corpus holds readable text for.
fn pipeline(apply: bool, db: Option<&Path>) -> miette::Result<()> {
    let shenron_root = locate()?;
    let store = open_store(db)?;
    let pages = store
        .list(&shenron_ocr_core::store::ListFilter::default().status(OcrStatus::Text))
        .map_err(|e| miette::miette!("read corpus: {e}"))?;

    // The databook id is the path component right after the lot root, on
    // whichever root produced the read (`ocr-lots` for the VLM pass,
    // `ocr-lots-mute` for the PP-OCR pass over what came back empty,
    // `ocr-lots-oversized` for a lot the size gate routed around the VLM).
    let lot_roots = ["ocr-lots", "ocr-lots-mute", "ocr-lots-oversized"];
    let mut ids: Vec<u64> = pages
        .iter()
        .filter_map(|page| {
            let mut components = page.path.components().map(|c| c.as_os_str().to_string_lossy());
            while let Some(part) = components.next() {
                if lot_roots.contains(&part.as_ref()) {
                    return components.next()?.parse().ok();
                }
            }
            None
        })
        .collect();
    ids.sort_unstable();
    ids.dedup();

    if ids.is_empty() {
        println!("nothing to deposit: the corpus holds no page stored as readable text");
        return Ok(());
    }

    println!("{} databook(s) with stored text to deposit", ids.len());
    let mut deposited = 0_usize;
    let mut failed = Vec::new();
    for id in ids {
        let staging = shenron_root
            .join("apps")
            .join("site")
            .join("var")
            .join("shenron-bridge")
            .join(id.to_string());
        let report = emit(&store, id, &staging)?;
        if report.written == 0 {
            continue;
        }
        println!("--- databook {id}: {} plate(s) ---", report.written);
        let mut args = vec!["depose".to_owned(), staging.to_string_lossy().into_owned()];
        if !apply {
            args.push("--simulation".to_owned());
        }
        let args_ref: Vec<&str> = args.iter().map(String::as_str).collect();
        match run_bun(&shenron_root, "databooks.ts", &args_ref) {
            Ok(()) => deposited += report.written,
            Err(e) => {
                eprintln!("  {e}");
                failed.push(id);
            },
        }
    }

    println!("\n{deposited} plate(s) processed across databooks");
    if !failed.is_empty() {
        println!("refused by shenron's own judge (relis-les, ou --force par ouvrage): {failed:?}");
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_lot_id_must_be_a_whole_component() {
        assert!(lot_id_matches(Path::new("var/ocr-lots/312/0003.jpg"), "312"));
        assert!(lot_id_matches(Path::new("var/ocr-lots-mute/312/0003.jpg"), "312"));
        // `3` must not match a path that merely contains "312" as a substring
        // of a different component.
        assert!(!lot_id_matches(Path::new("var/ocr-lots/312/0003.jpg"), "3"));
        assert!(!lot_id_matches(Path::new("var/ocr-lots/29/0003.jpg"), "312"));
    }

    #[test]
    fn absolute_leaves_an_already_absolute_path_alone() {
        let input = if cfg!(windows) { "C:\\a\\b" } else { "/a/b" }; // paths:ok
        let resolved = absolute(Path::new(input)).unwrap();
        assert!(resolved.is_absolute());
    }
}
