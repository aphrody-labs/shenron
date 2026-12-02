// SPDX-License-Identifier: Apache-2.0
//! Automatic SemVer bump & synchronization across the unified Rust + Bun monorepo:
//! - root `package.json`
//! - root `Cargo.toml` (`[workspace.package].version` + internal workspace crate path deps)
//! - every `apps/*/package.json` and `packages/*/package.json` carrying a `version`
//! - every `crates/*/Cargo.toml` that declares its own literal `version` (crates excluded from the workspace)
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

    /// Only verify that root `package.json`, `Cargo.toml` and every member manifest share the exact same version.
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
    /// Member manifests (relative path, version) that differ from root `package.json`.
    pub drift: Vec<(String, String)>,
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

/// Member manifests that carry their own version: `apps/*` and `packages/*` `package.json`
/// files with a `version` field, and `crates/*/Cargo.toml` files with a literal `version` line.
fn member_manifests(root: &Path) -> Vec<(String, String, String)> {
    let mut out = Vec::new();
    for (dir, file) in
        [("apps", "package.json"), ("packages", "package.json"), ("crates", "Cargo.toml")]
    {
        let Ok(entries) = fs::read_dir(root.join(dir)) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path().join(file);
            let Ok(raw) = fs::read_to_string(&path) else {
                continue;
            };
            let version = if file == "Cargo.toml" {
                raw.lines()
                    .find_map(|l| l.strip_prefix("version = \"").and_then(|r| r.strip_suffix('"')))
                    .map(str::to_owned)
            } else {
                serde_json::from_str::<serde_json::Value>(&raw).ok().and_then(|v| {
                    v.get("version").and_then(serde_json::Value::as_str).map(str::to_owned)
                })
            };
            if let Some(version) = version {
                let rel = format!("{dir}/{}/{file}", entry.file_name().to_string_lossy());
                out.push((rel, version, raw));
            }
        }
    }
    out.sort();
    out
}

fn write_version(root: &Path, rel: &str, raw: &str, old: &str, new: &str) -> Result<()> {
    let updated = if rel.ends_with(".json") {
        raw.replacen(&format!("\"version\": \"{old}\""), &format!("\"version\": \"{new}\""), 1)
    } else {
        raw.replacen(&format!("\nversion = \"{old}\"\n"), &format!("\nversion = \"{new}\"\n"), 1)
    };
    let path = root.join(rel);
    fs::write(&path, updated).map_err(|err| miette!("write {}: {err}", path.display()))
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

    let members = member_manifests(root);
    let drift: Vec<(String, String)> = members
        .iter()
        .filter(|(_, version, _)| *version != pkg_ver)
        .map(|(rel, version, _)| (rel.clone(), version.clone()))
        .collect();
    let synchronized = pkg_ver == cargo_ver && drift.is_empty();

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
    let applied = apply && next_ver.is_some();
    if applied && let Some(target) = &next_ver {
        write_version(root, "package.json", &pkg_raw, &pkg_ver, target)?;
        touched_files.push("package.json".to_owned());

        let updated_cargo = replace_toml_version(&cargo_raw, &cargo_ver, target);
        fs::write(&cargo_path, updated_cargo)
            .map_err(|err| miette!("write {}: {err}", cargo_path.display()))?;
        touched_files.push("Cargo.toml".to_owned());

        for (rel, version, raw) in &members {
            write_version(root, rel, raw, version, target)?;
            touched_files.push(rel.clone());
        }
    }

    Ok(VersionStatus {
        synchronized: applied || synchronized,
        package_json: next_ver.clone().filter(|_| applied).unwrap_or_else(|| pkg_ver.clone()),
        cargo_workspace: next_ver.clone().filter(|_| applied).unwrap_or(cargo_ver),
        drift: if applied { Vec::new() } else { drift },
        current: pkg_ver,
        next: next_ver,
        inferred_level: inferred,
        applied,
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
            "version sync: {} (package.json={}, Cargo.toml={}){}",
            if status.synchronized { "OK" } else { "DRIFT" },
            status.package_json,
            status.cargo_workspace,
            status
                .drift
                .iter()
                .map(|(rel, version)| format!("\n  drift: {rel}={version}"))
                .collect::<String>()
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
            "version drift detected: package.json={} vs Cargo.toml={} ({} member manifest(s) differ)",
            status.package_json,
            status.cargo_workspace,
            status.drift.len()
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
        fs::create_dir_all(dir.path().join("apps/site")).expect("mkdir");
        fs::create_dir_all(dir.path().join("crates/shenron-cli")).expect("mkdir");
        fs::write(
            dir.path().join("apps/site/package.json"),
            "{\n  \"name\": \"site\",\n  \"version\": \"1.4.4\"\n}\n",
        )
        .expect("write site pkg");
        fs::write(
            dir.path().join("crates/shenron-cli/Cargo.toml"),
            "[package]\nname = \"shenron-cli\"\nversion.workspace = true\n",
        )
        .expect("write cli cargo");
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

        let check = inspect_or_bump(dir.path(), None, None, false, false).expect("check");
        assert!(!check.synchronized);
        assert_eq!(check.drift, vec![("apps/site/package.json".to_owned(), "1.4.4".to_owned())]);

        let res =
            inspect_or_bump(dir.path(), Some(BumpLevel::Minor), None, false, true).expect("bump");
        assert!(res.applied);
        assert!(res.synchronized);
        assert_eq!(res.package_json, "1.5.0");
        assert_eq!(res.cargo_workspace, "1.5.0");
        assert!(
            fs::read_to_string(dir.path().join("crates/shenron-site/Cargo.toml"))
                .expect("read")
                .contains("version = \"1.5.0\"")
        );
        assert!(
            fs::read_to_string(dir.path().join("apps/site/package.json"))
                .expect("read")
                .contains("\"version\": \"1.5.0\"")
        );
        assert!(
            inspect_or_bump(dir.path(), None, None, false, false).expect("recheck").synchronized
        );
        assert!(
            fs::read_to_string(dir.path().join("Cargo.toml"))
                .expect("read")
                .contains("version = \"1.5.0\" }")
        );
    }
}
