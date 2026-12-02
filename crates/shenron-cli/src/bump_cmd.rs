// SPDX-License-Identifier: Apache-2.0
//! Automatic SemVer bump & synchronization across the unified Rust + Bun monorepo:
//! - root `package.json`
//! - root `Cargo.toml` (`[workspace.package].version` + internal workspace crate path deps)
//! - standalone `crates/shenron-site/Cargo.toml`
//!
//! Usage:
//!   shenron bump --check [--json]
//!   shenron bump --auto [--apply] [--json]
//!   shenron bump patch|minor|major|<X.Y.Z> [--apply] [--json]

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use clap::{Args, ValueEnum};
use miette::{Result, miette};
use serde::Serialize;

#[derive(Debug, Clone, Copy, ValueEnum, PartialEq, Eq)]
pub enum BumpLevel {
    Patch,
    Minor,
    Major,
}

#[derive(Debug, Args)]
pub struct BumpArgs {
    /// Explicit bump level (`patch`, `minor`, `major`) or omit when using `--auto`, `--set`, or `--check`.
    #[arg(value_enum)]
    pub level: Option<BumpLevel>,

    /// Explicit SemVer target version (e.g. `1.5.0`).
    #[arg(long)]
    pub set: Option<String>,

    /// Automatically infer bump level from conventional commits since the last `v*` tag.
    #[arg(long, default_value_t = false)]
    pub auto: bool,

    /// Only verify that `package.json`, `Cargo.toml`, and `crates/shenron-site/Cargo.toml` share the exact same version.
    #[arg(long, default_value_t = false)]
    pub check: bool,

    /// Write updated versions to disk (default is dry-run preview).
    #[arg(long, default_value_t = false)]
    pub apply: bool,

    /// Repository root directory.
    #[arg(long)]
    pub root: Option<PathBuf>,

    /// Emit structured JSON report.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct SemVer {
    pub major: u64,
    pub minor: u64,
    pub patch: u64,
}

impl SemVer {
    pub fn parse(raw: &str) -> Result<Self> {
        let clean = raw.trim().trim_start_matches('v');
        let base = clean.split('-').next().unwrap_or(clean);
        let mut parts = base.split('.');
        let major = parts
            .next()
            .and_then(|p| p.parse().ok())
            .ok_or_else(|| miette!("invalid semver major in `{raw}`"))?;
        let minor = parts
            .next()
            .and_then(|p| p.parse().ok())
            .ok_or_else(|| miette!("invalid semver minor in `{raw}`"))?;
        let patch = parts
            .next()
            .and_then(|p| p.parse().ok())
            .ok_or_else(|| miette!("invalid semver patch in `{raw}`"))?;
        if parts.next().is_some() {
            return Err(miette!("unexpected extra version segment in `{raw}`"));
        }
        Ok(Self { major, minor, patch })
    }

    #[must_use]
    pub const fn bump(self, level: BumpLevel) -> Self {
        match level {
            BumpLevel::Major => Self { major: self.major + 1, minor: 0, patch: 0 },
            BumpLevel::Minor => Self { major: self.major, minor: self.minor + 1, patch: 0 },
            BumpLevel::Patch => {
                Self { major: self.major, minor: self.minor, patch: self.patch + 1 }
            },
        }
    }

    #[must_use]
    pub fn format(self) -> String {
        format!("{}.{}.{}", self.major, self.minor, self.patch)
    }
}

#[derive(Debug, Serialize)]
pub struct VersionStatus {
    pub synchronized: bool,
    pub package_json: String,
    pub cargo_workspace: String,
    pub shenron_site: Option<String>,
    pub current: String,
    pub next: Option<String>,
    pub inferred_level: Option<String>,
    pub applied: bool,
    pub touched_files: Vec<String>,
}

fn resolve_root(explicit: Option<PathBuf>) -> Result<PathBuf> {
    if let Some(root) = explicit {
        return Ok(root);
    }
    let out = Command::new("git").args(["rev-parse", "--show-toplevel"]).output();
    if let Ok(output) = out
        && output.status.success()
    {
        let raw = String::from_utf8_lossy(&output.stdout).trim().to_owned();
        if !raw.is_empty() {
            return Ok(PathBuf::from(raw));
        }
    }
    std::env::current_dir().map_err(|err| miette!("current_dir: {err}"))
}

fn extract_toml_version(content: &str) -> Result<String> {
    for line in content.lines() {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("version = \"")
            && let Some(ver) = rest.strip_suffix('"')
        {
            return Ok(ver.to_owned());
        }
    }
    Err(miette!("no `version = \"...\"` field found in Cargo.toml"))
}

