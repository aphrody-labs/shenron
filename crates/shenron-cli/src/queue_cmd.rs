// SPDX-License-Identifier: Apache-2.0
//! Persistent SQLite (WAL) parallel job queue and worker pool embedded in the single `shenron` binary.
//!
//! Enables zero-block continuous auto-deploy, parallel builds/verifications/backups, and full
//! auditability from CLI, HTTP control plane, MCP, and Web Dashboard.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Instant;

use chrono::Utc;
use clap::{Args, Subcommand};
use miette::{Result, miette};
use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};
use tokio::sync::{Mutex, Semaphore};

#[derive(Debug, Subcommand)]
pub enum QueueAction {
    /// Enqueue a new job (`deploy`, `build`, `bump`, `backup-pg`, `migrate`, `verify`, `check`).
    Enqueue(EnqueueArgs),
    /// List recent jobs from the persistent queue.
    List(ListArgs),
    /// Run the parallel worker loop (or `--once` to drain currently queued jobs and exit).
    Run(RunArgs),
    /// Cancel a queued job by ID.
    Cancel { id: i64 },
    /// Show aggregate queue metrics.
    Stats {
        #[arg(long, default_value_t = false)]
        json: bool,
    },
}

#[derive(Debug, Args)]
pub struct EnqueueArgs {
    /// Job kind: `deploy`, `build`, `bump`, `backup-pg`, `migrate`, `verify`, `check`.
    pub kind: String,

    /// Optional lane (`deploy` is serialized; `ops`, `build`, `verify` run in parallel).
    #[arg(long)]
    pub lane: Option<String>,

    /// Optional JSON payload string passed to the job runner.
    #[arg(long, default_value = "{}")]
    pub payload: String,

    /// Emit JSON output.
    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Args)]
pub struct ListArgs {
    #[arg(long, default_value_t = 30)]
    pub limit: usize,

    #[arg(long, default_value_t = false)]
    pub json: bool,
}

#[derive(Debug, Args)]
pub struct RunArgs {
    /// Maximum concurrent parallel workers.
    #[arg(long, default_value_t = 4)]
    pub concurrency: usize,

    /// Drain all currently queued jobs and exit (otherwise runs continuously).
    #[arg(long, default_value_t = false)]
    pub once: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QueueJob {
    pub id: i64,
    pub kind: String,
    pub lane: String,
    pub status: String,
    pub payload: String,
    pub output: String,
    pub exit_code: Option<i32>,
    pub created_at: String,
    pub started_at: Option<String>,
    pub finished_at: Option<String>,
    pub duration_ms: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct QueueStats {
    pub db_path: String,
    pub queued: i64,
    pub running: i64,
    pub succeeded: i64,
    pub failed: i64,
    pub cancelled: i64,
}

/// Resolve the persistent SQLite queue database path (`SHENRON_QUEUE_DB` or `<SHENRON_HOME>/control/queue.sqlite`).
pub fn default_queue_db_path() -> PathBuf {
    if let Ok(explicit) = std::env::var("SHENRON_QUEUE_DB")
        && !explicit.trim().is_empty()
    {
        return PathBuf::from(explicit);
    }
    let home = std::env::var("SHENRON_HOME")
        .ok()
        .filter(|v| !v.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| dirs::data_local_dir().map(|d| d.join("shenron")))
        .unwrap_or_else(|| PathBuf::from(".shenron"));
    home.join("control").join("queue.sqlite")
}

#[derive(Debug, Clone)]
pub struct JobQueue {
    db_path: PathBuf,
    deploy_lock: Arc<Mutex<()>>,
}

impl JobQueue {
    pub fn open(db_path: PathBuf) -> Result<Self> {
        if let Some(parent) = db_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|err| miette!("create queue dir {}: {err}", parent.display()))?;
        }
        let conn = Connection::open(&db_path)
            .map_err(|err| miette!("open queue sqlite {}: {err}", db_path.display()))?;
        conn.execute_batch(
            "PRAGMA journal_mode=WAL;
             PRAGMA busy_timeout=5000;
             CREATE TABLE IF NOT EXISTS control_jobs (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 kind TEXT NOT NULL,
                 lane TEXT NOT NULL,
                 status TEXT NOT NULL,
                 payload TEXT NOT NULL DEFAULT '{}',
                 output TEXT NOT NULL DEFAULT '',
                 exit_code INTEGER,
                 created_at TEXT NOT NULL,
                 started_at TEXT,
                 finished_at TEXT,
                 duration_ms INTEGER
             );
             CREATE INDEX IF NOT EXISTS idx_control_jobs_status ON control_jobs(status, id);",
        )
        .map_err(|err| miette!("init queue schema: {err}"))?;
        Ok(Self { db_path, deploy_lock: Arc::new(Mutex::new(())) })
    }

