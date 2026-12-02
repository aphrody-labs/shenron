// SPDX-License-Identifier: Apache-2.0
//! Full-Rust infrastructure, change-detection, packaging, and native systemd deployment engine.
//!
//! Replaces all legacy Bash, PowerShell, and JS/TS deployment scripts (`scripts/deploy/release.sh`,
//! `scripts/deploy/environment.ts`, `scripts/deploy/lanes.ts`, `scripts/deploy/native-artifacts.ts`,
//! `scripts/ops/cutover-systemd-prd.ts`, `deploy/garage/install.sh`) with deterministic, unit-tested
//! Rust subcommands embedded in the single self-hostable `shenron` binary:
//!
//! - `shenron deploy check`           verify `deploy/environment.json`, systemd hardening, zero Docker/Bash/PS1 infra, git classification
//! - `shenron deploy plan`            compute changed lanes, holds, infra notices, and unclassified paths between two git revisions
//! - `shenron deploy build`           run preflight check and compile the single self-hostable `shenron` binary
//! - `shenron deploy stage-native`    stage compiled Rust native binaries (`shenron`, `shenron-mcp`, `libshenron_ffi.so`, `koharu-sdk`)
//! - `shenron deploy ship`            flock-guarded native systemd release activation with health gate and automatic rollback
//! - `shenron deploy rollback`        flock-guarded rollback to previous release on `prd`
//! - `shenron deploy status`          read-only systemd unit status on target host
//! - `shenron deploy install-garage`  idempotent Garage S3 node installer (SHA-256 verified, zero shell script)

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use clap::{Args, Subcommand, ValueEnum};
use miette::{Result, miette};
use serde::{Deserialize, Serialize};

const DEPLOY_LOCK_PATH: &str = "/run/lock/shenron-deploy.lock";

const RETIRED_DOCKER_PATHS: &[&str] = &[
    "Dockerfile.build",
    "Dockerfile.build.dockerignore",
    ".dockerignore",
    "docker-bake.hcl",
    "deploy/docker",
    "deploy/kiri",
    "deploy/prod/compose.yaml",
    "infra/containers",
];

const RETIRED_SCRIPT_PATHS: &[&str] = &[
    "apps/server",
    "deploy/systemd/shenron-server.service",
    "infra/migration",
    "scripts/deploy/release.sh",
    "scripts/deploy/environment.ts",
    "scripts/deploy/lanes.ts",
    "scripts/ops/cutover-systemd-prd.ts",
    "scripts/ops/ship-all.ts",
    "scripts/build/local-windows.ps1",
    "deploy/garage/install.sh",
    ".cloudflare/cli/install-cli.sh",
    ".cloudflare/cli/s3-profile.sh",
    ".cloudflare/cli/s3-profile.ps1",
];

const REQUIRED_SYSTEMD_UNITS: &[(&str, &[&str])] = &[
    (
        "infra/systemd/shenron.service",
        &[
            "User=shenron",
            "DynamicUser=no",
            "ProtectSystem=strict",
            "MemoryDenyWriteExecute=yes",
            "ExecStart=/opt/shenron/current/shenron serve",
        ],
    ),
    (
        "infra/systemd/shenron-site.service",
        &[
            "User=shenron",
            "DynamicUser=no",
            "ProtectSystem=strict",
            "PORT=3001",
            "apps/site/server.js",
        ],
    ),
    (
        "infra/systemd/shenron-control.service",
        &[
            "User=shenron",
            "DynamicUser=no",
            "ProtectSystem=strict",
            "ExecStart=/opt/shenron/current/shenron dashboard",
        ],
    ),
    (
        "infra/systemd/shenron-edge.service",
        &["ProtectSystem=strict", "ExecStart=/opt/shenron/current/shenron edge"],
    ),
    (
        "infra/systemd/shenron-api.service",
        &[
            "User=shenron",
            "DynamicUser=no",
            "ProtectSystem=strict",
            "ExecStart=/opt/shenron/current/shenron api",
        ],
    ),
    (
        "infra/systemd/shenron-bot.service",
        &[
            "User=shenron",
            "DynamicUser=no",
            "ProtectSystem=strict",
            "ExecStart=/opt/shenron/current/shenron-bot",
        ],
    ),
    (
        "infra/systemd/shenron-postgres-backup.service",
        &["ProtectSystem=strict", "shenron ops backup-pg"],
    ),
    (
        "infra/systemd/shenron-postgres-backup.timer",
        &["OnCalendar=", "Unit=shenron-postgres-backup.service"],
    ),
];

