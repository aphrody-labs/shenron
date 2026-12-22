// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { CARD_BY_ID } from "./catalog";
import { applyBattleAction, createBattleState } from "./engine";
import {
  creditMemberZeni,
  debitMemberZeni,
  ensureCardWarriorsSchema,
  ensureMemberProfile,
  getMemberDecks,
  getMemberInventory,
  lockUserCards,
  num,
  parseJson,
  resolveDiscordIdForUser,
  rowsOf,
  transferLockedCards,
  transferUnlockedCards,
  unlockUserCards,
  type CwActor,
} from "./db-core";
import type {
  BattleAction,
  BattleState,
  PvpRoomView,
  RoomChatMessage,
  WagerConfig,
  WagerMode,
} from "./types";

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < 8; i++) {
    if (i === 4) out += "-";
    out += ROOM_CODE_CHARS[bytes[i]! % ROOM_CODE_CHARS.length];
  }
  return out;
}

function sanitizeWager(raw: Partial<WagerConfig> | undefined): WagerConfig {
  const validModes: readonly WagerMode[] = [
    "none",
    "zeni",
    "staked_cards",
    "winner_choice",
    "combined",
  ];
  const mode: WagerMode = validModes.includes(raw?.mode as WagerMode)
    ? (raw!.mode as WagerMode)
    : "none";
  const zeniAmount =
    mode === "zeni" || mode === "combined"
      ? Math.max(0, Math.min(500_000, Math.trunc(Number(raw?.zeniAmount) || 0)))
      : 0;
  const cardCount =
    mode === "staked_cards" || mode === "combined"
      ? Math.max(0, Math.min(3, Math.trunc(Number(raw?.cardCount) || 1)))
      : 0;
  const allowWinnerChoice =
    mode === "winner_choice" || (mode === "combined" && Boolean(raw?.allowWinnerChoice));
  const startingHp: 15000 | 30000 = raw?.startingHp === 15000 ? 15000 : 30000;

  return {
    mode,
    zeniAmount,
    cardCount,
    allowWinnerChoice,
    startingHp,
  };
}

interface RawRoomRow {
  code: string;
  host_id: string;
  host_name: string;
  host_avatar: string | null;
  host_deck_id: string | null;
  host_deck_name: string | null;
  host_staked_cards: unknown;
  host_ready: boolean;
  host_accepted_wager: boolean;
  guest_id: string | null;
  guest_name: string | null;
  guest_avatar: string | null;
  guest_deck_id: string | null;
  guest_deck_name: string | null;
  guest_staked_cards: unknown;
  guest_ready: boolean;
  guest_accepted_wager: boolean;
  wager_config: unknown;
  status: PvpRoomView["status"];
  winner_id: string | null;
  loser_id: string | null;
  trophy_claimed_card_id: number | null;
  battle_state: unknown;
  updated_at: string | Date;
}

async function addSystemMessage(roomCode: string, body: string): Promise<void> {
  await db.execute(sql`
    INSERT INTO public.card_warriors_room_messages (id, room_code, sender_id, sender_name, sender_avatar, body, is_system)
    VALUES (${crypto.randomUUID()}, ${roomCode}, ${"system"}, ${"Shenron Arbitre"}, NULL, ${body}, TRUE)
  `);
}

