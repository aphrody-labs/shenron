// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it, mock } from "bun:test";

mock.module("server-only", () => ({}));

const { KNOWLEDGE_QUIZ_BANK, KNOWLEDGE_QUIZ_BANK_CORE, KNOWLEDGE_QUIZ_MAP } = await import(
  "../src/lib/knowledge-quiz-bank"
);

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

describe("KNOWLEDGE_QUIZ_BANK integrity & scale", () => {
  it("contains at least 1,000 verified questions and matches the lookup map", () => {
    expect(KNOWLEDGE_QUIZ_BANK_CORE.length).toBe(100);
    expect(KNOWLEDGE_QUIZ_BANK.length).toBeGreaterThanOrEqual(1000);
    expect(Object.keys(KNOWLEDGE_QUIZ_MAP).length).toBe(KNOWLEDGE_QUIZ_BANK.length);
  });

  it("has unique IDs, unique normalized prompts, 4 unique non-empty options, and valid metadata", () => {
    const seenIds = new Set<string>();
    const seenPrompts = new Set<string>();
    const byDifficulty: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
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
      expect(q.explanation.trim().length).toBeGreaterThan(10);
      expect(q.source.trim().length).toBeGreaterThan(3);

      byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
      byCategory[q.category] = (byCategory[q.category] || 0) + 1;
    }

    // All 4 difficulties & 6 categories must be meaningfully populated
    expect(byDifficulty.easy).toBeGreaterThanOrEqual(100);
    expect(byDifficulty.medium).toBeGreaterThanOrEqual(100);
    expect(byDifficulty.hard).toBeGreaterThanOrEqual(100);
    expect(byDifficulty.trap).toBeGreaterThanOrEqual(50);

    expect(Object.keys(byCategory).length).toBe(6);

    // Balanced correctIndex distribution (each slot between 20% and 30%)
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
});