    #[must_use]
    pub fn path(&self) -> &Path {
        &self.db_path
    }

    fn connect(&self) -> Result<Connection> {
        let conn = Connection::open(&self.db_path)
            .map_err(|err| miette!("open queue {}: {err}", self.db_path.display()))?;
        conn.busy_timeout(std::time::Duration::from_secs(5))
            .map_err(|err| miette!("busy_timeout: {err}"))?;
        Ok(conn)
    }

    pub fn enqueue(&self, kind: &str, lane: Option<&str>, payload: &str) -> Result<QueueJob> {
        let resolved_lane = lane.unwrap_or(match kind {
            "deploy" | "ship" | "rollback" | "migrate" => "deploy",
            "build" => "build",
            _ => "ops",
        });
        let now = Utc::now().to_rfc3339();
        let conn = self.connect()?;
        conn.execute(
            "INSERT INTO control_jobs (kind, lane, status, payload, created_at) VALUES (?1, ?2, 'queued', ?3, ?4)",
            params![kind, resolved_lane, payload, now],
        )
        .map_err(|err| miette!("enqueue job: {err}"))?;
        let id = conn.last_insert_rowid();
        self.get(id)?.ok_or_else(|| miette!("enqueued job {id} disappeared"))
    }

    pub fn get(&self, id: i64) -> Result<Option<QueueJob>> {
        let conn = self.connect()?;
        let mut stmt = conn
            .prepare(
                "SELECT id, kind, lane, status, payload, output, exit_code, created_at, started_at, finished_at, duration_ms
                 FROM control_jobs WHERE id = ?1",
            )
            .map_err(|err| miette!("prepare get: {err}"))?;
        let mut rows = stmt.query(params![id]).map_err(|err| miette!("query get: {err}"))?;
        if let Some(row) = rows.next().map_err(|err| miette!("row get: {err}"))? {
            return Ok(Some(row_to_job(row)?));
        }
        Ok(None)
    }

