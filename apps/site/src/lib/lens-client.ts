// SPDX-License-Identifier: Apache-2.0
"use client";
/**
 * Browser-only `<canvas>` perceptual feature & crop extraction helpers for `/lens`.
 * Extracts normalized `dHash`, `aHash`, dominant color, hue, luma, contrast,
 * saturation, and optional cropped WebP/PNG blob cleanly before posting to `/api/lens`.
 */

import { computeSignatureFromRgba, normalizeCropBox } from "@/lib/lens-hash";
import type { LensClientSignature, LensCropBox } from "@/lib/lens-types";

export interface ClientImageExtraction {
  signature: LensClientSignature;
  width: number;
  height: number;
  croppedBlob: Blob | null;
}

async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.addEventListener("load", () => resolve(img), { once: true });
    img.addEventListener("error", () => reject(new Error("image_load_failed")), { once: true });
    img.src = src;
  });
}

function drawCroppedToCanvas(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  crop: LensCropBox | null,
): { canvas: HTMLCanvasElement; sx: number; sy: number; sw: number; sh: number } | null {
  const norm = normalizeCropBox(crop);
  const sx = norm ? Math.floor(norm.x * srcW) : 0;
  const sy = norm ? Math.floor(norm.y * srcH) : 0;
  const sw = norm ? Math.max(8, Math.round(norm.w * srcW)) : srcW;
  const sh = norm ? Math.max(8, Math.round(norm.h * srcH)) : srcH;

  // Cap offscreen extraction canvas at 1024px longest edge to keep memory & upload fast.
  const maxEdge = 1024;
  const scale = Math.max(sw, sh) > maxEdge ? maxEdge / Math.max(sw, sh) : 1;
  const dstW = Math.max(16, Math.round(sw * scale));
  const dstH = Math.max(16, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, dstW, dstH);
  return { canvas, sx, sy, sw, sh };
}

export async function extractClientImageFeatures(input: {
  file?: File | Blob | null;
  srcUrl?: string | null;
  crop?: LensCropBox | null;
  exportCroppedBlob?: boolean;
}): Promise<ClientImageExtraction | null> {
  if (typeof window === "undefined" || typeof document === "undefined") return null;

  let source: CanvasImageSource | null = null;
  let bitmap: ImageBitmap | null = null;
  let width = 0;
  let height = 0;

  try {
    if (input.file) {
      bitmap = await createImageBitmap(input.file);
      source = bitmap;
      width = bitmap.width;
      height = bitmap.height;
    } else if (input.srcUrl) {
      const img = await loadImageElement(input.srcUrl);
      source = img;
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
    }
    if (!source || width <= 0 || height <= 0) return null;

    const drawn = drawCroppedToCanvas(source, width, height, input.crop ?? null);
    if (!drawn) return null;

    const ctx = drawn.canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    // Reading pixels from cross-origin un-CORS'd images throws SecurityError; handle gracefully.
    const imageData = ctx.getImageData(0, 0, drawn.canvas.width, drawn.canvas.height);
    const signature = computeSignatureFromRgba(
      new Uint8Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength),
      drawn.canvas.width,
      drawn.canvas.height,
    );
    signature.width = drawn.sw;
    signature.height = drawn.sh;

    let croppedBlob: Blob | null = null;
    if (input.exportCroppedBlob) {
      croppedBlob = await new Promise<Blob | null>((resolve) => {
        drawn.canvas.toBlob((b) => resolve(b), "image/webp", 0.88);
      });
    }

    return {
      signature,
      width,
      height,
      croppedBlob,
    };
  } catch {
    return null;
  } finally {
    if (bitmap) bitmap.close();
  }
}
