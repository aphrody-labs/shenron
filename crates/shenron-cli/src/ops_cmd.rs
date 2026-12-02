// SPDX-License-Identifier: Apache-2.0
//! Reproducible, automated operational commands embedded directly in the single `shenron` binary.
//!
//! Replaces isolated ad-hoc shell/Python scripts (`backup-shenron-pg.sh`,
//! `backup-shenron-sqlite.sh`, `deploy/prod/apply-migrations.py`, `deploy-subdomains-prd.sh`)
//! with deterministic, unit-tested, JSON-reporting commands:
//!
//! - `shenron ops backup-pg`      native `pg_dump` custom zstd backup + SHA-256 + retention + `ANALYZE`
//! - `shenron ops backup-sqlite`  hot WAL-safe `VACUUM INTO` via embedded `rusqlite` + SHA-256 + retention
//! - `shenron ops migrate`        native Drizzle-journal PostgreSQL migrator with pre-backup (zero Docker/Python)
//! - `shenron ops verify`         automated end-to-end live API + TV subdomain contract verifier

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, SystemTime};

use chrono::Utc;
use clap::{Args, Subcommand};
use miette::{Result, miette};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

const MIN_BACKUP_BYTES: u64 = 10 * 1024;

#[derive(Debug, Subcommand)]
pub enum OpsAction {
    /// Native PostgreSQL backup (`pg_dump --format=custom --compress=zstd`), SHA-256 manifest, retention, and optional `ANALYZE`.
    BackupPg(BackupPgArgs),
    /// Hot WAL-safe SQLite backup via embedded `rusqlite` (`VACUUM INTO`), SHA-256 manifest, and retention.
    BackupSqlite(BackupSqliteArgs),
    /// Native Drizzle-compatible PostgreSQL migrator with automatic pre-migration backup (dry-run unless `--apply`).
    Migrate(MigrateArgs),
    /// Automated live contract verifier for `dragonballfr.com` APIs and `tv.dragonballfr.com` pages.
    Verify(VerifyArgs),
}

#[derive(Debug, Args)]
pub struct BackupPgArgs {
    /// PostgreSQL connection URL (falls back to `DATABASE_URL` or local database name `PGDATABASE`).
    #[arg(long, env = "DATABASE_URL")]
    pub database_url: Option<String>,

    /// Local PostgreSQL database name when `DATABASE_URL` is unset (used by systemd `User=postgres`).
    #[arg(long, env = "PGDATABASE", default_value = "shenron_site")]
    pub database: String,

    /// Destination directory for compressed `.dump` and `.sha256` files.
    #[arg(long, env = "BACKUP_DIR", default_value = "/var/backups/shenron")]
    pub dest_dir: PathBuf,

    /// Retention period in days for old dumps.
    #[arg(long, env = "RETENTION_DAYS", default_value_t = 14)]
    pub retention_days: u64,

    /// Run `ANALYZE;` after a successful dump so the query planner stays fresh.
    #[arg(long, default_value_t = false)]
    pub analyze: bool,

    /// Print the backup plan without running `pg_dump`.
    #[arg(long, default_value_t = false)]
    pub dry_run: bool,

    /// Emit structured JSON output for monitoring and automation.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Args)]
pub struct BackupSqliteArgs {
    /// Source SQLite database file to snapshot.
    #[arg(long)]
    pub source: PathBuf,

    /// Destination directory for snapshot `.db` and `.sha256` files.
    #[arg(long, env = "SHENRON_SQLITE_BACKUP_DIR", default_value = "/var/backups/shenron/sqlite")]
    pub dest_dir: PathBuf,

    /// Retention period in days.
    #[arg(long, env = "SHENRON_SQLITE_BACKUP_RETENTION_DAYS", default_value_t = 14)]
    pub retention_days: u64,

    /// Minimum expected snapshot size in bytes (integrity guard).
    #[arg(long, default_value_t = MIN_BACKUP_BYTES)]
    pub min_bytes: u64,

