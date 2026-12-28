// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Unified 2026 Multi-Provider AI Client for Shenron RAG, Manga translation, and Studio.
//!
//! Supports:
//! - OpenAI & OpenAI-compatible servers (`SHENRON_AI_CHAT_BASE_URL`, Ollama, llama.cpp, vLLM)
//! - Google Gemini (`GEMINI_API_KEY`, `generativelanguage.googleapis.com/v1beta`)
//! - Anthropic Messages API (`ANTHROPIC_API_KEY`)

use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::{
    dragonball::{EnvLookup, Persona, resolve_chat_with},
    error::{RagError, Result},
    hybrid::HybridSearchResponse,
};

/// Provider flavor supported by [`AiClient`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum AiProvider {
    /// Any OpenAI `/v1/chat/completions` endpoint (local llama.cpp, Ollama, vLLM, OpenAI).
    OpenAiCompatible,
    /// Google Gemini REST API (`generateContent`).
    Gemini,
    /// Anthropic Messages API (`/v1/messages`).
    Anthropic,
}

/// Resolved AI endpoint configuration.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiConfig {
    /// Upstream provider kind.
    pub provider: AiProvider,
    /// Endpoint URL.
    pub endpoint: String,
    /// Target model identifier.
    pub model: String,
    /// Optional API key (never serialized to logs).
    #[serde(skip_serializing)]
    pub api_key: Option<String>,
    /// Optional Cloudflare Access service client id (`CF-Access-Client-Id`, never serialized).
    #[serde(skip_serializing, default)]
    pub cf_access_id: Option<String>,
    /// Optional Cloudflare Access service client secret (`CF-Access-Client-Secret`, never serialized).
    #[serde(skip_serializing, default)]
    pub cf_access_secret: Option<String>,
    /// Request timeout in seconds.
    pub timeout_secs: u64,
}

impl AiConfig {
    /// Auto-resolve the best available provider from environment variables:
    /// 1. `SHENRON_AI_CHAT_BASE_URL` / `SHENRON_LOCAL_MODEL_URL` (local OpenAI-compatible)
    /// 2. `GEMINI_API_KEY` (Google Gemini)
    /// 3. `OPENAI_API_KEY` (OpenAI)
    /// 4. `ANTHROPIC_API_KEY` (Anthropic)
    #[must_use]
    pub fn resolve_with(env: EnvLookup<'_>) -> Option<Self> {
        let cf = crate::ai_env::CfAccessHeaders::resolve_with(&|k| env(k));
        let cf_id = cf.as_ref().map(|c| c.client_id.clone());
        let cf_secret = cf.map(|c| c.client_secret);
        if let Some(chat) = resolve_chat_with(env) {
            let api_key = env("SHENRON_AI_CHAT_API_KEY")
                .or_else(|| env("OPENAI_API_KEY"))
                .filter(|v| !v.trim().is_empty());
            return Some(Self {
                provider: AiProvider::OpenAiCompatible,
                endpoint: chat.url,
                model: chat.model.unwrap_or_else(|| "shenron-chat".to_owned()),
                api_key,
                cf_access_id: cf_id,
                cf_access_secret: cf_secret,
                timeout_secs: 60,
            });
        }
        if let Some(key) = env("GEMINI_API_KEY").filter(|v| !v.trim().is_empty()) {
            let model = env("SHENRON_GEMINI_MODEL")
                .filter(|v| !v.trim().is_empty())
                .unwrap_or_else(|| "gemini-2.5-flash".to_owned());
            return Some(Self {
                provider: AiProvider::Gemini,
                endpoint: format!(
                    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
                ),
                model,
                api_key: Some(key),
                cf_access_id: cf_id,
                cf_access_secret: cf_secret,
                timeout_secs: 60,
            });
        }
        if let Some(key) = env("OPENAI_API_KEY").filter(|v| !v.trim().is_empty()) {
            let model = env("OPENAI_MODEL")
                .filter(|v| !v.trim().is_empty())
                .unwrap_or_else(|| "gpt-4.1-mini".to_owned());
            return Some(Self {
                provider: AiProvider::OpenAiCompatible,
                endpoint: "https://api.openai.com/v1/chat/completions".to_owned(),
                model,
                api_key: Some(key),
                cf_access_id: cf_id,
                cf_access_secret: cf_secret,
                timeout_secs: 60,
            });
        }
        if let Some(key) = env("ANTHROPIC_API_KEY").filter(|v| !v.trim().is_empty()) {
            let model = env("ANTHROPIC_MODEL")
                .filter(|v| !v.trim().is_empty())
                .unwrap_or_else(|| "claude-sonnet-4-5".to_owned());
            return Some(Self {
                provider: AiProvider::Anthropic,
                endpoint: "https://api.anthropic.com/v1/messages".to_owned(),
                model,
                api_key: Some(key),
                cf_access_id: cf_id,
                cf_access_secret: cf_secret,
                timeout_secs: 60,
            });
        }
        None
    }
}

