/**
 * rag.ts — Zero-DB RAG client delegating retrieval to `apps/server` via `BackendClient`
 * while preserving pure query/tokenization/truth-weight helpers.
 */
import { container } from "tsyringe";
import { e5DirectEmbeddingModel, embedQuery } from "@aphrody/shenron-pipeline/ai/embeddings";
import {
  resolveEmbedBaseUrl,
  resolveEmbeddingSpace,
  resolveRerank,
  type EmbeddingSpace,
} from "@aphrody/shenron-pipeline/ai/config";
import { BackendClient } from "./backend-client";

export type QueryEmbeddingModel = ReturnType<typeof e5DirectEmbeddingModel>;

export interface QueryEmbedding {
  model: QueryEmbeddingModel;
  space: EmbeddingSpace;
  timeoutMs: number;
}

const DEFAULT_EMBED_SPACE: EmbeddingSpace = {
  model: "intfloat/multilingual-e5-small",
  dimensions: 384,
};

export function queryEmbeddingModel(): QueryEmbedding {
  const resolvedSpace = resolveEmbeddingSpace(process.env);
  const space = resolvedSpace.ok ? resolvedSpace.value : DEFAULT_EMBED_SPACE;
  const timeoutMs = Number(process.env.EMBED_TIMEOUT_MS ?? 3000);
  const baseUrlRes = resolveEmbedBaseUrl(process.env);
  const baseUrl = baseUrlRes.ok && baseUrlRes.value ? baseUrlRes.value : "http://127.0.0.1:8080";
  const model = e5DirectEmbeddingModel({ baseUrl }, "query");
  return { model, space, timeoutMs };
}

export async function embedQueryVector(text: string, timeoutMs?: number): Promise<number[] | null> {
  try {
    const cfg = queryEmbeddingModel();
    const res = await embedQuery(cfg.model, text, { timeoutMs: timeoutMs ?? cfg.timeoutMs });
    return res.ok ? res.value : null;
  } catch {
    return null;
  }
}

export interface RagHit {
  rowid: number;
  id?: string | number;
  title: string;
  url: string;
  snippet: string;
  content?: string;
  kind: string;
  sourceId?: string;
  score: number;
  canonTier?: string;
  source?: string;
  metadata?: Record<string, unknown>;
}

export function rerankRequestBody(
  query: string,
  documents: string[],
  model?: string,
): Record<string, unknown> {
  const resolved = resolveRerank(process.env);
  const effectiveModel = model ?? (resolved.ok ? resolved.value?.model : undefined) ?? "reranker";
  return { model: effectiveModel, query, documents };
}

export function rerankScores(payload: unknown, count: number): number[] {
  if (!payload || typeof payload !== "object") return new Array(count).fill(0);
  const rec = payload as Record<string, unknown>;
  const results = Array.isArray(rec.results) ? rec.results : [];
  const out = new Array<number>(count).fill(0);
  for (const item of results) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Record<string, unknown>;
    const idx = Number(entry.index);
    const score = Number(entry.relevance_score ?? entry.score ?? 0);
    if (Number.isInteger(idx) && idx >= 0 && idx < count && Number.isFinite(score)) {
      out[idx] = score;
    }
  }
  return out;
}

export interface SearchOptions {
  kind?: string;
  kinds?: string[];
  lang?: string;
  entity?: string;
  source?: string;
  sourceId?: string;
  strictCanon?: boolean;
  includeDrafts?: boolean;
  rerank?: boolean;
  timeoutMs?: number;
}

const STOPWORDS = new Set([
  "le",
  "la",
  "les",
  "un",
  "une",
  "des",
  "du",
  "de",
  "d",
  "l",
  "et",
  "ou",
  "a",
  "au",
  "aux",
  "en",
  "dans",
  "sur",
  "par",
  "pour",
  "avec",
  "sans",
  "qui",
  "que",
  "quoi",
  "est",
  "sont",
  "c",
  "ce",
  "cette",
  "ces",
  "the",
  "a",
  "an",
  "of",
  "in",
  "on",
  "to",
  "for",
  "is",
  "are",
]);

export function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokenize(raw: string): string[] {
  return fold(raw)
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export function createQueryExpander(groups: string[][]): (raw: string) => string[] {
  const index = new Map<string, string[]>();
  for (const group of groups) {
    const folded = group.map(fold).filter(Boolean);
    for (const term of folded) {
      index.set(term, folded);
    }
  }
  return (raw: string) => {
    const out = new Set<string>(tokenize(raw));
    const foldedRaw = fold(raw);
    for (const [term, synonyms] of index) {
      if (foldedRaw.includes(term)) {
        for (const s of synonyms) {
          for (const tok of tokenize(s)) out.add(tok);
        }
      }
    }
    return [...out];
  };
}

export function exactQueryTerms(raw: string): string[] {
  const out: string[] = [];
  for (const match of raw.matchAll(/"([^"]+)"/g)) {
    const term = fold(match[1] ?? "");
    if (term) out.push(term);
  }
  return out;
}

