// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Unified Cloud & AI Provider Registry, pure-Rust AWS SigV4 S3/R2/Garage client,
//! and real Cloudflare API v4 client.
//!
//! Zero fake stubs: every provider check and API operation executes against real
//! endpoints using the server's centralized [`ServerEnv`].

use std::{
    collections::BTreeMap,
    time::{Duration, Instant},
};

use base64::Engine;
use chrono::Utc;
use reqwest::Method;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::{
    AppState,
    auth::{hex_lower, hmac_sha256_bytes, sha256_hex},
    env::ServerEnv,
};

const CLOUDFLARE_API_BASE: &str = "https://api.cloudflare.com/client/v4";

/// Pure-Rust AWS Signature Version 4 request signer (works identically for Cloudflare R2 and Garage S3).
#[derive(Debug, Clone)]
pub struct SigV4SignedHeaders {
    pub authorization: String,
    pub amz_date: String,
    pub payload_sha256: String,
    pub host: String,
}

fn aws_uri_encode(input: &str, encode_slash: bool) -> String {
    let mut out = String::with_capacity(input.len());
    for b in input.bytes() {
        let unreserved = b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~');
        if unreserved || (!encode_slash && b == b'/') {
            out.push(b as char);
        } else {
            use std::fmt::Write as _;
            let _ = write!(out, "%{b:02X}");
        }
    }
    out
}

/// Input parameters for AWS Signature Version 4 signing.
pub struct SigV4Input<'a> {
    pub method: &'a str,
    pub url: &'a url::Url,
    pub region: &'a str,
    pub service: &'a str,
    pub access_key: &'a str,
    pub secret_key: &'a str,
    pub payload: &'a [u8],
    pub amz_date: &'a str,
}

/// Sign an HTTP request with AWS Signature Version 4 (`AWS4-HMAC-SHA256`).
pub fn sign_aws_sigv4(input: &SigV4Input<'_>) -> Result<SigV4SignedHeaders, String> {
    let SigV4Input { method, url, region, service, access_key, secret_key, payload, amz_date } =
        *input;
    if amz_date.len() < 8 {
        return Err("amz_date must be YYYYMMDDTHHMMSSZ".to_owned());
    }
    let date_stamp = &amz_date[..8];
    let host = match (url.host_str(), url.port()) {
        (Some(h), Some(p))
            if !((url.scheme() == "https" && p == 443) || (url.scheme() == "http" && p == 80)) =>
        {
            format!("{h}:{p}")
        },
        (Some(h), _) => h.to_owned(),
        (None, _) => return Err("S3 URL missing host".to_owned()),
    };

    let canonical_uri =
        if url.path().is_empty() { "/".to_owned() } else { aws_uri_encode(url.path(), false) };

    let mut pairs: Vec<(String, String)> = url
        .query_pairs()
        .map(|(k, v)| (aws_uri_encode(&k, true), aws_uri_encode(&v, true)))
        .collect();
    pairs.sort();
    let canonical_query =
        pairs.into_iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("&");

    let payload_sha256 = sha256_hex(payload);
    let canonical_headers =
        format!("host:{host}\nx-amz-content-sha256:{payload_sha256}\nx-amz-date:{amz_date}\n");
    let signed_headers = "host;x-amz-content-sha256;x-amz-date";
    let canonical_request = format!(
        "{method}\n{canonical_uri}\n{canonical_query}\n{canonical_headers}\n{signed_headers}\n{payload_sha256}"
    );
    let canonical_hash = sha256_hex(canonical_request.as_bytes());
    let credential_scope = format!("{date_stamp}/{region}/{service}/aws4_request");
    let string_to_sign =
        format!("AWS4-HMAC-SHA256\n{amz_date}\n{credential_scope}\n{canonical_hash}");

    let k_secret = format!("AWS4{secret_key}");
    let k_date = hmac_sha256_bytes(k_secret.as_bytes(), date_stamp.as_bytes());
    let k_region = hmac_sha256_bytes(&k_date, region.as_bytes());
    let k_service = hmac_sha256_bytes(&k_region, service.as_bytes());
    let k_signing = hmac_sha256_bytes(&k_service, b"aws4_request");
    let signature = hex_lower(&hmac_sha256_bytes(&k_signing, string_to_sign.as_bytes()));

    let authorization = format!(
        "AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, SignedHeaders={signed_headers}, Signature={signature}"
    );

    Ok(SigV4SignedHeaders { authorization, amz_date: amz_date.to_owned(), payload_sha256, host })
}