    pub fn list(&self, limit: usize) -> Result<Vec<QueueJob>> {
        let conn = self.connect()?;
        let mut stmt = conn
            .prepare(
                "SELECT id, kind, lane, status, payload, output, exit_code, created_at, started_at, finished_at, duration_ms
                 FROM control_jobs ORDER BY id DESC LIMIT ?1",
            )
            .map_err(|err| miette!("prepare list: {err}"))?;
        let rows = stmt
            .query_map(params![limit as i64], |row| Ok(row_to_job(row)))
            .map_err(|err| miette!("query list: {err}"))?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|err| miette!("read row: {err}"))??);
        }
        Ok(out)
    }

    pub fn claim_next(&self) -> Result<Option<QueueJob>> {
        let conn = self.connect()?;
        let mut stmt = conn
            .prepare("SELECT id FROM control_jobs WHERE status = 'queued' ORDER BY id ASC LIMIT 1")
            .map_err(|err| miette!("prepare claim: {err}"))?;
        let id_opt: Option<i64> = stmt.query_row([], |row| row.get(0)).ok();
        let Some(id) = id_opt else {
            return Ok(None);
        };
        let started = Utc::now().to_rfc3339();
        let changed = conn
            .execute(
                "UPDATE control_jobs SET status = 'running', started_at = ?1 WHERE id = ?2 AND status = 'queued'",
                params![started, id],
            )
            .map_err(|err| miette!("claim update: {err}"))?;
        if changed == 0 {
            return Ok(None);
        }
        self.get(id)
    }

    pub fn finish(
        &self,
        id: i64,
        ok: bool,
        exit_code: i32,
        output: &str,
        duration_ms: i64,
    ) -> Result<()> {
        let conn = self.connect()?;
        let status = if ok { "succeeded" } else { "failed" };
        let finished = Utc::now().to_rfc3339();
        conn.execute(
            "UPDATE control_jobs SET status = ?1, exit_code = ?2, output = ?3, finished_at = ?4, duration_ms = ?5 WHERE id = ?6",
            params![status, exit_code, output, finished, duration_ms, id],
        )
        .map_err(|err| miette!("finish job {id}: {err}"))?;
        Ok(())
    }

    pub fn cancel(&self, id: i64) -> Result<bool> {
        let conn = self.connect()?;
        let finished = Utc::now().to_rfc3339();
        let changed = conn
            .execute(
                "UPDATE control_jobs SET status = 'cancelled', finished_at = ?1 WHERE id = ?2 AND status = 'queued'",
                params![finished, id],
            )
            .map_err(|err| miette!("cancel job {id}: {err}"))?;
        Ok(changed > 0)
    }

    pub fn stats(&self) -> Result<QueueStats> {
        let conn = self.connect()?;
        let count_status = |st: &str| -> i64 {
            conn.query_row(
                "SELECT COUNT(*) FROM control_jobs WHERE status = ?1",
                params![st],
                |row| row.get(0),
            )
            .unwrap_or(0)
        };
        Ok(QueueStats {
            db_path: self.db_path.display().to_string(),
            queued: count_status("queued"),
            running: count_status("running"),
            succeeded: count_status("succeeded"),
            failed: count_status("failed"),
            cancelled: count_status("cancelled"),
        })
    }

    /// Execute one claimed job asynchronously, serializing the `deploy` lane while running all
    /// other lanes concurrently.
    pub async fn execute_job(&self, job: QueueJob) {
        let _deploy_guard =
            if job.lane == "deploy" { Some(self.deploy_lock.lock().await) } else { None };
        let started = Instant::now();
        let outcome = dispatch_job_command(&job).await;
        let duration_ms = i64::try_from(started.elapsed().as_millis()).unwrap_or(i64::MAX);
        match outcome {
            Ok(output) => {
                let _ = self.finish(job.id, true, 0, &output, duration_ms);
            },
            Err(err) => {
                let _ = self.finish(job.id, false, 1, &format!("{err:?}"), duration_ms);
            },
        }
    }

    /// Drain all currently queued jobs in parallel up to `concurrency`.
    pub async fn drain_parallel(&self, concurrency: usize) -> usize {
        let sem = Arc::new(Semaphore::new(concurrency.max(1)));
        let mut handles = Vec::new();
        while let Ok(Some(job)) = self.claim_next() {
            let Ok(permit) = Arc::clone(&sem).acquire_owned().await else {
                break;
            };
            let queue = self.clone();
            handles.push(tokio::spawn(async move {
                queue.execute_job(job).await;
                drop(permit);
            }));
        }
        let count = handles.len();
        for h in handles {
            let _ = h.await;
        }
        count
    }
}

fn row_to_job(row: &rusqlite::Row<'_>) -> Result<QueueJob> {
    Ok(QueueJob {
        id: row.get(0).map_err(|e| miette!("col 0: {e}"))?,
        kind: row.get(1).map_err(|e| miette!("col 1: {e}"))?,
        lane: row.get(2).map_err(|e| miette!("col 2: {e}"))?,
        status: row.get(3).map_err(|e| miette!("col 3: {e}"))?,
        payload: row.get(4).map_err(|e| miette!("col 4: {e}"))?,
        output: row.get(5).map_err(|e| miette!("col 5: {e}"))?,
        exit_code: row.get(6).map_err(|e| miette!("col 6: {e}"))?,
        created_at: row.get(7).map_err(|e| miette!("col 7: {e}"))?,
        started_at: row.get(8).map_err(|e| miette!("col 8: {e}"))?,
        finished_at: row.get(9).map_err(|e| miette!("col 9: {e}"))?,
        duration_ms: row.get(10).map_err(|e| miette!("col 10: {e}"))?,
    })
}

