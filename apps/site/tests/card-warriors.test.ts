// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import {
  buildAiDeck,
  buildStarterGrant,
  CARD_BY_ID,
  CARD_LIST,
  MAIN_DECK_SIZE,
  MAX_SP_DECK_SIZE,
  validateDeck,
} from "../src/lib/card-warriors/catalog";
import {
  computeAllPackQuotes,
  computeDynamicPackQuote,
  computeZeniMarketIndex,
  getCurrentSeasonInfo,
  getPackEligiblePool,
  PACK_DEFINITIONS,
  rollBoosterPack,
} from "../src/lib/card-warriors/packs";
import {
  AI_CAMPAIGN_LEVELS,
  buildCampaignLevelDeck,
  computeLeague,
  computePvpPointDeltas,
} from "../src/lib/card-warriors/campaign";
import { localizeCardForDisplay } from "../src/lib/card-warriors/translate-fr";
import {
  applyBattleAction,
  canSummonSpCard,
  chooseNextAiAction,
  createBattleState,
} from "../src/lib/card-warriors/engine";

describe("Dragon Ball Card Warriors — Official Catalog & Deck Rules", () => {
  it("loads all 508 official cards from dragonball-card-warriors.github.io", () => {
    expect(CARD_LIST.length).toBe(508);
    expect(CARD_BY_ID.size).toBe(508);
    const sets = new Set(CARD_LIST.map((c) => c.set));
    expect(sets.has("BS")).toBe(true);
    expect(sets.has("C1")).toBe(true);
    expect(sets.has("C2")).toBe(true);
    expect(sets.has("C3")).toBe(true);
  });

  it("builds a valid 25-card Main + 5-card SP starter deck from Base Set", () => {
    const starter = buildStarterGrant();
    expect(starter.mainCards.length).toBe(MAIN_DECK_SIZE);
    expect(starter.spCards.length).toBe(MAX_SP_DECK_SIZE);
    const res = validateDeck(starter.mainCards, starter.spCards, starter.inventory);
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("rejects decks exceeding copy limit, wrong size, or unowned cards", () => {
    const firstChar = CARD_LIST.find((c) => c.type === "Character")!;
    const invalidMain = Array.from({ length: 25 }, () => firstChar.id);
    const owned = new Map([[firstChar.id, 1]]);
    const res = validateDeck(invalidMain, [], owned);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.startsWith("max_copies:"))).toBe(true);
    expect(res.errors.some((e) => e.startsWith("not_owned:"))).toBe(true);
  });
});

