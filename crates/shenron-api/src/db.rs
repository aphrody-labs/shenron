// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Native Rust PostgreSQL (`deadpool-postgres` / `tokio-postgres`) + Redis 8 (`redis`)
//! with bounded in-process LRU/TTL `MemoryCache` fallback (10k entries).

use std::{
    collections::HashMap,
    sync::{Arc, RwLock},
    time::{Duration, Instant},
};

use deadpool_postgres::{
    Config as PgConfig, ManagerConfig, Pool, PoolConfig, RecyclingMethod, Runtime,
};
use redis::AsyncCommands;
use serde::{Serialize, de::DeserializeOwned};
use serde_json::{Value, json};
use tokio_postgres::NoTls;

const MAX_MEMORY_CACHE_ENTRIES: usize = 10_000;

/// Database connection health snapshot (zero secrets).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DbHealth {
    pub configured: bool,
    pub connected: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub latency_ms: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

/// Cache layer status (Redis 8 or bounded in-process MemoryCache).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheHealth {
    pub backend: String,
    pub connected: bool,
    pub memory_entries: usize,
}

#[derive(Clone)]
struct CacheEntry {
    value: String,
    expires_at: Instant,
}

/// Shared PostgreSQL + Redis + MemoryCache backend state.
#[derive(Clone)]
pub struct BackendStore {
    pg: Option<Pool>,
    redis_url: Option<String>,
    redis: Arc<tokio::sync::RwLock<Option<redis::aio::ConnectionManager>>>,
    memory_cache: Arc<RwLock<HashMap<String, CacheEntry>>>,
}

impl BackendStore {
    /// Create a store from centralized [`crate::env::ServerEnv`] (`DATABASE_URL`, `REDIS_URL`/`VALKEY_URL`).
    /// Missing variables degrade gracefully so unit tests and offline mode still run.
    #[must_use]
    pub fn from_server_env(env: &crate::env::ServerEnv) -> Self {
        Self::new(
            env.database_url.as_ref().map(|v| v.value.as_str()),
            env.redis_url.as_ref().map(|v| v.value.as_str()),
        )
    }

    /// Create a store from `DATABASE_URL` and `REDIS_URL`/`VALKEY_URL` environment variables.
    /// Missing variables degrade gracefully so unit tests and offline mode still run.
    #[must_use]
    pub fn from_env() -> Self {
        Self::from_server_env(&crate::env::ServerEnv::from_env())
    }

    /// Create an empty offline store (for unit tests without PostgreSQL/Redis).
    #[must_use]
    pub fn offline() -> Self {
        Self::new(None, None)
    }

