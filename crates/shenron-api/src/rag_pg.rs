// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! PostgreSQL 18 (`shenron_compute.*` + `pgvector`) and Redis 8 hybrid RAG engine.
//!
//! Queries the persistent `shenron_compute.shenron_rag_documents` corpus with GIN
//! full-text search, optional `pgvector` HNSW cosine similarity (respecting strict
//! model/dimension vector-space separation — never mixing E5 and Nomic vectors),
//! RRF fusion, Redis 8 revision-scoped caching, and grounded LLM generation via
//! [`shenron_rag::AiClient`]. Falls back cleanly to [`shenron_rag::LocalCorpus`]
//! only when PostgreSQL is offline or unpopulated (e.g. unit tests).

use std::collections::{BTreeMap, HashMap, HashSet};
#[cfg(feature = "local-ml")]
use std::sync::{
    Arc, OnceLock,
    atomic::{AtomicBool, Ordering},
};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use shenron_rag::{
    AiClient, AiConfig, AiRequest, Embedder, LocalCorpus, LocalSearchOptions, OpenAiCompatEmbedder,
    ai_env::{CfAccessHeaders, EMBED_BASE_URL, EMBED_DIMENSIONS, EMBED_MODEL},
    dragonball::process_env,
};
#[cfg(feature = "local-ml")]
use shenron_rag::{FastEmbedder, LocalEmbeddingPreset};

use crate::{AppState, db::BackendStore};

const RAG_SEARCH_CACHE_TTL_SECS: u64 = 120;
const RAG_EMBED_CACHE_TTL_SECS: u64 = 1800;
const RAG_STATS_CACHE_TTL_SECS: u64 = 30;
const RRF_K: f64 = 60.0;

