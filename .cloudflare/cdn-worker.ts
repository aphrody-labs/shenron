// SPDX-License-Identifier: Apache-2.0
export interface ManifestEntry {
  sha256: string;
  size: number;
  contentType: string;
  cacheControl: string;
}

export interface StoredObject {
  size: number;
  etag?: string;
  httpEtag?: string;
  httpMetadata?: { contentType?: string; cacheControl?: string };
  customMetadata?: Record<string, string>;
  body?: ReadableStream<Uint8Array>;
  json?<T>(): Promise<T>;
}

export interface CdnBucket {
  head(key: string): Promise<StoredObject | null>;
  get(
    key: string,
    options?: { range?: { offset: number; length: number } },
  ): Promise<StoredObject | null>;
  put(
    key: string,
    body: ReadableStream<Uint8Array>,
    options: {
      sha256: string;
      httpMetadata: { contentType: string; cacheControl: string };
      customMetadata: { sha256: string };
    },
  ): Promise<StoredObject | null>;
}

export interface CdnEnvironment {
  CDN: CdnBucket;
  IMPORT_ENABLED?: string;
  VERIFY_UPLOADS?: string;
  DYNAMIC_ORIGIN?: string;
  MANIFEST_PREFIX?: string;
  MANIFEST_SHARD_HASHES?: Record<string, string>;
  MANIFEST_SHARD_HASHES_0?: Record<string, string>;
  MANIFEST_SHARD_HASHES_1?: Record<string, string>;
  MANIFEST_SHARD_HASHES_2?: Record<string, string>;
  MANIFEST_SHARD_HASHES_3?: Record<string, string>;
}

export type OriginFetch = (input: string, init: RequestInit) => Promise<Response>;

export const CANONICAL_CDN_ORIGIN = "https://cdn.dbmedia.fun";
export const LEGACY_CDN_ORIGIN = "https://cdn.dragonballfr.com";
export const MEDIA_SITE_ORIGIN = "https://dbmedia.fun";
const CANONICAL_CDN_HOST = "cdn.dbmedia.fun";
const ALLOWED_DYNAMIC_ORIGINS = new Set([
  "https://dragonballfr.com",
  "https://www.dragonballfr.com",
  "https://tv.dragonballfr.com",
  "https://docs.dragonballfr.com",
  "https://wiki.dragonballfr.com",
  "https://games.dragonballfr.com",
  "https://dev.dragonballfr.com",
  "https://origin-cdn.dragonballfr.com",
  "https://dbmedia.fun",
  "https://www.dbmedia.fun",
  "https://cdn.dbmedia.fun",
  "https://media.dbmedia.fun",
  "https://tv.dbmedia.fun",
]);
const HASH = /^[a-f0-9]{64}$/;
const MANIFEST_SOURCE = `${LEGACY_CDN_ORIGIN}/assets/ext/cf-migrate-20261011/manifests/`;
const MANIFEST_LIMIT = 2 * 1024 * 1024;
const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
const MAX_CACHED_SHARDS = 256;
const manifestShardCache = new Map<
  string,
  { bucket: CdnBucket; entries: Record<string, unknown> }
>();

/** Clear the in-memory isolate manifest shard cache (useful for deterministic testing). */
export function clearManifestShardCache(): void {
  manifestShardCache.clear();
}

const ZERO_TRUST_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "Permissions-Policy":
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()",
};

function applyZeroTrustHeaders(headers: Headers): Headers {
  for (const [key, value] of Object.entries(ZERO_TRUST_SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value);
  }
  return headers;
}

function isDbmediaHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "dbmedia.fun" || lower.endsWith(".dbmedia.fun");
}

function applyCanonicalAliasHeaders(headers: Headers, requestUrl: URL): Headers {
  if (requestUrl.hostname.toLowerCase() !== CANONICAL_CDN_HOST) {
    headers.set("Link", `<${CANONICAL_CDN_ORIGIN}${requestUrl.pathname}>; rel="canonical"`);
    headers.set("X-Canonical-CDN", CANONICAL_CDN_ORIGIN);
  }
  return headers;
}

const OWN_CDN_HOSTS = new Set([
  "cdn.dbmedia.fun",
  "media.dbmedia.fun",
  "cdn.dragonballfr.com",
  "origin-cdn.dragonballfr.com",
]);

const INDEXABLE_MEDIA_MIME =
  /^(?:image\/|video\/|audio\/|text\/vtt$|application\/vnd\.apple\.mpegurl$|model\/gltf)/i;

const NON_INDEXABLE_MIME =
  /^(?:application\/(?:json|javascript|wasm|octet-stream)|text\/(?:javascript|css|plain)|font\/)/i;

