// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { buildStarterGrant } from "../src/lib/card-warriors/catalog";
import { createBattleState } from "../src/lib/card-warriors/engine";
import {
  checkSoloMinDuration,
  readAfkStrikes,
  redactBattleForViewer,
  resetAfkStrikes,
  resolveAfkTurn,
  sanitizeChatMessage,
  signSoloToken,
  SOLO_MIN_WIN_MS,
  takeRateLimitSlot,
  verifySoloToken,
  viewerIndexFor,
} from "../src/lib/card-warriors/pvp-guard";

function makeSampleBattle() {
  const s = buildStarterGrant();
  return createBattleState({
    id: "TEST-ROOM",
    startingHp: 30000,
    p0: {
      userId: "u:host",
      username: "Host",
      avatar: null,
      mainCards: s.mainCards,
      spCards: s.spCards,
      sleeve: "0000",
    },
    p1: {
      userId: "u:guest",
      username: "Guest",
      avatar: null,
      mainCards: s.mainCards,
      spCards: s.spCards,
      sleeve: "0001",
    },
  });
}

describe("Card Warriors PvP anti-cheat guard", () => {
  test("viewerIndexFor maps host, guest, and spectator", () => {
    expect(viewerIndexFor("h", "g", "h")).toBe(0);
    expect(viewerIndexFor("h", "g", "g")).toBe(1);
    expect(viewerIndexFor("h", "g", "other")).toBeNull();
    expect(viewerIndexFor("h", null, null)).toBeNull();
  });

  test("redactBattleForViewer hides opponent hand/SP and both deck orders without mutating source", () => {
    const b = makeSampleBattle();
    const p0HandSnapshot = [...b.players[0].hand];
    const p1HandSnapshot = [...b.players[1].hand];
    const p0DeckLen = b.players[0].deck.length;
    const p1DeckLen = b.players[1].deck.length;

    const viewHost = redactBattleForViewer(b, 0);
    expect(viewHost.players[0].hand).toEqual(p0HandSnapshot);
    expect(viewHost.players[0].spDeck.every((x) => x > 0)).toBe(true);
    expect(viewHost.players[0].deck).toEqual(Array.from({ length: p0DeckLen }, () => 0));
    expect(viewHost.players[1].hand).toEqual(
      Array.from({ length: p1HandSnapshot.length }, () => 0),
    );
    expect(viewHost.players[1].spDeck.every((x) => x === 0)).toBe(true);
    expect(viewHost.players[1].deck).toEqual(Array.from({ length: p1DeckLen }, () => 0));

    const viewSpec = redactBattleForViewer(b, null);
    expect(viewSpec.players[0].hand.every((x) => x === 0)).toBe(true);
    expect(viewSpec.players[1].hand.every((x) => x === 0)).toBe(true);

    // Source battle remains untouched
    expect(b.players[1].hand).toEqual(p1HandSnapshot);
    expect(b.players[0].deck.some((x) => x > 0)).toBe(true);
  });

  test("resolveAfkTurn increments strikes, ends turn, resets on action, and forfeits at limit", () => {
    const b = makeSampleBattle();
    const active = b.activePlayer;
    const first = resolveAfkTurn(b, { strikesToForfeit: 2, rng: () => 0 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.forfeited).toBe(false);
    expect(first.afkIdx).toBe(active);
    expect(first.strikes).toBe(1);
    expect(first.state.activePlayer).toBe(active === 0 ? 1 : 0);
    expect(readAfkStrikes(first.state)[active]).toBe(1);

    const cleared = resetAfkStrikes(first.state, active);
    expect(readAfkStrikes(cleared)[active]).toBe(0);

    // Two strikes in a row triggers timeout forfeit
    const second = resolveAfkTurn(
      { ...first.state, activePlayer: active },
      { strikesToForfeit: 2 },
    );
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.forfeited).toBe(true);
    expect(second.state.phase).toBe("finished");
    expect(second.state.winReason).toBe("timeout");
    expect(second.state.winner).toBe(active === 0 ? 1 : 0);
  });

  test("takeRateLimitSlot enforces sliding window per key", () => {
    const store = new Map<string, number[]>();
    expect(takeRateLimitSlot(store, "r:u1", 2, 1000, 100)).toBe(true);
    expect(takeRateLimitSlot(store, "r:u1", 2, 1000, 200)).toBe(true);
    expect(takeRateLimitSlot(store, "r:u1", 2, 1000, 300)).toBe(false);
    // Different key unaffected
    expect(takeRateLimitSlot(store, "r:u2", 2, 1000, 300)).toBe(true);
    // Window slides past first hit
    expect(takeRateLimitSlot(store, "r:u1", 2, 1000, 1150)).toBe(true);
  });

  test("sanitizeChatMessage strips invisible/control characters and trims length", () => {
    expect(sanitizeChatMessage("  Bonjour\u200B\u0007   les\n\tguerriers  ")).toBe(
      "Bonjour les guerriers",
    );
    expect(sanitizeChatMessage("a".repeat(500)).length).toBe(320);
  });

  test("solo token signing, verification, tamper detection, user binding, expiry, and min duration", async () => {
    const secret = "test-secret-key-at-least-16-chars";
    const now = 1_700_000_000_000;
    const token = await signSoloToken({ uid: "u:p1", level: 3, iat: now - 50_000 }, secret);

    const ok = await verifySoloToken(token, secret, { uid: "u:p1", now });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.payload.level).toBe(3);
      expect(checkSoloMinDuration(ok.payload, true, now).ok).toBe(true);
    }

    const wrongUser = await verifySoloToken(token, secret, { uid: "u:p2", now });
    expect(wrongUser.ok).toBe(false);
    if (!wrongUser.ok) expect(wrongUser.error).toBe("solo_token_user_mismatch");

    const tampered = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;
    const badSig = await verifySoloToken(tampered, secret, { uid: "u:p1", now });
    expect(badSig.ok).toBe(false);

    const expired = await verifySoloToken(token, secret, {
      uid: "u:p1",
      now: now + 4 * 3_600_000,
    });
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.error).toBe("solo_token_expired");

    const fastToken = await signSoloToken({ uid: "u:p1", tier: "hard", iat: now - 5_000 }, secret);
    const fastCheck = await verifySoloToken(fastToken, secret, { uid: "u:p1", now });
    expect(fastCheck.ok).toBe(true);
    if (fastCheck.ok) {
      const tooShort = checkSoloMinDuration(fastCheck.payload, true, now, SOLO_MIN_WIN_MS);
      expect(tooShort.ok).toBe(false);
      expect(checkSoloMinDuration(fastCheck.payload, false, now, SOLO_MIN_WIN_MS).ok).toBe(true);
    }
  });
});
