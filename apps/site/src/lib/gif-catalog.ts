// SPDX-License-Identifier: Apache-2.0
import "server-only";
import {
  GIF_CATALOG_INDEX_URL,
  GIF_INDEX_URL,
  gifPage,
  gifQuery,
  parseGifIndex,
  type GifIndex,
} from "./gif-catalog-contract";
import { noRedirectFetch } from "./no-redirect-fetch";

const GIF_INDEX_MAX_BYTES = 256 * 1024;
const CDN_MANIFEST_PREFIXES = [
  "_migration/manifests/publication-060903ac2850564646dfa3e9/",
  "_migration/manifests/",
] as const;

interface R2ObjectLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  json?<T>(): Promise<T>;
}

interface R2BucketLike {
  get(key: string): Promise<R2ObjectLike | null>;
}

async function readGifIndexFromR2(): Promise<GifIndex | null> {
  let bucket: R2BucketLike | undefined;
  try {
    const cf = (await import("cloudflare:workers")) as { env?: { CDN?: R2BucketLike } };
    bucket = cf.env?.CDN;
  } catch {
    return null;
  }
  if (!bucket) return null;

  const candidatePaths = [new URL(GIF_CATALOG_INDEX_URL).pathname, new URL(GIF_INDEX_URL).pathname];
  for (const publicPath of candidatePaths) {
    const cleanPath = publicPath.startsWith("/") ? publicPath : `/${publicPath}`;
    const directKey = cleanPath.slice(1);
    try {
      const direct = await bucket.get(directKey);
      if (direct) {
        const buf = await direct.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= GIF_INDEX_MAX_BYTES) {
          return parseGifIndex(JSON.parse(new TextDecoder().decode(buf)));
        }
      }
    } catch {
      // Fall through to manifest lookup.
    }

    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cleanPath));
      const shard = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 2);
      for (const prefix of CDN_MANIFEST_PREFIXES) {
        const manifestObj = await bucket.get(`${prefix}${shard}.json`);
        if (!manifestObj) continue;
        const entries = manifestObj.json
          ? await manifestObj.json<Record<string, { sha256?: string }>>()
          : (JSON.parse(new TextDecoder().decode(await manifestObj.arrayBuffer())) as Record<
              string,
              { sha256?: string }
            >);
        const entry = entries[cleanPath];
        if (!entry?.sha256 || !/^[a-f0-9]{64}$/.test(entry.sha256)) continue;
        const blobObj = await bucket.get(`_objects/${entry.sha256}`);
        if (!blobObj) continue;
        const buf = await blobObj.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= GIF_INDEX_MAX_BYTES) {
          return parseGifIndex(JSON.parse(new TextDecoder().decode(buf)));
        }
      }
    } catch {
      // Try next candidate path.
    }
  }
  return null;
}

/** Reads one bounded public projection, never the source video or the full frame corpus. */
export async function readGifIndex() {
  // On Cloudflare Workers, read from the bound R2 bucket directly to avoid same-zone
  // Worker-to-Worker fetch failures (Error 1042) against cdn.dragonballfr.com.
  const fromR2 = await readGifIndexFromR2();
  if (fromR2) return fromR2;

  const options: RequestInit = {
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  };
  let response = await noRedirectFetch(GIF_CATALOG_INDEX_URL, options);
  if (response.status === 404) {
    await response.body?.cancel();
    response = await noRedirectFetch(GIF_INDEX_URL, options);
  }
  if (response.status === 404) {
    await response.body?.cancel();
    return null;
  }
  if (
    !response.ok ||
    !response.body ||
    !/^application\/json(?:;|$)/i.test(response.headers.get("content-type") ?? "")
  ) {
    await response.body?.cancel();
    throw new Error("GIF catalogue unavailable");
  }
  const maximum = GIF_INDEX_MAX_BYTES;
  const declared = response.headers.get("content-length");
  if (
    declared !== null &&
    (!Number.isSafeInteger(Number(declared)) || Number(declared) < 1 || Number(declared) > maximum)
  ) {
    await response.body.cancel();
    throw new Error("GIF index exceeds budget");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maximum || chunks.length >= 4096) throw new Error("GIF index exceeds budget");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  if (declared !== null && !response.headers.has("content-encoding") && Number(declared) !== length)
    throw new Error("GIF index size differs");
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return parseGifIndex(JSON.parse(new TextDecoder().decode(bytes)));
}

export async function readGifCatalog(
  input: { page?: unknown; q?: unknown; revision?: unknown } = {},
) {
  const query = gifQuery(input);
  return gifPage(await readGifIndex(), query);
}

/** Exact downloads inspect the bounded index, independently of search pagination. */
export async function readGifByKey(key: string, revision?: string | null) {
  const query = gifQuery({ revision });
  const index = await readGifIndex();
  if (index && query.revision && index.revision !== query.revision)
    throw new Error("GIF revision changed");
  return index?.items.find((item) => item.key === key) ?? null;
}