const CDN_ROBOTS_TXT = [
  "User-agent: *",
  "Allow: /assets/",
  "Allow: /media/",
  "Allow: /publications/*/objects/",
  "Allow: /episodes/",
  "Allow: /dragonball-super/",
  "Allow: /games/",
  "Allow: /wiki/",
  "Allow: /wiki-diorama/",
  "Disallow: /_migration/",
  "Disallow: /_objects/",
  "Disallow: /private/",
  "Disallow: /manifests/",
  "Disallow: /api/",
  "Disallow: /health",
  "Disallow: /health.json",
  "Disallow: /releases/",
  "Disallow: /wasm/",
  "Disallow: /_next/image",
  "Disallow: /publications/*.json",
  "Disallow: /*/index.json",
  "Disallow: /catalog/",
  "",
].join("\n");

export function applyRobotsHeaders(
  headers: Headers,
  path: string,
  contentType?: string | null,
): Headers {
  if (path === "/robots.txt") return headers;
  if (
    path === "/health" ||
    path === "/health.json" ||
    path === "/api/health" ||
    path.startsWith("/releases/") ||
    path.startsWith("/.well-known/")
  ) {
    headers.set("X-Robots-Tag", "noindex, nofollow");
    return headers;
  }
  if (
    path === "/_next/image" ||
    path.startsWith("/_next/static/") ||
    path.startsWith("/fonts/") ||
    path.startsWith("/wasm/")
  ) {
    headers.set("X-Robots-Tag", "noindex");
    return headers;
  }
  const mime = (contentType ?? headers.get("Content-Type") ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase();
  if (!mime || INDEXABLE_MEDIA_MIME.test(mime)) return headers;
  if (NON_INDEXABLE_MIME.test(mime)) {
    headers.set("X-Robots-Tag", "noindex");
  }
  return headers;
}

/**
 * Hashed or static assets receive maximal immutable caching; mutable index.json stays no-store.
 * A bare 64-hex file name (`/dragonball-super/<sha256>.png`) is a content address like `/objects/<sha256>.ext`.
 */
export function resolveCacheControl(path: string, entryCacheControl: string): string {
  if (
    path.endsWith("/index.json") ||
    entryCacheControl === "no-store" ||
    entryCacheControl.includes("no-store")
  ) {
    return entryCacheControl;
  }
  if (
    entryCacheControl.includes("immutable") ||
    path.startsWith("/_next/static/") ||
    path.startsWith("/fonts/") ||
    /\/[a-f0-9]{64}\.[a-z0-9]+$/i.test(path) ||
    /[.-][a-f0-9]{8,64}\.[a-z0-9]+$/i.test(path)
  ) {
    return IMMUTABLE_CACHE_CONTROL;
  }
  return entryCacheControl;
}

const COMPRESSIBLE_MIME =
  /^(?:text\/|application\/(?:json|javascript|manifest\+json|wasm|xml|xhtml\+xml)|image\/svg\+xml|font\/(?:ttf|otf)|model\/gltf(?:-binary|\+json))(?:;|$)/i;

const DYNAMIC_FALLBACK_PREFIXES = [
  "/_next/static/",
  "/fonts/",
  "/wasm/",
  "/assets/gecko/",
  "/assets/crawl/",
  "/assets/ext/",
  "/wiki-diorama/",
] as const;

const CANONICAL_MIME_BY_EXT: Readonly<Record<string, string>> = {
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".m3u8": "application/vnd.apple.mpegurl",
  ".ts": "video/mp2t",
  ".m4s": "video/iso.segment",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".vtt": "text/vtt; charset=utf-8",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".woff2": "font/woff2",
};

const DIRECT_UPLOAD_IMAGE_MIME: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

const DIRECT_UPLOAD_DEFAULT_CACHE = "public, max-age=86400, stale-while-revalidate=604800";

function resolveAssetContentType(path: string, contentType?: string | null): string {
  const trimmed = contentType?.trim() ?? "";
  if (trimmed && trimmed !== "application/octet-stream") return trimmed;
  const dot = path.lastIndexOf(".");
  if (dot >= 0) {
    const canonical = CANONICAL_MIME_BY_EXT[path.slice(dot).toLowerCase()];
    if (canonical) return canonical;
  }
  return trimmed || "application/octet-stream";
}

function resolveDirectObjectContentType(path: string, contentType?: string | null): string {
  const resolved = resolveAssetContentType(path, contentType);
  if (resolved !== "application/octet-stream") return resolved;
  const dot = path.lastIndexOf(".");
  if (dot >= 0) {
    const imageMime = DIRECT_UPLOAD_IMAGE_MIME[path.slice(dot).toLowerCase()];
    if (imageMime) return imageMime;
  }
  return resolved;
}

function formatObjectEtag(obj: StoredObject): string | undefined {
  const raw = obj.httpEtag ?? obj.etag;
  if (!raw) return undefined;
  return raw.startsWith('"') || raw.startsWith('W/"') ? raw : `"${raw}"`;
}

function matchesIfNoneMatch(request: Request, etag: string | null): boolean {
  if (!etag) return false;
  const normalized = etag.replace(/^W\//, "");
  const etags = request.headers
    .get("If-None-Match")
    ?.split(",")
    .map((tag) => tag.trim().replace(/^W\//, ""));
  return Boolean(etags?.includes("*") || etags?.includes(normalized));
}

const FLUXDOWN_CARD_SHA_RE =
  /^\/assets\/fluxdown\/cards\/([a-f0-9]{64})\.(?:webp|jpe?g|png|gif|avif)$/i;

function directObjectHeaders(
  path: string,
  obj: StoredObject,
  defaultCacheControl: string,
  expectedSha256?: string,
): Headers {
  const etag = expectedSha256 ? `"${expectedSha256}"` : formatObjectEtag(obj);
  const contentType = resolveDirectObjectContentType(path, obj.httpMetadata?.contentType);
  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": resolveCacheControl(
      path,
      obj.httpMetadata?.cacheControl || defaultCacheControl,
    ),
    "Content-Length": String(obj.size),
    "Accept-Ranges": "bytes",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Expose-Headers":
      "Content-Length, Content-Range, ETag, X-Content-SHA256, X-Content-Size",
  });
  if (etag) headers.set("ETag", etag);
  if (expectedSha256) {
    headers.set("X-Content-SHA256", expectedSha256);
    headers.set("X-Content-Size", String(obj.size));
  }
  return applyRobotsHeaders(applyZeroTrustHeaders(headers), path, contentType);
}

async function serveDirectR2Object(
  request: Request,
  env: CdnEnvironment,
  path: string,
  defaultCacheControl = DIRECT_UPLOAD_DEFAULT_CACHE,
  r2KeyOverride?: string,
  expectedSha256?: string,
): Promise<Response | undefined> {
  const requestUrl = new URL(request.url);
  const r2Key = r2KeyOverride ?? path.slice(1);
  const shaMatches = (obj: StoredObject | null): obj is StoredObject =>
    Boolean(obj && (!expectedSha256 || obj.customMetadata?.sha256 === expectedSha256));
  if (request.method === "HEAD") {
    const meta = await env.CDN.head(r2Key);
    if (!shaMatches(meta)) return undefined;
    const headers = applyCanonicalAliasHeaders(
      directObjectHeaders(path, meta, defaultCacheControl, expectedSha256),
      requestUrl,
    );
    if (matchesIfNoneMatch(request, headers.get("ETag"))) {
      headers.delete("Content-Length");
      return new Response(null, { status: 304, headers });
    }
    return new Response(null, { status: 200, headers });
  }
  const rangeHeader = request.headers.get("Range");
  if (rangeHeader || request.headers.has("If-None-Match")) {
    const meta = await env.CDN.head(r2Key);
    if (!shaMatches(meta)) return undefined;
    const headers = directObjectHeaders(path, meta, defaultCacheControl, expectedSha256);
    if (matchesIfNoneMatch(request, headers.get("ETag"))) {
      headers.delete("Content-Length");
      applyCanonicalAliasHeaders(headers, requestUrl);
      return new Response(null, { status: 304, headers });
    }
    const ifRange = request.headers.get("If-Range");
    const useRange = rangeHeader && (!ifRange || ifRange === headers.get("ETag"));
    const range = useRange ? byteRange(rangeHeader, meta.size) : undefined;
    if (useRange && !range) {
      headers.set("Content-Range", `bytes */${meta.size}`);
      headers.delete("Content-Length");
      return new Response(null, { status: 416, headers });
    }
    const obj = await env.CDN.get(r2Key, range ? { range } : undefined);
    if (!shaMatches(obj) || !obj.body) return undefined;
    applyCanonicalAliasHeaders(headers, requestUrl);
    if (range) {
      headers.set("Content-Length", String(range.length));
      headers.set(
        "Content-Range",
        `bytes ${range.offset}-${range.offset + range.length - 1}/${meta.size}`,
      );
      return new Response(obj.body, { status: 206, headers });
    }
    return new Response(obj.body, { status: 200, headers });
  }
  const obj = await env.CDN.get(r2Key);
  if (!shaMatches(obj) || !obj.body) return undefined;
  const headers = applyCanonicalAliasHeaders(
    directObjectHeaders(path, obj, defaultCacheControl, expectedSha256),
    requestUrl,
  );
  return new Response(obj.body, { status: 200, headers });
}

function isDynamicFallbackAssetPath(path: string): boolean {
  return (
    DYNAMIC_FALLBACK_PREFIXES.some((prefix) => path.startsWith(prefix)) ||
    /\.(?:wasm|glb|gltf)$/i.test(path)
  );
}

function negotiateEncoding(
  request: Request,
  contentType: string,
  size: number,
): "zstd" | "br" | undefined {
  if (size < 256 || !COMPRESSIBLE_MIME.test(contentType)) return undefined;
  const accept = request.headers.get("Accept-Encoding");
  if (!accept || accept === "identity") return undefined;
  if (/\bzstd\b/i.test(accept)) return "zstd";
  if (/\bbr\b/i.test(accept)) return "br";
  return undefined;
}

function tryCompressBody(
  body: ReadableStream<Uint8Array>,
  encoding: "zstd" | "br",
): ReadableStream<Uint8Array> | undefined {
  if (typeof CompressionStream === "undefined") return undefined;
  try {
    const stream = new CompressionStream(encoding as CompressionFormat);
    return body.pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  } catch {
    return undefined;
  }
}

async function bootstrapManifest(
  key: string,
  env: CdnEnvironment,
  fetchOrigin: OriginFetch,
): Promise<Record<string, unknown> | undefined> {
  const shard = key.slice(-7, -5);
  const group = Math.floor(Number.parseInt(shard, 16) / 64);
  const groups = [
    env.MANIFEST_SHARD_HASHES_0,
    env.MANIFEST_SHARD_HASHES_1,
    env.MANIFEST_SHARD_HASHES_2,
    env.MANIFEST_SHARD_HASHES_3,
  ];
  const expected = env.MANIFEST_SHARD_HASHES?.[shard] ?? groups[group]?.[shard];
  if (env.IMPORT_ENABLED !== "true" || typeof expected !== "string" || !HASH.test(expected)) return;
  const source = await fetchOrigin(`${MANIFEST_SOURCE}${shard}.json`, {
    method: "GET",
    redirect: "manual",
    headers: { "Accept-Encoding": "identity" },
  });
  const declared = source.headers.get("Content-Length");
  if (
    source.status !== 200 ||
    !source.body ||
    (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MANIFEST_LIMIT)) ||
    (source.headers.has("Content-Encoding") &&
      source.headers.get("Content-Encoding") !== "identity")
  ) {
    await source.body?.cancel();
    return;
  }
  const reader = source.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MANIFEST_LIMIT) {
        await reader.cancel();
        return;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (declared !== null && Number(declared) !== length) return;
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const actual = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  if (actual !== expected) return;
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  const entries: unknown = JSON.parse(text);
  if (!entries || typeof entries !== "object" || Array.isArray(entries)) return;
  const stored = await env.CDN.put(key, new Response(text).body!, {
    sha256: expected,
    httpMetadata: { contentType: "application/json", cacheControl: "private, no-store" },
    customMetadata: { sha256: expected },
  });
  if (!stored || stored.size !== length || stored.customMetadata?.sha256 !== expected) return;
  return entries as Record<string, unknown>;
}

