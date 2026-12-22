// SPDX-License-Identifier: Apache-2.0
/**
 * Pure anti-cheat helpers for the Card Warriors PvP arena and the solo reward contract.
 * No DB and no "server-only": everything here is deterministic (or takes its clock / RNG as a
 * parameter) so it can be unit tested and reused by the room and solo routes.
 */
import { CARD_BY_ID } from "./catalog";
import { applyBattleAction } from "./engine";
import type { AdminCheatCommand, BattleAction, BattleState, FieldUnit } from "./types";

/* -------------------------------------------------------------------------- */
/* Hidden information                                                          */
/* -------------------------------------------------------------------------- */

type ViewerIdx = 0 | 1 | null;

function zeros(length: number): number[] {
  return Array.from({ length }, () => 0);
}

/**
 * Returns a copy of the battle where every zone the viewer must not see is replaced by zeros of
 * the same length: the viewer keeps their own hand and SP deck, their own deck order is hidden,
 * and the opponent's hand, deck and SP deck are hidden. Spectators (null) see nothing hidden.
 * The input object is never mutated and the result must never be persisted.
 */
export function redactBattleForViewer(battle: BattleState, viewerIdx: ViewerIdx): BattleState {
  const players = battle.players.map((player, idx) => {
    const isViewer = viewerIdx !== null && idx === viewerIdx;
    return {
      ...player,
      hand: isViewer ? [...player.hand] : zeros(player.hand.length),
      spDeck: isViewer ? [...player.spDeck] : zeros(player.spDeck.length),
      deck: zeros(player.deck.length),
    };
  }) as BattleState["players"];
  return { ...battle, players };
}

/** Seat (0 host / 1 guest) of a user in a room, or null for spectators. */
export function viewerIndexFor(
  hostId: string,
  guestId: string | null,
  viewerUserId: string | null | undefined,
): ViewerIdx {
  if (!viewerUserId) return null;
  if (viewerUserId === hostId) return 0;
  if (guestId && viewerUserId === guestId) return 1;
  return null;
}

/* -------------------------------------------------------------------------- */
/* AFK resolution                                                              */
/* -------------------------------------------------------------------------- */

export type AfkResolution =
  | {
      ok: true;
      state: BattleState;
      afkIdx: 0 | 1;
      strikes: number;
      /** The AFK player reached the strike limit and loses the match (winReason "timeout"). */
      forfeited: boolean;
    }
  | { ok: false; error: string };

export function readAfkStrikes(battle: BattleState): [number, number] {
  const raw = battle.afkStrikes;
  return [Math.max(0, Math.trunc(raw?.[0] ?? 0)), Math.max(0, Math.trunc(raw?.[1] ?? 0))];
}

/** Marks the player as active again: their AFK counter returns to zero. */
export function resetAfkStrikes(battle: BattleState, idx: 0 | 1): BattleState {
  const strikes = readAfkStrikes(battle);
  if (strikes[idx] === 0 && battle.afkStrikes) return battle;
  strikes[idx] = 0;
  return { ...battle, afkStrikes: strikes };
}

/**
 * Resolves the expired turn of the active player on the server: answers any mandatory target
 * prompt with a random valid target, then ends the turn. Each resolution is an AFK strike; when
 * the strike count reaches `strikesToForfeit` the AFK player forfeits instead.
 */