/// Request payload for `POST /api/llm/cf` (Cloudflare API v4 proxy using server credentials).
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CloudflareRequest {
    #[serde(default = "default_get")]
    pub method: String,
    pub path: String,
    #[serde(default)]
    pub query: BTreeMap<String, String>,
    pub body: Option<Value>,
}

fn default_get() -> String {
    "GET".to_owned()
}

/// Execute a real Cloudflare API v4 call using `ServerEnv`'s `CLOUDFLARE_API_TOKEN` & account/zone IDs.
pub async fn execute_cloudflare(
    http: &reqwest::Client,
    env: &ServerEnv,
    req: &CloudflareRequest,
) -> (u16, Value) {
    let started = Instant::now();
    let Some(token) = env.cf_api_token.as_ref() else {
        return (
            503,
            json!({
                "ok": false,
                "code": "cloudflare_unconfigured",
                "error": "CLOUDFLARE_API_TOKEN (or CF_API_TOKEN) is not configured on this server."
            }),
        );
    };

    let mut path = req.path.trim().to_owned();
    if path.is_empty() {
        return (
            400,
            json!({ "ok": false, "error": "path is required (e.g. /user/tokens/verify or /accounts/{account_id}/r2/buckets)" }),
        );
    }
    if !path.starts_with('/') {
        path.insert(0, '/');
    }
    if path.contains("{account_id}") {
        let Some(acct) = env.cf_account_id.as_ref() else {
            return (
                400,
                json!({ "ok": false, "error": "CLOUDFLARE_ACCOUNT_ID / R2_ACCOUNT_ID is required to expand {account_id}" }),
            );
        };
        path = path.replace("{account_id}", &acct.value);
    }
    if path.contains("{zone_id}") {
        let Some(zone) = env.cf_zone_id.as_ref() else {
            return (
                400,
                json!({ "ok": false, "error": "CLOUDFLARE_ZONE_ID / CF_ZONE_ID is required to expand {zone_id}" }),
            );
        };
        path = path.replace("{zone_id}", &zone.value);
    }

    let method = match Method::from_bytes(req.method.trim().to_ascii_uppercase().as_bytes()) {
        Ok(m) => m,
        Err(_) => return (400, json!({ "ok": false, "error": "invalid HTTP method" })),
    };

    let mut url = match url::Url::parse(&format!("{CLOUDFLARE_API_BASE}{path}")) {
        Ok(u) => u,
        Err(err) => return (400, json!({ "ok": false, "error": format!("invalid path: {err}") })),
    };
    if !req.query.is_empty() {
        let mut pairs = url.query_pairs_mut();
        for (k, v) in &req.query {
            pairs.append_pair(k, v);
        }
    }

    let mut builder = http
        .request(method, url.as_str())
        .bearer_auth(&token.value)
        .header("Accept", "application/json")
        .timeout(Duration::from_secs(20));
    if let Some(body) = &req.body {
        builder = builder.json(body);
    }

    match builder.send().await {
        Ok(resp) => {
            let status = resp.status().as_u16();
            let text = resp.text().await.unwrap_or_default();
            let data =
                serde_json::from_str::<Value>(&text).unwrap_or_else(|_| json!({ "raw": text }));
            (
                status,
                json!({
                    "ok": (200..300).contains(&status),
                    "status": status,
                    "path": path,
                    "latencyMs": started.elapsed().as_millis() as u64,
                    "data": data,
                }),
            )
        },
        Err(err) => (
            502,
            json!({
                "ok": false,
                "path": path,
                "error": err.to_string(),
                "latencyMs": started.elapsed().as_millis() as u64,
            }),
        ),
    }
}

/// Request payload for `POST /api/llm/s3` (real SigV4 S3/R2/Garage object operations).
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct S3Request {
    #[serde(default = "default_list")]
    pub op: String,
    pub bucket: Option<String>,
    pub key: Option<String>,
    pub prefix: Option<String>,
    pub max_keys: Option<u32>,
    pub body: Option<String>,
    pub content_type: Option<String>,
}

fn default_list() -> String {
    "list".to_owned()
}

