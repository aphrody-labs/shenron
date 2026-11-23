import { inject, singleton } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { embedQueryVector, hybridSearch, tokenize, fold, hitTruthWeight } from "~/lib/rag";
import {
  aggregate,
  parseGold,
  RANKS,
  runCase,
  type CaseResult,
  type GoldCase,
} from "~/lib/rag-eval";
import { CanonService } from "~/services/CanonService";
import { ShenronComputeClient } from "@aphrody/shenron-pipeline/shenron";
import { resolveDataPath, warnIfEphemeral } from "@aphrody/shenron-config/paths";
import { logger } from "~/lib/logger";
import bundledGold from "../../tests/rag-gold.jsonl" with { type: "text" };

const LEGACY_GOLD_PATH = Bun.fileURLToPath(new URL("../../tests/rag-gold.jsonl", import.meta.url));

function goldPath(): string {
  const p = resolveDataPath("ragGold", { env: process.env, legacyDefault: LEGACY_GOLD_PATH });
  warnIfEphemeral(p, process.env, (message) => console.warn(message));
  return p.path;
}

export type { GoldCase };

export interface EvalMetrics {
  cases: number;
  recall: Record<number, number>;
  mrr: number;
  ndcg: number;
  durationMs: number;
  sidecarActive: boolean;
  misses: { q: string; expected: string[]; returnedTitle?: string; returnedScore?: number }[];
}

export interface RagInspection {
  query: string;
  tokens: string[];
  mode: string;
  durationMs: number;
  sidecarActive: boolean;
  results: {
    rowid: number;
    kind: string;
    title: string;
    url: string;
    score: number;
    rerankScore?: number;
    truthMultiplier: number;
    snippet: string;
    isExactSubject: boolean;
  }[];
}

export interface CanonInspection {
  query: string;
  tier: string;
  tierLabel: string;
  score: number;
  verdict: string;
  nature: string;
  toriyamaQuote?: { text: string; source: string; year?: number };
  referencesCount: number;
  planchesCount: number;
  fichesCount: number;
  latencyMs: number;
  sources: string[];
}

export interface MangaInspection {
  query: string;
  count: number;
  latencyMs: number;
  results: {
    series: string;
    volume: string;
    page: number;
    excerpt: string;
    href: string;
    score: number;
  }[];
}

export interface TrainingStats {
  totalChunks: number;
  totalVectors: number;
  totalGoldCases: number;
  totalFeedbacks: number;
  pendingFeedbacks: number;
  goldFeedbacks: number;
  sidecarStatus: "online" | "offline";
  siteApiStatus: "online" | "offline";
  botApiStatus: "online" | "offline";
}

