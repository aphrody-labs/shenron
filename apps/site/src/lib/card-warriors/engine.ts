// SPDX-License-Identifier: Apache-2.0
import { CARD_BY_ID, CARD_LIST } from "./catalog";
import { PERK_BY_ID } from "./perks";
import type {
  AbilityType,
  BattleAction,
  BattleEvent,
  BattlePlayerState,
  BattleState,
  BattleVfxKind,
  CardEffect,
  CardIcon,
  CustomEffectSpec,
  CwCard,
  FieldUnit,
  PendingEffectTarget,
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
export const LEADER_TARGET_ID = "__leader__";
export let MAX_HAND_SIZE = 8;
export let MAX_ENERGY_CAP = 10;
export let MAX_BANK_ENERGY = 10;
export let OPENING_HAND_SIZE = 4;

/** Applies admin-tunable battle rules (ESM live bindings, clamped to safe ranges). */
export function setEngineRules(rules: {
  openingHandSize?: number;
  maxHandSize?: number;
  maxEnergy?: number;
  maxBank?: number;
}): void {
  const clamp = (v: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Math.trunc(v)));
  if (typeof rules.openingHandSize === "number") {
    OPENING_HAND_SIZE = clamp(rules.openingHandSize, 3, 6);
  }
  if (typeof rules.maxHandSize === "number") {
    MAX_HAND_SIZE = clamp(rules.maxHandSize, 5, 12);
  }
  if (typeof rules.maxEnergy === "number") {
    MAX_ENERGY_CAP = clamp(rules.maxEnergy, 6, 15);
  }
  if (typeof rules.maxBank === "number") {
    MAX_BANK_ENERGY = clamp(rules.maxBank, 5, 20);
  }
}

const ALL_SLOTS: readonly (0 | 1 | 2 | 3 | 4)[] = [0, 1, 2, 3, 4];

/**
 * Ensures every unit on a player's field has a unique valid `slotIndex` in `0..4`.
 * Keeps full backward compatibility with legacy serialized PvP states.
 */
export function normalizeFieldSlots(field: FieldUnit[]): void {
  const taken = new Set<number>();
  for (const unit of field) {
    if (
      typeof unit.slotIndex === "number" &&
      Number.isInteger(unit.slotIndex) &&
      unit.slotIndex >= 0 &&
      unit.slotIndex < MAX_FIELD_SLOTS &&
      !taken.has(unit.slotIndex)
    ) {
      taken.add(unit.slotIndex);
    } else {
      const free = ALL_SLOTS.find((s) => !taken.has(s)) ?? 0;
      unit.slotIndex = free;
      taken.add(free);
    }
  }
}

function resolveAvailableSlot(
  field: FieldUnit[],
  requestedSlot?: number,
): 0 | 1 | 2 | 3 | 4 | null {
  normalizeFieldSlots(field);
  if (field.length >= MAX_FIELD_SLOTS) return null;
  const taken = new Set(field.map((u) => u.slotIndex));
  if (
    typeof requestedSlot === "number" &&
    Number.isInteger(requestedSlot) &&
    requestedSlot >= 0 &&
    requestedSlot < MAX_FIELD_SLOTS &&
    !taken.has(requestedSlot as 0 | 1 | 2 | 3 | 4)
  ) {
    return requestedSlot as 0 | 1 | 2 | 3 | 4;
  }
  return ALL_SLOTS.find((s) => !taken.has(s)) ?? null;
}

function enqueuePendingTarget(state: BattleState, pending: PendingEffectTarget): void {
  if (!state.pendingTarget) {
    state.pendingTarget = pending;
    return;
  }
  if (!state.pendingTargetQueue) {
    state.pendingTargetQueue = [];
  }
  state.pendingTargetQueue.push(pending);
}

function advancePendingTarget(state: BattleState): void {
  state.pendingTarget = null;
  if (!state.pendingTargetQueue || state.pendingTargetQueue.length === 0) return;
  while (state.pendingTargetQueue.length > 0) {
    const next = state.pendingTargetQueue.shift()!;
    const targetPlayerIdx: 0 | 1 =
      next.targetSide === "ally" || next.targetSide === "ally_or_leader"
        ? next.player
        : next.player === 0
          ? 1
          : 0;
    const targetPool = state.players[targetPlayerIdx].field;
    const aliveValid = next.validTargetIds.filter(
      (id) =>
        (next.targetSide === "ally_or_leader" && id === LEADER_TARGET_ID) ||
        targetPool.some((u) => u.instanceId === id),
    );
    if (aliveValid.length > 0 && state.phase === "main") {
      state.pendingTarget = { ...next, validTargetIds: aliveValid };
      return;
    }
  }
}

function matchesTriggerPhase(
  effect: CardEffect,
  phase: "deploy" | "attack" | "ko" | "turn_end",
): boolean {
  const tr = (effect.trigger || "").trim().toLowerCase();
  if (phase === "deploy") {
    if (!tr) return true;
    // "Always" effects are driven continuously by recomputeBoardAuras / appear / damage triggers
    // instead of firing once on deployment.
    if (tr.includes("always")) return false;
    return tr.includes("deploy") || tr.includes("appear") || tr.includes("activate");
  }
  if (phase === "attack") {
    return tr.includes("attack");
  }
  if (phase === "ko") {
    return tr.includes("ko") || tr.includes("defeat");
  }
  if (phase === "turn_end") {
    return tr.includes("turn end") || tr.includes("end of turn");
  }
  return false;
}

function cardHasGroup(card: CwCard | undefined, groupName: string): boolean {
  if (!card) return false;
  const want = groupName.trim().toLowerCase();
  if (!want) return false;
  return (card.groups ?? []).some((g) => g.trim().toLowerCase() === want);
}

function cardMatchesTag(card: CwCard | undefined, tag: string): boolean {
  if (!card) return false;
  const want = tag.trim().toLowerCase();
  if (!want) return false;
  if (cardHasGroup(card, want)) return true;
  return card.name.toLowerCase().includes(want);
}

const KNOWN_GROUP_TAGS: readonly string[] = [
  "ginyu force",
  "frieza force",
  "master roshi",
  "supreme kai",
  "majin buu",
  "android 20",
  "android 19",
  "android 18",
  "android 17",
  "android 16",
  "spopovich",
  "krillin",
  "saiyan",
  "android",
  "frieza",
  "babidi",
  "dabura",
  "vegeta",
  "goten",
  "trunks",
  "gohan",
  "goku",
  "videl",
  "jeice",
  "yamu",
  "cell",
  "namekian",
];

function extractAllyFilterTags(descLower: string): string[] {
  const tags: string[] = [];
  for (const tag of KNOWN_GROUP_TAGS) {
    if (tag === "android" && tags.some((t) => t.startsWith("android "))) continue;
    if (tag === "frieza" && tags.includes("frieza force")) continue;
    if (descLower.includes(tag) && !tags.includes(tag)) {
      if (
        tag === "saiyan" ||
        descLower.includes(`of the `) ||
        descLower.includes(`friendly ${tag}`)
      ) {
        tags.push(tag);
      }
    }
  }
  // Support "1 of the Krillin and Master Roshi cards" etc.
  if (descLower.includes("krillin")) {
    if (!tags.includes("krillin")) tags.push("krillin");
  }
  if (descLower.includes("master roshi")) {
    if (!tags.includes("master roshi")) tags.push("master roshi");
  }
  if (descLower.includes("videl")) {
    if (!tags.includes("videl")) tags.push("videl");
  }
  return tags;
}

function isSelfTargetedBuff(descLower: string, sourceUnit: FieldUnit | null): boolean {
  if (!sourceUnit) return false;
  if (/\b(itself|this card|this unit|this character|its own|self)\b/.test(descLower)) {
    return true;
  }
  if (/\b(other|friendly|1 |one |another)\b/.test(descLower)) {
    return false;
  }
  if (/\bgains?\b/.test(descLower) && !/\b(gives?|adds?)\b/.test(descLower)) {
    return true;
  }
  return true;
}

function findValidAllyTargets(
  player: BattlePlayerState,
  sourceUnit: FieldUnit | null,
  descLower: string,
): FieldUnit[] {
  const excludeSelf = Boolean(sourceUnit && descLower.includes("other"));
  const base = excludeSelf
    ? player.field.filter((u) => u.instanceId !== sourceUnit!.instanceId)
    : [...player.field];
  const tags = extractAllyFilterTags(descLower);
  if (tags.length === 0) return base;
  return base.filter((u) => {
    const c = CARD_BY_ID.get(u.cardId);
    return tags.some((tag) => cardMatchesTag(c, tag));
  });
}

function resolveSingleAllyTargetEffect(
  state: BattleState,
  playerIdx: 0 | 1,
  cardId: number,
  target: FieldUnit,
  kind: PendingEffectTarget["kind"],
  atkAmount: number,
  hpAmount = 0,
  ability?: AbilityType,
): void {
  const card = CARD_BY_ID.get(cardId);
  const label = card?.name ?? "Boost";
  switch (kind) {
    case "buff_ally_unit": {
      if (atkAmount > 0) {
        target.attack += atkAmount;
        pushEvent(state, {
          kind: "buff",
          vfx: "buff_power",
          actor: playerIdx,
          cardId,
          targetInstanceId: target.instanceId,
          amount: atkAmount,
          summary: `${label}: +${atkAmount} ATK`,
        });
      }
      if (hpAmount > 0) {
        target.maxHp += hpAmount;
        target.hp += hpAmount;
        pushEvent(state, {
          kind: "heal",
          vfx: "regen",
          actor: playerIdx,
          cardId,
          targetInstanceId: target.instanceId,
          amount: hpAmount,
          summary: `${label}: +${hpAmount} HP`,
        });
      }
      if (ability) {
        if (!target.abilities.includes(ability)) target.abilities.push(ability);
        if (ability === "Swift") target.canAttack = true;
        if (ability === "Rush") target.attacksRemaining = Math.max(target.attacksRemaining, 2);
        if (ability === "Negate Damage") target.shieldActive = true;
      }
      break;
    }
    case "heal_ally_unit": {
      const heal = Math.max(500, hpAmount || atkAmount);
      target.hp = Math.min(target.maxHp, target.hp + heal);
      pushEvent(state, {
        kind: "heal",
        vfx: "regen",
        actor: playerIdx,
        cardId,
        targetInstanceId: target.instanceId,
        amount: heal,
        summary: `${label}: +${heal} HP`,
      });
      break;
    }
    case "full_heal_ally_unit": {
      const restored = Math.max(0, target.maxHp - target.hp);
      target.hp = target.maxHp;
      pushEvent(state, {
        kind: "heal",
        vfx: "regen",
        actor: playerIdx,
        cardId,
        targetInstanceId: target.instanceId,
        amount: restored,
        summary: `${label}: Full HP restored`,
      });
      break;
    }
    case "grant_shield_ally": {
      target.shieldActive = true;
      pushEvent(state, {
        kind: "effect",
        vfx: "shield_block",
        actor: playerIdx,
        cardId,
        targetInstanceId: target.instanceId,
        summary: `${label}: Negate Damage`,
      });
      break;
    }
    case "grant_ability_ally": {
      if (ability) {
        if (!target.abilities.includes(ability)) target.abilities.push(ability);
        if (ability === "Swift") target.canAttack = true;
        if (ability === "Rush") target.attacksRemaining = Math.max(target.attacksRemaining, 2);
        if (ability === "Negate Damage") target.shieldActive = true;
        pushEvent(state, {
          kind: "buff",
          vfx: ability === "Negate Damage" ? "shield_block" : "buff_power",
          actor: playerIdx,
          cardId,
          targetInstanceId: target.instanceId,
          summary: `${label}: +${ability}`,
        });
      }
      break;
    }
    default:
      break;
  }
}

/**
 * Recomputes continuous "Always" ATK and keyword auras across both fields without double-buffing.
 * Preserves permanent Event buffs and automatically removes aura bonuses when their source leaves.
 */