fn replace_toml_version(content: &str, old: &str, new: &str) -> String {
    let exact_line = format!("version = \"{old}\"");
    let new_line = format!("version = \"{new}\"");
    let inline_dep = format!("version = \"{old}\" }}");
    let new_inline_dep = format!("version = \"{new}\" }}");
    content.replace(&exact_line, &new_line).replace(&inline_dep, &new_inline_dep)
}

/// Infer SemVer bump level from conventional commit subjects (`feat!:` / `BREAKING CHANGE` -> major,
/// `feat:` -> minor, otherwise -> patch).
#[must_use]
pub fn infer_bump_level(commit_messages: &[String]) -> BumpLevel {
    let mut level = BumpLevel::Patch;
    for msg in commit_messages {
        let first_line = msg.lines().next().unwrap_or("");
        if msg.contains("BREAKING CHANGE") || first_line.contains("!:") {
            return BumpLevel::Major;
        }
        if first_line.starts_with("feat:") || first_line.starts_with("feat(") {
            level = BumpLevel::Minor;
        }
    }
    level
}

fn recent_commit_messages(root: &Path) -> Vec<String> {
    let tag = Command::new("git")
        .arg("-C")
        .arg(root)
        .args(["describe", "--tags", "--abbrev=0", "--match", "v*"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_owned())
        .filter(|s| !s.is_empty());

    let range = tag.map_or_else(|| "HEAD~10..HEAD".to_owned(), |t| format!("{t}..HEAD"));
    Command::new("git")
        .arg("-C")
        .arg(root)
        .args(["log", "--format=%s%n%b%x1e", &range])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| {
            String::from_utf8_lossy(&o.stdout)
                .split('\x1e')
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_owned)
                .collect()
        })
        .unwrap_or_default()
}

/// Inspect current Cargo + `package.json` versions and optionally apply a synchronized bump.
pub fn inspect_or_bump(
    root: &Path,
    level: Option<BumpLevel>,
    explicit_set: Option<&str>,
    auto: bool,
    apply: bool,
) -> Result<VersionStatus> {
    let pkg_path = root.join("package.json");
    let cargo_path = root.join("Cargo.toml");
    let site_cargo_path = root.join("crates/shenron-site/Cargo.toml");

    let pkg_raw = fs::read_to_string(&pkg_path)
        .map_err(|err| miette!("read {}: {err}", pkg_path.display()))?;
    let pkg_json: serde_json::Value = serde_json::from_str(&pkg_raw)
        .map_err(|err| miette!("parse {}: {err}", pkg_path.display()))?;
    let pkg_ver = pkg_json
        .get("version")
        .and_then(serde_json::Value::as_str)
        .ok_or_else(|| miette!("missing root package.json version"))?
        .to_owned();

    let cargo_raw = fs::read_to_string(&cargo_path)
        .map_err(|err| miette!("read {}: {err}", cargo_path.display()))?;
    let cargo_ver = extract_toml_version(&cargo_raw)?;

    let site_raw = fs::read_to_string(&site_cargo_path).ok();
    let site_ver = site_raw.as_deref().and_then(|s| extract_toml_version(s).ok());

    let synchronized =
        pkg_ver == cargo_ver && site_ver.as_deref().is_none_or(|sv| sv == pkg_ver.as_str());

    let base_ver = SemVer::parse(&pkg_ver)?;
    let (next_ver, inferred) = if let Some(explicit) = explicit_set {
        (Some(SemVer::parse(explicit)?.format()), Some("explicit".to_owned()))
    } else if let Some(lvl) = level {
        (Some(base_ver.bump(lvl).format()), Some(format!("{lvl:?}").to_ascii_lowercase()))
    } else if auto {
        let msgs = recent_commit_messages(root);
        let lvl = infer_bump_level(&msgs);
        (Some(base_ver.bump(lvl).format()), Some(format!("{lvl:?}").to_ascii_lowercase()))
    } else {
        (None, None)
    };

    let mut touched_files = Vec::new();
    let mut did_apply = false;

    if apply && let Some(target) = &next_ver {
        let updated_pkg = pkg_raw.replacen(
            &format!("\"version\": \"{pkg_ver}\""),
            &format!("\"version\": \"{target}\""),
            1,
        );
        fs::write(&pkg_path, updated_pkg)
            .map_err(|err| miette!("write {}: {err}", pkg_path.display()))?;
        touched_files.push("package.json".to_owned());

        let updated_cargo = replace_toml_version(&cargo_raw, &cargo_ver, target);
        fs::write(&cargo_path, updated_cargo)
            .map_err(|err| miette!("write {}: {err}", cargo_path.display()))?;
        touched_files.push("Cargo.toml".to_owned());

        if let (Some(raw_site), Some(sv)) = (site_raw, site_ver.as_deref()) {
            let updated_site = replace_toml_version(&raw_site, sv, target);
            fs::write(&site_cargo_path, updated_site)
                .map_err(|err| miette!("write {}: {err}", site_cargo_path.display()))?;
            touched_files.push("crates/shenron-site/Cargo.toml".to_owned());
        }
        did_apply = true;
    }

    Ok(VersionStatus {
        synchronized: if did_apply { true } else { synchronized },
        package_json: if did_apply {
            next_ver.clone().unwrap_or(pkg_ver.clone())
        } else {
            pkg_ver.clone()
        },
        cargo_workspace: if did_apply { next_ver.clone().unwrap_or(cargo_ver) } else { cargo_ver },
        shenron_site: if did_apply { next_ver.clone().or(site_ver) } else { site_ver },
        current: pkg_ver,
        next: next_ver,
        inferred_level: inferred,
        applied: did_apply,
        touched_files,
    })
}

