// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it, mock } from "bun:test";

mock.module("server-only", () => ({}));
mock.module("@/lib/db", () => ({ db: { execute: async () => [] } }));

const {
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_BANK_CORE,
  KNOWLEDGE_QUIZ_MAP,
  KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
  QUIZ_SUBJECT_IDS,
  resolveQuestionSubject,
} = await import("../src/lib/knowledge-quiz-bank");

const {
  computeDynamicTimeLimitSec,
  computeKnowledgeScore10,
  computeReliabilityTier,
  computeSubjectScore10,
  emptySubjectsMap,
  evaluateQuizSuspicion,
  getQuizMonthKey,
  getQuizPool,
  parseKnowledgeStats,
  pickNextQuizQuestion,
} = await import("../src/lib/knowledge-quiz-db");

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

describe("KNOWLEDGE_QUIZ_BANK balanced 9 matières & integrity", () => {
  it("has the exact same number of playable questions (100) in every single one of the 9 subjects", () => {
    expect(KNOWLEDGE_QUIZ_BANK_CORE.length).toBe(100);
    expect(KNOWLEDGE_QUIZ_BANK.length).toBe(1000);
    expect(Object.keys(KNOWLEDGE_QUIZ_MAP).length).toBe(KNOWLEDGE_QUIZ_BANK.length);

    const perSubjectCounts = QUIZ_SUBJECT_IDS.map((subj) => KNOWLEDGE_QUIZ_SUBJECT_COUNTS[subj]);
    const uniqueCounts = new Set(perSubjectCounts);
    expect(uniqueCounts.size).toBe(1);
    expect(perSubjectCounts[0]).toBe(100);
    for (const subj of QUIZ_SUBJECT_IDS) {
      expect(getQuizPool("mixed", subj).length).toBe(100);
    }
  });

  it("has unique IDs, unique normalized prompts, 4 unique non-empty options, and balanced correctIndex", () => {
    const seenIds = new Set<string>();
    const seenPrompts = new Set<string>();
    const correctIndexCounts = [0, 0, 0, 0];

    for (const q of KNOWLEDGE_QUIZ_BANK) {
      expect(seenIds.has(q.id)).toBe(false);
      seenIds.add(q.id);

      const pNorm = normalizeText(q.question);
      expect(pNorm.length).toBeGreaterThanOrEqual(15);
      expect(seenPrompts.has(pNorm)).toBe(false);
      seenPrompts.add(pNorm);

      expect(q.options.length).toBe(4);
      const optNorms = new Set<string>();
      for (const opt of q.options) {
        expect(opt.trim().length).toBeGreaterThanOrEqual(1);
        expect(opt).not.toContain("undefined");
        expect(opt).not.toContain("[object");
        const oNorm = normalizeText(opt);
        expect(optNorms.has(oNorm)).toBe(false);
        optNorms.add(oNorm);
      }

      expect([0, 1, 2, 3]).toContain(q.correctIndex);
      correctIndexCounts[q.correctIndex]++;
      expect(q.explanation.trim().length).toBeGreaterThan(8);
      expect(q.source.trim().length).toBeGreaterThan(3);
      expect(QUIZ_SUBJECT_IDS).toContain(resolveQuestionSubject(q));
    }

    for (const count of correctIndexCounts) {
      const share = count / KNOWLEDGE_QUIZ_BANK.length;
      expect(share).toBeGreaterThan(0.2);
      expect(share).toBeLessThan(0.3);
    }
  });

  it("preserves canonical Vegetto defusion lore (gas inside Majin Buu's body)", () => {
    const q82 = KNOWLEDGE_QUIZ_MAP["q082"];
    expect(q82).toBeDefined();
    expect(q82!.options[q82!.correctIndex]).toMatch(/gaz|atmosph/i);
    expect(q82!.source).toMatch(/Daima|Daizenshuu/i);
  });

  it("assigns Frost to Freezer's mutant race (démon du froid) and not Dieu/Ange", () => {
    const qFrost = KNOWLEDGE_QUIZ_MAP["q4142"];
    expect(qFrost).toBeDefined();
    const ans = qFrost!.options[qFrost!.correctIndex]!;
    expect(ans).toMatch(/démon du froid|race de freezer|mutant/i);
    expect(ans).not.toMatch(/dieu|ange|kaïōshin/i);
  });

  it("enforces strict monthly non-repetition & stops when pool is exhausted", () => {
    const daimaPool = getQuizPool("mixed", "daima");
    expect(daimaPool.length).toBeGreaterThan(20);
    const allDaimaIds = daimaPool.map((q) => q.id);
    // When every question in Daima is excluded, pickNextQuizQuestion MUST return null
    expect(pickNextQuizQuestion("mixed", allDaimaIds, "daima")).toBeNull();
    // Leaving 1 question unexcluded must return that exact remaining question
    const remaining = allDaimaIds[0]!;
    const picked = pickNextQuizQuestion("mixed", allDaimaIds.slice(1), "daima");
    expect(picked?.id).toBe(remaining);
  });

  it("resets monthly answered IDs when the calendar month changes and caps global score by subject breadth", () => {
    const currentMonth = getQuizMonthKey();
    const stale = parseKnowledgeStats({
      totalAnswered: 10,
      totalCorrect: 10,
      weightedPoints: 15,
      weightedPossible: 15,
      answeredMonth: "2020-01",
      answeredIdsThisMonth: ["q001", "q002"],
    });
    expect(stale.answeredMonth).toBe(currentMonth);
    expect(stale.answeredIdsThisMonth).toEqual([]);

    // 1 perfect subject out of 9 averages ~1.1/10 (unplayed subjects count as 0/10)
    const oneSubj = emptySubjectsMap();
    oneSubj.db = {
      answered: 200,
      correct: 200,
      weightedPoints: 400,
      weightedPossible: 400,
      score10: computeSubjectScore10({ answered: 200, weightedPoints: 400, weightedPossible: 400 }),
    };
    const scoreOne = computeKnowledgeScore10({
      totalAnswered: 200,
      weightedPoints: 400,
      weightedPossible: 400,
      subjects: oneSubj,
    });
    expect(scoreOne).toBeLessThanOrEqual(1.2);

    // 5 perfect subjects out of 9 averages ~5.4/10
    const fiveSubj = emptySubjectsMap();
    for (const s of QUIZ_SUBJECT_IDS.slice(0, 5)) {
      fiveSubj[s] = {
        answered: 120,
        correct: 120,
        weightedPoints: 240,
        weightedPossible: 240,
        score10: computeSubjectScore10({
          answered: 120,
          weightedPoints: 240,
          weightedPossible: 240,
        }),
      };
    }
    const scoreFive = computeKnowledgeScore10({
      totalAnswered: 600,
      weightedPoints: 1200,
      weightedPossible: 1200,
      subjects: fiveSubj,
    });
    expect(scoreFive).toBeGreaterThanOrEqual(4.5);
    expect(scoreFive).toBeLessThanOrEqual(5.6);

    // All 9 subjects mastered unlocks >= 9.5/10
    const allSubj = emptySubjectsMap();
    for (const s of QUIZ_SUBJECT_IDS) {
      allSubj[s] = {
        answered: 120,
        correct: 120,
        weightedPoints: 240,
        weightedPossible: 240,
        score10: computeSubjectScore10({
          answered: 120,
          weightedPoints: 240,
          weightedPossible: 240,
        }),
      };
    }
    const scoreAll = computeKnowledgeScore10({
      totalAnswered: 1080,
      weightedPoints: 2160,
      weightedPossible: 2160,
      subjects: allSubj,
    });
    expect(scoreAll).toBeGreaterThanOrEqual(9.5);
  });

  it("flags inhumanly fast / repeated tab-switch behavior and clears normal players", () => {
    const clean = parseKnowledgeStats({
      totalAnswered: 5,
      totalCorrect: 4,
      weightedPoints: 6,
      weightedPossible: 7.5,
      tabSwitchCount: 0,
      fastCorrectCount: 0,
      recentAnswers: [
        {
          qid: "q001",
          subject: "db",
          difficulty: "easy",
          correct: true,
          selectedIndex: 2,
          correctIndex: 2,
          responseTimeMs: 4200,
          timeLimitSec: 15,
          timedOut: false,
          tabSwitched: false,
          answeredAt: 10000,
        },
        {
          qid: "q002",
          subject: "dbz",
          difficulty: "medium",
          correct: true,
          selectedIndex: 1,
          correctIndex: 1,
          responseTimeMs: 6100,
          timeLimitSec: 12,
          timedOut: false,
          tabSwitched: false,
          answeredAt: 20000,
        },
      ],
    });
    const cleanReport = evaluateQuizSuspicion(clean);
    expect(cleanReport.level).toBe("none");
    expect(cleanReport.score).toBe(0);

    const bot = parseKnowledgeStats({
      totalAnswered: 12,
      totalCorrect: 12,
      weightedPoints: 24,
      weightedPossible: 24,
      tabSwitchCount: 5,
      fastCorrectCount: 4,
      recentAnswers: Array.from({ length: 10 }, (_, i) => ({
        qid: `q00${i + 1}`,
        subject: "dbz",
        difficulty: "hard",
        correct: true,
        selectedIndex: 1,
        correctIndex: 1,
        responseTimeMs: 900,
        timeLimitSec: 10,
        timedOut: false,
        tabSwitched: i < 5,
        answeredAt: 100000 + i * 1100,
      })),
    });
    const botReport = evaluateQuizSuspicion(bot);
    expect(botReport.level).toBe("critical");
    expect(botReport.score).toBeGreaterThanOrEqual(60);
    expect(botReport.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it("excludes series/collection giveaway questions when filtering by a specific matière", () => {
    const dbgtPool = getQuizPool("mixed", "dbgt");
    expect(dbgtPool.length).toBeGreaterThanOrEqual(80);
    for (const q of dbgtPool) {
      expect(q.question).not.toMatch(/^À quelle série animée Dragon Ball appartient/i);
      expect(q.question).not.toMatch(/^Dans quelle série ou période de la licence se déroule/i);
      expect(q.options[q.correctIndex]).not.toMatch(/^Dragon Ball GT$/i);
    }
    // General mode ("all") still includes the full 5,000+ bank including series questions
    const allPool = getQuizPool("mixed", "all");
    expect(allPool.length).toBe(KNOWLEDGE_QUIZ_BANK.length);
  });

  it("enforces dynamic reading-time chrono, quarantine verdict, F5 abandonment flags & disabled question filtering", () => {
    const q1 = KNOWLEDGE_QUIZ_MAP["q001"]!;
    const dynSec = computeDynamicTimeLimitSec(q1);
    expect(dynSec).toBeGreaterThanOrEqual(9);
    expect(dynSec).toBeLessThanOrEqual(15);

    // Disabled questions are excluded from the pool
    const poolWithoutQ1 = getQuizPool("mixed", "all", ["q001"]);
    expect(poolWithoutQ1.some((q) => q.id === "q001")).toBe(false);

    // Reliability tiers
    expect(computeReliabilityTier(10, 2)).toBe("provisional");
    expect(computeReliabilityTier(40, 5)).toBe("confirmed");
    expect(computeReliabilityTier(150, 8)).toBe("certified");

    // Critical suspicion triggers automatic quarantine unless cleared by admin
    const f5Cheater = parseKnowledgeStats({
      totalAnswered: 15,
      totalCorrect: 10,
      weightedPoints: 15,
      weightedPossible: 22,
      tabSwitchCount: 5,
      abandonedCount: 5,
      fastCorrectCount: 3,
      recentAnswers: [],
    });
    const rep = evaluateQuizSuspicion(f5Cheater);
    expect(rep.level).toBe("critical");
    expect(rep.quarantined).toBe(true);
    expect(rep.reasons.some((r) => /abandonnées|F5/i.test(r))).toBe(true);

    // Clearing verdict lifts quarantine
    const cleared = parseKnowledgeStats({ ...f5Cheater, adminVerdict: "cleared" });
    expect(evaluateQuizSuspicion(cleared).quarantined).toBe(false);
  });
});