export async function manifestKey(path: string, prefix = "_migration/manifests/"): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(path));
  const shard = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 2);
  return `${prefix}${shard}.json`;
}

function publicPath(url: URL): string | undefined {
  let path: string;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    return;
  }
  const parts = path.split("/").slice(1);
  if (
    !path.startsWith("/") ||
    parts.some(
      (part, index) =>
        !part ||
        (part.startsWith(".") && !(index === 0 && part === ".well-known")) ||
        /^(?:_migration|_objects)$/i.test(part) ||
        /^(?:private|manifests|cookies|node_modules)$/i.test(part) ||
        part.includes("\\") ||
        Array.from(part).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127),
    )
  )
    return;
  if (/\.(?:sql|sqlite|db|env|jsonl|pem|key|toml|ya?ml|ini|log|bak)$/i.test(path)) return;
  return path;
}

function validEntry(entry: unknown): entry is ManifestEntry {
  if (!entry || typeof entry !== "object") return false;
  const value = entry as Partial<ManifestEntry>;
  return (
    typeof value.sha256 === "string" &&
    HASH.test(value.sha256) &&
    Number.isSafeInteger(value.size) &&
    value.size! >= 0 &&
    typeof value.contentType === "string" &&
    /^[\w!#$&^_.+-]+\/[\w!#$&^_.+-]+(?:;[^\r\n]*)?$/.test(value.contentType) &&
    typeof value.cacheControl === "string" &&
    value.cacheControl.length > 0 &&
    !/[\r\n]/.test(value.cacheControl)
  );
}

function responseHeaders(entry: ManifestEntry, path?: string): Headers {
  const contentType = path ? resolveAssetContentType(path, entry.contentType) : entry.contentType;
  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": path ? resolveCacheControl(path, entry.cacheControl) : entry.cacheControl,
    "Content-Length": String(entry.size),
    ETag: `"${entry.sha256}"`,
    "X-Content-SHA256": entry.sha256,
    "X-Content-Size": String(entry.size),
    "Accept-Ranges": "bytes",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Expose-Headers":
      "Content-Length, Content-Range, ETag, X-Content-SHA256, X-Content-Size",
  });
  applyZeroTrustHeaders(headers);
  return path ? applyRobotsHeaders(headers, path, contentType) : headers;
}

