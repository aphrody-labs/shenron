/**
 * llm.ts — Conversational replies grounded on RAG hits (zero SQLite, zero Redis).
 */
import { ShenronComputeClient } from "@aphrody/shenron-pipeline/shenron";
import { PUBLIC_RAG_CHAT_MAX_OUTPUT_TOKENS } from "@aphrody/shenron-config/chat-model";
import { createOpenAICompatibleChat } from "@aphrody/shenron-pipeline/ai/provider";
import { createShenronChatModel } from "@aphrody/shenron-pipeline/ai/chat";
import {
  chatTimeoutMs,
  resolveChatModel,
  resolveDirectChat,
} from "@aphrody/shenron-pipeline/ai/config";
import {
  createNativeShenronChatModel,
  SHENRON_NATIVE_MODEL,
} from "@aphrody/shenron-pipeline/ai/native";
import {
  generateGroundedAnswer,
  type GroundedAnswer,
  type GroundedHit,
} from "@aphrody/shenron-pipeline/ai/generate";
import {
  rankHitsForContext,
  resolveAnswerLang,
  stripCitationMarkers,
} from "@aphrody/shenron-pipeline/ai/grounding";
import type {
  ChunkContentPort,
  ConcurrencyPort,
  HistoryPort,
  HistoryTurn,
  SemanticCachePort as GroundedCachePort,
} from "@aphrody/shenron-pipeline/ai/ports";
import {
  isChitchat as sharedIsChitchat,
  PROMPT_VERSION,
  isFallbackAnswer as sharedIsFallbackAnswer,
  PERSONAS,
  resolvePersona,
} from "@aphrody/shenron-pipeline/ai/prompts";
import type { HomePersona } from "@aphrody/shenron-pipeline/ai/prompts";
import type { RagHit } from "./rag";
import { judgePublicChatHits, jevSourceKind, type ChatJevPort } from "@aphrody/shenron-api/chat";
import { botChatJev } from "./jev";

export interface LlmOptions {
  jev?: ChatJevPort | null;
  sessionId?: string;
  cache?: SemanticCachePort;
  lang?: string;
  homePersona?: HomePersona | null;
  systemNote?: string;
  memories?: string;
  maxTokens?: number;
  timeoutMs?: number;
  abortSignal?: AbortSignal;
}

type SemanticCachePort = Pick<
  typeof import("./semantic-cache"),
  "getSemanticCache" | "setSemanticCache"
>;

const MAX_CONCURRENCY = Number(process.env.LLM_MAX_CONCURRENCY ?? 3);
const HISTORY_TURNS = Number(process.env.LLM_HISTORY_TURNS ?? 6);
const HISTORY_TTL_MS = 6 * 60 * 60 * 1000;
const HISTORY_MAX_SESSIONS = 1024;
const CONTEXT_CHARS_PER_HIT = Number(process.env.LLM_CONTEXT_CHARS_PER_HIT ?? 700);
const CONTEXT_CHARS_TOTAL = Number(process.env.LLM_CONTEXT_CHARS_TOTAL ?? 3200);

export function persona(id: string): string {
  return resolvePersona(id);
}

export function isFallbackAnswer(answer: string): boolean {
  return sharedIsFallbackAnswer(answer);
}

export function isChitchat(q: string): boolean {
  return sharedIsChitchat(q);
}

let active = 0;
const waiters: Array<() => void> = [];
async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENCY) await new Promise<void>((r) => waiters.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiters.shift()?.();
  }
}

const concurrencyPort: ConcurrencyPort = { run: (fn) => withSlot(fn) };

// Bounded in-process conversation memory (replaces external Redis)
const sessionHistory = new Map<string, { turns: HistoryTurn[]; expiresAt: number }>();

function createMemoryHistoryPort(): HistoryPort {
  return {
    async load(sessionId, turns) {
      const entry = sessionHistory.get(sessionId);
      if (!entry) return [];
      if (entry.expiresAt <= Date.now()) {
        sessionHistory.delete(sessionId);
        return [];
      }
      return entry.turns.slice(-turns);
    },
    async append(sessionId, { q, a }) {
      const now = Date.now();
      const existing = sessionHistory.get(sessionId);
      const turns = existing && existing.expiresAt > now ? existing.turns : [];
      turns.push({ role: "user", content: q }, { role: "assistant", content: a });
      const trimmed = turns.slice(-HISTORY_TURNS * 2);
      sessionHistory.delete(sessionId);
      if (sessionHistory.size >= HISTORY_MAX_SESSIONS) {
        const oldest = sessionHistory.keys().next().value;
        if (oldest) sessionHistory.delete(oldest);
      }
      sessionHistory.set(sessionId, { turns: trimmed, expiresAt: now + HISTORY_TTL_MS });
    },
  };
}

const memoryHistoryPort = createMemoryHistoryPort();

const emptyChunkPort: ChunkContentPort = {
  async contentFor() {
    return new Map<string, string>();
  },
};

function semanticCachePort(cache: SemanticCachePort, pid: string): GroundedCachePort {
  const evidence = (scope: string) =>
    scope.startsWith(`${pid}:`) ? scope.slice(pid.length + 1) : scope;
  return {
    async lookup(scope, question) {
      const hit = await cache.getSemanticCache(question, pid, evidence(scope));
      return hit?.answer ?? null;
    },
    async store(scope, question, answer) {
      await cache.setSemanticCache(question, answer, pid, evidence(scope));
    },
  };
}

const lazySemanticCache: SemanticCachePort = {
  getSemanticCache: async (...args) => (await import("./semantic-cache")).getSemanticCache(...args),
  setSemanticCache: async (...args) => (await import("./semantic-cache")).setSemanticCache(...args),
};