describe("Dragon Ball Card Warriors — Authentic Drop Rates & Dynamic Pricing", () => {
  it("rolls exact card counts and enforces guaranteed Rare+ 8th slot on Rare & Premium packs", () => {
    for (const pack of PACK_DEFINITIONS) {
      for (let i = 0; i < 10; i++) {
        const pulls = rollBoosterPack(pack);
        expect(pulls.length).toBe(pack.cardsPerPack);
        if (pack.guaranteedLastRates) {
          const last = pulls[pulls.length - 1]!;
          expect(last.rarity).toBeGreaterThanOrEqual(2);
        }
        if (pack.spFocus) {
          for (const card of pulls) {
            expect(card.type).toBe("Special");
          }
        }
      }
    }
  });

  it("computes bounded dynamic variable pack prices that respond to opening volume", () => {
    const quotesLow = computeAllPackQuotes({}, 1_797_916_800_000);
    const quotesHigh = computeAllPackQuotes({ standard: 40, premium: 40 }, 1_797_916_800_000);
    for (let i = 0; i < quotesLow.length; i++) {
      const q = quotesLow[i]!;
      expect(q.currentPrice).toBeGreaterThanOrEqual(q.definition.minPrice);
      expect(q.currentPrice).toBeLessThanOrEqual(q.definition.maxPrice);
      expect(q.history.length).toBe(12);
    }
    const stdLow = quotesLow.find((q) => q.id === "standard")!;
    const stdHigh = quotesHigh.find((q) => q.id === "standard")!;
    expect(stdHigh.currentPrice).toBeGreaterThanOrEqual(stdLow.currentPrice);
    // Exactly one pack has active flash discount at any timestamp
    expect(quotesLow.filter((q) => q.flashDiscount).length).toBe(1);
    const customQuote = computeDynamicPackQuote(PACK_DEFINITIONS[0]!, 5, 1_797_916_800_000);
    expect(customQuote.currentPrice % 100).toBe(0);
    expect(customQuote.currentPrice).toBeGreaterThanOrEqual(8_000);
    expect(customQuote.sizePrices[1]).toBeLessThan(customQuote.sizePrices[5]);
    expect(customQuote.sizePrices[10]).toBeGreaterThan(customQuote.sizePrices[5]);
    expect(customQuote.candles.length).toBe(24);
  });

  it("supports 1/5/10 booster formats, weekly seasonal rotations, BTC Zeni index, campaign levels, ELO anti-ragequit and FR translations", () => {
    const seasonW1 = getCurrentSeasonInfo(Date.UTC(2026, 0, 6, 12, 0, 0));
    const seasonW2 = getCurrentSeasonInfo(Date.UTC(2026, 0, 13, 12, 0, 0));
    expect(seasonW2.seasonNumber).toBe(seasonW1.seasonNumber + 1);
    expect(seasonW1.vaultedCardIds.length).toBeGreaterThan(10);
    expect(seasonW1.availablePackIds.length).toBeGreaterThanOrEqual(4);

    const prem = PACK_DEFINITIONS.find((p) => p.id === "premium")!;
    const pool = getPackEligiblePool(prem, seasonW1);
    expect(pool.length).toBeGreaterThan(100);
    expect(rollBoosterPack(prem, 1, seasonW1).length).toBe(1);
    expect(rollBoosterPack(prem, 5, seasonW1).length).toBe(5);
    expect(rollBoosterPack(prem, 10, seasonW1).length).toBe(10);

    const quotes = computeAllPackQuotes({});
    const idx = computeZeniMarketIndex(quotes);
    expect(idx.candles.length).toBe(24);
    expect(idx.high24h).toBeGreaterThanOrEqual(idx.low24h);

    expect(AI_CAMPAIGN_LEVELS.length).toBe(8);
    expect(AI_CAMPAIGN_LEVELS[0]!.isTutorial).toBe(true);
    for (const lvl of AI_CAMPAIGN_LEVELS) {
      const deck = buildCampaignLevelDeck(lvl);
      expect(deck.mainCards.length).toBe(MAIN_DECK_SIZE);
    }

    expect(computeLeague(2500)).toBe("ultra_instinct");
    const normalDelta = computePvpPointDeltas({
      winnerRank: 1200,
      loserRank: 1200,
      isRagequit: false,
    });
    const rqDelta = computePvpPointDeltas({
      winnerRank: 1200,
      loserRank: 1200,
      isRagequit: true,
    });
    expect(rqDelta.loserLoss).toBe(normalDelta.loserLoss + 25);

    const frieza = CARD_LIST.find((c) => c.id === 1057)!;
    const fr = localizeCardForDisplay(frieza, "fr");
    expect(fr.name).toContain("Freezer");
    expect(fr.effects.some((e) => e.trigger === "À l'apparition" || e.description.length > 0)).toBe(
      true,
    );
  });
});

