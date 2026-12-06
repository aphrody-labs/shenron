// SPDX-License-Identifier: Apache-2.0
import "server-only";

const MAX_PIXELS = 64_000_000;

function readUint16BE(b: Uint8Array, offset: number): number {
  return ((b[offset] ?? 0) << 8) | (b[offset + 1] ?? 0);
}

function readUint16LE(b: Uint8Array, offset: number): number {
  return (b[offset] ?? 0) | ((b[offset + 1] ?? 0) << 8);
}

function readUint24LE(b: Uint8Array, offset: number): number {
  return (b[offset] ?? 0) | ((b[offset + 1] ?? 0) << 8) | ((b[offset + 2] ?? 0) << 16);
}

function readUint32BE(b: Uint8Array, offset: number): number {
  return (
    (((b[offset] ?? 0) << 24) |
      ((b[offset + 1] ?? 0) << 16) |
      ((b[offset + 2] ?? 0) << 8) |
      (b[offset + 3] ?? 0)) >>>
    0
  );
}

function readUint32LE(b: Uint8Array, offset: number): number {
  return (
    ((b[offset] ?? 0) |
      ((b[offset + 1] ?? 0) << 8) |
      ((b[offset + 2] ?? 0) << 16) |
      ((b[offset + 3] ?? 0) << 24)) >>>
    0
  );
}

function parsePngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 45) return null;
  if (
    bytes[12] !== 0x49 ||
    bytes[13] !== 0x48 ||
    bytes[14] !== 0x44 ||
    bytes[15] !== 0x52
  ) {
    return null;
  }
  const width = readUint32BE(bytes, 16);
  const height = readUint32BE(bytes, 20);
  // Walk chunks to verify the PNG contains at least one IDAT chunk and a complete IEND chunk.
  let offset = 8;
  let hasIdat = false;
  let hasIend = false;
  while (offset + 12 <= bytes.length) {
    const chunkLen = readUint32BE(bytes, offset);
    const type = String.fromCharCode(
      bytes[offset + 4]!,
      bytes[offset + 5]!,
      bytes[offset + 6]!,
      bytes[offset + 7]!,
    );
    const next = offset + 12 + chunkLen;
    if (next > bytes.length) return null;
    if (type === "IDAT") hasIdat = true;
    if (type === "IEND") {
      hasIend = true;
      break;
    }
    offset = next;
  }
  if (!hasIdat || !hasIend) return null;
  return { width, height };
}

function parseGifDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 14) return null;
  if (bytes[bytes.length - 1] !== 0x3b) return null;
  return { width: readUint16LE(bytes, 6), height: readUint16LE(bytes, 8) };
}

function parseJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  let offset = 2;
  let dims: { width: number; height: number } | null = null;
  let hasSos = false;
  while (offset + 2 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) break;
    const marker = bytes[offset++]!;
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
    if (marker === 0xd9) break;
    if (offset + 2 > bytes.length) return null;
    const len = readUint16BE(bytes, offset);
    if (len < 2 || offset + len > bytes.length) return null;
    if (marker === 0xda) {
      hasSos = true;
      break;
    }
    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isSof) {
      if (len < 7 || offset + 7 > bytes.length) return null;
      dims = {
        height: readUint16BE(bytes, offset + 3),
        width: readUint16BE(bytes, offset + 5),
      };
    }
    offset += len;
  }
  return dims && hasSos ? dims : null;
}

function parseWebpDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 30) return null;
  const riffSize = readUint32LE(bytes, 4);
  if (riffSize + 8 > bytes.length) return null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const fourcc = String.fromCharCode(
      bytes[offset]!,
      bytes[offset + 1]!,
      bytes[offset + 2]!,
      bytes[offset + 3]!,
    );
    const chunkSize = readUint32LE(bytes, offset + 4);
    const payload = offset + 8;
    if (payload + chunkSize > bytes.length) return null;
    if (fourcc === "VP8 " && payload + 10 <= bytes.length) {
      if (bytes[payload + 3] === 0x9d && bytes[payload + 4] === 0x01 && bytes[payload + 5] === 0x2a) {
        return {
          width: readUint16LE(bytes, payload + 6) & 0x3fff,
          height: readUint16LE(bytes, payload + 8) & 0x3fff,
        };
      }
      return null;
    }
    if (fourcc === "VP8L" && payload + 5 <= bytes.length) {
      if (bytes[payload] !== 0x2f) return null;
      const bits = readUint32LE(bytes, payload + 1);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
    if (fourcc === "VP8X" && payload + 10 <= bytes.length) {
      return {
        width: readUint24LE(bytes, payload + 4) + 1,
        height: readUint24LE(bytes, payload + 7) + 1,
      };
    }
    offset = payload + chunkSize + (chunkSize % 2);
  }
  return null;
}

/**
 * Pure-JS image header verification & dimension extraction (PNG, JPEG, WebP, GIF).
 * Runs identically in Cloudflare Workers, Bun, and Node.js without native `sharp`.
 */
export async function verifyAdminImage(
  bytes: Uint8Array,
): Promise<{ width: number; height: number }> {
  let dims: { width: number; height: number } | null = null;
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    dims = parsePngDimensions(bytes);
  } else if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    dims = parseGifDimensions(bytes);
  } else if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    dims = parseJpegDimensions(bytes);
  } else if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    dims = parseWebpDimensions(bytes);
  }
  if (
    !dims ||
    !Number.isFinite(dims.width) ||
    !Number.isFinite(dims.height) ||
    dims.width <= 0 ||
    dims.height <= 0 ||
    dims.width * dims.height > MAX_PIXELS
  ) {
    throw new Error("Missing or invalid image dimensions");
  }
  return dims;
}
