// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Centralized, secret-safe environment & alias resolution for the entire Rust backend.
//!
//! Mirrors `packages/config/src/env.ts`:
//! - Strips whitespace and treats `""`, `"undefined"`, and `"null"` as unset.
//! - Resolves canonical names with ordered legacy fallbacks (`env_first`).
//! - Detects alias mismatches (`check_alias`) without ever logging or serializing secret values.

use std::collections::HashMap;

use serde::Serialize;
use serde_json::{Value, json};

/// Abstraction over environment sources so tests never mutate global process state.
pub trait EnvSource {
    fn get_raw(&self, key: &str) -> Option<String>;
}

/// Live OS process environment (`std::env::var`).
#[derive(Debug, Clone, Copy, Default)]
pub struct ProcessEnv;

impl EnvSource for ProcessEnv {
    fn get_raw(&self, key: &str) -> Option<String> {
        std::env::var(key).ok()
    }
}

impl EnvSource for HashMap<String, String> {
    fn get_raw(&self, key: &str) -> Option<String> {
        self.get(key).cloned()
    }
}

impl EnvSource for HashMap<&'static str, &'static str> {
    fn get_raw(&self, key: &str) -> Option<String> {
        self.get(key).map(|v| (*v).to_owned())
    }
}

/// Canonical alias groups shared between Rust (`shenron-api`) and Bun (`packages/config`).
pub const ALIAS_DATABASE_URL: &[&str] = &["DATABASE_URL"];
pub const ALIAS_REDIS_URL: &[&str] = &["REDIS_URL", "VALKEY_URL"];
pub const ALIAS_SITE_UPSTREAM: &[&str] = &["SHENRON_SITE_UPSTREAM", "SITE_INTERNAL_URL"];
pub const ALIAS_PUBLIC_API_URL: &[&str] = &["SHENRON_API_URL", "NEXT_PUBLIC_API_URL"];
pub const ALIAS_ADMIN_TOKEN: &[&str] =
    &["SHENRON_ADMIN_TOKEN", "API_ADMIN_TOKEN", "SHENRON_API_ADMIN_TOKEN"];
pub const ALIAS_BOT_API_TOKEN: &[&str] = &["SHENRON_BOT_API_TOKEN", "BOT_API_TOKEN"];
pub const ALIAS_ACTING_USER_SECRET: &[&str] = &["SHENRON_USER_SECRET", "API_USER_SECRET"];
pub const ALIAS_BETTER_AUTH_SECRET: &[&str] = &["BETTER_AUTH_SECRET", "AUTH_SECRET"];
pub const ALIAS_STREAM_PROXY_SECRET: &[&str] =
    &["SHENRON_STREAM_PROXY_SECRET", "SHENRON_CSRF_SECRET", "BETTER_AUTH_SECRET", "AUTH_SECRET"];
pub const ALIAS_CF_API_TOKEN: &[&str] = &["CLOUDFLARE_API_TOKEN", "CF_API_TOKEN"];
pub const ALIAS_CF_ACCOUNT_ID: &[&str] =
    &["CLOUDFLARE_ACCOUNT_ID", "R2_ACCOUNT_ID", "CF_ACCOUNT_ID"];
pub const ALIAS_CF_ZONE_ID: &[&str] = &["CLOUDFLARE_ZONE_ID", "CF_ZONE_ID"];
pub const ALIAS_S3_ENDPOINT: &[&str] = &["SHENRON_S3_ENDPOINT", "R2_ENDPOINT", "S3_ENDPOINT"];
pub const ALIAS_S3_REGION: &[&str] = &["SHENRON_S3_REGION", "R2_REGION", "AWS_REGION"];
pub const ALIAS_S3_BUCKET: &[&str] = &["SHENRON_S3_BUCKET", "R2_BUCKET", "S3_BUCKET"];
pub const ALIAS_S3_ACCESS_KEY_ID: &[&str] =
    &["SHENRON_S3_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID"];
pub const ALIAS_S3_SECRET_ACCESS_KEY: &[&str] =
    &["SHENRON_S3_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY"];
pub const ALIAS_CDN_PUBLIC_URL: &[&str] =
    &["SHENRON_CDN_URL", "NEXT_PUBLIC_CDN_URL", "R2_PUBLIC_URL"];
