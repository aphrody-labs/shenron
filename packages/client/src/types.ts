// SPDX-License-Identifier: Apache-2.0
/**
 * Complete TypeScript types for the Shenron public, site, Rust v1, MCP, and admin HTTP APIs.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";
export type SupportedLocale = "fr" | "en" | "ja";

export interface ErrorEnvelope {
  error: string;
  code?: string;
  message?: string;
  title?: string;
  detail?: string;
  status?: number;
}

export type ApiFailure =
  | { ok: false; kind: "unreachable" | "timeout"; path: string; detail: string }
  | {
      ok: false;
      kind: "http";
      path: string;
      status: number;
      detail: string;
      error?: ErrorEnvelope;
    }
  | { ok: false; kind: "invalid_json"; path: string; detail: string };

export type ApiResult<T> =
  | {
      ok: true;
      value: T;
      status: number;
      etag?: string;
      cached?: boolean;
      headers: Headers;
    }
  | ApiFailure;

export class ShenronApiError extends Error {
  readonly kind: ApiFailure["kind"];
  readonly path: string;
  readonly status?: number;
  readonly detail: string;
  readonly envelope?: ErrorEnvelope;

  constructor(failure: ApiFailure) {
    super(
      failure.kind === "http"
        ? `Shenron API ${failure.status} on ${failure.path}: ${failure.detail}`
        : `Shenron API ${failure.kind} on ${failure.path}: ${failure.detail}`,
    );
    this.name = "ShenronApiError";
    this.kind = failure.kind;
    this.path = failure.path;
    this.detail = failure.detail;
    if (failure.kind === "http") {
      this.status = failure.status;
      this.envelope = failure.error;
    }
  }
}

export interface ShenronClientOptions {
  /** Base URL for site/edge routes (default `https://dragonballfr.com`). */
  baseUrl?: string | URL;
  /**
   * Optional dedicated base URL for native Rust API routes (`/api/v1/*`, `/api/public/vfs/*`, `/api/public/rag/*`).
   * Defaults to `https://api.dragonballfr.com` when `baseUrl` is unset, or inherits `baseUrl` when a custom `baseUrl` is passed.
   */
  apiBaseUrl?: string | URL;
  /** Base URL for the immutable Cloudflare R2 CDN (default `https://cdn.dragonballfr.com`). */
  cdnBaseUrl?: string | URL;
  /** Optional custom `fetch` implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof fetch;
  /** Per-request timeout in milliseconds (default `15000`). */
  timeoutMs?: number;
  /** Max retries for transient GET/HEAD failures (`429`, `502`, `503`, `504`, network; default `2`). */
  retries?: number;
  /** Base backoff delay in milliseconds (default `250`). */
  retryDelayMs?: number;
  /** Enable bounded in-memory ETag `If-None-Match` cache for GET requests (default `true`). */
  etagCache?: boolean;
  /** Max cached ETag entries (default `200`). */
  maxCacheEntries?: number;
  /** Bearer token for owner/reader/user authenticated endpoints. */
  token?: string | (() => string | null | undefined);
  /** Admin Bearer token for `/api/admin/*`, `/api/stats/totals`, `/api/economy/stats`, etc. */
  adminToken?: string | (() => string | null | undefined);
  /** Shared secret for Discord bot gateway calls (`X-Shenron-Bot-Secret`). */
  botSecret?: string | (() => string | null | undefined);
  /** Preferred locale sent via `Accept-Language` (`"fr"`, `"en"`, `"ja"`). */
  locale?: SupportedLocale | string;
  /** Optional custom `User-Agent` header. */
  userAgent?: string;
  /** Additional static headers merged into every request. */
  headers?: Record<string, string>;
  /** Optional hook called before each fetch attempt. */
  onRequest?: (info: { method: HttpMethod; url: URL; attempt: number }) => void;
  /** Optional hook called after each HTTP response. */
  onResponse?: (info: { method: HttpMethod; url: URL; status: number; durationMs: number }) => void;
}

export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];
export type QueryParams = Record<string, QueryValue>;

export interface PaginationQuery extends QueryParams {
  q?: string;
  limit?: number;
  offset?: number;
}

export interface PaginatedResponse<T = Record<string, unknown>> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  [key: string]: unknown;
}

