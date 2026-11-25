/**
 * semantic-cache.ts — Bounded in-process semantic cache (zero Redis, zero DB).
 */
import { createHash } from "node:crypto";
import { ShenronComputeClient } from "@aphrody/shenron-pipeline/shenron";
import { embedQueryVector } from "./rag";

export interface SemanticCacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", seconds: number): Promise<unknown>;
  zadd(key: string, score: number, member: string): Promise<unknown>;
  zrange(key: string, start: number, stop: number): Promise<string[]>;
  zcard(key: string): Promise<number>;
  zrem(key: string, member: string): Promise<unknown>;
  del(key: string): Promise<unknown>;
  hincrby(key: string, field: string, increment: number): Promise<unknown>;
}

/** In-memory TTL + bounded sorted-set implementation of {@link SemanticCacheStore}. */
export function createMemorySemanticCacheStore(): SemanticCacheStore {
  const strings = new Map<string, { value: string; expiresAt: number }>();
  const zsets = new Map<string, Map<string, number>>();
  const hashes = new Map<string, Map<string, number>>();

  const readString = (key: string): string | null => {
    const entry = strings.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      strings.delete(key);
      return null;
    }
    return entry.value;
  };

  return {
    get: async (key) => readString(key),
    set: async (key, value, _mode, seconds) => {
      strings.set(key, { value, expiresAt: Date.now() + seconds * 1000 });
    },
    zadd: async (key, score, member) => {
      let set = zsets.get(key);
      if (!set) {
        set = new Map();
        zsets.set(key, set);
      }
      set.set(member, score);
    },
    zrange: async (key, start, stop) => {
      const set = zsets.get(key);
      if (!set) return [];
      const ordered = [...set.entries()].toSorted((a, b) => a[1] - b[1]).map(([m]) => m);
      const len = ordered.length;
      const s = start < 0 ? Math.max(0, len + start) : start;
      const e = stop < 0 ? len + stop : stop;
      if (s > e || s >= len) return [];
      return ordered.slice(s, e + 1);
    },
    zcard: async (key) => zsets.get(key)?.size ?? 0,
    zrem: async (key, member) => {
      zsets.get(key)?.delete(member);
    },
    del: async (key) => {
      strings.delete(key);
    },
    hincrby: async (key, field, increment) => {
      let hash = hashes.get(key);
      if (!hash) {
        hash = new Map();
        hashes.set(key, hash);
      }
      const next = (hash.get(field) ?? 0) + increment;
      hash.set(field, next);
      return next;
    },
  };
}

let defaultStore: SemanticCacheStore | undefined;
function memoryStore(): SemanticCacheStore {
  defaultStore ??= createMemorySemanticCacheStore();
  return defaultStore;
}

const EMBED_TIMEOUT_MS = Number(process.env.EMBED_TIMEOUT_MS ?? 3000);
const CACHE_SIMILARITY_THRESHOLD = Number(process.env.SEMANTIC_CACHE_THRESHOLD ?? 0.97);
const MAX_CACHE_SIZE = 500;
const CACHE_TTL_SECONDS = 12 * 60 * 60;

function md5(text: string): string {
  return createHash("md5").update(text.toLowerCase().trim()).digest("hex");
}

function cosineSimilarity(a: Float32Array | number[], b: Float32Array | number[]): number {
  if (a.length !== b.length) return -1;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = a.length;
  for (let i = 0; i < len; i++) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function cachePrefix(persona: string): string {
  const backendPrefix =
    process.env.RAG_BACKEND === "shenron"
      ? `dbz:scache:shenron:${persona}`
      : `dbz:scache:${persona}`;
  return `${backendPrefix}:v4`;
}

async function embedText(text: string): Promise<number[] | null> {
  if (process.env.RAG_BACKEND === "shenron") {
    try {
      const client = new ShenronComputeClient();
      const [vec] = await client.embed([text]);
      return vec ?? null;
    } catch {
      return null;
    }
  }
  return embedQueryVector(text, EMBED_TIMEOUT_MS);
}

export interface SemanticCacheHit {
  answer: string;
  similarity: number;
  cachedQuery: string;
}

export interface SemanticCacheDependencies {
  store?: SemanticCacheStore;
  embed?: (text: string) => Promise<number[] | null>;
}

interface CacheEntry {
  query: string;
  answer: string;
  vector: number[];
  scope: string;
  createdAt: number;
}

export async function getSemanticCache(
  query: string,
  persona: string,
  scope = "",
  deps: SemanticCacheDependencies = {},
): Promise<SemanticCacheHit | null> {
  const store = deps.store ?? memoryStore();
  const embed = deps.embed ?? embedText;
  const prefix = cachePrefix(persona);
  const exactKey = `${prefix}:entry:${md5(`${scope}\0${query}`)}`;

  const exactRaw = await store.get(exactKey);
  if (exactRaw) {
    try {
      const parsed = JSON.parse(exactRaw) as CacheEntry;
      if (parsed.scope === scope) {
        return { answer: parsed.answer, similarity: 1, cachedQuery: parsed.query };
      }
    } catch {
      // ignore corrupted entry
    }
  }

  const vector = await embed(query);
  if (!vector || vector.length === 0) return null;

  const indexKey = `${prefix}:index`;
  const keys = await store.zrange(indexKey, 0, -1);
  let best: SemanticCacheHit | null = null;
  for (const key of keys) {
    const raw = await store.get(key);
    if (!raw) {
      await store.zrem(indexKey, key);
      continue;
    }
    try {
      const entry = JSON.parse(raw) as CacheEntry;
      if (entry.scope !== scope) continue;
      const sim = cosineSimilarity(vector, entry.vector);
      if (sim >= CACHE_SIMILARITY_THRESHOLD && (!best || sim > best.similarity)) {
        best = { answer: entry.answer, similarity: sim, cachedQuery: entry.query };
      }
    } catch {
      // ignore corrupted entry
    }
  }
  return best;
}

export async function setSemanticCache(
  query: string,
  answer: string,
  persona: string,
  scope = "",
  deps: SemanticCacheDependencies = {},
): Promise<void> {
  const store = deps.store ?? memoryStore();
  const embed = deps.embed ?? embedText;
  const vector = await embed(query);
  if (!vector || vector.length === 0) return;

  const prefix = cachePrefix(persona);
  const entryKey = `${prefix}:entry:${md5(`${scope}\0${query}`)}`;
  const indexKey = `${prefix}:index`;
  const entry: CacheEntry = {
    query,
    answer,
    vector,
    scope,
    createdAt: Date.now(),
  };

  await store.set(entryKey, JSON.stringify(entry), "EX", CACHE_TTL_SECONDS);
  await store.zadd(indexKey, entry.createdAt, entryKey);

  const size = await store.zcard(indexKey);
  if (size > MAX_CACHE_SIZE) {
    const victims = await store.zrange(indexKey, 0, size - MAX_CACHE_SIZE - 1);
    for (const v of victims) {
      await store.zrem(indexKey, v);
      await store.del(v);
    }
  }
}