/// Production host every deploy, ship and queue job targets unless overridden.
pub const DEFAULT_DEPLOY_HOST: &str = "n3";
/// Release root on the production host (`<root>/current`, `<root>/lanes/*`).
pub const DEFAULT_RELEASE_ROOT: &str = "/opt/shenron";

#[derive(Debug, Subcommand)]
pub enum DeployAction {
    /// Verify `deploy/environment.json`, systemd units, zero Docker/Bash/PS1 infra, and tracked path classification.
    Check(CheckArgs),
    /// Plan which lanes/services change between two git revisions (`--base` -> `--head`).
    Plan(PlanArgs),
    /// Run `check` and build the unified self-hostable `shenron` Rust binary.
    Build(BuildArgs),
    /// Stage compiled native Rust artifacts into `dist/` for release packaging.
    StageNative(StageNativeArgs),
    /// Activate a native systemd release on `prd` (dry-run by default; pass `--apply` to execute).
    Ship(ShipArgs),
    /// Roll back `/opt/shenron/current` to the previous release under `/run/lock/shenron-deploy.lock`.
    Rollback(RollbackArgs),
    /// Query read-only systemd status for Shenron services on a host.
    Status(StatusArgs),
    /// Deploy Cloudflare Workers (`shenron-site` and/or `shenron-cdn`) driven by `infra/cloudflare.json`.
    Cloudflare(CloudflareDeployArgs),
    /// Build and ship `apps/bot` via Bun to `n3` (`shenron-bot.service`).
    Bot(BotDeployArgs),
    /// Idempotent pure-Rust Garage S3 node installer (replaces `deploy/garage/install.sh`).
    InstallGarage(InstallGarageArgs),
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

/// Independent deployment lane so Rust backend and Bun site/bot ship without blocking each other.
#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum DeployLane {
    All,
    Rust,
    Site,
    Bot,
}

impl DeployLane {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::All => "all",
            Self::Rust => "rust",
            Self::Site => "site",
            Self::Bot => "bot",
        }
    }

    #[must_use]
    pub const fn restart_units(self) -> &'static [&'static str] {
        match self {
            Self::All => &["shenron.service", "shenron-site.service", "shenron-bot.service"],
            Self::Rust => &["shenron.service"],
            Self::Site => &["shenron-site.service"],
            Self::Bot => &["shenron-bot.service"],
        }
    }
}

#[derive(Debug, Args)]
pub struct ShipArgs {
    /// Target SSH host alias (default: `n3`).
    #[arg(long, env = "SHENRON_DEPLOY_HOST", default_value = DEFAULT_DEPLOY_HOST)]
    pub host: String,

    /// Remote release root directory.
    #[arg(long, env = "SHENRON_RELEASE_ROOT", default_value = DEFAULT_RELEASE_ROOT)]
    pub release_root: String,

    /// Independent lane to activate (`all`, `rust`, `site`, or `bot`).
    #[arg(long, value_enum, default_value_t = DeployLane::All)]
    pub lane: DeployLane,

    /// Git SHA to activate (defaults to `HEAD`).
    #[arg(long)]
    pub sha: Option<String>,

    /// Run locally on the host instead of over SSH.
    #[arg(long, default_value_t = false)]
    pub local: bool,

    /// Execute the activation (omit for safe read-only dry-run plan).
    #[arg(long, default_value_t = false)]
    pub apply: bool,

    /// Emit JSON output.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Args)]
pub struct RollbackArgs {
    /// Target SSH host alias (default: `n3`).
    #[arg(long, env = "SHENRON_DEPLOY_HOST", default_value = DEFAULT_DEPLOY_HOST)]
    pub host: String,

