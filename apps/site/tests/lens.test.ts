// SPDX-License-Identifier: Apache-2.0
process.env.SKIP_ENV_VALIDATION = "1";
process.env.DATABASE_URL ??= "postgres://localhost:5432/shenron_test";

import { afterEach, describe, expect, mock, test } from "bun:test";
import { deflateSync } from "node:zlib";
import { createElement } from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import messages from "../messages/fr.json";

mock.module("server-only", () => ({}));

import { LensCropOverlay } from "../src/components/lens/LensCropOverlay";
import { LensDropzone } from "../src/components/lens/LensDropzone";
import { LENS_FRAME_INDEX } from "../src/lib/lens-frame-index";
import { formatEpisodeTimecode, matchPerceptualIndex } from "../src/lib/lens-frames";
import {
  colorSignatureSimilarity,
  computeAHashFromRgba,
  computeDHashFromRgba,
  computeSignatureFromRgba,
  cropRgba,
  decodeBmpToRgba,
  decodePngToRgba,
  hammingDistanceHex,
  hashSimilarity,
  normalizeCropBox,
  resolveLensSourceUrl,
} from "../src/lib/lens-hash";
import {
  cosineSimilarity,
  formatSiteIndexModule,
  normalizeEmbeddingVector,
  parseCliArgs,
  resolveMediaUrlForIndex,
} from "../../../scripts/ops/lens-index-visuals";

const { analyzeImageWithVisionAndOcr, extractOfflineFallbackInsights, parseVisionInsightsPayload } =
  await import("../src/lib/lens-vision");
const { OPTIONS: lensOptions, POST: lensPost } = await import("../src/app/api/lens/route");
const { summarizeLensCounts } = await import("../src/lib/lens-search");

function makeGradientRgba(width: number, height: number, invert = false): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const v = Math.round(((x + y) / Math.max(1, width + height - 2)) * 255);
      const val = invert ? 255 - v : v;
      rgba[idx] = val;
      rgba[idx + 1] = Math.round(val * 0.7);
      rgba[idx + 2] = 255 - val;
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.byteLength; i++) {
    c ^= bytes[i] ?? 0;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.byteLength);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.byteLength, false);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  const crc = crc32(chunk.subarray(4, 8 + data.byteLength));
  view.setUint32(8 + data.byteLength, crc, false);
  return chunk;
}

function buildTestPngRgba(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, width, false);
  iv.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const dst = y * (1 + width * 4);
    raw[dst] = 0; // filter None
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), dst + 1);
  }
  const compressed = new Uint8Array(deflateSync(raw));
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const c1 = pngChunk("IHDR", ihdr);
  const c2 = pngChunk("IDAT", compressed);
  const c3 = pngChunk("IEND", new Uint8Array(0));
  const total = sig.byteLength + c1.byteLength + c2.byteLength + c3.byteLength;
  const out = new Uint8Array(total);
  let off = 0;
  for (const part of [sig, c1, c2, c3]) {
    out.set(part, off);
    off += part.byteLength;
  }
  return out;
}