pub const ALIAS_GEMINI_API_KEY: &[&str] = &["GEMINI_API_KEY", "GOOGLE_API_KEY"];
pub const ALIAS_AI_CHAT_BASE_URL: &[&str] =
    &["SHENRON_AI_CHAT_BASE_URL", "SHENRON_LOCAL_MODEL_URL", "OPENAI_BASE_URL"];
pub const ALIAS_CRUNCHYROLL_CLIENT_ID: &[&str] =
    &["CRUNCHYROLL_OAUTH_CLIENT_ID", "CRUNCHYROLL_CLIENT_ID"];
pub const ALIAS_CRUNCHYROLL_CLIENT_SECRET: &[&str] =
    &["CRUNCHYROLL_OAUTH_CLIENT_SECRET", "CRUNCHYROLL_CLIENT_SECRET"];

/// Alias groups whose members MUST hold identical values if more than one is set.
const STRICT_ALIAS_GROUPS: &[(&str, &[&str])] = &[
    ("adminToken", ALIAS_ADMIN_TOKEN),
    ("botApiToken", ALIAS_BOT_API_TOKEN),
    ("actingUserSecret", ALIAS_ACTING_USER_SECRET),
    ("betterAuthSecret", ALIAS_BETTER_AUTH_SECRET),
    ("redisUrl", ALIAS_REDIS_URL),
    ("cloudflareApiToken", ALIAS_CF_API_TOKEN),
    ("cloudflareAccountId", ALIAS_CF_ACCOUNT_ID),
    ("cloudflareZoneId", ALIAS_CF_ZONE_ID),
    ("s3Endpoint", ALIAS_S3_ENDPOINT),
    ("s3Bucket", ALIAS_S3_BUCKET),
    ("s3AccessKeyId", ALIAS_S3_ACCESS_KEY_ID),
    ("s3SecretAccessKey", ALIAS_S3_SECRET_ACCESS_KEY),
    ("geminiApiKey", ALIAS_GEMINI_API_KEY),
    ("crunchyrollClientId", ALIAS_CRUNCHYROLL_CLIENT_ID),
    ("crunchyrollClientSecret", ALIAS_CRUNCHYROLL_CLIENT_SECRET),
];

/// Sanitize an environment value identically to `packages/config/src/env.ts#envString`.
#[must_use]
pub fn clean_env_value(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "undefined" || trimmed == "null" {
        None
    } else {
        Some(trimmed.to_owned())
    }
}

/// Read a single sanitized variable from `source`.
#[must_use]
pub fn env_string(source: &impl EnvSource, name: &str) -> Option<String> {
    source.get_raw(name).and_then(|v| clean_env_value(&v))
}

/// Resolved environment variable carrying its source variable name (never serialized with value).
#[derive(Clone)]
pub struct ResolvedVar {
    pub source_var: &'static str,
    pub value: String,
}

impl std::fmt::Debug for ResolvedVar {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("ResolvedVar")
            .field("source_var", &self.source_var)
            .field("value", &"[REDACTED]")
            .finish()
    }
}

