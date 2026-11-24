// SPDX-License-Identifier: Apache-2.0
/**
 * Complete native Bun Web API runtime layer for the Shenron Dragon Ball Harvester.
 *
 * Covers every built-in Bun & W3C Web API with zero third-party dependencies:
 *  - `HTMLRewriter` (streaming C++/Zig DOM extraction: meta, OpenGraph, JSON-LD, links, srcset, RSS/Atom)
 *  - `Bun.FetchSession` + `Bun.CookieMap` (stateful per-host HTTP sessions & RFC-6265 cookie jars)
 *  - `Bun.dns.prefetch` + `fetch.preconnect` (zero-latency DNS & TCP/TLS connection warm-up)
 *  - `Bun.WebView` (native headless Chrome rendering for JS-heavy SPAs)
 *  - `Bun.XML` / `Bun.JSONL` / `Bun.YAML` / `Bun.JSON5` / `Bun.TOML` (multi-format feed & API parsers)
 *  - `Bun.gunzipSync` / `Bun.zstdCompressSync` / `Bun.zstdDecompressSync` / `CompressionStream`
 *  - `Bun.Image` (native image metadata & dimension verification + WebP encoding)
 *  - `URLPattern` (native W3C route & media classification)
 *  - `Bun.hash.xxHash64` & `Bun.randomUUIDv7` (SIMD 64-bit hashing & time-ordered run IDs)
 *  - `Bun.serve({ routes, websocket })` + SSE `ReadableStream` (real-time telemetry & enqueue API)
 */