async fn dispatch_job_command(job: &QueueJob) -> Result<String> {
    let payload: serde_json::Value =
        serde_json::from_str(&job.payload).unwrap_or_else(|_| serde_json::json!({}));
    match job.kind.as_str() {
        "check" => {
            let root = std::env::current_dir().map_err(|e| miette!("cwd: {e}"))?;
            let report = crate::deploy_cmd::validate_environment(&root)?;
            let text = serde_json::to_string_pretty(&report).map_err(|e| miette!("json: {e}"))?;
            if report.ok { Ok(text) } else { Err(miette!("{text}")) }
        },
        "bump" => {
            let root = std::env::current_dir().map_err(|e| miette!("cwd: {e}"))?;
            let apply = payload.get("apply").and_then(serde_json::Value::as_bool).unwrap_or(false);
            let level = match payload.get("level").and_then(serde_json::Value::as_str) {
                Some("major") => Some(crate::bump_cmd::BumpLevel::Major),
                Some("minor") => Some(crate::bump_cmd::BumpLevel::Minor),
                Some("patch") => Some(crate::bump_cmd::BumpLevel::Patch),
                _ => None,
            };
            let auto = level.is_none();
            let status = crate::bump_cmd::inspect_or_bump(&root, level, None, auto, apply)?;
            serde_json::to_string_pretty(&status).map_err(|e| miette!("json: {e}"))
        },
        "verify" => {
            let base_url = payload
                .get("base_url")
                .and_then(serde_json::Value::as_str)
                .unwrap_or("https://dragonballfr.com")
                .to_owned();
            let tv_url = payload
                .get("tv_url")
                .and_then(serde_json::Value::as_str)
                .unwrap_or("https://tv.dragonballfr.com")
                .to_owned();
            crate::ops_cmd::run(crate::ops_cmd::OpsAction::Verify(crate::ops_cmd::VerifyArgs {
                base_url,
                tv_url,
                timeout_secs: 15,
                json: true,
            }))
            .await?;
            Ok("live verification passed".to_owned())
        },
        "deploy" | "ship" => {
            let apply = payload.get("apply").and_then(serde_json::Value::as_bool).unwrap_or(false);
            let local = payload.get("local").and_then(serde_json::Value::as_bool).unwrap_or(false);
            let host = payload
                .get("host")
                .and_then(serde_json::Value::as_str)
                .unwrap_or(crate::deploy_cmd::DEFAULT_DEPLOY_HOST)
                .to_owned();
            let lane = match payload.get("lane").and_then(serde_json::Value::as_str) {
                Some("rust") => crate::deploy_cmd::DeployLane::Rust,
                Some("site") => crate::deploy_cmd::DeployLane::Site,
                Some("bot") => crate::deploy_cmd::DeployLane::Bot,
                _ => crate::deploy_cmd::DeployLane::All,
            };
            crate::deploy_cmd::run(crate::deploy_cmd::DeployAction::Ship(
                crate::deploy_cmd::ShipArgs {
                    host: host.clone(),
                    release_root: crate::deploy_cmd::DEFAULT_RELEASE_ROOT.to_owned(),
                    lane,
                    sha: None,
                    local,
                    apply,
                    json: true,
                },
            ))
            .await?;
            Ok(format!(
                "deploy ship completed (host={host}, lane={}, apply={apply})",
                lane.as_str()
            ))
        },
        "backup-pg" => {
            let dry_run =
                payload.get("dry_run").and_then(serde_json::Value::as_bool).unwrap_or(true);
            crate::ops_cmd::run(crate::ops_cmd::OpsAction::BackupPg(
                crate::ops_cmd::BackupPgArgs {
                    database_url: std::env::var("DATABASE_URL").ok(),
                    database: "shenron_site".to_owned(),
                    dest_dir: PathBuf::from("/var/backups/shenron"),
                    retention_days: 14,
                    analyze: true,
                    dry_run,
                    json: true,
                },
            ))
            .await?;
            Ok(format!("backup-pg completed (dry_run={dry_run})"))
        },
        "noop" => Ok(format!("noop ok: {}", job.payload)),
        other => Err(miette!("unsupported queue job kind `{other}`")),
    }
}

