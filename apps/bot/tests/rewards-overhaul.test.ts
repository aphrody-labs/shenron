// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { MessageFlags } from "discord.js";
import {
  dailyQuestsForDate,
  renderDailyCalendar,
  resolveDailyClaim,
} from "../src/lib/daily-rewards";
import {
  ACHIEVEMENT_CATALOG,
  evaluateActivityAchievements,
  renderProgressBar,
} from "../src/lib/achievements-catalog";
import {
  buildBundledActivityV2,
  buildCapsuleDropV2,
  buildV2Notification,
} from "../src/lib/notifications-v2";

describe("daily-rewards", () => {
  test("scales progressively across the 7-day cycle and awards Golden Capsule + Senzu on Day 7", () => {
    const now = new Date(2026, 11, 14, 12, 0, 0).getTime();
    const yesterday = new Date(2026, 11, 13, 18, 0, 0).getTime();

    const day7 = resolveDailyClaim({
      lastClaimMs: yesterday,
      nowMs: now,
      previousStreak: 6,
      senzuAvailable: 0,
      baseDailyZeni: 200,
    });

    expect(day7.newStreak).toBe(7);
    expect(day7.cycleDay).toBe(7);
    expect(day7.cycleMultiplier).toBe(3.5);
    expect(day7.isGoldenCapsuleDay).toBe(true);
    expect(day7.milestone?.days).toBe(7);
    expect(day7.senzuAwarded).toBe(2); // 1 Golden Capsule + 1 Milestone 7d
    expect(day7.totalBaseZeni).toBe(700 + 1_000);
    expect(renderDailyCalendar(7, true)).toContain("J7");
  });

  test("automatically uses 1 Senzu shield to save a streak after 1 missed day", () => {
    const now = new Date(2026, 11, 14, 12, 0, 0).getTime();
    const twoDaysAgo = new Date(2026, 11, 12, 15, 0, 0).getTime();

    const saved = resolveDailyClaim({
      lastClaimMs: twoDaysAgo,
      nowMs: now,
      previousStreak: 12,
      senzuAvailable: 1,
      baseDailyZeni: 200,
    });
    expect(saved.senzuUsed).toBe(true);
    expect(saved.newStreak).toBe(13);

    const lost = resolveDailyClaim({
      lastClaimMs: twoDaysAgo,
      nowMs: now,
      previousStreak: 12,
      senzuAvailable: 0,
      baseDailyZeni: 200,
    });
    expect(lost.senzuUsed).toBe(false);
    expect(lost.newStreak).toBe(1);
  });

  test("generates 3 distinct deterministic daily quests per date", () => {
    const q1 = dailyQuestsForDate("2026-12-14");
    const q2 = dailyQuestsForDate("2026-12-14");
    expect(q1).toHaveLength(3);
    expect(new Set(q1.map((q) => q.id)).size).toBe(3);
    expect(q1.map((q) => q.id)).toEqual(q2.map((q) => q.id));
  });
});

describe("achievements-catalog", () => {
  test("evaluates activity milestones without re-granting already unlocked achievements", () => {
    expect(ACHIEVEMENT_CATALOG.length).toBeGreaterThanOrEqual(24);
    const unlocked = evaluateActivityAchievements(
      {
        messageCount: 1_200,
        voiceMinutes: 90,
        level: 20,
        dailyStreak: 7,
        zeni: 15_000,
      },
      new Set(["FIRST_MESSAGE", "CHAT_100"]),
    );
    const codes = unlocked.map((a) => a.code);
    expect(codes).not.toContain("FIRST_MESSAGE");
    expect(codes).not.toContain("CHAT_100");
    expect(codes).toContain("CHAT_1000");
    expect(codes).toContain("VOICE_1H");
    expect(codes).toContain("LVL_10");
    expect(codes).toContain("LVL_20");
    expect(codes).toContain("STREAK_7");
    expect(codes).toContain("ZENI_10K");
    expect(renderProgressBar(5, 10, 10)).toBe("█████░░░░░");
  });
});

describe("notifications-v2", () => {
  test("builds valid Components V2 payloads with IsComponentsV2 flag", () => {
    const single = buildV2Notification({
      event: "level_up",
      title: "Palier débloqué",
      body: "Goku passe niveau 20 !",
      userId: "123456",
      showKiButton: true,
      showProfileButton: true,
    });
    expect(single.flags).toBe(MessageFlags.IsComponentsV2);
    expect(single.components).toHaveLength(1);

    const bundled = buildBundledActivityV2({
      userId: "123456",
      userName: "Goku",
      sections: [
        { heading: "Daily", detail: "+200 Zénis" },
        { heading: "Succès", detail: "Guerrier Bavard" },
      ],
    });
    expect(bundled.flags).toBe(MessageFlags.IsComponentsV2);
    expect(bundled.components).toHaveLength(1);

    const cap = buildCapsuleDropV2({
      dropId: "abc_123",
      zeniAmount: 300,
      maxClaimers: 3,
      claimers: ["111"],
    });
    expect(cap.flags).toBe(MessageFlags.IsComponentsV2);
    expect(cap.components).toHaveLength(1);
  });
});