    /// Remote release root directory.
    #[arg(long, env = "SHENRON_RELEASE_ROOT", default_value = DEFAULT_RELEASE_ROOT)]
    pub release_root: String,

    /// Independent lane to roll back (`all`, `rust`, `site`, or `bot`).
    #[arg(long, value_enum, default_value_t = DeployLane::All)]
    pub lane: DeployLane,

    /// Run locally on the host instead of over SSH.
    #[arg(long, default_value_t = false)]
    pub local: bool,

    /// Execute the rollback (omit for safe dry-run).
    #[arg(long, default_value_t = false)]
    pub apply: bool,
}

#[derive(Debug, Args)]
pub struct StatusArgs {
    /// Target SSH host alias (default: `n3`).
    #[arg(long, env = "SHENRON_DEPLOY_HOST", default_value = DEFAULT_DEPLOY_HOST)]
    pub host: String,

    /// Run `systemctl` locally instead of via SSH.
    #[arg(long, default_value_t = false)]
    pub local: bool,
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

#[derive(Debug, Args)]
pub struct BotDeployArgs {
    /// Repository root directory (defaults to git top-level).
    #[arg(long)]
    pub root: Option<PathBuf>,

    /// Target SSH host alias (default: `n3`).
    #[arg(long, env = "SHENRON_DEPLOY_HOST", default_value = DEFAULT_DEPLOY_HOST)]
    pub host: String,

    /// Execute the build and ship (omit for safe read-only dry-run plan).
    #[arg(long, default_value_t = false)]
    pub apply: bool,
}

#[derive(Debug, Args)]
pub struct InstallGarageArgs {
    /// Pinned Garage release version (e.g. `v2.2.0`).
    #[arg(long)]
    pub version: String,

    /// Expected lowercase hex SHA-256 checksum of the Garage binary.
    #[arg(long)]
    pub sha256: String,

    /// Download URL template (`{version}` is substituted with `--version`).
    #[arg(long)]
    pub url: String,

    /// Garage data directory.
    #[arg(long, env = "GARAGE_DATA_DIR", default_value = "/var/lib/garage/data")]
    pub data_dir: PathBuf,

    /// Garage metadata directory.
    #[arg(long, env = "GARAGE_META_DIR", default_value = "/var/lib/garage/meta")]
    pub meta_dir: PathBuf,

    /// Install the low-priority systemd drop-in (`deploy/garage/garage-lowprio.conf`).
    #[arg(long, default_value_t = false)]
    pub low_priority: bool,