    /// Print the backup plan without writing files.
    #[arg(long, default_value_t = false)]
    pub dry_run: bool,

    /// Emit structured JSON output.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Args)]
pub struct MigrateArgs {
    /// Directory containing Drizzle SQL migrations and `meta/_journal.json`.
    #[arg(long)]
    pub dir: PathBuf,

    /// PostgreSQL connection URL (falls back to `DATABASE_URL` or local `PGDATABASE`).
    #[arg(long, env = "DATABASE_URL")]
    pub database_url: Option<String>,

    /// Local PostgreSQL database name when `DATABASE_URL` is unset.
    #[arg(long, env = "PGDATABASE", default_value = "shenron_site")]
    pub database: String,

    /// Backup directory for automatic pre-migration `pg_dump`.
    #[arg(long, env = "SHENRON_BACKUP_DIR", default_value = "/var/backups/shenron/migrations")]
    pub backup_dir: PathBuf,

    /// Apply pending migrations (omit for safe read-only dry-run).
    #[arg(long, default_value_t = false)]
    pub apply: bool,

    /// Emit structured JSON output.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Args)]
pub struct VerifyArgs {
    /// Apex portal & API origin.
    #[arg(long, env = "SHENRON_SITE_URL", default_value = "https://dragonballfr.com")]
    pub base_url: String,

    /// Dedicated TV subdomain origin.
    #[arg(long, env = "SHENRON_TV_URL", default_value = "https://tv.dragonballfr.com")]
    pub tv_url: String,

    /// Per-request HTTP timeout in seconds.
    #[arg(long, default_value_t = 15)]
    pub timeout_secs: u64,

