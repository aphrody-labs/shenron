"use client";

/**
 * Compression automatique côté navigateur avant envoi :
 * si une image dépasse ~1,2 Mo ou 2 200 px de côté, on la redimensionne et
 * on la réencode en WebP (sauf GIF animés) pour garantir un chargement rapide
 * sans imposer de limite bloquante à l'éditeur.
 */
const MAX_DIMENSION = 2200;
const COMPRESS_THRESHOLD_BYTES = 1_200_000;
const TARGET_MAX_BYTES = 2_500_000;

export async function compressImageForUpload(file: File): Promise<File> {
  if (typeof window === "undefined" || typeof document === "undefined") return file;
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;

  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const needsResize = width > MAX_DIMENSION || height > MAX_DIMENSION;
    const needsCompress = file.size > COMPRESS_THRESHOLD_BYTES;

    if (!needsResize && !needsCompress) {
      bitmap.close();
      return file;
    }

    const scale = needsResize ? Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height) : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const encode = (mime: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));

    let blob = await encode("image/webp", 0.85);
    if (blob && blob.size > TARGET_MAX_BYTES) {
      const tighter = await encode("image/webp", 0.72);
      if (tighter && tighter.size < blob.size) blob = tighter;
    }
    if (!blob || blob.type !== "image/webp") {
      blob = await encode("image/jpeg", 0.85);
    }
    if (!blob || (!needsResize && blob.size >= file.size)) {
      return file;
    }

    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.${ext}`, { type: blob.type });
  } catch {
    return file;
  }
}
