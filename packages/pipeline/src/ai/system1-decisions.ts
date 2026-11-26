// SPDX-License-Identifier: Apache-2.0
/**
 * Shenron System 1 Decision Engine (`shenron-jev` protocol).
 *
 * Unifies typed, confidence-gated System 1 decisions across ALL Shenron editorial
 * and ingestion workflows with automatic multi-transport resolution:
 *   1. Native Rust `bun:ffi` (`@aphrody/shenron-native/worker` -> `libshenron_ffi.so` ABI 6)
 *   2. Direct TypeSafe / `llama-server` Provider (`configuredProvider(env)`)
 *   3. Python PyO3/ctypes bridge (`SHENRON_PYTHON_BACKEND_URL/api/decision/decide`)
 *   4. Strict abstention (never fabricates facts or bypasses editorial freezes)
 *
 * Seven covered domains:
 *   - `crawl`     : URL/page relevance, crawl depth action, source authority, Dragon Ball domain
 *   - `index`     : DB/wiki promotion action, primary entity focus, freshness
 *   - `rag`       : passage reranking + prompt-injection filtering (Rust `jev_rerank`) + answerability
 *   - `canon`     : canon evidence relation (`supported | contradicted | not_established | continuity_mismatch`)
 *   - `wiki`      : wiki draft readiness, citation integrity, French encyclopedic tone audit
 *   - `manga`     : Japanese OCR quality, French translation fidelity, edition alignment
 *   - `databook`  : scan provenance grade, fact extractability, hard editorial freeze enforcement
 */
import type { Entry, Provider, Questions } from "@aphrody/shenron-config/decision";
import type {
  JevDecision,
  JevRequest,
  ShenronJevPassage,
  ShenronJevRerankResult,
} from "@aphrody/shenron-native/worker";
import {
  CANON_JUDGMENT_POLICY,
  type CanonContinuity,
  type CanonJudgment,
  type CanonJudgmentInput,
} from "./canon-judgment";
import { configuredProvider, createCanonJudgmentPort } from "./jev-provider";

export type System1Transport = "rust-bun-ffi" | "provider-http" | "python-bridge" | "abstention";

export interface System1Result<S extends Record<string, string | null>> {
  status: "decided" | "abstained" | "unavailable" | "frozen_blocked";
  rubric: string;
  transport: System1Transport;
  model: string | null;
  servedBy: string | null;
  minimumConfidence: number;
  selections: S;
  confidences: Record<string, number>;
  latencyMs: number;
  note?: string;
}

export interface CrawlDecisionInput {
  url: string;
  title: string;
  excerpt: string;
  lang?: string;
  country?: string;
  connector?: string;
}

export interface IndexDecisionInput {
  url: string;
  title: string;
  excerpt: string;
  entities?: readonly string[];
  relevanceScore?: number;
  category?: string;
}

export interface RagDecisionInput {
  query: string;
  passages: readonly ShenronJevPassage[];
  limit?: number;
}

export interface WikiDraftDecisionInput {
  slug: string;
  title: string;
  draftMarkdown: string;
  sourceCitations: readonly { title: string; url: string; kind: string }[];
  existingSlugs?: readonly string[];
}

export interface MangaEditorialInput {
  series: string;
  volume: string;
  page: number;
  ocrJapanese: string;
  frenchTranslation?: string;
  editionHint?: string;
}

export interface DatabookEditorialInput {
  databookTitle: string;
  page: number;
  japaneseScanText: string;
  proposedClaimFr: string;
  hasScanProof: boolean;
  /** Respects `scripts/lib/databooks-freeze.ts`: frozen books cannot be auto-promoted. */
  editorialFrozen?: boolean;
}

export interface System1Status {
  rustFfiAvailable: boolean;
  rustFfiPath: string | null;
  providerConfigured: boolean;
  pythonBridgeUrl: string | null;
  preferredTransport: System1Transport;
  rubrics: readonly string[];
}

