// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Unified native Rust authentication & authorization engine with byte-for-byte parity
//! with `packages/auth` (`tokens.ts`, `acting-user.ts`, `guards.ts`).
//!
//! Supported credentials (zero secret logging):
//! - Static Bearer / `X-API-Key` for `SHENRON_ADMIN_TOKEN` (`API_ADMIN_TOKEN` alias)
//! - Signed `dbfr_admin` cookie (`${exp}.${hmac(secret, "admin:{exp}:{sha256(master)[..16]}")}`)
//! - Cloudflare Zero Trust Access Service Token (`CF-Access-Client-Id` + `CF-Access-Client-Secret`)
//! - Static Bearer / `X-API-Key` for `SHENRON_BOT_API_TOKEN` (`BOT_API_TOKEN` alias)
//! - Signed `x-acting-user` / `x-acting-ts` / `x-acting-sig` HMAC (`SHENRON_USER_SECRET` / `API_USER_SECRET`)

use std::time::{SystemTime, UNIX_EPOCH};

use axum::{
    Json,
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::Serialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

use crate::env::ServerEnv;

/// Minimum static Bearer token length (parity with `packages/auth/src/tokens.ts`).
pub const STATIC_BEARER_MIN_LENGTH: usize = 16;
/// Minimum HMAC secret length for `dbfr_admin` cookie codec.
pub const ADMIN_COOKIE_MIN_SECRET_LENGTH: usize = 32;
/// Cookie name set by `/api/admin-access`.
pub const ADMIN_COOKIE_NAME: &str = "dbfr_admin";
/// Default TTL for `dbfr_admin` cookie (7 days in milliseconds).
pub const ADMIN_COOKIE_TTL_MS: u64 = 7 * 24 * 60 * 60 * 1000;
/// Accepted clock skew for `x-acting-*` HMAC signatures (±5 minutes in ms).
pub const ACTING_USER_SKEW_MS: i64 = 5 * 60 * 1000;

/// Lowercase SHA-256 hex digest.
#[must_use]
pub fn sha256_hex(input: &[u8]) -> String {
    let digest = Sha256::digest(input);
    hex_lower(&digest)
}

/// Pure-Rust RFC 2104 HMAC-SHA256 raw 32-byte digest.
#[must_use]
pub fn hmac_sha256_bytes(key: &[u8], payload: &[u8]) -> [u8; 32] {
    const BLOCK_SIZE: usize = 64;
    let mut k = [0_u8; BLOCK_SIZE];
    if key.len() > BLOCK_SIZE {
        let hashed = Sha256::digest(key);
        k[..hashed.len()].copy_from_slice(&hashed);
    } else {
        k[..key.len()].copy_from_slice(key);
    }
    let mut ipad = [0x36_u8; BLOCK_SIZE];
    let mut opad = [0x5c_u8; BLOCK_SIZE];
    for i in 0..BLOCK_SIZE {
        ipad[i] ^= k[i];
        opad[i] ^= k[i];
    }
    let mut inner = Sha256::new();
    inner.update(ipad);
    inner.update(payload);
    let inner_digest = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner_digest);
    let digest = outer.finalize();
    let mut out = [0_u8; 32];
    out.copy_from_slice(&digest);
    out
}

/// Pure-Rust RFC 2104 HMAC-SHA256 lowercase hex digest.
#[must_use]
pub fn hmac_sha256_hex(secret: &str, payload: &str) -> String {
    hex_lower(&hmac_sha256_bytes(secret.as_bytes(), payload.as_bytes()))
}

/// Encode bytes as lowercase hex.
#[must_use]
pub fn hex_lower(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        use std::fmt::Write as _;
        let _ = write!(out, "{b:02x}");
    }
    out
}

