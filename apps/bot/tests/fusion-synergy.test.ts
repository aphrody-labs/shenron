// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  FUSION_ANNIVERSARIES,
  FUSION_RANKS,
  SENZU_FUSION_BOOST_DURATION_MS,
  SENZU_FUSION_BOOST_MULTIPLIER,
  formatSenzuBoostRemaining,
  fusionPairKey,
  isSenzuFusionBoostActive,
  isoWeekKey,
  resolveFusionRank,
  weeklyFusionQuestForWeek,
} from "../src/lib/fusion-synergy";
import { evaluateActivityAchievements } from "../src/lib/achievements-catalog";

describe("fusion-synergy", () => {
  test("produces symmetric pair keys and scales ranks 1..5 cleanly", () => {
    expect(fusionPairKey("222", "111")).toBe("111_222");
    expect(fusionPairKey("111", "222")).toBe("111_222");
    expect(FUSION_RANKS).toHaveLength(5);

    expect(resolveFusionRank(0).current.rank).toBe(1);
    expect(resolveFusionRank(600).current.rank).toBe(2);
    expect(resolveFusionRank(2_500).current.rank).toBe(3);
    expect(resolveFusionRank(7_000).current.rank).toBe(4);
    const max = resolveFusionRank(20_000);
    expect(max.current.rank).toBe(5);
    expect(max.current.shareRatio).toBe(0.25);
    expect(max.next).toBeNull();
  });

  test("returns deterministic weekly coop quest and anniversaries", () => {
    const wk = isoWeekKey(new Date(2026, 11, 14).getTime());
    expect(wk).toMatch(/^\d{4}-W\d{2}$/);
    const q1 = weeklyFusionQuestForWeek(wk);
    const q2 = weeklyFusionQuestForWeek(wk);
    expect(q1.id).toBe(q2.id);
    expect(FUSION_ANNIVERSARIES.map((a) => a.days)).toEqual([7, 30, 100, 365]);
  });

  test("unlocks the 5 Fusion duo trophies in the achievements catalog", () => {
    const unlocked = evaluateActivityAchievements(
      {
        messageCount: 0,
        voiceMinutes: 0,
        level: 1,
        dailyStreak: 1,
        zeni: 0,
        fusionActive: 1,
        fusionDays: 35,
        fusionVoiceMin: 700,
        fusionComboDays: 7,
        fusionRank: 5,
      },
      new Set(),
    );
    const codes = unlocked.map((a) => a.code);
    expect(codes).toContain("FUSION_FIRST");
    expect(codes).toContain("FUSION_30D");
    expect(codes).toContain("FUSION_VOICE_10H");
    expect(codes).toContain("FUSION_DAILY_COMBO_7");
    expect(codes).toContain("FUSION_RANK_5");
  });

  test("evaluates Senzu Fusion boost active window and remaining duration", () => {
    const now = 1_700_000_000_000;
    expect(SENZU_FUSION_BOOST_MULTIPLIER).toBe(1.5);
    expect(isSenzuFusionBoostActive(null, now)).toBe(false);
    expect(isSenzuFusionBoostActive(now - 1000, now)).toBe(false);
    expect(isSenzuFusionBoostActive(now + SENZU_FUSION_BOOST_DURATION_MS, now)).toBe(true);
    expect(formatSenzuBoostRemaining(now + 90 * 60_000, now)).toBe("1h30");
    expect(formatSenzuBoostRemaining(now + 15 * 60_000, now)).toBe("15 min");
  });
});