export const SYSTEM1_RUBRICS = {
  crawl: {
    version: "crawl-triage-1",
    minimumConfidence: 0.75,
    questions: {
      relevance: {
        instructions:
          "Classify how directly this public web page relates to the Dragon Ball franchise (manga, anime, movies, games, TCG, databooks, Akira Toriyama / Toyotarou).",
        criteria: {
          dragon_ball_primary: "Main topic is Dragon Ball or an official Dragon Ball work/product.",
          dragon_ball_adjacent: "Mentions Dragon Ball meaningfully alongside other anime/games.",
          off_topic: "Unrelated to Dragon Ball, keyword collision only, or generic boilerplate.",
        },
      },
      action: {
        instructions: "Choose the crawl action for this URL.",
        criteria: {
          crawl_deep: "High-signal Dragon Ball source worth indexing and following outgoing links.",
          index_only: "Useful standalone page to index without expanding outgoing links.",
          skip: "Off-topic, login wall, empty stub, or low-signal spam.",
        },
      },
      quality: {
        instructions: "Assess the editorial/factual authority of this source.",
        criteria: {
          authoritative_official: "Official publisher, studio, creator, or rights-holder source.",
          reference_encyclopedia: "Structured reference, wiki (non-Fandom), archive, or catalog.",
          community_news: "News outlet, fan journalism, or community discussion.",
          low_value_spam: "SEO farm, scraper mirror, ad spam, or broken page.",
        },
      },
    },
  },
  index: {
    version: "index-promotion-1",
    minimumConfidence: 0.8,
    questions: {
      index_action: {
        instructions: "Decide how this harvested public document should enter the Shenron index.",
        criteria: {
          upsert_reference: "Store as an indexed external reference record and RAG source.",
          flag_for_wiki_review:
            "High-value factual content suitable for human-reviewed wiki drafting.",
          duplicate_skip: "Redundant mirror or duplicate of an already covered announcement.",
          reject_low_signal: "Too thin, noisy, or off-topic for the Dragon Ball index.",
        },
      },
      entity_focus: {
        instructions: "Identify the primary Dragon Ball entity class of this document.",
        criteria: {
          character: "Character biography, form, or transformation.",
          technique: "Combat technique, attack, or artifact.",
          saga_episode_movie: "Anime episode, arc/saga, or theatrical movie.",
          manga_databook: "Manga volume/chapter, databook, or author interview.",
          game_card_music: "Video game, trading card game, OST, or merchandise.",
        },
      },
    },
  },
  rag: {
    version: "rag-grounding-1",
    minimumConfidence: 0.8,
    questions: {
      answerability: {
        instructions:
          "Using ONLY the ranked public passages, can the query be answered faithfully without outside memory?",
        criteria: {
          grounded_complete:
            "Passages directly and completely answer the query with primary support.",
          grounded_partial:
            "Passages establish part of the answer; missing details must be stated.",
          insufficient_evidence:
            "Passages do not establish the answer; the assistant must abstain.",
          conflicting_sources: "Passages disagree across sources or continuities; present both.",
        },
      },
    },
  },
  wiki: {
    version: "wiki-editorial-1",
    minimumConfidence: 0.82,
    questions: {
      editorial_readiness: {
        instructions:
          "Evaluate whether this French Dragon Ball wiki draft is ready for editorial publication.",
        criteria: {
          ready_for_draft: "Well-structured, grounded in supplied citations, no fabricated claims.",
          needs_more_primary_sources:
            "Topic is valid but lacks sufficient primary manga/databook citations.",
          duplicate_of_existing: "Duplicates an existing wiki slug listed in existingSlugs.",
          off_canon_speculation:
            "Contains unverified fan theories, power-level speculation, or unsourced claims.",
        },
      },
      citation_integrity: {
        instructions:
          "Check whether factual statements in draftMarkdown are backed by sourceCitations.",
        criteria: {
          all_claims_sourced:
            "Key factual claims align with the provided primary/official citations.",
          partial_unsourced_claims:
            "Some factual details appear unsupported by the listed citations.",
          contains_fanon_or_wiki_copy:
            "Appears copied from Fandom/wiki rumor or unsupported fanon.",
        },
      },
      tone_compliance: {
        instructions:
          "Evaluate style against neutral encyclopedic French (no emoji, no hype, clear syntax).",
        criteria: {
          neutral_encyclopedic_fr: "Clear, factual, neutral French encyclopedic prose.",
          promotional_or_casual: "Overly casual, promotional, clickbait, or contains emojis.",
          needs_rewrite: "Broken grammar, machine-translated awkwardness, or incoherent structure.",
        },
      },
    },
  },
  manga: {
    version: "manga-ocr-editorial-1",
    minimumConfidence: 0.82,
    questions: {
      ocr_quality: {
        instructions: "Evaluate the quality of the Japanese manga OCR transcription.",
        criteria: {
          clean_japanese_transcript:
            "Coherent Japanese dialogue/narration with readable kanji/kana.",
          minor_furigana_noise: "Readable overall with minor furigana/SFX artifacts to clean.",
          garbled_re_ocr_needed:
            "Broken characters, mojibake, or unreadable text requiring re-OCR.",
        },
      },
      translation_fidelity: {
        instructions:
          "Compare frenchTranslation against ocrJapanese (if provided). Do not invent missing dialogue.",
        criteria: {
          faithful_natural_fr: "Accurate to the Japanese sense and natural in French.",
          literal_stiff_fr: "Mostly accurate but overly literal or unnatural phrasing.",
          mistranslation_or_hallucination: "Contradicts the Japanese text or invents content.",
          not_translated_yet: "No French translation was provided yet.",
        },
      },
      edition_alignment: {
        instructions: "Classify the manga edition signal from metadata and text.",
        criteria: {
          tankobon: "Original Tankobon (42 volumes) format.",
          kanzenban: "Kanzenban / Perfect Edition (34 volumes).",
          full_color: "Dragon Ball Full Color digital/print edition.",
          super_or_other: "Dragon Ball Super, V-Jump, or another identified edition.",
        },
      },
    },
  },
  databook: {
    version: "databook-editorial-1",
    minimumConfidence: 0.85,
    questions: {
      provenance_grade: {
        instructions:
          "Assess provenance of the proposed French databook claim against japaneseScanText and hasScanProof.",
        criteria: {
          direct_scan_verified:
            "hasScanProof is true and proposedClaimFr directly matches japaneseScanText.",
          secondary_translation_only:
            "Claim is plausible but lacks direct matching Japanese scan text.",
          unverified_claim: "Claim goes beyond or contradicts japaneseScanText.",
        },
      },
      fact_extraction: {
        instructions: "Classify the editorial nature of the databook statement.",
        criteria: {
          verifiable_stat_or_date:
            "Explicit date, battle power, technique name, or biographical entry.",
          editorial_commentary:
            "Guidebook flavor text or staff commentary (must be attributed as such).",
          ambiguous_do_not_promote: "Ambiguous, truncated, or unsafe to promote into canon tables.",
        },
      },
    },
  },
} as const;

