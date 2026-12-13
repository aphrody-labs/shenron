// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import {
  DAILY_QUIZ_MAX_PER_DAY,
  DEFAULT_DAILY_QUIZ_BANK,
  dailyQuizSelection,
} from "../src/data/home-daily-quiz";

describe("daily quiz bank (100+ questions & 5/day rotation)", () => {
  it("contains at least 100 unique, well-formed questions", () => {
    expect(DEFAULT_DAILY_QUIZ_BANK.length).toBeGreaterThanOrEqual(100);
    const ids = new Set<string>();
    for (const q of DEFAULT_DAILY_QUIZ_BANK) {
      expect(q.id.length).toBeGreaterThan(0);
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.question.trim().length).toBeGreaterThan(10);
      expect(q.choices).toHaveLength(4);
      for (const c of q.choices) expect(c.trim().length).toBeGreaterThan(0);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
      expect(q.explanation.trim().length).toBeGreaterThanOrEqual(150);
      expect(q.source.trim().length).toBeGreaterThan(3);
      expect(q.href.startsWith("/")).toBe(true);
    }
  });

  it("never mentions SOUL.md or canon/non-canon labels", () => {
    const serialized = JSON.stringify(DEFAULT_DAILY_QUIZ_BANK);
    expect(serialized).not.toMatch(/soul\.md/i);
    expect(serialized).not.toMatch(/non[-\s]?canon|est[-\s]?canon|canonicit/i);
  });

  it("selects 5 distinct questions per UTC day and rotates across days", () => {
    const day1 = dailyQuizSelection(DEFAULT_DAILY_QUIZ_BANK, 86_400_000 * 10);
    const day2 = dailyQuizSelection(DEFAULT_DAILY_QUIZ_BANK, 86_400_000 * 11);
    expect(day1).toHaveLength(DAILY_QUIZ_MAX_PER_DAY);
    expect(day2).toHaveLength(DAILY_QUIZ_MAX_PER_DAY);
    expect(new Set(day1.map((q) => q.id)).size).toBe(DAILY_QUIZ_MAX_PER_DAY);
    expect(day1.map((q) => q.id)).not.toEqual(day2.map((q) => q.id));
  });
});