export type WikiCategory =
  | "characters"
  | "sagas"
  | "techniques"
  | "transformations"
  | "races"
  | "items"
  | "locations"
  | "games"
  | "manga"
  | "databooks"
  | "episodes"
  | "movies"
  | "sources"
  | "arcs"
  | "events";

export interface WikiCategorySummary {
  name?: string;
  slug?: string;
  label: string;
  total?: number;
  count?: number;
}

export interface WikiCategoriesResponse {
  categories: WikiCategorySummary[];
}

export interface HealthResponse {
  ok?: boolean;
  status?: string;
  service?: string;
  version?: string;
  runtime?: string;
  database?: { connected?: boolean; latencyMs?: number; [key: string]: unknown };
  cache?: { connected?: boolean; backend?: string; [key: string]: unknown };
  [key: string]: unknown;
}

export interface VfsInfoResponse {
  episodes?: number;
  movies?: number;
  characters?: number;
  sagas?: number;
  mangaVolumes?: number;
  mangaChapters?: number;
  databooks?: number;
  games?: number;
  [key: string]: unknown;
}

export interface SeriesSummary {
  code?: string;
  slug?: string;
  title?: string;
  episodeCount?: number;
  [key: string]: unknown;
}

export interface CanonVerdict {
  query?: string;
  tier?: string;
  score?: number;
  verdict?: string;
  origin?: string;
  references?: Record<string, unknown>[];
  [key: string]: unknown;
}

export interface LexiconEntry {
  id?: string | number;
  ja?: string;
  romaji?: string;
  fr?: string;
  en?: string;
  kind?: string;
  [key: string]: unknown;
}

export interface InterviewSearchResponse {
  q?: string;
  total?: number;
  items?: Record<string, unknown>[];
  results?: Record<string, unknown>[];
  [key: string]: unknown;
}

export interface RagSearchQuery extends QueryParams {
  q: string;
  limit?: number;
  kind?: string;
  mode?: "hybrid" | "lexical";
  maxChars?: number;
}

export interface RagSearchResponse {
  q: string;
  mode: string;
  results: Record<string, unknown>[];
  total?: number;
  [key: string]: unknown;
}

export interface RagContextResponse {
  q?: string;
  mode?: string;
  context: string;
  sources?: Record<string, unknown>[];
  [key: string]: unknown;
}

export interface ChatRequest {
  message: string;
  model?: string;
  conversationId?: string;
  stream?: boolean;
  memoryOptIn?: boolean;
  [key: string]: unknown;
}

export interface ChatStreamEvent {
  id?: string;
  event: string;
  data: unknown;
}

export interface CrunchyrollResolveQuery extends QueryParams {
  episode?: number;
  series?: string;
  number?: number;
  crunchyroll?: string;
}