function recomputeBoardAuras(state: BattleState): void {
  for (const seat of [0, 1] as const) {
    const p = state.players[seat];
    const opp = state.players[seat === 0 ? 1 : 0];
    const isMyTurn = state.activePlayer === seat;
    const nextAtk = new Map<string, number>();
    const nextAbilities = new Map<string, Set<AbilityType>>();
    for (const u of p.field) {
      nextAtk.set(u.instanceId, 0);
      nextAbilities.set(u.instanceId, new Set<AbilityType>());
    }
    const addAtk = (u: FieldUnit, delta: number) => {
      if (delta <= 0) return;
      nextAtk.set(u.instanceId, (nextAtk.get(u.instanceId) ?? 0) + delta);
    };
    const addAb = (u: FieldUnit, ab: AbilityType) => {
      nextAbilities.get(u.instanceId)?.add(ab);
    };

    for (const src of p.field) {
      const card = CARD_BY_ID.get(src.cardId);
      if (!card) continue;
      for (const eff of card.effects) {
        if ((eff.trigger ?? "").trim().toLowerCase() !== "always") continue;
        const dl = eff.description.toLowerCase();
        // Reactive appear / damaged / bank-unlock triggers are fired on event, not continuously.
        if (
          dl.includes("every time") ||
          dl.includes("whenever") ||
          dl.includes("takes dmg") ||
          dl.includes("takes damage") ||
          dl.includes("unlock your bank") ||
          dl.includes("beginning of your turn")
        ) {
          continue;
        }
        const reqCheck = checkRequirements(state, seat, eff.requirements, src);
        if (!reqCheck.met) continue;

        if (dl.includes("on your turn") && !isMyTurn) continue;
        if (dl.includes("when it's your turn") && !isMyTurn) continue;
        if (dl.includes("on opponent's turn") && isMyTurn) continue;
        if (dl.includes("taken dmg") || dl.includes("taken damage")) {
          if (src.hp >= src.maxHp) continue;
        }
        if (
          dl.includes("friendly jeice") &&
          !p.field.some((x) => cardMatchesTag(CARD_BY_ID.get(x.cardId), "jeice"))
        ) {
          continue;
        }
        if (dl.includes("2 or more frieza cards in your graveyard")) {
          const cnt = p.graveyard.filter((id) =>
            cardMatchesTag(CARD_BY_ID.get(id), "frieza"),
          ).length;
          if (cnt < 2) continue;
        }

        // #3037 Captain Ginyu: +2000 ATK per other Ginyu Force on field
        if (dl.includes("for each other ginyu force")) {
          const others = p.field.filter(
            (x) =>
              x.instanceId !== src.instanceId &&
              cardHasGroup(CARD_BY_ID.get(x.cardId), "Ginyu Force"),
          ).length;
          addAtk(src, others * 2000);
          continue;
        }

        // SP Fusion hand-count scaling (#1142, #1146, #1147, #1148, #1149, #1151)
        if (dl.includes("in your hand")) {
          const amt = extractFirstNumber(eff.description, 1000);
          const handTags = [
            "goten",
            "trunks",
            "android 19",
            "android 20",
            "android 17",
            "android 18",
            "vegeta",
            "gohan",
            "supreme kai",
          ].filter((tag) => dl.includes(tag));
          if (handTags.length > 0) {
            const matches = p.hand.filter((cid) => {
              const hc = CARD_BY_ID.get(cid);
              return handTags.some((tag) => cardMatchesTag(hc, tag));
            }).length;
            addAtk(src, matches * amt);
            continue;
          }
        }

        // Group-wide continuous ATK/Ability auras
        if (dl.includes("all friendly ginyu force")) {
          const amt = extractFirstNumber(eff.description, 5000);
          for (const ally of p.field) {
            if (cardHasGroup(CARD_BY_ID.get(ally.cardId), "Ginyu Force")) addAtk(ally, amt);
          }
          continue;
        }
        if (dl.includes("all friendly frieza")) {
          const amt = extractFirstNumber(eff.description, 3000);
          for (const ally of p.field) {
            if (cardMatchesTag(CARD_BY_ID.get(ally.cardId), "frieza")) addAtk(ally, amt);
          }
          continue;
        }
        if (dl.includes("to all friendly units")) {
          const amt = extractFirstNumber(eff.description, 1000);
          for (const ally of p.field) addAtk(ally, amt);
          continue;
        }
        if (
          dl.includes("ginyu force cards other than this one") &&
          eff.types.includes("Swift Attack")
        ) {
          for (const ally of p.field) {
            if (
              ally.instanceId !== src.instanceId &&
              cardHasGroup(CARD_BY_ID.get(ally.cardId), "Ginyu Force")
            ) {
              addAb(ally, "Swift");
            }
          }
          continue;
        }
        if (dl.includes("android cards other than this one") && eff.types.includes("Overpower")) {
          for (const ally of p.field) {
            if (
              ally.instanceId !== src.instanceId &&
              cardHasGroup(CARD_BY_ID.get(ally.cardId), "Android")
            ) {
              addAb(ally, "Overpower");
            }
          }
          continue;
        }

        // Self-targeted Always ATK / keyword buffs
        if (eff.types.includes("Add Attack")) {
          addAtk(src, extractFirstNumber(eff.description, 2000));
        }
        if (eff.types.includes("Guard")) addAb(src, "Guard");
        if (eff.types.includes("Swift Attack")) addAb(src, "Swift");
        if (eff.types.includes("Piercing Strike")) addAb(src, "Piercing Strike");
        if (eff.types.includes("Overpower")) addAb(src, "Overpower");
        if (eff.types.includes("Rush")) addAb(src, "Rush");
        if (eff.types.includes("Negate Damage") && !dl.includes("leader")) {
          src.shieldActive = true;
        }
      }
    }

    // Apply delta safely to every unit on this seat
    for (const u of p.field) {
      const prevBonus = u.auraAtkBonus ?? 0;
      const nextBonus = nextAtk.get(u.instanceId) ?? 0;
      if (nextBonus !== prevBonus) {
        u.attack = Math.max(0, u.attack - prevBonus + nextBonus);
        u.auraAtkBonus = nextBonus;
      }
      const prevAbs = new Set<AbilityType>(u.auraAbilities ?? []);
      const wantedAbs = nextAbilities.get(u.instanceId) ?? new Set<AbilityType>();
      for (const oldAb of prevAbs) {
        if (!wantedAbs.has(oldAb)) {
          u.abilities = u.abilities.filter((a) => a !== oldAb);
        }
      }
      for (const newAb of wantedAbs) {
        if (!u.abilities.includes(newAb)) {
          u.abilities.push(newAb);
          if (newAb === "Swift" && u.summonedTurn === state.turn && u.cannotAttackTurns === 0) {
            u.canAttack = true;
          }
          if (newAb === "Rush") {
            u.attacksRemaining = Math.max(u.attacksRemaining, 2);
          }
        }
      }
      u.auraAbilities = [...wantedAbs];
    }
    void opp;
  }
}

/**
 * Fires reactive "every time / whenever a <Group> other than this one appears on your side"
 * effects on existing friendly units (e.g. #2001 Goku, #2007 Gohan SSJ2, #3003 Gohan Kid).
 */
function fireOnAllyAppearTriggers(
  state: BattleState,
  ownerIdx: 0 | 1,
  appearedUnit: FieldUnit,
  appearedCard: CwCard,
): void {
  const p = state.players[ownerIdx];
  const oppIdx: 0 | 1 = ownerIdx === 0 ? 1 : 0;
  const opp = state.players[oppIdx];
  for (const watcher of p.field.slice()) {
    if (watcher.instanceId === appearedUnit.instanceId) continue;
    const wCard = CARD_BY_ID.get(watcher.cardId);
    if (!wCard) continue;
    for (const eff of wCard.effects) {
      if ((eff.trigger ?? "").trim().toLowerCase() !== "always") continue;
      const dl = eff.description.toLowerCase();
      if (!/(every time|whenever).*(appears? on your side|appears?)/.test(dl)) continue;
      const reqCheck = checkRequirements(state, ownerIdx, eff.requirements, watcher);
      if (!reqCheck.met) continue;

      const matchedTag = KNOWN_GROUP_TAGS.find((tag) => dl.includes(tag));
      if (matchedTag && !cardMatchesTag(appearedCard, matchedTag)) continue;

      if (eff.types.includes("Draw Card")) {
        const n = Math.min(3, extractFirstNumber(eff.description, 1));
        const drawn = drawCards(state, ownerIdx, n);
        if (drawn > 0) {
          pushEvent(state, {
            kind: "effect",
            vfx: "draw",
            actor: ownerIdx,
            cardId: wCard.id,
            sourceInstanceId: watcher.instanceId,
            amount: drawn,
            summary: `${wCard.name}: +${drawn} card(s) (${appearedCard.name})`,
          });
        }
      }
      if (eff.types.includes("Add Attack")) {
        const atk = extractFirstNumber(eff.description, 1000);
        watcher.attack += atk;
        pushEvent(state, {
          kind: "buff",
          vfx: "buff_power",
          actor: ownerIdx,
          cardId: wCard.id,
          targetInstanceId: watcher.instanceId,
          amount: atk,
          summary: `${wCard.name}: +${atk} ATK (${appearedCard.name})`,
        });
      }
      if (eff.types.includes("Deal Damage")) {
        const dmg = extractFirstNumber(eff.description, 3000);
        const targetPoolSize = opp.field.length + 1;
        const arr = new Uint32Array(1);
        crypto.getRandomValues(arr);
        const pick = (arr[0] ?? 0) % targetPoolSize;
        if (pick === 0 || opp.field.length === 0) {
          applyDamageToLeader(state, ownerIdx, oppIdx, dmg);
        } else {
          const target = opp.field[pick - 1]!;
          applyDamageToUnit(state, ownerIdx, oppIdx, target, dmg);
        }
      }
    }
  }
}

/**
 * Fires reactive "whenever this takes DMG" effects on a surviving damaged unit
 * (e.g. #1007 Gohan Kid, #1010 Gohan SSJ, #1037 Tien, #1049 Recoome, #1088 Nail, #2015 Piccolo, #2022 Zarbon).
 */
function fireOnUnitDamagedTriggers(state: BattleState, ownerIdx: 0 | 1, unit: FieldUnit): void {
  const card = CARD_BY_ID.get(unit.cardId);
  if (!card) return;
  for (const eff of card.effects) {
    if ((eff.trigger ?? "").trim().toLowerCase() !== "always") continue;
    const dl = eff.description.toLowerCase();
    if (
      !dl.includes("takes dmg") &&
      !dl.includes("takes damage") &&
      !dl.includes("has taken damage")
    ) {
      continue;
    }
    // Skip continuous "when it has taken DMG" ATK bonuses (handled by recomputeBoardAuras).
    if (dl.includes("when it has taken")) continue;
    if (eff.types.includes("Add Attack")) {
      const atk = extractFirstNumber(eff.description, 2000);
      unit.attack += atk;
      pushEvent(state, {
        kind: "buff",
        vfx: "buff_power",
        actor: ownerIdx,
        cardId: card.id,
        targetInstanceId: unit.instanceId,
        amount: atk,
        summary: `${card.name}: +${atk} ATK`,
      });
    }
    if (eff.types.includes("Guard") && !unit.abilities.includes("Guard")) {
      unit.abilities.push("Guard");
    }
    if (eff.types.includes("Negate Damage")) {
      unit.shieldActive = true;
    }
  }
}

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
  p0LevelHpBonus?: number;
  p1LevelHpBonus?: number;
  p0BonusEnergy?: number;
  p1BonusEnergy?: number;
  arenaHazard?: BattleState["arenaHazard"];
  roomRules?: {
    drawPerTurn?: 1 | 2;
    banSpDeck?: boolean;
    banEvents?: boolean;
    banPerks?: boolean;
    maxRarity?: 0 | 2 | 3 | 4;
  };
  p0Perk?: { perkId?: string | null; perkCardId?: number | null };
  p1Perk?: { perkId?: string | null; perkCardId?: number | null };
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
    arenaHazard: params.arenaHazard ?? "none",
    roomRules: params.roomRules,
    equippedPerks: [null, null],
    firstGuardHpBonus: [0, 0],
    firstUnitAtkBonus: [0, 0],
    firstUnitShield: [false, false],
    players: [
      createPlayer({
        ...params.p0,
        startingHp: params.p0StartingHp ?? startingHp,
        bonusEnergy: params.p0BonusEnergy ?? 0,
      }),
      createPlayer({
        ...params.p1,
        startingHp: params.p1StartingHp ?? startingHp,
        bonusEnergy: params.p1BonusEnergy ?? 0,
      }),
    ],
    pendingTarget: null,
    pendingTargetQueue: [],
    events: [],
    nextEventSeq: 1,
    nextInstanceSeq: 1,
  };

  if (!params.roomRules?.banPerks) {
    for (const [seat, levelHpRaw] of [
      [0, params.p0LevelHpBonus ?? 0],
      [1, params.p1LevelHpBonus ?? 0],
    ] as const) {
      const levelBonus = Math.max(0, Math.min(25_000, Math.trunc(Number(levelHpRaw) || 0)));
      if (levelBonus > 0) {
        const pl = state.players[seat];
        pl.maxHp += levelBonus;
        pl.hp += levelBonus;
        pushEvent(state, {
          kind: "effect",
          vfx: "buff_power",
          actor: seat,
          amount: levelBonus,
          summary: `Profile Level Bonus: +${levelBonus} Leader HP`,
        });
      }
    }

    for (const [seat, perkInput] of [
      [0, params.p0Perk],
      [1, params.p1Perk],
    ] as const) {
      const pid = perkInput?.perkId;
      if (!pid) continue;
      const perk = PERK_BY_ID.get(pid);
      if (!perk) continue;
      const pl = state.players[seat];
      state.equippedPerks![seat] = perk.id;
      if (perk.bonusHp) {
        pl.maxHp += perk.bonusHp;
        pl.hp += perk.bonusHp;
      }
      if (perk.bonusEnergy) {
        pl.maxEnergy = Math.min(MAX_ENERGY_CAP, pl.maxEnergy + perk.bonusEnergy);
        pl.energy = pl.maxEnergy;
      }
      if (perk.bonusBank) {
        pl.bankEnergy = Math.min(MAX_BANK_ENERGY, pl.bankEnergy + perk.bonusBank);
      }
      if (perk.bonusSymbols) {
        for (const sym of SYMBOL_KEYS) {
          const add = perk.bonusSymbols[sym] ?? 0;
          if (add > 0) pl.symbols[sym] += add;
        }
      }
      if (perk.firstGuardHpBonus) {
        state.firstGuardHpBonus![seat] = perk.firstGuardHpBonus;
      }
      if (perk.firstUnitAtkBonus) {
        state.firstUnitAtkBonus![seat] = perk.firstUnitAtkBonus;
      }
      if (perk.firstUnitShield) {
        state.firstUnitShield![seat] = true;
      }
      if (perk.requiresChosenCard && perkInput?.perkCardId) {
        const wantId = perkInput.perkCardId;
        if (!pl.hand.includes(wantId)) {
          const idxInDeck = pl.deck.indexOf(wantId);
          if (idxInDeck !== -1) {
            pl.deck.splice(idxInDeck, 1);
            if (pl.hand.length >= MAX_HAND_SIZE && pl.hand.length > 0) {
              const swapped = pl.hand.pop()!;
              pl.deck.push(swapped);
            }
            pl.hand.unshift(wantId);
          }
        }
      }
      if (perk.bonusOpeningDraw && perk.bonusOpeningDraw > 0) {
        drawCards(state, seat, perk.bonusOpeningDraw);
      }
      pushEvent(state, {
        kind: "effect",
        vfx: "buff_power",
        actor: seat,
        summary: `Perk: ${perk.id}`,
      });
    }
  }

  beginTurn(state, 0, true);
  return state;
}

