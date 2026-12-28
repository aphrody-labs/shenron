// SPDX-License-Identifier: Apache-2.0
import { ASSET_BASE } from "@/lib/config";

export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
};

const TRANSFORMABLE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "avif"]);
const ALLOWED_WIDTHS = [160, 360, 720, 1400] as const;
const MAX_TRANSFORM_BYTES = 19.5 * 1024 * 1024;

const ASSET_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "X-Content-Type-Options": "nosniff",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: ASSET_CORS_HEADERS });
}

interface R2ObjectBodyLike {
  body: ReadableStream<Uint8Array> | null;
  size?: number;
  httpMetadata?: { contentType?: string };
  json?<T>(): Promise<T>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

interface R2BucketReadLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
}

interface ImagesTransformResultLike {
  response(): Response;
}

interface ImagesPipelineLike {
  transform(options: {
    width?: number;
    fit?: "scale-down" | "contain" | "cover";
  }): ImagesPipelineLike;
  output(options: {
    format: "image/webp" | "image/avif" | "image/jpeg";
    quality?: number;
  }): Promise<ImagesTransformResultLike>;
}

interface ImagesBindingLike {
  input(stream: ReadableStream<Uint8Array>): ImagesPipelineLike;
}

interface CfEnvLike {
  CDN?: R2BucketReadLike;
  IMAGES?: ImagesBindingLike;
}

const CDN_MANIFEST_PREFIXES = [
  "_migration/manifests/publication-060903ac2850564646dfa3e9/",
  "_migration/manifests/",
] as const;

const SHA256_RE = /^[a-f0-9]{64}$/;
const MAX_SHARD_CACHE = 256;
const manifestShardCache = new Map<
  string,
  Record<string, { sha256?: string; size?: number; contentType?: string }>
>();

