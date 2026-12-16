// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  WORLD_BOSSES,
  bossPhaseOf,
  createWeeklyChallenge,
  emptyDragonBallsState,
  isWeeklyChallengeComplete,
  missingDragonBallStars,
  renderBossRaidCard,
  weeklyChallengePct,
  type ActiveWorldRaid,
} from "~/lib/community-events";
import {
  CANON_QUIZ_BANK,
  DBDLE_ROSTER,
  TECHNIQUE_QUIZ_BANK,
  dailyCharacterForDate,
  evaluateDbdleGuess,
  findDbdleCharacter,
} from "~/lib/db-corpus-games";
import {
  createBudokaiFighter,
  rankRaceWarFactions,
  renderBudokaiDuelCard,
  renderRaceWarCard,
  renderTournamentBracketCard,
  resolveBudokaiTurn,
  type RaceWarState,
} from "~/lib/budokai-combat";
import {
  CAPSULE_CARDS,
  CHAMBER_MILESTONES,
  DAILY_DEBATES,
  debateForDate,
  renderCapsulePullCard,
  rollCapsuleCard,
} from "~/lib/capsule-collection";

describe("Engagement Suite — World Boss, Dragon Balls, Weekly Challenge", () => {
  test("renders 2x Boss Raid Skia card cleanly and tracks Dragon Balls & Weekly Challenge", async () => {
    expect(WORLD_BOSSES.length).toBeGreaterThanOrEqual(7);
    const raid: ActiveWorldRaid = {
      id: "raid-test",
      bossId: "freezer",
      hp: 6500,
      maxHp: 12000,
      startedAt: Date.now(),
      expiresAt: Date.now() + 3600_000,
      channelId: "123",
      messageId: null,
      senzuBoostUntil: 0,
      genkiCharges: 3,
      genkiRequired: 5,
      participants: {
        u1: {
          userId: "u1",
          username: "Goku",
          damage: 3200,
          hits: 4,
          lastKikohaAt: 0,
          lastSpecialAt: 0,
          genkiCharged: true,
        },
      },
      finished: false,
      lastHitBy: "u1",
      lastLog: "Goku lance Kaméhaméha !",
    };
    const png = await renderBossRaidCard(raid);
    expect(png.byteLength).toBeGreaterThan(2000);
    expect(bossPhaseOf({ ...raid, hp: 9000 }).phase).toBe(1);
    expect(bossPhaseOf({ ...raid, hp: 5000 }).phase).toBe(2);
    expect(bossPhaseOf({ ...raid, hp: 1500 }).phase).toBe(3);

    const dbState = emptyDragonBallsState();
    expect(missingDragonBallStars(dbState)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    dbState.found["4"] = { star: 4, userId: "u1", username: "Goku", foundAt: Date.now() };
    expect(missingDragonBallStars(dbState)).toEqual([1, 2, 3, 5, 6, 7]);

    const weekly = createWeeklyChallenge(Date.now());
    expect(weeklyChallengePct(weekly)).toBe(0);
    weekly.progress = { ...weekly.goals };
    expect(isWeeklyChallengeComplete(weekly)).toBe(true);
    expect(weeklyChallengePct(weekly)).toBe(100);
  });
});

describe("Engagement Suite — Exclusive Dragon Ball Corpus Games", () => {
  test("DragonBalldle deterministic daily picker, alias search and feedback grid", () => {
    expect(DBDLE_ROSTER.length).toBeGreaterThanOrEqual(65);
    const target = dailyCharacterForDate("2026-12-16");
    expect(dailyCharacterForDate("2026-12-16").id).toBe(target.id);
    const goku = findDbdleCharacter("kakarot");
    expect(goku?.id).toBe("goku");
    const winFeedback = evaluateDbdleGuess(target, target);
    expect(winFeedback.won).toBe(true);
    expect(winFeedback.cells.race).toBe("🟩");
    expect(winFeedback.cells.canon).toBe("🟩");
  });

  test("Technique bank and Canon True/False bank are sourced and non-empty", () => {
    expect(TECHNIQUE_QUIZ_BANK.length).toBeGreaterThanOrEqual(32);
    expect(CANON_QUIZ_BANK.length).toBeGreaterThanOrEqual(27);
    expect(CANON_QUIZ_BANK.some((s) => s.isTrue)).toBe(true);
    expect(CANON_QUIZ_BANK.some((s) => !s.isTrue)).toBe(true);
  });
});

describe("Engagement Suite — Budokai Combat, Race War & Tournament Canvas", () => {
  test("resolves tactical Budokai turns including Guard/Blast triangle and Senzu heal", async () => {
    const a = createBudokaiFighter({ id: "a", name: "Goku", race: "saiyan" });
    const b = createBudokaiFighter({ id: "b", name: "Vegeta", race: "saiyan" });
    const t1 = resolveBudokaiTurn(a, "blast", b, "guard");
    expect(t1.log.length).toBe(2);
    expect(b.hp).toBeLessThan(b.maxHp);
    expect(b.ki).toBe(70);

    b.hp = 300;
    resolveBudokaiTurn(a, "guard", b, "senzu");
    expect(b.hp).toBe(700);
    expect(b.senzuUsed).toBe(true);

    const duelPng = await renderBudokaiDuelCard({
      mode: "fusion",
      turn: 3,
      stake: 500,
      fighterA: a,
      fighterB: b,
      lastLine: "Goku lance Kaméhaméha !",
      finished: false,
    });
    expect(duelPng.byteLength).toBeGreaterThan(2000);
  });

  test("normalizes Race War scoring and renders Race War & Tournament Canvas cards", async () => {
    const state: RaceWarState = {
      weekKey: "2026-W51",
      championRace: "majin",
      championWeekKey: "2026-W50",
      factions: {
        saiyan: { race: "saiyan", rawPoints: 1000, activeUserIds: ["1", "2", "3", "4"] }, // 1000 / 2 = 500
        humain: { race: "humain", rawPoints: 700, activeUserIds: ["5"] }, // 700 / 1 = 700
        namek: { race: "namek", rawPoints: 0, activeUserIds: [] },
        mutant: { race: "mutant", rawPoints: 0, activeUserIds: [] },
        cyborg: { race: "cyborg", rawPoints: 0, activeUserIds: [] },
        majin: { race: "majin", rawPoints: 900, activeUserIds: ["6", "7", "8", "9"] }, // 900 / 2 = 450
      },
    };
    const ranked = rankRaceWarFactions(state);
    expect(ranked[0]?.race).toBe("humain");
    expect(ranked[0]?.normalizedScore).toBe(700);

    const rwPng = await renderRaceWarCard(state);
    expect(rwPng.byteLength).toBeGreaterThan(2000);

    const brPng = await renderTournamentBracketCard({
      title: "Tenkaichi Budokai",
      participants: [
        { id: "1", name: "Goku" },
        { id: "2", name: "Vegeta" },
      ],
      matches: [
        {
          round: 1,
          fighterA: { id: "1", name: "Goku" },
          fighterB: { id: "2", name: "Vegeta" },
          winnerId: "1",
          summary: "Goku gagne !",
        },
      ],
      championName: "Goku",
    });
    expect(brPng.byteLength).toBeGreaterThan(2000);
  });
});

describe("Engagement Suite — Capsule Gacha, Chamber & Daily Debate", () => {
  test("rolls guaranteed SR+/SSR+ cards, renders Capsule Pull Canvas, and picks daily debate", async () => {
    expect(CAPSULE_CARDS.length).toBeGreaterThanOrEqual(60);
    expect(CHAMBER_MILESTONES).toHaveLength(3);
    expect(DAILY_DEBATES.length).toBeGreaterThanOrEqual(20);

    const srPlus = rollCapsuleCard("SR");
    expect(["SR", "SSR", "LR"]).toContain(srPlus.rarity);
    const ssrPlus = rollCapsuleCard("SSR");
    expect(["SSR", "LR"]).toContain(ssrPlus.rarity);

    const pullPng = await renderCapsulePullCard(
      [rollCapsuleCard(), rollCapsuleCard(), srPlus],
      "Omar",
    );
    expect(pullPng.byteLength).toBeGreaterThan(2000);

    const debate = debateForDate("2026-12-16");
    expect(debate.optionA.length).toBeGreaterThan(2);
    expect(debate.optionB.length).toBeGreaterThan(2);
  });
});
