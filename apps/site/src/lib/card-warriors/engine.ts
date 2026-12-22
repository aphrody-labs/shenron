// SPDX-License-Identifier: Apache-2.0
import { CARD_BY_ID, CARD_LIST } from "./catalog";
import type {
  BattleAction,
  BattleEvent,
  BattlePlayerState,
  BattleState,
  BattleVfxKind,
  CardIcon,
  CwCard,
  FieldUnit,
  SymbolPool,
} from "./types";

function resolveSignatureAttackVfx(
  card: CwCard | undefined,
  isLethalLeader = false,
): BattleVfxKind {
  if (isLethalLeader) return "genkidama";
  const name = card?.name ?? "";
  if (/\b(goku|gohan|goten|krillin|roshi|cell)\b/i.test(name)) return "kamehameha";
  if (/\b(vegeta|trunks|vegito|gotenks)\b/i.test(name)) return "final_flash";
  if (/\b(frieza|buu|cooler|android|ginyu|dabura|babidi)\b/i.test(name)) return "supernova";
  return "ki_blast";
}

export const MAX_FIELD_SLOTS = 5;
export const MAX_HAND_SIZE = 8;
export const MAX_ENERGY_CAP = 10;
export const MAX_BANK_ENERGY = 10;
export const OPENING_HAND_SIZE = 4;

const SYMBOL_KEYS: readonly ("Blue" | "Purple" | "Green" | "Yellow")[] = [
  "Blue",
  "Purple",
  "Green",
  "Yellow",
];

function emptySymbols(): SymbolPool {
  return { Blue: 0, Purple: 0, Green: 0, Yellow: 0 };
}