    /// Emit structured JSON output.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Deserialize)]
struct DrizzleJournal {
    entries: Vec<DrizzleEntry>,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq, Eq)]
struct DrizzleEntry {
    tag: String,
    when: i64,
}

#[derive(Debug, Serialize)]
struct BackupReceipt {
    kind: &'static str,
    dry_run: bool,
    destination: String,
    bytes: u64,
    sha256: Option<String>,
    pruned: usize,
    analyzed: bool,
}

#[derive(Debug, Serialize)]
struct VerifyCheck {
    name: &'static str,
    url: String,
    ok: bool,
    status: Option<u16>,
    detail: String,
}

pub async fn run(action: OpsAction) -> Result<()> {
    match action {
        OpsAction::BackupPg(args) => run_backup_pg(args),
        OpsAction::BackupSqlite(args) => run_backup_sqlite(args),
        OpsAction::Migrate(args) => run_migrate(args),
        OpsAction::Verify(args) => run_verify(args).await,
    }
}

/// Reject remote cloud Neon URLs when running local PostgreSQL backups.
pub fn validate_local_pg_target(database_url: Option<&str>) -> Result<()> {
    if let Some(url) = database_url
        && url.contains("neon.tech")
    {
        return Err(miette!(
            "refusing local PostgreSQL backup against cloud Neon URL; configure local DATABASE_URL"
        ));
    }
    Ok(())
}

/// Compute lowercase hex SHA-256 digest of a file using streaming reads.
pub fn sha256_file(path: &Path) -> Result<String> {
    let mut file =
        fs::File::open(path).map_err(|err| miette!("open {} for sha256: {err}", path.display()))?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0_u8; 64 * 1024];
    loop {
        let n = file.read(&mut buf).map_err(|err| miette!("read {}: {err}", path.display()))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(shenron_home::crypto::hex_lower(&hasher.finalize()))
}

fn sha256_bytes(bytes: &[u8]) -> String {
    shenron_home::crypto::sha256_hex(bytes)
}

fn write_sha256_manifest(artifact: &Path, digest: &str) -> Result<PathBuf> {
    let file_name = artifact
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| miette!("invalid artifact filename {}", artifact.display()))?;
    let manifest_path = PathBuf::from(format!("{}.sha256", artifact.display()));
    fs::write(&manifest_path, format!("{digest}  {file_name}\n"))
        .map_err(|err| miette!("write {}: {err}", manifest_path.display()))?;
    Ok(manifest_path)
}

/// Prune backup artifacts matching `prefix` and `suffix` older than `retention_days`.
pub fn prune_old_backups(
    dir: &Path,
    prefix: &str,
    suffix: &str,
    retention_days: u64,
    now: SystemTime,
) -> Result<usize> {
    if retention_days == 0 || !dir.exists() {
        return Ok(0);
    }
    let cutoff = Duration::from_secs(retention_days.saturating_mul(86_400));
    let mut pruned = 0_usize;
    for entry in fs::read_dir(dir).map_err(|err| miette!("read_dir {}: {err}", dir.display()))? {
        let entry = entry.map_err(|err| miette!("dir entry error: {err}"))?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !name.starts_with(prefix) || !name.ends_with(suffix) {
            continue;
        }
        let meta = entry.metadata().map_err(|err| miette!("metadata {}: {err}", path.display()))?;
        let modified = meta.modified().unwrap_or(now);
        let age = now.duration_since(modified).unwrap_or(Duration::ZERO);
        if age > cutoff {
            fs::remove_file(&path).map_err(|err| miette!("remove {}: {err}", path.display()))?;
            let manifest = PathBuf::from(format!("{}.sha256", path.display()));
            if manifest.exists() {
                let _ = fs::remove_file(&manifest);
            }
            pruned += 1;
        }
    }
    Ok(pruned)
}

fn pg_target_arg(database_url: Option<&str>, database: &str) -> String {
    database_url
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map_or_else(|| database.to_owned(), str::to_owned)
}

fn run_backup_pg(args: BackupPgArgs) -> Result<()> {
    validate_local_pg_target(args.database_url.as_deref())?;
    if args.retention_days == 0 {
        return Err(miette!("--retention-days must be >= 1"));
    }
    let target = pg_target_arg(args.database_url.as_deref(), &args.database);
    let ts = Utc::now().format("%Y%m%dT%H%M%SZ");
    let file_prefix = format!("{}-", args.database);
    let out_path = args.dest_dir.join(format!("{file_prefix}{ts}.dump"));

    if args.dry_run {
        let receipt = BackupReceipt {
            kind: "postgres",
            dry_run: true,
            destination: out_path.display().to_string(),
            bytes: 0,
            sha256: None,
            pruned: 0,
            analyzed: false,
        };
        emit_backup_receipt(&receipt, args.json)?;
        return Ok(());
    }

    fs::create_dir_all(&args.dest_dir)
        .map_err(|err| miette!("create_dir_all {}: {err}", args.dest_dir.display()))?;
    let tmp_path = PathBuf::from(format!("{}.tmp", out_path.display()));
    let status = Command::new("pg_dump")
        .args(["--format=custom", "--compress=zstd", "--no-owner", "--no-privileges", "--file"])
        .arg(&tmp_path)
        .arg(&target)
        .status()
        .map_err(|err| miette!("spawn pg_dump: {err}"))?;
    if !status.success() {
        let _ = fs::remove_file(&tmp_path);
        return Err(miette!("pg_dump exited with status {status}"));
    }

    let bytes =
        fs::metadata(&tmp_path).map_err(|err| miette!("stat {}: {err}", tmp_path.display()))?.len();
    if bytes < MIN_BACKUP_BYTES {
        return Err(miette!(
            "refusing suspiciously small pg_dump ({bytes} bytes < {MIN_BACKUP_BYTES}); kept at {}",
            tmp_path.display()
        ));
    }
    fs::rename(&tmp_path, &out_path).map_err(|err| miette!("rename dump: {err}"))?;
    let digest = sha256_file(&out_path)?;
    write_sha256_manifest(&out_path, &digest)?;
    let pruned = prune_old_backups(
        &args.dest_dir,
        &file_prefix,
        ".dump",
        args.retention_days,
        SystemTime::now(),
    )?;

    let mut analyzed = false;
    if args.analyze {
        let analyze_status = Command::new("psql")
            .arg(&target)
            .args(["-X", "-q", "-v", "ON_ERROR_STOP=1", "-c", "ANALYZE;"])
            .status();
        analyzed = analyze_status.is_ok_and(|s| s.success());
    }

    let receipt = BackupReceipt {
        kind: "postgres",
        dry_run: false,
        destination: out_path.display().to_string(),
        bytes,
        sha256: Some(digest),
        pruned,
        analyzed,
    };
    emit_backup_receipt(&receipt, args.json)?;
    Ok(())
}

fn run_backup_sqlite(args: BackupSqliteArgs) -> Result<()> {
    if args.retention_days == 0 {
        return Err(miette!("--retention-days must be >= 1"));
    }
    if !args.source.is_file() {
        return Err(miette!("SQLite source database not found: {}", args.source.display()));
    }
    let stem = args
        .source
        .file_stem()
        .and_then(|s| s.to_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("shenron");
    let ts = Utc::now().format("%Y%m%dT%H%M%SZ");
    let prefix = format!("{stem}-");
    let out_path = args.dest_dir.join(format!("{prefix}{ts}.db"));

    if args.dry_run {
        let receipt = BackupReceipt {
            kind: "sqlite",
            dry_run: true,
            destination: out_path.display().to_string(),
            bytes: 0,
            sha256: None,
            pruned: 0,
            analyzed: false,
        };
        emit_backup_receipt(&receipt, args.json)?;
        return Ok(());
    }

    fs::create_dir_all(&args.dest_dir)
        .map_err(|err| miette!("create_dir_all {}: {err}", args.dest_dir.display()))?;
    let tmp_path = PathBuf::from(format!("{}.tmp", out_path.display()));
    if tmp_path.exists() {
        let _ = fs::remove_file(&tmp_path);
    }

    let conn = rusqlite::Connection::open_with_flags(
        &args.source,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
    )
    .map_err(|err| miette!("open SQLite {}: {err}", args.source.display()))?;
    let escaped = tmp_path.to_string_lossy().replace('\'', "''");
    conn.execute_batch(&format!("VACUUM INTO '{escaped}';"))
        .map_err(|err| miette!("SQLite VACUUM INTO failed: {err}"))?;
    drop(conn);

    let bytes =
        fs::metadata(&tmp_path).map_err(|err| miette!("stat {}: {err}", tmp_path.display()))?.len();
    if bytes < args.min_bytes {
        let _ = fs::remove_file(&tmp_path);
        return Err(miette!(
            "refusing suspiciously small SQLite snapshot ({bytes} bytes < {})",
            args.min_bytes
        ));
    }
    fs::rename(&tmp_path, &out_path).map_err(|err| miette!("rename snapshot: {err}"))?;
    let digest = sha256_file(&out_path)?;
    write_sha256_manifest(&out_path, &digest)?;
    let pruned =
        prune_old_backups(&args.dest_dir, &prefix, ".db", args.retention_days, SystemTime::now())?;

    let receipt = BackupReceipt {
        kind: "sqlite",
        dry_run: false,
        destination: out_path.display().to_string(),
        bytes,
        sha256: Some(digest),
        pruned,
        analyzed: false,
    };
    emit_backup_receipt(&receipt, args.json)?;
    Ok(())
}

fn emit_backup_receipt(receipt: &BackupReceipt, as_json: bool) -> Result<()> {
    if as_json {
        let rendered = serde_json::to_string_pretty(receipt)
            .map_err(|err| miette!("serialize receipt: {err}"))?;
        println!("{rendered}");
    } else {
        println!(
            "[{}] {} -> {} ({} bytes, pruned={}, analyzed={})",
            receipt.kind,
            if receipt.dry_run { "dry-run" } else { "ok" },
            receipt.destination,
            receipt.bytes,
            receipt.pruned,
            receipt.analyzed
        );
    }
    Ok(())
}

fn load_pending_migrations(dir: &Path, last_applied: i64) -> Result<Vec<DrizzleEntry>> {
    let journal_path = dir.join("meta").join("_journal.json");
    let raw = fs::read_to_string(&journal_path)
        .map_err(|err| miette!("read {}: {err}", journal_path.display()))?;
    let journal: DrizzleJournal = serde_json::from_str(&raw)
        .map_err(|err| miette!("parse {}: {err}", journal_path.display()))?;
    Ok(journal.entries.into_iter().filter(|entry| entry.when > last_applied).collect())
}

fn run_psql(target: &str, sql: &str, single_tx: bool) -> Result<String> {
    let mut cmd = Command::new("psql");
    cmd.arg(target).args(["-X", "-v", "ON_ERROR_STOP=1", "-Atq"]);
    if single_tx {
        cmd.arg("-1");
    }
    let mut child = cmd
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|err| miette!("spawn psql: {err}"))?;
    if let Some(mut stdin) = child.stdin.take() {
        stdin.write_all(sql.as_bytes()).map_err(|err| miette!("write psql stdin: {err}"))?;
    }
    let output = child.wait_with_output().map_err(|err| miette!("wait psql: {err}"))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(miette!("psql failed ({}): {}", output.status, stderr.trim()));
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_owned())
}

fn run_migrate(args: MigrateArgs) -> Result<()> {
    validate_local_pg_target(args.database_url.as_deref())?;
    let target = pg_target_arg(args.database_url.as_deref(), &args.database);
    run_psql(
        &target,
        "CREATE SCHEMA IF NOT EXISTS drizzle; \
         CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (\
           id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint\
         );",
        false,
    )?;
    let last_raw = run_psql(
        &target,
        "SELECT COALESCE(MAX(created_at), 0) FROM drizzle.__drizzle_migrations;",
        false,
    )?;
    let last: i64 = last_raw
        .parse()
        .map_err(|err| miette!("parse last migration timestamp `{last_raw}`: {err}"))?;
    let pending = load_pending_migrations(&args.dir, last)?;

    if !args.apply || pending.is_empty() {
        if args.json {
            let payload = serde_json::json!({
                "applied": false,
                "last_created_at": last,
                "pending": pending,
            });
            println!(
                "{}",
                serde_json::to_string_pretty(&payload)
                    .map_err(|err| miette!("serialize json: {err}"))?
            );
        } else {
            println!("migrations: {} pending (last created_at={last})", pending.len());
            for entry in &pending {
                println!("  - {} (when={})", entry.tag, entry.when);
            }
            if !pending.is_empty() {
                println!("dry-run only; re-run with --apply to execute after an automatic pg_dump");
            }
        }
        return Ok(());
    }

    // Automatic pre-migration backup before modifying schema.
    run_backup_pg(BackupPgArgs {
        database_url: args.database_url.clone(),
        database: args.database.clone(),
        dest_dir: args.backup_dir.clone(),
        retention_days: 30,
        analyze: false,
        dry_run: false,
        json: false,
    })?;

    let mut applied_tags = Vec::with_capacity(pending.len());
    for entry in &pending {
        let sql_path = args.dir.join(format!("{}.sql", entry.tag));
        let sql = fs::read_to_string(&sql_path)
            .map_err(|err| miette!("read migration {}: {err}", sql_path.display()))?;
        let normalized = sql.replace("\r\n", "\n");
        let digest = sha256_bytes(normalized.as_bytes());
        let cleaned = normalized.replace("--> statement-breakpoint", "");
        let tx_sql = format!(
            "{cleaned}\nINSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('{digest}', {});\n",
            entry.when
        );
        run_psql(&target, &tx_sql, true)?;
        applied_tags.push(entry.tag.clone());
    }

    if args.json {
        let payload = serde_json::json!({
            "applied": true,
            "count": applied_tags.len(),
            "tags": applied_tags,
        });
        println!(
            "{}",
            serde_json::to_string_pretty(&payload)
                .map_err(|err| miette!("serialize json: {err}"))?
        );
    } else {
        println!("applied {} migration(s): {}", applied_tags.len(), applied_tags.join(", "));
    }
    Ok(())
}

async fn probe_json(
    client: &reqwest::Client,
    name: &'static str,
    url: String,
    validate: impl FnOnce(&serde_json::Value) -> std::result::Result<String, String>,
) -> VerifyCheck {
    match client.get(&url).send().await {
        Ok(resp) => {
            let status = resp.status().as_u16();
            if !resp.status().is_success() {
                return VerifyCheck {
                    name,
                    url,
                    ok: false,
                    status: Some(status),
                    detail: format!("unexpected HTTP {status}"),
                };
            }
            match resp.json::<serde_json::Value>().await {
                Ok(body) => match validate(&body) {
                    Ok(detail) => VerifyCheck { name, url, ok: true, status: Some(status), detail },
                    Err(detail) => {
                        VerifyCheck { name, url, ok: false, status: Some(status), detail }
                    },
                },
                Err(err) => VerifyCheck {
                    name,
                    url,
                    ok: false,
                    status: Some(status),
                    detail: format!("invalid JSON: {err}"),
                },
            }
        },
        Err(err) => VerifyCheck {
            name,
            url,
            ok: false,
            status: None,
            detail: format!("request failed: {err}"),
        },
    }
}

async fn probe_html(
    client: &reqwest::Client,
    name: &'static str,
    url: String,
    required_marker: &str,
) -> VerifyCheck {
    match client.get(&url).send().await {
        Ok(resp) => {
            let status = resp.status().as_u16();
            if !resp.status().is_success() {
                return VerifyCheck {
                    name,
                    url,
                    ok: false,
                    status: Some(status),
                    detail: format!("unexpected HTTP {status}"),
                };
            }
            match resp.text().await {
                Ok(body) => {
                    let has_marker = body.contains(required_marker);
                    VerifyCheck {
                        name,
                        url,
                        ok: has_marker,
                        status: Some(status),
                        detail: if has_marker {
                            format!("html ok ({} bytes, marker present)", body.len())
                        } else {
                            format!("missing required marker `{required_marker}`")
                        },
                    }
                },
                Err(err) => VerifyCheck {
                    name,
                    url,
                    ok: false,
                    status: Some(status),
                    detail: format!("body read failed: {err}"),
                },
            }
        },
        Err(err) => VerifyCheck {
            name,
            url,
            ok: false,
            status: None,
            detail: format!("request failed: {err}"),
        },
    }
}

async fn run_verify(args: VerifyArgs) -> Result<()> {
    let base = args.base_url.trim_end_matches('/');
    let tv = args.tv_url.trim_end_matches('/');
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(args.timeout_secs))
        .user_agent(concat!("shenron-ops/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|err| miette!("build HTTP client: {err}"))?;

    let checks = vec![
        probe_json(&client, "api_health", format!("{base}/api/v1/health"), |v| {
            if v.get("ok").and_then(serde_json::Value::as_bool) == Some(true)
                || v.get("status").and_then(serde_json::Value::as_str) == Some("ok")
            {
                Ok("ok".to_owned())
            } else {
                Err(format!("unexpected health payload: {v}"))
            }
        })
        .await,
        probe_json(&client, "api_games", format!("{base}/api/v1/games?limit=5"), |v| {
            let count = v.get("items").and_then(serde_json::Value::as_array).map_or(0, Vec::len);
            if count > 0 {
                Ok(format!("{count} game items"))
            } else {
                Err("empty games catalog".to_owned())
            }
        })
        .await,
        probe_json(&client, "api_manga", format!("{base}/api/v1/manga/volumes?limit=5"), |v| {
            let count = v.get("items").and_then(serde_json::Value::as_array).map_or(0, Vec::len);
            if count > 0 {
                Ok(format!("{count} manga volumes"))
            } else {
                Err("empty manga catalog".to_owned())
            }
        })
        .await,
        probe_html(&client, "tv_home", format!("{tv}/"), "<html").await,
        probe_html(&client, "tv_movies", format!("{tv}/movies"), "<html").await,
        probe_html(&client, "tv_timeline", format!("{tv}/timeline"), "<html").await,
    ];

    let all_ok = checks.iter().all(|c| c.ok);
    if args.json {
        let payload = serde_json::json!({ "ok": all_ok, "checks": checks });
        println!(
            "{}",
            serde_json::to_string_pretty(&payload)
                .map_err(|err| miette!("serialize verify report: {err}"))?
        );
    } else {
        for c in &checks {
            println!(
                "[{}] {} ({:?}) {} — {}",
                if c.ok { "PASS" } else { "FAIL" },
                c.name,
                c.status,
                c.url,
                c.detail
            );
        }
    }

    if all_ok { Ok(()) } else { Err(miette!("one or more live verification checks failed")) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_cloud_neon_url_for_local_pg_backup() {
        assert!(validate_local_pg_target(Some("postgres://u:p@ep-x.neon.tech/db")).is_err());
        assert!(
            validate_local_pg_target(Some("postgres://postgres@127.0.0.1:5432/shenron_site"))
                .is_ok()
        );
        assert!(validate_local_pg_target(None).is_ok());
    }

    #[test]
    fn loads_only_pending_drizzle_journal_entries() {
        let dir = tempfile::tempdir().expect("tempdir");
        let meta = dir.path().join("meta");
        fs::create_dir_all(&meta).expect("create meta dir");
        fs::write(
            meta.join("_journal.json"),
            r#"{"entries":[{"tag":"0001_init","when":100},{"tag":"0002_tv","when":200}]}"#,
        )
        .expect("write journal");

        let pending = load_pending_migrations(dir.path(), 100).expect("load pending");
        assert_eq!(pending, vec![DrizzleEntry { tag: "0002_tv".to_owned(), when: 200 }]);
    }

    #[test]
    fn sqlite_hot_vacuum_backup_writes_verified_snapshot_and_sha256() {
        let dir = tempfile::tempdir().expect("tempdir");
        let src = dir.path().join("bot.db");
        let backups = dir.path().join("backups");

        let conn = rusqlite::Connection::open(&src).expect("create sqlite");
        conn.execute_batch(
            "PRAGMA journal_mode=WAL; CREATE TABLE t (id INTEGER PRIMARY KEY, body TEXT); INSERT INTO t VALUES (1, 'shenron');",
        )
        .expect("seed sqlite");
        drop(conn);

        run_backup_sqlite(BackupSqliteArgs {
            source: src,
            dest_dir: backups.clone(),
            retention_days: 14,
            min_bytes: 512,
            dry_run: false,
            json: true,
        })
        .expect("backup sqlite");

        let entries: Vec<PathBuf> = fs::read_dir(&backups)
            .expect("read backups")
            .map(|e| e.expect("entry").path())
            .collect();
        let db_file = entries
            .iter()
            .find(|p| p.extension().and_then(|e| e.to_str()) == Some("db"))
            .expect("db snapshot present");
        let sha_file = PathBuf::from(format!("{}.sha256", db_file.display()));
        assert!(sha_file.is_file());
        let expected_hash = sha256_file(db_file).expect("hash snapshot");
        let manifest = fs::read_to_string(&sha_file).expect("read manifest");
        assert!(manifest.starts_with(&expected_hash));

        // Verify the snapshot is a valid readable SQLite database containing the seeded row.
        let snap = rusqlite::Connection::open(db_file).expect("open snapshot");
        let body: String =
            snap.query_row("SELECT body FROM t WHERE id = 1", [], |row| row.get(0)).expect("row");
        assert_eq!(body, "shenron");
    }
}
