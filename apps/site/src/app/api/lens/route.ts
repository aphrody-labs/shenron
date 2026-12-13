// SPDX-License-Identifier: Apache-2.0
/**
 * POST /api/lens — Dragon Ball Google Lens reverse-search endpoint.
 *
 * Accepts either `multipart/form-data` (image upload + crop + client signature) or
 * `application/json` (`{ src, imageBase64, mime, crop, clientSignature, hint }`).
 * Runs Tier 0 perceptual hash/color matching, Tier 1 Vision + OCR fusion, and
 * Tier 1 sequential PostgreSQL/RAG search across anime frames, manga panels,
 * databooks, cards, characters, and gallery assets.
 */

import { PUBLIC_ASSET_CORS } from "@aphrody/shenron-ui/toriyama-svg/render";
import { MAX_ADMIN_IMAGE_BYTES, sniffAdminImage } from "@/lib/admin-image-upload";
import { verifyAdminImage } from "@/lib/admin-image-verify";
import { findIndexedSignatureByUrl, matchPerceptualIndex } from "@/lib/lens-frames";
import {
  bytesToBase64,
  computeSignatureFromRgba,
  decodeImageBytesPureTs,
  normalizeCropBox,
  parseClientSignature,
  resolveLensSourceUrl,
} from "@/lib/lens-hash";
import { runLensMultiSourceSearch, summarizeLensCounts } from "@/lib/lens-search";
import type { LensClientSignature, LensCropBox, LensResponse } from "@/lib/lens-types";
import { analyzeImageWithVisionAndOcr } from "@/lib/lens-vision";

export const dynamic = "force-dynamic";

const MAX_LENS_UPLOAD_BYTES = Math.max(MAX_ADMIN_IMAGE_BYTES, 12 * 1024 * 1024);
const MAX_VISION_INLINE_BYTES = 4_500_000;
const MAX_REMOTE_REDIRECTS = 2;
const REMOTE_FETCH_TIMEOUT_MS = 10_000;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

interface ParsedLensInput {
  fileBytes: Uint8Array | null;
  rawSrc: string | null;
  crop: LensCropBox | null;
  clientSignature: LensClientSignature | null;
  hint: string | null;
  savedGalleryUrl: string | null;
}

function tryJsonParse(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function decodeBase64ToBytes(raw: string): Uint8Array | null {
  const cleaned = raw.trim().replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "");
  if (!cleaned || cleaned.length > MAX_LENS_UPLOAD_BYTES * 1.4) return null;
  try {
    const bin = atob(cleaned);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function readStreamWithLimit(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array | null> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function fetchApprovedImageBytes(
  approvedUrl: string,
): Promise<{ ok: true; bytes: Uint8Array; finalUrl: string } | { ok: false; error: string }> {
  let currentUrl = approvedUrl;
  for (let hop = 0; hop <= MAX_REMOTE_REDIRECTS; hop++) {
    let response: Response;
    try {
      response = await fetch(currentUrl, {
        redirect: "manual",
        headers: { accept: "image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5" },
        signal: AbortSignal.timeout(REMOTE_FETCH_TIMEOUT_MS),
      });
    } catch {
      return { ok: false, error: "remote_fetch_failed" };
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || hop === MAX_REMOTE_REDIRECTS) {
        return { ok: false, error: "remote_redirect_rejected" };
      }
      let nextCandidate: string;
      try {
        nextCandidate = new URL(location, currentUrl).toString();
      } catch {
        return { ok: false, error: "disallowed_source_url" };
      }
      const nextApproved = resolveLensSourceUrl(nextCandidate);
      if (!nextApproved) return { ok: false, error: "disallowed_source_url" };
      currentUrl = nextApproved;
      continue;
    }

    if (!response.ok || !response.body) {
      return { ok: false, error: `remote_http_${response.status}` };
    }

    const lenHeader = Number(response.headers.get("content-length"));
    if (Number.isFinite(lenHeader) && lenHeader > MAX_LENS_UPLOAD_BYTES) {
      return { ok: false, error: "image_too_large" };
    }

    const bytes = await readStreamWithLimit(response.body, MAX_LENS_UPLOAD_BYTES);
    if (!bytes) return { ok: false, error: "image_too_large" };
    return { ok: true, bytes, finalUrl: currentUrl };
  }
  return { ok: false, error: "remote_fetch_failed" };
}

async function parseLensRequest(
  request: Request,
): Promise<{ ok: true; input: ParsedLensInput } | { ok: false; status: number; error: string }> {
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return { ok: false, status: 400, error: "invalid_multipart_body" };
    }
    const entry = form.get("file");
    let fileBytes: Uint8Array | null = null;
    if (entry && typeof entry !== "string") {
      if (entry.size > MAX_LENS_UPLOAD_BYTES) {
        return { ok: false, status: 413, error: "image_too_large" };
      }
      fileBytes = new Uint8Array(await entry.arrayBuffer());
    } else {
      const b64 = form.get("imageBase64");
      if (typeof b64 === "string" && b64.trim()) {
        fileBytes = decodeBase64ToBytes(b64);
      }
    }

    const rawSrc =
      typeof form.get("src") === "string" ? String(form.get("src")).trim() || null : null;
    const crop = normalizeCropBox(tryJsonParse(form.get("crop")) as Partial<LensCropBox> | null);
    const clientSignature = parseClientSignature(tryJsonParse(form.get("clientSignature")));
    const hintVal = form.get("hint");
    const hint =
      typeof hintVal === "string" && hintVal.trim() ? hintVal.trim().slice(0, 160) : null;
    const savedRaw = form.get("savedGalleryUrl");
    const savedGalleryUrl = typeof savedRaw === "string" ? resolveLensSourceUrl(savedRaw) : null;

    return {
      ok: true,
      input: { fileBytes, rawSrc, crop, clientSignature, hint, savedGalleryUrl },
    };
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return { ok: false, status: 400, error: "invalid_json_body" };
  }

  if (!body || typeof body !== "object") {
    return { ok: false, status: 400, error: "invalid_json_body" };
  }

  const fileBytes =
    typeof body.imageBase64 === "string" && body.imageBase64.trim()
      ? decodeBase64ToBytes(body.imageBase64)
      : null;

  return {
    ok: true,
    input: {
      fileBytes,
      rawSrc: typeof body.src === "string" && body.src.trim() ? body.src.trim() : null,
      crop: normalizeCropBox(tryJsonParse(body.crop) as Partial<LensCropBox> | null),
      clientSignature: parseClientSignature(tryJsonParse(body.clientSignature)),
      hint:
        typeof body.hint === "string" && body.hint.trim() ? body.hint.trim().slice(0, 160) : null,
      savedGalleryUrl:
        typeof body.savedGalleryUrl === "string"
          ? resolveLensSourceUrl(body.savedGalleryUrl)
          : null,
    },
  };
}

