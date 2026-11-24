// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import type { Provider, Request, Result } from "@aphrody/shenron-config/decision";
import {
  createSystem1DecisionEngine,
  getSystem1Status,
  SYSTEM1_RUBRICS,
} from "../src/ai/system1-decisions";

function mockChoiceProvider(
  picks: Record<string, { choice: string; confidence: number }>,
): Provider {
  return {
    async systemOne(req: Request): Promise<Result> {
      const answers: Record<string, unknown> = {};
      for (const [name, q] of Object.entries(req.questions)) {
        if (q.type !== "choice") continue;
        const labels = Object.keys(q.criteria);
        const picked = picks[name] ?? { choice: labels[0]!, confidence: 0.92 };
        const probs: Record<string, number> = {};
        const rest = (1 - picked.confidence) / Math.max(1, labels.length - 1);
        for (const l of labels) probs[l] = l === picked.choice ? picked.confidence : rest;
        answers[name] = {
          type: "choice",
          choice: picked.choice,
          confidence: picked.confidence,
          probabilities: probs,
        };
      }
      return {
        model: "jev-system1-test",
        answers: answers as Result["answers"],
        usage: { input_tokens: 120, output_tokens: 12 },
      };
    },
  };
}

test("getSystem1Status lists all 7 Dragon Ball rubrics", async () => {
  const status = await getSystem1Status({ env: { SHENRON_JEV: "off" } });
  expect(status.rubrics).toHaveLength(7);
  expect(status.rubrics).toContain(SYSTEM1_RUBRICS.crawl.version);
  expect(status.rubrics).toContain(SYSTEM1_RUBRICS.wiki.version);
  expect(status.rubrics).toContain(SYSTEM1_RUBRICS.manga.version);
  expect(status.rubrics).toContain(SYSTEM1_RUBRICS.databook.version);
});