export interface System1EngineOptions {
  env?: Readonly<Record<string, string | undefined>>;
  provider?: Provider | null;
  preferRustFfi?: boolean;
  ffiPath?: string;
  pythonBackendUrl?: string;
  fetcher?: typeof fetch;
}

type RawDecisionCall = (
  state: unknown,
  questions: Questions,
  minimumConfidence: number,
  signal?: AbortSignal,
) => Promise<{
  transport: System1Transport;
  model: string | null;
  servedBy: string | null;
  selections: Record<string, string | null>;
  confidences: Record<string, number>;
}>;

/** Inspect available native Bun FFI, TypeSafe/llama-server, and Python bridge transports. */
export async function getSystem1Status(options: System1EngineOptions = {}): Promise<System1Status> {
  const env = options.env ?? process.env;
  let rustFfiAvailable = false;
  let rustFfiPath: string | null = null;
  try {
    const { resolveNativeLibraryPath } = await import("@aphrody/shenron-native/engine");
    const found = options.ffiPath ?? resolveNativeLibraryPath();
    if (found) {
      rustFfiAvailable = true;
      rustFfiPath = found;
    }
  } catch {
    // native package unavailable on this platform
  }

  const providerConfigured = Boolean(
    options.provider ||
    (env.SHENRON_JEV !== "off" && (env.TYPESAFE_API_KEY?.trim() || env.SHENRON_LLAMA_URL?.trim())),
  );
  const pythonBridgeUrl =
    (options.pythonBackendUrl ?? env.SHENRON_PYTHON_BACKEND_URL ?? "").trim() || null;

  let preferredTransport: System1Transport = "abstention";
  if (options.preferRustFfi !== false && rustFfiAvailable && providerConfigured) {
    preferredTransport = "rust-bun-ffi";
  } else if (providerConfigured) {
    preferredTransport = "provider-http";
  } else if (pythonBridgeUrl) {
    preferredTransport = "python-bridge";
  }

  return {
    rustFfiAvailable,
    rustFfiPath,
    providerConfigured,
    pythonBridgeUrl,
    preferredTransport,
    rubrics: [
      SYSTEM1_RUBRICS.crawl.version,
      SYSTEM1_RUBRICS.index.version,
      SYSTEM1_RUBRICS.rag.version,
      CANON_JUDGMENT_POLICY.version,
      SYSTEM1_RUBRICS.wiki.version,
      SYSTEM1_RUBRICS.manga.version,
      SYSTEM1_RUBRICS.databook.version,
    ],
  };
}