function imageSource(value: string, baseOrigin = CANONICAL_CDN_ORIGIN): URL | undefined {
  if (value.length > 2048 || (!value.startsWith("/") && !/^https?:\/\//.test(value))) return;
  try {
    const source = new URL(value, baseOrigin);
    if (
      source.username ||
      source.password ||
      source.port ||
      source.hash ||
      source.hostname === "localhost" ||
      !source.hostname.includes(".") ||
      /^[\d.]+$/.test(source.hostname) ||
      source.hostname.includes(":") ||
      (source.protocol !== "https:" &&
        !(source.protocol === "http:" && source.hostname === "comic.dragonballcn.com")) ||
      !publicPath(source)
    )
      return;
    return source;
  } catch {
    return;
  }
}

async function dynamicRoute(
  request: Request,
  env: CdnEnvironment,
  fetchOrigin: OriginFetch,
): Promise<Response | undefined> {
  const url = new URL(request.url);
  const headers = applyZeroTrustHeaders(
    new Headers({ "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" }),
  );
  const text = (body: string, type = "text/plain; charset=utf-8", status = 200) => {
    headers.set("Content-Type", type);
    return new Response(request.method === "HEAD" ? null : body, { status, headers });
  };
  if (url.pathname === "/") {
    const host = url.hostname.toLowerCase();
    const location =
      host === CANONICAL_CDN_HOST || host === "media.dbmedia.fun"
        ? `${MEDIA_SITE_ORIGIN}/`
        : "https://dragonballfr.com/";
    headers.set("Location", location);
    return new Response(null, { status: 302, headers });
  }
  if (url.pathname === "/health") {
    applyRobotsHeaders(headers, "/health", "text/plain");
    return text("cdn ok\n");
  }
  if (url.pathname === "/robots.txt") return text(CDN_ROBOTS_TXT);
  if (url.pathname !== "/api/health" && url.pathname !== "/_next/image") return;
  const isImage = url.pathname === "/_next/image";
  let source: URL | undefined;
  const imageOrigin = isDbmediaHost(url.hostname) ? CANONICAL_CDN_ORIGIN : LEGACY_CDN_ORIGIN;
  const dynamicOrigin = env.DYNAMIC_ORIGIN?.trim().replace(/\/+$/, "") ?? "";
  const targetOrigin = ALLOWED_DYNAMIC_ORIGINS.has(dynamicOrigin)
    ? dynamicOrigin
    : "https://origin-cdn.dragonballfr.com";
  const target = new URL(url.pathname, targetOrigin);
  if (isImage) {
    if ([...url.searchParams.keys()].some((key) => !["url", "w", "q"].includes(key)))
      return failure(400);
    if (["url", "w", "q"].some((key) => url.searchParams.getAll(key).length !== 1))
      return failure(400);
    source = imageSource(url.searchParams.get("url")!, imageOrigin);
    const width = Number(url.searchParams.get("w"));
    const quality = Number(url.searchParams.get("q"));
    if (
      !source ||
      !Number.isInteger(width) ||
      width < 1 ||
      width > 8192 ||
      !Number.isInteger(quality) ||
      quality < 1 ||
      quality > 100
    )
      return failure(400);
    for (const key of ["url", "w", "q"]) target.searchParams.set(key, url.searchParams.get(key)!);
    applyRobotsHeaders(headers, "/_next/image");
    if (OWN_CDN_HOSTS.has(source.hostname.toLowerCase())) {
      headers.set("Link", `<${CANONICAL_CDN_ORIGIN}${source.pathname}>; rel="canonical"`);
    }
  } else {
    applyRobotsHeaders(headers, "/api/health", "application/json");
  }
  const unavailable = () => {
    if (isImage && source) {
      headers.set("Location", source.href);
      return new Response(null, { status: 302, headers });
    }
    return text('{"status":"down","cdn":"ok"}\n', "application/json", 503);
  };
  if (!ALLOWED_DYNAMIC_ORIGINS.has(dynamicOrigin)) return unavailable();
  try {
    // Next retains ownership of its image source allowlist and optimizer constraints.
    const response = await fetchOrigin(target.href, {
      method: request.method,
      redirect: "manual",
      signal: AbortSignal.timeout(isImage ? 30000 : 5000),
      headers: {
        Accept: isImage ? (request.headers.get("Accept") ?? "image/*") : "application/json",
      },
    });
    if (response.status >= 500) {
      await response.body?.cancel();
      return unavailable();
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("Location");
      const redirect = location && source ? new URL(location, imageOrigin) : undefined;
      await response.body?.cancel();
      if (!redirect || redirect.href !== source!.href) return failure(503);
      headers.set("Location", redirect.href);
      return new Response(null, { status: response.status, headers });
    }
    for (const key of [
      "Content-Type",
      "Content-Length",
      "Cache-Control",
      "ETag",
      "Last-Modified",
      "Vary",
    ]) {
      const value = response.headers.get(key);
      if (value) headers.set(key, value);
    }
    if (!isImage) headers.set("Cache-Control", "no-store");
    return new Response(request.method === "HEAD" ? null : response.body, {
      status: response.status,
      headers,
    });
  } catch {
    return unavailable();
  }
}

function failure(status: number): Response {
  return new Response(null, {
    status,
    headers: applyZeroTrustHeaders(
      new Headers({ "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" }),
    ),
  });
}

function verified(object: StoredObject | null, entry: ManifestEntry): object is StoredObject {
  return !!object && object.size === entry.size && object.customMetadata?.sha256 === entry.sha256;
}

function byteRange(header: string, size: number): { offset: number; length: number } | undefined {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]) || size === 0) return;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return;
    const length = Math.min(suffix, size);
    return { offset: size - length, length };
  }
  const offset = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(end) || offset >= size || end < offset)
    return;
  return { offset, length: end - offset + 1 };
}