function buildTestBmp24(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
): Uint8Array {
  const rowStride = Math.floor((width * 24 + 31) / 32) * 4;
  const dataSize = rowStride * height;
  const out = new Uint8Array(54 + dataSize);
  const view = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  view.setUint32(2, out.byteLength, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = 54 + y * rowStride + x * 3;
      out[p] = b;
      out[p + 1] = g;
      out[p + 2] = r;
    }
  }
  return out;
}

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("lens-hash pure-TS perceptual engine & SSRF guard", () => {
  test("computes stable 64-bit dHash, aHash and color signatures", () => {
    const imgA = makeGradientRgba(32, 32, false);
    const imgB = makeGradientRgba(64, 64, false);
    const imgInv = makeGradientRgba(32, 32, true);

    const sigA = computeSignatureFromRgba(imgA, 32, 32);
    const sigB = computeSignatureFromRgba(imgB, 64, 64);
    const sigInv = computeSignatureFromRgba(imgInv, 32, 32);

    expect(sigA.dHash).toMatch(/^[0-9a-f]{16}$/);
    expect(sigA.aHash).toMatch(/^[0-9a-f]{16}$/);
    expect(sigA.dominantHex).toMatch(/^#[0-9a-f]{6}$/);
    expect(hammingDistanceHex(sigA.dHash, sigB.dHash)).toBeLessThanOrEqual(4);
    expect(hashSimilarity(sigA.dHash, sigB.dHash)).toBeGreaterThan(0.92);
    expect(hammingDistanceHex(sigA.dHash, sigInv.dHash)).toBeGreaterThan(20);
    expect(colorSignatureSimilarity(sigA, sigB)).toBeGreaterThan(0.85);
  });

  test("decodes real PNG and BMP payloads without sharp and supports cropping", async () => {
    const rgba = makeGradientRgba(24, 24, false);
    const pngBytes = buildTestPngRgba(24, 24, rgba);
    const decodedPng = await decodePngToRgba(pngBytes);
    expect(decodedPng).not.toBeNull();
    expect(decodedPng?.width).toBe(24);
    expect(decodedPng?.height).toBe(24);
    expect(computeDHashFromRgba(decodedPng!.rgba, 24, 24)).toBe(computeDHashFromRgba(rgba, 24, 24));
    expect(computeAHashFromRgba(decodedPng!.rgba, 24, 24)).toBe(computeAHashFromRgba(rgba, 24, 24));

    const bmpBytes = buildTestBmp24(16, 16, 240, 120, 30);
    const decodedBmp = decodeBmpToRgba(bmpBytes);
    expect(decodedBmp).not.toBeNull();
    expect(decodedBmp?.rgba[0]).toBe(240);
    expect(decodedBmp?.rgba[1]).toBe(120);
    expect(decodedBmp?.rgba[2]).toBe(30);

    const norm = normalizeCropBox({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 });
    expect(norm).toEqual({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 });
    const cropped = cropRgba(rgba, 24, 24, norm);
    expect(cropped.width).toBe(12);
    expect(cropped.height).toBe(12);
  });

  test("enforces strict SSRF allowlist on ?src= URLs", () => {
    expect(
      resolveLensSourceUrl(
        "https://cdn.dragonballfr.com/assets/ext/db_episodes_frames/DBS/ep009/frame-00008.webp",
      ),
    ).toBe("https://cdn.dragonballfr.com/assets/ext/db_episodes_frames/DBS/ep009/frame-00008.webp");
    expect(resolveLensSourceUrl("/assets/wiki/characters/c1.png")).toBe(
      "https://dragonballfr.com/assets/wiki/characters/c1.png",
    );
    expect(resolveLensSourceUrl("/api/manga/chapter/1421/pages/12?format=image")).toBe(
      "https://dragonballfr.com/api/manga/chapter/1421/pages/12?format=image",
    );

    const blocked = [
      "http://127.0.0.1:8080/internal",
      "https://localhost/secret.png",
      "http://169.254.169.254/latest/meta-data/",
      "https://10.0.0.1/private.png",
      "https://[::1]/loopback.png",
      "https://user:pass@cdn.dragonballfr.com/a.png",
      "https://evil.example.org/tracker.png",
      "//evil.example.org/proto.png",
      "javascript:alert(1)",
      "file:///etc/passwd",
      "/assets/../../etc/passwd",
    ];
    for (const candidate of blocked) {
      expect(resolveLensSourceUrl(candidate)).toBeNull();
    }
  });
});

describe("lens-frames Tier 0 index matcher", () => {
  test("ships pre-hashed anime frames and ranks exact frame matches highest", () => {
    expect(LENS_FRAME_INDEX.frames.length).toBeGreaterThan(300);
    const target = LENS_FRAME_INDEX.frames.find((f) => f.p === "DBS/ep009/frame-00008.webp");
    expect(target).toBeDefined();
    expect(target?.dh).toMatch(/^[0-9a-f]{16}$/);
    expect(target?.ah).toMatch(/^[0-9a-f]{16}$/);

    const hits = matchPerceptualIndex({
      dHash: target!.dh!,
      aHash: target!.ah!,
      dominantHex: target!.d,
      hue: target!.h,
      luma: target!.l,
      contrast: target!.k,
      saturation: target!.sa,
    });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.kind).toBe("anime");
    expect(hits[0]?.score).toBeGreaterThanOrEqual(96);
    expect(hits[0]?.locator).toContain(formatEpisodeTimecode(target!.t));
    expect(hits[0]?.canonUrl).toContain("/wiki/canon?q=");
  });
});