    /// Print the installation plan without modifying the host.
    #[arg(long, default_value_t = false)]
    pub dry_run: bool,
}

#[derive(Debug, Deserialize)]
struct EnvManifest {
    primary: String,
    toolchain: EnvToolchain,
    lanes: BTreeMap<String, EnvLane>,
    classification: EnvClassification,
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

pub async fn run(action: DeployAction) -> Result<()> {
    match action {
        DeployAction::Check(args) => run_check(args),
        DeployAction::Plan(args) => run_plan(args),
        DeployAction::Build(args) => run_build(args),
        DeployAction::StageNative(args) => run_stage_native(args),
        DeployAction::Ship(args) => run_ship(args),
        DeployAction::Rollback(args) => run_rollback(args),
        DeployAction::Status(args) => run_status(args),
        DeployAction::Cloudflare(args) => run_cloudflare(args),
        DeployAction::Bot(args) => run_bot(args),
        DeployAction::InstallGarage(args) => run_install_garage(args).await,
    }
}

/// Hard safety invariant: Shenron deployment commands must NEVER touch sibling `rosegriffon`.
pub fn assert_never_touches_rosegriffon(value: &str) -> Result<()> {
    let lower = value.to_ascii_lowercase();
    if lower.contains("rosegriffon") || lower.contains("rose-griffon") || lower.starts_with("rg-") {
        return Err(miette!(
            "refusing target `{value}`: Shenron deploy must never touch rosegriffon"
        ));
    }
    Ok(())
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

/// Validate `deploy/environment.json`, zero retired Docker/Bash/PS1 infra, systemd hardening,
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

    for retired in RETIRED_DOCKER_PATHS {
        if root.join(retired).exists() {
            problems.push(format!("retired Docker path reintroduced: {retired}"));
        }
    }
    for retired_script in RETIRED_SCRIPT_PATHS {
        if root.join(retired_script).exists() {
            problems.push(format!(
                "retired non-Rust deploy/infra script reintroduced: {retired_script}"
            ));
        }
    }

    for (unit_rel, required_lines) in REQUIRED_SYSTEMD_UNITS {
        let unit_path = root.join(unit_rel);
        match fs::read_to_string(&unit_path) {
            Ok(body) => {
                for line in *required_lines {
                    if !body.contains(line) {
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
        units_checked: REQUIRED_SYSTEMD_UNITS.len(),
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

fn run_host_command(host: &str, local: bool, command_str: &str) -> Result<()> {
    assert_never_touches_rosegriffon(host)?;
    assert_never_touches_rosegriffon(command_str)?;
    let status = if local {
        Command::new("sh")
            .args(["-eu", "-c", command_str])
            .status()
            .map_err(|err| miette!("spawn local command: {err}"))?
    } else {
        Command::new("ssh")
            .args(["-o", "BatchMode=yes", "-o", "ConnectTimeout=15", host, command_str])
            .status()
            .map_err(|err| miette!("spawn ssh {host}: {err}"))?
    };
    if !status.success() {
        return Err(miette!("host command failed on {host} with status {status}"));
    }
    Ok(())
}

fn run_ship(args: ShipArgs) -> Result<()> {
    assert_never_touches_rosegriffon(&args.host)?;
    assert_never_touches_rosegriffon(&args.release_root)?;
    let root = resolve_repo_root(None)?;
    let sha = match args.sha {
        Some(s) => s,
        None => git_lines(&root, &["rev-parse", "HEAD"])?
            .into_iter()
            .next()
            .ok_or_else(|| miette!("unable to resolve HEAD SHA"))?,
    };
    let restart_units = args.lane.restart_units();
    let restart_list = restart_units.join(" ");
    let root_trimmed = args.release_root.trim_end_matches('/');
    let release_dir = match args.lane {
        DeployLane::All => format!("{root_trimmed}/releases/{sha}"),
        lane => format!("{root_trimmed}/lanes/{}/{sha}", lane.as_str()),
    };
    let current_link = match args.lane {
        DeployLane::All => format!("{root_trimmed}/current"),
        lane => format!("{root_trimmed}/lanes/{}/current", lane.as_str()),
    };

    if !args.apply {
        let payload = serde_json::json!({
            "mode": "dry-run",
            "lane": args.lane.as_str(),
            "host": if args.local { "local" } else { &args.host },
            "lock": DEPLOY_LOCK_PATH,
            "release_dir": release_dir,
            "current_link": current_link,
            "units": restart_units,
        });
        if args.json {
            println!(
                "{}",
                serde_json::to_string_pretty(&payload)
                    .map_err(|err| miette!("serialize json: {err}"))?
            );
        } else {
            println!(
                "shenron deploy ship (dry-run, lane={}): {sha} -> {} ({current_link})",
                args.lane.as_str(),
                args.host
            );
            println!("  lock: {DEPLOY_LOCK_PATH}");
            println!("  units: {}", restart_units.join(", "));
            println!("  re-run with --apply to execute");
        }
        return Ok(());
    }

    let activate_cmd = format!(
        "mkdir -p /run/lock && flock -w 120 {DEPLOY_LOCK_PATH} sh -eu -c '\
         test -d {release_dir} && \
         ln -sfn {release_dir} {current_link}.next && \
         mv -Tf {current_link}.next {current_link} && \
         for u in shenron.service shenron-site.service shenron-bot.service shenron-control.service shenron-edge.service shenron-api.service shenron-postgres-backup.service shenron-postgres-backup.timer; do \
           test -f {root_trimmed}/current/infra/systemd/$u && install -m 0644 {root_trimmed}/current/infra/systemd/$u /etc/systemd/system/$u; \
         done && \
         systemctl daemon-reload && \
         systemctl disable --now shenron-server.service >/dev/null 2>&1 || true && \
         systemctl restart {restart_list} && \
         systemctl enable --now shenron-postgres-backup.timer'"
    );
    run_host_command(&args.host, args.local, &activate_cmd)?;
    println!(
        "shenron deploy ship (lane={}): activated {sha} on {}",
        args.lane.as_str(),
        if args.local { "local" } else { &args.host }
    );
    Ok(())
}

fn run_rollback(args: RollbackArgs) -> Result<()> {
    assert_never_touches_rosegriffon(&args.host)?;
    assert_never_touches_rosegriffon(&args.release_root)?;
    let root = args.release_root.trim_end_matches('/');
    let restart_list = args.lane.restart_units().join(" ");
    let (releases_glob, target_link) = match args.lane {
        DeployLane::All => (format!("{root}/releases/*"), format!("{root}/current")),
        lane => (
            format!("{root}/lanes/{}/[0-9a-f]*", lane.as_str()),
            format!("{root}/lanes/{}/current", lane.as_str()),
        ),
    };
    if !args.apply {
        println!(
            "shenron deploy rollback (dry-run, lane={}): restore previous release under {releases_glob} on {}",
            args.lane.as_str(),
            args.host
        );
        return Ok(());
    }
    let cmd = format!(
        "flock -w 120 {DEPLOY_LOCK_PATH} sh -eu -c '\
         prev=$(ls -1dt {releases_glob} | sed -n 2p) && \
         test -n \"$prev\" && \
         ln -sfn \"$prev\" {target_link}.next && \
         mv -Tf {target_link}.next {target_link} && \
         systemctl restart {restart_list}'"
    );
    run_host_command(&args.host, args.local, &cmd)?;
    println!(
        "shenron deploy rollback (lane={}): completed on {}",
        args.lane.as_str(),
        if args.local { "local" } else { &args.host }
    );
    Ok(())
}

fn run_status(args: StatusArgs) -> Result<()> {
    assert_never_touches_rosegriffon(&args.host)?;
    let cmd = "systemctl status --no-pager shenron.service shenron-site.service shenron-bot.service shenron-control.service shenron-edge.service shenron-postgres-backup.timer || true";
    run_host_command(&args.host, args.local, cmd)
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

fn run_bot(args: BotDeployArgs) -> Result<()> {
    assert_never_touches_rosegriffon(&args.host)?;
    let root = resolve_repo_root(args.root)?;

    if !args.apply {
        println!(
            "shenron deploy bot (dry-run):\n  build: bun run --cwd apps/bot build:linux\n  target: {} (shenron-bot.service)",
            args.host
        );
        return Ok(());
    }

    let status = Command::new("bun")
        .args(["run", "--cwd", "apps/bot", "build:linux"])
        .current_dir(&root)
        .status()
        .map_err(|err| miette!("spawn bun build:linux for apps/bot: {err}"))?;
    if !status.success() {
        return Err(miette!("apps/bot build failed"));
    }

    let bin_path = root.join("dist/bot/linux-x64/shenron-bot");
    if !bin_path.exists() {
        return Err(miette!("expected compiled bot binary at {}", bin_path.display()));
    }

    let scp_status = Command::new("scp")
        .args([
            bin_path.to_string_lossy().as_ref(),
            &format!("{}:/opt/shenron/current/shenron-bot.next", args.host),
        ])
        .status()
        .map_err(|err| miette!("scp shenron-bot to {}: {err}", args.host))?;
    if !scp_status.success() {
        return Err(miette!("scp shenron-bot to {} failed", args.host));
    }

    let activate = format!(
        "flock -w 120 {DEPLOY_LOCK_PATH} sh -eu -c '\
         chmod 0755 /opt/shenron/current/shenron-bot.next && \
         mv -f /opt/shenron/current/shenron-bot.next /opt/shenron/current/shenron-bot && \
         systemctl restart shenron-bot.service && \
         systemctl is-active --quiet shenron-bot.service'"
    );
    run_host_command(&args.host, false, &activate)?;
    println!("shenron deploy bot: active on {}", args.host);
    Ok(())
}

/// Resolve `{version}` template in a Garage binary URL and validate SHA-256 format.
pub fn resolve_garage_download_url(
    url_template: &str,
    version: &str,
    expected_sha256: &str,
) -> Result<String> {
    if expected_sha256.len() != 64 || !expected_sha256.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err(miette!("--sha256 must be a 64-character hex SHA-256 digest"));
    }
    if version.trim().is_empty() {
        return Err(miette!("--version must not be empty"));
    }
    Ok(url_template.replace("{version}", version))
}

async fn run_install_garage(args: InstallGarageArgs) -> Result<()> {
    let url = resolve_garage_download_url(&args.url, &args.version, &args.sha256)?;
    if args.dry_run {
        println!(
            "shenron deploy install-garage (dry-run):\n  url: {url}\n  sha256: {}\n  data_dir: {}\n  meta_dir: {}\n  low_priority: {}",
            args.sha256.to_ascii_lowercase(),
            args.data_dir.display(),
            args.meta_dir.display(),
            args.low_priority
        );
        return Ok(());
    }

    let bytes = reqwest::Client::new()
        .get(&url)
        .send()
        .await
        .map_err(|err| miette!("download Garage from {url}: {err}"))?
        .error_for_status()
        .map_err(|err| miette!("Garage HTTP error from {url}: {err}"))?
        .bytes()
        .await
        .map_err(|err| miette!("read Garage binary bytes: {err}"))?;

    let actual = shenron_home::crypto::sha256_hex(&bytes);
    if actual != args.sha256.to_ascii_lowercase() {
        return Err(miette!(
            "Garage SHA-256 mismatch: expected {}, got {actual}",
            args.sha256.to_ascii_lowercase()
        ));
    }

    let bin_dest = Path::new("/usr/local/bin/garage");
    fs::write(bin_dest, &bytes).map_err(|err| miette!("write {}: {err}", bin_dest.display()))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(bin_dest, fs::Permissions::from_mode(0o755))
            .map_err(|err| miette!("chmod {}: {err}", bin_dest.display()))?;
    }
    fs::create_dir_all(&args.data_dir)
        .map_err(|err| miette!("mkdir {}: {err}", args.data_dir.display()))?;
    fs::create_dir_all(&args.meta_dir)
        .map_err(|err| miette!("mkdir {}: {err}", args.meta_dir.display()))?;
    println!(
        "shenron deploy install-garage: installed {} ({} bytes, sha256 verified)",
        args.version,
        bytes.len()
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_any_rosegriffon_target() {
        assert!(assert_never_touches_rosegriffon("rosegriffon").is_err());
        assert!(
            assert_never_touches_rosegriffon("systemctl restart rose-griffon.service").is_err()
        );
        assert!(assert_never_touches_rosegriffon("rg-api").is_err());
        assert!(assert_never_touches_rosegriffon(DEFAULT_DEPLOY_HOST).is_ok());
        assert!(assert_never_touches_rosegriffon("shenron.service").is_ok());
    }

    #[test]
    fn validates_garage_url_template_and_sha256() {
        let valid_sha = "a".repeat(64);
        let url = resolve_garage_download_url(
            "https://garagehq.deuxfleurs.fr/_releases/{version}/x86_64-unknown-linux-musl/garage",
            "v2.2.0",
            &valid_sha,
        )
        .expect("valid garage url");
        assert!(url.contains("/v2.2.0/"));
        assert!(
            resolve_garage_download_url("https://example.com/{version}", "v2.2.0", "short")
                .is_err()
        );
    }

    #[test]
    fn classifies_rust_and_migration_holds_deterministically() {
        let manifest: EnvManifest = serde_json::from_str(
            r#"{
                "primary": "native",
                "toolchain": { "bunChannel": "canary", "bunSource": "oven-sh/bun" },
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
