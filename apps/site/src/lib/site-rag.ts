import "server-only";
import { PUBLIC_RAG_CHAT_MAX_OUTPUT_TOKENS } from "@aphrody/shenron-config/chat-model";
import {
  AiConfigError,
  chatTimeoutMs,
  resolveChatModel,
  resolveDirectChat,
} from "@aphrody/shenron-pipeline/ai/config";
import {
  ShenronComputeClient,
  shenronComputeFromChat,
  type ShenronRagHit,
  type ChatFn,
} from "@aphrody/shenron-pipeline/shenron/compute";
import { buildGroundingInstructions, resolvePersona } from "@aphrody/shenron-pipeline/ai/prompts";
import {
  createOpenAICompatibleChat,
  createShenronProvider,
} from "@aphrody/shenron-pipeline/ai/provider";
import { generateText } from "ai";
import { judgePublicChatHits, jevSourceKind } from "@aphrody/shenron-api/chat";
import { siteChatJev } from "./jev";

export function usesShenronRag(): boolean {
  return process.env.RAG_BACKEND === "shenron";
}

function cfAccessFetcher(env: NodeJS.ProcessEnv): typeof fetch | undefined {
  const clientId = env.CF_ACCESS_CLIENT_ID?.trim();
  const clientSecret = env.CF_ACCESS_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return undefined;
  return Object.assign(
    (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (!headers.has("CF-Access-Client-Id")) headers.set("CF-Access-Client-Id", clientId);
      if (!headers.has("CF-Access-Client-Secret"))
        headers.set("CF-Access-Client-Secret", clientSecret);
      return fetch(input, { ...init, headers });
    },
    { preconnect: fetch.preconnect },
  );
}

function shenronBaseUrl(env: NodeJS.ProcessEnv): string | undefined {
  for (const key of ["SHENRON_AI_HTTP_URL", "SHENRON_API_URL", "SHENRON_HOST_URL"] as const) {
    const raw = env[key]?.trim();
    if (raw && raw !== "undefined" && raw !== "null") return raw;
  }
  return undefined;
}

function shenronComputeToken(env: NodeJS.ProcessEnv): string | undefined {
  for (const key of [
    "SHENRON_AI_HTTP_TOKEN",
    "SHENRON_API_TOKEN",
    "SHENRON_BOT_API_TOKEN",
    "SHENRON_ADMIN_TOKEN",
  ] as const) {
    const raw = env[key]?.trim();
    if (raw && raw !== "undefined" && raw !== "null") return raw;
  }
  return undefined;
}

function tryShenronRagClient(): ShenronComputeClient | null {
  const baseUrl = shenronBaseUrl(process.env);
  const token = shenronComputeToken(process.env);
  if (!baseUrl || !token) return null;
  const fetcher = cfAccessFetcher(process.env);
  return new ShenronComputeClient({
    baseUrl,
    token,
    ...(fetcher ? { fetcher } : {}),
  });
}