describe("lens-vision Tier 1 parsing & offline resilience", () => {
  test("parses structured multimodal JSON with Japanese & French speech bubbles", () => {
    const raw = `\`\`\`json
    {
      "bubblesJa": ["オッス！オラ悟空！"],
      "bubblesFr": ["Salut ! Moi c'est Son Goku !"],
      "detectedText": ["Kamehameha"],
      "characters": ["Son Goku"],
      "transformations": ["Super Saiyan"],
      "techniques": ["Kamehameha"],
      "sagaOrArc": "Namek",
      "mediaKindHint": "manga",
      "sceneDescription": "Son Goku confronts Frieza on Namek.",
      "searchQueries": ["オッス！オラ悟空！", "Son Goku Super Saiyan"],
      "confidence": 0.93
    }
    \`\`\``;
    const parsed = parseVisionInsightsPayload(raw, {
      engine: "openai-vision",
      model: "gemma4-12b",
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.status).toBe("ok");
    expect(parsed?.bubblesJa).toEqual(["オッス！オラ悟空！"]);
    expect(parsed?.bubblesFr).toEqual(["Salut ! Moi c'est Son Goku !"]);
    expect(parsed?.characters).toEqual(["Son Goku"]);
    expect(parsed?.mediaKindHint).toBe("manga");
    expect(parsed?.confidence).toBe(0.93);
  });

  test("degrades cleanly offline and fuses mocked Vision/OCR endpoints when present", async () => {
    const fallback = extractOfflineFallbackInsights({
      srcUrl: "https://cdn.dragonballfr.com/assets/dbz/characters/gogeta.webp",
      hint: "Gogeta",
      ocrLines: ["ゴジータ"],
    });
    expect(fallback.status).toBe("partial");
    expect(fallback.bubblesJa).toEqual(["ゴジータ"]);
    expect(fallback.searchQueries).toContain("Gogeta");

    // Mock live multimodal Vision + OCR sidecar endpoints cleanly.
    const prevLlama = process.env.SHENRON_LLAMA_URL;
    const prevHttp = process.env.SHENRON_AI_HTTP_URL;
    const prevToken = process.env.SHENRON_AI_HTTP_TOKEN;
    process.env.SHENRON_LLAMA_URL = "https://vision.mock.local";
    process.env.SHENRON_AI_HTTP_URL = "https://ocr.mock.local";
    process.env.SHENRON_AI_HTTP_TOKEN = "test-token";

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/chat/completions")) {
        return Response.json({
          model: "gemma4-12b",
          choices: [
            {
              message: {
                content: JSON.stringify({
                  bubblesJa: ["かめはめ波!!"],
                  bubblesFr: ["Kamehameha !!"],
                  detectedText: [],
                  characters: ["Son Goku"],
                  transformations: ["Super Saiyan Blue"],
                  techniques: ["Kamehameha"],
                  sagaOrArc: "Resurrection F",
                  mediaKindHint: "anime",
                  sceneDescription: "Goku fires a blue beam.",
                  searchQueries: ["Son Goku Kamehameha"],
                  confidence: 0.94,
                }),
              },
            },
          ],
        });
      }
      if (url.includes("/api/v1/shenron/ocr")) {
        return Response.json({ lines: [{ text: "超サイヤ人ブルー" }] });
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    try {
      const fused = await analyzeImageWithVisionAndOcr({
        imageBase64: "AAAA",
        mime: "image/png",
        hint: "Goku",
        srcUrl: null,
      });
      expect(fused.status).toBe("ok");
      expect(fused.engine).toBe("openai-vision");
      expect(fused.bubblesJa).toEqual(["かめはめ波!!"]);
      expect(fused.detectedText).toContain("超サイヤ人ブルー");
      expect(fused.characters).toEqual(["Son Goku"]);
    } finally {
      if (prevLlama === undefined) delete process.env.SHENRON_LLAMA_URL;
      else process.env.SHENRON_LLAMA_URL = prevLlama;
      if (prevHttp === undefined) delete process.env.SHENRON_AI_HTTP_URL;
      else process.env.SHENRON_AI_HTTP_URL = prevHttp;
      if (prevToken === undefined) delete process.env.SHENRON_AI_HTTP_TOKEN;
      else process.env.SHENRON_AI_HTTP_TOKEN = prevToken;
    }
  });
});

describe("POST /api/lens endpoint", () => {
  test("OPTIONS returns CORS preflight 204", () => {
    const res = lensOptions();
    expect(res.status).toBe(204);
  });

  test("rejects SSRF URLs and invalid image formats cleanly", async () => {
    const ssrfRes = await lensPost(
      new Request("https://dragonballfr.com/api/lens", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ src: "http://127.0.0.1:8080/admin" }),
      }),
    );
    expect(ssrfRes.status).toBe(400);
    const ssrfJson = (await ssrfRes.json()) as { ok: boolean; error: string };
    expect(ssrfJson.ok).toBe(false);
    expect(ssrfJson.error).toBe("disallowed_source_url");

    const badForm = new FormData();
    badForm.set(
      "file",
      new File(["<html>not an image</html>"], "evil.html", { type: "text/html" }),
    );
    const badRes = await lensPost(
      new Request("https://dragonballfr.com/api/lens", {
        method: "POST",
        body: badForm,
      }),
    );
    expect(badRes.status).toBe(400);
    const badJson = (await badRes.json()) as { error: string };
    expect(badJson.error).toBe("unsupported_image_format");
  });

  test("processes real PNG upload with crop & hint into ranked response", async () => {
    const rgba = makeGradientRgba(16, 16, false);
    const pngBytes = buildTestPngRgba(16, 16, rgba);
    const form = new FormData();
    form.set("file", new File([pngBytes.slice()], "sample.png", { type: "image/png" }));
    form.set("crop", JSON.stringify({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 }));
    form.set("hint", "Goku");

    const res = await lensPost(
      new Request("https://dragonballfr.com/api/lens", {
        method: "POST",
        body: form,
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      ok: boolean;
      query: { width: number; height: number; mime: string; signature: { dHash: string } };
      vision: { status: string };
      matches: unknown[];
      counts: Record<string, number>;
      timingsMs: { total: number };
    };
    expect(data.ok).toBe(true);
    expect(data.query.width).toBe(16);
    expect(data.query.height).toBe(16);
    expect(data.query.mime).toBe("image/png");
    expect(data.query.signature.dHash).toMatch(/^[0-9a-f]{16}$/);
    expect(["ok", "partial", "offline"]).toContain(data.vision.status);
    expect(summarizeLensCounts([])).toEqual({
      anime: 0,
      manga: 0,
      databook: 0,
      card: 0,
      character: 0,
      gallery: 0,
    });
  });
});