export function resolveAfkTurn(
  battle: BattleState,
  options: { strikesToForfeit: number; rng?: () => number },
): AfkResolution {
  if (battle.phase !== "main") return { ok: false, error: "match_not_active" };
  const rng = options.rng ?? Math.random;
  const afkIdx = battle.activePlayer;
  const strikes = readAfkStrikes(battle);
  const nextStrikes = strikes[afkIdx] + 1;
  const forfeitLimit = Math.max(1, Math.trunc(options.strikesToForfeit));
  const withStrikes = (state: BattleState): BattleState => {
    const counters: [number, number] = [...strikes];
    counters[afkIdx] = nextStrikes;
    return { ...state, afkStrikes: counters };
  };

  if (nextStrikes >= forfeitLimit) {
    const applied = applyBattleAction(battle, afkIdx, { type: "forfeit" });
    if (!applied.ok) return { ok: false, error: applied.error };
    const state = withStrikes({ ...applied.state, winReason: "timeout" });
    return { ok: true, state, afkIdx, strikes: nextStrikes, forfeited: true };
  }

  let state = battle;
  // Answer mandatory target prompts (a card can queue several) before ending the turn.
  for (let guard = 0; guard < 8 && state.pendingTarget; guard++) {
    const pending = state.pendingTarget;
    const valid = pending.validTargetIds;
    if (valid.length === 0) {
      state = { ...state, pendingTarget: null };
      continue;
    }
    const pick = valid[Math.min(valid.length - 1, Math.floor(rng() * valid.length))]!;
    const action: BattleAction = { type: "select_effect_target", targetInstanceId: pick };
    const applied = applyBattleAction(state, pending.player, action);
    if (!applied.ok) {
      // Unresolvable prompt: drop it so the AFK player can never block the room.
      state = { ...state, pendingTarget: null, pendingTargetQueue: [] };
      break;
    }
    state = applied.state;
    if (state.phase === "finished") {
      return {
        ok: true,
        state: withStrikes(state),
        afkIdx,
        strikes: nextStrikes,
        forfeited: false,
      };
    }
  }
  if (state.pendingTarget) state = { ...state, pendingTarget: null, pendingTargetQueue: [] };

  const ended = applyBattleAction(state, afkIdx, { type: "end_turn" });
  if (!ended.ok) return { ok: false, error: ended.error };
  return {
    ok: true,
    state: withStrikes(ended.state),
    afkIdx,
    strikes: nextStrikes,
    forfeited: false,
  };
}

/* -------------------------------------------------------------------------- */
/* Sliding-window rate limiter (best effort, per isolate)                      */
/* -------------------------------------------------------------------------- */

/** Records a hit for `key` and returns false when it exceeds `limit` hits within `windowMs`. */
export function takeRateLimitSlot(
  store: Map<string, number[]>,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): boolean {
  const recent = (store.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    store.set(key, recent);
    return false;
  }
  recent.push(now);
  store.set(key, recent);
  if (store.size > 2_000) {
    for (const [k, hits] of store) {
      if (hits.every((t) => now - t >= windowMs)) store.delete(k);
    }
  }
  return true;
}

/* -------------------------------------------------------------------------- */
/* Chat sanitisation                                                           */
/* -------------------------------------------------------------------------- */

export const CHAT_MAX_LENGTH = 320;

function isInvisibleOrControl(code: number): boolean {
  return (
    code < 0x20 ||
    (code >= 0x7f && code <= 0x9f) ||
    (code >= 0x200b && code <= 0x200f) ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2060 && code <= 0x2064) ||
    (code >= 0x2066 && code <= 0x2069) ||
    code === 0xfeff
  );
}

/** Strips control / invisible characters, collapses whitespace and caps the length. */
export function sanitizeChatMessage(raw: string): string {
  let out = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (code === 0x09 || code === 0x0a || code === 0x0d) {
      out += " ";
    } else if (!isInvisibleOrControl(code)) {
      out += ch;
    }
  }
  return out.replace(/\s+/g, " ").trim().slice(0, CHAT_MAX_LENGTH);
}

/* -------------------------------------------------------------------------- */
/* Solo match tokens                                                           */
/* -------------------------------------------------------------------------- */

export const SOLO_TOKEN_MAX_AGE_MS = 3 * 60 * 60 * 1000;
export const SOLO_MIN_WIN_MS = 40_000;
export const SOLO_LEDGER_PREFIX = "solo:";

export interface SoloTokenPayload {
  uid: string;
  level?: number;
  tier?: string;
  iat: number;
  nonce: string;
}

export type SoloTokenError =
  | "invalid_solo_token"
  | "solo_token_expired"
  | "solo_token_user_mismatch"
  | "match_too_short";

const SIGN_PREFIX = "cw-solo-v1.";

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function hmacKey(secret: string, usage: "sign" | "verify"): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

function signedMessage(body: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(`${SIGN_PREFIX}${body}`) as Uint8Array<ArrayBuffer>;
}