export async function getRoomMessages(roomCode: string): Promise<RoomChatMessage[]> {
  const res = await db.execute(sql`
    SELECT id, room_code, sender_id, sender_name, sender_avatar, body, is_system, created_at
    FROM public.card_warriors_room_messages
    WHERE room_code = ${roomCode}
    ORDER BY created_at ASC
    LIMIT 120
  `);
  return rowsOf<{
    id: string;
    room_code: string;
    sender_id: string;
    sender_name: string;
    sender_avatar: string | null;
    body: string;
    is_system: boolean;
    created_at: string | Date;
  }>(res).map((r) => ({
    id: r.id,
    roomCode: r.room_code,
    senderId: r.sender_id,
    senderName: r.sender_name,
    senderAvatar: r.sender_avatar,
    body: r.body,
    isSystem: Boolean(r.is_system),
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

async function hydrateRoom(row: RawRoomRow): Promise<PvpRoomView> {
  const messages = await getRoomMessages(row.code);
  let loserEligibleTrophyCards: { cardId: number; quantity: number }[] = [];
  if (row.status === "trophy_pending" && row.loser_id) {
    const inv = await getMemberInventory(row.loser_id);
    loserEligibleTrophyCards = inv.cards
      .filter((c) => c.quantity - c.lockedQuantity > 0)
      .map((c) => ({ cardId: c.cardId, quantity: c.quantity - c.lockedQuantity }));
  }
  return {
    code: row.code,
    host: {
      userId: row.host_id,
      username: row.host_name,
      avatar: row.host_avatar,
      deckId: row.host_deck_id,
      deckName: row.host_deck_name,
      stakedCardIds: parseJson<number[]>(row.host_staked_cards, []),
      ready: Boolean(row.host_ready),
      acceptedWager: Boolean(row.host_accepted_wager),
    },
    guest: row.guest_id
      ? {
          userId: row.guest_id,
          username: row.guest_name ?? "Adversaire",
          avatar: row.guest_avatar,
          deckId: row.guest_deck_id,
          deckName: row.guest_deck_name,
          stakedCardIds: parseJson<number[]>(row.guest_staked_cards, []),
          ready: Boolean(row.guest_ready),
          acceptedWager: Boolean(row.guest_accepted_wager),
        }
      : null,
    wager: parseJson<WagerConfig>(row.wager_config, sanitizeWager(undefined)),
    status: row.status,
    winnerUserId: row.winner_id,
    loserUserId: row.loser_id,
    trophyClaimedCardId:
      row.trophy_claimed_card_id !== null ? num(row.trophy_claimed_card_id) : null,
    loserEligibleTrophyCards,
    battle: parseJson<BattleState | null>(row.battle_state, null),
    messages,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function listOpenPvpRooms(): Promise<
  {
    code: string;
    hostName: string;
    hostAvatar: string | null;
    wager: WagerConfig;
    status: string;
    createdAt: string;
  }[]
> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT code, host_name, host_avatar, wager_config, status, created_at
    FROM public.card_warriors_rooms
    WHERE status = 'waiting' AND guest_id IS NULL
      AND updated_at >= NOW() - INTERVAL '6 hours'
    ORDER BY created_at DESC
    LIMIT 30
  `);
  return rowsOf<{
    code: string;
    host_name: string;
    host_avatar: string | null;
    wager_config: unknown;
    status: string;
    created_at: string | Date;
  }>(res).map((r) => ({
    code: r.code,
    hostName: r.host_name,
    hostAvatar: r.host_avatar,
    wager: parseJson<WagerConfig>(r.wager_config, sanitizeWager(undefined)),
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function getPvpRoom(code: string): Promise<PvpRoomView | null> {
  await ensureCardWarriorsSchema();
  const clean = code.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT * FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const row = rowsOf<RawRoomRow>(res)[0];
  if (!row) return null;
  return hydrateRoom(row);
}

export async function createPvpRoom(params: {
  actor: CwActor;
  wager?: Partial<WagerConfig>;
  deckId?: string;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const decks = await getMemberDecks(params.actor.userId);
  const selectedDeck =
    decks.find((d) => d.id === params.deckId) ?? decks.find((d) => d.isActive) ?? decks[0];
  if (!selectedDeck) return { ok: false, error: "no_valid_deck" };

  const code = generateRoomCode();
  const wager = sanitizeWager(params.wager);

  await db.execute(sql`
    INSERT INTO public.card_warriors_rooms (
      code, host_id, host_name, host_avatar, host_deck_id, host_deck_name,
      wager_config, status
    )
    VALUES (
      ${code}, ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
      ${selectedDeck.id}, ${selectedDeck.name}, ${JSON.stringify(wager)}::jsonb, ${"waiting"}
    )
  `);
  await addSystemMessage(code, `${params.actor.username} a créé le salon (${code}).`);
  const room = await getPvpRoom(code);
  return { ok: true, room: room! };
}

export async function joinPvpRoom(params: {
  actor: CwActor;
  code: string;
  deckId?: string;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT * FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const row = rowsOf<RawRoomRow>(res)[0];
  if (!row) return { ok: false, error: "room_not_found" };
  if (row.host_id === params.actor.userId || row.guest_id === params.actor.userId) {
    return { ok: true, room: await hydrateRoom(row) };
  }
  if (row.status !== "waiting" || row.guest_id) {
    return { ok: false, error: "room_full" };
  }

  const decks = await getMemberDecks(params.actor.userId);
  const selectedDeck =
    decks.find((d) => d.id === params.deckId) ?? decks.find((d) => d.isActive) ?? decks[0];
  if (!selectedDeck) return { ok: false, error: "no_valid_deck" };

  await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET guest_id = ${params.actor.userId},
        guest_name = ${params.actor.username},
        guest_avatar = ${params.actor.avatar},
        guest_deck_id = ${selectedDeck.id},
        guest_deck_name = ${selectedDeck.name},
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${clean} AND guest_id IS NULL AND status = 'waiting'
  `);
  await addSystemMessage(clean, `${params.actor.username} a rejoint le duel !`);
  const updated = await getPvpRoom(clean);
  return { ok: true, room: updated! };
}

/** Update participant's deck, staked cards, wager acceptance & ready status; launches match when both ready! */
export async function updatePvpRoomSetup(params: {
  actor: CwActor;
  code: string;
  deckId?: string;
  stakedCardIds?: number[];
  acceptedWager?: boolean;
  ready?: boolean;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT * FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const row = rowsOf<RawRoomRow>(res)[0];
  if (!row) return { ok: false, error: "room_not_found" };
  if (row.status !== "waiting") return { ok: false, error: "room_already_started" };

  const isHost = row.host_id === params.actor.userId;
  const isGuest = row.guest_id === params.actor.userId;
  if (!isHost && !isGuest) return { ok: false, error: "not_in_room" };

  const wager = parseJson<WagerConfig>(row.wager_config, sanitizeWager(undefined));
  const decks = await getMemberDecks(params.actor.userId);
  let nextDeckId = isHost ? row.host_deck_id : row.guest_deck_id;
  let nextDeckName = isHost ? row.host_deck_name : row.guest_deck_name;
  if (params.deckId) {
    const found = decks.find((d) => d.id === params.deckId);
    if (!found) return { ok: false, error: "invalid_deck" };
    nextDeckId = found.id;
    nextDeckName = found.name;
  }

  let nextStaked = parseJson<number[]>(isHost ? row.host_staked_cards : row.guest_staked_cards, []);
  if (Array.isArray(params.stakedCardIds)) {
    const cleaned = params.stakedCardIds
      .map((id) => Math.trunc(Number(id)))
      .filter((id) => CARD_BY_ID.has(id))
      .slice(0, wager.cardCount);
    // Verify member owns enough unlocked copies
    const inv = await getMemberInventory(params.actor.userId);
    const avail = new Map<number, number>(
      inv.cards.map((c) => [c.cardId, Math.max(0, c.quantity - c.lockedQuantity)]),
    );
    const needed = new Map<number, number>();
    for (const cid of cleaned) needed.set(cid, (needed.get(cid) ?? 0) + 1);
    for (const [cid, count] of needed.entries()) {
      if ((avail.get(cid) ?? 0) < count) {
        return { ok: false, error: "insufficient_staked_cards" };
      }
    }
    nextStaked = cleaned;
  }

  const nextAccepted =
    typeof params.acceptedWager === "boolean"
      ? params.acceptedWager
      : isHost
        ? Boolean(row.host_accepted_wager)
        : Boolean(row.guest_accepted_wager);
  const nextReady =
    typeof params.ready === "boolean"
      ? params.ready
      : isHost
        ? Boolean(row.host_ready)
        : Boolean(row.guest_ready);

  if (nextReady) {
    if (wager.mode !== "none" && !nextAccepted) {
      return { ok: false, error: "must_accept_wager" };
    }
    if (wager.cardCount > 0 && nextStaked.length !== wager.cardCount) {
      return { ok: false, error: "must_select_staked_cards" };
    }
  }

  if (isHost) {
    await db.execute(sql`
      UPDATE public.card_warriors_rooms
      SET host_deck_id = ${nextDeckId},
          host_deck_name = ${nextDeckName},
          host_staked_cards = ${JSON.stringify(nextStaked)}::jsonb,
          host_accepted_wager = ${nextAccepted},
          host_ready = ${nextReady},
          updated_at = CURRENT_TIMESTAMP
      WHERE code = ${clean}
    `);
  } else {
    await db.execute(sql`
      UPDATE public.card_warriors_rooms
      SET guest_deck_id = ${nextDeckId},
          guest_deck_name = ${nextDeckName},
          guest_staked_cards = ${JSON.stringify(nextStaked)}::jsonb,
          guest_accepted_wager = ${nextAccepted},
          guest_ready = ${nextReady},
          updated_at = CURRENT_TIMESTAMP
      WHERE code = ${clean}
    `);
  }

  // Check if both players are now ready -> lock escrow & start match!
  const refreshedRes = await db.execute(sql`
    SELECT * FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const refreshed = rowsOf<RawRoomRow>(refreshedRes)[0]!;

  if (
    refreshed.guest_id &&
    refreshed.host_ready &&
    refreshed.guest_ready &&
    refreshed.status === "waiting"
  ) {
    const startRes = await launchPvpMatch(refreshed, wager);
    if (!startRes.ok) {
      // Unready both so they can fix insufficient Zeni/cards
      await db.execute(sql`
        UPDATE public.card_warriors_rooms
        SET host_ready = FALSE, guest_ready = FALSE, updated_at = CURRENT_TIMESTAMP
        WHERE code = ${clean}
      `);
      return { ok: false, error: startRes.error };
    }
  }

  const finalRoom = await getPvpRoom(clean);
  return { ok: true, room: finalRoom! };
}

async function launchPvpMatch(
  room: RawRoomRow,
  wager: WagerConfig,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const hostId = room.host_id;
  const guestId = room.guest_id!;
  const hostDecks = await getMemberDecks(hostId);
  const guestDecks = await getMemberDecks(guestId);
  const hostDeck = hostDecks.find((d) => d.id === room.host_deck_id) ?? hostDecks[0];
  const guestDeck = guestDecks.find((d) => d.id === room.guest_deck_id) ?? guestDecks[0];
  if (!hostDeck || !guestDeck) return { ok: false, error: "missing_deck" };

  const hostStaked = parseJson<number[]>(room.host_staked_cards, []);
  const guestStaked = parseJson<number[]>(room.guest_staked_cards, []);

  // Escrow Zeni + Staked Cards
  const lockedHostCards: number[] = [];
  const lockedGuestCards: number[] = [];
  let hostDebited = false;
  let guestDebited = false;
  const hostDiscord = await resolveDiscordIdForUser(hostId);
  const guestDiscord = await resolveDiscordIdForUser(guestId);

  const rollbackEscrow = async () => {
    for (const cid of lockedHostCards) await unlockUserCards(hostId, cid, 1);
    for (const cid of lockedGuestCards) await unlockUserCards(guestId, cid, 1);
    if (hostDebited)
      await creditMemberZeni(hostId, hostDiscord, wager.zeniAmount, `pvp-revert:${room.code}`);
    if (guestDebited)
      await creditMemberZeni(guestId, guestDiscord, wager.zeniAmount, `pvp-revert:${room.code}`);
  };

  if (wager.zeniAmount > 0) {
    const d0 = await debitMemberZeni(
      hostId,
      hostDiscord,
      wager.zeniAmount,
      `pvp-wager:${room.code}`,
    );
    if (!d0.ok) {
      await rollbackEscrow();
      return { ok: false, error: "host_insufficient_zeni" };
    }
    hostDebited = true;
    const d1 = await debitMemberZeni(
      guestId,
      guestDiscord,
      wager.zeniAmount,
      `pvp-wager:${room.code}`,
    );
    if (!d1.ok) {
      await rollbackEscrow();
      return { ok: false, error: "guest_insufficient_zeni" };
    }
    guestDebited = true;
  }

  for (const cid of hostStaked) {
    const ok = await lockUserCards(hostId, cid, 1);
    if (!ok) {
      await rollbackEscrow();
      return { ok: false, error: "host_insufficient_cards" };
    }
    lockedHostCards.push(cid);
  }
  for (const cid of guestStaked) {
    const ok = await lockUserCards(guestId, cid, 1);
    if (!ok) {
      await rollbackEscrow();
      return { ok: false, error: "guest_insufficient_cards" };
    }
    lockedGuestCards.push(cid);
  }

  const battle = createBattleState({
    id: room.code,
    startingHp: wager.startingHp,
    p0: {
      userId: hostId,
      username: room.host_name,
      avatar: room.host_avatar,
      mainCards: hostDeck.mainCards,
      spCards: hostDeck.spCards,
      sleeve: hostDeck.sleeve,
    },
    p1: {
      userId: guestId,
      username: room.guest_name ?? "Adversaire",
      avatar: room.guest_avatar,
      mainCards: guestDeck.mainCards,
      spCards: guestDeck.spCards,
      sleeve: guestDeck.sleeve,
    },
  });

  await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET status = 'playing',
        battle_state = ${JSON.stringify(battle)}::jsonb,
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${room.code}
  `);
  await addSystemMessage(room.code, "Le combat commence ! Que le meilleur guerrier l'emporte !");
  return { ok: true };
}

export async function performPvpBattleAction(params: {
  actor: CwActor;
  code: string;
  action: BattleAction;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT * FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const row = rowsOf<RawRoomRow>(res)[0];
  if (!row) return { ok: false, error: "room_not_found" };
  if (row.status !== "playing") return { ok: false, error: "match_not_active" };

  const actorIdx: 0 | 1 | null =
    row.host_id === params.actor.userId ? 0 : row.guest_id === params.actor.userId ? 1 : null;
  if (actorIdx === null) return { ok: false, error: "not_in_room" };

  const currentBattle = parseJson<BattleState | null>(row.battle_state, null);
  if (!currentBattle) return { ok: false, error: "missing_battle_state" };

  const applied = applyBattleAction(currentBattle, actorIdx, params.action);
  if (!applied.ok) return { ok: false, error: applied.error };

  const nextBattle = applied.state;
  if (nextBattle.phase !== "finished" || nextBattle.winner === null) {
    await db.execute(sql`
      UPDATE public.card_warriors_rooms
      SET battle_state = ${JSON.stringify(nextBattle)}::jsonb,
          updated_at = CURRENT_TIMESTAMP
      WHERE code = ${clean}
    `);
    return { ok: true, room: (await getPvpRoom(clean))! };
  }

  // Match finished! Settle rank, XP, Zeni wager, and staked cards
  const winnerIdx = nextBattle.winner;
  const loserIdx: 0 | 1 = winnerIdx === 0 ? 1 : 0;
  const winnerId = winnerIdx === 0 ? row.host_id : row.guest_id!;
  const loserId = loserIdx === 0 ? row.host_id : row.guest_id!;
  const wager = parseJson<WagerConfig>(row.wager_config, sanitizeWager(undefined));

  const winnerDiscord = await resolveDiscordIdForUser(winnerId);
  const baseVictoryZeni = 80;
  const totalZeniAward = baseVictoryZeni + wager.zeniAmount * 2;
  await creditMemberZeni(winnerId, winnerDiscord, totalZeniAward, `pvp-win:${clean}`);

  // Settle staked cards
  const hostStaked = parseJson<number[]>(row.host_staked_cards, []);
  const guestStaked = parseJson<number[]>(row.guest_staked_cards, []);
  const winnerStaked = winnerIdx === 0 ? hostStaked : guestStaked;
  const loserStaked = loserIdx === 0 ? hostStaked : guestStaked;

  for (const cid of winnerStaked) {
    await unlockUserCards(winnerId, cid, 1);
  }
  for (const cid of loserStaked) {
    await transferLockedCards(loserId, winnerId, cid, 1);
  }

  // Update profiles (wins/losses/XP/rank)
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET wins = wins + 1,
        rank_points = rank_points + 35,
        battle_xp = battle_xp + 120,
        battle_level = GREATEST(1, 1 + FLOOR((battle_xp + 120) / 200)::int),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${winnerId}
  `);
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET losses = losses + 1,
        rank_points = GREATEST(100, rank_points - 20),
        battle_xp = battle_xp + 35,
        battle_level = GREATEST(1, 1 + FLOOR((battle_xp + 35) / 200)::int),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${loserId}
  `);

  const needsWinnerChoice = wager.allowWinnerChoice;
  const nextStatus: PvpRoomView["status"] = needsWinnerChoice ? "trophy_pending" : "finished";

  await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET status = ${nextStatus},
        winner_id = ${winnerId},
        loser_id = ${loserId},
        battle_state = ${JSON.stringify(nextBattle)}::jsonb,
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${clean}
  `);
  const winnerName = nextBattle.players[winnerIdx].username;
  await addSystemMessage(
    clean,
    needsWinnerChoice
      ? `Victoire de ${winnerName} ! Le vainqueur peut maintenant choisir sa carte trophée dans la collection du perdant.`
      : `Victoire de ${winnerName} ! (+${totalZeniAward} Zénis)`,
  );

  return { ok: true, room: (await getPvpRoom(clean))! };
}

/** Winner claims 1 card of their choice from the loser's collection in `winner_choice` / `combined` mode. */
export async function claimWinnerChoiceTrophy(params: {
  actor: CwActor;
  code: string;
  cardId: number;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT * FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const row = rowsOf<RawRoomRow>(res)[0];
  if (!row || row.status !== "trophy_pending") return { ok: false, error: "no_trophy_pending" };
  if (row.winner_id !== params.actor.userId || !row.loser_id) {
    return { ok: false, error: "not_winner" };
  }
  const cid = Math.trunc(params.cardId);
  if (!CARD_BY_ID.has(cid)) return { ok: false, error: "invalid_card" };

  const moved = await transferUnlockedCards(row.loser_id, row.winner_id, cid, 1);
  if (!moved) return { ok: false, error: "loser_does_not_own_card" };

  await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET status = 'finished',
        trophy_claimed_card_id = ${cid},
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${clean}
  `);
  const card = CARD_BY_ID.get(cid);
  await addSystemMessage(
    clean,
    `${params.actor.username} a récupéré la carte trophée : ${card?.name ?? `#${cid}`}.`,
  );
  return { ok: true, room: (await getPvpRoom(clean))! };
}

export async function postRoomChatMessage(params: {
  actor: CwActor;
  code: string;
  body: string;
}): Promise<{ ok: true; message: RoomChatMessage } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT host_id, guest_id FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const row = rowsOf<{ host_id: string; guest_id: string | null }>(res)[0];
  if (!row) return { ok: false, error: "room_not_found" };
  if (row.host_id !== params.actor.userId && row.guest_id !== params.actor.userId) {
    return { ok: false, error: "not_in_room" };
  }

  const trimmed = params.body.trim().slice(0, 320);
  if (!trimmed) return { ok: false, error: "empty_message" };

  const id = crypto.randomUUID();
  await db.execute(sql`
    INSERT INTO public.card_warriors_room_messages (
      id, room_code, sender_id, sender_name, sender_avatar, body, is_system
    )
    VALUES (
      ${id}, ${clean}, ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
      ${trimmed}, FALSE
    )
  `);
  await db.execute(sql`
    UPDATE public.card_warriors_rooms SET updated_at = CURRENT_TIMESTAMP WHERE code = ${clean}
  `);

  return {
    ok: true,
    message: {
      id,
      roomCode: clean,
      senderId: params.actor.userId,
      senderName: params.actor.username,
      senderAvatar: params.actor.avatar,
      body: trimmed,
      isSystem: false,
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Reports an abusive/toxic opponent inside a PvP room directly into `public.site_reports`
 * with full room code, reported user info, and recent chat transcript snapshot.
 */
export async function reportPvpOpponent(params: {
  actor: CwActor;
  code: string;
  reason: string;
  details: string;
  reportedMessageId?: string;
}): Promise<{ ok: true; reportId: string } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const room = await getPvpRoom(clean);
  if (!room) return { ok: false, error: "room_not_found" };

  const isHost = room.host.userId === params.actor.userId;
  const isGuest = room.guest?.userId === params.actor.userId;
  if (!isHost && !isGuest) return { ok: false, error: "not_in_room" };

  const target = isHost ? room.guest : room.host;
  const recentTranscript = room.messages
    .slice(-12)
    .map((m) => `[${m.senderName}] ${m.body}`)
    .join("\n");

  const reportId = crypto.randomUUID();
  const fullMessage = [
    `[Card Warriors PvP Report]`,
    `Salon: ${clean}`,
    `Joueur signalé: ${target?.username ?? "Inconnu"} (${target?.userId ?? "n/a"})`,
    `Motif: ${params.reason.trim().slice(0, 80)}`,
    params.reportedMessageId ? `Message ciblé: ${params.reportedMessageId}` : null,
    `Détails: ${params.details.trim().slice(0, 500) || "(aucun détail supplémentaire)"}`,
    `--- Extrait du chat ---`,
    recentTranscript || "(chat vide)",
  ]
    .filter(Boolean)
    .join("\n");

  await db.execute(sql`
    INSERT INTO public.site_reports (
      id, "userId", "discordId", username, path, "pageTitle", category, message, status, visible
    )
    VALUES (
      ${reportId},
      ${params.actor.userId},
      ${params.actor.discordId},
      ${params.actor.username},
      ${`/card-warriors?invite=${clean}`},
      ${"Dragon Ball Card Warriors — Signalement PvP"},
      ${"autre"},
      ${fullMessage},
      ${"open"},
      TRUE
    )
  `);

  return { ok: true, reportId };
}

/** Records a Solo vs AI match outcome and awards Zeni + Battle XP to the member. */
export async function recordSoloMatchResult(params: {
  actor: CwActor;
  difficulty: "easy" | "normal" | "hard";
  won: boolean;
}): Promise<{ ok: true; zeniReward: number; xpReward: number; newBalance: number }> {
  await ensureMemberProfile(params.actor);
  const rewards = {
    easy: { winZeni: 45, lossZeni: 10, winXp: 50, lossXp: 15 },
    normal: { winZeni: 85, lossZeni: 20, winXp: 90, lossXp: 25 },
    hard: { winZeni: 150, lossZeni: 35, winXp: 160, lossXp: 40 },
  }[params.difficulty];

  const zeniReward = params.won ? rewards.winZeni : rewards.lossZeni;
  const xpReward = params.won ? rewards.winXp : rewards.lossXp;

  const newBalance = await creditMemberZeni(
    params.actor.userId,
    params.actor.discordId,
    zeniReward,
    `solo-${params.difficulty}-${params.won ? "win" : "loss"}`,
  );

  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET wins = wins + ${params.won ? 1 : 0},
        losses = losses + ${params.won ? 0 : 1},
        battle_xp = battle_xp + ${xpReward},
        battle_level = GREATEST(1, 1 + FLOOR((battle_xp + ${xpReward}) / 200)::int),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${params.actor.userId}
  `);

  return { ok: true, zeniReward, xpReward, newBalance };
}