@singleton()
export class TrainingService {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(CanonService) private canon: CanonService,
  ) {}

  async isSidecarOnline(): Promise<boolean> {
    if (process.env.RAG_BACKEND === "shenron") {
      try {
        await new ShenronComputeClient().embed(["ping"]);
        return true;
      } catch {
        return false;
      }
    }
    const vec = await embedQueryVector("ping", 1500);
    return vec !== null && vec.length > 0;
  }

  async loadGoldCases(): Promise<GoldCase[]> {
    const file = Bun.file(goldPath());
    if (await file.exists()) {
      return parseGold(await file.text());
    }
    return parseGold(bundledGold);
  }

  async evaluateRag(
    limit = 25,
    onProgress?: (current: number, total: number) => void,
  ): Promise<EvalMetrics> {
    const t0 = performance.now();
    const all = await this.loadGoldCases();
    const sample = limit > 0 ? all.slice(0, limit) : all;
    const sidecarActive = await this.isSidecarOnline();
    const results: CaseResult[] = [];
    for (let i = 0; i < sample.length; i++) {
      const c = sample[i]!;
      results.push(await runCase(c, (q) => hybridSearch(q, 10)));
      onProgress?.(i + 1, sample.length);
    }
    const agg = aggregate(results);
    const recall: Record<number, number> = {};
    for (const k of RANKS) {
      recall[k] = agg.recall[k] ?? 0;
    }
    const misses = results
      .filter((r) => r.rank === 0)
      .map((r) => ({
        q: r.case.q,
        expected: r.case.expectUrl ?? r.case.expectTitle ?? r.case.expect ?? [],
        returnedTitle: r.top?.[0]?.title,
      }));
    const metrics: EvalMetrics = {
      cases: sample.length,
      recall,
      mrr: agg.mrr,
      ndcg: agg.ndcg,
      durationMs: Math.round(performance.now() - t0),
      sidecarActive,
      misses,
    };
    await this.recordEvalSnapshot(metrics).catch((err) =>
      logger.warn({ err }, "training: recordEvalSnapshot failed"),
    );
    return metrics;
  }

  async recordEvalSnapshot(metrics: EvalMetrics): Promise<unknown> {
    return this.backend.rpcOr("training.recordEval", { metrics }, null);
  }

  async getEvalHistory(limit = 10): Promise<Array<Record<string, unknown>>> {
    return this.backend.rpcOr<Array<Record<string, unknown>>>(
      "training.getEvalHistory",
      { limit },
      [],
    );
  }

  async inspectRag(query: string): Promise<RagInspection> {
    const t0 = performance.now();
    const sidecarActive = await this.isSidecarOnline();
    const out = await hybridSearch(query, 5);
    const tokens = tokenize(query);
    const foldedQ = fold(query);
    return {
      query,
      tokens,
      mode: out.mode,
      durationMs: Math.round(performance.now() - t0),
      sidecarActive,
      results: out.results.map((h) => ({
        rowid: h.rowid,
        kind: h.kind ?? "wiki",
        title: h.title,
        url: h.url,
        score: h.score,
        truthMultiplier: hitTruthWeight(h),
        snippet: h.snippet,
        isExactSubject: fold(h.title) === foldedQ,
      })),
    };
  }

  async inspectCanon(query: string): Promise<CanonInspection | null> {
    const t0 = performance.now();
    const found = await this.canon.verifier(query);
    if (!found) return null;
    const item = found as unknown as Record<string, unknown>;
    return {
      query,
      tier: String(item.tier ?? "CANON_ABSOLU"),
      tierLabel: String(item.tierLabel ?? item.tier ?? "Canon"),
      score: Number(item.score ?? 100),
      verdict: String(item.verdict ?? item.summary ?? ""),
      nature: String(item.nature ?? item.category ?? "œuvre"),
      toriyamaQuote: item.toriyamaQuote as CanonInspection["toriyamaQuote"],
      referencesCount: Array.isArray(item.references) ? item.references.length : 0,
      planchesCount: Array.isArray(item.planches) ? item.planches.length : 0,
      fichesCount: Array.isArray(item.fiches) ? item.fiches.length : 0,
      latencyMs: Math.round(performance.now() - t0),
      sources: Array.isArray(item.sources) ? (item.sources as string[]) : [],
    };
  }

  async inspectManga(
    query: string,
    opts?: number | { limit?: number; series?: string },
  ): Promise<MangaInspection> {
    const t0 = performance.now();
    const limit = typeof opts === "number" ? opts : (opts?.limit ?? 5);
    const res = await this.backend.wiki
      .botSearch(query, { limit, type: "manga" })
      .catch(() => ({ query, hits: [] }));
    return {
      query,
      count: res.hits.length,
      latencyMs: Math.round(performance.now() - t0),
      results: res.hits.map((h, i) => ({
        series: String(h.metadata?.series ?? (typeof opts === "object" ? opts.series : undefined) ?? "dragon-ball"),
        volume: String(h.metadata?.volume ?? "?"),
        page: Number(h.metadata?.page ?? 0),
        excerpt: h.snippet ?? h.content?.slice(0, 200) ?? "",
        href: h.url ?? "",
        score: typeof h.score === "number" ? h.score : 1 / (i + 1),
      })),
    };
  }

  async recordFeedback(data: {
    userId: string;
    query: string;
    userTag?: string;
    type?: string;
    rating?: number;
    expected?: string;
    targetId?: string;
    status?: string;
    comment?: string;
    answer?: string;
    verdict?: "good" | "bad" | "missing";
    expectedUrl?: string;
    note?: string;
  }): Promise<void> {
    await this.backend.rpc("training.recordFeedback", data as unknown as Record<string, unknown>);
  }

  async addGoldCase(
    q: string,
    expectUrl: string[],
    userIdOrTags?: string | string[],
    username?: string,
  ): Promise<boolean> {
    if (!q.trim() || expectUrl.length === 0) return false;
    const tags = Array.isArray(userIdOrTags) ? userIdOrTags : ["discord"];
    const userId = typeof userIdOrTags === "string" ? userIdOrTags : undefined;
    const res = await this.backend.rpcOr<{ added?: boolean } | boolean>(
      "training.addGoldCase",
      { q, expectUrl, tags, userId, username },
      { added: false },
    );
    return typeof res === "boolean" ? res : Boolean(res?.added);
  }

  async getStats(): Promise<TrainingStats> {
    const [sidecarActive, health, remoteStats, goldCases] = await Promise.all([
      this.isSidecarOnline().catch(() => false),
      this.backend.health().catch(() => null),
      this.backend.rpcOr<Record<string, number>>("training.stats", {}, {}),
      this.loadGoldCases().catch(() => []),
    ]);
    return {
      totalChunks: Number(remoteStats.totalChunks ?? 0),
      totalVectors: Number(remoteStats.totalVectors ?? 0),
      totalGoldCases: goldCases.length,
      totalFeedbacks: Number(remoteStats.totalFeedbacks ?? 0),
      pendingFeedbacks: Number(remoteStats.pendingFeedbacks ?? 0),
      goldFeedbacks: Number(remoteStats.goldFeedbacks ?? 0),
      sidecarStatus: sidecarActive ? "online" : "offline",
      siteApiStatus: health?.ok ? "online" : "offline",
      botApiStatus: health?.ok ? "online" : "offline",
    };
  }
}
