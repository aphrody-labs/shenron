// SPDX-License-Identifier: Apache-2.0
// Pure view helpers of the IA cockpit. They hold no React so `bun test` covers them directly;
// UnifiedIaCockpit.tsx and NativeAiPanel.tsx stay thin renderers on top of them.

export const IA_COCKPIT_TABS = ["overview", "training", "canon", "corpus", "agents"] as const;
export type IaCockpitTab = (typeof IA_COCKPIT_TABS)[number];

/** `?tab=` is user-controlled: anything unknown falls back instead of rendering an empty cockpit. */
export function parseCockpitTab(
  value: string | null | undefined,
  fallback: IaCockpitTab = "overview",
): IaCockpitTab {
  return (IA_COCKPIT_TABS as readonly string[]).includes(value ?? "")
    ? (value as IaCockpitTab)
    : fallback;
}

export type CockpitFailureKind = "unauthenticated" | "forbidden" | "server" | "network";

export interface CockpitFailure {
  kind: CockpitFailureKind;
  /** HTTP status of the answer; null when no answer arrived. */
  status: number | null;
  /** Cause reported by the server or the runtime, shown as is; null when there is none. */
  detail: string | null;
}

/** Translator of the `admin.iaCockpit` namespace (`useTranslations("admin.iaCockpit")`). */
export type CockpitTranslate = (key: string, values?: Record<string, string | number>) => string;

/** Turns a non-2xx admin API answer into a state the page can render without guessing from text. */
export function describeHttpFailure(status: number, serverMessage?: string | null): CockpitFailure {
  const detail = serverMessage?.trim() || null;
  // The API reports missing sessions as 401 and non-admin accounts as 403.
  if (status === 401) return { kind: "unauthenticated", status, detail: null };
  if (status === 403) return { kind: "forbidden", status, detail };
  return { kind: "server", status, detail };
}

/** A non-2xx answer thrown by a reader, so its caller keeps the structured failure. */
export class CockpitFailureError extends Error {
  constructor(readonly failure: CockpitFailure) {
    super(failure.detail ?? `HTTP ${failure.status}`);
    this.name = "CockpitFailureError";
  }
}

/** The failure carried by a thrown value: a rejected answer keeps its status, anything else is the network. */
export function failureOf(error: unknown): CockpitFailure {
  if (error instanceof CockpitFailureError) return error.failure;
  return {
    kind: "network",
    status: null,
    detail: error instanceof Error ? error.message : String(error),
  };
}

/** Readable text of a failure in the reader's language. */
export function cockpitFailureText(t: CockpitTranslate, failure: CockpitFailure): string {
  switch (failure.kind) {
    case "unauthenticated":
      return t("httpFailures.sessionExpired");
    case "forbidden":
      return failure.detail ?? t("httpFailures.forbidden");
    case "network":
      return failure.detail ?? "";
    case "server":
      return t("httpFailures.http", {
        status: failure.status ?? 0,
        detail: failure.detail ?? t("httpFailures.unreadable"),
      });
  }
}

export interface ExcerptSegment {
  text: string;
  marked: boolean;
}

/**
 * Splits an excerpt on its `<mark>` highlights. Every other character, including any other tag,
 * stays literal text: OCR output is untrusted and must never reach `dangerouslySetInnerHTML`.
 */
export function splitMarkedExcerpt(excerpt: string): ExcerptSegment[] {
  const segments: ExcerptSegment[] = [];
  let marked = false;
  for (const part of excerpt.split(/(<mark>|<\/mark>)/i)) {
    if (/^<mark>$/i.test(part)) marked = true;
    else if (/^<\/mark>$/i.test(part)) marked = false;
    else if (part) segments.push({ text: part, marked });
  }
  return segments;
}

export const OCR_PROBE_MAX_BYTES = 6_000_000;
export const OCR_PROBE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

/** Why a planche cannot be sent to the OCR probe: `admin.iaCockpit.ocrProbeErrors.<key>`. */
export type OcrProbeRejection =
  | { key: "unsupportedFormat"; values: Record<string, never> }
  | { key: "tooLarge"; values: { size: string; max: number } };

/** Returns the reason the planche cannot be sent to the OCR probe, else null. */
export function ocrProbeFileError(file: { size: number; type: string }): OcrProbeRejection | null {
  if (!(OCR_PROBE_TYPES as readonly string[]).includes(file.type)) {
    return { key: "unsupportedFormat", values: {} };
  }
  if (file.size > OCR_PROBE_MAX_BYTES) {
    return {
      key: "tooLarge",
      values: { size: (file.size / 1_000_000).toFixed(1), max: OCR_PROBE_MAX_BYTES / 1_000_000 },
    };
  }
  return null;
}

/** Base64 without one string concatenation per byte (a 6 MB planche froze the tab). */
export function bytesToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}

export interface LocalRagHit {
  title?: string;
  snippet?: string;
}

/** Passage list handed to the local model; numbering matches the `[n]` citations it must emit. */
export function formatRagContext(hits: readonly LocalRagHit[]): string {
  return hits
    .map((hit, index) => `[${index + 1}] ${hit.title ?? "Sans titre"} — ${hit.snippet ?? ""}`)
    .join("\n");
}