function shenronModel(): string {
  return resolveChatModel(process.env);
}

export function rankRagHits<T extends RagHit>(hits: readonly T[]): T[] {
  const byId = new Map(hits.map((h, i) => [`${i}`, h]));
  const ranked = rankHitsForContext(
    hits.map((h, i) => ({
      id: `${i}`,
      title: h.title,
      url: h.url,
      ...(h.content ? { content: h.content } : {}),
      snippet: h.snippet,
      ...(h.sourceId ? { sourceId: h.sourceId } : {}),
      kind: h.kind,
    })),
  );
  return ranked.map((h) => byId.get(h.id)!);
}

export async function generateLlmAnswer(
  query: string,
  hits: RagHit[],
  personaId = "shenron",
  opts: LlmOptions = {},
): Promise<string> {
  const result = await generateLlmGrounded(query, hits, personaId, opts);
  return stripCitationMarkers(result.answer);
}

export async function generateLlmGrounded(
  query: string,
  hits: RagHit[],
  personaId = "shenron",
  opts: LlmOptions = {},
): Promise<GroundedAnswer> {
  const pid = resolvePersona(personaId);
  const jev = opts.jev === undefined ? botChatJev(process.env) : opts.jev;
  if (jev && !isChitchat(query)) {
    const judged = await judgePublicChatHits(
      query,
      hits,
      (hit, index) => ({
        id: String(index),
        text: hit.content || hit.snippet,
        source_kind: jevSourceKind(hit.kind ?? "wiki"),
        public: false,
        url: hit.url,
        retrieval_score: hit.score,
      }),
      jev,
      opts.abortSignal ?? new AbortController().signal,
    );
    hits = judged.hits;
  }

  let model: Parameters<typeof generateGroundedAnswer>[0]["model"] | null = null;
  try {
    const backend = process.env.SHENRON_INFERENCE ?? "native";
    if (backend === "native") {
      model = createNativeShenronChatModel({
        model: process.env.SHENRON_NATIVE_CHAT_MODEL || SHENRON_NATIVE_MODEL,
        ...(process.env.SHENRON_NATIVE_LORA ? { lora: process.env.SHENRON_NATIVE_LORA } : {}),
      });
    } else if (backend === "http") {
      const direct = resolveDirectChat(process.env);
      if (!direct.ok)
        throw new Error(direct.issues.map((i) => `${i.name} ${i.problem}`).join("; "));
      model = direct.value
        ? createOpenAICompatibleChat({
            baseUrl: direct.value.baseUrl,
            modelId: direct.value.model,
            ...(direct.value.apiKey ? { token: direct.value.apiKey } : {}),
          })
        : createShenronChatModel(new ShenronComputeClient().compute, {
            modelId: shenronModel(),
          });
    } else {
      throw new Error("SHENRON_INFERENCE must be native or http");
    }
  } catch (err) {
    console.error(
      "[LLM] Generation setup failed:",
      err instanceof Error ? err.message : String(err),
    );
  }

  const groundedHits: GroundedHit[] = hits.map((h) => ({
    id: String(h.rowid),
    title: h.title,
    url: h.url,
    ...(h.content ? { content: h.content } : {}),
    snippet: h.snippet,
    ...(h.sourceId ? { sourceId: h.sourceId } : {}),
    kind: h.kind,
  }));

  if (!model) {
    const fallback = PERSONAS[pid].fallback;
    if (opts.sessionId) {
      await memoryHistoryPort
        .append(opts.sessionId, { q: query, a: fallback })
        .catch(() => undefined);
    }
    return {
      answer: fallback,
      fallback: true,
      cached: false,
      promptVersion: PROMPT_VERSION,
      citations: [],
      refusal: false,
      lang: resolveAnswerLang(query, opts.lang),
      uncovered: [],
    };
  }

  return generateGroundedAnswer({
    model,
    maxOutputTokens: opts.maxTokens ?? PUBLIC_RAG_CHAT_MAX_OUTPUT_TOKENS,
    persona: pid,
    strict: true,
    question: query,
    hits: groundedHits,
    chunks: emptyChunkPort,
    history: memoryHistoryPort,
    ...(process.env.SHENRON_INFERENCE === "http"
      ? { cache: semanticCachePort(opts.cache ?? lazySemanticCache, pid) }
      : {}),
    concurrency: concurrencyPort,
    ...(opts.sessionId ? { sessionId: opts.sessionId } : {}),
    contextLimits: { perHit: CONTEXT_CHARS_PER_HIT, total: CONTEXT_CHARS_TOTAL },
    historyTurns: HISTORY_TURNS,
    ...(opts.lang ? { lang: opts.lang } : {}),
    ...(opts.homePersona ? { homePersona: opts.homePersona } : {}),
    ...(opts.systemNote ? { systemNote: opts.systemNote } : {}),
    ...(opts.memories ? { memories: opts.memories } : {}),
    abortSignal: opts.abortSignal
      ? AbortSignal.any([
          opts.abortSignal,
          AbortSignal.timeout(opts.timeoutMs ?? chatTimeoutMs(shenronModel())),
        ])
      : AbortSignal.timeout(opts.timeoutMs ?? chatTimeoutMs(shenronModel())),
    onError: (stage, err) => {
      const message = err instanceof Error ? err.message : String(err);
      if (stage === "generate") console.error("[LLM] Generation failed:", message);
      else if (stage === "cache") console.error("[LLM] Semantic cache error:", message);
    },
  });
}