function cardHasSurge(card: CwCard | undefined): boolean {
  if (!card) return false;
  return card.effects.some((e) =>
    /\bsurge\b/i.test(`${e.requirements ?? ""} ${e.description ?? ""}`),
  );
}

/**
 * Searches `p.deck` for cards matching `predicate` and moves up to `count` random matches to hand
 * (or graveyard if hand is full). Only performs a fallback random draw when `fallbackDraw` is true
 * and zero matching cards exist in deck — otherwise draws strictly nothing (0 cards).
 */
function drawMatchingFromDeck(
  state: BattleState,
  playerIdx: 0 | 1,
  predicate: (card: CwCard) => boolean,
  count: number,
  fallbackDraw = false,
): number {
  const p = state.players[playerIdx];
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    const matchIndices: number[] = [];
    for (let d = 0; d < p.deck.length; d++) {
      const cand = CARD_BY_ID.get(p.deck[d]!);
      if (cand && predicate(cand)) {
        matchIndices.push(d);
      }
    }
    if (matchIndices.length === 0) break;
    const rng = new Uint32Array(1);
    crypto.getRandomValues(rng);
    const chosenDeckIdx = matchIndices[(rng[0] ?? 0) % matchIndices.length]!;
    const pickedId = p.deck.splice(chosenDeckIdx, 1)[0]!;
    if (p.hand.length < MAX_HAND_SIZE) {
      p.hand.push(pickedId);
      drawn++;
    } else {
      p.graveyard.push(pickedId);
    }
  }
  if (drawn === 0 && fallbackDraw && p.deck.length > 0) {
    return drawCards(state, playerIdx, 1);
  }
  return drawn;
}

/**
 * Draws 1 card from top of deck and draws 1 additional card only when the drawn card matches
 * `bonusPredicate` (e.g. #1243, #1250, #1254, #1264, #1285, #2020, #2038, #2099).
 */
function drawWithConditionalBonus(
  state: BattleState,
  playerIdx: 0 | 1,
  bonusPredicate: (card: CwCard) => boolean,
): number {
  const p = state.players[playerIdx];
  if (p.deck.length === 0) {
    finishMatch(state, playerIdx === 0 ? 1 : 0, "deck_out");
    return 0;
  }
  const firstId = p.deck.shift()!;
  let drawn = 0;
  if (p.hand.length < MAX_HAND_SIZE) {
    p.hand.push(firstId);
    drawn = 1;
  } else {
    p.graveyard.push(firstId);
  }
  const firstCard = CARD_BY_ID.get(firstId);
  if (firstCard && bonusPredicate(firstCard)) {
    drawn += drawCards(state, playerIdx, 1);
  }
  return drawn;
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
  const hazard = state.arenaHazard ?? "none";
  const energyStep = hazard === "time_chamber" ? 2 : 1;
  p.maxEnergy = Math.min(MAX_ENERGY_CAP, p.maxEnergy + energyStep);
  p.energy = p.maxEnergy;

  if (hazard === "gravity_100x" && !isVeryFirstTurn) {
    p.bankEnergy = Math.min(MAX_BANK_ENERGY, p.bankEnergy + 1);
    pushEvent(state, {
      kind: "effect",
      vfx: "bank_surge",
      actor: playerIdx,
      amount: 1,
      summary: "Hazard (gravity_100x): +1 Bank Energy",
    });
  } else if (hazard === "time_chamber") {
    pushEvent(state, {
      kind: "effect",
      vfx: "bank_surge",
      actor: playerIdx,
      amount: 1,
      summary: "Hazard (time_chamber): +1 Max Energy",
    });
  } else if (hazard === "sacred_regen" && !isVeryFirstTurn) {
    for (const seat of [0, 1] as const) {
      const target = state.players[seat];
      if (target.hp < target.maxHp) {
        const gain = Math.min(600, target.maxHp - target.hp);
        target.hp += gain;
      }
    }
    pushEvent(state, {
      kind: "heal",
      vfx: "regen",
      actor: playerIdx,
      amount: 600,
      summary: "Hazard (sacred_regen): +600 HP",
    });
  } else if (hazard === "namek_eruption" && !isVeryFirstTurn) {
    for (const seat of [0, 1] as const) {
      state.players[seat].hp = Math.max(0, state.players[seat].hp - 500);
    }
    pushEvent(state, {
      kind: "damage",
      vfx: "supernova",
      actor: playerIdx,
      amount: 500,
      summary: "Hazard (namek_eruption): -500 HP",
    });
    if (state.players[0].hp <= 0 || state.players[1].hp <= 0) {
      const loser = state.players[playerIdx].hp <= 0 ? playerIdx : playerIdx === 0 ? 1 : 0;
      finishMatch(state, loser === 0 ? 1 : 0, "hp_zero");
      return;
    }
  }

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
    const drawCount = state.roomRules?.drawPerTurn === 2 ? 2 : 1;
    drawCards(state, playerIdx, drawCount);
  }
  recomputeBoardAuras(state);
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
  sourceUnit?: FieldUnit | null,
  description = "",
  sourceCost = 0,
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
  if (lower.includes("friendly unit")) {
    const pool = sourceUnit
      ? p.field.filter((u) => u.instanceId !== sourceUnit.instanceId)
      : p.field;
    if (pool.length === 0) return { ...empty, met: false };
  }
  if (lower.includes("units on both sides") && (p.field.length === 0 || opp.field.length === 0)) {
    return { ...empty, met: false };
  }
  if (lower.includes("taken damage") && sourceUnit && sourceUnit.hp >= sourceUnit.maxHp) {
    return { ...empty, met: false };
  }

  // Deck-existence requirements (e.g. #2031 Android 20: "Android 17 or Android 18 in deck")
  if (lower.includes("in deck")) {
    if (lower.includes("android 17 or android 18")) {
      const ok = p.deck.some((id) => {
        const c = CARD_BY_ID.get(id);
        return cardMatchesTag(c, "android 17") || cardMatchesTag(c, "android 18");
      });
      if (!ok) return { ...empty, met: false };
    } else {
      const tags = KNOWN_GROUP_TAGS.filter((t) => lower.includes(t));
      if (tags.length > 0) {
        const ok = p.deck.some((id) => {
          const c = CARD_BY_ID.get(id);
          return tags.some((tag) => cardMatchesTag(c, tag));
        });
        if (!ok) return { ...empty, met: false };
      }
    }
  }

  // Group / Character field presence requirements (case-insensitive against official tags)
  if (lower.includes("babidi, dabura or majin buu on your opponent")) {
    const ok = opp.field.some((u) => {
      const c = CARD_BY_ID.get(u.cardId);
      return (
        cardMatchesTag(c, "babidi") || cardMatchesTag(c, "dabura") || cardMatchesTag(c, "majin buu")
      );
    });
    if (!ok) return { ...empty, met: false };
  } else if (lower.includes("other than this one") || lower.includes("another ")) {
    const tag = KNOWN_GROUP_TAGS.find((t) => lower.includes(t));
    if (tag) {
      const ok = p.field.some(
        (u) =>
          (!sourceUnit || u.instanceId !== sourceUnit.instanceId) &&
          cardMatchesTag(CARD_BY_ID.get(u.cardId), tag),
      );
      if (!ok) return { ...empty, met: false };
    }
  } else if (
    lower.includes("on your side of the field") ||
    lower.includes("on the field") ||
    lower.startsWith("friendly ")
  ) {
    const tag = KNOWN_GROUP_TAGS.find((t) => lower.includes(t));
    if (tag) {
      const pool = lower.includes("opponent") ? opp.field : p.field;
      const ok = pool.some((u) => cardMatchesTag(CARD_BY_ID.get(u.cardId), tag));
      if (!ok) return { ...empty, met: false };
    }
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

  // Surge X requirement: checks available turn energy (remaining + card cost) minus Saiyan graveyard discount
  const surgeMatch = lower.match(/\bsurge\s+(\d+)\b/);
  if (surgeMatch) {
    let required = Number(surgeMatch[1]) || 0;
    const descLower = description.toLowerCase();
    if (descLower.includes("surge decreases by 1 for every saiyan card in your graveyard")) {
      let saiyansInGrave = 0;
      for (const gid of p.graveyard) {
        if (cardMatchesTag(CARD_BY_ID.get(gid), "saiyan")) saiyansInGrave++;
      }
      required = Math.max(0, required - saiyansInGrave);
    }
    if (p.energy + Math.max(0, sourceCost) < required) {
      return { ...empty, met: false };
    }
  }

  return { met: true, consumeSymbols, consumeBank };
}

function addSymbol(player: BattlePlayerState, icon: CardIcon): void {
  if (icon === "Blue" || icon === "Purple" || icon === "Green" || icon === "Yellow") {
    player.symbols[icon] = Math.min(9, player.symbols[icon] + 1);
  }
}

function spawnUnit(
  state: BattleState,
  playerIdx: 0 | 1,
  card: CwCard,
  requestedSlot?: number,
): FieldUnit | null {
  const p = state.players[playerIdx];
  const slotIndex = resolveAvailableSlot(p.field, requestedSlot);
  if (slotIndex === null) return null;
  const abilities = [...card.abilities];
  let atk = Math.max(0, card.attack ?? 1000);
  let hp = Math.max(1000, card.hp ?? 1000);
  let shieldActive = abilities.includes("Negate Damage");
  if ((state.firstUnitAtkBonus?.[playerIdx] ?? 0) > 0) {
    atk += state.firstUnitAtkBonus![playerIdx]!;
    state.firstUnitAtkBonus![playerIdx] = 0;
  }
  if (state.firstUnitShield?.[playerIdx]) {
    shieldActive = true;
    state.firstUnitShield![playerIdx] = false;
  }
  if (abilities.includes("Guard") && (state.firstGuardHpBonus?.[playerIdx] ?? 0) > 0) {
    hp += state.firstGuardHpBonus![playerIdx]!;
    state.firstGuardHpBonus![playerIdx] = 0;
  }
  const swift = abilities.includes("Swift");
  const unit: FieldUnit = {
    instanceId: `u_${state.nextInstanceSeq++}`,
    cardId: card.id,
    owner: playerIdx,
    slotIndex,
    attack: atk,
    baseAttack: atk,
    hp,
    maxHp: hp,
    cost: card.cost,
    icon: card.icon,
    abilities,
    canAttack: swift,
    attacksRemaining: abilities.includes("Rush") ? 2 : 1,
    shieldActive,
    cannotAttackTurns: 0,
    cannotAttackLeaderTurns: 0,
    summonedTurn: state.turn,
    auraAtkBonus: 0,
    auraAbilities: [],
  };
  p.field.push(unit);
  recomputeBoardAuras(state);
  fireOnAllyAppearTriggers(state, playerIdx, unit, card);
  return unit;
}