export interface McpToolDefinition {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpToolListResult {
  tools: McpToolDefinition[];
}

export interface McpToolCallResult {
  content: Array<{ type: string; text?: string; [key: string]: unknown }>;
  isError?: boolean;
  structuredContent?: unknown;
}

export interface McpJsonRpcResponse<T = unknown> {
  jsonrpc: "2.0";
  id: number | string | null;
  result?: T;
  error?: { code: number; message: string; data?: unknown };
}

export interface CdnObjectMetadata {
  url: string;
  contentType: string;
  contentLength: number | null;
  etag?: string;
  sha256?: string;
  cacheControl?: string;
  acceptRanges?: string;
  contentRange?: string;
}

export interface ByteRangeOptions {
  start: number;
  end?: number;
}

export interface AssetCropQuery extends QueryParams {
  chapter?: number;
  page?: number;
  src?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  width?: number;
  height?: number;
  radius?: number;
  inkBorder?: boolean | 0 | 1;
  format?: "svg" | "json";
}

export interface EpisodeClipQuery extends QueryParams {
  episode: number;
  kind?: "frame" | "gif" | "video";
  index?: number;
  duration?: number;
  fps?: number;
  width?: number;
  start?: number;
  end?: number;
}

export interface AssetContextQuery extends QueryParams {
  type?:
    | "character"
    | "episode"
    | "manga"
    | "databook"
    | "movie"
    | "saga"
    | "soundtrack"
    | "item"
    | "dragon"
    | "image";
  id?: string | number;
  slug?: string;
  q?: string;
  src?: string;
  chapter?: number;
  page?: number;
}

export interface AssetComposeQuery extends AssetContextQuery {
  title?: string;
  subtitle?: string;
  description?: string;
  image?: string;
  video?: string;
  audio?: string;
  svg?: string;
  stars?: number;
  theme?: "nuit" | "jour";
  layout?: "card" | "poster" | "sheet";
  embed?: boolean | 0 | 1;
  format?: "svg" | "json";
}

export interface LinkedAssetRecord {
  id: string;
  kind: "image" | "video" | "svg" | "audio";
  role: string;
  label: string;
  url: string;
  mimeType: string;
  source: string;
  context: {
    entityType: string;
    entityId: string;
    title: string;
    subtitle?: string | null;
    series?: string | null;
    saga?: string | null;
    canon?: string | null;
    webUrl?: string | null;
    apiUrl?: string | null;
  };
  cropUrl?: string;
  composeUrl?: string;
  meta?: Record<string, string | number | boolean | null>;
}

export interface AssetContextBundleResponse {
  entity: {
    type: string;
    id: string;
    slug?: string | null;
    title: string;
    titleJa?: string | null;
    subtitle?: string | null;
    description?: string | null;
    series?: string | null;
    saga?: string | null;
    canon?: string | null;
    tags: string[];
    facts: Array<{ label: string; value: string }>;
    webUrl: string;
    apiUrl: string;
  };
  assets: {
    all: LinkedAssetRecord[];
    byKind: Record<"image" | "video" | "svg" | "audio", LinkedAssetRecord[]>;
    counts: Record<"image" | "video" | "svg" | "audio" | "total", number>;
  };
  render: {
    cardSvg: string;
    posterSvg: string;
    sheetSvg: string;
    embedCardSvg: string;
  };
}

export type PluginExportFormat = "claude" | "openai" | "agy" | "json" | string;
export type SiteConfigSection = "launch" | "chronology" | "banners" | "home" | "theme" | "canon";

export type GalleryMediaKind = "image" | "video" | "svg" | "community";
export type GalleryLinkedFilter = "all" | "linked" | "orphan";
export type GallerySort =
  | "relevance"
  | "newest"
  | "oldest"
  | "title_asc"
  | "title_desc"
  | "series"
  | "entity";

export interface GalleryQuery {
  q?: string;
  kind?: "all" | GalleryMediaKind;
  entity?: string;
  series?: string;
  linked?: GalleryLinkedFilter;
  bucket?: string;
  sort?: GallerySort;
  page?: number;
  offset?: number;
  limit?: number;
  [key: string]: string | number | boolean | null | undefined;
}

export interface GalleryFacets {
  byKind: Record<string, number>;
  byEntity: Record<string, number>;
  bySeries: Record<string, number>;
  byLinked: { all: number; linked: number; orphan: number };
  byBucket: Record<string, number>;
}

export interface GallerySearchResult {
  total: number;
  limit: number;
  offset: number;
  page: number;
  totalPages: number;
  hasMore: boolean;
  query: string | null;
  sort: GallerySort;
  counts: Record<string, number>;
  facets: GalleryFacets;
  items: Record<string, unknown>[];
}

export interface ToriyamaIconQuery {
  size?: number;
  variant?: "outline" | "duotone" | "ink";
  stroke?: number;
  color?: string;
  accent?: string;
  [key: string]: string | number | boolean | null | undefined;
}

export interface ToriyamaIconCatalogItem {
  id: string;
  label: string;
  labelJa: string;
  category: string;
  volume: number;
  chapter: number;
  tags: string[];
  url: string;
  params: string[];
}

export interface ToriyamaSvgCatalogResponse {
  assets: Record<string, unknown>[];
  iconCount?: number;
  icons?: ToriyamaIconCatalogItem[];
}

export interface DbCatalogResponse {
  available: boolean;
  tables: Record<string, unknown>[];
  endpoints?: Record<string, string>;
  [key: string]: unknown;
}

export interface ProtocolsResponse {
  http?: Record<string, unknown>;
  compression?: string[];
  downloaders?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface AssetProbeResponse {
  ok: boolean;
  url: string;
  status?: number;
  contentType?: string;
  contentLength?: number | null;
  acceptRanges?: boolean;
  [key: string]: unknown;
}