/** Creates `base64url(json).base64url(hmac)`; the nonce is generated here. */
export async function signSoloToken(
  input: { uid: string; level?: number; tier?: string; iat?: number; nonce?: string },
  secret: string,
): Promise<string> {
  const payload: SoloTokenPayload = {
    uid: input.uid,
    ...(typeof input.level === "number" ? { level: input.level } : {}),
    ...(typeof input.tier === "string" ? { tier: input.tier } : {}),
    iat: input.iat ?? Date.now(),
    nonce: input.nonce ?? crypto.randomUUID().replace(/-/g, ""),
  };
  const body = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await hmacKey(secret, "sign");
  const sig = await crypto.subtle.sign("HMAC", key, signedMessage(body));
  return `${body}.${toBase64Url(new Uint8Array(sig))}`;
}

/** Verifies signature (constant time), user binding and age. Does not enforce min duration. */
export async function verifySoloToken(
  token: string,
  secret: string,
  expected: { uid: string; now?: number; maxAgeMs?: number },
): Promise<{ ok: true; payload: SoloTokenPayload } | { ok: false; error: SoloTokenError }> {
  if (typeof token !== "string" || token.length > 1024) {
    return { ok: false, error: "invalid_solo_token" };
  }
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, error: "invalid_solo_token" };
  }
  const [body, sigText] = parts as [string, string];
  const sig = fromBase64Url(sigText);
  const raw = fromBase64Url(body);
  if (!sig || !raw) return { ok: false, error: "invalid_solo_token" };

  const key = await hmacKey(secret, "verify");
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    sig as Uint8Array<ArrayBuffer>,
    signedMessage(body),
  );
  if (!valid) return { ok: false, error: "invalid_solo_token" };

  let payload: SoloTokenPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(raw)) as SoloTokenPayload;
  } catch {
    return { ok: false, error: "invalid_solo_token" };
  }
  if (
    !payload ||
    typeof payload.uid !== "string" ||
    typeof payload.nonce !== "string" ||
    payload.nonce.length < 8 ||
    typeof payload.iat !== "number" ||
    !Number.isFinite(payload.iat) ||
    (payload.level === undefined && payload.tier === undefined)
  ) {
    return { ok: false, error: "invalid_solo_token" };
  }
  if (payload.uid !== expected.uid) return { ok: false, error: "solo_token_user_mismatch" };
  const now = expected.now ?? Date.now();
  const maxAge = expected.maxAgeMs ?? SOLO_TOKEN_MAX_AGE_MS;
  if (now - payload.iat > maxAge || payload.iat > now + 60_000) {
    return { ok: false, error: "solo_token_expired" };
  }
  return { ok: true, payload };
}

/** Wins faster than the minimum duration are rejected; losses are always allowed. */
export function checkSoloMinDuration(
  payload: Pick<SoloTokenPayload, "iat">,
  won: boolean,
  now: number = Date.now(),
  minWinMs: number = SOLO_MIN_WIN_MS,
): { ok: true } | { ok: false; error: "match_too_short" } {
  if (won && now - payload.iat < minWinMs) return { ok: false, error: "match_too_short" };
  return { ok: true };
}

/* -------------------------------------------------------------------------- */
/* Admin-only in-match test / cheat engine (never exposed to non-admins)       */
/* -------------------------------------------------------------------------- */

function firstFreeSlot(field: FieldUnit[], preferred?: number): 0 | 1 | 2 | 3 | 4 | null {
  const occupied = new Set(field.map((u) => u.slotIndex));
  if (
    typeof preferred === "number" &&
    preferred >= 0 &&
    preferred < 5 &&
    !occupied.has(preferred as 0 | 1 | 2 | 3 | 4)
  ) {
    return preferred as 0 | 1 | 2 | 3 | 4;
  }
  for (let i = 0; i < 5; i++) {
    if (!occupied.has(i as 0 | 1 | 2 | 3 | 4)) return i as 0 | 1 | 2 | 3 | 4;
  }
  return null;
}

function clampInt(raw: number, min: number, max: number): number {
  if (!Number.isFinite(raw)) return min;
  return Math.max(min, Math.min(max, Math.trunc(raw)));
}

/**
 * Applies an admin-only testing cheat inside a battle without mutating the source state.
 * Callers MUST enforce `roleAdmin === true` on the server before invoking this in PvP.
 */