export function inferSourceHintUrl(raw: string): string | null {
  const q = fold(raw);
  if (q.includes("daizenshuu")) return "/wiki/databooks/daizenshuu";
  if (q.includes("chogashu") || q.includes("chouzenshuu")) return "/wiki/databooks";
  if (q.includes("daima")) return "/wiki/series/daima";
  if (q.includes("xenoverse")) return "/wiki/games/xenoverse-2";
  return null;
}

export function truthWeight(kind?: string | null, url?: string | null): number {
  const k = (kind ?? "").toLowerCase();
  const u = (url ?? "").toLowerCase();
  if (k === "manga" || u.includes("/manga/")) return 1.25;
  if (k === "databook" || u.includes("/databooks/")) return 1.15;
  if (k === "wiki" || k === "character" || k === "episode" || u.startsWith("/wiki/")) return 1.0;
  if (k === "collected" || k === "external") return 0.7;
  return 0.9;
}

export function hitTruthWeight(hit: Pick<RagHit, "kind" | "url" | "sourceId">): number {
  return truthWeight(hit.kind, hit.url);
}

export type RagMode = "hybrid+rerank" | "hybrid" | "lexical";

export async function hybridSearch(
  query: string,
  limit = 5,
  options: SearchOptions = {},
): Promise<{ results: RagHit[]; mode: RagMode }> {
  const backend = container.resolve(BackendClient);
  try {
    const res = await backend.wiki.ragSearch(query, { limit, ...options });
    const hits = (res?.hits ?? []).map((h, i): RagHit => ({
      rowid: typeof h.id === "number" ? h.id : i + 1,
      id: h.id ?? i + 1,
      title: h.title ?? "Sans titre",
      url: h.url ?? "",
      snippet: h.snippet ?? h.content?.slice(0, 240) ?? "",
      content: h.content,
      kind: h.type ?? h.table ?? "wiki",
      sourceId: h.source,
      score: typeof h.score === "number" ? h.score : 1 / (i + 1),
      source: h.source,
      metadata: h.metadata,
    }));
    return { results: hits, mode: "hybrid" };
  } catch {
    try {
      const res = await backend.wiki.botSearch(query, {
        limit,
        type: options.kind,
        lang: options.lang,
      });
      const hits = (res?.hits ?? []).map((h, i): RagHit => ({
        rowid: typeof h.id === "number" ? h.id : i + 1,
        id: h.id ?? i + 1,
        title: h.title ?? "Sans titre",
        url: h.url ?? "",
        snippet: h.snippet ?? h.content?.slice(0, 240) ?? "",
        content: h.content,
        kind: h.type ?? h.table ?? "wiki",
        sourceId: h.source,
        score: typeof h.score === "number" ? h.score : 1 / (i + 1),
        source: h.source,
        metadata: h.metadata,
      }));
      return { results: hits, mode: "lexical" };
    } catch {
      return { results: [], mode: "lexical" };
    }
  }
}

export interface RagContextSource {
  index: number;
  title: string;
  url: string;
  kind?: string;
}

export interface RagContext {
  text: string;
  sources: RagContextSource[];
  mode: RagMode;
  hits: RagHit[];
}

export function absoluteUrl(url: string, siteBase = "https://dragonballfr.com"): string {
  if (!url) return siteBase;
  if (/^https?:\/\//i.test(url)) return url;
  const base = siteBase.replace(/\/+$/, "");
  return `${base}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function buildRagContext(
  q: string,
  limit = 5,
  search: SearchOptions = {},
): Promise<RagContext> {
  const { results, mode } = await hybridSearch(q, limit, search);
  const sources: RagContextSource[] = results.map((h, i) => ({
    index: i + 1,
    title: h.title,
    url: absoluteUrl(h.url),
    kind: h.kind,
  }));
  const text = results
    .map((h, i) => `[${i + 1}] ${h.title}: ${h.content ?? h.snippet}`)
    .join("\n\n");
  return { text, sources, mode, hits: results };
}

export async function generateAnswer(query: string, hits: RagHit[]): Promise<string> {
  const answer = await import("./rag-answer");
  return answer.generateAnswer(query, hits);
}
