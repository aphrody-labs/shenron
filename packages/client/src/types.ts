// SPDX-License-Identifier: Apache-2.0
/**
 * Complete TypeScript types for the Shenron public, site, Rust v1, MCP, and admin HTTP APIs.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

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
  | { ok: true; value: T; status: number; etag?: string; headers: Headers }
  | ApiFailure;

export interface ShenronClientOptions {
  /** Base URL of the Shenron API (default `https://dragonballfr.com`). */
  baseUrl?: string | URL;
  /** Optional custom `fetch` implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof fetch;
  /** Per-request timeout in milliseconds (default `15000`). */
  timeoutMs?: number;
  /** Bearer token for owner/reader/user authenticated endpoints. */
  token?: string | (() => string | null | undefined);
  /** Admin Bearer token for `/api/admin/*`, `/api/stats/totals`, `/api/economy/stats`, etc. */
  adminToken?: string | (() => string | null | undefined);
  /** Preferred locale sent via `Accept-Language` (e.g. `"fr"`, `"en"`, `"ja"`). */
  locale?: string;
  /** Optional custom `User-Agent` header. */
  userAgent?: string;
  /** Additional static headers merged into every request. */
  headers?: Record<string, string>;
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
  [key: string]: unknown;
}

export interface RagSearchQuery extends QueryParams {
  q: string;
  limit?: number;
  kind?: string;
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

export interface McpJsonRpcResponse<T = unknown> {
  jsonrpc: "2.0";
  id: number | string | null;
  result?: T;
  error?: { code: number; message: string; data?: unknown };
}

export type SiteConfigSection = "launch" | "chronology" | "banners" | "home" | "theme" | "canon";