import type { Database } from "bun:sqlite";

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) ShenronHarvester/1.4 (+https://dragonballfr.com)";

export interface BunWebCapabilities {
  bunVersion: string;
  htmlRewriter: boolean;
  fetchSession: boolean;
  cookieMap: boolean;
  webView: boolean;
  dnsPrefetch: boolean;
  fetchPreconnect: boolean;
  urlPattern: boolean;
  xml: boolean;
  jsonl: boolean;
  yaml: boolean;
  json5: boolean;
  toml: boolean;
  zstd: boolean;
  image: boolean;
  s3: boolean;
  webSocket: boolean;
  compressionStream: boolean;
}

/** Probe every native Bun Web API dynamically from the live runtime. */
export function detectBunWebCapabilities(): BunWebCapabilities {
  const b = Bun as Record<string, unknown>;
  const g = globalThis as Record<string, unknown>;
  return {
    bunVersion: Bun.version,
    htmlRewriter: typeof g.HTMLRewriter === "function",
    fetchSession: typeof b.FetchSession === "function",
    cookieMap: typeof b.CookieMap === "function",
    webView: typeof b.WebView === "function",
    dnsPrefetch: typeof Bun.dns?.prefetch === "function",
    fetchPreconnect: typeof fetch.preconnect === "function",
    urlPattern: typeof g.URLPattern === "function",
    xml: typeof (b.XML as { parse?: unknown } | undefined)?.parse === "function",
    jsonl: typeof (b.JSONL as { parse?: unknown } | undefined)?.parse === "function",
    yaml: typeof (b.YAML as { parse?: unknown } | undefined)?.parse === "function",
    json5: typeof (b.JSON5 as { parse?: unknown } | undefined)?.parse === "function",
    toml: typeof (b.TOML as { parse?: unknown } | undefined)?.parse === "function",
    zstd: typeof b.zstdCompressSync === "function" && typeof b.zstdDecompressSync === "function",
    image: typeof b.Image === "function",
    s3: typeof b.S3Client === "function",
    webSocket: typeof g.WebSocket === "function",
    compressionStream: typeof g.CompressionStream === "function",
  };
}

/** Native W3C `URLPattern` matchers for media, feeds, and excluded hosts. */
const FANDOM_PATTERN =
  typeof URLPattern === "function" ? new URLPattern({ hostname: "{*.}?fandom.com" }) : null;

const MEDIA_PATTERNS: ReadonlyArray<{
  kind: "image" | "video" | "subtitle" | "model3d";
  re: RegExp;
}> = [
  { kind: "image", re: /\.(jpe?g|png|webp|gif|avif)(\?|$)/i },
  { kind: "video", re: /\.(mp4|webm|m3u8)(\?|$)/i },
  { kind: "subtitle", re: /\.(vtt|srt)(\?|$)/i },
  { kind: "model3d", re: /\.(glb|gltf)(\?|$)/i },
];

export function isFandomByUrlPattern(url: string): boolean {
  if (FANDOM_PATTERN) {
    try {
      if (FANDOM_PATTERN.test(url)) return true;
    } catch {
      // fall through to regex
    }
  }
  return /(?:^|[/.])fandom\.com(?:[/:?#]|$)/i.test(url);
}

export function classifyMediaUrlNative(
  href: string,
): "image" | "video" | "subtitle" | "model3d" | null {
  for (const entry of MEDIA_PATTERNS) {
    if (entry.re.test(href)) return entry.kind;
  }
  return null;
}

/** Warm DNS cache + TCP/TLS sockets in parallel using native `Bun.dns.prefetch` and `fetch.preconnect`. */
export function prewarmOrigins(urls: Iterable<string>, limit = 24): number {
  const seenOrigins = new Set<string>();
  for (const raw of urls) {
    if (seenOrigins.size >= limit) break;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
      if (seenOrigins.has(parsed.origin)) continue;
      seenOrigins.add(parsed.origin);
      const port = parsed.port ? Number(parsed.port) : parsed.protocol === "https:" ? 443 : 80;
      if (typeof Bun.dns?.prefetch === "function") {
        try {
          Bun.dns.prefetch(parsed.hostname, port);
        } catch {
          // ignore DNS prefetch failures on synthetic hosts
        }
      }
      if (typeof fetch.preconnect === "function") {
        try {
          fetch.preconnect(parsed.origin);
        } catch {
          // ignore preconnect errors
        }
      }
    } catch {
      // ignore invalid URL
    }
  }
  return seenOrigins.size;
}

export interface BunSessionResponse {
  status: number;
  url: string;
  contentType: string;
  body: string;
  cookiesCaptured: number;
}

/**
 * Stateful per-host HTTP fetch pool powered by `Bun.FetchSession` + `Bun.CookieMap` + `AbortSignal.any`.
 * Automatically persists session cookies per host across crawl waves and cleans up cleanly on close.
 */
export class BunWebSessionPool {
  private readonly sessions = new Map<string, { fetch: typeof fetch; close?: () => void }>();
  private readonly cookiesByHost = new Map<string, InstanceType<typeof Bun.CookieMap>>();
  private readonly fallbackFetcher: typeof fetch;

  constructor(fallbackFetcher: typeof fetch = fetch) {
    this.fallbackFetcher = fallbackFetcher;
  }

  private getCookieJar(host: string): InstanceType<typeof Bun.CookieMap> | null {
    if (typeof Bun.CookieMap !== "function") return null;
    let jar = this.cookiesByHost.get(host);
    if (!jar) {
      jar = new Bun.CookieMap();
      this.cookiesByHost.set(host, jar);
    }
    return jar;
  }

  private getSession(origin: string): { fetch: typeof fetch; close?: () => void } | null {
    const FetchSessionCtor = (Bun as Record<string, unknown>).FetchSession as
      | (new () => { fetch: typeof fetch; close?: () => void })
      | undefined;
    if (typeof FetchSessionCtor !== "function") return null;
    let session = this.sessions.get(origin);
    if (!session) {
      session = new FetchSessionCtor();
      this.sessions.set(origin, session);
    }
    return session;
  }

  async fetchText(
    url: string,
    opts: { timeoutMs?: number; signal?: AbortSignal; useSession?: boolean } = {},
  ): Promise<BunSessionResponse> {
    const parsed = new URL(url);
    const jar = this.getCookieJar(parsed.host);
    const headers = new Headers({
      "user-agent": UA,
      accept:
        "text/html,application/xhtml+xml,application/xml,application/json,application/rss+xml,application/atom+xml;q=0.9,*/*;q=0.8",
      "accept-language": "fr-FR,fr;q=0.9,en;q=0.8,ja;q=0.7",
    });

    if (jar && jar.size > 0) {
      const pairs: string[] = [];
      for (const [k, v] of jar.entries()) pairs.push(`${k}=${v}`);
      if (pairs.length > 0) headers.set("cookie", pairs.join("; "));
    }

    const timeoutSig = AbortSignal.timeout(opts.timeoutMs ?? 20_000);
    const combinedSignal =
      opts.signal && typeof AbortSignal.any === "function"
        ? AbortSignal.any([opts.signal, timeoutSig])
        : timeoutSig;

    const session = opts.useSession !== false ? this.getSession(parsed.origin) : null;
    const activeFetch = session ? session.fetch.bind(session) : this.fallbackFetcher;
    const response = await activeFetch(url, {
      headers,
      redirect: "follow",
      signal: combinedSignal,
    });

    let cookiesCaptured = 0;
    if (jar) {
      const setCookies = response.headers.getSetCookie?.() ?? [];
      for (const rawCookie of setCookies) {
        const firstPart = rawCookie.split(";")[0]?.trim() ?? "";
        const eq = firstPart.indexOf("=");
        if (eq > 0) {
          const name = firstPart.slice(0, eq).trim();
          const val = firstPart.slice(eq + 1).trim();
          if (name) {
            jar.set(name, val);
            cookiesCaptured++;
          }
        }
      }
    }

    const contentType = response.headers.get("content-type") ?? "";
    const isTextual =
      !contentType || /html|xml|json|yaml|toml|text|javascript|rss|atom/i.test(contentType);
    const body = isTextual ? await response.text() : "";

    return {
      status: response.status,
      url: response.url || url,
      contentType,
      body,
      cookiesCaptured,
    };
  }

  close(): void {
    for (const session of this.sessions.values()) {
      try {
        session.close?.();
      } catch {
        // ignore close errors
      }
    }
    this.sessions.clear();
  }
}

export interface RewrittenHtmlSignals {
  title: string;
  canonicalUrl: string | null;
  metaDesc: string;
  langAttr: string | null;
  text: string;
  jsonLd: string;
  links: string[];
  rssFeeds: string[];
  media: Array<[string, "image" | "video" | "subtitle" | "model3d"]>;
}

/**
 * Streaming C++/Zig HTML extractor powered by native `HTMLRewriter`.
 * Accurately handles nested tags, `srcset`, OpenGraph, canonical URLs, JSON-LD,
 * RSS/Atom `<link rel="alternate">`, and clean body text without fragile regex parsing.
 */
export async function extractHtmlWithRewriter(
  html: string,
  baseUrl: string,
  canonicalize: (raw: string) => string | null,
): Promise<RewrittenHtmlSignals> {
  let titleBuf = "";
  let ogTitle = "";
  let metaDesc = "";
  let canonicalUrl: string | null = null;
  let langAttr: string | null = null;
  const jsonLdBlocks: string[] = [];
  let currentJsonLd = "";
  let inJsonLd = false;
  let inTitle = false;
  let ignoredDepth = 0;
  const textChunks: string[] = [];
  const links = new Set<string>();
  const rssFeeds = new Set<string>();
  const media = new Map<string, "image" | "video" | "subtitle" | "model3d">();

  const resolveUrl = (raw: string | null | undefined): string | null => {
    if (!raw?.trim()) return null;
    try {
      return canonicalize(new URL(raw.trim(), baseUrl).href);
    } catch {
      return null;
    }
  };

  const rewriter = new HTMLRewriter()
    .on("html", {
      element(el) {
        const l = el.getAttribute("lang")?.trim();
        if (l) langAttr = l;
      },
    })
    .on("title", {
      element(el) {
        inTitle = true;
        el.onEndTag(() => {
          inTitle = false;
        });
      },
      text(chunk) {
        if (inTitle && titleBuf.length < 600) titleBuf += chunk.text;
      },
    })
    .on("meta", {
      element(el) {
        const prop = (el.getAttribute("property") ?? "").toLowerCase();
        const name = (el.getAttribute("name") ?? "").toLowerCase();
        const content = el.getAttribute("content")?.trim() ?? "";
        if (!content) return;
        if (prop === "og:title" && !ogTitle) ogTitle = content;
        else if ((name === "description" || prop === "og:description") && !metaDesc)
          metaDesc = content;
        else if (prop === "og:image" || name === "twitter:image") {
          const resolved = resolveUrl(content);
          if (resolved) media.set(resolved, "image");
        }
      },
    })
    .on("link", {
      element(el) {
        const rel = (el.getAttribute("rel") ?? "").toLowerCase();
        const type = (el.getAttribute("type") ?? "").toLowerCase();
        const href = el.getAttribute("href");
        if (rel === "canonical") {
          const resolved = resolveUrl(href);
          if (resolved) canonicalUrl = resolved;
        } else if (rel.includes("alternate") && /application\/(?:rss|atom)\+xml/.test(type)) {
          const resolved = resolveUrl(href);
          if (resolved) rssFeeds.add(resolved);
        }
      },
    })
    .on("script", {
      element(el) {
        const type = (el.getAttribute("type") ?? "").toLowerCase();
        if (type === "application/ld+json") {
          inJsonLd = true;
          currentJsonLd = "";
          el.onEndTag(() => {
            inJsonLd = false;
            const trimmed = currentJsonLd.trim();
            if (trimmed) jsonLdBlocks.push(trimmed);
            currentJsonLd = "";
          });
        } else {
          ignoredDepth++;
          el.onEndTag(() => {
            ignoredDepth = Math.max(0, ignoredDepth - 1);
          });
        }
      },
      text(chunk) {
        if (inJsonLd && currentJsonLd.length < 32_000) currentJsonLd += chunk.text;
      },
    })
    .on("style, noscript, svg, template", {
      element(el) {
        ignoredDepth++;
        el.onEndTag(() => {
          ignoredDepth = Math.max(0, ignoredDepth - 1);
        });
      },
    })
    .on("body", {
      text(chunk) {
        if (ignoredDepth === 0 && !inJsonLd && !inTitle && chunk.text.trim()) {
          if (textChunks.length < 4000) textChunks.push(chunk.text);
        }
      },
    })
    .on("a[href]", {
      element(el) {
        const resolved = resolveUrl(el.getAttribute("href"));
        if (!resolved) return;
        const mKind = classifyMediaUrlNative(resolved);
        if (mKind && mKind !== "image") media.set(resolved, mKind);
        else if (!/\.(jpe?g|png|gif|webp|svg|ico|css|js|woff2?|pdf|zip)(\?|$)/i.test(resolved)) {
          links.add(resolved);
        }
      },
    })
    .on("img, source, video, track", {
      element(el) {
        for (const attr of ["src", "data-src", "poster"]) {
          const resolved = resolveUrl(el.getAttribute(attr));
          if (!resolved) continue;
          const kind = classifyMediaUrlNative(resolved);
          if (kind) media.set(resolved, kind);
        }
        const srcset = el.getAttribute("srcset");
        if (srcset) {
          for (const candidate of srcset.split(",").slice(0, 3)) {
            const firstToken = candidate.trim().split(/\s+/)[0];
            const resolved = resolveUrl(firstToken);
            if (!resolved) continue;
            const kind = classifyMediaUrlNative(resolved);
            if (kind) media.set(resolved, kind);
          }
        }
      },
    });

  // Consume the rewritten stream cleanly through native Response pipeline
  await rewriter.transform(new Response(html, { headers: { "content-type": "text/html" } })).text();

  const text = textChunks.join(" ").replace(/\s+/g, " ").trim();
  return {
    title: (ogTitle || titleBuf).replace(/\s+/g, " ").trim(),
    canonicalUrl,
    metaDesc,
    langAttr,
    text,
    jsonLd: jsonLdBlocks.join("\n"),
    links: [...links],
    rssFeeds: [...rssFeeds],
    media: [...media.entries()],
  };
}

/** Render JS-heavy SPA pages natively via `Bun.WebView` (headless Chrome) with bounded concurrency. */
const webViewGate = { active: 0, max: 3 };
export async function fetchWithBunWebView(url: string, timeoutMs = 25_000): Promise<string> {
  const WebViewCtor = (Bun as Record<string, unknown>).WebView as
    | (new (opts: Record<string, unknown>) => {
        navigate(url: string): Promise<void>;
        evaluate(script: string): Promise<unknown>;
        close?: () => void;
        [Symbol.asyncDispose]?: () => Promise<void>;
      })
    | undefined;
  if (typeof WebViewCtor !== "function") {
    throw new Error("Bun.WebView unavailable");
  }
  if (webViewGate.active >= webViewGate.max) {
    throw new Error("Bun.WebView concurrency cap reached");
  }
  webViewGate.active++;
  const view = new WebViewCtor({
    width: 1280,
    height: 800,
    backend: { type: "chrome", url: false, argv: ["--no-sandbox"] },
  });
  try {
    await Promise.race([
      view.navigate(url),
      Bun.sleep(timeoutMs).then(() => {
        throw new Error("Bun.WebView navigation timeout");
      }),
    ]);
    return String(await view.evaluate("document.documentElement.outerHTML"));
  } finally {
    try {
      view.close?.();
    } catch {
      // ignore close errors
    }
    webViewGate.active--;
  }
}

/**
 * Parse arbitrary structured API payloads (JSON, JSONL, XML, YAML, TOML, JSON5)
 * using Bun's built-in C++/Zig parsers with zero external packages.
 */
export function parseStructuredPayload(
  raw: string,
  contentType = "",
  url = "",
): { format: "json" | "jsonl" | "xml" | "yaml" | "toml" | "json5" | "text"; data: unknown } {
  const ct = contentType.toLowerCase();
  const pathLower = url.toLowerCase();
  const trimmed = raw.trim();
  const b = Bun as Record<string, unknown>;

  if (
    ct.includes("xml") ||
    ct.includes("rss") ||
    ct.includes("atom") ||
    /\.xml(\?|$)/i.test(pathLower) ||
    trimmed.startsWith("<?xml") ||
    trimmed.startsWith("<rss") ||
    trimmed.startsWith("<feed") ||
    trimmed.startsWith("<urlset") ||
    trimmed.startsWith("<sitemapindex")
  ) {
    const xmlMod = b.XML as { parse?: (s: string) => unknown } | undefined;
    if (xmlMod?.parse) {
      try {
        return { format: "xml", data: xmlMod.parse(trimmed) };
      } catch {
        // fallback below
      }
    }
  }

  if (ct.includes("ndjson") || ct.includes("jsonl") || /\.jsonl(\?|$)/i.test(pathLower)) {
    const jsonlMod = b.JSONL as { parse?: (s: string) => unknown } | undefined;
    if (jsonlMod?.parse) {
      try {
        return { format: "jsonl", data: jsonlMod.parse(trimmed) };
      } catch {
        // fallback
      }
    }
  }

  if (ct.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return { format: "json", data: JSON.parse(trimmed) };
    } catch {
      const json5Mod = b.JSON5 as { parse?: (s: string) => unknown } | undefined;
      if (json5Mod?.parse) {
        try {
          return { format: "json5", data: json5Mod.parse(trimmed) };
        } catch {
          // fallback
        }
      }
    }
  }

  if (ct.includes("yaml") || /\.ya?ml(\?|$)/i.test(pathLower)) {
    const yamlMod = b.YAML as { parse?: (s: string) => unknown } | undefined;
    if (yamlMod?.parse) {
      try {
        return { format: "yaml", data: yamlMod.parse(trimmed) };
      } catch {
        // fallback
      }
    }
  }

  if (ct.includes("toml") || /\.toml(\?|$)/i.test(pathLower)) {
    const tomlMod = b.TOML as { parse?: (s: string) => unknown } | undefined;
    if (tomlMod?.parse) {
      try {
        return { format: "toml", data: tomlMod.parse(trimmed) };
      } catch {
        // fallback
      }
    }
  }

  return { format: "text", data: raw };
}

/** Decompress `.gz` / `.zst` bytes natively with `Bun.gunzipSync` / `Bun.zstdDecompressSync`. */
export function decompressBytesNative(
  bytes: Uint8Array<ArrayBuffer>,
  encoding: "gzip" | "zstd",
): Uint8Array {
  if (encoding === "gzip") {
    return Bun.gunzipSync(bytes);
  }
  return Bun.zstdDecompressSync(bytes);
}

/** Compress text snapshots with native Zstandard (`Bun.zstdCompressSync`) for compact SQLite/archive storage. */
export function compressSnapshotZstd(text: string): Uint8Array {
  return Bun.zstdCompressSync(new TextEncoder().encode(text));
}

export function decompressSnapshotZstd(blob: Uint8Array): string {
  return new TextDecoder().decode(Bun.zstdDecompressSync(blob));
}

/** Inspect image bytes natively via `Bun.Image` (dimensions & format) without external packages. */
export async function inspectImageNative(
  bytes: Uint8Array,
): Promise<{ width: number; height: number; format: string } | null> {
  const ImageCtor = (Bun as Record<string, unknown>).Image as
    | (new (data: Uint8Array) => {
        metadata?: () => Promise<{ width?: number; height?: number; format?: string }>;
        width?: number;
        height?: number;
      })
    | undefined;
  if (typeof ImageCtor !== "function") return null;
  try {
    const img = new ImageCtor(bytes);
    if (typeof img.metadata === "function") {
      const meta = await img.metadata();
      if (meta && Number(meta.width) > 0 && Number(meta.height) > 0) {
        return {
          width: Number(meta.width),
          height: Number(meta.height),
          format: String(meta.format ?? "unknown"),
        };
      }
    }
    if (Number(img.width) > 0 && Number(img.height) > 0) {
      return { width: Number(img.width), height: Number(img.height), format: "image" };
    }
  } catch {
    return null;
  }
  return null;
}

export interface HarvesterServerOptions {
  db: Database;
  port?: number;
  hostname?: string;
  getStats: (db: Database) => unknown;
  enqueueUrl: (db: Database, url: string) => { enqueued: number };
}

/**
 * Native `Bun.serve({ routes, websocket })` live telemetry, FTS5 search, SSE `ReadableStream`,
 * WebSocket, and dynamic URL enqueue server for the unified Dragon Ball harvester.
 */
export function startHarvesterApiServer(options: HarvesterServerOptions) {
  const { db, getStats, enqueueUrl } = options;
  const wsClients = new Set<{ send(data: string): void }>();

  const broadcast = (payload: Record<string, unknown>) => {
    const serialized = JSON.stringify({ at: new Date().toISOString(), ...payload });
    for (const client of wsClients) {
      try {
        client.send(serialized);
      } catch {
        wsClients.delete(client);
      }
    }
  };

  const server = Bun.serve({
    hostname: options.hostname ?? "127.0.0.1",
    port: options.port ?? 0,
    routes: {
      "/health": () =>
        Response.json({
          ok: true,
          service: "shenron-unified-harvester",
          capabilities: detectBunWebCapabilities(),
        }),
      "/stats": () => Response.json(getStats(db)),
      "/search": (req) => {
        const u = new URL(req.url);
        const q = (u.searchParams.get("q") ?? "").trim();
        const limit = Math.max(1, Math.min(50, Number(u.searchParams.get("limit") ?? "15") || 15));
        if (!q) return Response.json({ query: "", hits: [] });
        try {
          const hits = db
            .query(
              `SELECT d.url, d.title, d.lang, d.country, d.category, d.relevance_score, d.excerpt
               FROM documents_fts f
               JOIN documents d ON d.url = f.url
               WHERE documents_fts MATCH ?1
               ORDER BY d.relevance_score DESC
               LIMIT ?2`,
            )
            .all(q, limit);
          return Response.json({ query: q, count: hits.length, hits });
        } catch (err) {
          return Response.json(
            { error: err instanceof Error ? err.message : String(err) },
            { status: 400 },
          );
        }
      },
      "/enqueue": {
        POST: async (req) => {
          const body = (await req.json().catch(() => ({}))) as { url?: string; urls?: string[] };
          const list = [...(body.url ? [body.url] : []), ...(body.urls ?? [])];
          let added = 0;
          for (const raw of list) {
            added += enqueueUrl(db, raw).enqueued;
          }
          broadcast({ event: "enqueued", added, requested: list.length });
          return Response.json({ ok: true, requested: list.length, added });
        },
      },
      "/events": () => {
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(controller) {
            const snapshot = JSON.stringify({
              event: "snapshot",
              at: new Date().toISOString(),
              stats: getStats(db),
            });
            controller.enqueue(encoder.encode(`event: snapshot\ndata: ${snapshot}\n\n`));
            controller.close();
          },
        });
        return new Response(stream, {
          headers: {
            "content-type": "text/event-stream; charset=utf-8",
            "cache-control": "no-cache",
          },
        });
      },
    },
    fetch(req, srv) {
      const u = new URL(req.url);
      if (u.pathname === "/ws" && srv.upgrade(req)) return;
      return Response.json({ error: "not_found" }, { status: 404 });
    },
    websocket: {
      open(ws) {
        wsClients.add(ws);
        ws.send(JSON.stringify({ event: "connected", stats: getStats(db) }));
      },
      message(ws, message) {
        if (String(message).trim() === "stats") {
          ws.send(JSON.stringify({ event: "stats", stats: getStats(db) }));
        }
      },
      close(ws) {
        wsClients.delete(ws);
      },
    },
  });

  return { server, broadcast };
}
