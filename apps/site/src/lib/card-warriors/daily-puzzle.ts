// SPDX-License-Identifier: Apache-2.0
import { CARD_BY_ID } from "./catalog";
import type { ArenaHazardId, BattleState, FieldUnit } from "./types";

export interface DailyPuzzleDefinition {
  id: string;
  key: string;
  hazard: ArenaHazardId;
  playerHp: number;
  enemyHp: number;
  energy: number;
  bankEnergy: number;
  symbols: { Blue: number; Purple: number; Green: number; Yellow: number };
  hand: number[];
  spDeck: number[];
  playerField: { cardId: number; slotIndex: 0 | 1 | 2 | 3 | 4; canAttack?: boolean }[];
  enemyField: { cardId: number; slotIndex: 0 | 1 | 2 | 3 | 4 }[];
  rewardZeni: number;
  rewardShards: number;
}

/** Seven handcrafted 1-turn lethal puzzles rotating deterministically by UTC day. */
export const DAILY_PUZZLES: readonly DailyPuzzleDefinition[] = [
  {
    id: "pz_swift_strike",
    key: "pz1",
    hazard: "none",
    playerHp: 8000,
    enemyHp: 6000,
    energy: 3,
    bankEnergy: 0,
    symbols: { Blue: 2, Purple: 0, Green: 0, Yellow: 0 },
    hand: [3002], // Goku (Swift, 3 cost, 6000 ATK)
    spDeck: [],
    playerField: [],
    enemyField: [],
    rewardZeni: 5_000,
    rewardShards: 120,
  },
  {
    id: "pz_guard_break",
    key: "pz2",
    hazard: "none",
    playerHp: 6000,
    enemyHp: 4000,
    energy: 3,
    bankEnergy: 0,
    symbols: { Blue: 0, Purple: 0, Green: 1, Yellow: 0 },
    hand: [2014], // Gotenks SSJ3 (Swift + Piercing Strike, 3 cost, 5000 ATK)
    spDeck: [],
    playerField: [],
    enemyField: [{ cardId: 1089, slotIndex: 2 }], // Frog (Guard, 1000 HP) -> 4000 overflow lethal!
    rewardZeni: 5_000,
    rewardShards: 120,
  },
  {
    id: "pz_bank_surge",
    key: "pz3",
    hazard: "gravity_100x",
    playerHp: 5000,
    enemyHp: 7000,
    energy: 2,
    bankEnergy: 3,
    symbols: { Blue: 0, Purple: 2, Green: 0, Yellow: 0 },
    hand: [1050], // Burter (Swift, 5 cost, 7000 ATK)
    spDeck: [],
    playerField: [],
    enemyField: [],
    rewardZeni: 5_000,
    rewardShards: 120,
  },
  {
    id: "pz_team_combo",
    key: "pz4",
    hazard: "none",
    playerHp: 7000,
    enemyHp: 11000,
    energy: 3,
    bankEnergy: 0,
    symbols: { Blue: 2, Purple: 1, Green: 0, Yellow: 0 },
    hand: [3002], // Goku Swift 6000
    spDeck: [],
    playerField: [{ cardId: 1028, slotIndex: 1, canAttack: true }], // Trunks Kid 5000
    enemyField: [],
    rewardZeni: 5_000,
    rewardShards: 120,
  },
  {
    id: "pz_clear_then_hit",
    key: "pz5",
    hazard: "time_chamber",
    playerHp: 6000,
    enemyHp: 6000,
    energy: 3,
    bankEnergy: 0,
    symbols: { Blue: 2, Purple: 0, Green: 0, Yellow: 0 },
    hand: [3002], // Goku Swift 6000 -> hit leader AFTER clearing Frog!
    spDeck: [],
    playerField: [{ cardId: 1001, slotIndex: 2, canAttack: true }], // Goku 4000 clears Frog (Guard)
    enemyField: [{ cardId: 1089, slotIndex: 2 }], // Frog Guard 1000 HP
    rewardZeni: 5_000,
    rewardShards: 120,
  },
  {
    id: "pz_double_swift",
    key: "pz6",
    hazard: "sacred_regen",
    playerHp: 4000,
    enemyHp: 10000,
    energy: 4,
    bankEnergy: 0,
    symbols: { Blue: 2, Purple: 0, Green: 0, Yellow: 0 },
    hand: [3002, 1041], // Goku 6000 Swift + Saibaman 1000 Swift = 7000!
    spDeck: [],
    playerField: [],
    enemyField: [],
    rewardZeni: 5_000,
    rewardShards: 120,
  },
  {
    id: "pz_overflow_finisher",
    key: "pz7",
    hazard: "namek_eruption",
    playerHp: 5000,
    enemyHp: 9000,
    energy: 3,
    bankEnergy: 1,
    symbols: { Blue: 1, Purple: 0, Green: 1, Yellow: 0 },
    hand: [2014], // Gotenks SSJ3 (5000 Swift+Pierce -> 4000 overflow through Frog)
    spDeck: [],
    playerField: [{ cardId: 1028, slotIndex: 0, canAttack: true }], // Trunks 5000 -> lethal!
    enemyField: [{ cardId: 1089, slotIndex: 2 }], // Frog Guard 1000 HP
    rewardZeni: 5_000,
    rewardShards: 120,
  },
];