describe("Tier 2 lens-index-visuals CLI helpers & UI rendering", () => {
  test("parses CLI options and normalizes visual embedding vectors", () => {
    const opts = parseCliArgs([
      "--source",
      "frames,manga",
      "--limit",
      "50",
      "--concurrency",
      "4",
      "--sync-site-index",
      "--dry-run",
    ]);
    expect(opts.sources.has("frames")).toBe(true);
    expect(opts.sources.has("manga")).toBe(true);
    expect(opts.limit).toBe(50);
    expect(opts.concurrency).toBe(4);
    expect(opts.syncSiteIndex).toBe(true);
    expect(opts.dryRun).toBe(true);

    const norm = normalizeEmbeddingVector([3, 4]);
    expect(cosineSimilarity(norm, [0.6, 0.8])).toBeCloseTo(1, 4);
    expect(resolveMediaUrlForIndex("./assets/wiki/databooks/a.jpg")).toBe(
      "https://cdn.dragonballfr.com/assets/wiki/databooks/a.jpg",
    );
    expect(
      formatSiteIndexModule({
        version: 1,
        generatedAt: "2026-12-13T00:00:00.000Z",
        frameBase: "https://cdn.dragonballfr.com/assets/ext/db_episodes_frames/",
        totals: { frames: 0, withPerceptualHash: 0, extraVisuals: 0 },
        frames: [],
        extraVisuals: [],
      }),
    ).toContain("LENS_FRAME_INDEX");
  });

  test("renders LensDropzone and LensCropOverlay cleanly with French i18n copy", () => {
    const htmlDrop = renderToStaticMarkup(
      jsx(NextIntlClientProvider, {
        locale: "fr",
        timeZone: "Europe/Paris",
        messages,
        children: createElement(LensDropzone, {
          urlInput: "",
          onUrlInputChange: () => {},
          hint: "",
          onHintChange: () => {},
          saveToGallery: false,
          onSaveToGalleryChange: () => {},
          loading: false,
          onFileSelect: () => {},
          onUrlSubmit: () => {},
          onSampleSelect: () => {},
        }),
      }),
    );
    expect(htmlDrop).toContain('capture="environment"');
    expect(htmlDrop).toContain(messages.lens.dropzoneTitle);
    expect(htmlDrop).toContain(messages.lens.samples.animeFrame);

    const htmlCrop = renderToStaticMarkup(
      jsx(NextIntlClientProvider, {
        locale: "fr",
        timeZone: "Europe/Paris",
        messages,
        children: createElement(LensCropOverlay, {
          previewUrl:
            "https://cdn.dragonballfr.com/assets/ext/db_episodes_frames/DBS/ep009/frame-00008.webp",
          approvedSrcUrl:
            "https://cdn.dragonballfr.com/assets/ext/db_episodes_frames/DBS/ep009/frame-00008.webp",
          crop: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 },
          onCropChange: () => {},
          onApplyCrop: () => {},
          loading: false,
        }),
      }),
    );
    expect(htmlCrop).toContain("/api/assets/crop?");
    expect(htmlCrop).toContain(messages.lens.cropAnalyzeBtn);
  });
});