#[derive(Debug, Clone, Default)]
pub struct RagQueryParams {
    pub q: String,
    pub limit: usize,
    pub lang: Option<String>,
    pub kind: Option<String>,
    pub source_id: Option<String>,
    pub entity: Option<String>,
    pub include_content: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RagHitRecord {
    pub rowid: i64,
    pub kind: String,
    pub title: String,
    pub url: String,
    pub snippet: String,
    pub score: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lang: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub content: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RagSearchOutcome {
    pub q: String,
    pub mode: String,
    pub backend: String,
    pub total: usize,
    pub results: Vec<RagHitRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceCountRecord {
    #[serde(rename = "source_id")]
    pub source_id: String,
    pub kind: String,
    pub n: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GpuVectorModelCount {
    pub model: String,
    pub dimensions: i32,
    pub count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PgRagStats {
    pub total_docs: i64,
    pub visible_docs: i64,
    pub vectors_384: i64,
    pub e5_model: Option<String>,
    pub last_indexed_at: Option<String>,
    pub epoch: Option<String>,
    pub revision: i64,
    pub kinds: BTreeMap<String, i64>,
    pub sources: Vec<SourceCountRecord>,
    pub gpu_vectors: Vec<GpuVectorModelCount>,
    pub wiki: Value,
    pub wiki_total: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatCitation {
    pub n: usize,
    pub url: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_id: Option<String>,
}

#[derive(Debug, Clone)]
pub struct RagChatRequest {
    pub q: String,
    pub persona: String,
    pub page_context: String,
    pub lang: Option<String>,
    pub entity: Option<String>,
    pub source_id: Option<String>,
    pub kind: Option<String>,
}

pub enum RagChatOutcome {
    EmptyQuery,
    Ok {
        answer: String,
        citations: Vec<ChatCitation>,
        refusal: bool,
        lang: String,
        hits: Vec<RagHitRecord>,
        mode: String,
        model: String,
    },
    LlmUnavailable {
        answer: String,
        hits: Vec<RagHitRecord>,
        mode: String,
    },
}

#[derive(Debug, Clone)]
struct CandidateDoc {
    rowid: i64,
    doc_key: String,
    kind: String,
    title: String,
    url: String,
    content: String,
    source_id: Option<String>,
    lang: Option<String>,
}

#[derive(Debug, Clone)]
enum QueryVector {
    E5Small384(Vec<f32>),
    GpuNomic768 { model: String, vec: Vec<f32> },
}

#[cfg(feature = "local-ml")]
static LOCAL_E5_SLOT: OnceLock<Arc<tokio::sync::RwLock<Option<Arc<FastEmbedder>>>>> =
    OnceLock::new();
#[cfg(feature = "local-ml")]
static LOCAL_E5_WARMING: AtomicBool = AtomicBool::new(false);

fn sha256_short_hex(raw: &str) -> String {
    let digest = Sha256::digest(raw.as_bytes());
    digest.iter().take(12).map(|b| format!("{b:02x}")).collect()
}

/// Deterministic positive 63-bit row identifier derived from document identity.
#[must_use]
pub fn stable_rowid(entity_id: &str, doc_id: &str) -> i64 {
    let key = if entity_id.trim().is_empty() { doc_id } else { entity_id };
    let digest = Sha256::digest(key.as_bytes());
    let mut bytes = [0_u8; 8];
    bytes.copy_from_slice(&digest[..8]);
    let raw = i64::from_be_bytes(bytes) & i64::MAX;
    if raw == 0 { 1 } else { raw }
}

/// Truncate text safely on a UTF-8 character boundary.
#[must_use]
pub fn truncate_chars(text: &str, max_chars: usize) -> String {
    let compact = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if compact.chars().count() <= max_chars {
        return compact;
    }
    let cutoff = compact
        .char_indices()
        .nth(max_chars.saturating_sub(1))
        .map_or(compact.len(), |(idx, _)| idx);
    format!("{}...", compact[..cutoff].trim_end())
}

/// Normalize an AI endpoint URL from either `<origin>`, `<base>/v1`, or full operation path.
#[must_use]
pub fn normalize_operation_url(raw: &str, operation: &str) -> String {
    let trimmed = raw.trim().trim_end_matches('/');
    let op = operation.trim_start_matches('/');
    if trimmed.ends_with(&format!("/{op}")) {
        return trimmed.to_owned();
    }
    if trimmed.ends_with("/v1") {
        return format!("{trimmed}/{op}");
    }
    format!("{trimmed}/v1/{op}")
}

fn pgvector_literal(vec: &[f32]) -> String {
    let body = vec.iter().map(|v| format!("{v:.6}")).collect::<Vec<_>>().join(",");
    format!("[{body}]")
}

async fn read_cache_revision(store: &BackendStore) -> Option<(Option<String>, i64)> {
    let client = store.pg_client().await.ok()?;
    let row = client
        .query_opt(
            "SELECT epoch::text, revision::bigint FROM shenron_compute.shenron_rag_cache_state WHERE singleton = true",
            &[],
        )
        .await
        .ok()??;
    let epoch: Option<String> = row.try_get(0).ok();
    let revision: i64 = row.try_get(1).unwrap_or(0);
    Some((epoch, revision))
}

/// Read visible PG corpus & wiki stats with short Redis 8 caching.
pub async fn query_pg_stats(store: &BackendStore) -> Option<PgRagStats> {
    if !store.has_pg() {
        return None;
    }
    let cache_state = read_cache_revision(store).await;
    let cache_key = match &cache_state {
        Some((Some(epoch), rev)) => format!("v1:rag:stats:{epoch}:{rev}"),
        _ => "v1:rag:stats:latest".to_owned(),
    };
    if let Some(cached) = store.read_cache_json::<PgRagStats>(&cache_key).await {
        return Some(cached);
    }

    let client = store.pg_client().await.ok()?;
    let doc_row = client
        .query_one(
            "SELECT count(*)::bigint AS total_docs,
                    count(*) FILTER (WHERE COALESCE(metadata->>'visible', 'true') <> 'false')::bigint AS visible_docs
             FROM shenron_compute.shenron_rag_documents
             WHERE corpus IN ('shenron', 'dragonball_shenron')",
            &[],
        )
        .await
        .ok()?;
    let total_docs: i64 = doc_row.try_get(0).unwrap_or(0);
    let visible_docs: i64 = doc_row.try_get(1).unwrap_or(0);
    if total_docs == 0 {
        return None;
    }

    let vec_row = client
        .query_opt(
            "SELECT count(*)::bigint AS vectors_384, max(model) AS e5_model, max(created_at)::text AS last_indexed
             FROM shenron_compute.shenron_vectors",
            &[],
        )
        .await
        .ok()
        .flatten();
    let (vectors_384, e5_model, last_indexed_at) = match vec_row {
        Some(row) => (
            row.try_get::<_, i64>(0).unwrap_or(0),
            row.try_get::<_, Option<String>>(1).unwrap_or(None),
            row.try_get::<_, Option<String>>(2).unwrap_or(None),
        ),
        None => (0, None, None),
    };

    let kind_rows = client
        .query(
            "SELECT COALESCE(NULLIF(metadata->>'kind', ''), 'document') AS kind, count(*)::bigint AS n
             FROM shenron_compute.shenron_rag_documents
             WHERE corpus IN ('shenron', 'dragonball_shenron')
               AND COALESCE(metadata->>'visible', 'true') <> 'false'
             GROUP BY 1
             ORDER BY 2 DESC",
            &[],
        )
        .await
        .unwrap_or_default();
    let mut kinds = BTreeMap::new();
    for row in kind_rows {
        if let (Ok(kind), Ok(n)) = (row.try_get::<_, String>(0), row.try_get::<_, i64>(1)) {
            kinds.insert(kind, n);
        }
    }

    let source_rows = client
        .query(
            "SELECT COALESCE(NULLIF(metadata->>'originSourceId', ''), NULLIF(metadata->>'sourceId', ''), NULLIF(metadata->>'source_id', ''), 'shenron') AS source_id,
                    COALESCE(NULLIF(metadata->>'kind', ''), 'document') AS kind,
                    count(*)::bigint AS n
             FROM shenron_compute.shenron_rag_documents
             WHERE corpus IN ('shenron', 'dragonball_shenron')
               AND COALESCE(metadata->>'visible', 'true') <> 'false'
             GROUP BY 1, 2
             ORDER BY 3 DESC
             LIMIT 100",
            &[],
        )
        .await
        .unwrap_or_default();
    let mut sources = Vec::with_capacity(source_rows.len());
    for row in source_rows {
        if let (Ok(source_id), Ok(kind), Ok(n)) =
            (row.try_get::<_, String>(0), row.try_get::<_, String>(1), row.try_get::<_, i64>(2))
        {
            sources.push(SourceCountRecord { source_id, kind, n });
        }
    }

    let gpu_rows = client
        .query(
            "SELECT model, dimensions, count(*)::bigint AS n
             FROM shenron_compute.shenron_gpu_vectors
             GROUP BY 1, 2
             ORDER BY 3 DESC
             LIMIT 10",
            &[],
        )
        .await
        .unwrap_or_default();
    let mut gpu_vectors = Vec::with_capacity(gpu_rows.len());
    for row in gpu_rows {
        if let (Ok(model), Ok(dimensions), Ok(count)) =
            (row.try_get::<_, String>(0), row.try_get::<_, i32>(1), row.try_get::<_, i64>(2))
        {
            gpu_vectors.push(GpuVectorModelCount { model, dimensions, count });
        }
    }

    let wiki = store.catalog_counts().await;
    let wiki_total = [
        "episodes",
        "movies",
        "sagas",
        "games",
        "characters",
        "mangaVolumes",
        "mangaChapters",
        "databooks",
        "timeline",
    ]
    .iter()
    .filter_map(|k| wiki.get(k).and_then(Value::as_i64))
    .sum();

    let (epoch, revision) = cache_state.unwrap_or((None, 0));
    let stats = PgRagStats {
        total_docs,
        visible_docs,
        vectors_384,
        e5_model,
        last_indexed_at,
        epoch,
        revision,
        kinds,
        sources,
        gpu_vectors,
        wiki,
        wiki_total,
    };
    store.write_cache_json(&cache_key, &stats, RAG_STATS_CACHE_TTL_SECS).await;
    Some(stats)
}

#[cfg(feature = "local-ml")]
fn ensure_local_e5_warming() -> &'static Arc<tokio::sync::RwLock<Option<Arc<FastEmbedder>>>> {
    let slot = LOCAL_E5_SLOT.get_or_init(|| Arc::new(tokio::sync::RwLock::new(None)));
    if !LOCAL_E5_WARMING.swap(true, Ordering::AcqRel) {
        let slot_clone = Arc::clone(slot);
        tokio::spawn(async move {
            let loaded = tokio::task::spawn_blocking(|| {
                FastEmbedder::try_new(LocalEmbeddingPreset::MultilingualE5Small, None, None).ok()
            })
            .await
            .ok()
            .flatten();
            if let Some(embedder) = loaded {
                let mut guard = slot_clone.write().await;
                *guard = Some(Arc::new(embedder));
            } else {
                LOCAL_E5_WARMING.store(false, Ordering::Release);
            }
        });
    }
    slot
}

async fn resolve_query_vector(
    store: &BackendStore,
    client: &deadpool_postgres::Object,
    query: &str,
) -> Option<QueryVector> {
    let q_hash = sha256_short_hex(&query.trim().to_lowercase());
    let embed_base = EMBED_BASE_URL.resolve();
    let embed_model =
        EMBED_MODEL.resolve().unwrap_or_else(|| "Xenova/multilingual-e5-small".to_owned());
    let embed_dims: usize = EMBED_DIMENSIONS.resolve().and_then(|d| d.parse().ok()).unwrap_or(0);

    // 1. Remote GPU / OpenAI-compatible embeddings lane when explicitly populated for Nomic 768.
    if let Some(base) = embed_base {
        let lower_model = embed_model.to_ascii_lowercase();
        let is_e5 = lower_model.contains("multilingual-e5-small");
        let gpu_ready = if is_e5 {
            true
        } else {
            client
                .query_opt(
                    "SELECT 1 FROM shenron_compute.shenron_gpu_vectors WHERE model = $1 LIMIT 1",
                    &[&embed_model],
                )
                .await
                .ok()
                .flatten()
                .is_some()
        };

        if gpu_ready {
            let emb_cache_key = format!("v1:rag:emb:{embed_model}:{q_hash}");
            if let Some(cached_vec) = store.read_cache_json::<Vec<f32>>(&emb_cache_key).await {
                if is_e5 && cached_vec.len() == 384 {
                    return Some(QueryVector::E5Small384(cached_vec));
                }
                if !is_e5 && cached_vec.len() == 768 {
                    return Some(QueryVector::GpuNomic768 { model: embed_model, vec: cached_vec });
                }
            }

            let target_dim = if is_e5 {
                384
            } else if embed_dims > 0 {
                embed_dims
            } else {
                768
            };
            let endpoint = normalize_operation_url(&base, "embeddings");
            let api_key = process_env("SHENRON_AI_EMBED_API_KEY")
                .or_else(|| process_env("SHENRON_AI_CHAT_API_KEY"))
                .or_else(|| process_env("OPENAI_API_KEY"));
            let embedder =
                OpenAiCompatEmbedder::new(endpoint, embed_model.clone(), target_dim, api_key)
                    .with_cf_access(CfAccessHeaders::from_env());
            let texts = [query.to_owned()];
            if let Ok(Ok(mut vecs)) = tokio::time::timeout(
                std::time::Duration::from_secs(4),
                embedder.embed(&texts, true),
            )
            .await
                && let Some(vec) = vecs.pop()
            {
                store.write_cache_json(&emb_cache_key, &vec, RAG_EMBED_CACHE_TTL_SECS).await;
                if is_e5 && vec.len() == 384 {
                    return Some(QueryVector::E5Small384(vec));
                }
                if !is_e5 && vec.len() == 768 {
                    return Some(QueryVector::GpuNomic768 { model: embed_model, vec });
                }
            }
        }
    }

    // 2. Local ONNX multilingual-e5-small matching the 257k indexed `shenron_vectors` (384 dims).
    #[cfg(feature = "local-ml")]
    {
        let emb_cache_key = format!("v1:rag:emb:e5-small-384:{q_hash}");
        if let Some(cached_vec) = store.read_cache_json::<Vec<f32>>(&emb_cache_key).await
            && cached_vec.len() == 384
        {
            return Some(QueryVector::E5Small384(cached_vec));
        }

        let has_e5 = client
            .query_opt("SELECT 1 FROM shenron_compute.shenron_vectors LIMIT 1", &[])
            .await
            .ok()
            .flatten()
            .is_some();
        if has_e5 {
            let slot = ensure_local_e5_warming();
            let maybe_embedder = {
                let guard = slot.read().await;
                guard.clone()
            };
            if let Some(embedder) = maybe_embedder {
                let texts = [query.to_owned()];
                if let Ok(Ok(mut vecs)) = tokio::time::timeout(
                    std::time::Duration::from_secs(4),
                    embedder.embed(&texts, true),
                )
                .await
                    && let Some(vec) = vecs.pop()
                    && vec.len() == 384
                {
                    store.write_cache_json(&emb_cache_key, &vec, RAG_EMBED_CACHE_TTL_SECS).await;
                    return Some(QueryVector::E5Small384(vec));
                }
            }
        }
    }

    None
}

fn extract_fts_keywords(raw: &str) -> Vec<String> {
    const STOPWORDS: &[&str] = &[
        "qui", "que", "quoi", "quel", "quelle", "quels", "quelles", "est", "sont", "etait", "etre",
        "avoir", "fait", "faire", "comment", "pourquoi", "quand", "combien", "le", "la", "les",
        "un", "une", "des", "du", "de", "d", "l", "au", "aux", "en", "dans", "sur", "sous", "avec",
        "sans", "pour", "par", "et", "ou", "ni", "mais", "donc", "or", "car", "ce", "cet", "cette",
        "ces", "sa", "ses", "mon", "ma", "mes", "ton", "ta", "tes", "notre", "votre", "leur",
        "leurs", "il", "elle", "ils", "elles", "on", "nous", "vous", "se", "ne", "pas", "plus",
        "who", "what", "where", "when", "why", "how", "is", "are", "was", "were", "the", "of",
        "in", "to", "for", "and", "or", "an", "by", "from", "with", "about", "does", "did",
    ];
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for token in raw.split(|c: char| !c.is_alphanumeric() && c != '-' && c != '_') {
        let cleaned = token.trim_matches(|c: char| c == '-' || c == '_');
        if cleaned.chars().count() < 2 {
            continue;
        }
        let lower = cleaned.to_lowercase();
        if STOPWORDS.contains(&lower.as_str()) {
            continue;
        }
        if seen.insert(lower) {
            out.push(cleaned.to_owned());
        }
    }
    out
}

async fn pg_fts_candidates(
    client: &deadpool_postgres::Object,
    params: &RagQueryParams,
    pool: i64,
) -> Vec<(usize, CandidateDoc)> {
    let q_str = params.q.trim();
    let lang = params.lang.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let kind = params.kind.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let source_id = params.source_id.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let entity = params.entity.as_deref().map(str::trim).filter(|s| !s.is_empty());

    let fts_sql = "SELECT d.id::text, d.entity_id, d.title, COALESCE(d.url, '') AS url,
                    left(COALESCE(d.content, ''), 8192) AS content,
                    COALESCE(NULLIF(d.metadata->>'kind', ''), 'document') AS kind,
                    d.metadata->>'lang' AS lang,
                    COALESCE(NULLIF(d.metadata->>'originSourceId', ''), NULLIF(d.metadata->>'sourceId', ''), NULLIF(d.metadata->>'source_id', '')) AS source_id
             FROM shenron_compute.shenron_rag_documents d
             WHERE d.corpus IN ('shenron', 'dragonball_shenron')
               AND COALESCE(d.metadata->>'visible', 'true') <> 'false'
               AND ($2::text IS NULL OR d.metadata->>'lang' = $2::text)
               AND ($3::text IS NULL OR d.metadata->>'kind' = $3::text)
               AND ($4::text IS NULL OR COALESCE(d.metadata->>'originSourceId', d.metadata->>'sourceId', d.metadata->>'source_id') = $4::text)
               AND ($5::text IS NULL OR d.metadata->>'entity' = $5::text)
               AND to_tsvector('simple', (d.title || ' ') || d.content) @@ websearch_to_tsquery('simple', $1::text)
             ORDER BY ts_rank_cd(to_tsvector('simple', (d.title || ' ') || d.content), websearch_to_tsquery('simple', $1::text)) DESC,
                      (lower(d.title) = lower($1::text)) DESC,
                      d.id
             LIMIT $6::bigint";

    let mut rows =
        client.query(fts_sql, &[&q_str, &lang, &kind, &source_id, &entity, &pool]).await.unwrap_or_default();

    if rows.len() < 4 {
        let keywords = extract_fts_keywords(q_str);
        if !keywords.is_empty() {
            let kw_and = keywords.join(" ");
            if kw_and != q_str {
                let extra = client
                    .query(fts_sql, &[&kw_and, &lang, &kind, &source_id, &entity, &pool])
                    .await
                    .unwrap_or_default();
                if extra.len() > rows.len() {
                    rows = extra;
                }
            }
            if rows.is_empty() && keywords.len() >= 2 {
                let kw_or = keywords.join(" OR ");
                rows = client
                    .query(fts_sql, &[&kw_or, &lang, &kind, &source_id, &entity, &pool])
                    .await
                    .unwrap_or_default();
            }
        }
    }

    if rows.is_empty() && q_str.chars().count() >= 2 {
        let pat = format!("%{q_str}%");
        rows = client
            .query(
                "SELECT d.id::text, d.entity_id, d.title, COALESCE(d.url, '') AS url,
                        left(COALESCE(d.content, ''), 8192) AS content,
                        COALESCE(NULLIF(d.metadata->>'kind', ''), 'document') AS kind,
                        d.metadata->>'lang' AS lang,
                        COALESCE(NULLIF(d.metadata->>'originSourceId', ''), NULLIF(d.metadata->>'sourceId', ''), NULLIF(d.metadata->>'source_id', '')) AS source_id
                 FROM shenron_compute.shenron_rag_documents d
                 WHERE d.corpus IN ('shenron', 'dragonball_shenron')
                   AND COALESCE(d.metadata->>'visible', 'true') <> 'false'
                   AND ($2::text IS NULL OR d.metadata->>'lang' = $2::text)
                   AND ($3::text IS NULL OR d.metadata->>'kind' = $3::text)
                   AND ($4::text IS NULL OR COALESCE(d.metadata->>'originSourceId', d.metadata->>'sourceId', d.metadata->>'source_id') = $4::text)
                   AND ($5::text IS NULL OR d.metadata->>'entity' = $5::text)
                   AND (d.title ILIKE $1::text OR d.content ILIKE $1::text)
                 ORDER BY (d.title ILIKE $1::text) DESC, d.id
                 LIMIT $6::bigint",
                &[&pat, &lang, &kind, &source_id, &entity, &pool],
            )
            .await
            .unwrap_or_default();
    }

    rows_to_candidates(rows)
}

async fn pg_vector_candidates(
    client: &deadpool_postgres::Object,
    params: &RagQueryParams,
    q_vec: &QueryVector,
    pool: i64,
) -> Vec<(usize, CandidateDoc)> {
    let lang = params.lang.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let kind = params.kind.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let source_id = params.source_id.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let entity = params.entity.as_deref().map(str::trim).filter(|s| !s.is_empty());

    let rows = match q_vec {
        QueryVector::E5Small384(vec) => {
            let lit = pgvector_literal(vec);
            client
                .query(
                    "SELECT d.id::text, d.entity_id, d.title, COALESCE(d.url, '') AS url,
                            left(COALESCE(d.content, ''), 8192) AS content,
                            COALESCE(NULLIF(d.metadata->>'kind', ''), 'document') AS kind,
                            d.metadata->>'lang' AS lang,
                            COALESCE(NULLIF(d.metadata->>'originSourceId', ''), NULLIF(d.metadata->>'sourceId', ''), NULLIF(d.metadata->>'source_id', '')) AS source_id
                     FROM shenron_compute.shenron_vectors v
                     JOIN shenron_compute.shenron_rag_documents d ON d.id = v.document_id
                     WHERE d.corpus IN ('shenron', 'dragonball_shenron')
                       AND COALESCE(d.metadata->>'visible', 'true') <> 'false'
                       AND v.model = 'Xenova/multilingual-e5-small'
                       AND ($2::text IS NULL OR d.metadata->>'lang' = $2::text)
                       AND ($3::text IS NULL OR d.metadata->>'kind' = $3::text)
                       AND ($4::text IS NULL OR COALESCE(d.metadata->>'originSourceId', d.metadata->>'sourceId', d.metadata->>'source_id') = $4::text)
                       AND ($5::text IS NULL OR d.metadata->>'entity' = $5::text)
                     ORDER BY v.embedding <=> $1::text::vector(384) ASC
                     LIMIT $6::bigint",
                    &[&lit, &lang, &kind, &source_id, &entity, &pool],
                )
                .await
                .unwrap_or_default()
        },
        QueryVector::GpuNomic768 { model, vec } => {
            let lit = pgvector_literal(vec);
            client
                .query(
                    "SELECT d.id::text, d.entity_id, d.title, COALESCE(d.url, '') AS url,
                            left(COALESCE(d.content, ''), 8192) AS content,
                            COALESCE(NULLIF(d.metadata->>'kind', ''), 'document') AS kind,
                            d.metadata->>'lang' AS lang,
                            COALESCE(NULLIF(d.metadata->>'originSourceId', ''), NULLIF(d.metadata->>'sourceId', ''), NULLIF(d.metadata->>'source_id', '')) AS source_id
                     FROM shenron_compute.shenron_gpu_vectors v
                     JOIN shenron_compute.shenron_rag_documents d ON d.id = v.document_id
                     WHERE d.corpus IN ('shenron', 'dragonball_shenron')
                       AND COALESCE(d.metadata->>'visible', 'true') <> 'false'
                       AND v.model = $7::text
                       AND ($2::text IS NULL OR d.metadata->>'lang' = $2::text)
                       AND ($3::text IS NULL OR d.metadata->>'kind' = $3::text)
                       AND ($4::text IS NULL OR COALESCE(d.metadata->>'originSourceId', d.metadata->>'sourceId', d.metadata->>'source_id') = $4::text)
                       AND ($5::text IS NULL OR d.metadata->>'entity' = $5::text)
                     ORDER BY v.embedding <=> $1::text::vector(768) ASC
                     LIMIT $6::bigint",
                    &[&lit, &lang, &kind, &source_id, &entity, &pool, model],
                )
                .await
                .unwrap_or_default()
        },
    };

    rows_to_candidates(rows)
}

fn rows_to_candidates(rows: Vec<tokio_postgres::Row>) -> Vec<(usize, CandidateDoc)> {
    rows.into_iter()
        .enumerate()
        .filter_map(|(rank, row)| {
            let id_str: String = row.try_get(0).ok()?;
            let entity_id: String = row.try_get(1).unwrap_or_default();
            let title: String = row.try_get(2).unwrap_or_default();
            let url: String = row.try_get(3).unwrap_or_default();
            let content: String = row.try_get(4).unwrap_or_default();
            let kind: String = row.try_get(5).unwrap_or_else(|_| "document".to_owned());
            let lang: Option<String> = row.try_get(6).ok().flatten();
            let source_id: Option<String> = row.try_get(7).ok().flatten();
            let rowid = stable_rowid(&entity_id, &id_str);
            Some((
                rank,
                CandidateDoc { rowid, doc_key: id_str, kind, title, url, content, source_id, lang },
            ))
        })
        .collect()
}

/// Merge FTS and pgvector candidate lists via Reciprocal Rank Fusion and kind weighting.
#[allow(clippy::cast_precision_loss)]
fn rrf_merge_hits(
    query: &str,
    fts: Vec<(usize, CandidateDoc)>,
    vec_hits: Vec<(usize, CandidateDoc)>,
    limit: usize,
    include_content: bool,
) -> Vec<RagHitRecord> {
    let mut scores: HashMap<String, f64> = HashMap::new();
    let mut docs: HashMap<String, CandidateDoc> = HashMap::new();
    let query_lower = query.trim().to_lowercase();

    for (rank, doc) in fts {
        *scores.entry(doc.doc_key.clone()).or_insert(0.0) += 1.0 / (RRF_K + rank as f64 + 1.0);
        docs.entry(doc.doc_key.clone()).or_insert(doc);
    }
    for (rank, doc) in vec_hits {
        *scores.entry(doc.doc_key.clone()).or_insert(0.0) += 1.0 / (RRF_K + rank as f64 + 1.0);
        docs.entry(doc.doc_key.clone()).or_insert(doc);
    }

    let mut ranked: Vec<(f64, CandidateDoc)> = docs
        .into_iter()
        .map(|(key, doc)| {
            let mut s = scores.get(&key).copied().unwrap_or(0.0);
            if !query_lower.is_empty() && doc.title.to_lowercase().contains(&query_lower) {
                s *= 1.15;
            }
            if doc.kind == "canon" || doc.kind == "character" || doc.kind == "technique" {
                s *= 1.08;
            } else if doc.kind == "collection" || doc.kind == "source" {
                s *= 0.85;
            }
            (s, doc)
        })
        .collect();

    ranked.sort_by(|a, b| b.0.total_cmp(&a.0));
    let max_score = ranked.first().map_or(1.0, |(s, _)| if *s > 0.0 { *s } else { 1.0 });

    ranked
        .into_iter()
        .take(limit)
        .map(|(score, doc)| RagHitRecord {
            rowid: doc.rowid,
            kind: doc.kind,
            title: doc.title,
            url: doc.url,
            snippet: truncate_chars(&doc.content, 450),
            score: ((score / max_score) * 10_000.0).round() / 10_000.0,
            source_id: doc.source_id,
            lang: doc.lang,
            content: include_content.then(|| truncate_chars(&doc.content, 6_000)),
        })
        .collect()
}

fn search_local_fallback(params: &RagQueryParams) -> RagSearchOutcome {
    let corpus = LocalCorpus::load_with(&process_env);
    let opts = LocalSearchOptions {
        limit: Some(params.limit),
        kind: params.kind.clone(),
        lang: params.lang.clone(),
        entity: params.entity.clone(),
    };
    let hits = corpus.search(&params.q, &opts);
    let results: Vec<RagHitRecord> = hits
        .into_iter()
        .map(|h| RagHitRecord {
            rowid: stable_rowid(&h.rowid, &h.rowid),
            kind: h.kind,
            title: h.title,
            url: h.url,
            snippet: h.snippet.clone(),
            score: h.score,
            source_id: (!h.origin_source_id.trim().is_empty()).then_some(h.origin_source_id),
            lang: (!h.lang.trim().is_empty()).then_some(h.lang),
            content: params.include_content.then_some(h.snippet),
        })
        .collect();
    RagSearchOutcome {
        q: params.q.clone(),
        mode: "lexical".to_owned(),
        backend: "local-corpus".to_owned(),
        total: results.len(),
        results,
    }
}

/// Hybrid PG 18 + pgvector + FTS RAG search backed by Redis 8 revision caching.
pub async fn hybrid_search(state: &AppState, params: &RagQueryParams) -> RagSearchOutcome {
    let q_trimmed = params.q.trim();
    if q_trimmed.is_empty() {
        return RagSearchOutcome {
            q: String::new(),
            mode: "lexical".to_owned(),
            backend: if state.store.has_pg() { "pg18-pgvector" } else { "local-corpus" }.to_owned(),
            total: 0,
            results: Vec::new(),
        };
    }

    let rev_tag = match read_cache_revision(&state.store).await {
        Some((Some(epoch), rev)) => format!("{epoch}:{rev}"),
        _ => "offline".to_owned(),
    };
    let hash_input = format!(
        "{}:{}:{}:{}:{}:{}:{}",
        q_trimmed.to_lowercase(),
        params.limit,
        params.lang.as_deref().unwrap_or(""),
        params.kind.as_deref().unwrap_or(""),
        params.source_id.as_deref().unwrap_or(""),
        params.entity.as_deref().unwrap_or(""),
        params.include_content
    );
    let cache_key = format!("v1:rag:search:{rev_tag}:{}", sha256_short_hex(&hash_input));
    if let Some(cached) = state.store.read_cache_json::<RagSearchOutcome>(&cache_key).await {
        return cached;
    }

    if let Ok(client) = state.store.pg_client().await {
        let pool = i64::try_from((params.limit * 5).clamp(24, 60)).unwrap_or(40);
        let (fts_hits, query_vec) = tokio::join!(
            pg_fts_candidates(&client, params, pool),
            resolve_query_vector(&state.store, &client, q_trimmed)
        );
        let vec_hits = if let Some(ref qv) = query_vec {
            pg_vector_candidates(&client, params, qv, pool).await
        } else {
            Vec::new()
        };
        let used_vec = !vec_hits.is_empty();
        let results =
            rrf_merge_hits(q_trimmed, fts_hits, vec_hits, params.limit, params.include_content);

        if !results.is_empty() || query_pg_stats(&state.store).await.is_some() {
            let outcome = RagSearchOutcome {
                q: q_trimmed.to_owned(),
                mode: if used_vec { "hybrid" } else { "lexical" }.to_owned(),
                backend: "pg18-pgvector".to_owned(),
                total: results.len(),
                results,
            };
            if used_vec {
                state.store.write_cache_json(&cache_key, &outcome, RAG_SEARCH_CACHE_TTL_SECS).await;
            } else if !outcome.results.is_empty() {
                state.store.write_cache_json(&cache_key, &outcome, 15).await;
            }
            return outcome;
        }
    }

    search_local_fallback(params)
}

fn detect_lang(q: &str, explicit: Option<&str>) -> String {
    if let Some(lang) = explicit.map(str::trim).filter(|s| !s.is_empty()) {
        return lang.to_ascii_lowercase();
    }
    if q.chars()
        .any(|c| ('\u{3040}'..='\u{30FF}').contains(&c) || ('\u{4E00}'..='\u{9FFF}').contains(&c))
    {
        return "ja".to_owned();
    }
    let lower = q.to_ascii_lowercase();
    if ["who ", "what ", "why ", "how ", "when ", "power level"].iter().any(|kw| lower.contains(kw))
    {
        return "en".to_owned();
    }
    "fr".to_owned()
}

fn persona_style(persona: &str, lang: &str) -> String {
    let base = match persona.trim().to_ascii_lowercase().as_str() {
        "shenron" => "Tu incarnes Shenron, le Dragon Sacré : solennel, précis, fidèle aux faits.",
        "toriyama" => {
            "Tu réponds avec la précision d'Akira Toriyama et des archives officielles Dragon Ball."
        },
        "goku" => {
            "Tu réponds comme Son Goku : enthousiaste, direct et exact sur les techniques et combats."
        },
        "vegeta" => {
            "Tu réponds comme Vegeta : fier, incisif, exigeant sur les faits et les rapports de force."
        },
        "bulma" => "Tu réponds comme Bulma : vive, claire, méthodique.",
        "piccolo" => "Tu réponds comme Piccolo : posé, stratégique, rigoureux.",
        "gohan" => "Tu réponds comme Son Gohan : érudit, précis et structuré.",
        "beerus" => "Tu réponds comme Beerus : exigeant, concis, attentif au canon divin.",
        _ => "Tu réponds comme Whis : calme, élégant, extrêmement rigoureux sur les sources.",
    };
    match lang {
        "en" => format!("{base} Answer strictly in English."),
        "ja" => format!("{base} 日本語で正確に回答してください。"),
        _ => format!("{base} Réponds exclusivement en français."),
    }
}

fn extract_citations(answer: &str, hits: &[RagHitRecord]) -> Vec<ChatCitation> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    let chars: Vec<char> = answer.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '[' {
            let mut j = i + 1;
            let mut digits = String::new();
            while j < chars.len() && chars[j].is_ascii_digit() {
                digits.push(chars[j]);
                j += 1;
            }
            if !digits.is_empty()
                && j < chars.len()
                && chars[j] == ']'
                && let Ok(n) = digits.parse::<usize>()
                && n >= 1
                && n <= hits.len()
                && seen.insert(n)
                && let Some(hit) = hits.get(n - 1)
            {
                out.push(ChatCitation {
                    n,
                    url: hit.url.clone(),
                    title: hit.title.clone(),
                    source_id: hit.source_id.clone(),
                });
            }
        }
        i += 1;
    }
    out
}

fn detect_refusal(answer: &str) -> bool {
    let lower = answer.to_lowercase();
    lower.contains("non établi dans les sources")
        || lower.contains("not established in the")
        || lower.contains("pas établi dans les sources")
        || lower.contains("aucune source")
}

/// Execute grounded RAG chat backed by PG 18 search and configured LLM (`AiClient`).
pub async fn rag_chat(state: &AppState, req: &RagChatRequest) -> RagChatOutcome {
    let q = req.q.trim();
    if q.chars().count() < 2 {
        return RagChatOutcome::EmptyQuery;
    }

    let search = hybrid_search(
        state,
        &RagQueryParams {
            q: q.to_owned(),
            limit: 12,
            lang: req.lang.clone(),
            kind: req.kind.clone(),
            source_id: req.source_id.clone(),
            entity: req.entity.clone(),
            include_content: true,
        },
    )
    .await;

    let ranked_hits: Vec<RagHitRecord> = search.results.iter().take(8).cloned().collect();
    let mut prompt_hits = Vec::with_capacity(ranked_hits.len() + 1);
    if !req.page_context.trim().is_empty() {
        prompt_hits.push(RagHitRecord {
            rowid: -1,
            kind: "page_context".to_owned(),
            title: "Page consultée actuellement".to_owned(),
            url: String::new(),
            snippet: truncate_chars(&req.page_context, 2600),
            score: 1.0,
            source_id: None,
            lang: req.lang.clone(),
            content: Some(truncate_chars(&req.page_context, 2600)),
        });
    }
    prompt_hits.extend(ranked_hits.iter().take(8).cloned());

    let Some(ai_cfg) = AiConfig::resolve_with(&process_env) else {
        return RagChatOutcome::LlmUnavailable {
            answer: "Le serveur de langage est momentanément indisponible.".to_owned(),
            hits: ranked_hits,
            mode: search.mode,
        };
    };
    let Ok(client) = AiClient::new(ai_cfg) else {
        return RagChatOutcome::LlmUnavailable {
            answer: "Le serveur de langage est momentanément indisponible.".to_owned(),
            hits: ranked_hits,
            mode: search.mode,
        };
    };

    let lang = detect_lang(q, req.lang.as_deref());
    let passages = if prompt_hits.is_empty() {
        "Aucun passage trouvé dans l'index.".to_owned()
    } else {
        prompt_hits
            .iter()
            .enumerate()
            .map(|(idx, hit)| {
                let text = hit.content.as_deref().unwrap_or(&hit.snippet);
                format!(
                    "[{}] ({}) {}\n{}\nSource: {}",
                    idx + 1,
                    hit.kind,
                    hit.title,
                    truncate_chars(text, 900),
                    hit.url
                )
            })
            .collect::<Vec<_>>()
            .join("\n\n")
    };

    let system = format!(
        "{}\nRègles strictes d'ancrage : appuie chaque fait sur les extraits numérotés [n], cite-les sous forme [1], [2], ne copie jamais de bloc brut sans reformuler, et n'invente aucune information absente des extraits. Si les sources ne répondent pas à la question, réponds explicitement « Non établi dans les sources indexées du corpus Dragon Ball. »",
        persona_style(&req.persona, &lang)
    );
    let user_prompt = format!("Extraits du corpus :\n\n{passages}\n\nQuestion : {q}");

    match client
        .complete(&AiRequest { system, prompt: user_prompt, temperature: 0.25, max_tokens: 900 })
        .await
    {
        Ok(res) if !res.text.trim().is_empty() => {
            let answer = res.text.trim().to_owned();
            let citations = extract_citations(&answer, &prompt_hits);
            let refusal = detect_refusal(&answer);
            RagChatOutcome::Ok {
                answer,
                citations,
                refusal,
                lang,
                hits: ranked_hits,
                mode: search.mode,
                model: res.model,
            }
        },
        _ => RagChatOutcome::LlmUnavailable {
            answer: "Le serveur de langage est momentanément indisponible.".to_owned(),
            hits: ranked_hits,
            mode: search.mode,
        },
    }
}

/// Build `/api/v1/vfs` payload matching `VfsInfoResponse`.
pub async fn build_vfs_info(state: &AppState) -> Value {
    if let Some(stats) = query_pg_stats(&state.store).await {
        let model = stats
            .gpu_vectors
            .first()
            .filter(|g| g.count >= stats.vectors_384 && g.count > 0)
            .map(|g| g.model.clone())
            .or(stats.e5_model)
            .unwrap_or_else(|| "Xenova/multilingual-e5-small".to_owned());
        let dirs = stats.kinds.len();
        return json!({
            "profile": "shenron-pg",
            "schemaVersion": "1.0.0",
            "generatedAt": stats.last_indexed_at.unwrap_or_else(|| chrono::Utc::now().to_rfc3339()),
            "files": stats.visible_docs,
            "dirs": dirs,
            "bytes": {
                "documents": stats.visible_docs * 1024,
            },
            "counts": stats.wiki,
            "rag": {
                "docs": stats.visible_docs,
                "chunks": stats.visible_docs,
                "vectorsF32": stats.vectors_384,
                "vectorsI8": 0,
                "model": model,
                "kinds": stats.kinds,
            },
            "wiki": stats.wiki_total,
        });
    }

    let corpus = LocalCorpus::load_with(&process_env);
    let counts = state.store.catalog_counts().await;
    let wiki_total: i64 = [
        "episodes",
        "movies",
        "sagas",
        "games",
        "characters",
        "mangaVolumes",
        "mangaChapters",
        "databooks",
        "timeline",
    ]
    .iter()
    .filter_map(|k| counts.get(k).and_then(Value::as_i64))
    .sum();
    json!({
        "profile": "local-corpus",
        "schemaVersion": "1.0.0",
        "generatedAt": chrono::Utc::now().to_rfc3339(),
        "files": corpus.len(),
        "dirs": 1,
        "bytes": { "documents": 0 },
        "counts": counts,
        "rag": {
            "docs": corpus.len(),
            "chunks": corpus.len(),
            "vectorsF32": 0,
            "vectorsI8": 0,
            "model": Value::Null,
            "kinds": { "lore": corpus.len() },
        },
        "wiki": wiki_total,
    })
}

/// Build `/api/public/data/coverage` payload matching the API & MCP `data_coverage` contract.
pub async fn build_data_coverage(state: &AppState) -> Value {
    if let Some(stats) = query_pg_stats(&state.store).await {
        let model =
            stats.e5_model.clone().unwrap_or_else(|| "Xenova/multilingual-e5-small".to_owned());
        return json!({
            "index": {
                "model": model,
                "dim": 384,
                "chunks": stats.visible_docs,
                "totalDocuments": stats.total_docs,
                "vectors": stats.vectors_384,
                "gpuVectors": stats.gpu_vectors,
                "builtAt": stats.last_indexed_at,
                "epoch": stats.epoch,
                "revision": stats.revision,
                "backend": "pg18-pgvector",
            },
            "sources": stats.sources,
            "wiki": stats.wiki,
            "orchestration": {
                "backend": "pg18-pgvector",
                "revision": stats.revision,
                "kinds": stats.kinds,
            },
        });
    }

    let corpus = LocalCorpus::load_with(&process_env);
    let counts = state.store.catalog_counts().await;
    json!({
        "index": {
            "model": "rust-bm25-2.3",
            "dim": Value::Null,
            "chunks": corpus.len(),
            "totalDocuments": corpus.len(),
            "vectors": 0,
            "builtAt": Value::Null,
            "backend": "local-corpus",
        },
        "sources": [{ "source_id": "embedded-lore", "kind": "lore", "n": corpus.len() }],
        "wiki": counts,
        "orchestration": Value::Null,
    })
}

/// Embed arbitrary texts using GPU OpenAI `/v1/embeddings` or local E5 ONNX when configured.
pub async fn embed_texts(
    texts: &[String],
    is_query: bool,
) -> Result<(String, Vec<Vec<f32>>), String> {
    if texts.is_empty() {
        return Ok(("none".to_owned(), Vec::new()));
    }
    if texts.len() > 32 {
        return Err("At most 32 texts per embedding request".to_owned());
    }
    if let Some(base) = EMBED_BASE_URL.resolve() {
        let model = EMBED_MODEL.resolve().unwrap_or_else(|| "nomic-embed-text-v1.5".to_owned());
        let target_dim =
            EMBED_DIMENSIONS.resolve().and_then(|d| d.parse::<usize>().ok()).unwrap_or(768);
        let endpoint = normalize_operation_url(&base, "embeddings");
        let api_key = process_env("SHENRON_AI_EMBED_API_KEY")
            .or_else(|| process_env("SHENRON_AI_CHAT_API_KEY"))
            .or_else(|| process_env("OPENAI_API_KEY"));
        let embedder = OpenAiCompatEmbedder::new(endpoint, model.clone(), target_dim, api_key)
            .with_cf_access(CfAccessHeaders::from_env());
        match tokio::time::timeout(
            std::time::Duration::from_secs(15),
            embedder.embed(texts, is_query),
        )
        .await
        {
            Ok(Ok(vectors)) => return Ok((model, vectors)),
            Ok(Err(err)) => return Err(format!("GPU embed error: {err}")),
            Err(_) => return Err("GPU embed timed out".to_owned()),
        }
    }
    #[cfg(feature = "local-ml")]
    {
        let embedder = tokio::task::spawn_blocking(|| {
            FastEmbedder::try_new(LocalEmbeddingPreset::MultilingualE5Small, None, None)
        })
        .await
        .map_err(|e| format!("join error: {e}"))?
        .map_err(|e| format!("fastembed error: {e}"))?;
        let vectors = embedder.embed(texts, is_query).await.map_err(|e| e.to_string())?;
        Ok(("Xenova/multilingual-e5-small".to_owned(), vectors))
    }
    #[cfg(not(feature = "local-ml"))]
    {
        Err("No SHENRON_AI_EMBED_BASE_URL configured".to_owned())
    }
}

/// Look up a single ingested document by `entity_id` (`sourceId`) or UUID string.
pub async fn lookup_document(store: &BackendStore, id_or_source: &str) -> Option<Value> {
    let client = store.pg_client().await.ok()?;
    let key = id_or_source.trim();
    if key.is_empty() {
        return None;
    }
    let row = client
        .query_opt(
            "SELECT id::text, entity_id, title, COALESCE(url, '') AS url,
                    left(COALESCE(content, ''), 8192) AS content,
                    COALESCE(NULLIF(metadata->>'kind', ''), 'document') AS kind,
                    metadata->>'entity' AS entity,
                    COALESCE(NULLIF(metadata->>'originSourceId', ''), metadata->>'sourceId', metadata->>'source_id') AS origin_source_id
             FROM shenron_compute.shenron_rag_documents
             WHERE corpus IN ('shenron', 'dragonball_shenron')
               AND (entity_id = $1::text OR id::text = $1::text)
             LIMIT 1",
            &[&key],
        )
        .await
        .ok()??;
    Some(json!({
        "id": row.try_get::<_, String>(0).ok(),
        "sourceId": row.try_get::<_, String>(1).unwrap_or_default(),
        "title": row.try_get::<_, String>(2).unwrap_or_default(),
        "url": row.try_get::<_, String>(3).unwrap_or_default(),
        "snippet": truncate_chars(&row.try_get::<_, String>(4).unwrap_or_default(), 1000),
        "kind": row.try_get::<_, String>(5).unwrap_or_else(|_| "document".to_owned()),
        "entity": row.try_get::<_, Option<String>>(6).ok().flatten(),
        "originSourceId": row.try_get::<_, Option<String>>(7).ok().flatten(),
    }))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IngestDocPayload {
    pub source_id: String,
    pub title: String,
    pub url: String,
    pub content: String,
    pub kind: Option<String>,
    pub lang: Option<String>,
    pub origin_source_id: Option<String>,
    pub entity: Option<String>,
    pub sync_generation: Option<String>,
}

/// Upsert one document into `shenron_compute.shenron_rag_documents` and compute vectors when available.
pub async fn ingest_document(
    store: &BackendStore,
    payload: &IngestDocPayload,
) -> Result<Value, String> {
    if payload.source_id.len() > 255 || payload.source_id.trim().is_empty() {
        return Err("sourceId must be 1..=255 bytes".to_owned());
    }
    if payload.content.len() > 512 * 1024 {
        return Err("content exceeds 512 KiB".to_owned());
    }
    let client = store.pg_client().await?;
    let mut meta = serde_json::Map::new();
    meta.insert("kind".to_owned(), json!(payload.kind.as_deref().unwrap_or("document")));
    meta.insert("visible".to_owned(), json!("true"));
    if let Some(lang) = payload.lang.as_deref().filter(|s| !s.trim().is_empty()) {
        meta.insert("lang".to_owned(), json!(lang));
    }
    if let Some(origin) = payload.origin_source_id.as_deref().filter(|s| !s.trim().is_empty()) {
        meta.insert("originSourceId".to_owned(), json!(origin));
    }
    if let Some(entity) = payload.entity.as_deref().filter(|s| !s.trim().is_empty()) {
        meta.insert("entity".to_owned(), json!(entity));
    }
    if let Some(sync_gen) = payload.sync_generation.as_deref().filter(|s| !s.trim().is_empty()) {
        meta.insert("syncGeneration".to_owned(), json!(sync_gen));
    }

    let meta_val = Value::Object(meta);
    let doc_uuid: String = client
        .query_one(
            "INSERT INTO shenron_compute.shenron_rag_documents (corpus, entity_id, title, url, content, metadata)
             VALUES ('shenron', $1::text, $2::text, $3::text, $4::text, $5::jsonb)
             ON CONFLICT (corpus, entity_id) DO UPDATE SET
               title = EXCLUDED.title,
               url = EXCLUDED.url,
               content = EXCLUDED.content,
               metadata = EXCLUDED.metadata,
               updated_at = now()
             RETURNING id::text",
            &[&payload.source_id, &payload.title, &payload.url, &payload.content, &meta_val],
        )
        .await
        .map_err(|e| format!("pg upsert error: {e}"))?
        .try_get(0)
        .map_err(|e| format!("pg id read error: {e}"))?;

    let mut vector_indexed = false;
    let passage_text = format!("{}\n{}", payload.title, truncate_chars(&payload.content, 2000));
    if let Ok((model, mut vecs)) = embed_texts(&[passage_text], false).await
        && let Some(vec) = vecs.pop()
    {
        let lit = pgvector_literal(&vec);
        if vec.len() == 384 && model.to_ascii_lowercase().contains("multilingual-e5-small") {
            let res = client
                .execute(
                    "INSERT INTO shenron_compute.shenron_vectors (document_id, model, embedding)
                     VALUES ($1::text::uuid, 'Xenova/multilingual-e5-small', $2::text::vector(384))
                     ON CONFLICT (document_id) DO UPDATE SET
                       model = EXCLUDED.model,
                       embedding = EXCLUDED.embedding,
                       created_at = now()",
                    &[&doc_uuid, &lit],
                )
                .await;
            vector_indexed = res.is_ok();
        } else if vec.len() == 768 {
            let dims = i32::try_from(vec.len()).unwrap_or(768);
            let res = client
                .execute(
                    "INSERT INTO shenron_compute.shenron_gpu_vectors (document_id, model, dimensions, embedding)
                     VALUES ($1::text::uuid, $2::text, $3::int, $4::text::vector(768))
                     ON CONFLICT (document_id, model) DO UPDATE SET
                       dimensions = EXCLUDED.dimensions,
                       embedding = EXCLUDED.embedding,
                       created_at = now()",
                    &[&doc_uuid, &model, &dims, &lit],
                )
                .await;
            vector_indexed = res.is_ok();
        }
    }

    Ok(json!({
        "id": doc_uuid,
        "sourceId": payload.source_id,
        "indexed": true,
        "vectorIndexed": vector_indexed,
        "retrieval": if vector_indexed { "hybrid" } else { "lexical" },
    }))
}

/// Complete a generational RAG sync pass by hiding stale docs only once `active >= expectedCount`.
pub async fn finish_sync_generation(
    store: &BackendStore,
    origin_source_id: &str,
    sync_generation: &str,
    expected_count: i64,
) -> Result<Value, String> {
    let client = store.pg_client().await?;
    let active: i64 = client
        .query_one(
            "SELECT count(*)::bigint
             FROM shenron_compute.shenron_rag_documents
             WHERE corpus = 'shenron'
               AND COALESCE(metadata->>'originSourceId', metadata->>'sourceId', metadata->>'source_id') = $1::text
               AND metadata->>'syncGeneration' = $2::text
               AND COALESCE(metadata->>'visible', 'true') <> 'false'",
            &[&origin_source_id, &sync_generation],
        )
        .await
        .map_err(|e| format!("pg count error: {e}"))?
        .try_get(0)
        .map_err(|e| format!("pg count read error: {e}"))?;

    if active < expected_count {
        return Err(format!(
            "Sync safety check failed for {origin_source_id}: active={active} < expectedCount={expected_count}"
        ));
    }

    let _ = client
        .execute(
            "UPDATE shenron_compute.shenron_rag_documents
             SET metadata = metadata || '{\"visible\":\"false\"}'::jsonb,
                 updated_at = now()
             WHERE corpus = 'shenron'
               AND COALESCE(metadata->>'originSourceId', metadata->>'sourceId', metadata->>'source_id') = $1::text
               AND COALESCE(metadata->>'syncGeneration', '') <> $2::text
               AND COALESCE(metadata->>'visible', 'true') <> 'false'",
            &[&origin_source_id, &sync_generation],
        )
        .await
        .map_err(|e| format!("pg hide stale error: {e}"))?;

    Ok(json!({ "status": "complete", "active": active }))
}

/// Complete an arbitrary chat message list via [`AiClient`] for `/api/v1/shenron/llm/chat`.
pub async fn compute_llm_chat(
    messages: &[(String, String)],
    max_output_tokens: u32,
) -> Result<(String, String), String> {
    let cfg = AiConfig::resolve_with(&process_env)
        .ok_or_else(|| "No AI chat endpoint configured".to_owned())?;
    let client = AiClient::new(cfg).map_err(|e| e.to_string())?;
    let mut system_parts = Vec::new();
    let mut prompt_parts = Vec::new();
    for (role, content) in messages {
        if role == "system" {
            system_parts.push(content.as_str());
        } else {
            prompt_parts.push(format!("[{role}]\n{content}"));
        }
    }
    let system = if system_parts.is_empty() {
        "Tu es Shenron, l'assistant encyclopédique de Dragon Ball France.".to_owned()
    } else {
        system_parts.join("\n\n")
    };
    let prompt = prompt_parts.join("\n\n");
    let res = client
        .complete(&AiRequest {
            system,
            prompt,
            temperature: 0.25,
            max_tokens: max_output_tokens.clamp(64, 4096),
        })
        .await
        .map_err(|e| e.to_string())?;
    Ok((res.text.trim().to_owned(), res.model))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stable_rowid_is_positive_and_deterministic() {
        let a = stable_rowid("character:goku", "uuid-1");
        let b = stable_rowid("character:goku", "uuid-1");
        let c = stable_rowid("", "uuid-2");
        assert!(a > 0);
        assert_eq!(a, b);
        assert_ne!(a, c);
    }

    #[test]
    fn truncate_chars_preserves_utf8_boundaries() {
        let out = truncate_chars("Son Gokū maîtrise le Kaméhaméha   sur Namek", 24);
        assert!(out.ends_with("..."));
        assert!(!out.contains("   "));
    }

    #[test]
    fn normalize_operation_url_handles_origin_base_and_endpoint() {
        assert_eq!(
            normalize_operation_url("http://127.0.0.1:11435", "embeddings"),
            "http://127.0.0.1:11435/v1/embeddings"
        );
        assert_eq!(
            normalize_operation_url("http://127.0.0.1:11435/v1/", "embeddings"),
            "http://127.0.0.1:11435/v1/embeddings"
        );
        assert_eq!(
            normalize_operation_url("https://gpu.aphrody.com/v1/embeddings", "embeddings"),
            "https://gpu.aphrody.com/v1/embeddings"
        );
    }

    #[test]
    fn extract_citations_and_refusal_work() {
        let hits = vec![RagHitRecord {
            rowid: 42,
            kind: "canon".to_owned(),
            title: "Broly".to_owned(),
            url: "https://dragonballfr.com/wiki/canon/broly".to_owned(),
            snippet: "Broly est un Saiyan.".to_owned(),
            score: 1.0,
            source_id: Some("daizenshuu".to_owned()),
            lang: Some("fr".to_owned()),
            content: None,
        }];
        let citations = extract_citations("Selon [1], Broly est canon [1][9].", &hits);
        assert_eq!(citations.len(), 1);
        assert_eq!(citations[0].n, 1);
        assert_eq!(citations[0].url, "https://dragonballfr.com/wiki/canon/broly");
        assert!(detect_refusal("Non établi dans les sources indexées."));
        assert!(!detect_refusal("Broly apparaît dans Dragon Ball Super: Broly."));
    }

    #[test]
    fn rrf_merge_promotes_canon_and_combined_hits() {
        let doc_a = CandidateDoc {
            rowid: 1,
            doc_key: "a".to_owned(),
            kind: "canon".to_owned(),
            title: "Broly".to_owned(),
            url: "/canon/broly".to_owned(),
            content: "Guerrier légendaire".to_owned(),
            source_id: None,
            lang: Some("fr".to_owned()),
        };
        let doc_b = CandidateDoc {
            rowid: 2,
            doc_key: "b".to_owned(),
            kind: "collection".to_owned(),
            title: "Autre".to_owned(),
            url: "/autre".to_owned(),
            content: "Contenu divers".to_owned(),
            source_id: None,
            lang: Some("fr".to_owned()),
        };
        let merged = rrf_merge_hits(
            "Broly",
            vec![(1, doc_b), (2, doc_a.clone())],
            vec![(0, doc_a)],
            5,
            false,
        );
        assert_eq!(merged[0].rowid, 1);
        assert!(merged[0].score > 0.99);
        assert!(merged[0].content.is_none());
    }

    #[test]
    fn extract_fts_keywords_strips_stopwords_while_preserving_son_goku() {
        let kw = extract_fts_keywords("Quelle est la technique emblematique de Son Goku ?");
        assert_eq!(kw, vec!["technique", "emblematique", "Son", "Goku"]);
        let kw2 = extract_fts_keywords("Qui est Son Gohan ?");
        assert_eq!(kw2, vec!["Son", "Gohan"]);
    }
}
