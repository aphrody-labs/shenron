// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import {
  analyzeCardTactics,
  analyzeDeckSynergy,
  applyCardOverrides,
  autoBuildDeckFromCollection,
  buildAiDeck,
  buildStarterGrant,
  CARD_BY_ID,
  CARD_LIST,
  cardNumberInfo,
  cardThumbUrl,
  countPlayableMainCopies,
  deckHasExclusiveCards,
  extractDiscordId,
  getAllCatalogCards,
  getOfficialProfileCardUrl,
  MAIN_DECK_SIZE,
  MAX_SP_DECK_SIZE,
  rarityMeta,
  registerCustomCards,
  validateDeck,
} from "../src/lib/card-warriors/catalog";
import {
  AUDIO_SLOTS,
  audioSlotUrl,
  DEFAULT_GAME_SETTINGS,
  sanitizeGameSettings,
} from "../src/lib/card-warriors/game-settings";
import { applyGameSettingsRuntime } from "../src/lib/card-warriors/game-settings-runtime";
import {
  encodeBattleEmote,
  localizeBattleEventSummary,
  localizePendingTargetSummary,
  parseBattleEmote,
  pickCampaignArenaHazard,
  SEEN_MILESTONES,
} from "../src/lib/card-warriors/battle-log-i18n";
import { buildDailyPuzzleBattle, DAILY_PUZZLES } from "../src/lib/card-warriors/daily-puzzle";
import {
  computeFactionSynergies,
  decodeDeckCode,
  encodeDeckCode,
  generateDraftChoices,
} from "../src/lib/card-warriors/deck-extras";
import {
  computePassTier,
  LEAGUE_CHEST_REWARDS,
  SEASON_PASS_MAX_TIER,
  SEASON_PASS_PRICE_ZENI,
  SEASON_PASS_TIERS,
} from "../src/lib/card-warriors/season-pass";
import { computeCardWarriorsAchievements } from "../src/lib/card-warriors/achievements";
import { DECK_PERKS, sanitizeDeckPerkSelection } from "../src/lib/card-warriors/perks";
import {
  buildDailyMissionsState,
  buildTenkaichiBracket,
  getCraftCost,
  getRecycleYield,
  normalizePromoCode,
} from "../src/lib/card-warriors/economy-extras";
import {
  computeAllPackQuotes,
  computeDynamicPackQuote,
  computeZeniMarketIndex,
  getCurrentSeasonInfo,
  getPackEligiblePool,
  MAX_ACTIVE_PACKS_PER_SEASON,
  PACK_DEFINITIONS,
  rollBoosterPack,
} from "../src/lib/card-warriors/packs";
import {
  AI_CAMPAIGN_LEVELS,
  buildCampaignLevelDeck,
  buildTrainingTierDeck,
  CAMPAIGN_ZONES,
  computeLeague,
  computeProfileLevelLeaderHpBonus,
  computePvpPointDeltas,
  getTrainingTier,
  TRAINING_TIERS,
} from "../src/lib/card-warriors/campaign";
import {
  extractSymbolPills,
  getSpSummonPills,
  localizeCardForDisplay,
} from "../src/lib/card-warriors/translate-fr";
import { EFFECTS_EXACT_FR, REQUIREMENTS_EXACT_FR } from "../src/lib/card-warriors/effects-fr-dict";
import {
  applyBattleAction,
  canSummonSpCard,
  chooseNextAiAction,
  createBattleState,
  LEADER_TARGET_ID,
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
    expect(customQuote.candles.length).toBe(36);
  });

  it("supports 1/5/10 booster formats, weekly seasonal rotations, BTC Zeni index, campaign levels, ELO anti-ragequit and FR translations", () => {
    const seasonW1 = getCurrentSeasonInfo(Date.UTC(2026, 11, 22, 12, 0, 0));
    const seasonW2 = getCurrentSeasonInfo(Date.UTC(2026, 11, 29, 12, 0, 0));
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
    expect(idx.candles.length).toBe(36);
    expect(idx.high24h).toBeGreaterThanOrEqual(idx.low24h);

    // Verify 14 total booster types with strictly max 6 available per weekly season
    expect(PACK_DEFINITIONS.length).toBe(14);
    for (let w = 0; w < 4; w++) {
      const sw = getCurrentSeasonInfo(Date.UTC(2026, 0, 6 + w * 7, 12, 0, 0));
      expect(sw.availablePackIds.length).toBeLessThanOrEqual(MAX_ACTIVE_PACKS_PER_SEASON);
      expect(sw.availablePackIds.length).toBe(6);
    }
    const godPack = PACK_DEFINITIONS.find((p) => p.id === "god_pack")!;
    const godPulls = rollBoosterPack(godPack, 5, seasonW1);
    expect(godPulls.every((c) => c.rarity >= 3)).toBe(true);
    const eventPack = PACK_DEFINITIONS.find((p) => p.id === "event_tactics")!;
    const eventPulls = rollBoosterPack(eventPack, 5, seasonW1);
    expect(eventPulls.every((c) => c.type === "Event")).toBe(true);
    const saiyanPack = PACK_DEFINITIONS.find((p) => p.id === "saiyan_blood")!;
    expect(getPackEligiblePool(saiyanPack, seasonW1).length).toBeGreaterThan(40);
    const villainsPack = PACK_DEFINITIONS.find((p) => p.id === "villains_chaos")!;
    expect(getPackEligiblePool(villainsPack, seasonW1).length).toBeGreaterThan(40);
    const namekPack = PACK_DEFINITIONS.find((p) => p.id === "namek_fury")!;
    expect(getPackEligiblePool(namekPack, seasonW1).length).toBeGreaterThan(20);
    const fusionPack = PACK_DEFINITIONS.find((p) => p.id === "fusion_potara")!;
    expect(getPackEligiblePool(fusionPack, seasonW1).length).toBeGreaterThan(20);
    const cellPack = PACK_DEFINITIONS.find((p) => p.id === "android_cell")!;
    expect(getPackEligiblePool(cellPack, seasonW1).length).toBeGreaterThan(20);

    expect(AI_CAMPAIGN_LEVELS.length).toBe(100);
    expect(CAMPAIGN_ZONES.length).toBe(8);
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
      slotIndex: 0,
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

  it("supports v3 colored symbol pills, auto-deck builder, 25-card minimum, 6-tier training (up to Goku EoGT) and 12 achievement badges", () => {
    // 1. Colored symbol pills for SP cards & effect requirements
    const spBlue = CARD_LIST.find((c) => c.type === "Special" && c.icon === "Blue")!;
    expect(getSpSummonPills(spBlue)).toEqual([{ color: "Blue", mode: "sp" }]);
    expect(extractSymbolPills("Purple Purple Consumed")).toEqual([
      { color: "Purple", mode: "consumed" },
      { color: "Purple", mode: "consumed" },
    ]);

    // 2. Minimum 25 playable main copies & Auto-Deck builder
    const tooSmall = new Map<number, number>([[CARD_LIST[0]!.id, 3]]);
    expect(countPlayableMainCopies(tooSmall)).toBeLessThan(MAIN_DECK_SIZE);
    const failedBuild = autoBuildDeckFromCollection(tooSmall);
    expect(failedBuild.ok).toBe(false);

    const starter = buildStarterGrant();
    expect(countPlayableMainCopies(starter.inventory)).toBeGreaterThanOrEqual(MAIN_DECK_SIZE);
    const autoBuilt = autoBuildDeckFromCollection(starter.inventory);
    expect(autoBuilt.ok).toBe(true);
    if (autoBuilt.ok) {
      expect(autoBuilt.mainCards.length).toBe(MAIN_DECK_SIZE);
      expect(validateDeck(autoBuilt.mainCards, autoBuilt.spCards, starter.inventory).valid).toBe(
        true,
      );
    }

    // 3. 6-Tier Free Training including Majin Buu & Goku EoGT (ultimate AI)
    expect(TRAINING_TIERS.map((t) => t.id)).toEqual([
      "easy",
      "medium",
      "hard",
      "hardcore",
      "majin_buu",
      "goku_eogt",
    ]);
    const gokuTier = getTrainingTier("goku_eogt");
    expect(gokuTier.startingHp).toBe(40000);
    expect(gokuTier.bonusEnergyStart).toBe(3);
    const gokuDeck = buildTrainingTierDeck(gokuTier);
    expect(gokuDeck.mainCards.length).toBe(MAIN_DECK_SIZE);

    const bossMatch = createBattleState({
      id: "boss-eogt",
      p0StartingHp: 30000,
      p1StartingHp: gokuTier.startingHp,
      p1BonusEnergy: gokuTier.bonusEnergyStart,
      p0: {
        userId: "u0",
        discordId: "123456789012345678",
        username: "Omar",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "ai-goku-eogt",
        username: "Goku EoGT",
        avatar: null,
        mainCards: gokuDeck.mainCards,
        spCards: gokuDeck.spCards,
        sleeve: gokuDeck.sleeve,
      },
    });
    expect(bossMatch.players[0].discordId).toBe("123456789012345678");
    expect(bossMatch.players[1].hp).toBe(40000);
    expect(bossMatch.players[1].maxEnergy).toBe(3);
    const endTurn = applyBattleAction(bossMatch, 0, { type: "end_turn" });
    expect(endTurn.ok).toBe(true);
    if (endTurn.ok) {
      const eliteAction = chooseNextAiAction(endTurn.state, "goku_eogt");
      const applied = applyBattleAction(endTurn.state, 1, eliteAction);
      expect(applied.ok).toBe(true);
    }

    // 4. 50 Achievement badges, demanding Forge rates, Daily Missions, Deck Synergy & Tenkaichi Bracket
    const badges = computeCardWarriorsAchievements({
      profile: {
        userId: "u0",
        discordId: "123456789012345678",
        username: "Omar",
        avatar: null,
        zeni: 100000,
        zeniSource: "server",
        battleLevel: 5,
        battleXp: 800,
        rankPoints: 1400,
        leagueKey: "super_saiyan",
        wins: 6,
        losses: 1,
        ragequits: 0,
        pvpCooldownUntil: null,
        aiLevelCleared: 8,
        defeatedBosses: ["majin_buu", "goku_eogt"],
        kiShards: 600,
        packsOpened: 3,
        uniqueCards: 60,
        totalCardsOwned: 90,
        starterClaimed: true,
      },
      inventory: [...starter.inventory.entries()].map(([cardId, quantity]) => ({
        cardId,
        quantity,
        lockedQuantity: 0,
        firstObtainedAt: new Date().toISOString(),
      })),
      decks: [],
      defeatedBosses: ["majin_buu", "goku_eogt"],
    });
    expect(badges.length).toBe(50);
    expect(badges.find((b) => b.id === "goku_eogt_conqueror")?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === "majin_buu_slayer")?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === "super_saiyan_rank")?.unlocked).toBe(true);

    // Demanding Ki-Shard Forge ratio (at least 24x same-rarity recycles to craft)
    for (const r of [1, 2, 3, 4] as const) {
      expect(getCraftCost(r) / getRecycleYield(r)).toBeGreaterThanOrEqual(24);
    }

    // Deck synergy report + all 4 archetypes
    const syn = analyzeDeckSynergy(starter.mainCards, starter.spCards);
    expect(syn.characters + syn.events).toBe(MAIN_DECK_SIZE);
    for (const arch of ["balanced", "aggro", "guard", "sp_synergy"] as const) {
      expect(autoBuildDeckFromCollection(starter.inventory, arch).ok).toBe(true);
    }

    // Daily Missions & Tenkaichi 8-player bracket
    const dm = buildDailyMissionsState(null);
    expect(dm.missions.length).toBe(3);
    const bracket = buildTenkaichiBracket([
      { userId: "u1", username: "Goku", avatar: null, rankPoints: 1500, seed: 1 },
      { userId: "u2", username: "Vegeta", avatar: null, rankPoints: 1450, seed: 2 },
    ]);
    expect(bracket.length).toBe(7); // 4 QF + 2 SF + 1 Final

    // 5. v6 contracts: Season 1 launch anchor, official /api/profile-card URL, card tactics & promo codes
    const launchSeason = getCurrentSeasonInfo(Date.UTC(2026, 11, 22, 12, 0, 0));
    expect(launchSeason.seasonNumber).toBe(1);
    expect(launchSeason.availablePackIds.length).toBeLessThanOrEqual(MAX_ACTIVE_PACKS_PER_SEASON);

    expect(extractDiscordId(null, "d:1527405876695142620")).toBe("1527405876695142620");
    const cardUrl = getOfficialProfileCardUrl(null, "d:1527405876695142620");
    expect(cardUrl).toContain("/api/profile-card/1527405876695142620");
    expect(cardUrl).not.toContain("/api/public/profile/");

    for (const card of CARD_LIST) {
      const tact = analyzeCardTactics(card);
      expect(tact.strengthKey.startsWith("tactics.")).toBe(true);
      expect(tact.utilityKey.startsWith("tactics.")).toBe(true);
      expect(tact.powerRating).toBeGreaterThanOrEqual(20);
      expect(tact.powerRating).toBeLessThanOrEqual(99);
    }

    expect(normalizePromoCode("  shenron-2026!! ")).toBe("SHENRON-2026");

    // 6. v7 contracts: Custom exclusive cards overlay, art URL resolution & PvP exclusive deck detection
    registerCustomCards([
      {
        id: 90001,
        set: "EX",
        name: "Gogeta SSJ4 DBFR",
        subName: "Exclusif",
        groups: ["Fusion", "Exclusif DBFR"],
        rarity: 4,
        cost: 7,
        type: "Character",
        icon: "Yellow",
        attack: 12000,
        hp: 11000,
        abilities: ["Swift", "Piercing Strike"],
        effects: [
          {
            types: ["custom"],
            trigger: "On Deployment",
            requirements: "",
            description: "Inflige 2000 dégâts au leader adverse.",
          },
        ],
        imageUrl: "/api/card-warriors/custom-art/90001",
        isCustom: true,
        isExclusive: true,
        customNote: "Carte exclusive de lancement.",
      },
    ]);
    expect(CARD_BY_ID.get(90001)?.isExclusive).toBe(true);
    expect(cardThumbUrl(90001)).toBe("/api/card-warriors/custom-art/90001");
    expect(getAllCatalogCards().length).toBe(CARD_LIST.length + 1);
    expect(deckHasExclusiveCards(starter.mainCards, starter.spCards)).toBe(false);
    expect(deckHasExclusiveCards([90001, ...starter.mainCards.slice(1)], starter.spCards)).toBe(
      true,
    );
    // Clean up test custom card overlay
    registerCustomCards([]);
    expect(CARD_BY_ID.has(90001)).toBe(false);
  });

  it("supports v8 5★ Suprêmatique rarity, exact 5-slot card placement, mandatory on-deployment damage targeting & structured custom effects", () => {
    // 1. 5★ Suprêmatique metadata & demanding Ki-Shard forge economy
    const supMeta = rarityMeta(5);
    expect(supMeta.code).toBe("SUP");
    expect(supMeta.stars).toBe(5);
    expect(getCraftCost(5) / getRecycleYield(5)).toBeGreaterThanOrEqual(24);

    // 2. Register a 5★ Suprêmatique custom card with structured Draw + Mandatory Targeted Damage
    registerCustomCards([
      {
        id: 90055,
        set: "EX",
        name: "Vegetto Ultra Suprêmatique",
        subName: "Suprêmatique",
        groups: ["Fusion", "Exclusif DBFR"],
        rarity: 5,
        cost: 3,
        type: "Character",
        icon: "Yellow",
        attack: 14000,
        hp: 13000,
        abilities: ["Swift"],
        effects: [
          {
            types: ["draw"],
            trigger: "On Deployment",
            requirements: "",
            description: "Pioche 2 carte(s).",
            spec: { kind: "draw", amount: 2 },
          },
          {
            types: ["damage_unit"],
            trigger: "On Deployment",
            requirements: "",
            description: "Inflige 3500 dégâts à un personnage adverse au choix.",
            spec: { kind: "damage_unit", amount: 3500 },
          },
        ],
        imageUrl: "/api/card-warriors/custom-art/90055",
        isCustom: true,
        isExclusive: true,
      },
      {
        id: 90056,
        set: "EX",
        name: "Senzu Suprême",
        subName: "Soutien",
        groups: ["Exclusif DBFR"],
        rarity: 5,
        cost: 1,
        type: "Event",
        icon: "Green",
        attack: null,
        hp: null,
        abilities: [],
        effects: [
          {
            types: ["heal_leader"],
            trigger: "Activate",
            requirements: "",
            description: "Restaure 4000 PV à ton Leader.",
            spec: { kind: "heal_leader", amount: 4000 },
          },
          {
            types: ["gain_energy"],
            trigger: "Activate",
            requirements: "",
            description: "Gagne +2 Énergie pour ce tour.",
            spec: { kind: "gain_energy", amount: 2 },
          },
        ],
        isCustom: true,
        isExclusive: true,
      },
    ]);

    const supCard = CARD_BY_ID.get(90055)!;
    expect(analyzeCardTactics(supCard).powerRating).toBeGreaterThanOrEqual(50);

    const starter = buildStarterGrant();
    let battle = createBattleState({
      id: "v8-slot-target",
      startingHp: 30000,
      p0: {
        userId: "u0",
        username: "Omar",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "u1",
        username: "AI",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0001",
      },
    });

    battle.players[0].energy = 8;
    battle.players[0].hp = 20000;
    battle.players[0].hand = [90055, 90056];
    const sampleEnemy = CARD_LIST.find((c) => c.type === "Character")!;
    battle.players[1].field = [
      {
        instanceId: "enemy_left",
        cardId: sampleEnemy.id,
        owner: 1,
        slotIndex: 0,
        attack: 3000,
        baseAttack: 3000,
        hp: 5000,
        maxHp: 5000,
        cost: 2,
        icon: "Blue",
        abilities: [],
        canAttack: false,
        attacksRemaining: 1,
        shieldActive: false,
        cannotAttackTurns: 0,
        cannotAttackLeaderTurns: 0,
        summonedTurn: 1,
      },
      {
        instanceId: "enemy_right",
        cardId: sampleEnemy.id,
        owner: 1,
        slotIndex: 4,
        attack: 6000,
        baseAttack: 6000,
        hp: 3000,
        maxHp: 3000,
        cost: 4,
        icon: "Purple",
        abilities: [],
        canAttack: false,
        attacksRemaining: 1,
        shieldActive: false,
        cannotAttackTurns: 0,
        cannotAttackLeaderTurns: 0,
        summonedTurn: 1,
      },
    ];

    // 3. Exact 5-slot placement: deploy card directly into rightmost slot #4!
    const playRight = applyBattleAction(battle, 0, {
      type: "play_hand",
      handIndex: 0,
      slotIndex: 4,
    });
    expect(playRight.ok).toBe(true);
    if (!playRight.ok) return;
    battle = playRight.state;

    // Must remain strictly in slotIndex 4 (NOT shifted to slot 0!)
    expect(battle.players[0].field[0]?.slotIndex).toBe(4);
    // Structured Draw 2 effect fired immediately (started with 2 in hand -> played 1 -> drew 2 = 3)
    expect(battle.players[0].hand.length).toBe(3);

    // 4. Mandatory on-deployment damage target selection MUST be active!
    expect(battle.pendingTarget).not.toBeNull();
    expect(battle.pendingTarget?.kind).toBe("damage_unit");
    expect(battle.pendingTarget?.amount).toBe(3500);
    expect(battle.pendingTarget?.validTargetIds).toEqual(["enemy_left", "enemy_right"]);

    // Ending turn or playing another card MUST be rejected until target is chosen
    const blockedEnd = applyBattleAction(battle, 0, { type: "end_turn" });
    expect(blockedEnd.ok).toBe(false);
    if (!blockedEnd.ok) expect(blockedEnd.error).toBe("pending_target_required");

    // Choose `enemy_right` (3000 HP vs 3500 damage -> K.O.!)
    const picked = applyBattleAction(battle, 0, {
      type: "select_effect_target",
      targetInstanceId: "enemy_right",
    });
    expect(picked.ok).toBe(true);
    if (!picked.ok) return;
    battle = picked.state;
    expect(battle.pendingTarget).toBeNull();
    expect(battle.players[1].field.map((u) => u.instanceId)).toEqual(["enemy_left"]);

    // 5. Structured Event card heals leader (+4000) & grants +2 energy
    const energyBefore = battle.players[0].energy;
    const castEvent = applyBattleAction(battle, 0, { type: "play_hand", handIndex: 0 });
    expect(castEvent.ok).toBe(true);
    if (!castEvent.ok) return;
    battle = castEvent.state;
    expect(battle.players[0].hp).toBe(24000);
    expect(battle.players[0].energy).toBe(energyBefore - 1 + 2);

    // 6. AI automatically resolves mandatory pendingTarget when active for player 1
    battle.activePlayer = 1;
    battle.pendingTarget = {
      player: 1,
      sourceInstanceId: null,
      sourceCardId: 90055,
      kind: "damage_unit",
      amount: 3500,
      validTargetIds: [battle.players[0].field[0]!.instanceId],
      summary: "AI Target Test",
    };
    const aiPick = chooseNextAiAction(battle, "hard");
    expect(aiPick.type).toBe("select_effect_target");
    const aiResolved = applyBattleAction(battle, 1, aiPick);
    expect(aiResolved.ok).toBe(true);
    if (aiResolved.ok) {
      expect(aiResolved.state.pendingTarget).toBeNull();
    }

    registerCustomCards([]);
  });

  it("supports v10 collector numbering, official card overrides with clean revert & game settings sanitization", () => {
    const firstOfficial = CARD_LIST.find((c) => c.type !== "Support")!;
    const numInfo = cardNumberInfo(firstOfficial);
    expect(numInfo.set).toBe(firstOfficial.set);
    expect(numInfo.index).toBeGreaterThanOrEqual(1);
    expect(numInfo.total).toBeGreaterThanOrEqual(numInfo.index);
    expect(numInfo.label).toMatch(/^[A-Z0-9]+ \d{3}\/\d{3}$/);

    const origName = firstOfficial.name;
    const origRarity = firstOfficial.rarity;
    const origCost = firstOfficial.cost;
    applyCardOverrides([
      {
        cardId: firstOfficial.id,
        patch: { name: "Goku Test Override", rarity: 5, cost: 2, attack: 11500, hp: 9500 },
        hasArt: true,
        updatedAt: "2026-12-22T12:00:00.000Z",
      },
    ]);
    expect(CARD_BY_ID.get(firstOfficial.id)?.name).toBe("Goku Test Override");
    expect(CARD_BY_ID.get(firstOfficial.id)?.rarity).toBe(5);
    expect(CARD_BY_ID.get(firstOfficial.id)?.isOverridden).toBe(true);
    expect(cardThumbUrl(firstOfficial.id)).toContain(
      `/api/card-warriors/override-art/${firstOfficial.id}`,
    );

    applyCardOverrides([]);
    expect(CARD_BY_ID.get(firstOfficial.id)?.name).toBe(origName);
    expect(CARD_BY_ID.get(firstOfficial.id)?.rarity).toBe(origRarity);
    expect(CARD_BY_ID.get(firstOfficial.id)?.cost).toBe(origCost);
    expect(CARD_BY_ID.get(firstOfficial.id)?.isOverridden).toBeFalsy();

    const sanitized = sanitizeGameSettings({
      battle: { turnSeconds: 999, afkStrikesToForfeit: 0, maxEnergy: 30 },
      economy: { pvpWinZeni: -50, starterPacks: 99, soloRewardPercent: 150 },
      packs: {
        standard: {
          pricePercent: 120,
          standardRates: { normal: 50, rare: 30, superRare: 15, legendary: 5 },
        },
      },
      audio: {
        masterVolume: 2.5,
        sfxVolume: -1,
        musicVolume: 0.4,
        slots: {
          arenaBgm: { version: 123, mime: "audio/mpeg", sizeBytes: 42000 },
          attack: { version: 1, mime: "text/html", sizeBytes: 10 },
        },
      },
    });
    expect(sanitized.battle.turnSeconds).toBe(180);
    expect(sanitized.battle.afkStrikesToForfeit).toBe(1);
    expect(sanitized.battle.maxEnergy).toBe(15);
    expect(sanitized.economy.pvpWinZeni).toBe(0);
    expect(sanitized.economy.starterPacks).toBe(10);
    expect(sanitized.economy.soloRewardPercent).toBe(150);
    expect(sanitized.audio.masterVolume).toBe(1);
    expect(sanitized.audio.sfxVolume).toBe(0);
    expect(AUDIO_SLOTS.length).toBe(21);
    expect(AUDIO_SLOTS).toContain("signatureR5");
    expect(sanitized.audio.slots.arenaBgm).toBeDefined();
    expect(sanitized.audio.slots.attack).toBeUndefined();
    expect(audioSlotUrl("arenaBgm", sanitized.audio.slots.arenaBgm!)).toBe(
      "/api/card-warriors/audio/arenaBgm?v=123",
    );

    applyGameSettingsRuntime(sanitized);
    expect(getCraftCost(5)).toBe(DEFAULT_GAME_SETTINGS.economy.craftCost[5]);
    applyGameSettingsRuntime(DEFAULT_GAME_SETTINGS);
  });

  it("prevents card #3073 No Problem from infinitely recovering itself from graveyard", () => {
    const baseDeck = buildAiDeck("normal");
    const spCardId = [...CARD_BY_ID.values()].find((c) => c.type === "Special")!.id;
    const state = createBattleState({
      id: "test-3073-loop",
      startingHp: 30000,
      p0: {
        userId: "u0",
        username: "P0",
        avatar: null,
        mainCards: baseDeck.mainCards,
        spCards: baseDeck.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "u1",
        username: "AI",
        avatar: null,
        mainCards: baseDeck.mainCards,
        spCards: baseDeck.spCards,
        sleeve: "0000",
      },
    });
    state.activePlayer = 1;
    state.players[1].hand = [3073];
    state.players[1].graveyard = [];
    state.players[1].energy = 2;

    // AI must refuse to play #3073 when graveyard has no SP card.
    const aiNoTarget = chooseNextAiAction(state, "hard");
    expect(aiNoTarget.type).not.toBe("play_hand");

    // Direct cast with empty graveyard must keep #3073 in graveyard and NOT bounce it to hand.
    const afterEmpty = applyBattleAction(state, 1, { type: "play_hand", handIndex: 0 });
    expect(afterEmpty.ok).toBe(true);
    if (afterEmpty.ok) {
      expect(afterEmpty.state.players[1].hand.includes(3073)).toBe(false);
      expect(afterEmpty.state.players[1].graveyard).toContain(3073);
    }

    // With an SP card in graveyard, #3073 returns the SP card to spDeck (never hand) and stays in graveyard.
    state.players[1].graveyard = [spCardId];
    state.players[1].spDeck = [];
    const afterSp = applyBattleAction(state, 1, { type: "play_hand", handIndex: 0 });
    expect(afterSp.ok).toBe(true);
    if (afterSp.ok) {
      expect(afterSp.state.players[1].spDeck).toEqual([spCardId]);
      expect(afterSp.state.players[1].hand).toEqual([]);
      expect(afterSp.state.players[1].graveyard).toEqual([3073]);
    }
  });

  it("supports 100-stage campaign, guaranteed-win tutorial AI, event effects, and custom room rules", () => {
    expect(AI_CAMPAIGN_LEVELS.length).toBe(100);
    for (const lvl of AI_CAMPAIGN_LEVELS) {
      expect(CARD_BY_ID.has(lvl.bossCardId)).toBe(true);
      expect(lvl.biome.length).toBeGreaterThan(0);
    }
    const tut = AI_CAMPAIGN_LEVELS[0]!;
    expect(tut.isTutorial).toBe(true);
    expect(tut.aiDifficulty).toBe("tutorial");
    expect(tut.startingHp).toBe(8000);
    expect(tut.playerStartingHp).toBe(30000);
    const tutDeck = buildCampaignLevelDeck(tut);
    expect(tutDeck.spCards.length).toBe(0);
    expect(
      tutDeck.mainCards.every((id) => {
        const c = CARD_BY_ID.get(id)!;
        return c.type === "Character" && !c.abilities.includes("Guard");
      }),
    ).toBe(true);

    // Tutorial AI never attacks leader or plays a 2nd unit.
    const filler = buildAiDeck("normal");
    const tutState = createBattleState({
      id: "tut-ai-check",
      p0StartingHp: 30000,
      p1StartingHp: 8000,
      p0BonusEnergy: 3,
      p0: {
        userId: "p0",
        username: "P0",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "ai",
        username: "Roshi",
        avatar: null,
        mainCards: tutDeck.mainCards,
        spCards: [],
        sleeve: "0000",
      },
    });
    tutState.activePlayer = 1;
    tutState.players[1].energy = 10;
    tutState.players[1].bankEnergy = 5;
    tutState.players[1].field = [
      {
        instanceId: "tut-u1",
        cardId: tutDeck.mainCards[0]!,
        owner: 1,
        slotIndex: 0,
        attack: 500,
        baseAttack: 500,
        hp: 500,
        maxHp: 500,
        cost: 1,
        icon: "Blue",
        abilities: [],
        canAttack: true,
        attacksRemaining: 1,
        shieldActive: false,
        cannotAttackTurns: 0,
        cannotAttackLeaderTurns: 0,
        summonedTurn: 0,
      },
    ];
    expect(chooseNextAiAction(tutState, "tutorial").type).toBe("end_turn");

    // #3098 Inert Dragon Balls: shuffles remaining hand back into deck and draws 2.
    const evState = createBattleState({
      id: "ev-3098",
      roomRules: { drawPerTurn: 2, banEvents: false, banSpDeck: false },
      p0: {
        userId: "p0",
        username: "P0",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "p1",
        username: "P1",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
    });
    evState.players[0].energy = 5;
    evState.players[0].hand = [3098, 1001, 1002, 1003];
    const deckBefore = evState.players[0].deck.length;
    const after3098 = applyBattleAction(evState, 0, { type: "play_hand", handIndex: 0 });
    expect(after3098.ok).toBe(true);
    if (after3098.ok) {
      expect(after3098.state.players[0].hand.length).toBe(2);
      expect(after3098.state.players[0].deck.length).toBe(deckBefore + 3 - 2);
    }

    // Custom room bans: Events & SP Deck strictly rejected server-side.
    const bannedState = createBattleState({
      id: "room-bans",
      roomRules: { banEvents: true, banSpDeck: true },
      p0: {
        userId: "p0",
        username: "P0",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "p1",
        username: "P1",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
    });
    bannedState.players[0].energy = 10;
    bannedState.players[0].symbols = { Blue: 5, Purple: 5, Green: 5, Yellow: 5 };
    bannedState.players[0].hand = [3098];
    const evBanRes = applyBattleAction(bannedState, 0, { type: "play_hand", handIndex: 0 });
    expect(evBanRes.ok).toBe(false);
    if (!evBanRes.ok) expect(evBanRes.error).toBe("events_banned_in_room");
    const spBanRes = applyBattleAction(bannedState, 0, { type: "summon_sp", spIndex: 0 });
    expect(spBanRes.ok).toBe(false);
    if (!spBanRes.ok) expect(spBanRes.error).toBe("sp_banned_in_room");
  });

  it("enforces all 50 balanced achievement perks, profile level HP bonus, and first-unit buffs", () => {
    const filler = buildAiDeck("normal");
    const chosenCardId = filler.mainCards[0]!;
    expect(DECK_PERKS.length).toBe(50);
    const achBadges = computeCardWarriorsAchievements({
      profile: null,
      inventory: [],
      decks: [],
      defeatedBosses: [],
    });
    expect(achBadges.length).toBe(50);
    const achIds = new Set(achBadges.map((b) => b.id));
    const perkAchIds = new Set(DECK_PERKS.map((p) => p.achievementId));
    expect(perkAchIds.size).toBe(50);
    for (const id of achIds) {
      expect(perkAchIds.has(id)).toBe(true);
    }
    expect(new Set(DECK_PERKS.map((p) => p.id)).size).toBe(50);

    // Profile Card level -> leader HP scaling (+250 HP/lvl, capped at +25,000 HP at lvl 100)
    expect(computeProfileLevelLeaderHpBonus(0)).toBe(0);
    expect(computeProfileLevelLeaderHpBonus(10)).toBe(2500);
    expect(computeProfileLevelLeaderHpBonus(100)).toBe(25000);
    expect(computeProfileLevelLeaderHpBonus(140)).toBe(25000);

    // First-unit ATK + Shield perks + level HP bonus trigger once and respect banPerks
    const lowChar = CARD_LIST.find(
      (c) =>
        c.type === "Character" &&
        c.cost === 1 &&
        !c.abilities.includes("Negate Damage") &&
        (c.attack ?? 0) > 0,
    )!;
    const buffDeck = [lowChar.id, lowChar.id, ...filler.mainCards.slice(2)];
    const unitPerkState = createBattleState({
      id: "perk-first-unit-and-hp",
      p0LevelHpBonus: computeProfileLevelLeaderHpBonus(12),
      p0Perk: { perkId: "wins35_shield" },
      p1Perk: { perkId: "wins15_atk_1500" },
      p0: {
        userId: "p0",
        username: "P0",
        avatar: null,
        mainCards: buffDeck,
        spCards: filler.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "p1",
        username: "P1",
        avatar: null,
        mainCards: buffDeck,
        spCards: filler.spCards,
        sleeve: "0000",
      },
    });
    // 30,000 base + 3,000 profile level bonus + 1,500 wins35_shield perk bonus = 34,500
    expect(unitPerkState.players[0].maxHp).toBe(34500);
    expect(unitPerkState.players[0].hp).toBe(34500);
    expect(unitPerkState.firstUnitShield?.[0]).toBe(true);
    expect(unitPerkState.firstUnitAtkBonus?.[1]).toBe(1500);
    unitPerkState.players[0].hand = [lowChar.id, lowChar.id];
    unitPerkState.players[0].energy = 4;
    const sum1 = applyBattleAction(unitPerkState, 0, { type: "play_hand", handIndex: 0 });
    expect(sum1.ok).toBe(true);
    if (sum1.ok) {
      expect(sum1.state.players[0].field[0]?.shieldActive).toBe(true);
      expect(sum1.state.firstUnitShield?.[0]).toBe(false);
      const sum2 = applyBattleAction(sum1.state, 0, { type: "play_hand", handIndex: 0 });
      expect(sum2.ok).toBe(true);
      if (sum2.ok) {
        expect(sum2.state.players[0].field[1]?.shieldActive).toBe(false);
      }
    }
    const endTurn = applyBattleAction(unitPerkState, 0, { type: "end_turn" });
    expect(endTurn.ok).toBe(true);
    if (endTurn.ok) {
      endTurn.state.players[1].hand = [lowChar.id, lowChar.id];
      endTurn.state.players[1].energy = 4;
      const p1Sum1 = applyBattleAction(endTurn.state, 1, { type: "play_hand", handIndex: 0 });
      expect(p1Sum1.ok).toBe(true);
      if (p1Sum1.ok) {
        expect(p1Sum1.state.players[1].field[0]?.attack).toBe((lowChar.attack ?? 1000) + 1500);
        expect(p1Sum1.state.firstUnitAtkBonus?.[1]).toBe(0);
      }
    }

    // Locked perk must be rejected server-side.
    const lockedRes = sanitizeDeckPerkSelection({
      perkId: "energy_start_3",
      perkCardId: null,
      mainCards: filler.mainCards,
      unlockedPerkIds: new Set(["hp_1500"]),
    });
    expect(lockedRes.error).toBe("perk_locked");

    // Chosen-card perk must reject a card outside the deck.
    const outsideRes = sanitizeDeckPerkSelection({
      perkId: "opening_card",
      perkCardId: 99999,
      mainCards: filler.mainCards,
      unlockedPerkIds: new Set(["opening_card"]),
    });
    expect(outsideRes.error).toBe("perk_card_not_in_deck");

    // Opening-card perk moves card from deck -> hand WITHOUT duplicating total card count!
    const perkState = createBattleState({
      id: "perk-open-card",
      p0Perk: { perkId: "opening_card", perkCardId: chosenCardId },
      p1Perk: { perkId: "energy_start_3" },
      p0: {
        userId: "p0",
        username: "P0",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "p1",
        username: "P1",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
    });
    expect(perkState.players[0].hand).toContain(chosenCardId);
    const totalP0 = perkState.players[0].hand.length + perkState.players[0].deck.length;
    expect(totalP0).toBe(MAIN_DECK_SIZE);
    // p1 gets +2 bonus energy pre-turn, so when p1's Turn 1 begins (+1), p1 has exactly 3 Energy.
    expect(perkState.players[1].maxEnergy).toBe(2);
    const afterP0End = applyBattleAction(perkState, 0, { type: "end_turn" });
    expect(afterP0End.ok).toBe(true);
    if (afterP0End.ok) {
      expect(afterP0End.state.players[1].maxEnergy).toBe(3);
      expect(afterP0End.state.players[1].energy).toBe(3);
    }

    // banPerks disables all perks cleanly.
    const noPerkState = createBattleState({
      id: "perk-banned",
      roomRules: { banPerks: true },
      p0Perk: { perkId: "energy_start_3" },
      p0: {
        userId: "p0",
        username: "P0",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "p1",
        username: "P1",
        avatar: null,
        mainCards: filler.mainCards,
        spCards: filler.spCards,
        sleeve: "0000",
      },
    });
    expect(noPerkState.players[0].maxEnergy).toBe(1);
    expect(noPerkState.equippedPerks).toEqual([null, null]);
  });

  it("translates all 508 official cards into exact, franglais-free French matching numbers and engine behavior", () => {
    const forbiddenEn =
      /(?<!\p{L})(?:the|your|opponent|character|characters|cards|hand|field|draws|deals|damage|adds|returns|destroys|kills|kos|discards|consumes|bank|energy|hitpoints|lifepoints|randomly|random|appears|causes|gives|receives|removes|unlocks|spends|spent|afterward|afterwards|regular|friendly|enemy|enemies|costs|each|one|two|three|four|five|units|unit|side|cannot|also|always|upon|defeat|attacked|yellow|purple|green|blue|symbol|symbols|lower|higher|equal|nothing|none)(?!\p{L})/iu;
    const nums = (s: string) => [...s.replace(/,/g, "").matchAll(/\b\d+\b/g)].map((m) => m[0]!);

    for (const card of CARD_LIST) {
      const loc = localizeCardForDisplay(card, "fr");
      for (let i = 0; i < card.effects.length; i++) {
        const en = card.effects[i]!;
        const fr = loc.effects[i]!;
        if (en.description) {
          expect(EFFECTS_EXACT_FR[en.description.trim()]).toBeDefined();
        }
        if (en.requirements) {
          expect(REQUIREMENTS_EXACT_FR[en.requirements.trim()]).toBeDefined();
        }
        const frNums = nums(fr.description);
        for (const n of nums(en.description)) {
          expect(frNums).toContain(n);
        }
        const stripped = fr.description.replace(/«[^»]+»/g, "");
        expect(forbiddenEn.test(stripped)).toBe(false);
      }
    }

    // Verify dual ATK & HP parsing bug fix, energy limit +2, and Guard-only mass KO
    const dualAtkHpCard = CARD_LIST.find((c) =>
      c.effects.some((e) => e.description.includes("20000 ATK & 10000 HP")),
    );
    expect(dualAtkHpCard).toBeDefined();
    if (dualAtkHpCard) {
      const base = buildAiDeck("normal");
      const s = createBattleState({
        id: "dual-stat-check",
        p0: {
          userId: "p0",
          username: "P0",
          avatar: null,
          mainCards: base.mainCards,
          spCards: base.spCards,
          sleeve: "0000",
        },
        p1: {
          userId: "p1",
          username: "P1",
          avatar: null,
          mainCards: base.mainCards,
          spCards: base.spCards,
          sleeve: "0000",
        },
      });
      s.players[0].energy = 10;
      s.players[0].maxEnergy = 10;
      s.players[0].bankEnergy = 10;
      s.players[0].symbols = { Blue: 5, Purple: 5, Green: 5, Yellow: 5 };
      if (dualAtkHpCard.type === "Special") {
        s.players[0].spDeck = [dualAtkHpCard.id];
        const res = applyBattleAction(s, 0, { type: "summon_sp", spIndex: 0 });
        expect(res.ok).toBe(true);
        if (res.ok && res.state.players[0].field[0]) {
          expect(res.state.players[0].field[0].attack).toBe((dualAtkHpCard.attack ?? 0) + 20000);
          expect(res.state.players[0].field[0].hp).toBe((dualAtkHpCard.hp ?? 0) + 10000);
        }
      } else {
        s.players[0].hand = [dualAtkHpCard.id];
        const res = applyBattleAction(s, 0, { type: "play_hand", handIndex: 0 });
        expect(res.ok).toBe(true);
        if (res.ok && res.state.players[0].field[0]) {
          expect(res.state.players[0].field[0].attack).toBe((dualAtkHpCard.attack ?? 0) + 20000);
          expect(res.state.players[0].field[0].hp).toBe((dualAtkHpCard.hp ?? 0) + 10000);
        }
      }
    }

    // Verify "KOs all characters with Guard" spares non-Guard enemy units.
    const antiGuard = CARD_LIST.find((c) =>
      c.effects.some((e) => /KOs all characters with Guard/i.test(e.description)),
    );
    expect(antiGuard).toBeDefined();
    if (antiGuard) {
      const base = buildAiDeck("normal");
      const s = createBattleState({
        id: "anti-guard-check",
        p0: {
          userId: "p0",
          username: "P0",
          avatar: null,
          mainCards: base.mainCards,
          spCards: base.spCards,
          sleeve: "0000",
        },
        p1: {
          userId: "p1",
          username: "P1",
          avatar: null,
          mainCards: base.mainCards,
          spCards: base.spCards,
          sleeve: "0000",
        },
      });
      s.players[0].energy = 10;
      s.players[0].maxEnergy = 10;
      s.players[0].symbols = { Blue: 5, Purple: 5, Green: 5, Yellow: 5 };
      s.players[0].spDeck = [antiGuard.id];
      s.players[1].field = [
        {
          instanceId: "g1",
          cardId: 1001,
          owner: 1,
          slotIndex: 0,
          attack: 1000,
          baseAttack: 1000,
          hp: 5000,
          maxHp: 5000,
          cost: 2,
          icon: "Blue",
          abilities: ["Guard"],
          canAttack: false,
          attacksRemaining: 1,
          shieldActive: false,
          cannotAttackTurns: 0,
          cannotAttackLeaderTurns: 0,
          summonedTurn: 0,
        },
        {
          instanceId: "n1",
          cardId: 1001,
          owner: 1,
          slotIndex: 1,
          attack: 1000,
          baseAttack: 1000,
          hp: 5000,
          maxHp: 5000,
          cost: 2,
          icon: "Blue",
          abilities: [],
          canAttack: false,
          attacksRemaining: 1,
          shieldActive: false,
          cannotAttackTurns: 0,
          cannotAttackLeaderTurns: 0,
          summonedTurn: 0,
        },
      ];
      const res = applyBattleAction(s, 0, { type: "summon_sp", spIndex: 0 });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.state.players[1].field.map((u) => u.instanceId)).toEqual(["n1"]);
      }
    }
  });

  it("supports interactive ally targeting, Event drag-drop, reactive Saiyan/group triggers, auras, and official tags", () => {
    // 1. Every Character & Special card has non-empty official group tags
    const untagged = CARD_LIST.filter(
      (c) => (c.type === "Character" || c.type === "Special") && c.groups.length === 0,
    );
    expect(untagged).toEqual([]);

    const filler = buildAiDeck("normal");
    const makeBase = () =>
      createBattleState({
        id: "v18-test",
        p0: {
          userId: "p0",
          username: "P0",
          avatar: null,
          mainCards: filler.mainCards,
          spCards: filler.spCards,
          sleeve: "0000",
        },
        p1: {
          userId: "p1",
          username: "P1",
          avatar: null,
          mainCards: filler.mainCards,
          spCards: filler.spCards,
          sleeve: "0000",
        },
      });

    // 2. Event #1224 Cheer: prompt lets player choose exact ally (not random / not always #0)
    const cheerState = makeBase();
    const goku = CARD_BY_ID.get(1001)!;
    const cheer = CARD_BY_ID.get(1224)!;
    cheerState.players[0].energy = 10;
    cheerState.players[0].hand = [goku.id, goku.id, cheer.id];
    const p1 = applyBattleAction(cheerState, 0, { type: "play_hand", handIndex: 0 });
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    const p2 = applyBattleAction(p1.state, 0, { type: "play_hand", handIndex: 0 });
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    const ally0Id = p2.state.players[0].field[0]!.instanceId;
    const ally1Id = p2.state.players[0].field[1]!.instanceId;
    const ally1BaseAtk = p2.state.players[0].field[1]!.attack;

    // 2a. No target specified -> opens mandatory ally prompt
    const castPrompt = applyBattleAction(p2.state, 0, { type: "play_hand", handIndex: 0 });
    expect(castPrompt.ok).toBe(true);
    if (!castPrompt.ok) return;
    expect(castPrompt.state.pendingTarget?.targetSide).toBe("ally");
    expect(castPrompt.state.pendingTarget?.validTargetIds).toEqual([ally0Id, ally1Id]);
    const picked = applyBattleAction(castPrompt.state, 0, {
      type: "select_effect_target",
      targetInstanceId: ally1Id,
    });
    expect(picked.ok).toBe(true);
    if (!picked.ok) return;
    expect(picked.state.players[0].field[0]!.attack).toBe(ally1BaseAtk);
    expect(picked.state.players[0].field[1]!.attack).toBe(ally1BaseAtk + 3000);

    // 2b. Drag-and-drop direct targetInstanceId boosts ally1 immediately without extra prompt
    const direct = applyBattleAction(p2.state, 0, {
      type: "play_hand",
      handIndex: 0,
      targetInstanceId: ally1Id,
    });
    expect(direct.ok).toBe(true);
    if (direct.ok) {
      expect(direct.state.pendingTarget).toBeNull();
      expect(direct.state.players[0].field[1]!.attack).toBe(ally1BaseAtk + 3000);
    }

    // 3. #2001 Goku: does NOT draw on own summon, DOES draw when another Saiyan enters later
    const reactive = makeBase();
    reactive.players[0].energy = 10;
    const krillin = CARD_BY_ID.get(1034)!; // non-Saiyan
    reactive.players[0].hand = [2001, krillin.id, 1001];
    reactive.players[0].deck = [1001, 1001, 1001];
    const r1 = applyBattleAction(reactive, 0, { type: "play_hand", handIndex: 0 });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.state.players[0].hand.length).toBe(2); // did NOT draw on self summon
    const r2 = applyBattleAction(r1.state, 0, { type: "play_hand", handIndex: 0 }); // Krillin (non-Saiyan)
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.players[0].hand.length).toBe(1); // non-Saiyan does NOT trigger Goku #2001
    const r3 = applyBattleAction(r2.state, 0, { type: "play_hand", handIndex: 0 }); // Goku #1001 (Saiyan!)
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    expect(r3.state.players[0].hand.length).toBe(1); // drew 1 card!

    // 4. #1053 Captain Ginyu continuous Ginyu Force aura applies to later summons and clears on KO
    const aura = makeBase();
    aura.players[0].energy = 15;
    const recoome = CARD_BY_ID.get(1049)!;
    aura.players[0].hand = [1053, recoome.id];
    const a1 = applyBattleAction(aura, 0, { type: "play_hand", handIndex: 0 });
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    const a2 = applyBattleAction(a1.state, 0, { type: "play_hand", handIndex: 0 });
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;
    const recoomeUnit = a2.state.players[0].field.find((u) => u.cardId === 1049)!;
    expect(recoomeUnit.attack).toBe((recoome.attack ?? 0) + 5000);
  });

  it("localizes battle logs in French, verifies all 7 daily lethal puzzles, arena hazards, emotes, and seen milestones", () => {
    // 1. Battle log localizer (FR)
    expect(
      localizeBattleEventSummary(
        { seq: 1, kind: "turn_start", actor: 0, summary: "Turn 2 — Goku (3/3 Energy)" },
        null,
        "fr",
      ),
    ).toBe("Tour 2 — Goku (3/3 Énergie)");
    expect(
      localizeBattleEventSummary(
        { seq: 2, kind: "play_card", actor: 0, cardId: 1001, summary: "Goku deploys Goku" },
        {
          turn: 2,
          players: [{ username: "Omar" } as never, { username: "Vegeta" } as never],
        },
        "fr",
      ),
    ).toContain("Omar déploie");
    expect(
      localizeBattleEventSummary(
        { seq: 3, kind: "victory", actor: 0, summary: "Omar wins (hp_zero)" },
        null,
        "fr",
      ),
    ).toBe("Omar remporte le duel (PV à 0)");
    expect(
      localizeBattleEventSummary(
        { seq: 4, kind: "effect", actor: 0, summary: "Hazard (namek_eruption): -500 HP" },
        null,
        "fr",
      ),
    ).toContain("Éruption de Namek");
    expect(localizePendingTargetSummary("Select ally to buff (+3000 ATK)", "fr")).toContain(
      "Choisir un allié à renforcer",
    );

    // 2. Quick-reaction emotes encode/parse roundtrip
    expect(parseBattleEmote(encodeBattleEmote("energy"))).toBe("energy");
    expect(parseBattleEmote("hello world")).toBeNull();
    expect(parseBattleEmote("cw_emote:invalid")).toBeNull();

    // 3. Bestiary milestones sorted strictly ascending & campaign hazard mapping valid
    for (let i = 1; i < SEEN_MILESTONES.length; i++) {
      expect(SEEN_MILESTONES[i]!.count).toBeGreaterThan(SEEN_MILESTONES[i - 1]!.count);
    }
    expect(pickCampaignArenaHazard(1)).toBe("none");
    expect(pickCampaignArenaHazard(90)).toBe("namek_eruption");

    // 4. Arena hazards apply deterministically on turn transitions
    const starter = buildStarterGrant();
    const hState = createBattleState({
      id: "hazard-check",
      arenaHazard: "time_chamber",
      startingHp: 30000,
      p0: {
        userId: "h0",
        username: "P0",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "h1",
        username: "P1",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
    });
    expect(hState.players[0].maxEnergy).toBe(2);

    const nState = createBattleState({
      id: "hazard-namek",
      arenaHazard: "namek_eruption",
      startingHp: 30000,
      p0: {
        userId: "n0",
        username: "P0",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "n1",
        username: "P1",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
    });
    const afterNamekTurn = applyBattleAction(nState, 0, { type: "end_turn" });
    expect(afterNamekTurn.ok).toBe(true);
    if (afterNamekTurn.ok) {
      expect(afterNamekTurn.state.players[0].hp).toBe(29500);
      expect(afterNamekTurn.state.players[1].hp).toBe(29500);
    }

    // 5. Verify ALL 7 daily lethal puzzles have a real 1-turn lethal sequence!
    const playStep = (
      st: ReturnType<typeof buildDailyPuzzleBattle>,
      act: Parameters<typeof applyBattleAction>[2],
    ) => {
      const r = applyBattleAction(st, 0, act);
      expect(r.ok).toBe(true);
      if (!r.ok) throw new Error(`Puzzle action failed: ${r.error}`);
      return r.state;
    };

    expect(DAILY_PUZZLES.length).toBe(7);
    for (const pz of DAILY_PUZZLES) {
      let s = buildDailyPuzzleBattle(
        pz,
        { userId: "pz-u", username: "Tester", avatar: null },
        "Enemy",
      );
      expect(s.phase).toBe("main");
      expect(s.activePlayer).toBe(0);
      // Scripted lethal solution per puzzle id
      if (pz.id === "pz_swift_strike") {
        s = playStep(s, { type: "play_hand", handIndex: 0 });
        s = playStep(s, {
          type: "attack_leader",
          attackerInstanceId: s.players[0].field[0]!.instanceId,
        });
      } else if (pz.id === "pz_guard_break") {
        s = playStep(s, { type: "play_hand", handIndex: 0 });
        s = playStep(s, {
          type: "attack_unit",
          attackerInstanceId: s.players[0].field[0]!.instanceId,
          targetInstanceId: s.players[1].field[0]!.instanceId,
        });
      } else if (pz.id === "pz_bank_surge") {
        s = playStep(s, { type: "release_bank" });
        s = playStep(s, { type: "play_hand", handIndex: 0 });
        s = playStep(s, {
          type: "attack_leader",
          attackerInstanceId: s.players[0].field[0]!.instanceId,
        });
      } else if (pz.id === "pz_team_combo") {
        s = playStep(s, { type: "play_hand", handIndex: 0 });
        s = playStep(s, {
          type: "attack_leader",
          attackerInstanceId: s.players[0].field[0]!.instanceId,
        });
        s = playStep(s, {
          type: "attack_leader",
          attackerInstanceId: s.players[0].field[1]!.instanceId,
        });
      } else if (pz.id === "pz_clear_then_hit") {
        s = playStep(s, { type: "play_hand", handIndex: 0 });
        s = playStep(s, {
          type: "attack_unit",
          attackerInstanceId: s.players[0].field[0]!.instanceId,
          targetInstanceId: s.players[1].field[0]!.instanceId,
        });
        s = playStep(s, {
          type: "attack_leader",
          attackerInstanceId: s.players[0].field[1]!.instanceId,
        });
      } else if (pz.id === "pz_double_swift") {
        s = playStep(s, { type: "play_hand", handIndex: 0 });
        s = playStep(s, { type: "play_hand", handIndex: 0 });
        s = playStep(s, {
          type: "attack_leader",
          attackerInstanceId: s.players[0].field[0]!.instanceId,
        });
        s = playStep(s, {
          type: "attack_leader",
          attackerInstanceId: s.players[0].field[1]!.instanceId,
        });
      } else if (pz.id === "pz_overflow_finisher") {
        s = playStep(s, { type: "play_hand", handIndex: 0 });
        const gotenks = s.players[0].field.find((u) => u.cardId === 2014)!;
        const trunks = s.players[0].field.find((u) => u.cardId === 1028)!;
        s = playStep(s, {
          type: "attack_unit",
          attackerInstanceId: gotenks.instanceId,
          targetInstanceId: s.players[1].field[0]!.instanceId,
        });
        s = playStep(s, { type: "attack_leader", attackerInstanceId: trunks.instanceId });
      }
      expect(s.phase).toBe("finished");
      expect(s.winner).toBe(0);
    }
  });

  it("enforces strict Surge X discounts, Season Pass tiers, deck share codes, faction synergies, and Draft picks", () => {
    // 1. Season Pass economy: expensive 250k Zeni, 30 tiers, generous packs including God Packs
    expect(SEASON_PASS_PRICE_ZENI).toBe(250_000);
    expect(SEASON_PASS_TIERS.length).toBe(SEASON_PASS_MAX_TIER);
    expect(computePassTier(0)).toBe(0);
    expect(computePassTier(600)).toBe(3);
    expect(computePassTier(99_999)).toBe(SEASON_PASS_MAX_TIER);
    const t30 = SEASON_PASS_TIERS[SEASON_PASS_TIERS.length - 1]!;
    expect(t30.premium.kind).toBe("pack");
    if (t30.premium.kind === "pack") expect(t30.premium.packId).toBe("god_pack");
    expect(LEAGUE_CHEST_REWARDS.ultra_instinct.packId).toBe("god_pack");

    // 2. Deck share code roundtrip + tamper detection
    const starter = buildStarterGrant();
    const code = encodeDeckCode({
      mainCards: starter.mainCards,
      spCards: starter.spCards,
      sleeve: "0001",
    });
    expect(code.startsWith("CW1-")).toBe(true);
    const decoded = decodeDeckCode(code);
    expect(decoded).not.toBeNull();
    expect(decoded?.mainCards).toEqual(starter.mainCards);
    expect(decoded?.spCards).toEqual(starter.spCards);
    expect(decoded?.sleeve).toBe("0001");
    expect(decodeDeckCode(`${code.slice(0, -1)}0`)).toBeNull();

    // 3. Faction synergies & Draft 3-pick uniqueness
    const saiyanList = [1001, 1006, 1016, 1028, 2001, 2014];
    const badges = computeFactionSynergies(saiyanList);
    expect(badges.some((b) => b.id === "saiyan" && b.tier === "gold")).toBe(true);
    const draftPick = generateDraftChoices(42, 0, false);
    expect(draftPick.length).toBe(3);
    expect(new Set(draftPick).size).toBe(3);

    // 4. Strict Surge 10 on #3002 Goku: blocked at 4 energy w/ 0 Saiyans in graveyard, active w/ 6 Saiyans in graveyard!
    const lowSurge = createBattleState({
      id: "surge-low",
      startingHp: 30000,
      p0: {
        userId: "u0",
        username: "P0",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "u1",
        username: "P1",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
    });
    lowSurge.players[0].energy = 4;
    lowSurge.players[0].hand = [3002];
    const sLow = applyBattleAction(lowSurge, 0, { type: "play_hand", handIndex: 0 });
    expect(sLow.ok).toBe(true);
    if (sLow.ok) {
      expect(sLow.state.players[0].field[0]!.attack).toBe(6000); // Surge 10 NOT met!
    }

    const highSurge = createBattleState({
      id: "surge-high",
      startingHp: 30000,
      p0: {
        userId: "u0",
        username: "P0",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "u1",
        username: "P1",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
    });
    highSurge.players[0].energy = 4;
    highSurge.players[0].graveyard = [1001, 1001, 1001, 1006, 1016, 1028]; // 6 Saiyans -> Surge 4!
    highSurge.players[0].hand = [3002];
    const sHigh = applyBattleAction(highSurge, 0, { type: "play_hand", handIndex: 0 });
    expect(sHigh.ok).toBe(true);
    if (sHigh.ok) {
      expect(sHigh.state.players[0].field[0]!.attack).toBe(9000); // Surge 10 - 6 = 4 <= 4 MET!
    }
  });

  it("strictly filters conditional and targeted Draw Card effects without random fallback", () => {
    const starter = buildStarterGrant();
    const mkState = (id: string, hand: number[], deck: number[]) => {
      const s = createBattleState({
        id,
        startingHp: 30000,
        p0: {
          userId: "u0",
          username: "P0",
          avatar: null,
          mainCards: starter.mainCards,
          spCards: starter.spCards,
          sleeve: "0000",
        },
        p1: {
          userId: "u1",
          username: "P1",
          avatar: null,
          mainCards: starter.mainCards,
          spCards: starter.spCards,
          sleeve: "0000",
        },
      });
      s.players[0].energy = 10;
      s.players[0].bankEnergy = 3;
      s.players[0].hand = hand;
      s.players[0].deck = deck;
      return s;
    };

    // #2026 Jeice draws 1 Captain Ginyu, strictly 0 when none in deck
    const jeiceMiss = applyBattleAction(mkState("jeice-miss", [2026], [1001, 1002]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(jeiceMiss.ok).toBe(true);
    if (jeiceMiss.ok) {
      expect(jeiceMiss.state.players[0].hand.length).toBe(0);
      expect(jeiceMiss.state.players[0].deck.length).toBe(2);
    }

    const jeiceHit = applyBattleAction(mkState("jeice-hit", [2026], [1001, 1053, 1002]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(jeiceHit.ok).toBe(true);
    if (jeiceHit.ok) {
      expect(jeiceHit.state.players[0].hand).toEqual([1053]);
      expect(jeiceHit.state.players[0].deck).toEqual([1001, 1002]);
    }

    // #3015 Android 17 consumes 1 bank, draws strictly Android 18 (never random)
    const a17Miss = applyBattleAction(mkState("a17-miss", [3015], [1001, 1016]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(a17Miss.ok).toBe(true);
    if (a17Miss.ok) {
      expect(a17Miss.state.players[0].hand.length).toBe(0);
      expect(a17Miss.state.players[0].deck.length).toBe(2);
      expect(a17Miss.state.players[0].bankEnergy).toBe(2);
    }

    // #3004 Gohan (Teen, SSJ) draws strictly a Saiyan with Surge (#3002), never plain Saiyan (#1001)
    const gohanMiss = applyBattleAction(mkState("gohan-surge-miss", [3004], [1001, 1016]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(gohanMiss.ok).toBe(true);
    if (gohanMiss.ok) {
      expect(gohanMiss.state.players[0].hand.length).toBe(0);
    }

    const gohanHit = applyBattleAction(mkState("gohan-surge-hit", [3004], [1001, 3002]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(gohanHit.ok).toBe(true);
    if (gohanHit.ok) {
      expect(gohanHit.state.players[0].hand).toEqual([3002]);
    }

    // #3091 Watch and Learn draws up to 2 Event cards, 0 if none
    const watchMiss = applyBattleAction(mkState("watch-miss", [3091], [1001, 1016]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(watchMiss.ok).toBe(true);
    if (watchMiss.ok) {
      expect(watchMiss.state.players[0].hand.length).toBe(0);
    }

    // #2031 Android 20 requires Android 17 or 18 in deck and draws strictly those
    const a20Miss = applyBattleAction(mkState("a20-miss", [2031], [1001, 1016]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(a20Miss.ok).toBe(true);
    if (a20Miss.ok) {
      expect(a20Miss.state.players[0].hand.length).toBe(0);
    }

    // #1282 Cover Blown draws Gohan when present, otherwise falls back to 1 card per card text
    const coverHit = applyBattleAction(mkState("cover-hit", [1282], [1016, 1007, 1026]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(coverHit.ok).toBe(true);
    if (coverHit.ok) {
      expect(coverHit.state.players[0].hand).toEqual([1007]);
    }

    const coverFallback = applyBattleAction(mkState("cover-fb", [1282], [1016, 1026]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(coverFallback.ok).toBe(true);
    if (coverFallback.ok) {
      expect(coverFallback.state.players[0].hand.length).toBe(1);
    }

    // #2099 Reunited draws 1 card; draws a 2nd ONLY when the first drawn card is Goku
    const reunitedNoGoku = applyBattleAction(
      mkState("reunited-miss", [2099], [1016, 1026, 1001]),
      0,
      { type: "play_hand", handIndex: 0 },
    );
    expect(reunitedNoGoku.ok).toBe(true);
    if (reunitedNoGoku.ok) {
      expect(reunitedNoGoku.state.players[0].hand).toEqual([1016]);
    }

    const reunitedGoku = applyBattleAction(mkState("reunited-hit", [2099], [1001, 1026, 1016]), 0, {
      type: "play_hand",
      handIndex: 0,
    });
    expect(reunitedGoku.ok).toBe(true);
    if (reunitedGoku.ok) {
      expect(reunitedGoku.state.players[0].hand).toEqual([1001, 1026]);
    }
  });

  it("lets Unit-or-Leader heal cards target the Leader directly and flags full-HP kills as oneShot", () => {
    const starter = buildStarterGrant();
    const s = createBattleState({
      id: "heal-leader-choice",
      startingHp: 30000,
      p0: {
        userId: "u0",
        username: "P0",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "u1",
        username: "P1",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
    });
    s.players[0].energy = 10;
    s.players[0].hp = 18000;
    s.players[0].hand = [1278]; // Victorious and Tired: Recover 6000 HP to 1 Friendly Unit or your Leader
    s.players[0].field = [
      {
        instanceId: "ally_1",
        cardId: 1001,
        owner: 0,
        slotIndex: 0,
        cost: 2,
        icon: "Blue",
        attack: 3000,
        baseAttack: 3000,
        hp: 2000,
        maxHp: 5000,
        abilities: [],
        canAttack: false,
        attacksRemaining: 1,
        summonedTurn: 1,
        shieldActive: false,
        cannotAttackTurns: 0,
        cannotAttackLeaderTurns: 0,
      },
    ];
    const cast = applyBattleAction(s, 0, { type: "play_hand", handIndex: 0 });
    expect(cast.ok).toBe(true);
    if (!cast.ok) return;
    expect(cast.state.pendingTarget?.targetSide).toBe("ally_or_leader");
    expect(cast.state.pendingTarget?.validTargetIds).toContain(LEADER_TARGET_ID);
    expect(cast.state.pendingTarget?.validTargetIds).toContain("ally_1");
    // Must NOT have auto-healed Leader before the player chooses
    expect(cast.state.players[0].hp).toBe(18000);

    const pickLeader = applyBattleAction(cast.state, 0, {
      type: "select_effect_target",
      targetInstanceId: LEADER_TARGET_ID,
    });
    expect(pickLeader.ok).toBe(true);
    if (pickLeader.ok) {
      expect(pickLeader.state.players[0].hp).toBe(24000);
      expect(pickLeader.state.players[0].field[0]!.hp).toBe(2000);
      expect(pickLeader.state.pendingTarget).toBeNull();
    }

    // One-Shot detection: full-HP enemy destroyed in one hit emits oneShot: true
    const osState = createBattleState({
      id: "oneshot-test",
      startingHp: 30000,
      p0: {
        userId: "u0",
        username: "P0",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "u1",
        username: "P1",
        avatar: null,
        mainCards: starter.mainCards,
        spCards: starter.spCards,
        sleeve: "0000",
      },
    });
    osState.players[0].field = [
      {
        instanceId: "atk_big",
        cardId: 1003,
        owner: 0,
        slotIndex: 0,
        cost: 6,
        icon: "Blue",
        attack: 12000,
        baseAttack: 12000,
        hp: 10000,
        maxHp: 10000,
        abilities: [],
        canAttack: true,
        attacksRemaining: 1,
        summonedTurn: 0,
        shieldActive: false,
        cannotAttackTurns: 0,
        cannotAttackLeaderTurns: 0,
      },
    ];
    osState.players[1].field = [
      {
        instanceId: "def_full",
        cardId: 1001,
        owner: 1,
        slotIndex: 0,
        cost: 2,
        icon: "Blue",
        attack: 2000,
        baseAttack: 2000,
        hp: 4000,
        maxHp: 4000,
        abilities: [],
        canAttack: false,
        attacksRemaining: 1,
        summonedTurn: 0,
        shieldActive: false,
        cannotAttackTurns: 0,
        cannotAttackLeaderTurns: 0,
      },
    ];
    const hit = applyBattleAction(osState, 0, {
      type: "attack_unit",
      attackerInstanceId: "atk_big",
      targetInstanceId: "def_full",
    });
    expect(hit.ok).toBe(true);
    if (hit.ok) {
      expect(hit.state.events.some((e) => e.kind === "destroy" && e.oneShot === true)).toBe(true);
    }
  });
});