function errorJson(status: number, error: string): Response {
  return Response.json(
    { ok: false, error },
    { status, headers: { ...PUBLIC_ASSET_CORS, "cache-control": "no-store" } },
  );
}

export async function POST(request: Request): Promise<Response> {
  const tStart = performance.now();
  const announced = Number(request.headers.get("content-length"));
  if (Number.isFinite(announced) && announced > MAX_LENS_UPLOAD_BYTES * 1.45) {
    return errorJson(413, "image_too_large");
  }

  const parsed = await parseLensRequest(request);
  if (!parsed.ok) return errorJson(parsed.status, parsed.error);
  const { input } = parsed;

  let resolvedSrc: string | null = null;
  let bytes: Uint8Array | null = input.fileBytes;

  if (input.rawSrc) {
    resolvedSrc = resolveLensSourceUrl(input.rawSrc);
    if (!resolvedSrc) {
      return errorJson(400, "disallowed_source_url");
    }
    if (!bytes) {
      const fetched = await fetchApprovedImageBytes(resolvedSrc);
      if (!fetched.ok) {
        return errorJson(fetched.error === "disallowed_source_url" ? 400 : 502, fetched.error);
      }
      bytes = fetched.bytes;
      resolvedSrc = fetched.finalUrl;
    }
  }

  if (!bytes && !input.clientSignature && !input.hint) {
    return errorJson(400, "image_or_src_required");
  }

  let mime: string | null = null;
  let width: number | null = input.clientSignature?.width ?? null;
  let height: number | null = input.clientSignature?.height ?? null;

  if (bytes) {
    const sniffed = sniffAdminImage(bytes);
    if (!sniffed) {
      return errorJson(400, "unsupported_image_format");
    }
    mime = sniffed.type;
    try {
      const dims = await verifyAdminImage(bytes);
      width = dims.width;
      height = dims.height;
    } catch {
      return errorJson(400, "corrupt_image_payload");
    }
  }

  // Tier 0: Perceptual signature + frame catalog matching
  const t0 = performance.now();
  let effectiveSignature =
    resolvedSrc && !input.crop ? findIndexedSignatureByUrl(resolvedSrc) : null;
  if (!effectiveSignature && bytes) {
    const decoded = await decodeImageBytesPureTs(bytes);
    if (decoded) {
      effectiveSignature = computeSignatureFromRgba(
        decoded.rgba,
        decoded.width,
        decoded.height,
        input.crop,
      );
      if (!width) width = decoded.width;
      if (!height) height = decoded.height;
    }
  }
  if (!effectiveSignature) {
    effectiveSignature = input.clientSignature;
  }
  const perceptualMatches = matchPerceptualIndex(effectiveSignature, 10);
  const perceptualMs = Math.round(performance.now() - t0);

  // Tier 1 Vision + OCR fusion (gemma4-12b mmproj / Shenron OCR sidecar with graceful offline fallback)
  const tVision = performance.now();
  const visionBytes =
    bytes && bytes.byteLength <= MAX_VISION_INLINE_BYTES ? bytesToBase64(bytes) : null;
  const vision = await analyzeImageWithVisionAndOcr({
    imageBase64: visionBytes,
    mime,
    hint: input.hint,
    srcUrl: resolvedSrc,
  });
  const visionMs = Math.round(performance.now() - tVision);

  // Tier 1 DB + Hybrid RAG sequential search
  const tDb = performance.now();
  const dbOutput = await runLensMultiSourceSearch({
    vision,
    perceptualMatches,
    hint: input.hint,
    limitPerSource: 6,
  });
  const dbMs = Math.round(performance.now() - tDb);

  const payload: LensResponse = {
    ok: true,
    query: {
      src: resolvedSrc,
      crop: input.crop,
      width,
      height,
      mime,
      signature: effectiveSignature,
      savedGalleryUrl: input.savedGalleryUrl,
    },
    vision,
    matches: dbOutput.matches,
    counts: summarizeLensCounts(dbOutput.matches),
    timingsMs: {
      total: Math.round(performance.now() - tStart),
      perceptual: perceptualMs,
      vision: visionMs,
      db: dbMs,
    },
    degradedReason: dbOutput.degradedReason,
  };

  return Response.json(payload, {
    status: 200,
    headers: { ...PUBLIC_ASSET_CORS, "cache-control": "no-store" },
  });
}
