// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  DAILY_QUESTS,
  SHENRON_WISHES,
  STREAK_MILESTONES,
  normalizeRaceKey,
  prevUtcDayKey,
  utcDayKey,
  utcWeekKey,
  weeklyDragonBallSpots,
} from "../src/lib/community";

describe("community retention rules", () => {
  test("weeklyDragonBallSpots returns 7 distinct stars 1..7 and deterministic routes per week", () => {
    const a = weeklyDragonBallSpots("2026-W50");
    const b = weeklyDragonBallSpots("2026-W50");
    const c = weeklyDragonBallSpots("2026-W51");
    expect(a).toHaveLength(7);
    expect(a.map((s) => s.star)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(new Set(a.map((s) => s.href)).size).toBe(7);
    expect(a).toEqual(b);
    expect(a.map((s) => s.href)).not.toEqual(c.map((s) => s.href));
  });

  test("daily quests, streak milestones, and Shenron wishes have positive rewards", () => {
    expect(DAILY_QUESTS.length).toBeGreaterThanOrEqual(4);
    for (const q of DAILY_QUESTS) {
      expect(q.rewardZeni).toBeGreaterThan(0);
      expect(q.rewardXp).toBeGreaterThan(0);
    }
    expect(STREAK_MILESTONES.map((m) => m.days)).toEqual([3, 7, 14, 30]);
    expect(SHENRON_WISHES.map((w) => w.id)).toEqual(["zeni", "xp", "badge"]);
  });

  test("date helpers and race normalization are stable", () => {
    const d = new Date("2026-12-13T10:00:00.000Z");
    expect(utcDayKey(d)).toBe("2026-12-13");
    expect(prevUtcDayKey(d)).toBe("2026-12-12");
    expect(utcWeekKey(d)).toMatch(/^2026-W\d{2}$/);
    expect(normalizeRaceKey("Super Saiyan")).toBe("saiyan");
    expect(normalizeRaceKey("Namek")).toBe("namek");
    expect(normalizeRaceKey("Démon du Froid")).toBe("frost_demon");
    expect(normalizeRaceKey("Humain")).toBe("human");
    expect(normalizeRaceKey(null)).toBe("other");
  });
});