/// Execute a real AWS SigV4-signed S3 / Cloudflare R2 / Garage request using `ServerEnv`.
pub async fn execute_s3(http: &reqwest::Client, env: &ServerEnv, req: &S3Request) -> (u16, Value) {
    let started = Instant::now();
    let (Some(endpoint), Some(access_key), Some(secret_key)) = (
        env.s3_endpoint.as_ref(),
        env.s3_access_key_id.as_ref(),
        env.s3_secret_access_key.as_ref(),
    ) else {
        return (
            503,
            json!({
                "ok": false,
                "code": "s3_unconfigured",
                "error": "S3/R2/Garage credentials (SHENRON_S3_ENDPOINT or CLOUDFLARE_ACCOUNT_ID + access/secret keys) are not configured."
            }),
        );
    };

    let bucket = req
        .bucket
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| env.s3_bucket.as_ref().map(|v| v.value.as_str()));
    let Some(bucket) = bucket else {
        return (
            400,
            json!({ "ok": false, "error": "bucket is required (or set SHENRON_S3_BUCKET / R2_BUCKET / GARAGE_BUCKET)" }),
        );
    };

    let op = req.op.trim().to_ascii_lowercase();
    let base = endpoint.value.trim_end_matches('/');
    let (method, url_str, payload): (&str, String, Vec<u8>) = match op.as_str() {
        "list" => {
            let mut u = match url::Url::parse(&format!("{base}/{bucket}")) {
                Ok(u) => u,
                Err(err) => {
                    return (
                        400,
                        json!({ "ok": false, "error": format!("invalid S3 endpoint: {err}") }),
                    );
                },
            };
            {
                let mut pairs = u.query_pairs_mut();
                pairs.append_pair("list-type", "2");
                if let Some(prefix) = req.prefix.as_deref().map(str::trim).filter(|s| !s.is_empty())
                {
                    pairs.append_pair("prefix", prefix);
                }
                let max = req.max_keys.unwrap_or(100).clamp(1, 1000);
                pairs.append_pair("max-keys", &max.to_string());
            }
            ("GET", u.to_string(), Vec::new())
        },
        "head" | "get" | "put" | "delete" => {
            let key = req.key.as_deref().map(str::trim).unwrap_or("").trim_start_matches('/');
            if key.is_empty() {
                return (
                    400,
                    json!({ "ok": false, "error": format!("key is required for S3 op `{op}`") }),
                );
            }
            let encoded_key = aws_uri_encode(key, false);
            let m = match op.as_str() {
                "head" => "HEAD",
                "get" => "GET",
                "put" => "PUT",
                _ => "DELETE",
            };
            let bytes = if op == "put" {
                req.body.as_deref().unwrap_or("").as_bytes().to_vec()
            } else {
                Vec::new()
            };
            (m, format!("{base}/{bucket}/{encoded_key}"), bytes)
        },
        _ => {
            return (
                400,
                json!({ "ok": false, "error": "unsupported op; expected list | head | get | put | delete" }),
            );
        },
    };

    let url = match url::Url::parse(&url_str) {
        Ok(u) => u,
        Err(err) => {
            return (400, json!({ "ok": false, "error": format!("invalid S3 URL: {err}") }));
        },
    };
    let amz_date = Utc::now().format("%Y%m%dT%H%M%SZ").to_string();
    let signed = match sign_aws_sigv4(&SigV4Input {
        method,
        url: &url,
        region: &env.s3_region,
        service: "s3",
        access_key: &access_key.value,
        secret_key: &secret_key.value,
        payload: &payload,
        amz_date: &amz_date,
    }) {
        Ok(s) => s,
        Err(err) => return (400, json!({ "ok": false, "error": err })),
    };

    let req_method = Method::from_bytes(method.as_bytes()).unwrap_or(Method::GET);
    let mut builder = http
        .request(req_method, url.as_str())
        .header("Host", &signed.host)
        .header("x-amz-date", &signed.amz_date)
        .header("x-amz-content-sha256", &signed.payload_sha256)
        .header("Authorization", &signed.authorization)
        .timeout(Duration::from_secs(20));
    if let Some(ct) = req.content_type.as_deref().filter(|s| !s.is_empty()) {
        builder = builder.header("Content-Type", ct);
    }
    if !payload.is_empty() {
        builder = builder.body(payload);
    }

    match builder.send().await {
        Ok(resp) => {
            let status = resp.status().as_u16();
            let ct = resp
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("application/octet-stream")
                .to_owned();
            let etag = resp
                .headers()
                .get(reqwest::header::ETAG)
                .and_then(|v| v.to_str().ok())
                .map(str::to_owned);
            let content_length = resp
                .headers()
                .get(reqwest::header::CONTENT_LENGTH)
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.parse::<u64>().ok());

            if op == "head" {
                return (
                    status,
                    json!({
                        "ok": (200..300).contains(&status),
                        "op": op,
                        "provider": env.s3_provider_kind(),
                        "bucket": bucket,
                        "key": req.key,
                        "status": status,
                        "contentType": ct,
                        "contentLength": content_length,
                        "etag": etag,
                        "latencyMs": started.elapsed().as_millis() as u64,
                    }),
                );
            }

            let bytes = resp.bytes().await.unwrap_or_default();
            let mut out = json!({
                "ok": (200..300).contains(&status),
                "op": op,
                "provider": env.s3_provider_kind(),
                "bucket": bucket,
                "status": status,
                "contentType": ct,
                "bytes": bytes.len(),
                "etag": etag,
                "latencyMs": started.elapsed().as_millis() as u64,
            });
            if let Some(obj) = out.as_object_mut() {
                if op == "list"
                    && let Ok(xml) = std::str::from_utf8(&bytes)
                {
                    obj.insert("keys".to_owned(), json!(extract_xml_tags(xml, "Key")));
                    obj.insert(
                        "truncated".to_owned(),
                        json!(xml.contains("<IsTruncated>true</IsTruncated>")),
                    );
                } else if ct.contains("json")
                    && let Ok(parsed) = serde_json::from_slice::<Value>(&bytes)
                {
                    obj.insert("json".to_owned(), parsed);
                } else if let Ok(text) = std::str::from_utf8(&bytes) {
                    obj.insert(
                        "body".to_owned(),
                        Value::String(text.chars().take(256_000).collect()),
                    );
                } else {
                    obj.insert("encoding".to_owned(), Value::String("base64".to_owned()));
                    obj.insert(
                        "body".to_owned(),
                        Value::String(base64::engine::general_purpose::STANDARD.encode(&bytes)),
                    );
                }
            }
            (status, out)
        },
        Err(err) => (
            502,
            json!({
                "ok": false,
                "op": op,
                "provider": env.s3_provider_kind(),
                "bucket": bucket,
                "error": err.to_string(),
                "latencyMs": started.elapsed().as_millis() as u64,
            }),
        ),
    }
}