pub async fn run(action: QueueAction) -> Result<()> {
    let queue = JobQueue::open(default_queue_db_path())?;
    match action {
        QueueAction::Enqueue(args) => {
            let job = queue.enqueue(&args.kind, args.lane.as_deref(), &args.payload)?;
            if args.json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&job).map_err(|e| miette!("json: {e}"))?
                );
            } else {
                println!("enqueued job #{} ({}, lane={})", job.id, job.kind, job.lane);
            }
            Ok(())
        },
        QueueAction::List(args) => {
            let jobs = queue.list(args.limit)?;
            if args.json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&jobs).map_err(|e| miette!("json: {e}"))?
                );
            } else {
                for job in jobs {
                    println!(
                        "#{} [{}] {} (lane={}, {}ms)",
                        job.id,
                        job.status,
                        job.kind,
                        job.lane,
                        job.duration_ms.unwrap_or(0)
                    );
                }
            }
            Ok(())
        },
        QueueAction::Run(args) => {
            if args.once {
                let processed = queue.drain_parallel(args.concurrency).await;
                println!("processed {processed} job(s) with concurrency={}", args.concurrency);
                return Ok(());
            }
            println!("shenron queue worker listening (concurrency={})", args.concurrency);
            loop {
                let processed = queue.drain_parallel(args.concurrency).await;
                if processed == 0 {
                    tokio::select! {
                        () = tokio::time::sleep(std::time::Duration::from_secs(2)) => {}
                        _ = tokio::signal::ctrl_c() => break,
                    }
                }
            }
            Ok(())
        },
        QueueAction::Cancel { id } => {
            let cancelled = queue.cancel(id)?;
            println!("job #{id} cancelled={cancelled}");
            Ok(())
        },
        QueueAction::Stats { json } => {
            let stats = queue.stats()?;
            if json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&stats).map_err(|e| miette!("json: {e}"))?
                );
            } else {
                println!(
                    "queue ({}) queued={} running={} succeeded={} failed={} cancelled={}",
                    stats.db_path,
                    stats.queued,
                    stats.running,
                    stats.succeeded,
                    stats.failed,
                    stats.cancelled
                );
            }
            Ok(())
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn parallel_queue_persists_and_executes_jobs_concurrently() {
        let dir = tempfile::tempdir().expect("tempdir");
        let queue = JobQueue::open(dir.path().join("queue.sqlite")).expect("open queue");
        let j1 = queue.enqueue("noop", Some("ops"), r#"{"n":1}"#).expect("enqueue 1");
        let j2 = queue.enqueue("noop", Some("ops"), r#"{"n":2}"#).expect("enqueue 2");
        let j3 = queue.enqueue("noop", Some("deploy"), r#"{"n":3}"#).expect("enqueue 3");
        assert!(queue.cancel(j3.id).expect("cancel"));

        let count = queue.drain_parallel(4).await;
        assert_eq!(count, 2);

        let stats = queue.stats().expect("stats");
        assert_eq!(stats.succeeded, 2);
        assert_eq!(stats.cancelled, 1);
        assert_eq!(stats.queued, 0);
        assert_eq!(queue.get(j1.id).expect("get").expect("some").status, "succeeded");
        assert_eq!(queue.get(j2.id).expect("get").expect("some").status, "succeeded");
    }
}