export async function handleCdn(
  request: Request,
  env: CdnEnvironment,
  fetchOrigin: OriginFetch = fetch,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: applyZeroTrustHeaders(
        new Headers({
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Range, If-None-Match, If-Range, Content-Type",
          "Access-Control-Expose-Headers":
            "Content-Length, Content-Range, ETag, X-Content-SHA256, X-Content-Size",
          "Access-Control-Max-Age": "86400",
          "Cache-Control": "no-store",
        }),
      ),
    });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, {
      status: 405,
      headers: applyZeroTrustHeaders(
        new Headers({
          Allow: "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "no-store",
        }),
      ),
    });
  }
  const dynamic = await dynamicRoute(request, env, fetchOrigin);
  if (dynamic) return dynamic;
  const requestUrl = new URL(request.url);
  const path = publicPath(requestUrl);
  if (!path) return failure(404);
  if (path === "/health.json") {
    return new Response(
      request.method === "HEAD"
        ? null
        : JSON.stringify({
            ok: true,
            service: "shenron-cdn",
            origin: CANONICAL_CDN_ORIGIN,
            aliases: [LEGACY_CDN_ORIGIN, "https://media.dbmedia.fun"],
            features: ["range", "etag", "cors", "zstd", "br", "hls", "mp4", "webp", "avif"],
          }),
      {
        status: 200,
        headers: applyRobotsHeaders(
          applyZeroTrustHeaders(
            new Headers({
              "Content-Type": "application/json; charset=utf-8",
              "Access-Control-Allow-Origin": "*",
              "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
              "Cache-Control": "no-store",
            }),
          ),
          path,
          "application/json; charset=utf-8",
        ),
      },
    );
  }
  if (path.startsWith("/releases/")) {
    const r2Key = path.slice(1);
    const obj = await env.CDN.get(r2Key);
    if (!obj) return failure(404);
    const isMeta = r2Key.endsWith("/latest.json") || r2Key.endsWith("/SHA256SUMS");
    const contentType =
      obj.httpMetadata?.contentType ??
      (r2Key.endsWith(".json")
        ? "application/json; charset=utf-8"
        : r2Key.endsWith("SHA256SUMS")
          ? "text/plain; charset=utf-8"
          : "application/octet-stream");
    const headers = applyRobotsHeaders(
      applyCanonicalAliasHeaders(
        applyZeroTrustHeaders(
          new Headers({
            "Content-Type": contentType,
            "Cache-Control": isMeta
              ? "public, max-age=60, stale-while-revalidate=300"
              : "public, max-age=31536000, immutable",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
            "Accept-Ranges": "bytes",
            "Content-Length": String(obj.size),
            ...(obj.etag ? { ETag: obj.etag } : {}),
          }),
        ),
        requestUrl,
      ),
      path,
      contentType,
    );
    return new Response(request.method === "HEAD" ? null : obj.body, { status: 200, headers });
  }
  if (path.startsWith("/assets/gallery/public/")) {
    try {
      const direct = await serveDirectR2Object(request, env, path);
      return direct ?? failure(404);
    } catch {
      return failure(503);
    }
  }
  try {
    const prefix = env.MANIFEST_PREFIX ?? "_migration/manifests/";
    if (!/^_migration\/manifests(?:\/[a-zA-Z0-9_-]+)*\/$/.test(prefix)) return failure(503);
    const keyManifest = await manifestKey(path, prefix);
    let entries: Record<string, unknown> | undefined;
    const useIsolateShardCache = prefix !== "_migration/manifests/";
    const cachedShard = useIsolateShardCache ? manifestShardCache.get(keyManifest) : undefined;
    if (cachedShard && cachedShard.bucket === env.CDN) {
      entries = cachedShard.entries;
    } else {
      const manifest = await env.CDN.get(keyManifest);
      entries = manifest?.json
        ? await manifest.json<Record<string, unknown>>()
        : await bootstrapManifest(keyManifest, env, fetchOrigin);
      if (
        useIsolateShardCache &&
        entries &&
        typeof entries === "object" &&
        !Array.isArray(entries)
      ) {
        if (manifestShardCache.size >= MAX_CACHED_SHARDS) {
          const oldest = manifestShardCache.keys().next().value;
          if (oldest) manifestShardCache.delete(oldest);
        }
        manifestShardCache.set(keyManifest, { bucket: env.CDN, entries });
      }
    }
    if (!entries || typeof entries !== "object" || Array.isArray(entries)) return failure(503);
    if (!Object.hasOwn(entries, path)) {
      if (path.startsWith("/assets/wiki/") || path.startsWith("/assets/fluxdown/")) {
        const direct = await serveDirectR2Object(request, env, path);
        if (direct) return direct;
        const shaMatch = FLUXDOWN_CARD_SHA_RE.exec(path);
        if (shaMatch) {
          const sha256 = shaMatch[1]!.toLowerCase();
          const cas = await serveDirectR2Object(
            request,
            env,
            path,
            "public, max-age=31536000, immutable",
            `_objects/${sha256}`,
            sha256,
          );
          if (cas) return cas;
        }
      }
      const dynamicOrigin = env.DYNAMIC_ORIGIN?.trim().replace(/\/+$/, "") ?? "";
      if (isDynamicFallbackAssetPath(path) && ALLOWED_DYNAMIC_ORIGINS.has(dynamicOrigin)) {
        const upstreamUrl = new URL(request.url);
        const mappedPathname = upstreamUrl.pathname.startsWith("/assets/gecko/")
          ? `/wasm/${upstreamUrl.pathname.slice("/assets/".length)}`
          : upstreamUrl.pathname;
        const target = new URL(`${mappedPathname}${upstreamUrl.search}`, dynamicOrigin);
        const upstream = await fetchOrigin(target.href, {
          method: request.method,
          redirect: "manual",
          signal: AbortSignal.timeout(10000),
          headers: { Accept: request.headers.get("Accept") ?? "*/*" },
        });
        if (upstream.status === 200) {
          const defaultCache =
            upstream.headers.get("Cache-Control") ??
            "public, max-age=3600, stale-while-revalidate=86400";
          const proxyContentType = resolveAssetContentType(
            path,
            upstream.headers.get("Content-Type"),
          );
          const proxyHeaders = applyZeroTrustHeaders(
            new Headers({
              "Content-Type": proxyContentType,
              "Cache-Control": resolveCacheControl(path, defaultCache),
              "Accept-Ranges": "bytes",
              "Access-Control-Allow-Origin": "*",
              "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
              "Access-Control-Expose-Headers":
                "Content-Length, Content-Range, ETag, X-Content-SHA256, X-Content-Size",
            }),
          );
          const len = upstream.headers.get("Content-Length");
          if (len) proxyHeaders.set("Content-Length", len);
          const etag = upstream.headers.get("ETag");
          if (etag) proxyHeaders.set("ETag", etag);
          applyCanonicalAliasHeaders(proxyHeaders, requestUrl);
          applyRobotsHeaders(proxyHeaders, path, proxyContentType);
          return new Response(request.method === "HEAD" ? null : upstream.body, {
            status: 200,
            headers: proxyHeaders,
          });
        }
        await upstream.body?.cancel();
      }
      return failure(404);
    }
    const entry = entries[path];
    if (!validEntry(entry)) return failure(503);
    const key = `_objects/${entry.sha256}`;
    const headers = responseHeaders(entry, path);
    const etags = request.headers
      .get("If-None-Match")
      ?.split(",")
      .map((etag) => etag.trim().replace(/^W\//, ""));
    const isConditionalMatch = Boolean(
      etags?.includes("*") || etags?.includes(headers.get("ETag")!),
    );

    if (request.method === "HEAD") {
      let metadata = await env.CDN.head(key);
      if (metadata && !verified(metadata, entry) && env.VERIFY_UPLOADS === "true") {
        const uploaded = await env.CDN.get(key);
        if (!uploaded || uploaded.size !== entry.size || !uploaded.body) return failure(503);
        // R2 validates the pinned checksum before atomically attaching trusted metadata.
        metadata = await env.CDN.put(key, uploaded.body, {
          sha256: entry.sha256,
          httpMetadata: { contentType: entry.contentType, cacheControl: entry.cacheControl },
          customMetadata: { sha256: entry.sha256 },
        });
      }
      if (!metadata && env.IMPORT_ENABLED === "true") {
        const source = await fetchOrigin(
          `${LEGACY_CDN_ORIGIN}${path.split("/").map(encodeURIComponent).join("/")}`,
          {
            method: "GET",
            redirect: "manual",
            headers: { "Accept-Encoding": "identity" },
          },
        );
        if (
          source.status !== 200 ||
          source.headers.get("Content-Length") !== String(entry.size) ||
          !source.body ||
          (source.headers.has("Content-Encoding") &&
            source.headers.get("Content-Encoding") !== "identity")
        ) {
          await source.body?.cancel();
          return failure(503);
        }
        metadata = await env.CDN.put(key, source.body, {
          sha256: entry.sha256,
          httpMetadata: { contentType: entry.contentType, cacheControl: entry.cacheControl },
          customMetadata: { sha256: entry.sha256 },
        });
      }
      if (!verified(metadata, entry)) return failure(503);
      applyCanonicalAliasHeaders(headers, requestUrl);
      if (isConditionalMatch) {
        headers.delete("Content-Length");
        return new Response(null, { status: 304, headers });
      }
      return new Response(null, { headers });
    }

    if (isConditionalMatch) {
      let metadata = await env.CDN.head(key);
      if (!verified(metadata, entry)) return failure(503);
      headers.delete("Content-Length");
      applyCanonicalAliasHeaders(headers, requestUrl);
      return new Response(null, { status: 304, headers });
    }

    // RFC 9110 section 14.2 defines ranges only for GET. Single R2 GET round-trip (eliminating redundant HEAD).
    const rangeHeader = request.headers.get("Range");
    const ifRange = request.headers.get("If-Range");
    const useRange = rangeHeader && (!ifRange || ifRange === headers.get("ETag"));
    const range = useRange ? byteRange(rangeHeader, entry.size) : undefined;
    if (useRange && !range) {
      let metadata = await env.CDN.head(key);
      if (!verified(metadata, entry)) return failure(503);
      headers.set("Content-Range", `bytes */${entry.size}`);
      headers.delete("Content-Length");
      return new Response(null, { status: 416, headers });
    }
    let object = await env.CDN.get(key, range ? { range } : undefined);
    if (!verified(object, entry) || !object.body) return failure(503);
    applyCanonicalAliasHeaders(headers, requestUrl);
    if (range) {
      headers.set("Content-Length", String(range.length));
      headers.set(
        "Content-Range",
        `bytes ${range.offset}-${range.offset + range.length - 1}/${entry.size}`,
      );
      return new Response(object.body, { status: 206, headers });
    }
    const encoding = negotiateEncoding(request, entry.contentType, entry.size);
    if (encoding) {
      const compressed = tryCompressBody(object.body, encoding);
      if (compressed) {
        headers.set("Content-Encoding", encoding);
        headers.set("Vary", "Accept-Encoding");
        headers.delete("Content-Length");
        return new Response(compressed, { status: 200, headers });
      }
    }
    return new Response(object.body, { status: 200, headers });
  } catch {
    return failure(503);
  }
}

export default {
  fetch(request: Request, env: CdnEnvironment): Promise<Response> {
    return handleCdn(request, env);
  },
};