/// Constant-time equality comparison for secrets, HMAC signatures, and Bearer tokens.
#[must_use]
pub fn constant_time_eq(a: &str, b: &str) -> bool {
    let ab = a.as_bytes();
    let bb = b.as_bytes();
    if ab.len() != bb.len() {
        return false;
    }
    let mut diff = 0_u8;
    for (&x, &y) in ab.iter().zip(bb.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

/// Current UNIX epoch timestamp in milliseconds.
#[must_use]
pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Extract a token from `Authorization: Bearer <token>` (case-insensitive scheme) or `X-API-Key`.
#[must_use]
pub fn extract_token(headers: &HeaderMap) -> Option<&str> {
    if let Some(raw) = headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) {
        let trimmed = raw.trim();
        if trimmed.len() > 7 && trimmed[..7].eq_ignore_ascii_case("bearer ") {
            let tok = trimmed[7..].trim();
            if !tok.is_empty() {
                return Some(tok);
            }
        }
    }
    headers
        .get("x-api-key")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

/// Read a named cookie value from the `Cookie` header (percent-decoding when valid).
#[must_use]
pub fn read_cookie(headers: &HeaderMap, name: &str) -> Option<String> {
    let raw = headers.get(header::COOKIE)?.to_str().ok()?;
    for part in raw.split(';') {
        let Some((k, v)) = part.split_once('=') else {
            continue;
        };
        if k.trim() != name {
            continue;
        }
        let val = v.trim();
        let decoded = url::form_urlencoded::parse(format!("v={val}").as_bytes())
            .next()
            .map(|(_, d)| d.into_owned())
            .unwrap_or_else(|| val.to_owned());
        return Some(decoded);
    }
    None
}

/// Sign a `dbfr_admin` cookie value matching `packages/auth/src/tokens.ts#createAdminCookieCodec`.
#[must_use]
pub fn sign_admin_cookie(secret: &str, master_token: &str, now_ms_val: u64, ttl_ms: u64) -> Option<String> {
    if secret.trim().len() < ADMIN_COOKIE_MIN_SECRET_LENGTH || master_token.is_empty() {
        return None;
    }
    let exp = now_ms_val.saturating_add(ttl_ms);
    let fp = &sha256_hex(master_token.as_bytes())[..16];
    let sig = hmac_sha256_hex(secret, &format!("admin:{exp}:{fp}"));
    Some(format!("{exp}.{sig}"))
}

/// Verify a `dbfr_admin` cookie value (byte-for-byte parity with `packages/auth/src/tokens.ts`).
#[must_use]
pub fn verify_admin_cookie(value: &str, secret: &str, master_token: &str, now_ms_val: u64) -> bool {
    if secret.trim().len() < ADMIN_COOKIE_MIN_SECRET_LENGTH || master_token.is_empty() {
        return false;
    }
    let Some((exp_raw, sig)) = value.split_once('.') else {
        return false;
    };
    let Ok(exp) = exp_raw.parse::<u64>() else {
        return false;
    };
    if exp < now_ms_val {
        return false;
    }
    let fp = &sha256_hex(master_token.as_bytes())[..16];
    let expected = hmac_sha256_hex(secret, &format!("admin:{exp}:{fp}"));
    constant_time_eq(&expected, sig)
}

/// Verify `x-acting-user` / `x-acting-ts` / `x-acting-sig` headers (parity with `packages/auth/src/acting-user.ts`).
#[must_use]
pub fn verify_acting_user(headers: &HeaderMap, secret: &str, now_ms_val: i64) -> Option<String> {
    if secret.is_empty() {
        return None;
    }
    let discord_id = headers.get("x-acting-user")?.to_str().ok()?.trim();
    let ts_raw = headers.get("x-acting-ts")?.to_str().ok()?.trim();
    let sig = headers.get("x-acting-sig")?.to_str().ok()?.trim();
    if !(17..=20).contains(&discord_id.len()) || !discord_id.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let ts: i64 = ts_raw.parse().ok()?;
    if (now_ms_val - ts).abs() > ACTING_USER_SKEW_MS {
        return None;
    }
    let expected = hmac_sha256_hex(secret, &format!("{discord_id}:{ts}"));
    if constant_time_eq(&expected, &sig.to_ascii_lowercase()) {
        Some(discord_id.to_owned())
    } else {
        None
    }
}

/// Resolved caller authentication tier.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(tag = "tier", rename_all = "kebab-case")]
pub enum CallerAuth {
    Admin { via: &'static str },
    Bot { via: &'static str },
    CfAccess { via: &'static str, has_jwt: bool },
    ActingUser { discord_id: String },
    Anonymous,
}

impl CallerAuth {
    #[must_use]
    pub const fn is_admin(&self) -> bool {
        matches!(self, Self::Admin { .. } | Self::CfAccess { .. })
    }

    #[must_use]
    pub const fn is_bot_or_admin(&self) -> bool {
        matches!(self, Self::Bot { .. } | Self::Admin { .. } | Self::CfAccess { .. })
    }
}

/// Inspect request headers and resolve the highest valid caller identity.
#[must_use]
pub fn authenticate_request(headers: &HeaderMap, env: &ServerEnv, now_ms_val: u64) -> CallerAuth {
    let presented = extract_token(headers);

    // 1. Static admin Bearer / X-API-Key
    if let (Some(tok), Some(admin)) = (presented, env.admin_token.as_ref())
        && admin.value.len() >= STATIC_BEARER_MIN_LENGTH
        && constant_time_eq(tok, &admin.value)
    {
        return CallerAuth::Admin { via: "bearer" };
    }

    // 2. Signed `dbfr_admin` cookie
    if let (Some(cookie), Some(secret), Some(master)) = (
        read_cookie(headers, ADMIN_COOKIE_NAME),
        env.better_auth_secret.as_ref(),
        env.admin_token.as_ref(),
    ) && verify_admin_cookie(&cookie, &secret.value, &master.value, now_ms_val)
    {
        return CallerAuth::Admin { via: "admin-cookie" };
    }

    // 3. Cloudflare Zero Trust Access Service Token
    if let (Some(cfg_id), Some(cfg_secret)) = (
        env.cf_access_client_id.as_ref(),
        env.cf_access_client_secret.as_ref(),
    ) && let (Some(req_id), Some(req_secret)) = (
        headers.get("cf-access-client-id").and_then(|v| v.to_str().ok()).map(str::trim),
        headers.get("cf-access-client-secret").and_then(|v| v.to_str().ok()).map(str::trim),
    ) && constant_time_eq(req_id, &cfg_id.value)
        && constant_time_eq(req_secret, &cfg_secret.value)
    {
        let has_jwt = headers.contains_key("cf-access-jwt-assertion");
        return CallerAuth::CfAccess { via: "service-token", has_jwt };
    }

    // 4. Static Bot API Bearer / X-API-Key
    if let (Some(tok), Some(bot)) = (presented, env.bot_api_token.as_ref())
        && bot.value.len() >= STATIC_BEARER_MIN_LENGTH
        && constant_time_eq(tok, &bot.value)
    {
        return CallerAuth::Bot { via: "bearer" };
    }

    // 5. Signed `x-acting-*` user identity
    if let Some(secret) = env.acting_user_secret.as_ref()
        && let Some(discord_id) = verify_acting_user(headers, &secret.value, now_ms_val as i64)
    {
        return CallerAuth::ActingUser { discord_id };
    }

    CallerAuth::Anonymous
}

/// Require an admin identity (static admin Bearer, `dbfr_admin` HMAC cookie, or verified CF Access service token).
pub fn require_admin(headers: &HeaderMap, env: &ServerEnv) -> Result<CallerAuth, Box<Response>> {
    let any_admin_configured = env
        .admin_token
        .as_ref()
        .is_some_and(|v| v.value.len() >= STATIC_BEARER_MIN_LENGTH)
        || (env.cf_access_client_id.is_some() && env.cf_access_client_secret.is_some());
    if !any_admin_configured {
        return Err(Box::new(
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(json!({
                    "title": "Admin API unavailable",
                    "status": 503,
                    "code": "admin_not_configured",
                    "detail": "SHENRON_ADMIN_TOKEN (min 16 chars) or CF_ACCESS_CLIENT_ID/SECRET is not configured."
                })),
            )
                .into_response(),
        ));
    }
    let caller = authenticate_request(headers, env, now_ms());
    if caller.is_admin() {
        return Ok(caller);
    }
    Err(Box::new(
        (
            StatusCode::UNAUTHORIZED,
            [(header::WWW_AUTHENTICATE, "Bearer realm=\"shenron-admin\"")],
            Json(json!({
                "title": "Unauthorized",
                "status": 401,
                "code": "admin_unauthorized",
                "detail": "Valid admin Bearer token, dbfr_admin cookie, or Cloudflare Access service token required."
            })),
        )
            .into_response(),
    ))
}

/// Require a Bot API or Admin identity (`/api/internal/bot/*`).
pub fn require_bot(headers: &HeaderMap, env: &ServerEnv) -> Result<CallerAuth, Box<Response>> {
    let bot_configured = env
        .bot_api_token
        .as_ref()
        .is_some_and(|v| v.value.len() >= STATIC_BEARER_MIN_LENGTH);
    let admin_configured = env
        .admin_token
        .as_ref()
        .is_some_and(|v| v.value.len() >= STATIC_BEARER_MIN_LENGTH);
    if !bot_configured && !admin_configured {
        return Err(Box::new(
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(json!({
                    "title": "Bot API unavailable",
                    "status": 503,
                    "code": "bot_api_unconfigured",
                    "detail": "SHENRON_BOT_API_TOKEN (or SHENRON_ADMIN_TOKEN) is not configured on this server."
                })),
            )
                .into_response(),
        ));
    }
    let caller = authenticate_request(headers, env, now_ms());
    if caller.is_bot_or_admin() {
        return Ok(caller);
    }
    Err(Box::new(
        (
            StatusCode::UNAUTHORIZED,
            [(header::WWW_AUTHENTICATE, "Bearer realm=\"shenron-bot\"")],
            Json(json!({
                "title": "Unauthorized",
                "status": 401,
                "code": "invalid_bot_token",
                "detail": "A valid Bearer token is required for /api/internal/bot/* endpoints."
            })),
        )
            .into_response(),
    ))
}

/// Resolve the caller's actor id, preferring cryptographically verified `x-acting-*` headers.
#[must_use]
pub fn viewer_actor_id(headers: &HeaderMap, env: &ServerEnv) -> String {
    if let Some(secret) = env.acting_user_secret.as_ref()
        && let Some(discord_id) = verify_acting_user(headers, &secret.value, now_ms() as i64)
    {
        return format!("discord:{discord_id}");
    }
    if let Some(u) = headers
        .get("x-shenron-user-id")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        return u.to_owned();
    }
    if let Some(val) = read_cookie(headers, "shenron_anon") {
        let v = val.trim();
        if (6..=64).contains(&v.len()) {
            return format!("anon:{v}");
        }
    }
    "anon:guest".to_owned()
}

/// Secret-free summary for `GET /api/v1/auth/status`.
#[must_use]
pub fn auth_status_json(headers: &HeaderMap, env: &ServerEnv) -> Value {
    let caller = authenticate_request(headers, env, now_ms());
    let cf_access_jwt_present = headers.contains_key("cf-access-jwt-assertion");
    json!({
        "ok": true,
        "caller": caller,
        "cfAccessJwtPresent": cf_access_jwt_present,
        "configuredMethods": {
            "adminBearer": env.admin_token.as_ref().is_some_and(|v| v.value.len() >= STATIC_BEARER_MIN_LENGTH),
            "adminCookie": env.admin_token.is_some()
                && env.better_auth_secret.as_ref().is_some_and(|v| v.value.len() >= ADMIN_COOKIE_MIN_SECRET_LENGTH),
            "botBearer": env.bot_api_token.as_ref().is_some_and(|v| v.value.len() >= STATIC_BEARER_MIN_LENGTH),
            "actingUserHmac": env.acting_user_secret.is_some(),
            "cloudflareAccess": env.cf_access_client_id.is_some() && env.cf_access_client_secret.is_some(),
            "discordOauth": env.discord_client_id.is_some() && env.discord_client_secret.is_some(),
            "crunchyrollOauth": env.crunchyroll_client_id.is_some() && env.crunchyroll_client_secret.is_some(),
            "mcpTokens": env.mcp_tokens.is_some(),
        }
    })
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;

    use axum::http::HeaderValue;

    use super::*;

    #[test]
    fn acting_user_matches_packages_auth_test_vector() {
        // Exact vector from `packages/auth/src/acting-user.ts#ACTING_USER_TEST_VECTOR`
        let mut headers = HeaderMap::new();
        headers.insert("x-acting-user", HeaderValue::from_static("123456789012345678"));
        headers.insert("x-acting-ts", HeaderValue::from_static("1767225600000"));
        headers.insert(
            "x-acting-sig",
            HeaderValue::from_static(
                "b20f28b31e976481054b059cb61f1a00f660192f726354e963a7d6eb47228cc6",
            ),
        );
        let verified = verify_acting_user(
            &headers,
            "shenron-acting-user-test-vector-secret",
            1_767_225_600_000,
        );
        assert_eq!(verified.as_deref(), Some("123456789012345678"));
        // Reject outside ±5 min skew
        assert!(
            verify_acting_user(
                &headers,
                "shenron-acting-user-test-vector-secret",
                1_767_225_600_000 + ACTING_USER_SKEW_MS + 1,
            )
            .is_none()
        );
    }

    #[test]
    fn admin_cookie_roundtrip_and_master_rotation_revocation() {
        let secret = "s".repeat(32);
        let master = "m".repeat(32);
        let rotated = "r".repeat(32);
        let now = 1_767_225_600_000_u64;
        let cookie = sign_admin_cookie(&secret, &master, now, ADMIN_COOKIE_TTL_MS).expect("cookie");
        assert!(verify_admin_cookie(&cookie, &secret, &master, now + 1000));
        // Master rotation immediately revokes issued cookies
        assert!(!verify_admin_cookie(&cookie, &secret, &rotated, now + 1000));
        // Expired cookie rejected
        assert!(!verify_admin_cookie(
            &cookie,
            &secret,
            &master,
            now + ADMIN_COOKIE_TTL_MS + 1
        ));
    }

    #[test]
    fn authenticate_request_supports_bearer_cookie_cf_access_and_bot() {
        let admin_tok = "a".repeat(24);
        let bot_tok = "b".repeat(24);
        let auth_sec = "s".repeat(32);
        let cf_id = "i".repeat(20);
        let cf_sec = "c".repeat(20);
        let mut map = HashMap::<String, String>::new();
        map.insert("SHENRON_ADMIN_TOKEN".to_owned(), admin_tok.clone());
        map.insert("SHENRON_BOT_API_TOKEN".to_owned(), bot_tok.clone());
        map.insert("BETTER_AUTH_SECRET".to_owned(), auth_sec.clone());
        map.insert("CF_ACCESS_CLIENT_ID".to_owned(), cf_id.clone());
        map.insert("CF_ACCESS_CLIENT_SECRET".to_owned(), cf_sec.clone());
        let env = ServerEnv::from_source(&map);
        let now = 1_767_225_600_000_u64;

        // Bearer admin
        let mut h = HeaderMap::new();
        h.insert(
            header::AUTHORIZATION,
            HeaderValue::from_str(&format!("bearer {admin_tok}")).unwrap(),
        );
        assert_eq!(authenticate_request(&h, &env, now), CallerAuth::Admin { via: "bearer" });

        // dbfr_admin cookie
        let cookie = sign_admin_cookie(&auth_sec, &admin_tok, now, ADMIN_COOKIE_TTL_MS).unwrap();
        let mut h = HeaderMap::new();
        h.insert(
            header::COOKIE,
            HeaderValue::from_str(&format!("shenron_theme=goku; dbfr_admin={cookie}")).unwrap(),
        );
        assert_eq!(
            authenticate_request(&h, &env, now + 500),
            CallerAuth::Admin { via: "admin-cookie" }
        );

        // CF Access service token
        let mut h = HeaderMap::new();
        h.insert("cf-access-client-id", HeaderValue::from_str(&cf_id).unwrap());
        h.insert("cf-access-client-secret", HeaderValue::from_str(&cf_sec).unwrap());
        assert_eq!(
            authenticate_request(&h, &env, now),
            CallerAuth::CfAccess { via: "service-token", has_jwt: false }
        );

        // Bot token via X-API-Key
        let mut h = HeaderMap::new();
        h.insert("x-api-key", HeaderValue::from_str(&bot_tok).unwrap());
        assert_eq!(authenticate_request(&h, &env, now), CallerAuth::Bot { via: "bearer" });
    }
}