function destroyUnit(state: BattleState, ownerIdx: 0 | 1, instanceId: string): void {
  const owner = state.players[ownerIdx];
  const idx = owner.field.findIndex((u) => u.instanceId === instanceId);
  if (idx === -1) return;
  const [removed] = owner.field.splice(idx, 1);
  if (!removed) return;
  owner.graveyard.push(removed.cardId);
  recomputeBoardAuras(state);
  const card = CARD_BY_ID.get(removed.cardId);
  pushEvent(state, {
    kind: "destroy",
    vfx: "destroy_ko",
    actor: ownerIdx,
    cardId: removed.cardId,
    targetInstanceId: removed.instanceId,
    summary: `${card?.name ?? "Unit"} defeated`,
  });
  if (card && state.phase === "main") {
    executeCardEffects(state, ownerIdx, card, null, undefined, "ko");
  }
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
  const wasFullHp = unit.hp >= unit.maxHp;
  const excess = Math.max(0, damage - unit.hp);
  unit.hp -= damage;
  const isOneShot = wasFullHp && unit.hp <= 0;
  pushEvent(state, {
    kind: "damage",
    actor: attackerIdx,
    targetInstanceId: unit.instanceId,
    amount: damage,
    oneShot: isOneShot || undefined,
    summary: `-${damage} HP`,
  });
  if (unit.hp <= 0) {
    if (isOneShot) {
      pushEvent(state, {
        kind: "destroy",
        vfx: "destroy_ko",
        actor: attackerIdx,
        targetInstanceId: unit.instanceId,
        amount: damage,
        oneShot: true,
        summary: "ONE SHOT K.O.!",
      });
    }
    destroyUnit(state, ownerIdx, unit.instanceId);
  } else {
    fireOnUnitDamagedTriggers(state, ownerIdx, unit);
    recomputeBoardAuras(state);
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
  // #3046 Vegito (Super Saiyan): protects leader from damage while on your field.
  if (victim.field.some((u) => u.cardId === 3046)) {
    pushEvent(state, {
      kind: "effect",
      vfx: "shield_block",
      actor: targetPlayer,
      targetPlayer,
      summary: "Vegito protects your leader!",
    });
    return;
  }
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

function resolveSingleEnemyTargetEffect(
  state: BattleState,
  playerIdx: 0 | 1,
  cardId: number,
  target: FieldUnit,
  kind: PendingEffectTarget["kind"],
  amount: number,
  hpAmount = 0,
): void {
  const oppIdx: 0 | 1 = playerIdx === 0 ? 1 : 0;
  const opp = state.players[oppIdx];
  const sourceCard = CARD_BY_ID.get(cardId);
  const targetCard = CARD_BY_ID.get(target.cardId);

  switch (kind) {
    case "damage_unit": {
      applyDamageToUnit(state, playerIdx, oppIdx, target, Math.max(500, amount));
      break;
    }
    case "destroy_unit": {
      destroyUnit(state, oppIdx, target.instanceId);
      break;
    }
    case "bounce_unit":
    case "return_deck_unit": {
      const idx = opp.field.findIndex((u) => u.instanceId === target.instanceId);
      if (idx !== -1) {
        opp.field.splice(idx, 1);
        if (kind === "return_deck_unit") {
          opp.deck.push(target.cardId);
        } else if (opp.hand.length < MAX_HAND_SIZE) {
          opp.hand.push(target.cardId);
        } else {
          opp.graveyard.push(target.cardId);
        }
        pushEvent(state, {
          kind: "effect",
          vfx: "return_bounce",
          actor: playerIdx,
          cardId,
          targetInstanceId: target.instanceId,
          summary: `${targetCard?.name ?? "Unit"} returned`,
        });
      }
      break;
    }
    case "freeze_unit": {
      const turns = Math.max(1, Math.min(3, amount || 1));
      target.cannotAttackTurns = Math.max(target.cannotAttackTurns, turns);
      target.canAttack = false;
      pushEvent(state, {
        kind: "effect",
        vfx: "freeze_lock",
        actor: playerIdx,
        cardId,
        targetInstanceId: target.instanceId,
        summary: `${sourceCard?.name ?? "Effect"} locks ${targetCard?.name ?? "Unit"} (${turns}t)`,
      });
      break;
    }
    case "freeze_leader_unit": {
      target.cannotAttackLeaderTurns = Math.max(target.cannotAttackLeaderTurns, 1);
      pushEvent(state, {
        kind: "effect",
        vfx: "freeze_lock",
        actor: playerIdx,
        cardId,
        targetInstanceId: target.instanceId,
        summary: `${targetCard?.name ?? "Unit"} cannot attack Leader`,
      });
      break;
    }
    case "remove_effects_unit": {
      target.abilities = [];
      target.shieldActive = false;
      target.attack = target.baseAttack;
      pushEvent(state, {
        kind: "effect",
        vfx: "debuff_strip",
        actor: playerIdx,
        cardId,
        targetInstanceId: target.instanceId,
        summary: `${targetCard?.name ?? "Unit"} effects removed`,
      });
      break;
    }
    case "debuff_unit": {
      const atkDrop = Math.max(0, amount);
      const hpDrop = Math.max(0, hpAmount);
      if (atkDrop > 0) target.attack = Math.max(0, target.attack - atkDrop);
      if (hpDrop > 0) {
        target.maxHp = Math.max(500, target.maxHp - hpDrop);
        target.hp -= hpDrop;
      }
      pushEvent(state, {
        kind: "effect",
        vfx: "debuff_strip",
        actor: playerIdx,
        cardId,
        targetInstanceId: target.instanceId,
        amount: atkDrop || hpDrop,
        summary: `${targetCard?.name ?? "Unit"} -${atkDrop} ATK / -${hpDrop} HP`,
      });
      if (target.hp <= 0) {
        destroyUnit(state, oppIdx, target.instanceId);
      }
      break;
    }
  }
}

function executeStructuredCustomSpec(
  state: BattleState,
  playerIdx: 0 | 1,
  card: CwCard,
  spec: CustomEffectSpec,
  sourceUnit: FieldUnit | null,
  preferredTargetId: string | undefined,
  allowInteractivePrompt: boolean,
): void {
  const p = state.players[playerIdx];
  const oppIdx: 0 | 1 = playerIdx === 0 ? 1 : 0;
  const opp = state.players[oppIdx];
  const amount = Math.max(0, Math.trunc(spec.amount ?? 0));
  const hpAmount = Math.max(0, Math.trunc(spec.hpAmount ?? 0));

  const explicitEnemy = preferredTargetId
    ? opp.field.find((u) => u.instanceId === preferredTargetId)
    : undefined;
  const targetAlly =
    p.field.find((u) => u.instanceId === preferredTargetId) ?? sourceUnit ?? p.field[0] ?? null;

  const triggerOrApplyEnemyTarget = (
    kind: PendingEffectTarget["kind"],
    val: number,
    hpVal: number,
    summary: string,
  ) => {
    if (opp.field.length === 0) return;
    if (explicitEnemy) {
      resolveSingleEnemyTargetEffect(state, playerIdx, card.id, explicitEnemy, kind, val, hpVal);
      return;
    }
    if (allowInteractivePrompt && state.activePlayer === playerIdx) {
      enqueuePendingTarget(state, {
        player: playerIdx,
        sourceInstanceId: sourceUnit?.instanceId ?? null,
        sourceCardId: card.id,
        kind,
        amount: val,
        hpAmount: hpVal,
        validTargetIds: opp.field.map((u) => u.instanceId),
        summary,
      });
      return;
    }
    const fallback = opp.field[0];
    if (fallback) {
      resolveSingleEnemyTargetEffect(state, playerIdx, card.id, fallback, kind, val, hpVal);
    }
  };

  switch (spec.kind) {
    case "draw": {
      const n = Math.max(1, Math.min(5, amount || 1));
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
    case "damage_unit": {
      const dmg = Math.max(500, amount || 2000);
      triggerOrApplyEnemyTarget("damage_unit", dmg, 0, `${card.name}: -${dmg} HP`);
      break;
    }
    case "damage_all_enemies": {
      const dmg = Math.max(500, amount || 2000);
      for (const u of opp.field.slice()) {
        applyDamageToUnit(state, playerIdx, oppIdx, u, dmg);
      }
      break;
    }
    case "damage_leader": {
      const dmg = Math.max(500, amount || 2000);
      applyDamageToLeader(state, playerIdx, oppIdx, dmg);
      break;
    }
    case "destroy_unit": {
      triggerOrApplyEnemyTarget("destroy_unit", 0, 0, `${card.name}: K.O.`);
      break;
    }
    case "destroy_all_enemies": {
      for (const u of opp.field.slice()) {
        destroyUnit(state, oppIdx, u.instanceId);
      }
      break;
    }
    case "bounce_unit": {
      triggerOrApplyEnemyTarget("bounce_unit", 0, 0, `${card.name}: Bounce`);
      break;
    }
    case "freeze_unit": {
      const turns = Math.max(1, Math.min(2, amount || 1));
      triggerOrApplyEnemyTarget("freeze_unit", turns, 0, `${card.name}: Freeze (${turns}t)`);
      break;
    }
    case "heal_leader": {
      const heal = Math.max(500, amount || 3000);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      pushEvent(state, {
        kind: "heal",
        vfx: "regen",
        actor: playerIdx,
        targetPlayer: playerIdx,
        amount: heal,
        summary: `${card.name}: +${heal} Leader HP`,
      });
      break;
    }
    case "heal_allies": {
      const heal = Math.max(500, amount || 2000);
      for (const u of p.field) {
        u.hp = Math.min(u.maxHp, u.hp + heal);
        pushEvent(state, {
          kind: "heal",
          vfx: "regen",
          actor: playerIdx,
          targetInstanceId: u.instanceId,
          amount: heal,
          summary: `+${heal} HP`,
        });
      }
      break;
    }
    case "buff_self":
    case "buff_ally": {
      if (spec.kind === "buff_self") {
        if (sourceUnit) {
          resolveSingleAllyTargetEffect(
            state,
            playerIdx,
            card.id,
            sourceUnit,
            "buff_ally_unit",
            amount,
            hpAmount,
          );
        }
        break;
      }
      const explicitAlly = preferredTargetId
        ? p.field.find((u) => u.instanceId === preferredTargetId)
        : undefined;
      if (explicitAlly) {
        resolveSingleAllyTargetEffect(
          state,
          playerIdx,
          card.id,
          explicitAlly,
          "buff_ally_unit",
          amount,
          hpAmount,
        );
      } else if (allowInteractivePrompt && p.field.length >= 2) {
        enqueuePendingTarget(state, {
          player: playerIdx,
          targetSide: "ally",
          sourceInstanceId: sourceUnit?.instanceId ?? null,
          sourceCardId: card.id,
          kind: "buff_ally_unit",
          amount,
          hpAmount,
          validTargetIds: p.field.map((u) => u.instanceId),
          summary: `${card.name}: +${amount} ATK / +${hpAmount} HP`,
        });
      } else if (targetAlly) {
        resolveSingleAllyTargetEffect(
          state,
          playerIdx,
          card.id,
          targetAlly,
          "buff_ally_unit",
          amount,
          hpAmount,
        );
      }
      break;
    }
    case "buff_all_allies": {
      for (const u of p.field) {
        if (amount > 0) u.attack += amount;
        if (hpAmount > 0) {
          u.maxHp += hpAmount;
          u.hp += hpAmount;
        }
        pushEvent(state, {
          kind: "buff",
          vfx: "buff_power",
          actor: playerIdx,
          targetInstanceId: u.instanceId,
          amount: amount || hpAmount,
          summary: `+${amount} ATK / +${hpAmount} HP`,
        });
      }
      break;
    }
    case "debuff_enemy": {
      triggerOrApplyEnemyTarget(
        "debuff_unit",
        amount || 2000,
        hpAmount,
        `${card.name}: -${amount || 2000} ATK`,
      );
      break;
    }
    case "debuff_all_enemies": {
      const atkDrop = amount || 2000;
      for (const u of opp.field.slice()) {
        resolveSingleEnemyTargetEffect(
          state,
          playerIdx,
          card.id,
          u,
          "debuff_unit",
          atkDrop,
          hpAmount,
        );
      }
      break;
    }
    case "gain_energy": {
      const gain = Math.max(1, Math.min(5, amount || 1));
      p.energy = Math.min(MAX_ENERGY_CAP + MAX_BANK_ENERGY, p.energy + gain);
      pushEvent(state, {
        kind: "effect",
        vfx: "bank_surge",
        actor: playerIdx,
        cardId: card.id,
        amount: gain,
        summary: `${card.name}: +${gain} Energy`,
      });
      break;
    }
    case "increase_max_energy": {
      const gain = Math.max(1, Math.min(3, amount || 1));
      p.maxEnergy = Math.min(MAX_ENERGY_CAP, p.maxEnergy + gain);
      p.energy = Math.min(MAX_ENERGY_CAP + MAX_BANK_ENERGY, p.energy + gain);
      pushEvent(state, {
        kind: "effect",
        vfx: "bank_surge",
        actor: playerIdx,
        cardId: card.id,
        amount: gain,
        summary: `${card.name}: +${gain} Max Energy`,
      });
      break;
    }
    case "bank_energy": {
      const gain = Math.max(1, Math.min(5, amount || 2));
      p.bankEnergy = Math.min(MAX_BANK_ENERGY, p.bankEnergy + gain);
      pushEvent(state, {
        kind: "effect",
        vfx: "bank_surge",
        actor: playerIdx,
        cardId: card.id,
        amount: gain,
        summary: `${card.name}: +${gain} Bank Energy`,
      });
      break;
    }
    case "unlock_bank": {
      p.bankUsed = false;
      pushEvent(state, {
        kind: "effect",
        vfx: "bank_surge",
        actor: playerIdx,
        cardId: card.id,
        summary: `${card.name}: Energy Bank unlocked`,
      });
      break;
    }
    case "grant_shield": {
      const targets = amount >= 2 ? p.field : targetAlly ? [targetAlly] : [];
      for (const u of targets) {
        u.shieldActive = true;
        pushEvent(state, {
          kind: "effect",
          vfx: "shield_block",
          actor: playerIdx,
          targetInstanceId: u.instanceId,
          summary: `${card.name}: Negate Damage granted`,
        });
      }
      break;
    }
    case "grant_guard": {
      if (targetAlly && !targetAlly.abilities.includes("Guard")) {
        targetAlly.abilities.push("Guard");
      }
      break;
    }
    case "grant_swift": {
      const targets = amount >= 2 ? p.field : targetAlly ? [targetAlly] : [];
      for (const u of targets) {
        if (!u.abilities.includes("Swift")) u.abilities.push("Swift");
        u.canAttack = true;
      }
      break;
    }
    case "discard_enemy": {
      const n = Math.max(1, Math.min(3, amount || 1));
      let discarded = 0;
      for (let i = 0; i < n && opp.hand.length > 0; i++) {
        const cid = opp.hand.pop()!;
        opp.graveyard.push(cid);
        discarded++;
      }
      if (discarded > 0) {
        pushEvent(state, {
          kind: "effect",
          vfx: "debuff_strip",
          actor: playerIdx,
          cardId: card.id,
          amount: discarded,
          summary: `${card.name}: opponent discards ${discarded}`,
        });
      }
      break;
    }
    case "recover_graveyard": {
      const n = Math.max(1, Math.min(3, amount || 1));
      let recovered = 0;
      const maxIdx =
        sourceUnit === null && p.graveyard[p.graveyard.length - 1] === card.id
          ? p.graveyard.length - 1
          : p.graveyard.length;
      for (let i = maxIdx - 1; i >= 0 && recovered < n && p.hand.length < MAX_HAND_SIZE; i--) {
        const picked = p.graveyard.splice(i, 1)[0]!;
        p.hand.push(picked);
        recovered++;
      }
      if (recovered > 0) {
        pushEvent(state, {
          kind: "effect",
          vfx: "draw",
          actor: playerIdx,
          cardId: card.id,
          amount: recovered,
          summary: `${card.name}: +${recovered} from graveyard`,
        });
      }
      break;
    }
    case "summon_sp": {
      if (p.spDeck.length > 0 && p.field.length < MAX_FIELD_SLOTS) {
        const spId = p.spDeck.shift()!;
        const spCard = CARD_BY_ID.get(spId);
        if (spCard) {
          const spawned = spawnUnit(state, playerIdx, spCard);
          addSymbol(p, spCard.icon);
          pushEvent(state, {
            kind: "summon_sp",
            vfx: "sp_pillar",
            actor: playerIdx,
            cardId: spCard.id,
            sourceInstanceId: spawned?.instanceId,
            summary: `SP Summon: ${spCard.name}`,
          });
        }
      }
      break;
    }
    case "custom_text":
    default:
      break;
  }
}

function executeCardEffects(
  state: BattleState,
  playerIdx: 0 | 1,
  card: CwCard,
  sourceUnit: FieldUnit | null,
  preferredTargetId?: string,
  phase: "deploy" | "attack" | "ko" | "turn_end" = "deploy",
): void {
  const p = state.players[playerIdx];
  const oppIdx: 0 | 1 = playerIdx === 0 ? 1 : 0;
  const opp = state.players[oppIdx];
  const allowInteractivePrompt = phase === "deploy" && state.activePlayer === playerIdx;

  for (const eff of card.effects) {
    if (!matchesTriggerPhase(eff, phase)) continue;

    const reqCheck = checkRequirements(
      state,
      playerIdx,
      eff.requirements,
      sourceUnit,
      eff.description,
      card.cost,
    );
    if (!reqCheck.met) continue;

    // Apply requirement costs
    if (reqCheck.consumeBank > 0) {
      p.bankEnergy = Math.max(0, p.bankEnergy - reqCheck.consumeBank);
    }
    for (const sym of SYMBOL_KEYS) {
      const c = reqCheck.consumeSymbols[sym] ?? 0;
      if (c > 0) p.symbols[sym] = Math.max(0, p.symbols[sym] - c);
    }

    // Structured custom effect spec from Admin Studio executes deterministically
    if (eff.spec && eff.spec.kind !== "custom_text") {
      executeStructuredCustomSpec(
        state,
        playerIdx,
        card,
        eff.spec,
        sourceUnit,
        preferredTargetId,
        allowInteractivePrompt,
      );
      continue;
    }

    const descLower = eff.description.toLowerCase();
    const explicitEnemy = preferredTargetId
      ? opp.field.find((u) => u.instanceId === preferredTargetId)
      : undefined;
    const targetEnemy = explicitEnemy ?? opp.field[0] ?? null;
    const explicitAlly = preferredTargetId
      ? p.field.find((u) => u.instanceId === preferredTargetId)
      : undefined;
    const validAllies = findValidAllyTargets(p, sourceUnit, descLower);
    const selfBuff = isSelfTargetedBuff(descLower, sourceUnit);
    const targetAlly = selfBuff
      ? sourceUnit
      : explicitAlly && validAllies.some((u) => u.instanceId === explicitAlly.instanceId)
        ? explicitAlly
        : (validAllies[0] ?? sourceUnit ?? p.field[0] ?? null);

    // Combined single-target ally buff prompt so cards like #3064 (+1000 ATK & +1000 HP)
    // or #3026 Piccolo (+4000 ATK/HP & Piercing Strike) ask ONCE for the chosen ally!
    const ALLY_BUFF_TYPES = new Set([
      "Add Attack",
      "Add Hit Points",
      "Recover Hit Points",
      "Swift Attack",
      "Guard",
      "Piercing Strike",
      "Rush",
      "Overpower",
      "Negate Damage",
      "Natural Recovery",
    ]);
    const hasAllKeyword = /\ball\b|allfriendly/.test(descLower);
    const canChooseLeaderHeal =
      eff.types.includes("Recover Life Points") &&
      eff.types.includes("Recover Hit Points") &&
      !hasAllKeyword &&
      descLower.includes("leader") &&
      (descLower.includes("unit") || descLower.includes("character"));
    const singleAllyTypes = eff.types.filter((et) => ALLY_BUFF_TYPES.has(et));
    const handledAllyTypes = new Set<string>();
    if (canChooseLeaderHeal) {
      const rawHeal = extractFirstNumber(eff.description, 3000);
      const healAmt = rawHeal < 100 ? rawHeal * 1000 : rawHeal;
      handledAllyTypes.add("Recover Hit Points");
      handledAllyTypes.add("Recover Life Points");
      if (preferredTargetId === LEADER_TARGET_ID) {
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        pushEvent(state, {
          kind: "heal",
          vfx: "regen",
          actor: playerIdx,
          cardId: card.id,
          targetPlayer: playerIdx,
          amount: healAmt,
          summary: `${card.name}: +${healAmt} Leader HP`,
        });
      } else if (
        explicitAlly &&
        validAllies.some((u) => u.instanceId === explicitAlly.instanceId)
      ) {
        resolveSingleAllyTargetEffect(
          state,
          playerIdx,
          card.id,
          explicitAlly,
          "heal_ally_unit",
          0,
          healAmt,
        );
      } else if (validAllies.length === 0) {
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        pushEvent(state, {
          kind: "heal",
          vfx: "regen",
          actor: playerIdx,
          cardId: card.id,
          targetPlayer: playerIdx,
          amount: healAmt,
          summary: `${card.name}: +${healAmt} Leader HP`,
        });
      } else if (allowInteractivePrompt) {
        enqueuePendingTarget(state, {
          player: playerIdx,
          targetSide: "ally_or_leader",
          sourceInstanceId: sourceUnit?.instanceId ?? null,
          sourceCardId: card.id,
          kind: "heal_ally_unit",
          amount: 0,
          hpAmount: healAmt,
          validTargetIds: [LEADER_TARGET_ID, ...validAllies.map((u) => u.instanceId)],
          summary: `${card.name}: +${healAmt} PV`,
        });
      } else {
        const damagedAlly = [...validAllies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (p.hp < p.maxHp * 0.7 || !damagedAlly || damagedAlly.hp >= damagedAlly.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + healAmt);
          pushEvent(state, {
            kind: "heal",
            vfx: "regen",
            actor: playerIdx,
            cardId: card.id,
            targetPlayer: playerIdx,
            amount: healAmt,
            summary: `${card.name}: +${healAmt} Leader HP`,
          });
        } else {
          resolveSingleAllyTargetEffect(
            state,
            playerIdx,
            card.id,
            damagedAlly,
            "heal_ally_unit",
            0,
            healAmt,
          );
        }
      }
    } else if (
      !hasAllKeyword &&
      !selfBuff &&
      singleAllyTypes.length > 0 &&
      validAllies.length > 0
    ) {
      let atkBonus = 0;
      let hpBonus = 0;
      let healBonus = 0;
      let fullHeal = false;
      let grantAbility: AbilityType | undefined;
      for (const st of singleAllyTypes) {
        if (st === "Add Attack") {
          if (descLower.includes("for each card in your hand")) {
            atkBonus = p.hand.length * 1000;
          } else if (descLower.includes("for each energy in your energy limit")) {
            atkBonus = p.maxEnergy * 1000;
          } else if (descLower.includes("for each friendly unit")) {
            atkBonus = p.field.length * 1000;
          } else if (descLower.includes("equal to the highest atk")) {
            const top = Math.max(
              0,
              ...p.field.map((u) => u.attack),
              ...opp.field.map((u) => u.attack),
            );
            atkBonus = Math.max(0, top - (explicitAlly?.attack ?? 0));
          } else {
            const rawAtk = extractFirstNumber(eff.description, 2000);
            atkBonus = rawAtk < 100 ? rawAtk * 1000 : rawAtk;
          }
        } else if (st === "Add Hit Points") {
          if (descLower.includes("for each energy in your energy limit")) {
            hpBonus = p.maxEnergy * 1000;
          } else if (descLower.includes("for each friendly unit")) {
            hpBonus =
              p.field.length *
              (extractFirstNumber(eff.description, 1000) < 100
                ? 1000
                : extractFirstNumber(eff.description, 1000));
          } else {
            const hpMatch = eff.description.match(
              /\+?(\d{3,5})\s*(?:to\s+(?:its\s+own|the)\s+)?(?:HP|Hit\s*Poi(?:nt|tn)s)/i,
            );
            const rawHp = hpMatch ? Number(hpMatch[1]) : extractFirstNumber(eff.description, 2000);
            hpBonus = rawHp < 100 ? rawHp * 1000 : rawHp;
          }
        } else if (st === "Recover Hit Points") {
          if (descLower.includes("completely restores")) {
            fullHeal = true;
          } else {
            const rawHeal = extractFirstNumber(eff.description, 3000);
            healBonus = rawHeal < 100 ? rawHeal * 1000 : rawHeal;
          }
        } else if (st === "Swift Attack") grantAbility = "Swift";
        else if (st === "Guard") grantAbility = "Guard";
        else if (st === "Piercing Strike") grantAbility = "Piercing Strike";
        else if (st === "Rush") grantAbility = "Rush";
        else if (st === "Overpower") grantAbility = "Overpower";
        else if (st === "Negate Damage") grantAbility = "Negate Damage";
        else if (st === "Natural Recovery") grantAbility = "Natural Recovery";
        handledAllyTypes.add(st);
      }

      const effKind: PendingEffectTarget["kind"] = fullHeal
        ? "full_heal_ally_unit"
        : healBonus > 0 && atkBonus === 0 && hpBonus === 0
          ? "heal_ally_unit"
          : grantAbility === "Negate Damage" && atkBonus === 0 && hpBonus === 0
            ? "grant_shield_ally"
            : atkBonus === 0 && hpBonus === 0 && grantAbility
              ? "grant_ability_ally"
              : "buff_ally_unit";

      const chosen =
        explicitAlly && validAllies.some((u) => u.instanceId === explicitAlly.instanceId)
          ? explicitAlly
          : validAllies.length === 1
            ? validAllies[0]!
            : null;

      if (chosen) {
        resolveSingleAllyTargetEffect(
          state,
          playerIdx,
          card.id,
          chosen,
          effKind,
          atkBonus,
          fullHeal ? 0 : healBonus || hpBonus,
          grantAbility,
        );
      } else if (allowInteractivePrompt && validAllies.length >= 2) {
        const parts: string[] = [];
        if (atkBonus > 0) parts.push(`+${atkBonus} ATK`);
        if (hpBonus > 0) parts.push(`+${hpBonus} HP`);
        if (healBonus > 0) parts.push(`+${healBonus} PV`);
        if (fullHeal) parts.push("Full HP");
        if (grantAbility) parts.push(grantAbility);
        enqueuePendingTarget(state, {
          player: playerIdx,
          targetSide: "ally",
          sourceInstanceId: sourceUnit?.instanceId ?? null,
          sourceCardId: card.id,
          kind: effKind,
          amount: atkBonus,
          hpAmount: fullHeal ? 0 : healBonus || hpBonus,
          ability: grantAbility,
          validTargetIds: validAllies.map((u) => u.instanceId),
          summary: `${card.name}: ${parts.join(" / ")}`,
        });
      } else {
        const fallbackAlly =
          fullHeal || healBonus > 0
            ? [...validAllies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]!
            : [...validAllies].sort((a, b) => b.attack - a.attack)[0]!;
        resolveSingleAllyTargetEffect(
          state,
          playerIdx,
          card.id,
          fallbackAlly,
          effKind,
          atkBonus,
          fullHeal ? 0 : healBonus || hpBonus,
          grantAbility,
        );
      }
    }

    for (const effType of eff.types) {
      if (handledAllyTypes.has(effType)) continue;
      switch (effType) {
        case "Draw Card": {
          let actualDrawn = 0;
          if (descLower.includes("until you hold as many as your opponent")) {
            const n = Math.max(0, opp.hand.length - p.hand.length);
            if (n > 0) actualDrawn = drawCards(state, playerIdx, n);
          } else if (descLower.includes("as many cards as your opponent")) {
            const n = Math.max(0, opp.hand.length);
            if (n > 0) actualDrawn = drawCards(state, playerIdx, n);
          } else {
            // Exact official targeted deck searches & conditional bonus draws
            switch (card.id) {
              case 2026: // Jeice: 1 Captain Ginyu, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "captain ginyu"),
                  1,
                  false,
                );
                break;
              case 2027: // Captain Ginyu: 1 each of Recoome, Burter, Jeice, Guldo (cost <= 3)
                for (const name of ["recoome", "burter", "jeice", "guldo"]) {
                  actualDrawn += drawMatchingFromDeck(
                    state,
                    playerIdx,
                    (c) => cardMatchesTag(c, name) && c.cost <= 3,
                    1,
                    false,
                  );
                }
                break;
              case 2028: // Frieza (1st Form): discard hand, then 1 Frieza of each cost 4,5,6,7,8
                if (p.hand.length > 0) {
                  p.graveyard.push(...p.hand);
                  p.hand = [];
                }
                for (const cost of [4, 5, 6, 7, 8]) {
                  actualDrawn += drawMatchingFromDeck(
                    state,
                    playerIdx,
                    (c) => cardMatchesTag(c, "frieza") && c.cost === cost,
                    1,
                    false,
                  );
                }
                break;
              case 2031: // Android 20: 1 Android 17 and 1 Android 18, draws nothing if none
                actualDrawn += drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "android 17"),
                  1,
                  false,
                );
                actualDrawn += drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "android 18"),
                  1,
                  false,
                );
                break;
              case 2061: // Android 16: 1 Android, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "android"),
                  1,
                  false,
                );
                break;
              case 3004: // Gohan (Teen, SSJ): 1 Saiyan card with Surge in deck, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "saiyan") && cardHasSurge(c),
                  1,
                  false,
                );
                break;
              case 3015: // Android 17: 1 Android 18, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "android 18"),
                  1,
                  false,
                );
                break;
              case 3016: // Android 18: 1 Android 17, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "android 17"),
                  1,
                  false,
                );
                break;
              case 3028: // Goku and His Kids: 1 each of Goku, Gohan, Goten, draws nothing if none
                for (const name of ["goku", "gohan", "goten"]) {
                  actualDrawn += drawMatchingFromDeck(
                    state,
                    playerIdx,
                    (c) => cardMatchesTag(c, name),
                    1,
                    false,
                  );
                }
                break;
              case 3043: // Yamu & Spopovich: 1 Yamu and 1 Spopovich, draws nothing if none
                actualDrawn += drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "yamu"),
                  1,
                  false,
                );
                actualDrawn += drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "spopovich"),
                  1,
                  false,
                );
                break;
              case 3071: // Majin regeneration: 2 Majin Buu cards, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "majin buu"),
                  2,
                  false,
                );
                break;
              case 3072: // Ladies' Man: 1 Gohan card from deck, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "gohan"),
                  1,
                  false,
                );
                break;
              case 3076: // Fusion!: 1 Goten card with cost <= 2, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "goten") && c.cost <= 2,
                  1,
                  false,
                );
                break;
              case 3091: // Watch and Learn: 2 Event cards, draws nothing if none
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => c.type === "Event",
                  2,
                  false,
                );
                break;
              // Targeted searches with explicit fallback draw ("If there are none, draw 1 other card")
              case 1209: // Past Self: 1 Unit cost <= 2
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => c.type === "Character" && c.cost <= 2,
                  1,
                  true,
                );
                break;
              case 1238: // Help from the Future: 1 card cost >= 7
                actualDrawn = drawMatchingFromDeck(state, playerIdx, (c) => c.cost >= 7, 1, true);
                break;
              case 1239: // Classmates: 1 Event cost <= 3
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => c.type === "Event" && c.cost <= 3,
                  1,
                  true,
                );
                break;
              case 1273: // Goku's Mistake: 1 Event cost <= 6
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => c.type === "Event" && c.cost <= 6,
                  1,
                  true,
                );
                break;
              case 1282: // Cover Blown: 1 Gohan
                actualDrawn = drawMatchingFromDeck(
                  state,
                  playerIdx,
                  (c) => cardMatchesTag(c, "gohan"),
                  1,
                  true,
                );
                break;
              // Conditional bonus draws ("Draw 1 card. If ... draw 1 more")
              case 1243: // The Krillin Household: cost <= 1
                actualDrawn = drawWithConditionalBonus(state, playerIdx, (c) => c.cost <= 1);
                break;
              case 1250: // The Adventure Begins!: cost <= 3
                actualDrawn = drawWithConditionalBonus(state, playerIdx, (c) => c.cost <= 3);
                break;
              case 1254: // Welcome to King Kai's Planet: cost >= 5
                actualDrawn = drawWithConditionalBonus(state, playerIdx, (c) => c.cost >= 5);
                break;
              case 1264: // To Outer Space!: Event card
              case 2038: // Bulma: Event card
                actualDrawn = drawWithConditionalBonus(state, playerIdx, (c) => c.type === "Event");
                break;
              case 1285: // Buu the Builder: Majin Buu
                actualDrawn = drawWithConditionalBonus(state, playerIdx, (c) =>
                  cardMatchesTag(c, "majin buu"),
                );
                break;
              case 2020: // King Vegeta: Saiyan card
                actualDrawn = drawWithConditionalBonus(state, playerIdx, (c) =>
                  cardMatchesTag(c, "saiyan"),
                );
                break;
              case 2099: // Reunited: Goku card
                actualDrawn = drawWithConditionalBonus(state, playerIdx, (c) =>
                  cardMatchesTag(c, "goku"),
                );
                break;
              default: {
                // Generic safety guard for any custom/overridden card with "Draws nothing if ..."
                const isStrictSearch =
                  descLower.includes("draws nothing if") || descLower.includes("if you have none");
                const hasFallback = descLower.includes("if there are none, draw 1 other card");
                if (isStrictSearch || hasFallback) {
                  const wantCount = Math.min(4, extractFirstNumber(eff.description, 1));
                  const tag = KNOWN_GROUP_TAGS.find((t) => descLower.includes(t));
                  const isEvent = /\bevent card/.test(descLower);
                  const isUnit = /\bunit\b|\bcharacter\b/.test(descLower);
                  const maxCostMatch = descLower.match(/cost(?: of)? (\d+) or (?:less|lower)/);
                  const minCostMatch = descLower.match(/(\d+)\s*cost or (?:higher|more)/);
                  const maxCost = maxCostMatch ? Number(maxCostMatch[1]) : null;
                  const minCost = minCostMatch ? Number(minCostMatch[1]) : null;
                  const needsSurge = descLower.includes("with surge");
                  if (
                    tag ||
                    isEvent ||
                    isUnit ||
                    maxCost !== null ||
                    minCost !== null ||
                    needsSurge
                  ) {
                    actualDrawn = drawMatchingFromDeck(
                      state,
                      playerIdx,
                      (c) => {
                        if (tag && !cardMatchesTag(c, tag)) return false;
                        if (isEvent && c.type !== "Event") return false;
                        if (isUnit && c.type !== "Character") return false;
                        if (maxCost !== null && c.cost > maxCost) return false;
                        if (minCost !== null && c.cost < minCost) return false;
                        if (needsSurge && !cardHasSurge(c)) return false;
                        return true;
                      },
                      wantCount,
                      hasFallback,
                    );
                    break;
                  }
                }
                const n = Math.min(4, extractFirstNumber(eff.description, 1));
                if (n > 0) actualDrawn = drawCards(state, playerIdx, n);
                break;
              }
            }
          }
          if (actualDrawn > 0) {
            pushEvent(state, {
              kind: "effect",
              vfx: "draw",
              actor: playerIdx,
              cardId: card.id,
              amount: actualDrawn,
              summary: `${card.name}: +${actualDrawn} card(s)`,
            });
          }
          break;
        }
        case "Deal Damage": {
          if (descLower.includes("consumes all yellow symbols")) {
            const consumed = p.symbols.Yellow;
            p.symbols.Yellow = 0;
            if (consumed > 0) {
              const perSym = extractFirstNumber(eff.description, 5000);
              applyDamageToLeader(state, playerIdx, oppIdx, consumed * perSym);
            }
            break;
          }
          const dmg = extractFirstNumber(eff.description, 2000);
          const actualDmg = dmg < 100 ? dmg * 1000 : dmg;
          if (descLower.includes("both leaders")) {
            applyDamageToLeader(state, playerIdx, oppIdx, actualDmg);
            applyDamageToLeader(state, oppIdx, playerIdx, actualDmg);
          } else if (descLower.includes("your leader") || descLower.includes("to yourself")) {
            applyDamageToLeader(state, oppIdx, playerIdx, actualDmg);
          } else if (descLower.includes("all") && opp.field.length > 0) {
            const snapshot = opp.field.slice();
            for (const u of snapshot) {
              applyDamageToUnit(state, playerIdx, oppIdx, u, actualDmg);
            }
          } else if (descLower.includes("leader") || descLower.includes("opponent's life")) {
            applyDamageToLeader(state, playerIdx, oppIdx, actualDmg);
          } else if (opp.field.length > 0) {
            if (explicitEnemy) {
              applyDamageToUnit(state, playerIdx, oppIdx, explicitEnemy, actualDmg);
            } else if (allowInteractivePrompt) {
              enqueuePendingTarget(state, {
                player: playerIdx,
                sourceInstanceId: sourceUnit?.instanceId ?? null,
                sourceCardId: card.id,
                kind: "damage_unit",
                amount: actualDmg,
                validTargetIds: opp.field.map((u) => u.instanceId),
                summary: `${card.name}: -${actualDmg} HP`,
              });
            } else if (targetEnemy) {
              applyDamageToUnit(state, playerIdx, oppIdx, targetEnemy, actualDmg);
            }
          } else if (
            !descLower.includes("character") &&
            !descLower.includes("unit") &&
            !descLower.includes("personnage")
          ) {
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
          // Parse explicit HP value when a card specifies dual ATK & HP (e.g. "20000 ATK & 10000 HP").
          const hpMatch = eff.description.match(
            /\+?(\d{3,5})\s*(?:to\s+(?:its\s+own|the)\s+)?(?:HP|Hit\s*Poi(?:nt|tn)s)/i,
          );
          const bonus = hpMatch ? Number(hpMatch[1]) : extractFirstNumber(eff.description, 2000);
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
          const targets = descLower.includes("all") ? p.field : targetAlly ? [targetAlly] : [];
          for (const u of targets) {
            if (!u.abilities.includes("Swift")) u.abilities.push("Swift");
            u.canAttack = true;
          }
          break;
        }
        case "Guard": {
          const targets = descLower.includes("all") ? p.field : targetAlly ? [targetAlly] : [];
          for (const u of targets) {
            if (!u.abilities.includes("Guard")) u.abilities.push("Guard");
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
          const targets = descLower.includes("all") ? p.field : targetAlly ? [targetAlly] : [];
          for (const u of targets) {
            u.shieldActive = true;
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
          const selfTargetOnly =
            descLower.includes("your side of the field") && !descLower.includes("opponent");
          if (selfTargetOnly) {
            if (p.field.length > 0) {
              const victim =
                p.field.find((u) => u.instanceId === preferredTargetId) ??
                [...p.field].sort((a, b) => a.attack - b.attack)[0]!;
              destroyUnit(state, playerIdx, victim.instanceId);
            }
          } else if (descLower.includes("all") && descLower.includes("with guard")) {
            for (const u of opp.field.slice()) {
              if (u.abilities.includes("Guard")) destroyUnit(state, oppIdx, u.instanceId);
            }
          } else if (descLower.includes("all") && opp.field.length > 0) {
            for (const u of opp.field.slice()) {
              destroyUnit(state, oppIdx, u.instanceId);
            }
          } else if (opp.field.length > 0) {
            if (explicitEnemy) {
              destroyUnit(state, oppIdx, explicitEnemy.instanceId);
            } else if (allowInteractivePrompt && !descLower.includes("random")) {
              enqueuePendingTarget(state, {
                player: playerIdx,
                sourceInstanceId: sourceUnit?.instanceId ?? null,
                sourceCardId: card.id,
                kind: "destroy_unit",
                amount: 0,
                validTargetIds: opp.field.map((u) => u.instanceId),
                summary: `${card.name}: K.O.`,
              });
            } else if (targetEnemy) {
              destroyUnit(state, oppIdx, targetEnemy.instanceId);
            }
          }
          break;
        }
        case "Sacrifice Character": {
          if (p.field.length > 0) {
            const android = p.field.find((u) =>
              (CARD_BY_ID.get(u.cardId)?.name ?? "").toLowerCase().includes("android"),
            );
            const victim = android ?? [...p.field].sort((a, b) => a.attack - b.attack)[0]!;
            destroyUnit(state, playerIdx, victim.instanceId);
          }
          break;
        }
        case "Return Character":
        case "Return Opponent Card To Deck": {
          const selfBounce =
            effType === "Return Character" &&
            descLower.includes("your side of the field") &&
            !descLower.includes("opponent");
          if (selfBounce) {
            if (p.field.length > 0) {
              const ally =
                p.field.find((u) => u.instanceId === preferredTargetId) ??
                [...p.field].sort((a, b) => a.hp - b.hp)[0]!;
              p.field = p.field.filter((u) => u.instanceId !== ally.instanceId);
              if (p.hand.length < MAX_HAND_SIZE) p.hand.push(ally.cardId);
              pushEvent(state, {
                kind: "effect",
                vfx: "return_bounce",
                actor: playerIdx,
                cardId: card.id,
                targetInstanceId: ally.instanceId,
                summary: `${card.name}: returned ally`,
              });
            }
            break;
          }
          const bounceKind =
            effType === "Return Opponent Card To Deck" ? "return_deck_unit" : "bounce_unit";
          if (opp.field.length > 0) {
            if (explicitEnemy) {
              resolveSingleEnemyTargetEffect(
                state,
                playerIdx,
                card.id,
                explicitEnemy,
                bounceKind,
                0,
              );
            } else if (allowInteractivePrompt && !descLower.includes("random")) {
              enqueuePendingTarget(state, {
                player: playerIdx,
                sourceInstanceId: sourceUnit?.instanceId ?? null,
                sourceCardId: card.id,
                kind: bounceKind,
                amount: 0,
                validTargetIds: opp.field.map((u) => u.instanceId),
                summary: `${card.name}: Bounce`,
              });
            } else if (targetEnemy) {
              resolveSingleEnemyTargetEffect(state, playerIdx, card.id, targetEnemy, bounceKind, 0);
            }
          }
          break;
        }
        case "Add Bank Energy": {
          const n = descLower.includes("equal to your energy limit")
            ? p.maxEnergy
            : Math.min(5, extractFirstNumber(eff.description, 1));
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
          const inc = Math.min(3, extractFirstNumber(eff.description, 1));
          p.maxEnergy = Math.min(MAX_ENERGY_CAP, p.maxEnergy + inc);
          p.energy = Math.min(MAX_ENERGY_CAP + MAX_BANK_ENERGY, p.energy + inc);
          pushEvent(state, {
            kind: "effect",
            vfx: "bank_surge",
            actor: playerIdx,
            amount: inc,
            summary: `+${inc} Max Energy`,
          });
          break;
        }
        case "Unable To Attack": {
          if (opp.field.length > 0) {
            if (explicitEnemy) {
              resolveSingleEnemyTargetEffect(
                state,
                playerIdx,
                card.id,
                explicitEnemy,
                "freeze_unit",
                1,
              );
            } else if (allowInteractivePrompt) {
              enqueuePendingTarget(state, {
                player: playerIdx,
                sourceInstanceId: sourceUnit?.instanceId ?? null,
                sourceCardId: card.id,
                kind: "freeze_unit",
                amount: 1,
                validTargetIds: opp.field.map((u) => u.instanceId),
                summary: `${card.name}: Lock`,
              });
            } else if (targetEnemy) {
              resolveSingleEnemyTargetEffect(
                state,
                playerIdx,
                card.id,
                targetEnemy,
                "freeze_unit",
                1,
              );
            }
          }
          break;
        }
        case "Unable To Attack Leader": {
          if (descLower.includes("all") && opp.field.length > 0) {
            for (const u of opp.field) {
              u.cannotAttackLeaderTurns = Math.max(u.cannotAttackLeaderTurns, 1);
            }
            pushEvent(state, {
              kind: "effect",
              vfx: "freeze_lock",
              actor: playerIdx,
              summary: `${card.name}: Lock All Leaders`,
            });
          } else if (opp.field.length > 0) {
            if (explicitEnemy) {
              resolveSingleEnemyTargetEffect(
                state,
                playerIdx,
                card.id,
                explicitEnemy,
                "freeze_leader_unit",
                1,
              );
            } else if (allowInteractivePrompt) {
              enqueuePendingTarget(state, {
                player: playerIdx,
                sourceInstanceId: sourceUnit?.instanceId ?? null,
                sourceCardId: card.id,
                kind: "freeze_leader_unit",
                amount: 1,
                validTargetIds: opp.field.map((u) => u.instanceId),
                summary: `${card.name}: Lock Leader`,
              });
            } else if (targetEnemy) {
              resolveSingleEnemyTargetEffect(
                state,
                playerIdx,
                card.id,
                targetEnemy,
                "freeze_leader_unit",
                1,
              );
            }
          }
          break;
        }
        case "Remove Effects": {
          if (opp.field.length > 0) {
            if (explicitEnemy) {
              resolveSingleEnemyTargetEffect(
                state,
                playerIdx,
                card.id,
                explicitEnemy,
                "remove_effects_unit",
                0,
              );
            } else if (allowInteractivePrompt) {
              enqueuePendingTarget(state, {
                player: playerIdx,
                sourceInstanceId: sourceUnit?.instanceId ?? null,
                sourceCardId: card.id,
                kind: "remove_effects_unit",
                amount: 0,
                validTargetIds: opp.field.map((u) => u.instanceId),
                summary: `${card.name}: Remove Effects`,
              });
            } else if (targetEnemy) {
              resolveSingleEnemyTargetEffect(
                state,
                playerIdx,
                card.id,
                targetEnemy,
                "remove_effects_unit",
                0,
              );
            }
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
          // Exclude the currently-cast Event card at the tail of the graveyard so 0-cost recovery
          // cards like #3073 "No Problem" can NEVER return themselves in an infinite loop!
          const maxIdx =
            sourceUnit === null && p.graveyard[p.graveyard.length - 1] === card.id
              ? p.graveyard.length - 1
              : p.graveyard.length;
          const wantsSp =
            descLower.includes("sp character") ||
            descLower.includes("sp deck") ||
            descLower.includes("special");
          const wantsAll = descLower.includes("all");
          if (wantsSp) {
            let moved = 0;
            for (let i = maxIdx - 1; i >= 0; i--) {
              const gid = p.graveyard[i]!;
              if (CARD_BY_ID.get(gid)?.type === "Special") {
                p.graveyard.splice(i, 1);
                p.spDeck.push(gid);
                moved++;
                if (!wantsAll) break;
              }
            }
            if (moved > 0) {
              pushEvent(state, {
                kind: "effect",
                vfx: "draw",
                actor: playerIdx,
                cardId: card.id,
                amount: moved,
                summary: `${card.name}: +${moved} SP recovered`,
              });
            }
          } else if (maxIdx > 0 && p.hand.length < MAX_HAND_SIZE) {
            const recovered = p.graveyard.splice(maxIdx - 1, 1)[0]!;
            p.hand.push(recovered);
            pushEvent(state, {
              kind: "effect",
              vfx: "draw",
              actor: playerIdx,
              cardId: card.id,
              amount: 1,
              summary: `${card.name}: recovered 1 card`,
            });
          }
          break;
        }
        case "Discard Card": {
          if (descLower.includes("opponent") && opp.hand.length > 0) {
            const discarded = opp.hand.pop()!;
            opp.graveyard.push(discarded);
            pushEvent(state, {
              kind: "effect",
              vfx: "debuff_strip",
              actor: playerIdx,
              cardId: card.id,
              amount: 1,
              summary: `${card.name}: opponent discards 1`,
            });
          } else if (descLower.includes("all cards in your hand") && p.hand.length > 0) {
            p.graveyard.push(...p.hand);
            p.hand = [];
          } else if (descLower.includes("your hand") && p.hand.length > 0) {
            const discarded = p.hand.pop()!;
            p.graveyard.push(discarded);
          }
          break;
        }
        case "Return Card To Deck": {
          if (p.hand.length > 0) {
            const moved = p.hand.length;
            p.deck.push(...p.hand);
            p.hand = [];
            p.deck = shuffleIds(p.deck);
            pushEvent(state, {
              kind: "effect",
              vfx: "return_bounce",
              actor: playerIdx,
              cardId: card.id,
              amount: moved,
              summary: `${card.name}: returned ${moved} card(s) to deck`,
            });
          }
          break;
        }
        case "Summon From Deck": {
          if (p.field.length < MAX_FIELD_SLOTS && p.deck.length > 0) {
            const wantCount = Math.min(2, extractFirstNumber(eff.description, 1));
            const maxCostMatch = descLower.match(/cost(?: of)? (\d+)/);
            const maxCost = maxCostMatch ? Number(maxCostMatch[1]) : 10;
            const keywords = ["trunks", "goten", "goku", "gohan", "vegeta", "saiyan"].filter((kw) =>
              descLower.includes(kw),
            );
            let spawnedCount = 0;
            for (
              let i = 0;
              i < p.deck.length && spawnedCount < wantCount && p.field.length < MAX_FIELD_SLOTS;
            ) {
              const cand = CARD_BY_ID.get(p.deck[i]!);
              const matchesName =
                keywords.length === 0 ||
                keywords.some(
                  (kw) =>
                    (cand?.name ?? "").toLowerCase().includes(kw) ||
                    (cand?.groups ?? []).some((g) => g.toLowerCase().includes(kw)),
                );
              if (cand && cand.type === "Character" && cand.cost <= maxCost && matchesName) {
                p.deck.splice(i, 1);
                spawnUnit(state, playerIdx, cand);
                spawnedCount++;
              } else {
                i++;
              }
            }
            if (spawnedCount > 0) {
              pushEvent(state, {
                kind: "effect",
                vfx: "buff_power",
                actor: playerIdx,
                cardId: card.id,
                amount: spawnedCount,
                summary: `${card.name}: summoned ${spawnedCount} from deck`,
              });
            }
          }
          break;
        }
        case "Summon From Hand": {
          if (p.field.length < MAX_FIELD_SLOTS && p.hand.length > 0) {
            const keywords = ["recoome", "burter", "jeice", "guldo", "gohan", "goku"].filter((kw) =>
              descLower.includes(kw),
            );
            let spawnedCount = 0;
            for (let i = 0; i < p.hand.length && p.field.length < MAX_FIELD_SLOTS;) {
              const cand = CARD_BY_ID.get(p.hand[i]!);
              const matchesName =
                keywords.length === 0 ||
                keywords.some((kw) => (cand?.name ?? "").toLowerCase().includes(kw));
              if (cand && cand.type === "Character" && cand.cost <= p.maxEnergy && matchesName) {
                p.hand.splice(i, 1);
                spawnUnit(state, playerIdx, cand);
                spawnedCount++;
                if (keywords.length <= 1) break;
              } else {
                i++;
              }
            }
            if (spawnedCount > 0) {
              pushEvent(state, {
                kind: "effect",
                vfx: "buff_power",
                actor: playerIdx,
                cardId: card.id,
                amount: spawnedCount,
                summary: `${card.name}: summoned ${spawnedCount} from hand`,
              });
            }
          }
          break;
        }
        case "Summon Opponent Card": {
          if (opp.field.length < MAX_FIELD_SLOTS && opp.hand.length > 0) {
            const charIdx = opp.hand.findIndex((id) => CARD_BY_ID.get(id)?.type === "Character");
            if (charIdx !== -1) {
              const cid = opp.hand.splice(charIdx, 1)[0]!;
              const cand = CARD_BY_ID.get(cid);
              if (cand) {
                spawnUnit(state, oppIdx, cand);
                pushEvent(state, {
                  kind: "effect",
                  vfx: "return_bounce",
                  actor: playerIdx,
                  cardId: card.id,
                  summary: `${card.name}: pulled ${cand.name}`,
                });
              }
            }
          }
          break;
        }
        case "Surge Decrease": {
          p.bankEnergy = Math.min(MAX_BANK_ENERGY, p.bankEnergy + 1);
          pushEvent(state, {
            kind: "effect",
            vfx: "bank_surge",
            actor: playerIdx,
            cardId: card.id,
            amount: 1,
            summary: `${card.name}: +1 Bank Energy`,
          });
          break;
        }
        case "Other": {
          if (
            descLower.includes("takes control") &&
            opp.field.length > 0 &&
            p.field.length < MAX_FIELD_SLOTS
          ) {
            const stolen =
              (explicitEnemy
                ? opp.field.find((u) => u.instanceId === explicitEnemy.instanceId)
                : undefined) ?? [...opp.field].sort((a, b) => b.attack - a.attack)[0]!;
            opp.field = opp.field.filter((u) => u.instanceId !== stolen.instanceId);
            stolen.owner = playerIdx;
            stolen.canAttack = true;
            stolen.attacksRemaining = Math.max(1, stolen.attacksRemaining);
            if (!stolen.abilities.includes("Swift")) stolen.abilities.push("Swift");
            const free = ([0, 1, 2, 3, 4] as const).find(
              (slot) => !p.field.some((u) => u.slotIndex === slot),
            );
            stolen.slotIndex = free ?? 0;
            p.field.push(stolen);
            pushEvent(state, {
              kind: "effect",
              vfx: "return_bounce",
              actor: playerIdx,
              cardId: card.id,
              targetInstanceId: stolen.instanceId,
              summary: `${card.name}: stole control`,
            });
          } else if (descLower.includes("from your hand") && p.field.length < MAX_FIELD_SLOTS) {
            const names = ["goku", "gohan", "goten", "chi-chi"].filter((n) =>
              descLower.includes(n),
            );
            for (let i = 0; i < p.hand.length && p.field.length < MAX_FIELD_SLOTS;) {
              const cand = CARD_BY_ID.get(p.hand[i]!);
              if (
                cand &&
                cand.type === "Character" &&
                (names.length === 0 || names.some((n) => cand.name.toLowerCase().includes(n)))
              ) {
                p.hand.splice(i, 1);
                spawnUnit(state, playerIdx, cand);
              } else {
                i++;
              }
            }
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
  normalizeFieldSlots(state.players[0].field);
  normalizeFieldSlots(state.players[1].field);

  if (state.phase === "finished") {
    return { ok: false, error: "match_finished" };
  }

  if (action.type === "forfeit") {
    state.pendingTarget = null;
    state.pendingTargetQueue = [];
    finishMatch(state, actorIdx === 0 ? 1 : 0, "forfeit");
    return { ok: true, state };
  }

  if (state.activePlayer !== actorIdx) {
    return { ok: false, error: "not_your_turn" };
  }

  const p = state.players[actorIdx];
  const oppIdx: 0 | 1 = actorIdx === 0 ? 1 : 0;
  const opp = state.players[oppIdx];

  // Enforce mandatory pending target selection before ANY other move or End Turn
  if (state.pendingTarget) {
    if (action.type !== "select_effect_target") {
      return { ok: false, error: "pending_target_required" };
    }
    if (state.pendingTarget.player !== actorIdx) {
      return { ok: false, error: "not_your_turn" };
    }
    if (!state.pendingTarget.validTargetIds.includes(action.targetInstanceId)) {
      return { ok: false, error: "invalid_effect_target" };
    }
    const pending = state.pendingTarget;
    if (pending.targetSide === "ally" || pending.targetSide === "ally_or_leader") {
      if (pending.targetSide === "ally_or_leader" && action.targetInstanceId === LEADER_TARGET_ID) {
        const heal = Math.max(500, pending.hpAmount || pending.amount || 3000);
        p.hp = Math.min(p.maxHp, p.hp + heal);
        pushEvent(state, {
          kind: "heal",
          vfx: "regen",
          actor: actorIdx,
          cardId: pending.sourceCardId,
          targetPlayer: actorIdx,
          amount: heal,
          summary: `+${heal} Leader HP`,
        });
        advancePendingTarget(state);
        recomputeBoardAuras(state);
        return { ok: true, state };
      }
      const allyTarget = p.field.find((u) => u.instanceId === action.targetInstanceId);
      if (!allyTarget) {
        advancePendingTarget(state);
        return { ok: true, state };
      }
      resolveSingleAllyTargetEffect(
        state,
        actorIdx,
        pending.sourceCardId,
        allyTarget,
        pending.kind,
        pending.amount,
        pending.hpAmount ?? 0,
        pending.ability,
      );
      advancePendingTarget(state);
      recomputeBoardAuras(state);
      return { ok: true, state };
    }
    const targetUnit = opp.field.find((u) => u.instanceId === action.targetInstanceId);
    if (!targetUnit) {
      advancePendingTarget(state);
      return { ok: true, state };
    }
    resolveSingleEnemyTargetEffect(
      state,
      actorIdx,
      pending.sourceCardId,
      targetUnit,
      pending.kind,
      pending.amount,
      pending.hpAmount ?? 0,
    );
    advancePendingTarget(state);
    recomputeBoardAuras(state);
    return { ok: true, state };
  }

  if (action.type === "select_effect_target") {
    return { ok: false, error: "no_pending_target" };
  }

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
        const unit = spawnUnit(state, actorIdx, card, action.slotIndex);
        addSymbol(p, card.icon);
        pushEvent(state, {
          kind: "play_card",
          actor: actorIdx,
          cardId: card.id,
          sourceInstanceId: unit?.instanceId,
          summary: `${p.username} deploys ${card.name}`,
        });
        executeCardEffects(state, actorIdx, card, unit, action.targetInstanceId, "deploy");
        return { ok: true, state };
      }

      // Event Card
      if (state.roomRules?.banEvents) {
        return { ok: false, error: "events_banned_in_room" };
      }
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
      executeCardEffects(state, actorIdx, card, null, action.targetInstanceId, "deploy");
      recomputeBoardAuras(state);
      return { ok: true, state };
    }

    case "summon_sp": {
      if (state.roomRules?.banSpDeck) {
        return { ok: false, error: "sp_banned_in_room" };
      }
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
      const unit = spawnUnit(state, actorIdx, card, action.slotIndex);
      addSymbol(p, card.icon);
      pushEvent(state, {
        kind: "summon_sp",
        vfx: "sp_pillar",
        actor: actorIdx,
        cardId: card.id,
        sourceInstanceId: unit?.instanceId,
        summary: `${p.username} SP-Summons ${card.name}`,
      });
      executeCardEffects(state, actorIdx, card, unit, undefined, "deploy");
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

      if (attackerCard) {
        executeCardEffects(state, actorIdx, attackerCard, attacker, target.instanceId, "attack");
      }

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
      if (attackerCard) {
        executeCardEffects(state, actorIdx, attackerCard, attacker, undefined, "attack");
      }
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
      // Natural Recovery & At Turn End effects
      for (const u of p.field.slice()) {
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
        const uCard = CARD_BY_ID.get(u.cardId);
        if (uCard && state.phase === "main") {
          executeCardEffects(state, actorIdx, uCard, u, undefined, "turn_end");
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

export type AiDifficultyTier =
  | "tutorial"
  | "easy"
  | "normal"
  | "hard"
  | "hardcore"
  | "majin_buu"
  | "goku_eogt";

/**
 * Tactical AI controller for Solo Campaign & 6-Tier Free Training (returns next best action for player 1).
 * "tutorial" intentionally plays passively so new players are guaranteed to win while learning.
 * Higher tiers (hardcore, majin_buu, goku_eogt) calculate lethal lines, optimal SP combos,
 * energy-bank bursts, and threat-prioritized trades.
 */
export function chooseNextAiAction(state: BattleState, difficulty: AiDifficultyTier): BattleAction {
  const ai = state.players[1];
  const player = state.players[0];

  // Tutorial mode: guaranteed-win friendly AI (at most 1 weak unit on board, never hits leader, no Events/SP/Bank)
  if (difficulty === "tutorial") {
    if (state.pendingTarget && state.pendingTarget.player === 1) {
      const tid = state.pendingTarget.validTargetIds[0];
      if (tid) return { type: "select_effect_target", targetInstanceId: tid };
    }
    if (ai.field.length < 1) {
      let weakestIdx = -1;
      let weakestAtk = Infinity;
      for (let i = 0; i < ai.hand.length; i++) {
        const c = CARD_BY_ID.get(ai.hand[i]!);
        if (!c || c.type !== "Character" || c.cost > ai.energy) continue;
        const atk = c.attack ?? 0;
        if (atk < weakestAtk) {
          weakestAtk = atk;
          weakestIdx = i;
        }
      }
      if (weakestIdx !== -1) {
        return { type: "play_hand", handIndex: weakestIdx };
      }
    }
    return { type: "end_turn" };
  }

  // -1. Resolve mandatory pending effect target immediately when active for AI
  if (state.pendingTarget && state.pendingTarget.player === 1) {
    if (
      state.pendingTarget.targetSide === "ally" ||
      state.pendingTarget.targetSide === "ally_or_leader"
    ) {
      const allies = ai.field.filter((u) =>
        state.pendingTarget!.validTargetIds.includes(u.instanceId),
      );
      if (
        state.pendingTarget.targetSide === "ally_or_leader" &&
        state.pendingTarget.validTargetIds.includes(LEADER_TARGET_ID) &&
        (ai.hp < ai.maxHp * 0.7 || allies.every((u) => u.hp >= u.maxHp))
      ) {
        return { type: "select_effect_target", targetInstanceId: LEADER_TARGET_ID };
      }
      if (allies.length > 0) {
        const isHeal =
          state.pendingTarget.kind === "heal_ally_unit" ||
          state.pendingTarget.kind === "full_heal_ally_unit";
        const bestAlly = isHeal
          ? [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]!
          : [...allies].sort((a, b) => b.attack - a.attack)[0]!;
        return { type: "select_effect_target", targetInstanceId: bestAlly.instanceId };
      }
    }
    const candidates = player.field.filter((u) =>
      state.pendingTarget!.validTargetIds.includes(u.instanceId),
    );
    if (candidates.length > 0) {
      const dmg = state.pendingTarget.amount;
      const killable =
        state.pendingTarget.kind === "damage_unit"
          ? candidates
              .filter((u) => !u.shieldActive && u.hp <= dmg)
              .sort((a, b) => b.attack - a.attack)[0]
          : undefined;
      const best = killable ?? [...candidates].sort((a, b) => b.attack - a.attack)[0]!;
      return { type: "select_effect_target", targetInstanceId: best.instanceId };
    }
  }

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
    if (c.type !== "Event" && ai.field.length >= MAX_FIELD_SLOTS) continue;
    if (c.type === "Event") {
      if (player.field.length === 0 && ai.field.length === 0) continue;
      const isRecovery = c.effects.some(
        (e) => e.types.includes("Return From Graveyard") || e.spec?.kind === "recover_graveyard",
      );
      if (isRecovery) {
        const needsSp = c.effects.some((e) => /sp character|sp deck|special/i.test(e.description));
        const hasValid = needsSp
          ? ai.graveyard.some((id) => CARD_BY_ID.get(id)?.type === "Special")
          : ai.graveyard.some((id) => id !== c.id);
        if (!hasValid) continue;
      }
      const isSelfKill = c.effects.some(
        (e) => e.types.includes("Kill Character") && /your side/i.test(e.description),
      );
      if (isSelfKill) continue;
      const isConsumeBank = c.effects.some((e) => e.types.includes("Consume Bank"));
      if (isConsumeBank && (ai.bankEnergy <= 0 || ai.spDeck.length === 0)) continue;
      const isRemoveEffects = c.effects.some((e) => e.types.includes("Remove Effects"));
      if (isRemoveEffects && player.field.length === 0) continue;
      const isOwnHeal = c.effects.some((e) => e.types.includes("Recover Life Points"));
      if (isOwnHeal && ai.hp >= ai.maxHp) continue;
      const isSelfBounce = c.effects.some(
        (e) => e.types.includes("Return Character") && /your side/i.test(e.description),
      );
      if (isSelfBounce && !ai.field.some((u) => u.hp < u.maxHp)) continue;
    }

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