    /// Build a pool from explicit optional URLs.
    #[must_use]
    pub fn new(database_url: Option<&str>, redis_url: Option<&str>) -> Self {
        let pg = database_url.and_then(|url| {
            let max_size = std::env::var("DATABASE_POOL_MAX")
                .ok()
                .and_then(|v| v.trim().parse::<usize>().ok())
                .map(|n| n.clamp(1, 20))
                .unwrap_or(10);
            let mut cfg = PgConfig::new();
            cfg.url = Some(url.to_owned());
            cfg.manager = Some(ManagerConfig { recycling_method: RecyclingMethod::Fast });
            cfg.pool = Some(PoolConfig::new(max_size));
            match cfg.create_pool(Some(Runtime::Tokio1), NoTls) {
                Ok(pool) => Some(pool),
                Err(err) => {
                    tracing::warn!(%err, "failed to create PostgreSQL pool");
                    None
                },
            }
        });
        Self {
            pg,
            redis_url: redis_url.map(str::to_owned),
            redis: Arc::new(tokio::sync::RwLock::new(None)),
            memory_cache: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    /// Acquire a pooled PostgreSQL client, if `DATABASE_URL` was configured.
    pub async fn pg_client(&self) -> Result<deadpool_postgres::Object, String> {
        let pool = self.pg.as_ref().ok_or_else(|| "DATABASE_URL is not configured".to_owned())?;
        pool.get().await.map_err(|err| format!("postgres pool: {err}"))
    }

    /// Whether PostgreSQL is configured.
    #[must_use]
    pub fn has_pg(&self) -> bool {
        self.pg.is_some()
    }

    /// Check live PostgreSQL connectivity (`SELECT 1`).
    pub async fn check_db(&self) -> DbHealth {
        if self.pg.is_none() {
            return DbHealth { configured: false, connected: false, latency_ms: None, error: None };
        }
        let started = Instant::now();
        match self.pg_client().await {
            Ok(client) => match client.query_one("SELECT 1", &[]).await {
                Ok(_) => DbHealth {
                    configured: true,
                    connected: true,
                    latency_ms: Some(started.elapsed().as_millis() as u64),
                    error: None,
                },
                Err(err) => DbHealth {
                    configured: true,
                    connected: false,
                    latency_ms: Some(started.elapsed().as_millis() as u64),
                    error: Some(err.to_string()),
                },
            },
            Err(err) => DbHealth {
                configured: true,
                connected: false,
                latency_ms: Some(started.elapsed().as_millis() as u64),
                error: Some(err),
            },
        }
    }

    /// Acquire the cached auto-reconnecting Redis `ConnectionManager` if `REDIS_URL` is configured.
    pub async fn redis_conn(&self) -> Option<redis::aio::ConnectionManager> {
        if let Some(existing) = self.redis.read().await.clone() {
            return Some(existing);
        }
        let url = self.redis_url.as_deref()?;
        let client = redis::Client::open(url).ok()?;
        let mgr = redis::aio::ConnectionManager::new(client).await.ok()?;
        let mut guard = self.redis.write().await;
        *guard = Some(mgr.clone());
        Some(mgr)
    }

    /// Delete a key from the in-process `MemoryCache` fallback; returns true if removed.
    #[must_use]
    pub fn delete_memory_cache(&self, key: &str) -> bool {
        self.memory_cache.write().ok().and_then(|mut m| m.remove(key)).is_some()
    }

    /// List non-expired keys in the in-process `MemoryCache` matching a simple `*` glob pattern.
    #[must_use]
    pub fn list_memory_cache_keys(&self, pattern: &str) -> Vec<String> {
        let now = Instant::now();
        let Ok(guard) = self.memory_cache.read() else {
            return Vec::new();
        };
        let mut keys: Vec<String> = guard
            .iter()
            .filter(|(k, v)| v.expires_at > now && glob_match(pattern, k))
            .map(|(k, _)| k.clone())
            .collect();
        keys.sort();
        keys
    }

    /// Count active entries in the in-process `MemoryCache`.
    #[must_use]
    pub fn memory_cache_len(&self) -> usize {
        let now = Instant::now();
        self.memory_cache
            .read()
            .map(|m| m.values().filter(|v| v.expires_at > now).count())
            .unwrap_or(0)
    }

    /// Check Redis / MemoryCache status.
    pub async fn check_cache(&self) -> CacheHealth {
        let mem_len = self.memory_cache.read().map(|m| m.len()).unwrap_or(0);
        if self.redis_url.is_some()
            && let Some(mut conn) = self.redis_conn().await
        {
            let ping: redis::RedisResult<String> = redis::cmd("PING").query_async(&mut conn).await;
            if ping.is_ok() {
                return CacheHealth {
                    backend: "redis-8".to_owned(),
                    connected: true,
                    memory_entries: mem_len,
                };
            }
        }
        CacheHealth {
            backend: "memory-lru-10k".to_owned(),
            connected: true,
            memory_entries: mem_len,
        }
    }

    /// Read a cached string from Redis (if available) or bounded in-process MemoryCache.
    pub async fn read_cache(&self, key: &str) -> Option<String> {
        if let Some(mut conn) = self.redis_conn().await
            && let Ok(Some(val)) = conn.get::<_, Option<String>>(key).await
        {
            return Some(val);
        }
        let now = Instant::now();
        let guard = self.memory_cache.read().ok()?;
        guard.get(key).filter(|entry| entry.expires_at > now).map(|entry| entry.value.clone())
    }

    /// Write a cached string into Redis (best-effort) and bounded in-process MemoryCache.
    pub async fn write_cache(&self, key: &str, value: &str, ttl_secs: u64) {
        let ttl = ttl_secs.max(1);
        if let Some(mut conn) = self.redis_conn().await {
            let _: redis::RedisResult<()> = conn.set_ex(key, value, ttl).await;
        }
        if let Ok(mut guard) = self.memory_cache.write() {
            if guard.len() >= MAX_MEMORY_CACHE_ENTRIES {
                let now = Instant::now();
                guard.retain(|_, v| v.expires_at > now);
                if guard.len() >= MAX_MEMORY_CACHE_ENTRIES {
                    guard.clear();
                }
            }
            guard.insert(
                key.to_owned(),
                CacheEntry {
                    value: value.to_owned(),
                    expires_at: Instant::now() + Duration::from_secs(ttl),
                },
            );
        }
    }

    /// Read and deserialize a JSON payload from Redis 8 or the in-process fallback cache.
    pub async fn read_cache_json<T: DeserializeOwned>(&self, key: &str) -> Option<T> {
        let raw = self.read_cache(key).await?;
        serde_json::from_str::<T>(&raw).ok()
    }

    /// Serialize and write a JSON payload to Redis 8 and the in-process fallback cache.
    pub async fn write_cache_json<T: Serialize + ?Sized>(&self, key: &str, value: &T, ttl_secs: u64) {
        if let Ok(raw) = serde_json::to_string(value) {
            self.write_cache(key, &raw, ttl_secs).await;
        }
    }

    /// Helper: run a SQL query returning a single JSON object/array via PostgreSQL `row_to_json`/`json_agg`,
    /// or return `fallback` cleanly when PostgreSQL is offline or the table is absent.
    pub async fn query_json_rows(
        &self,
        sql: &str,
        params: &[&(dyn tokio_postgres::types::ToSql + Sync)],
    ) -> Result<Vec<Value>, String> {
        let client = self.pg_client().await?;
        let rows = client.query(sql, params).await.map_err(|e| format!("sql query: {e}"))?;
        let mut out = Vec::with_capacity(rows.len());
        for row in rows {
            if let Ok(val) = row.try_get::<_, Value>(0) {
                out.push(val);
            }
        }
        Ok(out)
    }

    /// Helper: run a `SELECT count(*)::bigint` query returning 0 on error/offline.
    pub async fn query_count(
        &self,
        sql: &str,
        params: &[&(dyn tokio_postgres::types::ToSql + Sync)],
    ) -> i64 {
        let Ok(client) = self.pg_client().await else {
            return 0;
        };
        match client.query_one(sql, params).await {
            Ok(row) => row
                .try_get::<_, i64>(0)
                .unwrap_or_else(|_| row.try_get::<_, i32>(0).map(i64::from).unwrap_or(0)),
            Err(_) => 0,
        }
    }

    /// Collect high-level catalog counts from PostgreSQL for `/api/v1/indexer/status` and `/api/internal/bot/stats`.
    pub async fn catalog_counts(&self) -> Value {
        let episodes = self
            .query_count("SELECT count(*)::bigint FROM bot.db_episodes WHERE visible = true", &[])
            .await;
        let movies = self
            .query_count("SELECT count(*)::bigint FROM bot.db_movies WHERE visible = true", &[])
            .await;
        let sagas = self
            .query_count("SELECT count(*)::bigint FROM bot.db_sagas WHERE visible = true", &[])
            .await;
        let games = self
            .query_count("SELECT count(*)::bigint FROM bot.db_games WHERE visible = true", &[])
            .await;
        let characters = self
            .query_count("SELECT count(*)::bigint FROM bot.db_characters WHERE visible = true", &[])
            .await;
        let manga_volumes = self
            .query_count(
                "SELECT count(*)::bigint FROM bot.db_manga_volumes WHERE visible = true",
                &[],
            )
            .await;
        let manga_chapters = self
            .query_count(
                "SELECT count(*)::bigint FROM bot.db_manga_chapters WHERE visible = true",
                &[],
            )
            .await;
        let databooks = self
            .query_count("SELECT count(*)::bigint FROM bot.db_databooks WHERE visible = true", &[])
            .await;
        let timeline = self
            .query_count(
                "SELECT count(*)::bigint FROM bot.db_timeline_events WHERE visible = true",
                &[],
            )
            .await;
        json!({
            "episodes": episodes,
            "movies": movies,
            "sagas": sagas,
            "games": games,
            "characters": characters,
            "mangaVolumes": manga_volumes,
            "mangaChapters": manga_chapters,
            "databooks": databooks,
            "timeline": timeline,
        })
    }
}

fn glob_match(pattern: &str, text: &str) -> bool {
    if pattern == "*" {
        return true;
    }
    let parts: Vec<&str> = pattern.split('*').collect();
    if parts.len() == 1 {
        return pattern == text;
    }
    let mut rest = text;
    for (idx, part) in parts.iter().enumerate() {
        if part.is_empty() {
            continue;
        }
        if idx == 0 {
            let Some(after) = rest.strip_prefix(part) else {
                return false;
            };
            rest = after;
        } else if idx == parts.len() - 1 {
            return rest.ends_with(part);
        } else {
            let Some(pos) = rest.find(part) else {
                return false;
            };
            rest = &rest[pos + part.len()..];
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn offline_store_caches_in_memory_and_reports_health() {
        let store = BackendStore::offline();
        let db = store.check_db().await;
        assert!(!db.configured);
        assert!(!db.connected);

        store.write_cache("k1", "v1", 60).await;
        assert_eq!(store.read_cache("k1").await.as_deref(), Some("v1"));
        let cache = store.check_cache().await;
        assert_eq!(cache.backend, "memory-lru-10k");
        assert!(cache.connected);
        assert_eq!(cache.memory_entries, 1);
    }
}
