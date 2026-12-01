// SPDX-License-Identifier: Apache-2.0
#![forbid(unsafe_code)]
//! Reverse-engineering archive scanner subcommand (`shenron re scan`).

use std::path::PathBuf;

use clap::{Args, Subcommand};
use miette::{IntoDiagnostic, Result};

/// Dragon Ball game archive reverse-engineering commands (`shenron-cri` + `shenron-pak`).
#[derive(Debug, Subcommand)]
pub enum ReAction {
    /// Recursively scan a game directory for CRIWARE `.cpk` and Unreal Engine `.pak` archives.
    Scan(ScanArgs),
}

#[derive(Debug, Args)]
pub struct ScanArgs {
    /// Root directory containing Dragon Ball game archives (`.cpk`, `.pak`).
    pub path: PathBuf,
    /// Emit machine-readable JSON output.
    #[arg(long)]
    pub json: bool,
}

pub fn run(action: ReAction) -> Result<()> {
    match action {
        ReAction::Scan(args) => run_scan(&args),
    }
}

fn run_scan(args: &ScanArgs) -> Result<()> {
    let reports = shenron_re::scan_dragon_ball_archives(&args.path).into_diagnostic()?;
    if args.json {
        let out = serde_json::to_string_pretty(&reports).into_diagnostic()?;
        println!("{out}");
        return Ok(());
    }
    if reports.is_empty() {
        println!("No .cpk or .pak archives found under {}", args.path.display());
        return Ok(());
    }
    println!("Found {} Dragon Ball archive(s) under {}:", reports.len(), args.path.display());
    for report in &reports {
        println!(
            "  - [{:?}] {} ({} bytes, {} entries)",
            report.kind, report.path, report.byte_len, report.entry_count
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scan_handles_empty_directory_without_error() {
        let dir = tempfile::tempdir().expect("create temp dir");
        let args = ScanArgs {
            path: dir.path().to_path_buf(),
            json: true,
        };
        assert!(run_scan(&args).is_ok());
    }
}
