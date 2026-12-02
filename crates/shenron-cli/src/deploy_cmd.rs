// SPDX-License-Identifier: Apache-2.0
//! Full-Rust infrastructure, change-detection, packaging, and native systemd deployment engine.
//!
//! Replaces all legacy Bash, PowerShell, and JS/TS deployment scripts (`scripts/deploy/release.sh`,
//! `scripts/deploy/environment.ts`, `scripts/deploy/lanes.ts`, `scripts/deploy/native-artifacts.ts`,
//! `scripts/ops/cutover-systemd-prd.ts`) with deterministic, unit-tested
//! Rust subcommands embedded in the single self-hostable `shenron` binary:
//!
//! - `shenron deploy check`           verify `infra/environment.json`, systemd hardening, zero Docker/Bash/PS1 infra, git classification
//! - `shenron deploy plan`            compute changed lanes, holds, infra notices, and unclassified paths between two git revisions
//! - `shenron deploy build`           run preflight check and compile the single self-hostable `shenron` binary
//! - `shenron deploy stage-native`    stage compiled Rust native binaries (`shenron`, `shenron-mcp`, `libshenron_ffi.so`, `koharu-sdk`)
//! - `shenron deploy cloudflare`      deploy the `shenron-site` / `shenron-cdn` Workers declared in `infra/cloudflare.json`
//!
//! n3 is never reached over SSH: `scripts/release/publish-server.ts` uploads the Rust and bot lanes to
//! R2 and `shenron-pull.timer` on n3 (`scripts/release/pull-server.ts`) activates them.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use clap::{Args, Subcommand, ValueEnum};
use miette::{Result, miette};
use serde::{Deserialize, Serialize};

#[derive(Debug, Subcommand)]
pub enum DeployAction {
    /// Verify `infra/environment.json`, systemd units, zero Docker/Bash/PS1 infra, and tracked path classification.
    Check(CheckArgs),
    /// Plan which lanes/services change between two git revisions (`--base` -> `--head`).
    Plan(PlanArgs),
    /// Run `check` and build the unified self-hostable `shenron` Rust binary.
    Build(BuildArgs),
    /// Stage compiled native Rust artifacts into `dist/` for release packaging.
    StageNative(StageNativeArgs),
    /// Deploy Cloudflare Workers (`shenron-site` and/or `shenron-cdn`) driven by `infra/cloudflare.json`.
    Cloudflare(CloudflareDeployArgs),
}

#[derive(Debug, Args)]
pub struct CheckArgs {
    /// Repository root directory (defaults to current directory or git top-level).
    #[arg(long)]
    pub root: Option<PathBuf>,

    /// Also verify that the local Bun binary reports a canary channel build.
    #[arg(long, default_value_t = false)]
    pub verify_host: bool,

    /// Emit structured JSON report.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Args)]
pub struct PlanArgs {
    /// Base git revision (default: `HEAD~1`).
    #[arg(long, default_value = "HEAD~1")]
    pub base: String,

    /// Target git revision (default: `HEAD`).
    #[arg(long, default_value = "HEAD")]
    pub head: String,

    /// Repository root directory.
    #[arg(long)]
    pub root: Option<PathBuf>,

    /// Emit structured JSON plan.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Args)]
pub struct BuildArgs {
    /// Rust target triple (optional; defaults to host target).
    #[arg(long)]
    pub target: Option<String>,

    /// Cargo profile (`release` or `production`).
    #[arg(long, default_value = "release")]
    pub profile: String,

    /// Skip `deploy check` preflight.
    #[arg(long, default_value_t = false)]
    pub skip_check: bool,
}

#[derive(Debug, Args)]
pub struct StageNativeArgs {
    /// Target triple directory under `target/` (default: `x86_64-unknown-linux-gnu`).
    #[arg(long, default_value = "x86_64-unknown-linux-gnu")]
    pub triple: String,

    /// Cargo profile directory (`production` or `release`).
    #[arg(long, default_value = "release")]
    pub profile: String,

    /// Output staging directory.
    #[arg(long, default_value = "dist/native")]
    pub out_dir: PathBuf,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum CloudflareTarget {
    All,
    Site,
    Cdn,
}

#[derive(Debug, Args)]
pub struct CloudflareDeployArgs {
    /// Repository root directory (defaults to git top-level).
    #[arg(long)]
    pub root: Option<PathBuf>,