async function fetchPublicRagSearch(
  query: string,
  limit: number,
  filters: { lang?: string; entity?: string; sourceId?: string },
  signal?: AbortSignal,
): Promise<{ q: string; mode: string; results: ShenronRagHit[] }> {
  const baseUrl = shenronBaseUrl(process.env);
  if (!baseUrl) {
    throw new Error(
      "SHENRON_API_URL or SHENRON_HOST_URL must be configured when RAG_BACKEND=shenron",
    );
  }
  const url = new URL("/api/public/rag/search", baseUrl);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(limit));
  if (filters.lang) url.searchParams.set("lang", filters.lang);
  if (filters.entity) url.searchParams.set("entity", filters.entity);
  if (filters.sourceId) url.searchParams.set("sourceId", filters.sourceId);
  const fetcher = cfAccessFetcher(process.env) ?? fetch;
  const res = await fetcher(url.href, {
    headers: { Accept: "application/json" },
    ...(signal ? { signal } : {}),
  });
  if (!res.ok) {
    throw new Error(`Public RAG search failed with HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    results?: Array<{
      rowid?: number;
      sourceId?: string;
      title: string;
      url: string;
      snippet: string;
      content?: string;
      score: number;
      kind: string;
      lang?: string;
    }>;
    mode?: string;
  };
  const results: ShenronRagHit[] = (data.results ?? []).map((hit) => {
    const entry: ShenronRagHit = {
      sourceId: hit.sourceId ?? (hit.rowid !== undefined ? `shenron:${hit.rowid}` : undefined),
      title: hit.title,
      url: hit.url,
      snippet: hit.snippet,
      score: hit.score,
      kind: hit.kind,
    };
    if (hit.content) entry.content = hit.content;
    if (hit.lang) entry.lang = hit.lang;
    return entry;
  });
  return { q: query, mode: data.mode ?? "lexical", results };
}

export async function searchShenronRag(
  query: string,
  limit: number,
  filters: { lang?: string; entity?: string; sourceId?: string } = {},
  client = tryShenronRagClient(),
): Promise<{ q: string; mode: string; results: ShenronRagHit[] }> {
  if (!client) {
    return fetchPublicRagSearch(query, limit, filters);
  }
  const { results, mode } = await client.ragSearchWithMode(query, limit, filters);
  return { q: query, mode, results };
}

/**
 * Fournisseur Shenron dont le modèle `chat` passe par la fonction injectée : le serveur
 * de chat direct (Gemma 4 E2B préchargé du vps, `SHENRON_AI_CHAT_BASE_URL`) s'il est
 * déclaré, sinon la façade `shenron-ai-http` (ou un double de test).
 */
function chatProvider(chat: ChatFn, chatModel: string) {
  return createShenronProvider(
    { embed: null, chatModel },
    { compute: shenronComputeFromChat(chat) },
  );
}

export async function chatShenronRag(
  query: string,
  persona: string,
  options: {
    context?: string;
    lang?: string;
    entity?: string;
    sourceId?: string;
    signal?: AbortSignal;
  } = {},
  client: ShenronComputeClient | null = tryShenronRagClient(),
): Promise<{ answer: string; hits: ShenronRagHit[]; mode: string }> {
  const { results, mode } = client
    ? await client.ragSearchWithMode(query, 5, {
        lang: options.lang,
        entity: options.entity,
        sourceId: options.sourceId,
      })
    : await fetchPublicRagSearch(
        query,
        5,
        { lang: options.lang, entity: options.entity, sourceId: options.sourceId },
        options.signal,
      );
  let hits = results;
  const jev = siteChatJev(process.env);
  if (jev) {
    const judged = await judgePublicChatHits(
      query,
      hits,
      (hit, index) => ({
        id: String(index),
        text: hit.content || hit.snippet,
        source_kind: jevSourceKind(hit.kind),
        // The existing remote RAG wire carries no public visibility evidence.
        public: false,
        url: hit.url,
        retrieval_score: hit.score,
      }),
      jev,
      options.signal ?? new AbortController().signal,
    );
    hits = judged.hits;
    console.error(JSON.stringify({ event: "shenron.chat.jev", ...judged.tool }));
  }
  if (hits.length === 0 && !options.context?.trim()) return { answer: "", hits, mode };
  const sources = hits
    .slice(0, 5)
    .map(
      (hit, index) =>
        `[${index + 1}] ${hit.title}\n${(hit.content || hit.snippet).slice(0, 700)}\nSource: ${hit.url}`,
    )
    .join("\n\n");
  const context = options.context?.trim()
    ? `[Page consultée] ${options.context.trim().slice(0, 1500)}\n\n${sources}`
    : sources;
  // Serveur direct déclaré (SHENRON_AI_CHAT_BASE_URL), sinon shenron-ai-http ; modèle :
  // `SHENRON_AI_CHAT_MODEL`, puis les alias hérités (résolveur unique @aphrody/shenron-pipeline/ai/config).
  const direct = resolveDirectChat(process.env);
  if (!direct.ok) throw new AiConfigError("direct chat server", direct.issues);
  const fetcher = cfAccessFetcher(process.env);
  if (!direct.value && !client) {
    const baseUrl = shenronBaseUrl(process.env);
    if (!baseUrl) {
      throw new Error("SHENRON_AI_CHAT_BASE_URL or SHENRON_API_URL must be configured");
    }
    const res = await (fetcher ?? fetch)(new URL("/api/public/rag/chat", baseUrl).href, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        q: query,
        persona,
        ...(options.context ? { context: options.context } : {}),
        ...(options.lang ? { lang: options.lang } : {}),
        ...(options.entity ? { entity: options.entity } : {}),
        ...(options.sourceId ? { sourceId: options.sourceId } : {}),
      }),
      ...(options.signal ? { signal: options.signal } : {}),
    });
    if (!res.ok) throw new Error(`Public RAG chat failed with HTTP ${res.status}`);
    const data = (await res.json()) as { answer?: string; hits?: ShenronRagHit[]; mode?: string };
    return { answer: data.answer ?? "", hits: data.hits ?? hits, mode: data.mode ?? mode };
  }
  const model = direct.value
    ? createOpenAICompatibleChat({
        baseUrl: direct.value.baseUrl,
        modelId: direct.value.model,
        ...(direct.value.apiKey ? { token: direct.value.apiKey } : {}),
        ...(fetcher ? { fetch: fetcher } : {}),
      })
    : chatProvider(
        (messages, id) => client!.chat(messages, id),
        resolveChatModel(process.env),
      ).languageModel("chat");
  const pid = resolvePersona(persona);
  const instructions = buildGroundingInstructions(pid, "site-short");
  const { text } = await generateText({
    model,
    maxOutputTokens: PUBLIC_RAG_CHAT_MAX_OUTPUT_TOKENS,
    abortSignal: AbortSignal.any([
      AbortSignal.timeout(chatTimeoutMs(direct.value?.model ?? resolveChatModel(process.env))),
      ...(options.signal ? [options.signal] : []),
    ]),
    instructions,
    messages: [{ role: "user", content: `Sources :\n${context}\n\nQuestion : ${query}` }],
    maxRetries: 0,
  });
  return { answer: text, hits, mode };
}
