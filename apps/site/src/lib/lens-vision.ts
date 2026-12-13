// SPDX-License-Identifier: Apache-2.0
/**
 * Tier 1 multimodal Vision + OCR extraction engine for Dragon Ball Google Lens.
 *
 * Calls configured multimodal endpoints in priority order:
 * 1. OpenAI-compatible Vision `/chat/completions` (`gemma4-12b` `mmproj` / `llama-server`)
 * 2. Shenron AI HTTP sidecar (`/api/v1/shenron/vision/structured` + `/api/v1/shenron/ocr`)
 * 3. Graceful offline fallback using filename/hint/URL tokens without throwing
 */

import { env } from "@/lib/env";
import type { LensMatchKind, LensVisionInsights } from "@/lib/lens-types";

const VISION_TIMEOUT_MS = 18_000;
const OCR_TIMEOUT_MS = 10_000;
const VALID_MEDIA_KINDS = new Set<LensMatchKind>([
  "anime",
  "manga",
  "databook",
  "card",
  "character",
  "gallery",
]);

const LENS_VISION_PROMPT = [
  "You analyze a Dragon Ball image (anime frame, manga panel, databook scan, or official card).",
  "Respond with ONLY valid JSON matching this exact schema:",
  "{",
  '  "bubblesJa": string[],',
  '  "bubblesFr": string[],',
  '  "detectedText": string[],',
  '  "characters": string[],',
  '  "transformations": string[],',
  '  "techniques": string[],',
  '  "sagaOrArc": string | null,',
  '  "mediaKindHint": "anime" | "manga" | "databook" | "card" | "character" | "gallery" | null,',
  '  "sceneDescription": string,',
  '  "searchQueries": string[],',
  '  "confidence": number',
  "}",
  "Transcribe speech bubbles faithfully in Japanese (`bubblesJa`) and/or French (`bubblesFr`).",
  "Keep `searchQueries` short (2-6 queries tuned for full-text manga/databook/episode search).",
].join("\n");

export interface VisionBackendConfig {
  chatBaseUrl: string | null;
  chatModel: string;
  chatApiKey: string | null;
  aiHttpUrl: string | null;
  aiHttpToken: string | null;
}

function readOptionalEnv(name: string): string | null {
  try {
    const val = process.env[name]?.trim();
    return val ? val : null;
  } catch {
    return null;
  }
}

export function resolveVisionBackendConfig(): VisionBackendConfig {
  const chatBaseUrl =
    env.SHENRON_LLAMA_URL ??
    readOptionalEnv("SHENRON_LLAMA_URL") ??
    readOptionalEnv("APHRODY_AI_CHAT_BASE_URL") ??
    readOptionalEnv("SHENRON_AI_CHAT_BASE_URL") ??
    null;

  const chatModel =
    env.SHENRON_LLAMA_MODEL ??
    readOptionalEnv("SHENRON_LLAMA_MODEL") ??
    readOptionalEnv("APHRODY_AI_CHAT_MODEL") ??
    readOptionalEnv("SHENRON_VISION_MODEL") ??
    "gemma4-12b";

  const chatApiKey =
    env.SHENRON_LLAMA_API_KEY ??
    readOptionalEnv("SHENRON_LLAMA_API_KEY") ??
    readOptionalEnv("APHRODY_AI_CHAT_API_KEY") ??
    readOptionalEnv("SHENRON_AI_CHAT_API_KEY") ??
    null;

  const aiHttpUrl =
    readOptionalEnv("SHENRON_AI_HTTP_URL") ??
    env.SHENRON_API_URL ??
    readOptionalEnv("SHENRON_API_URL") ??
    null;

  const aiHttpToken =
    readOptionalEnv("SHENRON_AI_HTTP_TOKEN") ??
    env.SHENRON_ADMIN_TOKEN ??
    readOptionalEnv("SHENRON_ADMIN_TOKEN") ??
    null;

  return {
    chatBaseUrl: chatBaseUrl ? chatBaseUrl.replace(/\/+$/, "") : null,
    chatModel,
    chatApiKey,
    aiHttpUrl: aiHttpUrl ? aiHttpUrl.replace(/\/+$/, "") : null,
    aiHttpToken,
  };
}