    /// Which Cloudflare Workers to deploy (`all`, `site`, or `cdn`).
    #[arg(long, value_enum, default_value_t = CloudflareTarget::All)]
    pub target: CloudflareTarget,

    /// Run `hurl --test infra/hurl/shenron-health.hurl` after deployment.
    #[arg(long, default_value_t = true)]
    pub verify: bool,

    /// Execute the deployment (omit for safe read-only dry-run plan).
    #[arg(long, default_value_t = false)]
    pub apply: bool,
}

#[derive(Debug, Deserialize)]
struct EnvManifest {
    primary: String,
    toolchain: EnvToolchain,
    #[serde(rename = "deployCheck")]
    deploy_check: EnvDeployCheck,
    lanes: BTreeMap<String, EnvLane>,
    classification: EnvClassification,
}

/// `deployCheck` of `infra/environment.json`, shared with `scripts/audit/check-deploy-env.ts`.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EnvDeployCheck {
    retired_paths: Vec<String>,
    required_units: BTreeMap<String, Vec<String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EnvToolchain {
    bun_channel: Option<String>,
    bun_source: Option<String>,
    bun: Option<String>,
    bun_revision: Option<String>,
    bun_sha256: Option<String>,
}

#[derive(Debug, Deserialize)]
struct EnvLane {
    workspace: Option<String>,
    inputs: Vec<String>,
    services: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EnvClassification {
    no_deploy: Vec<String>,
    #[serde(default)]
    ignore_in_keys: Vec<String>,
    #[serde(default)]
    holds: BTreeMap<String, serde_json::Value>,
    #[serde(default)]
    infra_notices: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct CheckReport {
    pub ok: bool,
    pub primary: String,
    pub bun_channel: String,
    pub units_checked: usize,
    pub tracked_top_level: usize,
    pub problems: Vec<String>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct DeployPlan {
    pub base: String,
    pub head: String,
    pub changed_files: usize,
    pub lanes: Vec<String>,
    pub services: Vec<String>,
    pub holds: BTreeMap<String, Vec<String>>,
    pub infra_notices: Vec<String>,
    pub unclassified: Vec<String>,
}

pub fn run(action: DeployAction) -> Result<()> {
    match action {
        DeployAction::Check(args) => run_check(args),
        DeployAction::Plan(args) => run_plan(args),
        DeployAction::Build(args) => run_build(args),
        DeployAction::StageNative(args) => run_stage_native(args),
        DeployAction::Cloudflare(args) => run_cloudflare(args),
    }
}

fn resolve_repo_root(explicit: Option<PathBuf>) -> Result<PathBuf> {
    if let Some(root) = explicit {
        return Ok(root);
    }
    let output = Command::new("git")
        .args(["rev-parse", "--show-toplevel"])
        .output()
        .map_err(|err| miette!("git rev-parse --show-toplevel: {err}"))?;
    if output.status.success() {
        let raw = String::from_utf8_lossy(&output.stdout).trim().to_owned();
        if !raw.is_empty() {
            return Ok(PathBuf::from(raw));
        }
    }
    std::env::current_dir().map_err(|err| miette!("current_dir: {err}"))
}

fn git_lines(root: &Path, args: &[&str]) -> Result<Vec<String>> {
    let output = Command::new("git")
        .arg("-C")
        .arg(root)
        .args(args)
        .output()
        .map_err(|err| miette!("git {}: {err}", args.join(" ")))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(miette!("git {} failed: {}", args.join(" "), stderr.trim()));
    }
    Ok(String::from_utf8_lossy(&output.stdout)
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(str::to_owned)
        .collect())
}

fn load_manifest(root: &Path) -> Result<EnvManifest> {
    let path = root.join("infra/environment.json");
    let raw = fs::read_to_string(&path).map_err(|err| miette!("read {}: {err}", path.display()))?;
    serde_json::from_str(&raw).map_err(|err| miette!("parse {}: {err}", path.display()))
}

fn known_top_level_entries(manifest: &EnvManifest) -> BTreeSet<String> {
    let mut known = BTreeSet::new();
    for entry in &manifest.classification.no_deploy {
        if let Some(top) = entry.split('/').next() {
            known.insert(top.trim_end_matches('?').to_owned());
        }
    }
    for lane in manifest.lanes.values() {
        if let Some(ws) = &lane.workspace
            && let Some(top) = ws.split('/').next()
        {
            known.insert(top.to_owned());
        }
        for input in &lane.inputs {
            if let Some(top) = input.split('/').next() {
                known.insert(top.trim_end_matches('?').to_owned());
            }
        }
    }
    // Workspace packages (`packages/*`) and apps (`apps/*`) are transitively resolved by workspaces.
    known.insert("packages".to_owned());
    known.insert("apps".to_owned());
    known
}

/// Validate `infra/environment.json`, zero retired Docker/Bash/PS1 infra, systemd hardening,
/// and top-level git path classification.
pub fn validate_environment(root: &Path) -> Result<CheckReport> {
    let manifest = load_manifest(root)?;
    let mut problems = Vec::new();

    if manifest.primary != "native" {
        problems.push(format!(
            "infra/environment.json primary must be `native`, found `{}`",
            manifest.primary
        ));
    }
    if manifest.toolchain.bun_channel.as_deref() != Some("canary") {
        problems.push("toolchain.bunChannel must be `canary`".to_owned());
    }
    if manifest.toolchain.bun_source.as_deref() != Some("oven-sh/bun") {
        problems.push("toolchain.bunSource must be `oven-sh/bun`".to_owned());
    }
    if manifest.toolchain.bun.is_some()
        || manifest.toolchain.bun_revision.is_some()
        || manifest.toolchain.bun_sha256.is_some()
    {
        problems.push(
            "hardcoded Bun version/revision/sha256 pin found in infra/environment.json".to_owned(),
        );
    }

    for retired in &manifest.deploy_check.retired_paths {
        if root.join(retired).exists() {
            problems.push(format!("retired path reintroduced: {retired}"));
        }
    }

    for (unit_rel, required_lines) in &manifest.deploy_check.required_units {
        let unit_path = root.join(unit_rel);
        match fs::read_to_string(&unit_path) {
            Ok(body) => {
                for line in required_lines {
                    if !body.contains(line.as_str()) {
                        problems.push(format!(
                            "{unit_rel} missing required hardening/exec line `{line}`"
                        ));
                    }
                }
            },
            Err(_) => problems.push(format!("missing required systemd unit: {unit_rel}")),
        }
    }

    let tracked = git_lines(root, &["ls-tree", "--name-only", "HEAD"]).unwrap_or_default();
    let known = known_top_level_entries(&manifest);
    for entry in &tracked {
        if !known.contains(entry) {
            problems.push(format!(
                "unclassified top-level tracked path: {entry} (add to infra/environment.json)"
            ));
        }
    }

    Ok(CheckReport {
        ok: problems.is_empty(),
        primary: manifest.primary,
        bun_channel: manifest.toolchain.bun_channel.unwrap_or_default(),
        units_checked: manifest.deploy_check.required_units.len(),
        tracked_top_level: tracked.len(),
        problems,
    })
}

fn run_check(args: CheckArgs) -> Result<()> {
    let root = resolve_repo_root(args.root)?;
    let mut report = validate_environment(&root)?;

    if args.verify_host {
        let out = Command::new("bun").arg("--revision").output();
        match out {
            Ok(res) if res.status.success() => {
                let ver = String::from_utf8_lossy(&res.stdout).trim().to_owned();
                if !ver.contains("canary") {
                    report
                        .problems
                        .push(format!("host Bun `{ver}` is not on upstream canary channel"));
                    report.ok = false;
                }
            },
            Ok(res) => {
                report.problems.push(format!("bun --version failed with status {}", res.status));
                report.ok = false;
            },
            Err(err) => {
                report.problems.push(format!("failed to invoke bun --version: {err}"));
                report.ok = false;
            },
        }
    }

    if args.json {
        println!(
            "{}",
            serde_json::to_string_pretty(&report)
                .map_err(|err| miette!("serialize check report: {err}"))?
        );
    } else if report.ok {
        println!(
            "shenron deploy check: OK (primary={}, bun={}, units={}, tracked={})",
            report.primary, report.bun_channel, report.units_checked, report.tracked_top_level
        );
    } else {
        for problem in &report.problems {
            eprintln!("error: {problem}");
        }
    }

    if report.ok {
        Ok(())
    } else {
        Err(miette!("{} deploy check violation(s)", report.problems.len()))
    }
}

fn is_ignored_path(path: &str, patterns: &[String]) -> bool {
    for pattern in patterns {
        match pattern.as_str() {
            "**/test/**" if path.starts_with("test/") || path.contains("/test/") => return true,
            "**/tests/**" if path.starts_with("tests/") || path.contains("/tests/") => return true,
            "**/__tests__/**" if path.starts_with("__tests__/") || path.contains("/__tests__/") => {
                return true;
            },
            p if p.starts_with("**/*.") && path.ends_with(&p[3..]) => return true,
            _ => {},
        }
    }
    false
}

/// Pure function classifying a list of changed repository-relative paths against the manifest.
fn classify_changed_paths(
    manifest: &EnvManifest,
    base: &str,
    head: &str,
    changed: &[String],
) -> DeployPlan {
    let known = known_top_level_entries(manifest);
    let mut lanes = BTreeSet::new();
    let mut services = BTreeSet::new();
    let mut holds: BTreeMap<String, Vec<String>> = BTreeMap::new();
    let mut infra_notices = BTreeSet::new();
    let mut unclassified = Vec::new();

    for path in changed {
        let top = path.split('/').next().unwrap_or(path);
        if !known.contains(top) {
            unclassified.push(path.clone());
        }
        if is_ignored_path(path, &manifest.classification.ignore_in_keys) {
            continue;
        }
        if path == "infra/systemd/shenron-site.service" {
            lanes.insert("site".to_owned());
            services.insert("site".to_owned());
        } else if path == "infra/systemd/shenron-bot.service" {
            lanes.insert("bot".to_owned());
            services.insert("bot".to_owned());
        } else if path.starts_with("infra/systemd/")
            || path.starts_with("crates/")
            || path == "Cargo.toml"
            || path == "Cargo.lock"
        {
            lanes.insert("rust".to_owned());
            services.insert("backend".to_owned());
        }
        for (lane_name, lane) in &manifest.lanes {
            let matches_ws = lane
                .workspace
                .as_deref()
                .is_some_and(|ws| path == ws || path.starts_with(&format!("{ws}/")));
            let matches_input = lane.inputs.iter().any(|inp| {
                let clean = inp.trim_end_matches('?');
                path == clean || path.starts_with(&format!("{clean}/"))
            });
            if matches_ws || matches_input {
                lanes.insert(lane_name.clone());
                for svc in &lane.services {
                    services.insert(svc.clone());
                }
            }
        }
        for (hold_name, val) in &manifest.classification.holds {
            if hold_name.starts_with('$') {
                continue;
            }
            if let Some(arr) = val.as_array() {
                for item in arr.iter().filter_map(serde_json::Value::as_str) {
                    if path == item || path.starts_with(&format!("{item}/")) {
                        holds.entry(hold_name.clone()).or_default().push(path.clone());
                    }
                }
            }
        }
        for notice in &manifest.classification.infra_notices {
            if path == notice || path.starts_with(&format!("{notice}/")) {
                infra_notices.insert(notice.clone());
            }
        }
    }

    DeployPlan {
        base: base.to_owned(),
        head: head.to_owned(),
        changed_files: changed.len(),
        lanes: lanes.into_iter().collect(),
        services: services.into_iter().collect(),
        holds,
        infra_notices: infra_notices.into_iter().collect(),
        unclassified,
    }
}

fn run_plan(args: PlanArgs) -> Result<()> {
    let root = resolve_repo_root(args.root)?;
    let manifest = load_manifest(&root)?;
    let range = format!("{}..{}", args.base, args.head);
    let changed = git_lines(&root, &["diff", "--name-only", &range])?;
    let plan = classify_changed_paths(&manifest, &args.base, &args.head, &changed);

    if args.json {
        println!(
            "{}",
            serde_json::to_string_pretty(&plan).map_err(|err| miette!("serialize plan: {err}"))?
        );
    } else {
        println!("plan {} -> {} ({} changed files)", plan.base, plan.head, plan.changed_files);
        println!(
            "  lanes: {}",
            if plan.lanes.is_empty() { "none".to_owned() } else { plan.lanes.join(", ") }
        );
        println!(
            "  services: {}",
            if plan.services.is_empty() { "none".to_owned() } else { plan.services.join(", ") }
        );
        for (hold, files) in &plan.holds {
            println!("  HOLD {hold}: {}", files.join(", "));
        }
        if !plan.infra_notices.is_empty() {
            println!("  infra notices: {}", plan.infra_notices.join(", "));
        }
        if !plan.unclassified.is_empty() {
            println!("  UNCLASSIFIED: {}", plan.unclassified.join(", "));
        }
    }

    if !plan.unclassified.is_empty() {
        return Err(miette!("{} unclassified path(s)", plan.unclassified.len()));
    }
    Ok(())
}

fn run_build(args: BuildArgs) -> Result<()> {
    if !args.skip_check {
        let root = resolve_repo_root(None)?;
        let report = validate_environment(&root)?;
        if !report.ok {
            return Err(miette!("deploy check failed: {}", report.problems.join("; ")));
        }
    }
    let mut cmd = Command::new("cargo");
    cmd.args(["build", "--profile", &args.profile, "-p", "shenron-cli", "--features", "selfhost"]);
    if let Some(target) = &args.target {
        cmd.args(["--target", target]);
    }
    let status = cmd.status().map_err(|err| miette!("spawn cargo build: {err}"))?;
    if !status.success() {
        return Err(miette!("cargo build failed with status {status}"));
    }
    Ok(())
}

fn run_stage_native(args: StageNativeArgs) -> Result<()> {
    let root = resolve_repo_root(None)?;
    let src_dir = root.join("target").join(&args.triple).join(&args.profile);
    let fallback_dir = root.join("target").join(&args.profile);
    let resolved_src = if src_dir.is_dir() { src_dir } else { fallback_dir };
    fs::create_dir_all(&args.out_dir)
        .map_err(|err| miette!("create {}: {err}", args.out_dir.display()))?;

    let artifacts = ["shenron", "shenron-mcp", "libshenron_ffi.so", "koharu-sdk"];
    let mut staged = Vec::new();
    for name in artifacts {
        let candidate = resolved_src.join(name);
        if candidate.is_file() {
            let dest = args.out_dir.join(name);
            fs::copy(&candidate, &dest).map_err(|err| {
                miette!("copy {} -> {}: {err}", candidate.display(), dest.display())
            })?;
            staged.push(name);
        }
    }
    if staged.is_empty() {
        return Err(miette!(
            "no native Rust artifacts found under {}; run `shenron deploy build` first",
            resolved_src.display()
        ));
    }
    println!(
        "staged {} native artifact(s) into {}: {}",
        staged.len(),
        args.out_dir.display(),
        staged.join(", ")
    );
    Ok(())
}

#[derive(Debug, Deserialize)]
struct CloudflareManifest {
    cloudflare: CloudflareSection,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CloudflareSection {
    account_env: String,
    workers: CloudflareWorkers,
}

#[derive(Debug, Deserialize)]
struct CloudflareWorkers {
    site: CloudflareWorkerSpec,
    cdn: CloudflareWorkerSpec,
}

#[derive(Debug, Deserialize)]
struct CloudflareWorkerSpec {
    name: String,
    config: String,
}

fn load_cloudflare_manifest(root: &Path) -> Result<CloudflareManifest> {
    let path = root.join("infra/cloudflare.json");
    let raw = fs::read_to_string(&path).map_err(|err| miette!("read {}: {err}", path.display()))?;
    serde_json::from_str(&raw).map_err(|err| miette!("parse {}: {err}", path.display()))
}

fn run_cloudflare(args: CloudflareDeployArgs) -> Result<()> {
    let root = resolve_repo_root(args.root)?;
    let manifest = load_cloudflare_manifest(&root)?;
    let account_env = &manifest.cloudflare.account_env;
    let deploy_site = matches!(args.target, CloudflareTarget::All | CloudflareTarget::Site);
    let deploy_cdn = matches!(args.target, CloudflareTarget::All | CloudflareTarget::Cdn);

    if !args.apply {
        println!(
            "shenron deploy cloudflare (dry-run):\n  manifest: infra/cloudflare.json\n  account_env: {account_env}\n  site: {} ({})\n  cdn: {} ({})\n  verify: {}",
            manifest.cloudflare.workers.site.name,
            manifest.cloudflare.workers.site.config,
            manifest.cloudflare.workers.cdn.name,
            manifest.cloudflare.workers.cdn.config,
            args.verify
        );
        return Ok(());
    }

    if std::env::var(account_env).map(|v| v.trim().is_empty()).unwrap_or(true) {
        return Err(miette!(
            "missing required environment variable `{account_env}` (declared in infra/cloudflare.json)"
        ));
    }

    if deploy_site {
        let status = Command::new("bun")
            .args(["--env-file=production.env", "run", "deploy:vinext"])
            .current_dir(root.join("apps/site"))
            .status()
            .map_err(|err| miette!("spawn bun deploy:vinext: {err}"))?;
        if !status.success() {
            return Err(miette!("shenron-site Cloudflare Worker deployment failed"));
        }
    }

    if deploy_cdn {
        let cdn_config = &manifest.cloudflare.workers.cdn.config;
        let status = Command::new("bunx")
            .args(["wrangler", "deploy", "-c", cdn_config])
            .current_dir(&root)
            .status()
            .map_err(|err| miette!("spawn bunx wrangler deploy -c {cdn_config}: {err}"))?;
        if !status.success() {
            return Err(miette!("shenron-cdn Cloudflare Worker deployment failed"));
        }
    }

    if args.verify {
        let status = Command::new("hurl")
            .args(["--test", "infra/hurl/shenron-health.hurl"])
            .current_dir(&root)
            .status()
            .map_err(|err| miette!("spawn hurl health check: {err}"))?;
        if !status.success() {
            return Err(miette!("post-deploy hurl health verification failed"));
        }
    }

    println!("shenron deploy cloudflare: OK");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_rust_and_migration_holds_deterministically() {
        let manifest: EnvManifest = serde_json::from_str(
            r#"{
                "primary": "native",
                "toolchain": { "bunChannel": "canary", "bunSource": "oven-sh/bun" },
                "deployCheck": { "retiredPaths": [], "requiredUnits": {} },
                "lanes": {
                    "site": { "workspace": "apps/site", "inputs": ["package.json"], "services": ["site"] }
                },
                "classification": {
                    "noDeploy": ["Cargo.toml", "crates", "infra"],
                    "holds": { "migrations": ["packages/db/src/schema.ts"] },
                    "infraNotices": ["infra/systemd"]
                }
            }"#,
        )
        .expect("parse fixture manifest");

        let changed = vec![
            "crates/shenron-cli/src/deploy_cmd.rs".to_owned(),
            "packages/db/src/schema.ts".to_owned(),
            "infra/systemd/shenron.service".to_owned(),
        ];
        let plan = classify_changed_paths(&manifest, "abc", "def", &changed);
        assert!(plan.lanes.contains(&"rust".to_owned()));
        assert!(plan.holds.contains_key("migrations"));
        assert_eq!(plan.infra_notices, vec!["infra/systemd".to_owned()]);
        assert!(plan.unclassified.is_empty());
    }

    #[test]
    fn isolates_bun_and_rust_lanes_and_ignores_test_only_edits() {
        let manifest: EnvManifest = serde_json::from_str(
            r#"{
                "primary": "native",
                "toolchain": { "bunChannel": "canary", "bunSource": "oven-sh/bun" },
                "deployCheck": { "retiredPaths": [], "requiredUnits": {} },
                "lanes": {
                    "rust": { "workspace": "crates", "inputs": ["Cargo.toml", "Cargo.lock", "crates"], "services": ["backend"] },
                    "site": { "workspace": "apps/site", "inputs": ["packages"], "services": ["site"] },
                    "bot": { "workspace": "apps/bot", "inputs": ["packages"], "services": ["bot"] }
                },
                "classification": {
                    "noDeploy": ["infra", "docs"],
                    "ignoreInKeys": ["**/test/**", "**/tests/**", "**/*.test.ts"]
                }
            }"#,
        )
        .expect("parse fixture manifest");

        let rust_only = classify_changed_paths(
            &manifest,
            "a",
            "b",
            &["crates/shenron-api/src/v1.rs".to_owned()],
        );
        assert_eq!(rust_only.lanes, vec!["rust".to_owned()]);
        assert_eq!(rust_only.services, vec!["backend".to_owned()]);

        let site_only =
            classify_changed_paths(&manifest, "a", "b", &["apps/site/src/app/page.tsx".to_owned()]);
        assert_eq!(site_only.lanes, vec!["site".to_owned()]);
        assert_eq!(site_only.services, vec!["site".to_owned()]);

        let tests_only = classify_changed_paths(
            &manifest,
            "a",
            "b",
            &[
                "apps/site/tests/page.test.ts".to_owned(),
                "packages/ui/test/model3d.test.ts".to_owned(),
            ],
        );
        assert!(tests_only.lanes.is_empty());
        assert!(tests_only.services.is_empty());
    }
}
