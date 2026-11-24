// SPDX-License-Identifier: Apache-2.0
//! Shared cryptographic digest, HMAC, constant-time comparison, and Bearer header primitives.
//!
//! Centralised in `shenron-home` (a zero-heavy-dependency, `wasm32`-compatible leaf crate)
//! so `shenron-api`, `shenron-admin`, `shenron-mcp`, `shenron-cli`, `shenron-manga`, and
//! `shenron-ocr-core` share one audited implementation instead of duplicating helpers.

use sha2::{Digest as _, Sha256};

/// Minimum static Bearer token length accepted across Shenron HTTP surfaces (API, Admin, MCP).
pub const STATIC_BEARER_MIN_LENGTH: usize = 16;

/// Lowercase hexadecimal encoding without per-byte formatting overhead.
#[must_use]
pub fn hex_lower(bytes: &[u8]) -> String {
    const DIGITS: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for &b in bytes {
        out.push(char::from(DIGITS[usize::from(b >> 4)]));
        out.push(char::from(DIGITS[usize::from(b & 0x0f)]));
    }
    out
}

/// Lowercase hex SHA-256 digest of `bytes`.
#[must_use]
pub fn sha256_hex(bytes: &[u8]) -> String {
    hex_lower(&Sha256::digest(bytes))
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

/// Constant-time byte-slice equality (folds length difference without early return).
#[must_use]
pub fn constant_time_eq_bytes(left: &[u8], right: &[u8]) -> bool {
    let mut diff = left.len() ^ right.len();
    for index in 0..left.len().max(right.len()) {
        let a = left.get(index).copied().unwrap_or(0);
        let b = right.get(index).copied().unwrap_or(0);
        diff |= usize::from(a ^ b);
    }
    diff == 0
}

/// Constant-time string equality for secrets, HMAC signatures, and Bearer tokens.
#[must_use]
pub fn constant_time_eq(left: &str, right: &str) -> bool {
    constant_time_eq_bytes(left.as_bytes(), right.as_bytes())
}

/// Parse an HTTP `Authorization` header value using the `Bearer` scheme (case-insensitive).
///
/// Returns `Some(token)` when the scheme is `Bearer` (including `Some("")` for a void
/// `Bearer` header so strict callers can distinguish an invalid empty credential from
/// another auth scheme like `Basic`), and `None` when the scheme is not `Bearer`.
#[must_use]
pub fn parse_bearer_scheme(authorization: &str) -> Option<&str> {
    let value = authorization.trim();
    match value.split_once(char::is_whitespace) {
        Some((scheme, token)) if scheme.eq_ignore_ascii_case("bearer") => Some(token.trim()),
        None if value.eq_ignore_ascii_case("bearer") => Some(""),
        _ => None,
    }
}

/// Parse a non-empty Bearer token from an HTTP `Authorization` header value.
#[must_use]
pub fn parse_bearer_token(authorization: &str) -> Option<&str> {
    parse_bearer_scheme(authorization).filter(|token| !token.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_matches_standard_vectors() {
        assert_eq!(
            sha256_hex(b""),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn hmac_sha256_matches_rfc4231_vector() {
        assert_eq!(
            hmac_sha256_hex("Jefe", "what do ya want for nothing?"),
            "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"
        );
    }

    #[test]
    fn constant_time_equality_handles_mismatched_lengths() {
        assert!(constant_time_eq("secret-token", "secret-token"));
        assert!(!constant_time_eq("secret-token", "secret-tokeN"));
        assert!(!constant_time_eq("short", "shorter"));
        assert!(!constant_time_eq("", "a"));
    }

    #[test]
    fn bearer_parsing_handles_case_whitespace_and_other_schemes() {
        assert_eq!(parse_bearer_scheme("Bearer abc123"), Some("abc123"));
        assert_eq!(parse_bearer_scheme("  bearer   abc123  "), Some("abc123"));
        assert_eq!(parse_bearer_scheme("Bearer "), Some(""));
        assert_eq!(parse_bearer_scheme("Basic dXNlcjpwYXNz"), None);
        assert_eq!(parse_bearer_token("Bearer abc123"), Some("abc123"));
        assert_eq!(parse_bearer_token("Bearer "), None);
        assert_eq!(parse_bearer_token("Basic dXNlcjpwYXNz"), None);
    }
}