/// First usable variable in `names`.
#[must_use]
pub fn env_first(source: &impl EnvSource, names: &[&'static str]) -> Option<ResolvedVar> {
    for &name in names {
        if let Some(value) = env_string(source, name) {
            return Some(ResolvedVar { source_var: name, value });
        }
    }
    None
}

/// Secret-free report of an alias mismatch (two aliases set to different values).
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AliasConflict {
    pub group: &'static str,
    pub canonical: &'static str,
    pub conflicting: &'static str,
    pub hint: String,
}

/// Check whether any two variables in `names` are both set with different values.
#[must_use]
pub fn check_alias(
    source: &impl EnvSource,
    group: &'static str,
    names: &[&'static str],
) -> Option<AliasConflict> {
    let mut set: Vec<(&'static str, String)> = Vec::new();
    for &name in names {
        if let Some(val) = env_string(source, name) {
            set.push((name, val));
        }
    }
    let (first_name, first_val) = set.first()?;
    let (other_name, _) = set.iter().skip(1).find(|(_, v)| v != first_val)?;
    Some(AliasConflict {
        group,
        canonical: first_name,
        conflicting: other_name,
        hint: format!(
            "{first_name} and {other_name} are both set with different values; standardize on {}",
            names.first().copied().unwrap_or(first_name)
        ),
    })
}

/// Secret-free diagnostic issue found in the server environment.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EnvIssue {
    pub name: String,
    pub severity: &'static str,
    pub problem: &'static str,
    pub hint: String,
}

/// Centralized snapshot of all resolved backend environment variables & provider configuration.
///
/// `Debug` intentionally redacts every secret via [`ResolvedVar`].
#[derive(Debug, Clone)]
pub struct ServerEnv {
    pub node_env: String,
    pub database_url: Option<ResolvedVar>,
    pub redis_url: Option<ResolvedVar>,
    pub site_upstream: Option<ResolvedVar>,
    pub public_api_url: Option<ResolvedVar>,
    pub data_dir: Option<ResolvedVar>,

    // Auth & secrets
    pub better_auth_secret: Option<ResolvedVar>,
    pub admin_token: Option<ResolvedVar>,
    pub bot_api_token: Option<ResolvedVar>,
    pub acting_user_secret: Option<ResolvedVar>,
    pub activity_secret: Option<ResolvedVar>,
    pub activity_token: Option<ResolvedVar>,
    pub arena_ws_secret: Option<ResolvedVar>,
    pub stream_proxy_secret: Option<ResolvedVar>,
    pub mcp_tokens: Option<ResolvedVar>,
    pub llm_gateway_token: Option<ResolvedVar>,

    // OAuth & identity providers
    pub discord_client_id: Option<ResolvedVar>,
    pub discord_client_secret: Option<ResolvedVar>,
    pub discord_public_key: Option<ResolvedVar>,
    pub discord_guild_id: Option<ResolvedVar>,
    pub discord_token: Option<ResolvedVar>,
    pub discord_token_beerus: Option<ResolvedVar>,
    pub discord_token_whis: Option<ResolvedVar>,
    pub discord_token_grand_pretre: Option<ResolvedVar>,
    pub discord_token_enma: Option<ResolvedVar>,
    pub discord_token_kaio: Option<ResolvedVar>,
    pub crunchyroll_client_id: Option<ResolvedVar>,
    pub crunchyroll_client_secret: Option<ResolvedVar>,

    // Cloudflare
    pub cf_api_token: Option<ResolvedVar>,
    pub cf_account_id: Option<ResolvedVar>,
    pub cf_zone_id: Option<ResolvedVar>,
    pub cf_access_client_id: Option<ResolvedVar>,
    pub cf_access_client_secret: Option<ResolvedVar>,
    pub cf_access_team_domain: Option<ResolvedVar>,

    // S3 / R2 storage
    pub s3_endpoint: Option<ResolvedVar>,
    pub s3_region: String,
    pub s3_bucket: Option<ResolvedVar>,
    pub s3_access_key_id: Option<ResolvedVar>,
    pub s3_secret_access_key: Option<ResolvedVar>,
    pub cdn_public_url: String,

    // Media & games
    pub steam_api_key: Option<ResolvedVar>,

    // AI providers
    pub ai_chat_base_url: Option<ResolvedVar>,
    pub ai_chat_model: Option<ResolvedVar>,
    pub ai_chat_api_key: Option<ResolvedVar>,
    pub ai_http_token: Option<ResolvedVar>,
    pub ai_embed_base_url: Option<ResolvedVar>,
    pub ai_embed_model: Option<ResolvedVar>,
    pub ai_embed_dimensions: Option<ResolvedVar>,
    pub rag_backend: Option<ResolvedVar>,
    pub gemini_api_key: Option<ResolvedVar>,
    pub openai_api_key: Option<ResolvedVar>,
    pub anthropic_api_key: Option<ResolvedVar>,

    // Audit metadata
    pub alias_conflicts: Vec<AliasConflict>,
}

impl ServerEnv {
    /// Read from live process environment.
    #[must_use]
    pub fn from_env() -> Self {
        Self::from_source(&ProcessEnv)
    }

    /// Read from any [`EnvSource`] (deterministic unit testing).
    #[must_use]
    pub fn from_source(source: &impl EnvSource) -> Self {
        let cf_account_id = env_first(source, ALIAS_CF_ACCOUNT_ID);
        let explicit_s3_endpoint = env_first(source, ALIAS_S3_ENDPOINT);
        let s3_access_key_id = env_first(source, ALIAS_S3_ACCESS_KEY_ID);
        let s3_secret_access_key = env_first(source, ALIAS_S3_SECRET_ACCESS_KEY);

        // If no explicit S3 endpoint is set, derive the Cloudflare R2 S3 endpoint when
        // CLOUDFLARE_ACCOUNT_ID / R2_ACCOUNT_ID and S3 credentials are present.
        let s3_endpoint = explicit_s3_endpoint.or_else(|| {
            let acct = cf_account_id.as_ref()?;
            if s3_access_key_id.is_some() || s3_secret_access_key.is_some() {
                Some(ResolvedVar {
                    source_var: "derived:r2_account_id",
                    value: format!("https://{}.r2.cloudflarestorage.com", acct.value),
                })
            } else {
                None
            }
        });

        let s3_region = env_first(source, ALIAS_S3_REGION)
            .map(|v| v.value)
            .unwrap_or_else(|| "auto".to_owned());

        let cdn_public_url = env_first(source, ALIAS_CDN_PUBLIC_URL)
            .map(|v| v.value.trim_end_matches('/').to_owned())
            .unwrap_or_else(|| "https://cdn.dbmedia.fun".to_owned());

        let alias_conflicts = STRICT_ALIAS_GROUPS
            .iter()
            .filter_map(|&(group, names)| check_alias(source, group, names))
            .collect();

        Self {
            node_env: env_string(source, "NODE_ENV").unwrap_or_else(|| "development".to_owned()),
            database_url: env_first(source, ALIAS_DATABASE_URL),
            redis_url: env_first(source, ALIAS_REDIS_URL),
            site_upstream: env_first(source, ALIAS_SITE_UPSTREAM),
            public_api_url: env_first(source, ALIAS_PUBLIC_API_URL),
            data_dir: env_first(source, &["SHENRON_DATA_DIR"]),

            better_auth_secret: env_first(source, ALIAS_BETTER_AUTH_SECRET),
            admin_token: env_first(source, ALIAS_ADMIN_TOKEN),
            bot_api_token: env_first(source, ALIAS_BOT_API_TOKEN),
            acting_user_secret: env_first(source, ALIAS_ACTING_USER_SECRET),
            activity_secret: env_first(source, &["SHENRON_ACTIVITY_SECRET"]),
            activity_token: env_first(source, &["SHENRON_ACTIVITY_TOKEN"]),
            arena_ws_secret: env_first(source, &["ARENA_WS_SECRET"]),
            stream_proxy_secret: env_first(source, ALIAS_STREAM_PROXY_SECRET),
            mcp_tokens: env_first(source, &["SHENRON_MCP_TOKENS"]),
            llm_gateway_token: env_first(source, &["SHENRON_LLM_GATEWAY_TOKEN"]),

            discord_client_id: env_first(source, &["DISCORD_CLIENT_ID"]),
            discord_client_secret: env_first(source, &["DISCORD_CLIENT_SECRET"]),
            discord_public_key: env_first(source, &["DISCORD_PUBLIC_KEY"]),
            discord_guild_id: env_first(source, &["GUILD_ID", "DISCORD_GUILD_ID"]),
            discord_token: env_first(source, &["DISCORD_TOKEN", "DISCORD_TOKEN_SHENRON"]),
            discord_token_beerus: env_first(source, &["DISCORD_TOKEN_BEERUS"]),
            discord_token_whis: env_first(source, &["DISCORD_TOKEN_WHIS"]),
            discord_token_grand_pretre: env_first(source, &["DISCORD_TOKEN_GRAND_PRETRE"]),
            discord_token_enma: env_first(source, &["DISCORD_TOKEN_ENMA"]),
            discord_token_kaio: env_first(source, &["DISCORD_TOKEN_KAIO"]),
            crunchyroll_client_id: env_first(source, ALIAS_CRUNCHYROLL_CLIENT_ID),
            crunchyroll_client_secret: env_first(source, ALIAS_CRUNCHYROLL_CLIENT_SECRET),

            cf_api_token: env_first(source, ALIAS_CF_API_TOKEN),
            cf_account_id,
            cf_zone_id: env_first(source, ALIAS_CF_ZONE_ID),
            cf_access_client_id: env_first(source, &["CF_ACCESS_CLIENT_ID"]),
            cf_access_client_secret: env_first(source, &["CF_ACCESS_CLIENT_SECRET"]),
            cf_access_team_domain: env_first(source, &["CF_ACCESS_TEAM_DOMAIN"]),

            s3_endpoint,
            s3_region,
            s3_bucket: env_first(source, ALIAS_S3_BUCKET),
            s3_access_key_id,
            s3_secret_access_key,
            cdn_public_url,

            steam_api_key: env_first(source, &["STEAM_API_KEY"]),

            ai_chat_base_url: env_first(source, ALIAS_AI_CHAT_BASE_URL),
            ai_chat_model: env_first(source, &["SHENRON_AI_CHAT_MODEL"]),
            ai_chat_api_key: env_first(source, &["SHENRON_AI_CHAT_API_KEY"]),
            ai_http_token: env_first(
                source,
                &["SHENRON_AI_HTTP_TOKEN", "SHENRON_API_TOKEN", "SHENRON_AI_TOKEN"],
            ),
            ai_embed_base_url: env_first(
                source,
                &["SHENRON_AI_EMBED_BASE_URL", "SHENRON_EMBED_BASE_URL"],
            ),
            ai_embed_model: env_first(source, &["SHENRON_AI_EMBED_MODEL", "SHENRON_EMBED_MODEL"]),
            ai_embed_dimensions: env_first(
                source,
                &["SHENRON_AI_EMBED_DIMENSIONS", "SHENRON_EMBED_DIM"],
            ),
            rag_backend: env_first(source, &["RAG_BACKEND"]),
            gemini_api_key: env_first(source, ALIAS_GEMINI_API_KEY),
            openai_api_key: env_first(source, &["OPENAI_API_KEY"]),
            anthropic_api_key: env_first(source, &["ANTHROPIC_API_KEY"]),

            alias_conflicts,
        }
    }

    /// Infer the storage backend kind from the resolved S3 endpoint.
    #[must_use]
    pub fn s3_provider_kind(&self) -> &'static str {
        let Some(ep) = self.s3_endpoint.as_ref() else {
            return "unconfigured";
        };
        let lower = ep.value.to_ascii_lowercase();
        if lower.contains("r2.cloudflarestorage.com") { "cloudflare-r2" } else { "s3-compatible" }
    }

    /// True when S3/R2 has endpoint, access key, and secret key ready for SigV4 calls.
    #[must_use]
    pub fn s3_ready(&self) -> bool {
        self.s3_endpoint.is_some()
            && self.s3_access_key_id.is_some()
            && self.s3_secret_access_key.is_some()
    }

    /// True when Cloudflare API v4 calls can be authenticated.
    #[must_use]
    pub fn cloudflare_api_ready(&self) -> bool {
        self.cf_api_token.is_some()
    }

    /// Collect secret-free configuration warnings and errors.
    #[must_use]
    pub fn issues(&self) -> Vec<EnvIssue> {
        let mut out = Vec::new();
        for conflict in &self.alias_conflicts {
            out.push(EnvIssue {
                name: conflict.canonical.to_owned(),
                severity: "error",
                problem: "mismatch",
                hint: conflict.hint.clone(),
            });
        }
        if let Some(tok) = &self.admin_token
            && tok.value.len() < 16
        {
            out.push(EnvIssue {
                name: tok.source_var.to_owned(),
                severity: "error",
                problem: "weak_secret",
                hint: "Admin token must be at least 16 characters long.".to_owned(),
            });
        }
        if let Some(tok) = &self.bot_api_token
            && tok.value.len() < 16
        {
            out.push(EnvIssue {
                name: tok.source_var.to_owned(),
                severity: "error",
                problem: "weak_secret",
                hint: "Bot API token must be at least 16 characters long.".to_owned(),
            });
        }
        if let Some(sec) = &self.better_auth_secret
            && sec.value.len() < 32
        {
            out.push(EnvIssue {
                name: sec.source_var.to_owned(),
                severity: "error",
                problem: "weak_secret",
                hint: "BETTER_AUTH_SECRET must be at least 32 characters long.".to_owned(),
            });
        }
        if let Some(sec) = &self.acting_user_secret
            && sec.value.len() < 32
        {
            out.push(EnvIssue {
                name: sec.source_var.to_owned(),
                severity: "warn",
                problem: "weak_secret",
                hint: "SHENRON_USER_SECRET should be at least 32 characters long.".to_owned(),
            });
        }
        if self.discord_client_id.is_some() ^ self.discord_client_secret.is_some() {
            out.push(EnvIssue {
                name: "DISCORD_CLIENT_ID".to_owned(),
                severity: "warn",
                problem: "partial_config",
                hint: "Both DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET are required for Discord OAuth.".to_owned(),
            });
        }
        if self.crunchyroll_client_id.is_some() ^ self.crunchyroll_client_secret.is_some() {
            out.push(EnvIssue {
                name: "CRUNCHYROLL_OAUTH_CLIENT_ID".to_owned(),
                severity: "warn",
                problem: "partial_config",
                hint: "Both CRUNCHYROLL_OAUTH_CLIENT_ID and CRUNCHYROLL_OAUTH_CLIENT_SECRET are required for Crunchyroll OAuth.".to_owned(),
            });
        }
        if self.cf_access_client_id.is_some() ^ self.cf_access_client_secret.is_some() {
            out.push(EnvIssue {
                name: "CF_ACCESS_CLIENT_ID".to_owned(),
                severity: "warn",
                problem: "partial_config",
                hint: "Both CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET are required for Cloudflare Access service tokens.".to_owned(),
            });
        }
        let s3_parts = [
            self.s3_endpoint.is_some(),
            self.s3_access_key_id.is_some(),
            self.s3_secret_access_key.is_some(),
        ];
        if s3_parts.iter().any(|&b| b) && !s3_parts.iter().all(|&b| b) {
            out.push(EnvIssue {
                name: "SHENRON_S3_ENDPOINT".to_owned(),
                severity: "warn",
                problem: "partial_config",
                hint: "S3/R2 requires endpoint (or CLOUDFLARE_ACCOUNT_ID), access key id, and secret access key.".to_owned(),
            });
        }
        out
    }

    /// Secret-free JSON diagnostics payload (safe for admin / LLM gateway inspection).
    #[must_use]
    pub fn diagnostics_json(&self) -> Value {
        fn meta(var: &Option<ResolvedVar>) -> Value {
            match var {
                Some(v) => json!({ "configured": true, "sourceVar": v.source_var }),
                None => json!({ "configured": false, "sourceVar": Value::Null }),
            }
        }
        let issues = self.issues();
        let has_errors = issues.iter().any(|i| i.severity == "error");
        json!({
            "ok": !has_errors,
            "nodeEnv": self.node_env,
            "aliasConflicts": self.alias_conflicts,
            "issues": issues,
            "domains": {
                "core": {
                    "databaseUrl": meta(&self.database_url),
                    "redisUrl": meta(&self.redis_url),
                    "siteUpstream": meta(&self.site_upstream),
                    "publicApiUrl": meta(&self.public_api_url),
                    "dataDir": meta(&self.data_dir),
                },
                "auth": {
                    "betterAuthSecret": meta(&self.better_auth_secret),
                    "adminToken": meta(&self.admin_token),
                    "botApiToken": meta(&self.bot_api_token),
                    "actingUserSecret": meta(&self.acting_user_secret),
                    "activitySecret": meta(&self.activity_secret),
                    "activityToken": meta(&self.activity_token),
                    "streamProxySecret": meta(&self.stream_proxy_secret),
                    "mcpTokens": meta(&self.mcp_tokens),
                    "llmGatewayToken": meta(&self.llm_gateway_token),
                    "discordOauth": {
                        "configured": self.discord_client_id.is_some() && self.discord_client_secret.is_some(),
                        "clientId": meta(&self.discord_client_id),
                        "clientSecret": meta(&self.discord_client_secret),
                        "publicKey": meta(&self.discord_public_key),
                    },
                    "crunchyrollOauth": {
                        "configured": self.crunchyroll_client_id.is_some() && self.crunchyroll_client_secret.is_some(),
                        "clientId": meta(&self.crunchyroll_client_id),
                        "clientSecret": meta(&self.crunchyroll_client_secret),
                    },
                },
                "cloudflare": {
                    "apiReady": self.cloudflare_api_ready(),
                    "apiToken": meta(&self.cf_api_token),
                    "accountId": meta(&self.cf_account_id),
                    "zoneId": meta(&self.cf_zone_id),
                    "accessServiceTokenReady": self.cf_access_client_id.is_some() && self.cf_access_client_secret.is_some(),
                    "accessClientId": meta(&self.cf_access_client_id),
                    "accessClientSecret": meta(&self.cf_access_client_secret),
                    "accessTeamDomain": meta(&self.cf_access_team_domain),
                },
                "storage": {
                    "ready": self.s3_ready(),
                    "provider": self.s3_provider_kind(),
                    "region": self.s3_region,
                    "cdnPublicUrl": self.cdn_public_url,
                    "endpoint": meta(&self.s3_endpoint),
                    "bucket": meta(&self.s3_bucket),
                    "accessKeyId": meta(&self.s3_access_key_id),
                    "secretAccessKey": meta(&self.s3_secret_access_key),
                },
                "media": {
                    "steamApiKey": meta(&self.steam_api_key),
                },
                "ai": {
                    "ragBackend": meta(&self.rag_backend),
                    "localChatBaseUrl": meta(&self.ai_chat_base_url),
                    "localChatModel": meta(&self.ai_chat_model),
                    "localChatApiKey": meta(&self.ai_chat_api_key),
                    "computeToken": meta(&self.ai_http_token),
                    "embedBaseUrl": meta(&self.ai_embed_base_url),
                    "embedModel": meta(&self.ai_embed_model),
                    "embedDimensions": meta(&self.ai_embed_dimensions),
                    "geminiApiKey": meta(&self.gemini_api_key),
                    "openaiApiKey": meta(&self.openai_api_key),
                    "anthropicApiKey": meta(&self.anthropic_api_key),
                },
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cleans_blank_undefined_and_null_literals() {
        assert_eq!(clean_env_value("  ok  ").as_deref(), Some("ok"));
        for unset in ["", "   ", "undefined", "null", " null ", "\tundefined\n"] {
            assert_eq!(clean_env_value(unset), None);
        }
    }

    #[test]
    fn resolves_aliases_detects_mismatches_and_never_leaks_secrets() {
        let mut map = HashMap::new();
        map.insert("SHENRON_ADMIN_TOKEN", "super-secret-admin-token-0123456789");
        map.insert("API_ADMIN_TOKEN", "different-secret-admin-token-987654");
        map.insert("VALKEY_URL", "redis://127.0.0.1:6379");
        map.insert("CLOUDFLARE_ACCOUNT_ID", "acct_12345");
        map.insert("R2_ACCESS_KEY_ID", "r2_key_secret_abc");
        map.insert("R2_SECRET_ACCESS_KEY", "r2_secret_xyz_999");
        map.insert("BETTER_AUTH_SECRET", "undefined");

        let env = ServerEnv::from_source(&map);
        assert_eq!(env.redis_url.as_ref().map(|v| v.source_var), Some("VALKEY_URL"));
        assert!(env.better_auth_secret.is_none());
        assert_eq!(env.s3_provider_kind(), "cloudflare-r2");
        assert!(env.s3_ready());
        assert_eq!(env.alias_conflicts.len(), 1);
        assert_eq!(env.alias_conflicts[0].group, "adminToken");

        let diag = env.diagnostics_json().to_string();
        assert!(!diag.contains("super-secret-admin-token"));
        assert!(!diag.contains("different-secret-admin-token"));
        assert!(!diag.contains("r2_key_secret_abc"));
        assert!(!diag.contains("r2_secret_xyz_999"));
        assert!(diag.contains("\"mismatch\""));
        assert_eq!(env.cdn_public_url, "https://cdn.dbmedia.fun");
    }

    #[test]
    fn cdn_public_url_defaults_to_dbmedia_and_respects_overrides() {
        let empty: HashMap<&'static str, &'static str> = HashMap::new();
        assert_eq!(ServerEnv::from_source(&empty).cdn_public_url, "https://cdn.dbmedia.fun");

        for var in ["SHENRON_CDN_URL", "NEXT_PUBLIC_CDN_URL", "R2_PUBLIC_URL"] {
            let mut map = HashMap::new();
            map.insert(var, "https://cdn.dragonballfr.com/");
            assert_eq!(ServerEnv::from_source(&map).cdn_public_url, "https://cdn.dragonballfr.com");
        }
    }
}