function buildChoiceQuestions(
  spec: Record<string, { instructions: string; criteria: Record<string, string> }>,
): Questions {
  return Object.fromEntries(
    Object.entries(spec).map(([key, q]) => [
      key,
      { type: "choice" as const, instructions: q.instructions, criteria: q.criteria },
    ]),
  );
}

/**
 * Create the unified Shenron System 1 Decision Engine covering all 7 Dragon Ball domains
 * across Rust `bun:ffi`, TypeSafe/`llama-server`, and Python PyO3/ctypes transports.
 */
export function createSystem1DecisionEngine(options: System1EngineOptions = {}) {
  const env = options.env ?? process.env;
  const fetcher = options.fetcher ?? fetch;
  const preferRustFfi = options.preferRustFfi !== false;
  const pythonUrl = (options.pythonBackendUrl ?? env.SHENRON_PYTHON_BACKEND_URL ?? "")
    .trim()
    .replace(/\/+$/, "");

  const executeRaw: RawDecisionCall = async (state, questions, minimumConfidence, signal) => {
    signal?.throwIfAborted();

    // 1. Native Rust `bun:ffi` (`libshenron_ffi.so` ABI 6 -> `shenron_jev_decide_job`)
    if (preferRustFfi && !options.provider) {
      try {
        const { resolveNativeLibraryPath } = await import("@aphrody/shenron-native/engine");
        const libPath = options.ffiPath ?? resolveNativeLibraryPath();
        if (libPath && (env.TYPESAFE_API_KEY?.trim() || env.SHENRON_LLAMA_URL?.trim())) {
          const { ShenronWorkerPool, shenronWorkerPool } =
            await import("@aphrody/shenron-native/worker");
          const ownedPool = options.ffiPath
            ? new ShenronWorkerPool({ path: libPath, size: 1 })
            : null;
          const pool = ownedPool ?? shenronWorkerPool();
          try {
            const dec: JevDecision = await pool.jevDecide(
              {
                request: {
                  state,
                  questions: questions as unknown as JevRequest["questions"],
                },
                public: true,
                minimum_confidence: minimumConfidence,
              },
              { signal },
            );
            const confidences: Record<string, number> = {};
            for (const [k, ans] of Object.entries(dec.answers)) {
              if (ans.type === "choice" || ans.type === "score") confidences[k] = ans.confidence;
            }
            return {
              transport: "rust-bun-ffi",
              model: dec.model,
              servedBy: dec.served_by,
              selections: dec.selections ?? {},
              confidences,
            };
          } finally {
            if (ownedPool) await ownedPool.close();
          }
        }
      } catch {
        // Fall through cleanly to direct provider or Python bridge
      }
    }

    // 2. Direct TypeSafe / llama-server Provider (`@aphrody/shenron-config/decision`)
    const provider =
      options.provider !== undefined ? options.provider : await configuredProvider(env);
    if (provider) {
      const { inspect, selections, confidenceThreshold } =
        await import("@aphrody/shenron-config/decision");
      const min = confidenceThreshold(minimumConfidence);
      const req = { state: state as Entry, questions };
      const res = await inspect(req, {
        provider,
        signal,
        timeout: CANON_JUDGMENT_POLICY.timeoutMs,
        maxRetries: 0,
      });
      const picked = selections(req, res, min);
      const confidences: Record<string, number> = {};
      for (const [k, ans] of Object.entries(res.answers)) {
        if (ans && typeof ans === "object" && "confidence" in ans) {
          confidences[k] = Number((ans as { confidence: number }).confidence);
        }
      }
      return {
        transport: "provider-http",
        model: res.model,
        servedBy: "provider-http",
        selections: picked as Record<string, string | null>,
        confidences,
      };
    }

    // 3. Python PyO3/ctypes bridge (`services/python-media` `/api/decision/decide`)
    if (pythonUrl) {
      const res = await fetcher(`${pythonUrl}/api/decision/decide`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          request: { state, questions },
          public: true,
          minimum_confidence: minimumConfidence,
        }),
        signal: signal ?? AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const dec = (await res.json()) as JevDecision;
        const confidences: Record<string, number> = {};
        for (const [k, ans] of Object.entries(dec.answers ?? {})) {
          if (ans.type === "choice" || ans.type === "score") confidences[k] = ans.confidence;
        }
        return {
          transport: "python-bridge",
          model: dec.model ?? null,
          servedBy: dec.served_by ?? "python-bridge",
          selections: dec.selections ?? {},
          confidences,
        };
      }
    }

    return {
      transport: "abstention",
      model: null,
      servedBy: null,
      selections: Object.fromEntries(Object.keys(questions).map((k) => [k, null])),
      confidences: {},
    };
  };

  async function runRubric<S extends Record<string, string | null>>(
    rubricVersion: string,
    minimumConfidence: number,
    state: unknown,
    spec: Record<string, { instructions: string; criteria: Record<string, string> }>,
    signal?: AbortSignal,
  ): Promise<System1Result<S>> {
    const t0 = performance.now();
    const questions = buildChoiceQuestions(spec);
    try {
      const raw = await executeRaw(state, questions, minimumConfidence, signal);
      const anySelected = Object.values(raw.selections).some((v) => v !== null);
      return {
        status:
          raw.transport === "abstention" ? "unavailable" : anySelected ? "decided" : "abstained",
        rubric: rubricVersion,
        transport: raw.transport,
        model: raw.model,
        servedBy: raw.servedBy,
        minimumConfidence,
        selections: raw.selections as S,
        confidences: raw.confidences,
        latencyMs: Math.round(performance.now() - t0),
      };
    } catch (err) {
      return {
        status: "unavailable",
        rubric: rubricVersion,
        transport: "abstention",
        model: null,
        servedBy: null,
        minimumConfidence,
        selections: Object.fromEntries(Object.keys(spec).map((k) => [k, null])) as S,
        confidences: {},
        latencyMs: Math.round(performance.now() - t0),
        note: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return {
    status: () => getSystem1Status(options),

    /** 1. Crawl triage decision (relevance, crawl action, source authority). */
    decideCrawl(input: CrawlDecisionInput, signal?: AbortSignal) {
      const r = SYSTEM1_RUBRICS.crawl;
      return runRubric<{
        relevance: "dragon_ball_primary" | "dragon_ball_adjacent" | "off_topic" | null;
        action: "crawl_deep" | "index_only" | "skip" | null;
        quality:
          | "authoritative_official"
          | "reference_encyclopedia"
          | "community_news"
          | "low_value_spam"
          | null;
      }>(
        r.version,
        r.minimumConfidence,
        {
          url: input.url.slice(0, 500),
          title: input.title.slice(0, 300),
          excerpt: input.excerpt.slice(0, 1200),
          lang: input.lang ?? "unknown",
          country: input.country ?? "GLOBAL",
          connector: input.connector ?? "web",
        },
        r.questions,
        signal,
      );
    },

    /** 2. Index & wiki-review promotion decision. */
    decideIndex(input: IndexDecisionInput, signal?: AbortSignal) {
      const r = SYSTEM1_RUBRICS.index;
      return runRubric<{
        index_action:
          | "upsert_reference"
          | "flag_for_wiki_review"
          | "duplicate_skip"
          | "reject_low_signal"
          | null;
        entity_focus:
          | "character"
          | "technique"
          | "saga_episode_movie"
          | "manga_databook"
          | "game_card_music"
          | null;
      }>(
        r.version,
        r.minimumConfidence,
        {
          url: input.url.slice(0, 500),
          title: input.title.slice(0, 300),
          excerpt: input.excerpt.slice(0, 1400),
          entities: (input.entities ?? []).slice(0, 16),
          relevanceScore: input.relevanceScore ?? null,
          category: input.category ?? "lore",
        },
        r.questions,
        signal,
      );
    },

    /** 3. RAG passage reranking (Rust `shenron_jev_rerank_job` when available) + answerability verdict. */
    async decideRag(
      input: RagDecisionInput,
      signal?: AbortSignal,
    ): Promise<{
      reranked: ShenronJevRerankResult | null;
      grounding: System1Result<{
        answerability:
          | "grounded_complete"
          | "grounded_partial"
          | "insufficient_evidence"
          | "conflicting_sources"
          | null;
      }>;
    }> {
      let reranked: ShenronJevRerankResult | null = null;
      if (preferRustFfi && !options.provider && input.passages.length > 0) {
        try {
          const { resolveNativeLibraryPath } = await import("@aphrody/shenron-native/engine");
          const libPath = options.ffiPath ?? resolveNativeLibraryPath();
          if (libPath && (env.TYPESAFE_API_KEY?.trim() || env.SHENRON_LLAMA_URL?.trim())) {
            const { ShenronWorkerPool } = await import("@aphrody/shenron-native/worker");
            const pool = new ShenronWorkerPool({ path: libPath, size: 1 });
            try {
              reranked = await pool.jevRerank(
                {
                  query: input.query.slice(0, 400),
                  passages: [...input.passages],
                  limit: input.limit ?? 8,
                },
                { signal },
              );
            } finally {
              await pool.close();
            }
          }
        } catch {
          // Non-fatal: still run answerability grounding decision below
        }
      }

      const publicPassages = (reranked ? reranked.passages.map((p) => p.passage) : input.passages)
        .filter((p) => p.public)
        .slice(0, 8);
      const r = SYSTEM1_RUBRICS.rag;
      const grounding = await runRubric<{
        answerability:
          | "grounded_complete"
          | "grounded_partial"
          | "insufficient_evidence"
          | "conflicting_sources"
          | null;
      }>(
        r.version,
        r.minimumConfidence,
        {
          query: input.query.slice(0, 400),
          passages: publicPassages.map((p) => ({
            id: p.id,
            sourceKind: p.source_kind,
            excerpt: p.text.slice(0, 600),
          })),
        },
        r.questions,
        signal,
      );
      return { reranked, grounding };
    },

    /** 4. Canon evidence judgment across Dragon Ball continuities. */
    async decideCanon(
      input: CanonJudgmentInput & { continuity?: CanonContinuity },
      signal?: AbortSignal,
    ): Promise<CanonJudgment> {
      const provider =
        options.provider !== undefined ? options.provider : await configuredProvider(env);
      if (!provider) {
        return {
          status: "unavailable",
          relation: null,
          evidence: [],
          model: null,
          rubricVersion: CANON_JUDGMENT_POLICY.version,
          latencyMs: 0,
          usage: null,
        };
      }
      return createCanonJudgmentPort(provider).judge(input, signal);
    },

    /** 5. Wiki editorial & French encyclopedic rédaction decision. */
    decideWikiDraft(input: WikiDraftDecisionInput, signal?: AbortSignal) {
      const r = SYSTEM1_RUBRICS.wiki;
      return runRubric<{
        editorial_readiness:
          | "ready_for_draft"
          | "needs_more_primary_sources"
          | "duplicate_of_existing"
          | "off_canon_speculation"
          | null;
        citation_integrity:
          | "all_claims_sourced"
          | "partial_unsourced_claims"
          | "contains_fanon_or_wiki_copy"
          | null;
        tone_compliance:
          | "neutral_encyclopedic_fr"
          | "promotional_or_casual"
          | "needs_rewrite"
          | null;
      }>(
        r.version,
        r.minimumConfidence,
        {
          slug: input.slug,
          title: input.title,
          draftMarkdown: input.draftMarkdown.slice(0, 3500),
          sourceCitations: input.sourceCitations.slice(0, 12),
          existingSlugs: (input.existingSlugs ?? []).slice(0, 30),
        },
        r.questions,
        signal,
      );
    },

    /** 6. Manga OCR transcription & French translation editorial decision. */
    decideMangaEditorial(input: MangaEditorialInput, signal?: AbortSignal) {
      const r = SYSTEM1_RUBRICS.manga;
      return runRubric<{
        ocr_quality:
          | "clean_japanese_transcript"
          | "minor_furigana_noise"
          | "garbled_re_ocr_needed"
          | null;
        translation_fidelity:
          | "faithful_natural_fr"
          | "literal_stiff_fr"
          | "mistranslation_or_hallucination"
          | "not_translated_yet"
          | null;
        edition_alignment: "tankobon" | "kanzenban" | "full_color" | "super_or_other" | null;
      }>(
        r.version,
        r.minimumConfidence,
        {
          series: input.series,
          volume: input.volume,
          page: input.page,
          ocrJapanese: input.ocrJapanese.slice(0, 2000),
          frenchTranslation: input.frenchTranslation?.slice(0, 2000) ?? null,
          editionHint: input.editionHint ?? null,
        },
        r.questions,
        signal,
      );
    },

    /** 7. Databook scan provenance & editorial freeze-safe decision. */
    async decideDatabookEditorial(input: DatabookEditorialInput, signal?: AbortSignal) {
      const r = SYSTEM1_RUBRICS.databook;
      if (input.editorialFrozen) {
        return {
          status: "frozen_blocked" as const,
          rubric: r.version,
          transport: "abstention" as const,
          model: null,
          servedBy: null,
          minimumConfidence: r.minimumConfidence,
          selections: {
            provenance_grade: null,
            fact_extraction: null,
          },
          confidences: {},
          latencyMs: 0,
          note: "Editorial freeze active for this databook: no promotion or write permitted.",
        };
      }
      return runRubric<{
        provenance_grade:
          | "direct_scan_verified"
          | "secondary_translation_only"
          | "unverified_claim"
          | null;
        fact_extraction:
          | "verifiable_stat_or_date"
          | "editorial_commentary"
          | "ambiguous_do_not_promote"
          | null;
      }>(
        r.version,
        r.minimumConfidence,
        {
          databookTitle: input.databookTitle,
          page: input.page,
          japaneseScanText: input.japaneseScanText.slice(0, 2000),
          proposedClaimFr: input.proposedClaimFr.slice(0, 1200),
          hasScanProof: input.hasScanProof,
        },
        r.questions,
        signal,
      );
    },
  };
}