test("System 1 covers crawl, index, RAG grounding, wiki, manga, and databook with confidence gating", async () => {
  const provider = mockChoiceProvider({
    relevance: { choice: "dragon_ball_primary", confidence: 0.96 },
    action: { choice: "crawl_deep", confidence: 0.91 },
    quality: { choice: "authoritative_official", confidence: 0.93 },
    index_action: { choice: "flag_for_wiki_review", confidence: 0.88 },
    entity_focus: { choice: "character", confidence: 0.9 },
    answerability: { choice: "grounded_complete", confidence: 0.94 },
    editorial_readiness: { choice: "ready_for_draft", confidence: 0.89 },
    citation_integrity: { choice: "all_claims_sourced", confidence: 0.91 },
    tone_compliance: { choice: "neutral_encyclopedic_fr", confidence: 0.95 },
    ocr_quality: { choice: "clean_japanese_transcript", confidence: 0.92 },
    translation_fidelity: { choice: "faithful_natural_fr", confidence: 0.87 },
    edition_alignment: { choice: "kanzenban", confidence: 0.85 },
    provenance_grade: { choice: "direct_scan_verified", confidence: 0.95 },
    fact_extraction: { choice: "verifiable_stat_or_date", confidence: 0.93 },
  });

  const engine = createSystem1DecisionEngine({ provider, preferRustFfi: false });

  const crawl = await engine.decideCrawl({
    url: "https://dragon-ball-official.com/news/01_3210.html",
    title: "Dragon Ball DAIMA Official Announcement",
    excerpt: "New anime series by Akira Toriyama and Toei Animation.",
  });
  expect(crawl.status).toBe("decided");
  expect(crawl.selections.relevance).toBe("dragon_ball_primary");
  expect(crawl.selections.action).toBe("crawl_deep");

  const idx = await engine.decideIndex({
    url: "https://kanzenshuu.com/guides/goku",
    title: "Son Goku Profile",
    excerpt: "Complete biography grounded in manga and Daizenshuu 7.",
    entities: ["Son Goku"],
  });
  expect(idx.selections.index_action).toBe("flag_for_wiki_review");

  const rag = await engine.decideRag({
    query: "Qui est le créateur de Dragon Ball ?",
    passages: [
      {
        id: "p1",
        text: "Dragon Ball est un manga créé par Akira Toriyama en 1984 dans Weekly Shonen Jump.",
        source_kind: "manga",
        public: true,
      },
    ],
  });
  expect(rag.grounding.selections.answerability).toBe("grounded_complete");

  const wiki = await engine.decideWikiDraft({
    slug: "son-goku",
    title: "Son Goku",
    draftMarkdown: "Son Goku est le protagoniste de Dragon Ball, créé par Akira Toriyama.",
    sourceCitations: [
      { title: "Dragon Ball Tome 1", url: "https://dragonballfr.com/wiki/manga", kind: "manga" },
    ],
  });
  expect(wiki.selections.editorial_readiness).toBe("ready_for_draft");
  expect(wiki.selections.tone_compliance).toBe("neutral_encyclopedic_fr");

  const manga = await engine.decideMangaEditorial({
    series: "DB",
    volume: "1",
    page: 12,
    ocrJapanese: "オラ悟空！よろしくな！",
    frenchTranslation: "Moi c'est Goku ! Enchanté !",
    editionHint: "kanzenban",
  });
  expect(manga.selections.ocr_quality).toBe("clean_japanese_transcript");
  expect(manga.selections.translation_fidelity).toBe("faithful_natural_fr");

  const databookOk = await engine.decideDatabookEditorial({
    databookTitle: "Daizenshuu 7",
    page: 42,
    japaneseScanText: "孫悟空 エイジ737年生まれ",
    proposedClaimFr: "Son Goku est né en l'an 737.",
    hasScanProof: true,
  });
  expect(databookOk.status).toBe("decided");
  expect(databookOk.selections.provenance_grade).toBe("direct_scan_verified");

  // Hard editorial freeze enforcement
  const databookFrozen = await engine.decideDatabookEditorial({
    databookTitle: "Daizenshuu 7",
    page: 42,
    japaneseScanText: "孫悟空 エイジ737年生まれ",
    proposedClaimFr: "Son Goku est né en l'an 737.",
    hasScanProof: true,
    editorialFrozen: true,
  });
  expect(databookFrozen.status).toBe("frozen_blocked");
  expect(databookFrozen.selections.provenance_grade).toBeNull();
});

test("System 1 strictly abstains below confidence threshold and supports Python bridge fallback", async () => {
  const lowConf = createSystem1DecisionEngine({
    provider: mockChoiceProvider({
      relevance: { choice: "dragon_ball_primary", confidence: 0.42 },
      action: { choice: "crawl_deep", confidence: 0.38 },
      quality: { choice: "community_news", confidence: 0.5 },
    }),
    preferRustFfi: false,
  });
  const abstained = await lowConf.decideCrawl({
    url: "https://ambiguous.example/post",
    title: "Dragon",
    excerpt: "Short unclear snippet",
  });
  expect(abstained.status).toBe("abstained");
  expect(abstained.selections.action).toBeNull();

  // Python bridge fallback test
  const pyEngine = createSystem1DecisionEngine({
    env: { SHENRON_JEV: "off" },
    provider: null,
    preferRustFfi: false,
    pythonBackendUrl: "http://127.0.0.1:8788",
    fetcher: (async () =>
      new Response(
        JSON.stringify({
          model: "jev-via-pyo3",
          served_by: "pyo3",
          answers: {
            relevance: {
              type: "choice",
              choice: "dragon_ball_primary",
              confidence: 0.94,
              probabilities: {},
            },
          },
          selections: {
            relevance: "dragon_ball_primary",
            action: "crawl_deep",
            quality: "reference_encyclopedia",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      )) as unknown as typeof fetch,
  });
  const viaPy = await pyEngine.decideCrawl({
    url: "https://kanzenshuu.com/",
    title: "Kanzenshuu",
    excerpt: "Dragon Ball encyclopedia",
  });
  expect(viaPy.transport).toBe("python-bridge");
  expect(viaPy.selections.action).toBe("crawl_deep");
});