export function currentPuzzleDateKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function getDailyPuzzle(dateKey = currentPuzzleDateKey()): DailyPuzzleDefinition {
  const dayNum = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000);
  const idx = ((dayNum % DAILY_PUZZLES.length) + DAILY_PUZZLES.length) % DAILY_PUZZLES.length;
  return DAILY_PUZZLES[idx]!;
}

function makePuzzleUnit(
  cardId: number,
  owner: 0 | 1,
  slotIndex: 0 | 1 | 2 | 3 | 4,
  instanceId: string,
  canAttack: boolean,
): FieldUnit {
  const card = CARD_BY_ID.get(cardId);
  const atk = card?.attack ?? 1000;
  const hp = card?.hp ?? 1000;
  return {
    instanceId,
    cardId,
    owner,
    slotIndex,
    attack: atk,
    baseAttack: atk,
    hp,
    maxHp: hp,
    cost: card?.cost ?? 1,
    icon: card?.icon ?? "",
    abilities: card ? [...card.abilities] : [],
    canAttack,
    attacksRemaining: canAttack ? (card?.abilities.includes("Rush") ? 2 : 1) : 0,
    shieldActive: Boolean(card?.abilities.includes("Negate Damage")),
    cannotAttackTurns: 0,
    cannotAttackLeaderTurns: 0,
    summonedTurn: 0,
  };
}

/** Instantiates a fresh deterministic BattleState for the given Daily Puzzle. */
export function buildDailyPuzzleBattle(
  puzzle: DailyPuzzleDefinition,
  player: { userId: string; discordId?: string | null; username: string; avatar: string | null },
  enemyLabel: string,
): BattleState {
  let seq = 1;
  return {
    id: `puzzle-${puzzle.id}-${Date.now()}`,
    turn: 1,
    activePlayer: 0,
    phase: "main",
    winner: null,
    winReason: null,
    arenaHazard: puzzle.hazard,
    equippedPerks: [null, null],
    firstGuardHpBonus: [0, 0],
    firstUnitAtkBonus: [0, 0],
    firstUnitShield: [false, false],
    players: [
      {
        userId: player.userId,
        discordId: player.discordId ?? null,
        username: player.username,
        avatar: player.avatar,
        hp: puzzle.playerHp,
        maxHp: puzzle.playerHp,
        energy: puzzle.energy,
        maxEnergy: puzzle.energy,
        bankEnergy: puzzle.bankEnergy,
        bankUsed: false,
        symbols: { ...puzzle.symbols },
        deck: [1001, 1006, 1008],
        hand: [...puzzle.hand],
        spDeck: [...puzzle.spDeck],
        graveyard: [],
        field: puzzle.playerField.map((u) =>
          makePuzzleUnit(u.cardId, 0, u.slotIndex, `pz-u-${seq++}`, u.canAttack ?? true),
        ),
        sleeve: "0000",
      },
      {
        userId: `puzzle-ai-${puzzle.id}`,
        username: enemyLabel,
        avatar: null,
        hp: puzzle.enemyHp,
        maxHp: puzzle.enemyHp,
        energy: 0,
        maxEnergy: 0,
        bankEnergy: 0,
        bankUsed: true,
        symbols: { Blue: 0, Purple: 0, Green: 0, Yellow: 0 },
        deck: [1001, 1006, 1008],
        hand: [],
        spDeck: [],
        graveyard: [],
        field: puzzle.enemyField.map((u) =>
          makePuzzleUnit(u.cardId, 1, u.slotIndex, `pz-u-${seq++}`, false),
        ),
        sleeve: "0001",
      },
    ],
    pendingTarget: null,
    pendingTargetQueue: [],
    events: [
      {
        seq: 1,
        kind: "turn_start",
        actor: 0,
        summary: `Turn 1 — ${player.username} (${puzzle.energy}/${puzzle.energy} Energy)`,
      },
    ],
    nextEventSeq: 2,
    nextInstanceSeq: seq,
  };
}