function cleanStringArray(value: unknown, max = 12): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim().replace(/\s+/g, " ");
    if (!trimmed || trimmed.length > 240) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= max) break;
  }
  return out;
}

function extractJsonBlock(text: string): Record<string, unknown> | null {
  const cleaned = text.trim();
  if (!cleaned) return null;
  try {
    const direct = JSON.parse(cleaned);
    if (direct && typeof direct === "object" && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Fall through to fenced/braced slice
  }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

export function buildSearchQueries(parts: {
  bubblesJa: string[];
  bubblesFr: string[];
  detectedText: string[];
  characters: string[];
  transformations: string[];
  techniques: string[];
  sagaOrArc: string | null;
  hint?: string | null;
  explicitQueries?: string[];
}): string[] {
  const raw: string[] = [];
  if (parts.explicitQueries) raw.push(...parts.explicitQueries);
  for (const bubble of parts.bubblesFr.slice(0, 3)) raw.push(bubble);
  for (const bubble of parts.bubblesJa.slice(0, 3)) raw.push(bubble);
  for (const text of parts.detectedText.slice(0, 2)) raw.push(text);
  for (const charName of parts.characters.slice(0, 3)) {
    raw.push(charName);
    if (parts.transformations[0]) {
      raw.push(`${charName} ${parts.transformations[0]}`);
    }
    if (parts.techniques[0]) {
      raw.push(`${charName} ${parts.techniques[0]}`);
    }
  }
  for (const tech of parts.techniques.slice(0, 2)) raw.push(tech);
  if (parts.sagaOrArc) raw.push(parts.sagaOrArc);
  if (parts.hint) raw.push(parts.hint.trim());

  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const norm = item.trim().replace(/\s+/g, " ");
    if (norm.length < 2 || norm.length > 120) continue;
    const key = norm.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(norm);
    if (out.length >= 8) break;
  }
  return out;
}

export function parseVisionInsightsPayload(
  rawText: string,
  meta: { engine: string; model: string | null; ocrFallbackLines?: string[]; hint?: string | null },
): LensVisionInsights | null {
  const parsed = extractJsonBlock(rawText);
  if (!parsed) return null;

  const bubblesJa = cleanStringArray(parsed.bubblesJa, 10);
  const bubblesFr = cleanStringArray(parsed.bubblesFr, 10);
  const detectedText = cleanStringArray(
    [
      ...(Array.isArray(parsed.detectedText) ? parsed.detectedText : []),
      ...(meta.ocrFallbackLines ?? []),
    ],
    12,
  );
  const characters = cleanStringArray(parsed.characters, 8);
  const transformations = cleanStringArray(parsed.transformations, 6);
  const techniques = cleanStringArray(parsed.techniques, 6);
  const sagaOrArc =
    typeof parsed.sagaOrArc === "string" && parsed.sagaOrArc.trim()
      ? parsed.sagaOrArc.trim()
      : null;
  const mediaRaw = typeof parsed.mediaKindHint === "string" ? parsed.mediaKindHint.trim() : "";
  const mediaKindHint = VALID_MEDIA_KINDS.has(mediaRaw as LensMatchKind)
    ? (mediaRaw as LensMatchKind)
    : null;
  const sceneDescription =
    typeof parsed.sceneDescription === "string" ? parsed.sceneDescription.trim() : "";
  const explicitQueries = cleanStringArray(parsed.searchQueries, 6);
  const rawConf = Number(parsed.confidence);
  const confidence = Number.isFinite(rawConf)
    ? Math.max(0, Math.min(1, rawConf > 1 ? rawConf / 100 : rawConf))
    : 0.78;

  const searchQueries = buildSearchQueries({
    bubblesJa,
    bubblesFr,
    detectedText,
    characters,
    transformations,
    techniques,
    sagaOrArc,
    hint: meta.hint,
    explicitQueries,
  });

  return {
    status: "ok",
    engine: meta.engine,
    model: meta.model,
    bubblesJa,
    bubblesFr,
    detectedText,
    characters,
    transformations,
    techniques,
    sagaOrArc,
    mediaKindHint,
    sceneDescription,
    searchQueries,
    confidence: Number(confidence.toFixed(2)),
  };
}

export function extractOfflineFallbackInsights(input: {
  hint?: string | null;
  srcUrl?: string | null;
  ocrLines?: string[];
}): LensVisionInsights {
  const urlTokens: string[] = [];
  if (input.srcUrl) {
    try {
      const url = new URL(input.srcUrl);
      const segments = url.pathname
        .split(/[/_.-]+/)
        .map((s) => s.trim())
        .filter(
          (s) =>
            s.length >= 3 &&
            !/^[0-9a-f]{8,}$/i.test(s) &&
            ![
              "assets",
              "ext",
              "wiki",
              "frame",
              "webp",
              "png",
              "jpg",
              "jpeg",
              "api",
              "manga",
              "chapter",
              "pages",
              "format",
            ].includes(s.toLowerCase()),
        );
      for (const token of segments.slice(0, 4)) {
        urlTokens.push(token);
      }
    } catch {
      // Ignore invalid URL strings cleanly
    }
  }

  const ocrLines = cleanStringArray(input.ocrLines ?? [], 10);
  const hasJa = /[\u3040-\u30ff\u4e00-\u9faf]/;
  const bubblesJa = ocrLines.filter((line) => hasJa.test(line));
  const bubblesFr = ocrLines.filter((line) => !hasJa.test(line));

  const searchQueries = buildSearchQueries({
    bubblesJa,
    bubblesFr,
    detectedText: ocrLines,
    characters: [],
    transformations: [],
    techniques: [],
    sagaOrArc: null,
    hint: input.hint ?? (urlTokens.length > 0 ? urlTokens.join(" ") : null),
  });

  return {
    status: ocrLines.length > 0 ? "partial" : "offline",
    engine: ocrLines.length > 0 ? "shenron-ocr-only" : "offline-fallback",
    model: null,
    bubblesJa,
    bubblesFr,
    detectedText: ocrLines,
    characters: [],
    transformations: [],
    techniques: [],
    sagaOrArc: null,
    mediaKindHint: null,
    sceneDescription: "",
    searchQueries,
    confidence: ocrLines.length > 0 ? 0.45 : 0,
  };
}

async function callOpenAiCompatibleVision(
  cfg: VisionBackendConfig,
  imageBase64: string,
  mime: string,
  hint?: string | null,
): Promise<LensVisionInsights | null> {
  if (!cfg.chatBaseUrl) return null;
  const endpoint = cfg.chatBaseUrl.endsWith("/v1")
    ? `${cfg.chatBaseUrl}/chat/completions`
    : `${cfg.chatBaseUrl}/v1/chat/completions`;

  const headers: Record<string, string> = { "content-type": "application/json" };
  if (cfg.chatApiKey) headers.authorization = `Bearer ${cfg.chatApiKey}`;

  const prompt = hint
    ? `${LENS_VISION_PROMPT}\nUser context hint: ${hint.slice(0, 200)}`
    : LENS_VISION_PROMPT;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: cfg.chatModel,
        temperature: 0.1,
        max_tokens: 700,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: { url: `data:${mime};base64,${imageBase64}` },
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(VISION_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    return parseVisionInsightsPayload(content, {
      engine: "openai-vision",
      model: data.model ?? cfg.chatModel,
      hint,
    });
  } catch {
    return null;
  }
}

async function callShenronOcrSidecar(
  cfg: VisionBackendConfig,
  imageBase64: string,
): Promise<string[]> {
  if (!cfg.aiHttpUrl || !cfg.aiHttpToken) return [];
  try {
    const res = await fetch(`${cfg.aiHttpUrl}/api/v1/shenron/ocr`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${cfg.aiHttpToken}`,
      },
      body: JSON.stringify({
        imageBase64,
        engine: "ppocr-v5-mobile",
        language: "auto",
      }),
      signal: AbortSignal.timeout(OCR_TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      text?: string;
      lines?: Array<{ text?: string } | string>;
    };
    const lines: string[] = [];
    if (Array.isArray(data.lines)) {
      for (const l of data.lines) {
        if (typeof l === "string" && l.trim()) lines.push(l.trim());
        else if (l && typeof l === "object" && typeof l.text === "string" && l.text.trim()) {
          lines.push(l.text.trim());
        }
      }
    }
    if (lines.length === 0 && typeof data.text === "string" && data.text.trim()) {
      lines.push(
        ...data.text
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
      );
    }
    return lines;
  } catch {
    return [];
  }
}

async function callShenronVisionStructuredSidecar(
  cfg: VisionBackendConfig,
  imageBase64: string,
  mime: string,
  hint?: string | null,
  ocrFallbackLines: string[] = [],
): Promise<LensVisionInsights | null> {
  if (!cfg.aiHttpUrl || !cfg.aiHttpToken) return null;
  try {
    const res = await fetch(`${cfg.aiHttpUrl}/api/v1/shenron/vision/structured`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${cfg.aiHttpToken}`,
      },
      body: JSON.stringify({
        imageBase64,
        mime,
        model: cfg.chatModel,
        prompt: hint
          ? `${LENS_VISION_PROMPT}\nUser context hint: ${hint.slice(0, 200)}`
          : LENS_VISION_PROMPT,
      }),
      signal: AbortSignal.timeout(VISION_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const rawBody = (await res.json()) as {
      output?: unknown;
      data?: unknown;
      text?: string;
      model?: string;
    };
    const candidateText =
      typeof rawBody.text === "string"
        ? rawBody.text
        : JSON.stringify(rawBody.output ?? rawBody.data ?? rawBody);
    return parseVisionInsightsPayload(candidateText, {
      engine: "shenron-vision-structured",
      model: rawBody.model ?? cfg.chatModel,
      ocrFallbackLines,
      hint,
    });
  } catch {
    return null;
  }
}

export async function analyzeImageWithVisionAndOcr(input: {
  imageBase64: string | null;
  mime: string | null;
  hint?: string | null;
  srcUrl?: string | null;
}): Promise<LensVisionInsights> {
  if (!input.imageBase64 || !input.mime) {
    return extractOfflineFallbackInsights({
      hint: input.hint,
      srcUrl: input.srcUrl,
    });
  }

  const cfg = resolveVisionBackendConfig();

  // 1. Run multimodal LLM Vision (e.g., gemma4-12b mmproj) + optional sidecar OCR in parallel.
  const [openAiVision, ocrLines] = await Promise.all([
    callOpenAiCompatibleVision(cfg, input.imageBase64, input.mime, input.hint),
    callShenronOcrSidecar(cfg, input.imageBase64),
  ]);

  if (openAiVision) {
    if (ocrLines.length > 0) {
      openAiVision.detectedText = cleanStringArray([...openAiVision.detectedText, ...ocrLines], 12);
      openAiVision.searchQueries = buildSearchQueries({
        bubblesJa: openAiVision.bubblesJa,
        bubblesFr: openAiVision.bubblesFr,
        detectedText: openAiVision.detectedText,
        characters: openAiVision.characters,
        transformations: openAiVision.transformations,
        techniques: openAiVision.techniques,
        sagaOrArc: openAiVision.sagaOrArc,
        hint: input.hint,
        explicitQueries: openAiVision.searchQueries,
      });
    }
    return openAiVision;
  }

  // 2. Fallback to Rust/Shenron AI HTTP structured vision if configured.
  const sidecarVision = await callShenronVisionStructuredSidecar(
    cfg,
    input.imageBase64,
    input.mime,
    input.hint,
    ocrLines,
  );
  if (sidecarVision) return sidecarVision;

  // 3. Graceful degraded offline fallback (uses OCR lines if sidecar returned any, or URL/hint tokens).
  return extractOfflineFallbackInsights({
    hint: input.hint,
    srcUrl: input.srcUrl,
    ocrLines,
  });
}