export function applyAdminCheat(
  battle: BattleState,
  actorIdx: 0 | 1,
  cheat: AdminCheatCommand,
): { ok: true; state: BattleState } | { ok: false; error: string } {
  const next: BattleState = structuredClone(battle);
  const me = next.players[actorIdx];
  const oppIdx: 0 | 1 = actorIdx === 0 ? 1 : 0;
  const opp = next.players[oppIdx];

  const pushLog = (summary: string, cardId?: number) => {
    next.events.push({
      seq: next.nextEventSeq++,
      kind: "effect",
      actor: actorIdx,
      ...(cardId ? { cardId } : {}),
      summary: `[ADMIN TEST] ${summary}`,
    });
    if (next.events.length > 160) {
      next.events = next.events.slice(-160);
    }
  };

  switch (cheat.type) {
    case "gain_energy": {
      const amt = clampInt(cheat.amount, 1, 15);
      me.energy = Math.min(15, me.energy + amt);
      me.maxEnergy = Math.max(me.maxEnergy, me.energy);
      pushLog(`+${amt} Énergie (${me.energy}/${me.maxEnergy})`);
      break;
    }
    case "fill_energy": {
      me.energy = me.maxEnergy;
      pushLog(`Énergie restaurée (${me.energy}/${me.maxEnergy})`);
      break;
    }
    case "set_max_energy": {
      const target = clampInt(cheat.amount, 1, 15);
      me.maxEnergy = target;
      me.energy = Math.max(me.energy, target);
      pushLog(`Énergie max fixée à ${target}`);
      break;
    }
    case "add_bank": {
      const amt = clampInt(cheat.amount, 1, 20);
      me.bankEnergy = Math.min(20, me.bankEnergy + amt);
      pushLog(`+${amt} Banque d'Énergie (${me.bankEnergy})`);
      break;
    }
    case "unlock_bank": {
      me.bankUsed = false;
      pushLog("Banque d'Énergie réactivée");
      break;
    }
    case "add_symbol": {
      const amt = clampInt(cheat.amount, 1, 10);
      if (!["Blue", "Purple", "Green", "Yellow"].includes(cheat.symbol)) {
        return { ok: false, error: "invalid_symbol" };
      }
      me.symbols[cheat.symbol] = Math.min(20, me.symbols[cheat.symbol] + amt);
      pushLog(`+${amt} pastille ${cheat.symbol}`);
      break;
    }
    case "add_all_symbols": {
      const amt = clampInt(cheat.amount, 1, 10);
      for (const s of ["Blue", "Purple", "Green", "Yellow"] as const) {
        me.symbols[s] = Math.min(20, me.symbols[s] + amt);
      }
      pushLog(`+${amt} pastilles de chaque couleur`);
      break;
    }
    case "draw_cards": {
      const count = clampInt(cheat.amount, 1, 10);
      let drawn = 0;
      for (let i = 0; i < count; i++) {
        const top = me.deck.shift();
        if (top === undefined) break;
        me.hand.push(top);
        drawn++;
      }
      pushLog(`${drawn} carte(s) piochée(s)`);
      break;
    }
    case "add_card_hand": {
      const cid = Math.trunc(cheat.cardId);
      const card = CARD_BY_ID.get(cid);
      if (!card) return { ok: false, error: "unknown_card" };
      me.hand.push(cid);
      pushLog(`Carte ajoutée en main : ${card.name}`, cid);
      break;
    }
    case "add_card_sp": {
      const cid = Math.trunc(cheat.cardId);
      const card = CARD_BY_ID.get(cid);
      if (!card) return { ok: false, error: "unknown_card" };
      me.spDeck.push(cid);
      pushLog(`Carte ajoutée au deck SP : ${card.name}`, cid);
      break;
    }
    case "summon_card": {
      const cid = Math.trunc(cheat.cardId);
      const card = CARD_BY_ID.get(cid);
      if (!card || card.type === "Event") return { ok: false, error: "invalid_unit_card" };
      const slot = firstFreeSlot(me.field, cheat.slotIndex);
      if (slot === null) return { ok: false, error: "field_full" };
      const unit: FieldUnit = {
        instanceId: `adm_${next.nextInstanceSeq++}`,
        cardId: cid,
        owner: actorIdx,
        slotIndex: slot,
        attack: card.attack ?? 0,
        baseAttack: card.attack ?? 0,
        hp: Math.max(500, card.hp ?? 1000),
        maxHp: Math.max(500, card.hp ?? 1000),
        cost: card.cost,
        icon: card.icon,
        abilities: [...card.abilities],
        canAttack: true,
        attacksRemaining: card.abilities.includes("Rush") ? 2 : 1,
        shieldActive: card.abilities.includes("Negate Damage"),
        cannotAttackTurns: 0,
        cannotAttackLeaderTurns: 0,
        summonedTurn: next.turn,
      };
      me.field.push(unit);
      pushLog(`Invocation directe (col. #${slot + 1}) : ${card.name}`, cid);
      break;
    }
    case "heal_self": {
      const amt = clampInt(cheat.amount, 500, 99_999);
      me.hp = Math.min(99_999, me.hp + amt);
      me.maxHp = Math.max(me.maxHp, me.hp);
      pushLog(`+${amt} PV soi (${me.hp})`);
      break;
    }
    case "damage_self": {
      const amt = clampInt(cheat.amount, 500, 99_999);
      me.hp = Math.max(0, me.hp - amt);
      if (me.hp === 0) {
        next.phase = "finished";
        next.winner = oppIdx;
        next.winReason = "hp_zero";
      }
      pushLog(`-${amt} PV soi (${me.hp})`);
      break;
    }
    case "set_self_hp": {
      const hp = clampInt(cheat.amount, 500, 99_999);
      me.hp = hp;
      me.maxHp = Math.max(me.maxHp, hp);
      pushLog(`PV soi fixés à ${hp}`);
      break;
    }
    case "heal_opp": {
      const amt = clampInt(cheat.amount, 500, 99_999);
      opp.hp = Math.min(99_999, opp.hp + amt);
      opp.maxHp = Math.max(opp.maxHp, opp.hp);
      pushLog(`+${amt} PV adversaire (${opp.hp})`);
      break;
    }
    case "damage_opp": {
      const amt = clampInt(cheat.amount, 500, 99_999);
      opp.hp = Math.max(0, opp.hp - amt);
      if (opp.hp === 0) {
        next.phase = "finished";
        next.winner = actorIdx;
        next.winReason = "hp_zero";
      }
      pushLog(`-${amt} PV adversaire (${opp.hp})`);
      break;
    }
    case "set_opp_hp": {
      const hp = clampInt(cheat.amount, 500, 99_999);
      opp.hp = hp;
      opp.maxHp = Math.max(opp.maxHp, hp);
      pushLog(`PV adversaire fixés à ${hp}`);
      break;
    }
    case "ready_all_units": {
      for (const u of me.field) {
        u.canAttack = true;
        u.attacksRemaining = Math.max(1, u.attacksRemaining);
        u.cannotAttackTurns = 0;
        u.cannotAttackLeaderTurns = 0;
      }
      pushLog("Toutes les unités alliées prêtes à attaquer");
      break;
    }
    case "buff_all_allies": {
      const atk = clampInt(cheat.attack, 0, 50_000);
      const hp = clampInt(cheat.hp, 0, 50_000);
      for (const u of me.field) {
        u.attack += atk;
        u.hp += hp;
        u.maxHp += hp;
      }
      pushLog(`+${atk} ATQ / +${hp} PV à tous les alliés`);
      break;
    }
    case "shield_all_allies": {
      for (const u of me.field) u.shieldActive = true;
      pushLog("Bouclier activé sur tous les alliés");
      break;
    }
    case "clear_opp_field": {
      for (const u of opp.field) opp.graveyard.push(u.cardId);
      const removed = opp.field.length;
      opp.field = [];
      pushLog(`${removed} unité(s) adverse(s) détruite(s)`);
      break;
    }
    case "clear_pending_target": {
      next.pendingTarget = null;
      next.pendingTargetQueue = [];
      pushLog("Ciblage obligatoire effacé");
      break;
    }
    case "instant_win": {
      opp.hp = 0;
      next.phase = "finished";
      next.winner = actorIdx;
      next.winReason = "hp_zero";
      next.pendingTarget = null;
      next.pendingTargetQueue = [];
      pushLog("Victoire instantanée de test");
      break;
    }
    case "instant_lose": {
      me.hp = 0;
      next.phase = "finished";
      next.winner = oppIdx;
      next.winReason = "hp_zero";
      next.pendingTarget = null;
      next.pendingTargetQueue = [];
      pushLog("Défaite instantanée de test");
      break;
    }
    default:
      return { ok: false, error: "unknown_cheat" };
  }

  return { ok: true, state: next };
}