/// One chat turn message.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiMessage {
    /// Role (`"system"`, `"user"`, `"assistant"`).
    pub role: String,
    /// Text body.
    pub content: String,
}

/// Completion request parameters.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiRequest {
    /// System prompt.
    pub system: String,
    /// User prompt.
    pub prompt: String,
    /// Sampling temperature.
    pub temperature: f32,
    /// Maximum output tokens.
    pub max_tokens: u32,
}

/// Completion response with provenance & latency.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiResponse {
    /// Generated text.
    pub text: String,
    /// Provider that answered.
    pub provider: AiProvider,
    /// Model name used.
    pub model: String,
    /// End-to-end completion latency in milliseconds.
    pub elapsed_ms: u64,
}

/// Unified async AI completion client.
#[derive(Clone)]
pub struct AiClient {
    config: AiConfig,
    http: reqwest::Client,
}

impl AiClient {
    /// Build a client from an explicit [`AiConfig`].
    pub fn new(config: AiConfig) -> Result<Self> {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(config.timeout_secs.max(5)))
            .build()?;
        Ok(Self { config, http })
    }

    /// Access the active configuration.
    #[must_use]
    pub const fn config(&self) -> &AiConfig {
        &self.config
    }

    /// Execute a completion against the configured provider.
    pub async fn complete(&self, request: &AiRequest) -> Result<AiResponse> {
        let started = Instant::now();
        let text = match self.config.provider {
            AiProvider::OpenAiCompatible => self.complete_openai(request).await?,
            AiProvider::Gemini => self.complete_gemini(request).await?,
            AiProvider::Anthropic => self.complete_anthropic(request).await?,
        };
        Ok(AiResponse {
            text,
            provider: self.config.provider,
            model: self.config.model.clone(),
            elapsed_ms: started.elapsed().as_millis() as u64,
        })
    }

    /// Synthesize a citation-grounded answer (`[1]`, `[2]`) from a [`HybridSearchResponse`].
    pub async fn answer_grounded(
        &self,
        persona: &Persona,
        question: &str,
        retrieval: &HybridSearchResponse,
    ) -> Result<AiResponse> {
        let context = retrieval.to_grounded_context(6_000);
        let prompt = format!(
            "Passages documentaires vérifiés :\n\n{context}\n\nQuestion : {question}\n\n\
             Réponds en citant rigoureusement les sources [n] sans inventer de fait absent."
        );
        self.complete(&AiRequest {
            system: persona.system_prompt.clone(),
            prompt,
            temperature: 0.2,
            max_tokens: 1024,
        })
        .await
    }

    async fn complete_openai(&self, request: &AiRequest) -> Result<String> {
        let cf = self
            .config
            .cf_access_id
            .as_ref()
            .zip(self.config.cf_access_secret.as_ref())
            .map(|(id, secret)| crate::ai_env::CfAccessHeaders {
                client_id: id.clone(),
                client_secret: secret.clone(),
            });
        let req = crate::ai_env::apply_ai_auth_headers(
            self.http.post(&self.config.endpoint),
            self.config.api_key.as_deref(),
            cf.as_ref(),
        );
        let mut body = json!({
            "model": self.config.model,
            "temperature": request.temperature,
            "max_tokens": request.max_tokens,
            "messages": [
                { "role": "system", "content": request.system },
                { "role": "user", "content": request.prompt },
            ]
        });
        if !self.config.endpoint.contains("api.openai.com")
            && let Some(obj) = body.as_object_mut()
        {
            obj.insert("chat_template_kwargs".to_owned(), json!({ "enable_thinking": false }));
        }
        let resp = req.json(&body).send().await?;
        if !resp.status().is_success() {
            let status = resp.status();
            let err = resp.text().await.unwrap_or_default();
            return Err(RagError::Other(format!("OpenAI-compatible HTTP {status}: {err}")));
        }
        let payload: Value = resp.json().await?;
        payload
            .pointer("/choices/0/message/content")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
            .ok_or_else(|| RagError::Other("empty OpenAI-compatible completion".to_owned()))
    }

    async fn complete_gemini(&self, request: &AiRequest) -> Result<String> {
        let key = self
            .config
            .api_key
            .as_deref()
            .ok_or_else(|| RagError::Other("GEMINI_API_KEY missing".to_owned()))?;
        let body = json!({
            "systemInstruction": { "parts": [{ "text": request.system }] },
            "contents": [{ "role": "user", "parts": [{ "text": request.prompt }] }],
            "generationConfig": {
                "temperature": request.temperature,
                "maxOutputTokens": request.max_tokens
            }
        });
        let resp = self
            .http
            .post(&self.config.endpoint)
            .header("x-goog-api-key", key)
            .json(&body)
            .send()
            .await?;
        if !resp.status().is_success() {
            let status = resp.status();
            let err = resp.text().await.unwrap_or_default();
            return Err(RagError::Other(format!("Gemini HTTP {status}: {err}")));
        }
        let payload: Value = resp.json().await?;
        payload
            .pointer("/candidates/0/content/parts/0/text")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
            .ok_or_else(|| RagError::Other("empty Gemini completion".to_owned()))
    }

    async fn complete_anthropic(&self, request: &AiRequest) -> Result<String> {
        let key = self
            .config
            .api_key
            .as_deref()
            .ok_or_else(|| RagError::Other("ANTHROPIC_API_KEY missing".to_owned()))?;
        let body = json!({
            "model": self.config.model,
            "max_tokens": request.max_tokens,
            "temperature": request.temperature,
            "system": request.system,
            "messages": [{ "role": "user", "content": request.prompt }]
        });
        let resp = self
            .http
            .post(&self.config.endpoint)
            .header("x-api-key", key)
            .header("anthropic-version", "2023-06-01")
            .json(&body)
            .send()
            .await?;
        if !resp.status().is_success() {
            let status = resp.status();
            let err = resp.text().await.unwrap_or_default();
            return Err(RagError::Other(format!("Anthropic HTTP {status}: {err}")));
        }
        let payload: Value = resp.json().await?;
        payload
            .pointer("/content/0/text")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
            .ok_or_else(|| RagError::Other("empty Anthropic completion".to_owned()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_gemini_when_local_chat_absent() {
        let env = |k: &str| match k {
            "GEMINI_API_KEY" => Some("test-key".to_owned()),
            _ => None,
        };
        let cfg = AiConfig::resolve_with(&env).expect("gemini resolved");
        assert_eq!(cfg.provider, AiProvider::Gemini);
        assert!(cfg.endpoint.contains("generativelanguage.googleapis.com"));
    }

    #[test]
    fn resolves_local_openai_before_cloud() {
        let env = |k: &str| match k {
            "SHENRON_AI_CHAT_BASE_URL" => Some("http://127.0.0.1:8799/v1".to_owned()),
            "SHENRON_AI_CHAT_MODEL" => Some("shenron-qwen3".to_owned()),
            "GEMINI_API_KEY" => Some("test-key".to_owned()),
            _ => None,
        };
        let cfg = AiConfig::resolve_with(&env).expect("local resolved");
        assert_eq!(cfg.provider, AiProvider::OpenAiCompatible);
        assert_eq!(cfg.model, "shenron-qwen3");
        assert_eq!(cfg.endpoint, "http://127.0.0.1:8799/v1/chat/completions");
    }
}