describe("Dragon Ball Card Warriors — Battle Rules Engine & AI", () => {
  it("runs turn energy progression, Energy Bank accumulation & once-per-match release", () => {
    const starter = buildStarterGrant();
    const ai = buildAiDeck("normal");
    let state = createBattleState({
      id: "test-1",
      startingHp: 30000,
      p0: {
        userId: "p0",
        username: "Goku",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "p1",
        username: "Vegeta",
        avatar: null,
        mainCards: ai.mainCards,
        spCards: ai.spCards,
        sleeve: ai.sleeve,
      },
    });

    expect(state.players[0].hp).toBe(30000);
    expect(state.players[0].energy).toBe(1);
    expect(state.players[0].hand.length).toBe(4);

    // End turn without spending -> 1 energy enters Energy Bank
    const r1 = applyBattleAction(state, 0, { type: "end_turn" });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    state = r1.state;
    expect(state.players[0].bankEnergy).toBe(1);
    expect(state.activePlayer).toBe(1);

    // AI ends turn -> player 0 turn 2 with 2 energy + 1 banked
    const r2 = applyBattleAction(state, 1, { type: "end_turn" });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    state = r2.state;
    expect(state.players[0].energy).toBe(2);

    // Release Energy Bank -> +1 energy (total 3), bankUsed = true
    const r3 = applyBattleAction(state, 0, { type: "release_bank" });
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    state = r3.state;
    expect(state.players[0].energy).toBe(3);
    expect(state.players[0].bankEnergy).toBe(0);
    expect(state.players[0].bankUsed).toBe(true);

    // Second release attempt is rejected
    const r4 = applyBattleAction(state, 0, { type: "release_bank" });
    expect(r4.ok).toBe(false);
  });

  it("enforces Guard blockers and allows AI to play complete turns without errors", () => {
    const guardCard = CARD_LIST.find(
      (c) => c.type === "Character" && c.abilities.includes("Guard"),
    )!;
    const swiftCard = CARD_LIST.find(
      (c) => c.type === "Character" && c.abilities.includes("Swift"),
    )!;
    const spCard = CARD_LIST.find((c) => c.type === "Special" && c.icon === "Blue")!;
    const starter = buildStarterGrant();

    let state = createBattleState({
      id: "test-guard",
      startingHp: 15000,
      p0: {
        userId: "p0",
        username: "Goku",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: [spCard.id],
        sleeve: "0000",
      },
      p1: {
        userId: "p1",
        username: "Frieza",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0001",
      },
    });

    // Inject known cards & energy for deterministic Guard + SP test
    state.players[0].energy = 10;
    state.players[0].hand = [swiftCard.id];
    state.players[0].symbols.Blue = 1;
    expect(canSummonSpCard(state.players[0], spCard)).toBe(true);

    state.players[1].field.push({
      instanceId: "enemy_guard",
      cardId: guardCard.id,
      owner: 1,
      attack: 2000,
      baseAttack: 2000,
      hp: 4000,
      maxHp: 4000,
      cost: guardCard.cost,
      icon: guardCard.icon,
      abilities: ["Guard"],
      canAttack: false,
      attacksRemaining: 1,
      shieldActive: false,
      cannotAttackTurns: 0,
      cannotAttackLeaderTurns: 0,
      summonedTurn: 1,
    });

    const playSwift = applyBattleAction(state, 0, { type: "play_hand", handIndex: 0 });
    expect(playSwift.ok).toBe(true);
    if (!playSwift.ok) return;
    state = playSwift.state;
    const attackerId = state.players[0].field[0]!.instanceId;

    // Direct attack to leader MUST be blocked by enemy Guard
    const blocked = applyBattleAction(state, 0, {
      type: "attack_leader",
      attackerInstanceId: attackerId,
    });
    expect(blocked.ok).toBe(false);

    // Attacking the Guard unit succeeds
    const hitGuard = applyBattleAction(state, 0, {
      type: "attack_unit",
      attackerInstanceId: attackerId,
      targetInstanceId: "enemy_guard",
    });
    expect(hitGuard.ok).toBe(true);
    if (!hitGuard.ok) return;
    state = hitGuard.state;

    // End turn and verify AI executes valid actions cleanly
    const end0 = applyBattleAction(state, 0, { type: "end_turn" });
    expect(end0.ok).toBe(true);
    if (!end0.ok) return;
    state = end0.state;

    let guardSteps = 0;
    while (state.activePlayer === 1 && state.phase === "main" && guardSteps < 20) {
      const aiAct = chooseNextAiAction(state, "hard");
      const applied = applyBattleAction(state, 1, aiAct);
      expect(applied.ok).toBe(true);
      if (!applied.ok) break;
      state = applied.state;
      guardSteps++;
    }
    expect(state.activePlayer).toBe(0);
  });
});