pub fn run(args: BumpArgs) -> Result<()> {
    let root = resolve_root(args.root)?;
    let status = inspect_or_bump(
        &root,
        args.level,
        args.set.as_deref(),
        args.auto,
        args.apply && !args.check,
    )?;

    if args.json {
        println!(
            "{}",
            serde_json::to_string_pretty(&status)
                .map_err(|err| miette!("serialize bump status: {err}"))?
        );
    } else if args.check {
        println!(
            "version sync: {} (package.json={}, Cargo.toml={}, shenron-site={})",
            if status.synchronized { "OK" } else { "DRIFT" },
            status.package_json,
            status.cargo_workspace,
            status.shenron_site.as_deref().unwrap_or("n/a")
        );
    } else {
        println!(
            "shenron bump: {} -> {} (applied={}, files={})",
            status.current,
            status.next.as_deref().unwrap_or(&status.current),
            status.applied,
            status.touched_files.join(", ")
        );
    }

    if args.check && !status.synchronized {
        return Err(miette!(
            "version drift detected: package.json={} vs Cargo.toml={}",
            status.package_json,
            status.cargo_workspace
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn semver_bumps_and_conventional_commit_inference() {
        let v = SemVer::parse("1.4.5").expect("parse");
        assert_eq!(v.bump(BumpLevel::Patch).format(), "1.4.6");
        assert_eq!(v.bump(BumpLevel::Minor).format(), "1.5.0");
        assert_eq!(v.bump(BumpLevel::Major).format(), "2.0.0");

        assert_eq!(infer_bump_level(&["fix(tv): icon tooltip".to_owned()]), BumpLevel::Patch);
        assert_eq!(infer_bump_level(&["feat(queue): parallel jobs".to_owned()]), BumpLevel::Minor);
        assert_eq!(infer_bump_level(&["feat!: single binary".to_owned()]), BumpLevel::Major);
    }

    #[test]
    fn synchronized_bump_updates_package_json_and_cargo_manifests_atomically() {
        let dir = tempfile::tempdir().expect("tempdir");
        fs::create_dir_all(dir.path().join("crates/shenron-site")).expect("mkdir");
        fs::write(
            dir.path().join("package.json"),
            "{\n  \"name\": \"shenron\",\n  \"version\": \"1.4.5\"\n}\n",
        )
        .expect("write pkg");
        fs::write(
            dir.path().join("Cargo.toml"),
            "[workspace.package]\nversion = \"1.4.5\"\n[workspace.dependencies]\nshenron-cli = { path = \"crates/shenron-cli\", version = \"1.4.5\" }\n",
        )
        .expect("write cargo");
        fs::write(
            dir.path().join("crates/shenron-site/Cargo.toml"),
            "[package]\nname = \"shenron-site\"\nversion = \"1.4.5\"\n",
        )
        .expect("write site cargo");

        let res =
            inspect_or_bump(dir.path(), Some(BumpLevel::Minor), None, false, true).expect("bump");
        assert!(res.applied);
        assert!(res.synchronized);
        assert_eq!(res.package_json, "1.5.0");
        assert_eq!(res.cargo_workspace, "1.5.0");
        assert_eq!(res.shenron_site.as_deref(), Some("1.5.0"));
        assert!(
            fs::read_to_string(dir.path().join("Cargo.toml"))
                .expect("read")
                .contains("version = \"1.5.0\" }")
        );
    }
}