function shuffleIds(ids: number[]): number[] {
  const out = [...ids];
  for (let i = out.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = (arr[0] ?? 0) % (i + 1);
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

function pushEvent(state: BattleState, event: Omit<BattleEvent, "seq">): void {
  state.events.push({
    ...event,
    seq: state.nextEventSeq++,
  });
  if (state.events.length > 60) {
    state.events = state.events.slice(-60);
  }
}

function createPlayer(input: {
  userId: string;
  discordId?: string | null;
  username: string;
  avatar: string | null;
  mainCards: number[];
  spCards: number[];
  sleeve: string;
  startingHp: number;
  bonusEnergy?: number;
}): BattlePlayerState {
  const deck = shuffleIds(input.mainCards);
  const hand = deck.splice(0, OPENING_HAND_SIZE);
  const bonus = Math.max(0, Math.min(5, Math.trunc(input.bonusEnergy ?? 0)));
  return {
    userId: input.userId,
    discordId: input.discordId ?? null,
    username: input.username,
    avatar: input.avatar,
    hp: input.startingHp,
    maxHp: input.startingHp,
    energy: bonus,
    maxEnergy: bonus,
    bankEnergy: bonus > 0 ? Math.min(MAX_BANK_ENERGY, bonus * 2) : 0,
    bankUsed: false,
    symbols: emptySymbols(),
    deck,
    hand,
    spDeck: [...input.spCards],
    graveyard: [],
    field: [],
    sleeve: input.sleeve || "0000",
  };
}

export function createBattleState(params: {
  id: string;
  startingHp?: number;
  p0StartingHp?: number;
  p1StartingHp?: number;
  p1BonusEnergy?: number;
  p0: {
    userId: string;
    discordId?: string | null;
    username: string;
    avatar: string | null;
    mainCards: number[];
    spCards: number[];
    sleeve: string;
  };
  p1: {
    userId: string;
    discordId?: string | null;
    username: string;
    avatar: string | null;
    mainCards: number[];
    spCards: number[];
    sleeve: string;
  };
}): BattleState {
  const startingHp = params.startingHp ?? 30000;
  const state: BattleState = {
    id: params.id,
    turn: 1,
    activePlayer: 0,
    phase: "main",
    winner: null,
    winReason: null,
    players: [
      createPlayer({ ...params.p0, startingHp: params.p0StartingHp ?? startingHp }),
      createPlayer({
        ...params.p1,
        startingHp: params.p1StartingHp ?? startingHp,
        bonusEnergy: params.p1BonusEnergy ?? 0,
      }),
    ],
    events: [],
    nextEventSeq: 1,
    nextInstanceSeq: 1,
  };
  beginTurn(state, 0, true);
  return state;
}

function drawCards(state: BattleState, playerIdx: 0 | 1, count: number): number {
  const p = state.players[playerIdx];
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (p.deck.length === 0) {
      finishMatch(state, playerIdx === 0 ? 1 : 0, "deck_out");
      return drawn;
    }
    const cardId = p.deck.shift()!;
    if (p.hand.length < MAX_HAND_SIZE) {
      p.hand.push(cardId);
      drawn++;
    } else {
      p.graveyard.push(cardId);
    }
  }
  return drawn;
}

function finishMatch(
  state: BattleState,
  winner: 0 | 1,
  reason: "hp_zero" | "deck_out" | "forfeit",
): void {
  if (state.phase === "finished") return;
  state.phase = "finished";
  state.winner = winner;
  state.winReason = reason;
  pushEvent(state, {
    kind: "victory",
    actor: winner,
    summary: `${state.players[winner].username} wins (${reason})`,
  });
}

function beginTurn(state: BattleState, playerIdx: 0 | 1, isVeryFirstTurn = false): void {
  const p = state.players[playerIdx];
  state.activePlayer = playerIdx;
  p.maxEnergy = Math.min(MAX_ENERGY_CAP, p.maxEnergy + 1);
  p.energy = p.maxEnergy;

  for (const unit of p.field) {
    if (unit.cannotAttackTurns > 0) unit.cannotAttackTurns--;
    if (unit.cannotAttackLeaderTurns > 0) unit.cannotAttackLeaderTurns--;
    unit.canAttack = unit.cannotAttackTurns === 0;
    unit.attacksRemaining = unit.abilities.includes("Rush") ? 2 : 1;
  }

  pushEvent(state, {
    kind: "turn_start",
    actor: playerIdx,
    summary: `Turn ${state.turn} — ${p.username} (${p.energy}/${p.maxEnergy} Energy)`,
  });

  if (!isVeryFirstTurn) {
    drawCards(state, playerIdx, 1);
  }
}

function extractFirstNumber(text: string, fallback: number): number {
  const match = text.replace(/,/g, "").match(/\b(\d{1,5})\b/);
  if (!match) return fallback;
  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function checkRequirements(
  state: BattleState,
  playerIdx: 0 | 1,
  requirements: string,
): { met: boolean; consumeSymbols: Partial<SymbolPool>; consumeBank: number } {
  const empty = { met: true, consumeSymbols: {} as Partial<SymbolPool>, consumeBank: 0 };
  const req = requirements.trim();
  if (!req) return empty;
  const lower = req.toLowerCase();
  const p = state.players[playerIdx];
  const opp = state.players[playerIdx === 0 ? 1 : 0];

  if (lower.includes("your turn") && state.activePlayer !== playerIdx) {
    return { ...empty, met: false };
  }
  if (lower.includes("last card in hand") && p.hand.length > 0) {
    return { ...empty, met: false };
  }
  if (lower.includes("5 units") && p.field.length < 5) {
    return { ...empty, met: false };
  }
  if (lower.includes("friendly unit") && p.field.length === 0) {
    return { ...empty, met: false };
  }
  if (lower.includes("units on both sides") && (p.field.length === 0 || opp.field.length === 0)) {
    return { ...empty, met: false };
  }

  // Bank energy requirement / consumption
  let consumeBank = 0;
  if (lower.includes("bank")) {
    const needed = extractFirstNumber(lower, 1);
    if (p.bankEnergy < needed) return { ...empty, met: false };
    if (lower.includes("consume")) consumeBank = needed;
  }

  // Symbol ownership or consumption requirements ("Blue owned", "Purple Purple Consumed", etc.)
  const consumeSymbols: Partial<SymbolPool> = {};
  for (const sym of SYMBOL_KEYS) {
    const re = new RegExp(`\\b${sym.toLowerCase()}\\b`, "g");
    const count = (lower.match(re) ?? []).length;
    if (count > 0) {
      if (p.symbols[sym] < count) {
        return { ...empty, met: false };
      }
      if (lower.includes("consumed")) {
        consumeSymbols[sym] = count;
      }
    }
  }

  return { met: true, consumeSymbols, consumeBank };
}

function addSymbol(player: BattlePlayerState, icon: CardIcon): void {
  if (icon === "Blue" || icon === "Purple" || icon === "Green" || icon === "Yellow") {
    player.symbols[icon] = Math.min(9, player.symbols[icon] + 1);
  }
}

function spawnUnit(state: BattleState, playerIdx: 0 | 1, card: CwCard): FieldUnit | null {
  const p = state.players[playerIdx];
  if (p.field.length >= MAX_FIELD_SLOTS) return null;
  const abilities = [...card.abilities];
  const atk = Math.max(0, card.attack ?? 1000);
  const hp = Math.max(1000, card.hp ?? 1000);
  const swift = abilities.includes("Swift");
  const unit: FieldUnit = {
    instanceId: `u_${state.nextInstanceSeq++}`,
    cardId: card.id,
    owner: playerIdx,
    attack: atk,
    baseAttack: atk,
    hp,
    maxHp: hp,
    cost: card.cost,
    icon: card.icon,
    abilities,
    canAttack: swift,
    attacksRemaining: abilities.includes("Rush") ? 2 : 1,
    shieldActive: abilities.includes("Negate Damage"),
    cannotAttackTurns: 0,
    cannotAttackLeaderTurns: 0,
    summonedTurn: state.turn,
  };
  p.field.push(unit);
  return unit;
}

function destroyUnit(state: BattleState, ownerIdx: 0 | 1, instanceId: string): void {
  const owner = state.players[ownerIdx];
  const idx = owner.field.findIndex((u) => u.instanceId === instanceId);
  if (idx === -1) return;
  const [removed] = owner.field.splice(idx, 1);
  if (!removed) return;
  owner.graveyard.push(removed.cardId);
  pushEvent(state, {
    kind: "destroy",
    vfx: "destroy_ko",
    actor: ownerIdx,
    cardId: removed.cardId,
    targetInstanceId: removed.instanceId,
    summary: `${CARD_BY_ID.get(removed.cardId)?.name ?? "Unit"} defeated`,
  });
}

function applyDamageToUnit(
  state: BattleState,
  attackerIdx: 0 | 1,
  ownerIdx: 0 | 1,
  unit: FieldUnit,
  damage: number,
): number {
  if (damage <= 0) return 0;
  if (unit.shieldActive) {
    unit.shieldActive = false;
    pushEvent(state, {
      kind: "effect",
      vfx: "shield_block",
      actor: ownerIdx,
      targetInstanceId: unit.instanceId,
      summary: "Negate Damage blocked the hit",
    });
    return 0;
  }
  const excess = Math.max(0, damage - unit.hp);
  unit.hp -= damage;
  pushEvent(state, {
    kind: "damage",
    actor: attackerIdx,
    targetInstanceId: unit.instanceId,
    amount: damage,
    summary: `-${damage} HP`,
  });
  if (unit.hp <= 0) {
    destroyUnit(state, ownerIdx, unit.instanceId);
  }
  return excess;
}

function applyDamageToLeader(
  state: BattleState,
  attackerIdx: 0 | 1,
  targetPlayer: 0 | 1,
  damage: number,
): void {
  if (damage <= 0) return;
  const victim = state.players[targetPlayer];
  victim.hp = Math.max(0, victim.hp - damage);
  pushEvent(state, {
    kind: "damage",
    actor: attackerIdx,
    targetPlayer,
    amount: damage,
    summary: `${victim.username} takes ${damage} damage`,
  });
  if (victim.hp <= 0) {
    finishMatch(state, attackerIdx, "hp_zero");
  }
}

function executeCardEffects(
  state: BattleState,
  playerIdx: 0 | 1,
  card: CwCard,
  sourceUnit: FieldUnit | null,
  preferredTargetId?: string,
): void {
  const p = state.players[playerIdx];
  const oppIdx: 0 | 1 = playerIdx === 0 ? 1 : 0;
  const opp = state.players[oppIdx];

  for (const eff of card.effects) {
    const reqCheck = checkRequirements(state, playerIdx, eff.requirements);
    if (!reqCheck.met) continue;

    // Apply requirement costs
    if (reqCheck.consumeBank > 0) {
      p.bankEnergy = Math.max(0, p.bankEnergy - reqCheck.consumeBank);
    }
    for (const sym of SYMBOL_KEYS) {
      const c = reqCheck.consumeSymbols[sym] ?? 0;
      if (c > 0) p.symbols[sym] = Math.max(0, p.symbols[sym] - c);
    }

    const descLower = eff.description.toLowerCase();
    const targetEnemy =
      opp.field.find((u) => u.instanceId === preferredTargetId) ?? opp.field[0] ?? null;
    const targetAlly =
      p.field.find((u) => u.instanceId === preferredTargetId) ?? sourceUnit ?? p.field[0] ?? null;

    for (const effType of eff.types) {
      switch (effType) {
        case "Draw Card": {
          const n = Math.min(4, extractFirstNumber(eff.description, 1));
          drawCards(state, playerIdx, n);
          pushEvent(state, {
            kind: "effect",
            vfx: "draw",
            actor: playerIdx,
            cardId: card.id,
            amount: n,
            summary: `${card.name}: +${n} card(s)`,
          });
          break;
        }
        case "Deal Damage": {
          const dmg = extractFirstNumber(eff.description, 2000);
          const actualDmg = dmg < 100 ? dmg * 1000 : dmg;
          if (descLower.includes("all") && opp.field.length > 0) {
            const snapshot = opp.field.slice();
            for (const u of snapshot) {
              applyDamageToUnit(state, playerIdx, oppIdx, u, actualDmg);
            }
          } else if (descLower.includes("leader") || descLower.includes("opponent's life")) {
            applyDamageToLeader(state, playerIdx, oppIdx, actualDmg);
          } else if (targetEnemy) {
            applyDamageToUnit(state, playerIdx, oppIdx, targetEnemy, actualDmg);
          } else {
            applyDamageToLeader(state, playerIdx, oppIdx, actualDmg);
          }
          break;
        }
        case "Add Attack": {
          const bonus = extractFirstNumber(eff.description, 2000);
          const actual = bonus < 100 ? bonus * 1000 : bonus;
          const targets = descLower.includes("all") ? p.field : targetAlly ? [targetAlly] : [];
          for (const u of targets) {
            u.attack += actual;
            pushEvent(state, {
              kind: "buff",
              vfx: "buff_power",
              actor: playerIdx,
              targetInstanceId: u.instanceId,
              amount: actual,
              summary: `+${actual} ATK`,
            });
          }
          break;
        }
        case "Add Hit Points":
        case "Recover Hit Points": {
          const bonus = extractFirstNumber(eff.description, 2000);
          const actual = bonus < 100 ? bonus * 1000 : bonus;
          const targets = descLower.includes("all") ? p.field : targetAlly ? [targetAlly] : [];
          for (const u of targets) {
            if (effType === "Add Hit Points") {
              u.maxHp += actual;
              u.hp += actual;
            } else {
              u.hp = Math.min(u.maxHp, u.hp + actual);
            }
            pushEvent(state, {
              kind: "heal",
              vfx: "regen",
              actor: playerIdx,
              targetInstanceId: u.instanceId,
              amount: actual,
              summary: `+${actual} HP`,
            });
          }
          break;
        }
        case "Recover Life Points": {
          const heal = extractFirstNumber(eff.description, 3000);
          const actual = heal < 100 ? heal * 1000 : heal;
          p.hp = Math.min(p.maxHp, p.hp + actual);
          pushEvent(state, {
            kind: "heal",
            vfx: "regen",
            actor: playerIdx,
            targetPlayer: playerIdx,
            amount: actual,
            summary: `+${actual} Life Points`,
          });
          break;
        }
        case "Swift Attack": {
          if (targetAlly) {
            if (!targetAlly.abilities.includes("Swift")) targetAlly.abilities.push("Swift");
            targetAlly.canAttack = true;
          }
          break;
        }
        case "Guard": {
          if (targetAlly && !targetAlly.abilities.includes("Guard")) {
            targetAlly.abilities.push("Guard");
          }
          break;
        }
        case "Piercing Strike": {
          if (targetAlly && !targetAlly.abilities.includes("Piercing Strike")) {
            targetAlly.abilities.push("Piercing Strike");
          }
          break;
        }
        case "Rush": {
          if (targetAlly) {
            if (!targetAlly.abilities.includes("Rush")) targetAlly.abilities.push("Rush");
            targetAlly.attacksRemaining = Math.max(targetAlly.attacksRemaining, 2);
          }
          break;
        }
        case "Overpower": {
          if (targetAlly && !targetAlly.abilities.includes("Overpower")) {
            targetAlly.abilities.push("Overpower");
          }
          break;
        }
        case "Negate Damage": {
          if (targetAlly) {
            targetAlly.shieldActive = true;
          }
          break;
        }
        case "Natural Recovery": {
          if (targetAlly && !targetAlly.abilities.includes("Natural Recovery")) {
            targetAlly.abilities.push("Natural Recovery");
          }
          break;
        }
        case "Kill Character":
        case "Destroy Character": {
          if (targetEnemy) {
            destroyUnit(state, oppIdx, targetEnemy.instanceId);
          }
          break;
        }
        case "Return Character":
        case "Return Opponent Card To Deck": {
          if (targetEnemy) {
            const idx = opp.field.findIndex((u) => u.instanceId === targetEnemy.instanceId);
            if (idx !== -1) {
              opp.field.splice(idx, 1);
              if (effType === "Return Opponent Card To Deck") {
                opp.deck.push(targetEnemy.cardId);
              } else if (opp.hand.length < MAX_HAND_SIZE) {
                opp.hand.push(targetEnemy.cardId);
              } else {
                opp.graveyard.push(targetEnemy.cardId);
              }
              pushEvent(state, {
                kind: "effect",
                vfx: "return_bounce",
                actor: playerIdx,
                cardId: card.id,
                targetInstanceId: targetEnemy.instanceId,
                summary: `${CARD_BY_ID.get(targetEnemy.cardId)?.name ?? "Unit"} returned`,
              });
            }
          }
          break;
        }
        case "Add Bank Energy": {
          const n = Math.min(5, extractFirstNumber(eff.description, 1));
          p.bankEnergy = Math.min(MAX_BANK_ENERGY, p.bankEnergy + n);
          pushEvent(state, {
            kind: "effect",
            vfx: "bank_surge",
            actor: playerIdx,
            amount: n,
            summary: `+${n} Bank Energy`,
          });
          break;
        }
        case "Unlock Bank":
        case "Restore Bank": {
          p.bankUsed = false;
          pushEvent(state, {
            kind: "effect",
            vfx: "bank_surge",
            actor: playerIdx,
            summary: "Energy Bank Restored",
          });
          break;
        }
        case "Increase Energy Limit": {
          p.maxEnergy = Math.min(MAX_ENERGY_CAP, p.maxEnergy + 1);
          p.energy = Math.min(MAX_ENERGY_CAP + MAX_BANK_ENERGY, p.energy + 1);
          pushEvent(state, {
            kind: "effect",
            vfx: "bank_surge",
            actor: playerIdx,
            summary: "+1 Max Energy",
          });
          break;
        }
        case "Unable To Attack": {
          if (targetEnemy) {
            targetEnemy.cannotAttackTurns = Math.max(targetEnemy.cannotAttackTurns, 1);
            targetEnemy.canAttack = false;
            pushEvent(state, {
              kind: "effect",
              vfx: "freeze_lock",
              actor: playerIdx,
              targetInstanceId: targetEnemy.instanceId,
              summary: "Target unable to attack",
            });
          }
          break;
        }
        case "Unable To Attack Leader": {
          if (targetEnemy) {
            targetEnemy.cannotAttackLeaderTurns = Math.max(targetEnemy.cannotAttackLeaderTurns, 1);
            pushEvent(state, {
              kind: "effect",
              vfx: "freeze_lock",
              actor: playerIdx,
              targetInstanceId: targetEnemy.instanceId,
              summary: "Target unable to attack Leader",
            });
          }
          break;
        }
        case "Remove Effects": {
          if (targetEnemy) {
            targetEnemy.abilities = [];
            targetEnemy.shieldActive = false;
            targetEnemy.attack = targetEnemy.baseAttack;
            pushEvent(state, {
              kind: "effect",
              vfx: "debuff_strip",
              actor: playerIdx,
              targetInstanceId: targetEnemy.instanceId,
              summary: "Effects removed",
            });
          }
          break;
        }
        case "Gain Symbol": {
          for (const sym of SYMBOL_KEYS) {
            if (descLower.includes(sym.toLowerCase())) {
              addSymbol(p, sym);
            }
          }
          break;
        }
        case "Summon Special Character": {
          if (p.spDeck.length > 0 && p.field.length < MAX_FIELD_SLOTS) {
            const spId = p.spDeck.shift()!;
            const spCard = CARD_BY_ID.get(spId);
            if (spCard) {
              const spawned = spawnUnit(state, playerIdx, spCard);
              addSymbol(p, spCard.icon);
              pushEvent(state, {
                kind: "summon_sp",
                actor: playerIdx,
                cardId: spCard.id,
                sourceInstanceId: spawned?.instanceId,
                summary: `SP Summon: ${spCard.name}`,
              });
            }
          }
          break;
        }
        case "Summon Support": {
          if (p.field.length < MAX_FIELD_SLOTS) {
            const support = CARD_LIST.find((c) => c.type === "Support") ?? card;
            spawnUnit(state, playerIdx, support);
          }
          break;
        }
        case "Return From Graveyard": {
          if (p.graveyard.length > 0 && p.hand.length < MAX_HAND_SIZE) {
            const recovered = p.graveyard.pop()!;
            p.hand.push(recovered);
          }
          break;
        }
        case "Discard Card": {
          if (opp.hand.length > 0 && descLower.includes("opponent")) {
            const discarded = opp.hand.pop()!;
            opp.graveyard.push(discarded);
          }
          break;
        }
        default:
          break;
      }
    }
  }
}

export function canSummonSpCard(player: BattlePlayerState, spCard: CwCard): boolean {
  if (player.field.length >= MAX_FIELD_SLOTS) return false;
  if (player.energy < spCard.cost) return false;
  if (
    spCard.icon === "Blue" ||
    spCard.icon === "Purple" ||
    spCard.icon === "Green" ||
    spCard.icon === "Yellow"
  ) {
    // SP Cards require at least 1 matching Symbol accumulated on the player's HUD
    return player.symbols[spCard.icon] >= 1;
  }
  return true;
}

export function applyBattleAction(
  prevState: BattleState,
  actorIdx: 0 | 1,
  action: BattleAction,
): { ok: true; state: BattleState } | { ok: false; error: string } {
  const state: BattleState = structuredClone(prevState);

  if (state.phase === "finished") {
    return { ok: false, error: "match_finished" };
  }

  if (action.type === "forfeit") {
    finishMatch(state, actorIdx === 0 ? 1 : 0, "forfeit");
    return { ok: true, state };
  }

  if (state.activePlayer !== actorIdx) {
    return { ok: false, error: "not_your_turn" };
  }

  const p = state.players[actorIdx];
  const oppIdx: 0 | 1 = actorIdx === 0 ? 1 : 0;
  const opp = state.players[oppIdx];

  switch (action.type) {
    case "play_hand": {
      if (action.handIndex < 0 || action.handIndex >= p.hand.length) {
        return { ok: false, error: "invalid_hand_index" };
      }
      const cardId = p.hand[action.handIndex]!;
      const card = CARD_BY_ID.get(cardId);
      if (!card) return { ok: false, error: "unknown_card" };
      if (p.energy < card.cost) return { ok: false, error: "insufficient_energy" };

      if (card.type === "Character" || card.type === "Special" || card.type === "Support") {
        if (p.field.length >= MAX_FIELD_SLOTS) {
          return { ok: false, error: "field_full" };
        }
        p.energy -= card.cost;
        p.hand.splice(action.handIndex, 1);
        const unit = spawnUnit(state, actorIdx, card);
        addSymbol(p, card.icon);
        pushEvent(state, {
          kind: "play_card",
          actor: actorIdx,
          cardId: card.id,
          sourceInstanceId: unit?.instanceId,
          summary: `${p.username} deploys ${card.name}`,
        });
        executeCardEffects(state, actorIdx, card, unit, action.targetInstanceId);
        return { ok: true, state };
      }

      // Event Card
      p.energy -= card.cost;
      p.hand.splice(action.handIndex, 1);
      p.graveyard.push(card.id);
      addSymbol(p, card.icon);
      pushEvent(state, {
        kind: "event_cast",
        actor: actorIdx,
        cardId: card.id,
        targetInstanceId: action.targetInstanceId,
        summary: `${p.username} activates ${card.name}`,
      });
      executeCardEffects(state, actorIdx, card, null, action.targetInstanceId);
      return { ok: true, state };
    }

    case "summon_sp": {
      if (action.spIndex < 0 || action.spIndex >= p.spDeck.length) {
        return { ok: false, error: "invalid_sp_index" };
      }
      const cardId = p.spDeck[action.spIndex]!;
      const card = CARD_BY_ID.get(cardId);
      if (!card) return { ok: false, error: "unknown_card" };
      if (!canSummonSpCard(p, card)) {
        return { ok: false, error: "sp_requirements_unmet" };
      }
      p.energy -= card.cost;
      p.spDeck.splice(action.spIndex, 1);
      const unit = spawnUnit(state, actorIdx, card);
      addSymbol(p, card.icon);
      pushEvent(state, {
        kind: "summon_sp",
        vfx: "sp_pillar",
        actor: actorIdx,
        cardId: card.id,
        sourceInstanceId: unit?.instanceId,
        summary: `${p.username} SP-Summons ${card.name}`,
      });
      executeCardEffects(state, actorIdx, card, unit);
      return { ok: true, state };
    }

    case "release_bank": {
      if (p.bankUsed) return { ok: false, error: "bank_already_used" };
      if (p.bankEnergy <= 0) return { ok: false, error: "bank_empty" };
      const gained = p.bankEnergy;
      p.energy += gained;
      p.bankEnergy = 0;
      p.bankUsed = true;
      pushEvent(state, {
        kind: "bank_release",
        vfx: "bank_surge",
        actor: actorIdx,
        amount: gained,
        summary: `${p.username} releases Energy Bank (+${gained} Energy)`,
      });
      return { ok: true, state };
    }

    case "attack_unit": {
      const attacker = p.field.find((u) => u.instanceId === action.attackerInstanceId);
      if (!attacker) return { ok: false, error: "attacker_not_found" };
      if (!attacker.canAttack || attacker.attacksRemaining <= 0) {
        return { ok: false, error: "attacker_exhausted" };
      }
      const target = opp.field.find((u) => u.instanceId === action.targetInstanceId);
      if (!target) return { ok: false, error: "target_not_found" };

      const hasGuard = opp.field.some((u) => u.abilities.includes("Guard"));
      if (hasGuard && !target.abilities.includes("Guard")) {
        return { ok: false, error: "must_attack_guard" };
      }

      attacker.attacksRemaining -= 1;
      if (attacker.attacksRemaining <= 0) attacker.canAttack = false;

      const hasSurge = attacker.abilities.includes("Surge");
      if (hasSurge) {
        attacker.attack += 1000;
        p.bankEnergy = Math.min(MAX_BANK_ENERGY, p.bankEnergy + 1);
      }
      const bonusDmg = attacker.abilities.includes("Overpower") ? 1000 : 0;
      const strikePower = attacker.attack + bonusDmg;
      const counterPower = target.attack;
      const attackerCard = CARD_BY_ID.get(attacker.cardId);

      pushEvent(state, {
        kind: "attack",
        vfx: resolveSignatureAttackVfx(attackerCard, false),
        actor: actorIdx,
        cardId: attacker.cardId,
        sourceInstanceId: attacker.instanceId,
        targetInstanceId: target.instanceId,
        amount: strikePower,
        summary: `${attackerCard?.name ?? "Unit"} attacks ${CARD_BY_ID.get(target.cardId)?.name ?? "Unit"} (${strikePower})`,
      });

      const excess = applyDamageToUnit(state, actorIdx, oppIdx, target, strikePower);
      if (excess > 0 && attacker.abilities.includes("Piercing Strike")) {
        pushEvent(state, {
          kind: "effect",
          vfx: "pierce",
          actor: actorIdx,
          targetPlayer: oppIdx,
          amount: excess,
          summary: `Piercing Strike deals ${excess} overflow damage`,
        });
        applyDamageToLeader(state, actorIdx, oppIdx, excess);
      }
      if (state.phase === "main") {
        applyDamageToUnit(state, oppIdx, actorIdx, attacker, counterPower);
      }
      return { ok: true, state };
    }

    case "attack_leader": {
      const attacker = p.field.find((u) => u.instanceId === action.attackerInstanceId);
      if (!attacker) return { ok: false, error: "attacker_not_found" };
      if (!attacker.canAttack || attacker.attacksRemaining <= 0) {
        return { ok: false, error: "attacker_exhausted" };
      }
      if (attacker.cannotAttackLeaderTurns > 0) {
        return { ok: false, error: "cannot_attack_leader" };
      }
      const hasGuard = opp.field.some((u) => u.abilities.includes("Guard"));
      if (hasGuard) {
        return { ok: false, error: "must_attack_guard" };
      }

      attacker.attacksRemaining -= 1;
      if (attacker.attacksRemaining <= 0) attacker.canAttack = false;

      if (attacker.abilities.includes("Surge")) {
        attacker.attack += 1000;
        p.bankEnergy = Math.min(MAX_BANK_ENERGY, p.bankEnergy + 1);
      }
      const strikePower = attacker.attack + (attacker.abilities.includes("Overpower") ? 1000 : 0);
      const attackerCard = CARD_BY_ID.get(attacker.cardId);
      const isLethal = strikePower >= opp.hp;
      pushEvent(state, {
        kind: "direct_attack",
        vfx: resolveSignatureAttackVfx(attackerCard, isLethal),
        actor: actorIdx,
        cardId: attacker.cardId,
        sourceInstanceId: attacker.instanceId,
        targetPlayer: oppIdx,
        amount: strikePower,
        summary: `${attackerCard?.name ?? "Unit"} strikes ${opp.username} for ${strikePower}`,
      });
      applyDamageToLeader(state, actorIdx, oppIdx, strikePower);
      return { ok: true, state };
    }

    case "end_turn": {
      // Natural Recovery heals friendly units with the keyword
      for (const u of p.field) {
        if (u.abilities.includes("Natural Recovery") && u.hp < u.maxHp) {
          const heal = Math.min(u.maxHp - u.hp, 2000);
          u.hp += heal;
          pushEvent(state, {
            kind: "heal",
            vfx: "regen",
            actor: actorIdx,
            targetInstanceId: u.instanceId,
            amount: heal,
            summary: `Natural Recovery +${heal} HP`,
          });
        }
      }
      // Bank any leftover energy
      if (p.energy > 0) {
        p.bankEnergy = Math.min(MAX_BANK_ENERGY, p.bankEnergy + p.energy);
      }
      if (actorIdx === 1) {
        state.turn += 1;
      }
      beginTurn(state, oppIdx, false);
      return { ok: true, state };
    }
  }
}

export type AiDifficultyTier = "easy" | "normal" | "hard" | "hardcore" | "majin_buu" | "goku_eogt";

/**
 * Tactical AI controller for Solo Campaign & 6-Tier Free Training (returns next best action for player 1).
 * Higher tiers (hardcore, majin_buu, goku_eogt) calculate lethal lines, optimal SP combos,
 * energy-bank bursts, and threat-prioritized trades.
 */
export function chooseNextAiAction(state: BattleState, difficulty: AiDifficultyTier): BattleAction {
  const ai = state.players[1];
  const player = state.players[0];
  const isElite =
    difficulty === "hardcore" || difficulty === "majin_buu" || difficulty === "goku_eogt";
  const isBoss = difficulty === "majin_buu" || difficulty === "goku_eogt";

  // 0. Elite/Boss AI checks immediate lethal on board before spending energy needlessly
  const readyNow = ai.field.filter((u) => u.canAttack && u.attacksRemaining > 0);
  const guardsNow = player.field.filter((u) => u.abilities.includes("Guard"));
  if (isElite && guardsNow.length === 0 && readyNow.length > 0) {
    const readyDamage = readyNow.reduce(
      (sum, u) =>
        sum +
        (u.cannotAttackLeaderTurns === 0
          ? (u.attack + (u.abilities.includes("Overpower") ? 1000 : 0)) * u.attacksRemaining
          : 0),
      0,
    );
    if (readyDamage >= player.hp) {
      const striker = readyNow.find((u) => u.cannotAttackLeaderTurns === 0);
      if (striker) {
        return { type: "attack_leader", attackerInstanceId: striker.instanceId };
      }
    }
  }

  // 1. Release Energy Bank when AI can unlock a high-cost power swing or SP summon
  const bankThreshold = difficulty === "easy" ? 5 : isBoss ? 1 : difficulty === "hardcore" ? 2 : 3;
  if (!ai.bankUsed && ai.bankEnergy >= bankThreshold) {
    const highCostPlayable = ai.hand.some((id) => {
      const c = CARD_BY_ID.get(id);
      return c && c.cost > ai.energy && c.cost <= ai.energy + ai.bankEnergy;
    });
    const highSp = ai.spDeck.some((id) => {
      const c = CARD_BY_ID.get(id);
      return (
        c &&
        c.cost > ai.energy &&
        c.cost <= ai.energy + ai.bankEnergy &&
        (!c.icon || ai.symbols[c.icon] >= 1)
      );
    });
    if (highCostPlayable || highSp) {
      return { type: "release_bank" };
    }
  }

  // 2. SP Summon if ready & strong (boss tiers strongly prioritize SP finishers)
  if (ai.field.length < MAX_FIELD_SLOTS) {
    let bestSpIdx = -1;
    let bestSpScore = -1;
    for (let i = 0; i < ai.spDeck.length; i++) {
      const c = CARD_BY_ID.get(ai.spDeck[i]!);
      if (c && canSummonSpCard(ai, c)) {
        const keywordBonus =
          (c.abilities.includes("Swift") ? 3000 : 0) +
          (c.abilities.includes("Rush") ? 3200 : 0) +
          (c.abilities.includes("Piercing Strike") ? 1800 : 0);
        const score =
          (c.attack ?? 0) + (c.hp ?? 0) + c.rarity * 1800 + (isElite ? keywordBonus : 0);
        if (score > bestSpScore) {
          bestSpScore = score;
          bestSpIdx = i;
        }
      }
    }
    if (bestSpIdx !== -1) {
      return { type: "summon_sp", spIndex: bestSpIdx };
    }
  }

  // 3. Play highest-value affordable card from hand (symbol-aware for elite tiers)
  let bestHandIdx = -1;
  let bestScore = -1;
  let bestTarget: string | undefined;
  const highestThreatEnemy = [...player.field].sort((a, b) => b.attack - a.attack)[0];
  const strongestAlly = [...ai.field].sort((a, b) => b.attack - a.attack)[0];

  for (let i = 0; i < ai.hand.length; i++) {
    const c = CARD_BY_ID.get(ai.hand[i]!);
    if (!c || c.cost > ai.energy) continue;
    if (c.type === "Character" && ai.field.length >= MAX_FIELD_SLOTS) continue;
    if (c.type === "Event" && player.field.length === 0 && ai.field.length === 0) continue;

    let score =
      (c.type === "Character" ? (c.attack ?? 0) + (c.hp ?? 0) * 0.7 : 3800) +
      c.cost * 850 +
      c.rarity * 650;

    if (isElite) {
      if (c.abilities.includes("Swift")) score += 2600;
      if (c.abilities.includes("Rush")) score += 2800;
      if (c.abilities.includes("Guard") && ai.hp <= ai.maxHp * 0.55) score += 2400;
      // Bonus for unlocking SP Deck symbols
      if (
        c.icon &&
        ai.symbols[c.icon] === 0 &&
        ai.spDeck.some((spId) => CARD_BY_ID.get(spId)?.icon === c.icon)
      ) {
        score += 3200;
      }
      if (difficulty === "goku_eogt") {
        score += c.effects.length * 1400;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestHandIdx = i;
      const isBuffEvent =
        c.type === "Event" &&
        c.effects.some((e) =>
          e.types.some((t) => t === "Add Attack" || t === "Add Hit Points" || t === "Swift Attack"),
        );
      bestTarget = isBuffEvent ? strongestAlly?.instanceId : highestThreatEnemy?.instanceId;
    }
  }
  if (bestHandIdx !== -1) {
    return { type: "play_hand", handIndex: bestHandIdx, targetInstanceId: bestTarget };
  }

  // 4. Attack with ready units
  const attackers = ai.field.filter((u) => u.canAttack && u.attacksRemaining > 0);
  if (attackers.length > 0) {
    // Elite tiers pick optimal attacker order (lowest ATK to pop shields/weak guards first)
    const orderedAttackers = isElite
      ? [...attackers].sort((a, b) => a.attack - b.attack)
      : attackers;
    const attacker = orderedAttackers[0]!;
    const guards = player.field.filter((u) => u.abilities.includes("Guard"));
    if (guards.length > 0) {
      const killableGuard = guards
        .filter(
          (g) => attacker.attack + (attacker.abilities.includes("Overpower") ? 1000 : 0) >= g.hp,
        )
        .sort((a, b) => b.attack - a.attack)[0];
      const target = killableGuard ?? guards.sort((a, b) => a.hp - b.hp)[0]!;
      return {
        type: "attack_unit",
        attackerInstanceId: attacker.instanceId,
        targetInstanceId: target.instanceId,
      };
    }

    // Lethal check on leader
    const totalReadyAtk = attackers.reduce(
      (s, u) =>
        s +
        (u.cannotAttackLeaderTurns === 0
          ? (u.attack + (u.abilities.includes("Overpower") ? 1000 : 0)) * u.attacksRemaining
          : 0),
      0,
    );
    if (totalReadyAtk >= player.hp && attacker.cannotAttackLeaderTurns === 0) {
      return { type: "attack_leader", attackerInstanceId: attacker.instanceId };
    }

    // Favorable trade on normal/hard/elite/boss
    if (difficulty !== "easy" && player.field.length > 0) {
      const strikePow = attacker.attack + (attacker.abilities.includes("Overpower") ? 1000 : 0);
      const favorable = player.field
        .filter((t) => {
          const killsTarget = !t.shieldActive && strikePow >= t.hp;
          const survives = attacker.shieldActive || t.attack < attacker.hp;
          if (isBoss) {
            return (killsTarget && survives) || (killsTarget && t.attack >= 5000);
          }
          return killsTarget && (survives || t.attack >= 6000);
        })
        .sort((a, b) => b.attack - a.attack)[0];
      if (favorable) {
        return {
          type: "attack_unit",
          attackerInstanceId: attacker.instanceId,
          targetInstanceId: favorable.instanceId,
        };
      }
    }

    if (attacker.cannotAttackLeaderTurns === 0) {
      return { type: "attack_leader", attackerInstanceId: attacker.instanceId };
    }
    if (player.field.length > 0) {
      return {
        type: "attack_unit",
        attackerInstanceId: attacker.instanceId,
        targetInstanceId: highestThreatEnemy?.instanceId ?? player.field[0]!.instanceId,
      };
    }
  }

  return { type: "end_turn" };
}