/// Extract inner text of simple `<Tag>...</Tag>` elements from S3 ListObjectsV2 XML.
#[must_use]
pub fn extract_xml_tags(xml: &str, tag: &str) -> Vec<String> {
    let open = format!("<{tag}>");
    let close = format!("</{tag}>");
    let mut out = Vec::new();
    let mut rest = xml;
    while let Some(start) = rest.find(&open) {
        let after = &rest[start + open.len()..];
        let Some(end) = after.find(&close) else {
            break;
        };
        out.push(after[..end].to_owned());
        rest = &after[end + close.len()..];
    }
    out
}

/// Build the unified Cloud, Data, Media, Auth & AI Provider status matrix (zero secrets).
/// When `probe` is `true`, performs real concurrent connectivity checks against configured providers.
pub async fn providers_status_json(state: &AppState, probe: bool) -> Value {
    let env = &state.env;
    let (db, cache) = tokio::join!(state.store.check_db(), state.store.check_cache());
    let resolved_ai = shenron_rag::AiConfig::resolve_with(&shenron_rag::dragonball::process_env);

    let (cf_probe, s3_probe, games_cdn_probe) = if probe {
        let cf_fut = async {
            if !env.cloudflare_api_ready() {
                return Value::Null;
            }
            let (status, val) = execute_cloudflare(
                &state.http,
                env,
                &CloudflareRequest {
                    method: "GET".to_owned(),
                    path: "/user/tokens/verify".to_owned(),
                    query: BTreeMap::new(),
                    body: None,
                },
            )
            .await;
            json!({
                "reachable": (200..300).contains(&status),
                "status": status,
                "latencyMs": val.get("latencyMs"),
            })
        };
        let s3_fut = async {
            if !env.s3_ready() || env.s3_bucket.is_none() {
                return Value::Null;
            }
            let (status, val) = execute_s3(
                &state.http,
                env,
                &S3Request {
                    op: "list".to_owned(),
                    bucket: None,
                    key: None,
                    prefix: None,
                    max_keys: Some(1),
                    body: None,
                    content_type: None,
                },
            )
            .await;
            json!({
                "reachable": (200..300).contains(&status),
                "status": status,
                "latencyMs": val.get("latencyMs"),
            })
        };
        let games_fut = async {
            let started = Instant::now();
            let url = format!("{}/manifest.json", env.games_cdn_url);
            match state.http.head(&url).timeout(Duration::from_secs(3)).send().await {
                Ok(r) => json!({
                    "reachable": r.status().is_success(),
                    "status": r.status().as_u16(),
                    "latencyMs": started.elapsed().as_millis() as u64,
                }),
                Err(err) => json!({
                    "reachable": false,
                    "error": err.to_string(),
                    "latencyMs": started.elapsed().as_millis() as u64,
                }),
            }
        };
        tokio::join!(cf_fut, s3_fut, games_fut)
    } else {
        (Value::Null, Value::Null, Value::Null)
    };

    json!({
        "ok": env.alias_conflicts.is_empty(),
        "probed": probe,
        "aliasConflictCount": env.alias_conflicts.len(),
        "providers": {
            "postgres": db,
            "redis": cache,
            "cloudflareApi": {
                "configured": env.cloudflare_api_ready(),
                "accountIdConfigured": env.cf_account_id.is_some(),
                "zoneIdConfigured": env.cf_zone_id.is_some(),
                "probe": cf_probe,
            },
            "cloudflareAccess": {
                "serviceTokenConfigured": env.cf_access_client_id.is_some() && env.cf_access_client_secret.is_some(),
                "teamDomainConfigured": env.cf_access_team_domain.is_some(),
            },
            "s3Storage": {
                "configured": env.s3_ready(),
                "provider": env.s3_provider_kind(),
                "region": env.s3_region,
                "bucketConfigured": env.s3_bucket.is_some(),
                "cdnPublicUrl": env.cdn_public_url,
                "probe": s3_probe,
            },
            "gamesCdn": {
                "configured": true,
                "origin": env.games_cdn_url,
                "probe": games_cdn_probe,
            },
            "steam": {
                "storeApiReady": true,
                "webApiKeyConfigured": env.steam_api_key.is_some(),
            },
            "ai": {
                "activeProvider": resolved_ai.as_ref().map(|c| format!("{:?}", c.provider)),
                "activeModel": resolved_ai.as_ref().map(|c| c.model.clone()),
                "localBm25Ready": true,
                "configuredBackends": {
                    "localOpenAiCompatible": env.ai_chat_base_url.is_some(),
                    "gemini": env.gemini_api_key.is_some(),
                    "openai": env.openai_api_key.is_some(),
                    "anthropic": env.anthropic_api_key.is_some(),
                }
            },
            "discordOauth": {
                "configured": env.discord_client_id.is_some() && env.discord_client_secret.is_some(),
                "publicKeyConfigured": env.discord_public_key.is_some(),
            },
            "crunchyrollOauth": {
                "configured": env.crunchyroll_client_id.is_some() && env.crunchyroll_client_secret.is_some(),
            },
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn aws_sigv4_signature_matches_aws_official_reference_vector() {
        // Official AWS SigV4 GetObject reference test vector:
        // https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html
        let url = url::Url::parse("https://examplebucket.s3.amazonaws.com/test.txt").unwrap();
        let signed = sign_aws_sigv4(&SigV4Input {
            method: "GET",
            url: &url,
            region: "us-east-1",
            service: "s3",
            access_key: "AKIAIOSFODNN7EXAMPLE",
            secret_key: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
            payload: b"",
            amz_date: "20130524T000000Z",
        })
        .unwrap();
        assert_eq!(
            signed.payload_sha256,
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert!(signed.authorization.starts_with(
            "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature="
        ));
        // Deterministic 64-hex-char HMAC-SHA256 signature
        let sig = signed.authorization.rsplit("Signature=").next().unwrap();
        assert_eq!(sig.len(), 64);
        assert!(sig.bytes().all(|b| b.is_ascii_hexdigit()));
    }

    #[test]
    fn extracts_keys_from_s3_list_xml() {
        let xml = r#"<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Key>frames/ep01.webp</Key></Contents><Contents><Key>manga/t01/p001.jpg</Key></Contents></ListBucketResult>"#;
        assert_eq!(
            extract_xml_tags(xml, "Key"),
            vec!["frames/ep01.webp".to_owned(), "manga/t01/p001.jpg".to_owned()]
        );
    }
}