async function readR2WikiObject(
  bucket: R2BucketReadLike,
  joined: string,
  fallbackContentType: string,
): Promise<{
  body: ReadableStream<Uint8Array>;
  size: number | null;
  contentType: string;
} | null> {
  // 1. Direct key lookup (newly uploaded wiki assets).
  const direct = await bucket.get(`assets/wiki/${joined}`).catch(() => null);
  if (direct?.body) {
    return {
      body: direct.body,
      size: typeof direct.size === "number" ? direct.size : null,
      contentType: direct.httpMetadata?.contentType || fallbackContentType,
    };
  }

  // 2. Content-addressed publication manifest lookup (`_objects/<sha256>`),
  // matching `shenron-cdn` without a same-zone Worker-to-Worker HTTP fetch (Error 1042).
  const publicPath = `/assets/wiki/${joined}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(publicPath));
  const shard = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 2);

  for (const prefix of CDN_MANIFEST_PREFIXES) {
    const manifestKey = `${prefix}${shard}.json`;
    let entries = manifestShardCache.get(manifestKey);
    if (!entries) {
      const manifestObj = await bucket.get(manifestKey).catch(() => null);
      if (!manifestObj) continue;
      try {
        entries = manifestObj.json
          ? await manifestObj.json<
              Record<string, { sha256?: string; size?: number; contentType?: string }>
            >()
          : (JSON.parse(new TextDecoder().decode(await manifestObj.arrayBuffer())) as Record<
              string,
              { sha256?: string; size?: number; contentType?: string }
            >);
        if (entries && typeof entries === "object" && !Array.isArray(entries)) {
          if (manifestShardCache.size >= MAX_SHARD_CACHE) {
            const oldest = manifestShardCache.keys().next().value;
            if (oldest) manifestShardCache.delete(oldest);
          }
          manifestShardCache.set(manifestKey, entries);
        }
      } catch {
        continue;
      }
    }
    const entry = entries?.[publicPath];
    if (!entry?.sha256 || !SHA256_RE.test(entry.sha256)) continue;
    const blob = await bucket.get(`_objects/${entry.sha256}`).catch(() => null);
    if (blob?.body) {
      return {
        body: blob.body,
        size:
          typeof blob.size === "number"
            ? blob.size
            : typeof entry.size === "number"
              ? entry.size
              : null,
        contentType: entry.contentType || blob.httpMetadata?.contentType || fallbackContentType,
      };
    }
  }

  return null;
}

async function getCfEnv(): Promise<CfEnvLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: CfEnvLike };
    return cf.env ?? null;
  } catch {
    return null;
  }
}

function parseRequestedWidth(url: URL): number | null {
  const raw = url.searchParams.get("w");
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  // Snap to the smallest allowed preset >= n (or max preset) to keep edge cache cardinality bounded.
  return ALLOWED_WIDTHS.find((w) => w >= n) ?? ALLOWED_WIDTHS[ALLOWED_WIDTHS.length - 1]!;
}

function negotiateImageFormat(req: Request): "image/avif" | "image/webp" {
  const accept = req.headers.get("accept") ?? "";
  return /\bimage\/avif\b/i.test(accept) ? "image/avif" : "image/webp";
}

function parseRequestedQuality(
  url: URL,
  width: number,
  format: "image/avif" | "image/webp",
): number {
  const raw = url.searchParams.get("q");
  const n = raw ? Number(raw) : NaN;
  if (Number.isFinite(n) && n >= 50 && n <= 92) return Math.round(n);
  if (format === "image/avif") return width >= 1000 ? 68 : 62;
  return width >= 1000 ? 80 : 75;
}

async function getEdgeCache(): Promise<Cache | null> {
  try {
    const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
    return c ?? null;
  } catch {
    return null;
  }
}

export async function GET(req: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (
    !path ||
    path.length === 0 ||
    path.some(
      (seg) => !seg || seg === "." || seg === ".." || seg.includes("\\") || seg.includes("\0"),
    )
  ) {
    return new Response("Not Found", { status: 404 });
  }
  const ext = path[path.length - 1]?.split(".").pop()?.toLowerCase() ?? "";
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    return new Response("Not Found", { status: 404 });
  }

  const reqUrl = new URL(req.url);
  const joined = path.join("/");
  const cdnBase = ASSET_BASE.replace(/\/+$/, "");
  const cdnDirectUrl = `${cdnBase}/assets/wiki/${joined}`;
  const requestedWidth = TRANSFORMABLE_EXTS.has(ext) ? parseRequestedWidth(reqUrl) : null;

  // Fast-path: serve resized AVIF/WebP variant from Cloudflare edge cache or transform via env.IMAGES.
  if (requestedWidth !== null) {
    const format = negotiateImageFormat(req);
    const fmtTag = format === "image/avif" ? "avif" : "webp";
    const quality = parseRequestedQuality(reqUrl, requestedWidth, format);
    const cacheUrl = new URL(reqUrl.pathname, reqUrl.origin);
    cacheUrl.searchParams.set("w", String(requestedWidth));
    cacheUrl.searchParams.set("q", String(quality));
    cacheUrl.searchParams.set("fmt", fmtTag);
    const cacheKey = new Request(cacheUrl.href, { method: "GET" });
    const edgeCache = await getEdgeCache();

    if (edgeCache) {
      const cached = await edgeCache.match(cacheKey).catch(() => undefined);
      if (cached) {
        if (req.method === "HEAD") {
          return new Response(null, { status: cached.status, headers: cached.headers });
        }
        return cached;
      }
    }

    const cfEnv = await getCfEnv();
    if (cfEnv?.IMAGES && cfEnv.CDN) {
      const r2Asset = await readR2WikiObject(cfEnv.CDN, joined, contentType);
      if (r2Asset) {
        const tooLargeForBinding = r2Asset.size !== null && r2Asset.size > MAX_TRANSFORM_BYTES;
        if (!tooLargeForBinding) {
          try {
            const transformed = await cfEnv.IMAGES.input(r2Asset.body)
              .transform({ width: requestedWidth, fit: "scale-down" })
              .output({ format, quality });
            const base = transformed.response();
            const headers = new Headers(base.headers);
            headers.set("Cache-Control", "public, max-age=31536000, immutable");
            headers.set("Vary", "Accept");
            headers.set("X-Shenron-Image-Width", String(requestedWidth));
            headers.set("X-Shenron-Image-Format", fmtTag);
            for (const [k, v] of Object.entries(ASSET_CORS_HEADERS)) {
              headers.set(k, v);
            }
            const out = new Response(base.body, {
              status: base.status,
              headers,
            });
            if (edgeCache && out.ok) {
              await edgeCache.put(cacheKey, out.clone()).catch(() => {});
            }
            if (req.method === "HEAD") {
              await out.body?.cancel();
              return new Response(null, { status: out.status, headers: out.headers });
            }
            return out;
          } catch {
            // Fall through to direct R2 / CDN serve if transform fails.
          }
        } else {
          // Stream original untouched bytes if image exceeds Cloudflare Images 20 MB input limit.
          const passthrough = new Response(req.method === "HEAD" ? null : r2Asset.body, {
            status: 200,
            headers: {
              "Content-Type": r2Asset.contentType,
              "Cache-Control": "public, max-age=31536000, immutable",
              ...ASSET_CORS_HEADERS,
            },
          });
          if (req.method === "HEAD") await r2Asset.body.cancel().catch(() => {});
          return passthrough;
        }
      }
    }
  }

  const cfEnv = await getCfEnv();
  if (cfEnv?.CDN) {
    const r2Asset = await readR2WikiObject(cfEnv.CDN, joined, contentType);
    if (r2Asset) {
      if (req.method === "HEAD") {
        await r2Asset.body.cancel().catch(() => {});
        return new Response(null, {
          status: 200,
          headers: {
            "Content-Type": r2Asset.contentType,
            "Cache-Control": "public, max-age=31536000, immutable",
            ...ASSET_CORS_HEADERS,
          },
        });
      }
      return new Response(r2Asset.body, {
        status: 200,
        headers: {
          "Content-Type": r2Asset.contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
          ...ASSET_CORS_HEADERS,
        },
      });
    }
  }

  return new Response(null, {
    status: 307,
    headers: {
      Location: cdnDirectUrl,
      ...ASSET_CORS_HEADERS,
    },
  });
}

export const HEAD = GET;
