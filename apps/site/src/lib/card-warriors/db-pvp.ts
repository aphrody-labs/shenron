// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { CARD_BY_ID, deckHasExclusiveCards, validateDeck } from "./catalog";
import {
  computeProfileLevelLeaderHpBonus,
  computePvpPointDeltas,
  getCampaignLevel,
  getTrainingTier,
} from "./campaign";
import { syncCustomCardsIntoCatalog } from "./db-extras";
import { getGameSettings } from "./db-settings";
import { getActiveFlashEvent } from "./game-settings";
import { applyBattleAction, createBattleState } from "./engine";
import {
  applyAdminCheat,
  readAfkStrikes,
  redactBattleForViewer,
  resetAfkStrikes,
  resolveAfkTurn,
  sanitizeChatMessage,
  SOLO_LEDGER_PREFIX,
  takeRateLimitSlot,
  viewerIndexFor,
} from "./pvp-guard";
import {
  awardMemberSiteXp,
  creditMemberZeni,
  debitMemberZeni,
  ensureCardWarriorsSchema,
  ensureMemberProfile,
  getMemberDecks,
  getMemberInventory,
  getMemberSiteLevel,
  isUserIdAdmin,
  lockUserCards,
  num,
  parseJson,
  recordMatchHistoryEntry,
  resolveDiscordIdForUser,
  rowsOf,
  saveActiveSoloMatch,
  transferLockedCards,
  transferUnlockedCards,
  unlockUserCards,
  type CwActor,
} from "./db-core";
import { awardSeasonPassXp, dealWorldBossDamage } from "./db-pass";
import type {
  AdminCheatCommand,
  ArenaHazardId,
  BattleAction,
  BattleEvent,
  BattleState,
  MatchmakingStatus,
  PvpMatchMode,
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

  const validHps: readonly (10000 | 15000 | 20000 | 30000 | 50000)[] = [
    10000, 15000, 20000, 30000, 50000,
  ];
  const startingHp: WagerConfig["startingHp"] = validHps.includes(
    Number(raw?.startingHp) as WagerConfig["startingHp"],
  )
    ? (Number(raw?.startingHp) as WagerConfig["startingHp"])
    : 30000;

  const validEnergies: readonly (1 | 2 | 3 | 5)[] = [1, 2, 3, 5];
  const startingEnergy: 1 | 2 | 3 | 5 = validEnergies.includes(
    Number(raw?.startingEnergy) as 1 | 2 | 3 | 5,
  )
    ? (Number(raw?.startingEnergy) as 1 | 2 | 3 | 5)
    : 1;

  const validTimers: readonly (20 | 30 | 45 | 60 | 90 | 120)[] = [20, 30, 45, 60, 90, 120];
  const turnSeconds = validTimers.includes(Number(raw?.turnSeconds) as 20 | 30 | 45 | 60 | 90 | 120)
    ? (Number(raw?.turnSeconds) as 20 | 30 | 45 | 60 | 90 | 120)
    : undefined;

  const drawPerTurn: 1 | 2 = Number(raw?.drawPerTurn) === 2 ? 2 : 1;
  const validRarityCaps: readonly (0 | 2 | 3 | 4)[] = [0, 2, 3, 4];
  const maxRarity: 0 | 2 | 3 | 4 = validRarityCaps.includes(Number(raw?.maxRarity) as 0 | 2 | 3 | 4)
    ? (Number(raw?.maxRarity) as 0 | 2 | 3 | 4)
    : 0;
  const banSpDeck = Boolean(raw?.banSpDeck);
  const banEvents = Boolean(raw?.banEvents);
  const banPerks = Boolean(raw?.banPerks);
  const isPrivate = Boolean(raw?.isPrivate);
  const allowExclusiveCards = Boolean(raw?.allowExclusiveCards);
  const bestOf: 1 | 3 = Number(raw?.bestOf) === 3 ? 3 : 1;
  const validHazards: readonly ArenaHazardId[] = [
    "none",
    "time_chamber",
    "namek_eruption",
    "gravity_100x",
    "sacred_regen",
  ];
  const arenaHazard: ArenaHazardId = validHazards.includes(raw?.arenaHazard as ArenaHazardId)
    ? (raw!.arenaHazard as ArenaHazardId)
    : "none";

  return {
    mode,
    zeniAmount,
    cardCount,
    allowWinnerChoice,
    startingHp,
    startingEnergy,
    turnSeconds,
    drawPerTurn,
    maxRarity,
    arenaHazard,
    banSpDeck,
    banEvents,
    banPerks,
    isPrivate,
    allowExclusiveCards,
    bestOf,
  };
}

function checkDeckAgainstRoomRules(
  mainCards: number[],
  spCards: number[],
  wager: WagerConfig,
): string | null {
  if (!wager.allowExclusiveCards && deckHasExclusiveCards(mainCards, spCards)) {
    return "exclusive_cards_not_allowed";
  }
  if (wager.banEvents && mainCards.some((id) => CARD_BY_ID.get(id)?.type === "Event")) {
    return "events_banned_in_room";
  }
  if (wager.maxRarity && wager.maxRarity > 0) {
    const checkIds = wager.banSpDeck ? mainCards : [...mainCards, ...spCards];
    if (checkIds.some((id) => (CARD_BY_ID.get(id)?.rarity ?? 0) > wager.maxRarity!)) {
      return "rarity_cap_exceeded";
    }
  }
  return null;
}

interface RawRoomRow {
  code: string;
  match_mode: string | null;
  prep_deadline_at: string | Date | null;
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
  turn_deadline_at: string | Date | null;
  host_last_seen_at: string | Date | null;
  guest_last_seen_at: string | Date | null;
  action_seq: number | null;
  updated_at: string | Date;
}

/** Best-effort per-isolate limiter for battle actions (12 actions per 2 s per user per room). */
const ACTION_RATE_STORE = new Map<string, number[]>();
const ACTION_RATE_LIMIT = 12;
const ACTION_RATE_WINDOW_MS = 2_000;
const CHAT_RATE_LIMIT = 5;
const CHAT_RATE_WINDOW_SECONDS = 10;
/** A heartbeat older than this (capped by the forfeit delay) is surfaced as "disconnected" in the UI. */
const DISCONNECT_WARN_SECONDS = 12;
const PREP_COUNTDOWN_SECONDS = 30;
// Keep queued tickets alive continuously for 15 minutes so background tab throttling or
// momentary network blips never silently drop a player out of matchmaking.
const MM_QUEUE_ACTIVE_SECONDS = 900;
const MM_QUEUE_STALE_SECONDS = 900;

function sanitizeMatchMode(raw: unknown): PvpMatchMode {
  if (raw === "ranked" || raw === "casual") return raw;
  return "private";
}

async function addSystemMessage(roomCode: string, body: string): Promise<void> {
  await db.execute(sql`
    INSERT INTO public.card_warriors_room_messages (id, room_code, sender_id, sender_name, sender_avatar, body, is_system)
    VALUES (${crypto.randomUUID()}, ${roomCode}, ${"system"}, ${"Shenron Arbitre"}, NULL, ${body}, TRUE)
  `);
}

export async function getRoomMessages(roomCode: string): Promise<RoomChatMessage[]> {
  const res = await db.execute(sql`
    SELECT id, room_code, sender_id, sender_name, sender_avatar, body, is_system, created_at,
           clock_timestamp() AS _fresh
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

async function hydrateRoom(row: RawRoomRow, viewerUserId?: string | null): Promise<PvpRoomView> {
  const settings = await getGameSettings();
  const messages = await getRoomMessages(row.code);
  let loserEligibleTrophyCards: { cardId: number; quantity: number }[] = [];
  const viewerIsParticipant =
    Boolean(viewerUserId) && (viewerUserId === row.host_id || viewerUserId === row.guest_id);
  if (row.status === "trophy_pending" && row.loser_id && viewerIsParticipant) {
    const inv = await getMemberInventory(row.loser_id);
    loserEligibleTrophyCards = inv.cards
      .filter((c) => c.quantity - c.lockedQuantity > 0)
      .map((c) => ({ cardId: c.cardId, quantity: c.quantity - c.lockedQuantity }));
  }
  const rawBattle = parseJson<BattleState | null>(row.battle_state, null);
  // Hidden information: every outgoing view is redacted for its viewer (never persisted).
  const battle = rawBattle
    ? redactBattleForViewer(rawBattle, viewerIndexFor(row.host_id, row.guest_id, viewerUserId))
    : null;
  const afkStrikes = rawBattle ? readAfkStrikes(rawBattle) : ([0, 0] as [number, number]);
  const now = Date.now();
  const turnDeadlineMs = row.turn_deadline_at ? new Date(row.turn_deadline_at).getTime() : null;
  const hostSeenMs = row.host_last_seen_at ? new Date(row.host_last_seen_at).getTime() : now;
  const guestSeenMs = row.guest_last_seen_at ? new Date(row.guest_last_seen_at).getTime() : now;
  const activeSeenMs = rawBattle?.activePlayer === 0 ? hostSeenMs : guestSeenMs;
  const disconnectMs = settings.battle.disconnectSeconds * 1000;
  const warnMs = Math.min(DISCONNECT_WARN_SECONDS, settings.battle.disconnectSeconds) * 1000;
  const playing = row.status === "playing";
  const turnExpired = Boolean(playing && turnDeadlineMs && now > turnDeadlineMs);
  const activeDisconnected = Boolean(
    playing && turnDeadlineMs && now - activeSeenMs > disconnectMs,
  );
  const timeoutClaimable = turnExpired || activeDisconnected;
  const ragequitDetected = Boolean(
    rawBattle?.winReason === "ragequit" || rawBattle?.winReason === "timeout",
  );
  const disconnected: [boolean, boolean] = [
    playing && now - hostSeenMs > warnMs,
    playing && Boolean(row.guest_id) && now - guestSeenMs > warnMs,
  ];

  const parsedWager = sanitizeWager(
    parseJson<WagerConfig>(row.wager_config, sanitizeWager(undefined)),
  );
  const effectiveTurnSeconds = parsedWager.turnSeconds ?? settings.battle.turnSeconds;
  return {
    code: row.code,
    matchMode: sanitizeMatchMode(row.match_mode),
    prepDeadlineAt: row.prep_deadline_at ? new Date(row.prep_deadline_at).toISOString() : null,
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
    wager: parsedWager,
    status: row.status,
    winnerUserId: row.winner_id,
    loserUserId: row.loser_id,
    trophyClaimedCardId:
      row.trophy_claimed_card_id !== null ? num(row.trophy_claimed_card_id) : null,
    loserEligibleTrophyCards,
    battle,
    messages,
    turnDeadlineAt: row.turn_deadline_at ? new Date(row.turn_deadline_at).toISOString() : null,
    actionSeq: num(row.action_seq, 0),
    timeoutClaimable,
    ragequitDetected,
    updatedAt: new Date(row.updated_at).toISOString(),
    serverNow: new Date(now).toISOString(),
    turnSeconds: effectiveTurnSeconds,
    afkStrikes,
    disconnected,
    disconnectSeconds: settings.battle.disconnectSeconds,
  };
}

/** Updates a participant's live heartbeat so anti-ragequit disconnect detection stays accurate. */
export async function touchRoomHeartbeat(code: string, userId: string): Promise<void> {
  await ensureCardWarriorsSchema();
  const clean = code.trim().toUpperCase();
  await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET host_last_seen_at = CASE WHEN host_id = ${userId} THEN CURRENT_TIMESTAMP ELSE host_last_seen_at END,
        guest_last_seen_at = CASE WHEN guest_id = ${userId} THEN CURRENT_TIMESTAMP ELSE guest_last_seen_at END
    WHERE code = ${clean} AND (host_id = ${userId} OR guest_id = ${userId})
  `);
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
    SELECT code, host_name, host_avatar, wager_config, status, created_at,
           clock_timestamp() AS _fresh
    FROM public.card_warriors_rooms
    WHERE status = 'waiting' AND guest_id IS NULL
      AND COALESCE((wager_config->>'isPrivate')::boolean, FALSE) = FALSE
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

async function loadRoomRow(code: string): Promise<RawRoomRow | null> {
  const res = await db.execute(sql`
    SELECT *, clock_timestamp() AS _fresh FROM public.card_warriors_rooms WHERE code = ${code} LIMIT 1
  `);
  return rowsOf<RawRoomRow>(res)[0] ?? null;
}

/**
 * Atomically claims a room transition (optimistic concurrency on action_seq). The turn deadline
 * is cleared so concurrent pollers cannot resolve or settle the same room twice.
 */
async function claimRoomTransition(code: string, seenSeq: number): Promise<boolean> {
  const res = await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET action_seq = action_seq + 1,
        turn_deadline_at = NULL,
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${code} AND action_seq = ${seenSeq} AND status = 'playing'
    RETURNING action_seq
  `);
  return rowsOf(res).length > 0;
}

/**
 * Server-authoritative turn timer. When the active player's deadline has expired the server
 * ends their turn (answering any mandatory target at random) and records an AFK strike; at the
 * strike limit they forfeit. A stale heartbeat on the active player settles as a disconnect.
 * Safe to call on every read: only one concurrent caller wins the seq-guarded transition.
 */
async function resolveExpiredTurn(row: RawRoomRow): Promise<RawRoomRow> {
  if (row.status !== "playing" || !row.turn_deadline_at) return row;
  const battle = parseJson<BattleState | null>(row.battle_state, null);
  if (!battle || battle.phase !== "main") return row;

  const settings = await getGameSettings();
  const now = Date.now();
  const seenSeq = num(row.action_seq, 0);
  const activeIdx = battle.activePlayer;
  const activeSeenRaw = activeIdx === 0 ? row.host_last_seen_at : row.guest_last_seen_at;
  const activeSeenMs = activeSeenRaw ? new Date(activeSeenRaw).getTime() : now;
  const disconnected = now - activeSeenMs > settings.battle.disconnectSeconds * 1000;
  const expired = now > new Date(row.turn_deadline_at).getTime();
  if (!disconnected && !expired) return row;

  if (disconnected) {
    if (!(await claimRoomTransition(row.code, seenSeq)))
      return (await loadRoomRow(row.code)) ?? row;
    const winnerIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
    const activeUserId = activeIdx === 0 ? row.host_id : row.guest_id!;
    const activeIsAdmin = await isUserIdAdmin(activeUserId);
    await settleFinishedPvpMatch({
      row,
      battle: {
        ...battle,
        phase: "finished",
        winner: winnerIdx,
        winReason: activeIsAdmin ? "timeout" : "ragequit",
        pendingTarget: null,
        pendingTargetQueue: [],
      },
      winnerIdx,
      isRagequit: !activeIsAdmin,
      loserIsAdmin: activeIsAdmin,
    });
    return (await loadRoomRow(row.code)) ?? row;
  }

  const resolved = resolveAfkTurn(battle, {
    strikesToForfeit: settings.battle.afkStrikesToForfeit,
  });
  if (!resolved.ok) return row;

  if (resolved.state.phase === "finished" && resolved.state.winner !== null) {
    if (!(await claimRoomTransition(row.code, seenSeq)))
      return (await loadRoomRow(row.code)) ?? row;
    const activeUserId = activeIdx === 0 ? row.host_id : row.guest_id!;
    const activeIsAdmin = await isUserIdAdmin(activeUserId);
    await settleFinishedPvpMatch({
      row,
      battle: resolved.state,
      winnerIdx: resolved.state.winner,
      isRagequit: resolved.forfeited && !activeIsAdmin,
      loserIsAdmin: activeIsAdmin,
    });
    return (await loadRoomRow(row.code)) ?? row;
  }

  const roomWager = sanitizeWager(
    parseJson<WagerConfig>(row.wager_config, sanitizeWager(undefined)),
  );
  const effectiveTurnSec = roomWager.turnSeconds ?? settings.battle.turnSeconds;
  const nextDeadline = new Date(now + effectiveTurnSec * 1000).toISOString();
  await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET battle_state = ${JSON.stringify(resolved.state)}::jsonb,
        turn_deadline_at = ${nextDeadline}::timestamp,
        action_seq = action_seq + 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${row.code} AND action_seq = ${seenSeq} AND status = 'playing'
  `);
  return (await loadRoomRow(row.code)) ?? row;
}

/**
 * Automatically launches a matched Ranked/Casual duel once the 30-second pre-match prep window
 * expires, so neither player can stall the lobby forever.
 */
async function autoLaunchExpiredPrep(row: RawRoomRow): Promise<RawRoomRow> {
  if (row.status !== "waiting" || !row.guest_id || !row.prep_deadline_at) return row;
  if (Date.now() < new Date(row.prep_deadline_at).getTime()) return row;

  const claimed = await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET prep_deadline_at = NULL,
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${row.code} AND status = 'waiting' AND prep_deadline_at IS NOT NULL
    RETURNING code
  `);
  if (rowsOf(claimed).length === 0) return (await loadRoomRow(row.code)) ?? row;

  const wager = parseJson<WagerConfig>(row.wager_config, sanitizeWager(undefined));
  const started = await launchPvpMatch(row, wager);
  if (!started.ok && started.error !== "room_already_started") {
    await db.execute(sql`
      UPDATE public.card_warriors_rooms
      SET host_ready = FALSE, guest_ready = FALSE, updated_at = CURRENT_TIMESTAMP
      WHERE code = ${row.code} AND status = 'waiting'
    `);
    await addSystemMessage(
      row.code,
      `Lancement automatique interrompu (${started.error}). Vérifiez vos decks puis confirmez Prêt.`,
    );
  }
  return (await loadRoomRow(row.code)) ?? row;
}

/** Room view redacted for `viewerUserId` (spectators and internal callers get every hidden zone masked). */
export async function getPvpRoom(
  code: string,
  viewerUserId?: string | null,
): Promise<PvpRoomView | null> {
  await ensureCardWarriorsSchema();
  await syncCustomCardsIntoCatalog().catch(() => {});
  const clean = code.trim().toUpperCase();
  const row = await loadRoomRow(clean);
  if (!row) return null;
  const afterPrep = await autoLaunchExpiredPrep(row);
  return hydrateRoom(await resolveExpiredTurn(afterPrep), viewerUserId);
}

export async function createPvpRoom(params: {
  actor: CwActor;
  isAdmin?: boolean;
  wager?: Partial<WagerConfig>;
  deckId?: string;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  await syncCustomCardsIntoCatalog().catch(() => {});
  const prof = await ensureMemberProfile(params.actor);
  const exemptAdmin = Boolean(params.isAdmin) || (await isUserIdAdmin(params.actor.userId));
  if (
    !exemptAdmin &&
    prof.pvpCooldownUntil &&
    new Date(prof.pvpCooldownUntil).getTime() > Date.now()
  ) {
    return { ok: false, error: "ragequit_cooldown_active" };
  }
  const decks = await getMemberDecks(params.actor.userId);
  const selectedDeck =
    decks.find((d) => d.id === params.deckId) ?? decks.find((d) => d.isActive) ?? decks[0];
  if (!selectedDeck) return { ok: false, error: "no_valid_deck" };

  const code = generateRoomCode();
  const wager = sanitizeWager(params.wager);
  const ruleErr = checkDeckAgainstRoomRules(selectedDeck.mainCards, selectedDeck.spCards, wager);
  if (ruleErr) {
    return { ok: false, error: ruleErr };
  }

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
  const room = await getPvpRoom(code, params.actor.userId);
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
    SELECT *, clock_timestamp() AS _fresh FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const row = rowsOf<RawRoomRow>(res)[0];
  if (!row) return { ok: false, error: "room_not_found" };
  if (row.host_id === params.actor.userId || row.guest_id === params.actor.userId) {
    return { ok: true, room: await hydrateRoom(row, params.actor.userId) };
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
  const updated = await getPvpRoom(clean, params.actor.userId);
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
  await syncCustomCardsIntoCatalog().catch(() => {});
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const res = await db.execute(sql`
    SELECT *, clock_timestamp() AS _fresh FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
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
    const ruleErr = checkDeckAgainstRoomRules(found.mainCards, found.spCards, wager);
    if (ruleErr) return { ok: false, error: ruleErr };
    nextDeckId = found.id;
    nextDeckName = found.name;
  } else if (nextDeckId) {
    const existing = decks.find((d) => d.id === nextDeckId);
    if (existing) {
      const ruleErr = checkDeckAgainstRoomRules(existing.mainCards, existing.spCards, wager);
      if (ruleErr) return { ok: false, error: ruleErr };
    }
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
    SELECT *, clock_timestamp() AS _fresh FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
  `);
  const refreshed = rowsOf<RawRoomRow>(refreshedRes)[0]!;

  if (
    refreshed.guest_id &&
    refreshed.host_ready &&
    refreshed.guest_ready &&
    refreshed.status === "waiting"
  ) {
    const startRes = await launchPvpMatch(refreshed, wager);
    if (!startRes.ok && startRes.error !== "room_already_started") {
      // Unready both so they can fix insufficient Zeni/cards
      await db.execute(sql`
        UPDATE public.card_warriors_rooms
        SET host_ready = FALSE, guest_ready = FALSE, updated_at = CURRENT_TIMESTAMP
        WHERE code = ${clean} AND status = 'waiting'
      `);
      return { ok: false, error: startRes.error };
    }
  }

  const finalRoom = await getPvpRoom(clean, params.actor.userId);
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

  // Ownership can change (trades, sales) after a deck was saved: re-validate both decks now.
  for (const side of [
    { deck: hostDeck, userId: hostId, error: "host_invalid_deck" },
    { deck: guestDeck, userId: guestId, error: "guest_invalid_deck" },
  ]) {
    const inv = await getMemberInventory(side.userId);
    const owned = new Map<number, number>(inv.cards.map((c) => [c.cardId, c.quantity]));
    if (!validateDeck(side.deck.mainCards, side.deck.spCards, owned).valid) {
      return { ok: false, error: side.error };
    }
    const ruleErr = checkDeckAgainstRoomRules(side.deck.mainCards, side.deck.spCards, wager);
    if (ruleErr) return { ok: false, error: ruleErr };
  }
  const settings = await getGameSettings();
  const effectiveTurnSec = wager.turnSeconds ?? settings.battle.turnSeconds;
  const bonusEnergyStart = Math.max(0, (wager.startingEnergy ?? 1) - 1);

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

  const hostSiteLevel = await getMemberSiteLevel(hostDiscord);
  const guestSiteLevel = await getMemberSiteLevel(guestDiscord);

  const battle = createBattleState({
    id: room.code,
    startingHp: wager.startingHp,
    arenaHazard: wager.arenaHazard ?? "none",
    p0LevelHpBonus: computeProfileLevelLeaderHpBonus(hostSiteLevel.level),
    p1LevelHpBonus: computeProfileLevelLeaderHpBonus(guestSiteLevel.level),
    p0BonusEnergy: bonusEnergyStart,
    p1BonusEnergy: bonusEnergyStart,
    roomRules: {
      drawPerTurn: wager.drawPerTurn ?? 1,
      banSpDeck: Boolean(wager.banSpDeck),
      banEvents: Boolean(wager.banEvents),
      banPerks: Boolean(wager.banPerks),
      maxRarity: wager.maxRarity ?? 0,
    },
    p0Perk: { perkId: hostDeck.perkId ?? null, perkCardId: hostDeck.perkCardId ?? null },
    p1Perk: { perkId: guestDeck.perkId ?? null, perkCardId: guestDeck.perkCardId ?? null },
    p0: {
      userId: hostId,
      discordId: hostDiscord,
      username: room.host_name,
      avatar: room.host_avatar,
      mainCards: hostDeck.mainCards,
      spCards: wager.banSpDeck ? [] : hostDeck.spCards,
      sleeve: hostDeck.sleeve,
    },
    p1: {
      userId: guestId,
      discordId: guestDiscord,
      username: room.guest_name ?? "Adversaire",
      avatar: room.guest_avatar,
      mainCards: guestDeck.mainCards,
      spCards: wager.banSpDeck ? [] : guestDeck.spCards,
      sleeve: guestDeck.sleeve,
    },
  });

  battle.afkStrikes = [0, 0];
  const deadline = new Date(Date.now() + effectiveTurnSec * 1000).toISOString();
  const launchClaim = await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET status = 'playing',
        prep_deadline_at = NULL,
        battle_state = ${JSON.stringify(battle)}::jsonb,
        turn_deadline_at = ${deadline}::timestamp,
        host_last_seen_at = CURRENT_TIMESTAMP,
        guest_last_seen_at = CURRENT_TIMESTAMP,
        action_seq = 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${room.code} AND status = 'waiting'
    RETURNING code
  `);
  if (rowsOf(launchClaim).length === 0) {
    await rollbackEscrow();
    return { ok: false, error: "room_already_started" };
  }
  await addSystemMessage(
    room.code,
    `Le combat commence ! Tour limité à ${effectiveTurnSec}s (anti-AFK et anti-ragequit actifs).`,
  );
  return { ok: true };
}

async function settleFinishedPvpMatch(params: {
  row: RawRoomRow;
  battle: BattleState;
  winnerIdx: 0 | 1;
  isRagequit: boolean;
  loserIsAdmin?: boolean;
}): Promise<void> {
  const { row, winnerIdx } = params;
  const clean = row.code;
  const loserIdx: 0 | 1 = winnerIdx === 0 ? 1 : 0;
  const winnerId = winnerIdx === 0 ? row.host_id : row.guest_id!;
  const loserId = loserIdx === 0 ? row.host_id : row.guest_id!;
  const loserIsAdmin = Boolean(params.loserIsAdmin) || (await isUserIdAdmin(loserId));
  const isRagequit = params.isRagequit && !loserIsAdmin;
  const battle: BattleState =
    loserIsAdmin && params.battle.winReason === "ragequit"
      ? { ...params.battle, winReason: "forfeit" }
      : params.battle;
  const wager = parseJson<WagerConfig>(row.wager_config, sanitizeWager(undefined));

  const winnerDiscord = await resolveDiscordIdForUser(winnerId);
  const loserDiscord = await resolveDiscordIdForUser(loserId);
  const settings = await getGameSettings();
  const baseVictoryZeni = settings.economy.pvpWinZeni;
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

  // Compute ELO-style rank point deltas (skipped for casual duels)
  const matchMode = sanitizeMatchMode(row.match_mode);
  const isCasual = matchMode === "casual";
  const ranksRes = await db.execute(sql`
    SELECT user_id, rank_points, clock_timestamp() AS _fresh FROM public.card_warriors_profiles
    WHERE user_id IN (${winnerId}, ${loserId})
  `);
  const rankMap = new Map<string, number>();
  for (const r of rowsOf<{ user_id: string; rank_points: number }>(ranksRes)) {
    rankMap.set(r.user_id, num(r.rank_points, 1000));
  }
  const { winnerGain, loserLoss } = isCasual
    ? { winnerGain: 0, loserLoss: 0 }
    : computePvpPointDeltas({
        winnerRank: rankMap.get(winnerId) ?? 1000,
        loserRank: rankMap.get(loserId) ?? 1000,
        isRagequit,
      });

  if (isCasual) {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET wins = wins + 1,
          battle_xp = battle_xp + 120,
          battle_level = GREATEST(1, 1 + FLOOR((battle_xp + 120) / 200)::int),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${winnerId}
    `);
  } else {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET wins = wins + 1,
          pvp_wins = pvp_wins + 1,
          rank_points = rank_points + ${winnerGain},
          battle_xp = battle_xp + 160,
          battle_level = GREATEST(1, 1 + FLOOR((battle_xp + 160) / 200)::int),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${winnerId}
    `);
  }

  const cooldownMinutes = settings.economy.pvpRagequitCooldownMinutes;
  const cooldownIso = isRagequit
    ? new Date(Date.now() + cooldownMinutes * 60_000).toISOString()
    : null;
  if (isCasual) {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET losses = losses + 1,
          ragequits = ragequits + ${isRagequit ? 1 : 0},
          pvp_cooldown_until = CASE
            WHEN ${loserIsAdmin} THEN NULL
            WHEN ${isRagequit} THEN ${cooldownIso}::timestamp
            ELSE pvp_cooldown_until
          END,
          battle_xp = battle_xp + ${isRagequit ? 0 : 40},
          battle_level = GREATEST(1, 1 + FLOOR((battle_xp + ${isRagequit ? 0 : 40}) / 200)::int),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${loserId}
    `);
  } else {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET losses = losses + 1,
          pvp_losses = pvp_losses + 1,
          rank_points = GREATEST(100, rank_points - ${loserLoss}),
          ragequits = ragequits + ${isRagequit ? 1 : 0},
          pvp_cooldown_until = CASE
            WHEN ${loserIsAdmin} THEN NULL
            WHEN ${isRagequit} THEN ${cooldownIso}::timestamp
            ELSE pvp_cooldown_until
          END,
          battle_xp = battle_xp + ${isRagequit ? 0 : 45},
          battle_level = GREATEST(1, 1 + FLOOR((battle_xp + ${isRagequit ? 0 : 45}) / 200)::int),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${loserId}
    `);
  }

  const needsWinnerChoice = wager.allowWinnerChoice;
  const nextStatus: PvpRoomView["status"] = needsWinnerChoice ? "trophy_pending" : "finished";

  await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET status = ${nextStatus},
        winner_id = ${winnerId},
        loser_id = ${loserId},
        battle_state = ${JSON.stringify(battle)}::jsonb,
        turn_deadline_at = NULL,
        prep_deadline_at = NULL,
        action_seq = action_seq + 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${clean}
  `);
  const winnerName = battle.players[winnerIdx].username;
  const summary = isCasual
    ? isRagequit
      ? `[Match Amical] Anti-Ragequit activé : victoire attribuée à ${winnerName} (+${totalZeniAward} Zénis, sans impact classement). Délai PvP de ${cooldownMinutes} min pour le déserteur.`
      : `[Match Amical] Victoire de ${winnerName} (+${totalZeniAward} Zénis, sans impact sur le classement ELO).`
    : isRagequit
      ? `Anti-Ragequit activé : victoire attribuée à ${winnerName} (+${winnerGain} pts, +${totalZeniAward} Zénis) ! Le déserteur perd -${loserLoss} pts et reçoit un délai PvP de ${cooldownMinutes} min.`
      : needsWinnerChoice
        ? `Victoire de ${winnerName} (+${winnerGain} pts) ! Le vainqueur peut choisir sa carte trophée.`
        : `Victoire de ${winnerName} (+${winnerGain} pts / -${loserLoss} pts, +${totalZeniAward} Zénis).`;
  await addSystemMessage(clean, summary);

  // Award real official Profile Card XP (bot.users) for completed PvP duels
  await awardMemberSiteXp(winnerDiscord, isCasual ? 90 : 150, `pvp-win:${clean}`);
  if (!isRagequit) {
    await awardMemberSiteXp(loserDiscord, isCasual ? 30 : 45, `pvp-loss:${clean}`);
  }

  // Persist replayable PvP match history for both participants (last 20 matches kept per member)
  const historyMode =
    matchMode === "casual" ? "pvp_casual" : matchMode === "private" ? "pvp_private" : "pvp_ranked";
  const loserName = battle.players[loserIdx].username;
  await recordMatchHistoryEntry({
    userId: winnerId,
    mode: historyMode,
    opponentName: loserName,
    result: "win",
    turns: battle.turn,
    zeniReward: totalZeniAward,
    xpReward: isCasual ? 120 : 160,
    deckName: winnerIdx === 0 ? row.host_deck_name : row.guest_deck_name,
    events: battle.events,
  }).catch(() => {});
  await recordMatchHistoryEntry({
    userId: loserId,
    mode: historyMode,
    opponentName: winnerName,
    result: "loss",
    turns: battle.turn,
    zeniReward: 0,
    xpReward: isRagequit ? 0 : isCasual ? 40 : 45,
    deckName: loserIdx === 0 ? row.host_deck_name : row.guest_deck_name,
    events: battle.events,
  }).catch(() => {});

  // Progress Season Pass & deal cooperative World Boss Raid damage for PvP matches
  await awardSeasonPassXp(winnerId, isCasual ? 110 : 160).catch(() => {});
  if (!isRagequit) {
    await awardSeasonPassXp(loserId, isCasual ? 45 : 65).catch(() => {});
  }
  await dealWorldBossDamage({
    actor: {
      userId: winnerId,
      discordId: winnerDiscord,
      username: winnerName,
      avatar: null,
    },
    damage: isCasual ? 6_000 : 10_000,
  }).catch(() => {});
}

export async function performPvpBattleAction(params: {
  actor: CwActor;
  isAdmin?: boolean;
  code: string;
  action: BattleAction;
  /** Required: the room action sequence the client last saw. */
  expectedActionSeq?: number;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  if (typeof params.expectedActionSeq !== "number" || !Number.isFinite(params.expectedActionSeq)) {
    return { ok: false, error: "missing_action_seq" };
  }
  const clean = params.code.trim().toUpperCase();
  if (
    !takeRateLimitSlot(
      ACTION_RATE_STORE,
      `${clean}:${params.actor.userId}`,
      ACTION_RATE_LIMIT,
      ACTION_RATE_WINDOW_MS,
      Date.now(),
    )
  ) {
    return { ok: false, error: "rate_limited" };
  }
  await syncCustomCardsIntoCatalog().catch(() => {});
  await ensureMemberProfile(params.actor);
  const loaded = await loadRoomRow(clean);
  if (!loaded) return { ok: false, error: "room_not_found" };

  const actorIdx: 0 | 1 | null =
    loaded.host_id === params.actor.userId ? 0 : loaded.guest_id === params.actor.userId ? 1 : null;
  if (actorIdx === null) return { ok: false, error: "not_in_room" };
  if (loaded.status !== "playing") return { ok: false, error: "match_not_active" };

  // The server clock is authoritative: an expired turn is resolved before any late action.
  const row = await resolveExpiredTurn(loaded);
  if (row.status !== "playing") return { ok: false, error: "match_not_active" };

  // Anti-cheat: reject stale / replayed action sequences
  const currentSeq = num(row.action_seq, 0);
  if (params.expectedActionSeq !== currentSeq) {
    return { ok: false, error: "stale_action_sequence" };
  }

  const currentBattle = parseJson<BattleState | null>(row.battle_state, null);
  if (!currentBattle) return { ok: false, error: "missing_battle_state" };

  const applied = applyBattleAction(currentBattle, actorIdx, params.action);
  if (!applied.ok) return { ok: false, error: applied.error };

  const settings = await getGameSettings();
  const roomWager = sanitizeWager(
    parseJson<WagerConfig>(row.wager_config, sanitizeWager(undefined)),
  );
  const effectiveTurnSec = roomWager.turnSeconds ?? settings.battle.turnSeconds;
  // A successful action by the player clears their AFK strikes.
  const nextBattle = resetAfkStrikes(applied.state, actorIdx);
  const turnChanged = nextBattle.activePlayer !== currentBattle.activePlayer;
  const nextDeadline = turnChanged
    ? new Date(Date.now() + effectiveTurnSec * 1000).toISOString()
    : row.turn_deadline_at
      ? new Date(row.turn_deadline_at).toISOString()
      : new Date(Date.now() + effectiveTurnSec * 1000).toISOString();

  if (nextBattle.phase !== "finished" || nextBattle.winner === null) {
    const updated = await db.execute(sql`
      UPDATE public.card_warriors_rooms
      SET battle_state = ${JSON.stringify(nextBattle)}::jsonb,
          turn_deadline_at = ${nextDeadline}::timestamp,
          host_last_seen_at = CASE WHEN ${actorIdx === 0} THEN CURRENT_TIMESTAMP ELSE host_last_seen_at END,
          guest_last_seen_at = CASE WHEN ${actorIdx === 1} THEN CURRENT_TIMESTAMP ELSE guest_last_seen_at END,
          action_seq = action_seq + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE code = ${clean} AND action_seq = ${currentSeq} AND status = 'playing'
      RETURNING action_seq
    `);
    if (rowsOf(updated).length === 0) return { ok: false, error: "stale_action_sequence" };
    return { ok: true, room: (await getPvpRoom(clean, params.actor.userId))! };
  }

  // Flag early forfeit (< turn 3) as anti-ragequit penalty (admins are always exempt)
  const actorIsAdmin = Boolean(params.isAdmin) || (await isUserIdAdmin(params.actor.userId));
  const isEarlyRagequit =
    params.action.type === "forfeit" && currentBattle.turn <= 2 && !actorIsAdmin;
  if (isEarlyRagequit) {
    nextBattle.winReason = "ragequit";
  }

  // Claim the finish atomically so a concurrent poll cannot settle the same match twice.
  if (!(await claimRoomTransition(clean, currentSeq))) {
    return { ok: false, error: "stale_action_sequence" };
  }
  await settleFinishedPvpMatch({
    row,
    battle: nextBattle,
    winnerIdx: nextBattle.winner,
    isRagequit: isEarlyRagequit,
    loserIsAdmin: params.action.type === "forfeit" ? actorIsAdmin : false,
  });

  return { ok: true, room: (await getPvpRoom(clean, params.actor.userId))! };
}

/**
 * Admin-only in-match cheat execution for live PvP testing.
 * The caller MUST verify `session.user.roleAdmin === true` before invoking this.
 */
export async function performPvpAdminCheat(params: {
  actor: CwActor;
  code: string;
  cheat: AdminCheatCommand;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  await syncCustomCardsIntoCatalog().catch(() => {});
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const row = await loadRoomRow(clean);
  if (!row) return { ok: false, error: "room_not_found" };
  if (row.status !== "playing") return { ok: false, error: "match_not_active" };

  const actorIdx: 0 | 1 | null =
    row.host_id === params.actor.userId ? 0 : row.guest_id === params.actor.userId ? 1 : null;
  if (actorIdx === null) return { ok: false, error: "not_in_room" };

  const currentBattle = parseJson<BattleState | null>(row.battle_state, null);
  if (!currentBattle) return { ok: false, error: "missing_battle_state" };

  const applied = applyAdminCheat(currentBattle, actorIdx, params.cheat);
  if (!applied.ok) return { ok: false, error: applied.error };

  const currentSeq = num(row.action_seq, 0);
  if (applied.state.phase === "finished" && applied.state.winner !== null) {
    if (!(await claimRoomTransition(clean, currentSeq))) {
      return { ok: false, error: "stale_action_sequence" };
    }
    await settleFinishedPvpMatch({
      row,
      battle: applied.state,
      winnerIdx: applied.state.winner,
      isRagequit: false,
    });
    return { ok: true, room: (await getPvpRoom(clean, params.actor.userId))! };
  }

  const updated = await db.execute(sql`
    UPDATE public.card_warriors_rooms
    SET battle_state = ${JSON.stringify(applied.state)}::jsonb,
        action_seq = action_seq + 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE code = ${clean} AND action_seq = ${currentSeq} AND status = 'playing'
    RETURNING action_seq
  `);
  if (rowsOf(updated).length === 0) return { ok: false, error: "stale_action_sequence" };
  return { ok: true, room: (await getPvpRoom(clean, params.actor.userId))! };
}

/**
 * Backwards-compatible timeout claim. The server now resolves expired turns and disconnects on its
 * own (see `resolveExpiredTurn`), so this only triggers that resolution and reports the result.
 */
export async function claimPvpTurnTimeout(params: {
  actor: CwActor;
  code: string;
}): Promise<{ ok: true; room: PvpRoomView } | { ok: false; error: string }> {
  await ensureMemberProfile(params.actor);
  const clean = params.code.trim().toUpperCase();
  const row = await loadRoomRow(clean);
  if (!row || row.status !== "playing") return { ok: false, error: "match_not_active" };

  const actorIdx: 0 | 1 | null =
    row.host_id === params.actor.userId ? 0 : row.guest_id === params.actor.userId ? 1 : null;
  if (actorIdx === null) return { ok: false, error: "not_in_room" };

  const battle = parseJson<BattleState | null>(row.battle_state, null);
  if (!battle || battle.phase !== "main") return { ok: false, error: "match_not_active" };
  if (battle.activePlayer === actorIdx) return { ok: false, error: "cannot_claim_own_turn" };

  const resolved = await resolveExpiredTurn(row);
  if (resolved.status === "playing") return { ok: false, error: "timeout_not_reached" };
  return { ok: true, room: (await getPvpRoom(clean, params.actor.userId))! };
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
    SELECT *, clock_timestamp() AS _fresh FROM public.card_warriors_rooms WHERE code = ${clean} LIMIT 1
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
  return { ok: true, room: (await getPvpRoom(clean, params.actor.userId))! };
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

  const trimmed = sanitizeChatMessage(params.body);
  if (!trimmed) return { ok: false, error: "empty_message" };

  const recentRes = await db.execute(sql`
    SELECT COUNT(*)::int AS n, clock_timestamp() AS _fresh FROM public.card_warriors_room_messages
    WHERE room_code = ${clean} AND sender_id = ${params.actor.userId} AND is_system = FALSE
      AND created_at > CURRENT_TIMESTAMP - make_interval(secs => ${CHAT_RATE_WINDOW_SECONDS})
  `);
  if (num(rowsOf<{ n: number }>(recentRes)[0]?.n, 0) >= CHAT_RATE_LIMIT) {
    return { ok: false, error: "chat_rate_limited" };
  }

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

/** Atomically claims a one-time solo match token nonce (prevents replay farming). */
export async function claimSoloMatchNonce(userId: string, nonce: string): Promise<boolean> {
  await ensureCardWarriorsSchema();
  const codeId = `${SOLO_LEDGER_PREFIX}${nonce.slice(0, 64)}`;
  const res = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
    VALUES (${codeId}, ${userId}, 1)
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  return rowsOf(res).length > 0;
}

/** Records a Campaign (Levels 1..100) OR 6-Tier Free Training match outcome and awards Zeni + XP + Boss kills. */
export async function recordSoloMatchResult(params: {
  actor: CwActor;
  level?: number;
  trainingTier?: string;
  won: boolean;
  skipRewards?: boolean;
  opponentName?: string;
  deckName?: string;
  turns?: number;
  events?: BattleEvent[];
}): Promise<{
  ok: true;
  zeniReward: number;
  xpReward: number;
  newBalance: number;
  levelCleared: number;
  defeatedBosses: string[];
  dailyCapReached: boolean;
  rewardsSkippedBySpeed: boolean;
}> {
  const prof = await ensureMemberProfile(params.actor);
  const settings = await getGameSettings();
  const isTraining = Boolean(params.trainingTier);
  const tier = isTraining ? getTrainingTier(params.trainingTier!) : null;
  const lvl = !isTraining ? getCampaignLevel(params.level ?? 1) : null;

  // Enforce daily rewarded solo match cap configured in Admin Settings
  const todayRes = await db.execute(sql`
    SELECT COUNT(*)::int AS n, clock_timestamp() AS _fresh FROM public.card_warriors_promo_redemptions
    WHERE user_id = ${params.actor.userId}
      AND code_id LIKE ${`${SOLO_LEDGER_PREFIX}%`}
      AND redeemed_at >= DATE_TRUNC('day', CURRENT_TIMESTAMP)
  `);
  const todayCount = num(rowsOf<{ n: number }>(todayRes)[0]?.n, 0);
  const dailyCapReached = todayCount > settings.economy.soloDailyRewardedMatches;
  const rewardsSkippedBySpeed = Boolean(params.skipRewards && params.won);

  const baseZeni = tier ? tier.rewardZeni : (lvl?.rewardZeni ?? 3500);
  const baseXp = tier ? tier.rewardXp : (lvl?.rewardXp ?? 80);
  const scale = settings.economy.soloRewardPercent / 100;
  const flashMult = getActiveFlashEvent(settings)?.zeniMultiplier ?? 1;
  const rawZeni = params.won ? baseZeni : Math.round(baseZeni * 0.2);
  const zeniReward =
    dailyCapReached || rewardsSkippedBySpeed
      ? 0
      : Math.max(0, Math.round(rawZeni * scale * flashMult));
  const xpReward = rewardsSkippedBySpeed ? 0 : params.won ? baseXp : Math.round(baseXp * 0.25);

  const reasonTag = tier
    ? `training-${tier.id}-${params.won ? "win" : "loss"}`
    : `campaign-lvl${lvl?.level ?? 1}-${params.won ? "win" : "loss"}`;

  const newBalance = await creditMemberZeni(
    params.actor.userId,
    params.actor.discordId,
    zeniReward,
    reasonTag,
  );
  if (!dailyCapReached && !rewardsSkippedBySpeed && xpReward > 0) {
    await awardMemberSiteXp(params.actor.discordId, xpReward, reasonTag);
  }

  // Persist durable per-level campaign clear ledger first so progress can never be lost
  if (!isTraining && params.won && lvl) {
    await db.execute(sql`
      INSERT INTO public.card_warriors_campaign_clears (user_id, level, clear_count, first_cleared_at, last_cleared_at)
      VALUES (${params.actor.userId}, ${lvl.level}, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (user_id, level)
      DO UPDATE SET
        clear_count = public.card_warriors_campaign_clears.clear_count + 1,
        last_cleared_at = CURRENT_TIMESTAMP
    `);
  }

  const nextCleared =
    !isTraining && params.won && lvl
      ? Math.max(prof.aiLevelCleared, lvl.level)
      : prof.aiLevelCleared;

  const bossSet = new Set(prof.defeatedBosses);
  if (params.won) {
    if (tier) {
      bossSet.add(tier.id);
    } else if (lvl && lvl.level >= 78) {
      bossSet.add("majin_buu");
    }
    if (lvl && lvl.level >= 100) {
      bossSet.add("goku_eogt");
    }
  }
  const defeatedBosses = [...bossSet];

  const updRes = await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET wins = wins + ${params.won ? 1 : 0},
        losses = losses + ${params.won ? 0 : 1},
        ai_level_cleared = GREATEST(
          COALESCE(ai_level_cleared, 0),
          ${nextCleared},
          COALESCE((
            SELECT MAX(c.level)::int
            FROM public.card_warriors_campaign_clears c
            WHERE c.user_id = ${params.actor.userId}
          ), 0)
        ),
        defeated_bosses = ${JSON.stringify(defeatedBosses)}::jsonb,
        battle_xp = COALESCE(battle_xp, 0) + ${xpReward},
        battle_level = GREATEST(1, 1 + FLOOR((COALESCE(battle_xp, 0) + ${xpReward}) / 200)::int),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${params.actor.userId}
    RETURNING ai_level_cleared
  `);
  const persistedCleared = Math.max(
    nextCleared,
    num(rowsOf<{ ai_level_cleared: number }>(updRes)[0]?.ai_level_cleared, nextCleared),
  );

  // Clear saved in-progress solo match and archive replayable history entry
  await saveActiveSoloMatch(params.actor.userId, null).catch(() => {});
  await recordMatchHistoryEntry({
    userId: params.actor.userId,
    mode: isTraining ? "training" : "campaign",
    opponentName:
      params.opponentName?.trim() ||
      (tier ? `Entraînement ${tier.id}` : `Campagne Niv. ${lvl?.level ?? 1}`),
    result: params.won ? "win" : "loss",
    turns: Math.max(1, Math.trunc(params.turns ?? 1)),
    zeniReward,
    xpReward,
    deckName: params.deckName ?? null,
    events: params.events,
  }).catch(() => {});

  if (params.won && !rewardsSkippedBySpeed) {
    await awardSeasonPassXp(params.actor.userId, isTraining ? 60 : 95).catch(() => {});
    await dealWorldBossDamage({
      actor: params.actor,
      damage: isTraining ? 3_500 : 5_500,
    }).catch(() => {});
  }

  return {
    ok: true,
    zeniReward,
    xpReward,
    newBalance,
    levelCleared: persistedCleared,
    defeatedBosses,
    dailyCapReached,
    rewardsSkippedBySpeed,
  };
}

async function cleanupStaleMatchmakingRows(): Promise<void> {
  await db.execute(sql`
    DELETE FROM public.card_warriors_matchmaking_queue
    WHERE updated_at < CURRENT_TIMESTAMP - make_interval(secs => ${MM_QUEUE_STALE_SECONDS})
  `);
}

async function readQueueCounts(): Promise<{ ranked: number; casual: number }> {
  const res = await db.execute(sql`
    SELECT mode, COUNT(*)::int AS n, clock_timestamp() AS _fresh
    FROM public.card_warriors_matchmaking_queue
    WHERE matched_room_code IS NULL
      AND updated_at >= CURRENT_TIMESTAMP - make_interval(secs => ${MM_QUEUE_ACTIVE_SECONDS})
    GROUP BY mode
  `);
  let ranked = 0;
  let casual = 0;
  for (const r of rowsOf<{ mode: string; n: number }>(res)) {
    if (r.mode === "ranked") ranked = num(r.n, 0);
    if (r.mode === "casual") casual = num(r.n, 0);
  }
  return { ranked, casual };
}

/**
 * Recovers an active matchmade room for `userId` so a dropped poll, race condition, or
 * Hyperdrive hiccup can never strand one player in perpetual matchmaking loading while
 * their opponent already moved to the pre-match screen.
 */
async function findRecentActiveMatchmadeRoom(userId: string): Promise<string | null> {
  const res = await db.execute(sql`
    SELECT code, clock_timestamp() AS _fresh
    FROM public.card_warriors_rooms
    WHERE (host_id = ${userId} OR guest_id = ${userId})
      AND match_mode IN ('ranked', 'casual')
      AND status IN ('waiting', 'playing')
      AND updated_at >= NOW() - INTERVAL '5 minutes'
    ORDER BY updated_at DESC
    LIMIT 1
  `);
  return rowsOf<{ code: string }>(res)[0]?.code ?? null;
}

/** Returns live queue counts and, when logged in, refreshes the viewer's matchmaking ticket. */
export async function pollMatchmakingStatus(userId: string | null): Promise<MatchmakingStatus> {
  await ensureCardWarriorsSchema();
  await cleanupStaleMatchmakingRows();
  const counts = await readQueueCounts();
  if (!userId) {
    return {
      queued: false,
      mode: null,
      deckId: null,
      joinedAt: null,
      matchedRoomCode: null,
      counts,
    };
  }

  // Always bypass Hyperdrive SELECT cache with clock_timestamp() so a newly matched room
  // surfaces immediately on the very next poll instead of spinning for up to 60 seconds!
  const res = await db.execute(sql`
    SELECT mode, deck_id, joined_at, matched_room_code, clock_timestamp() AS _fresh
    FROM public.card_warriors_matchmaking_queue
    WHERE user_id = ${userId}
    LIMIT 1
  `);
  const row = rowsOf<{
    mode: string;
    deck_id: string;
    joined_at: string | Date;
    matched_room_code: string | null;
  }>(res)[0];
  if (!row) {
    const recoveredCode = await findRecentActiveMatchmadeRoom(userId);
    return {
      queued: false,
      mode: null,
      deckId: null,
      joinedAt: null,
      matchedRoomCode: recoveredCode,
      counts,
    };
  }

  const mode: "ranked" | "casual" = row.mode === "casual" ? "casual" : "ranked";
  const joinedAt = new Date(row.joined_at).toISOString();

  if (row.matched_room_code) {
    await db.execute(sql`
      DELETE FROM public.card_warriors_matchmaking_queue
      WHERE user_id = ${userId} AND matched_room_code = ${row.matched_room_code}
    `);
    const roomCheck = await db.execute(sql`
      SELECT status, clock_timestamp() AS _fresh
      FROM public.card_warriors_rooms
      WHERE code = ${row.matched_room_code}
      LIMIT 1
    `);
    const roomStatus = rowsOf<{ status: string }>(roomCheck)[0]?.status ?? null;
    if (roomStatus === "waiting" || roomStatus === "playing") {
      return {
        queued: false,
        mode,
        deckId: row.deck_id,
        joinedAt,
        matchedRoomCode: row.matched_room_code,
        counts,
      };
    }
    const recoveredCode = await findRecentActiveMatchmadeRoom(userId);
    return {
      queued: false,
      mode: null,
      deckId: null,
      joinedAt: null,
      matchedRoomCode: recoveredCode,
      counts,
    };
  }

  const recoveredWhileQueued = await findRecentActiveMatchmadeRoom(userId);
  if (recoveredWhileQueued) {
    await db.execute(sql`
      DELETE FROM public.card_warriors_matchmaking_queue
      WHERE user_id = ${userId}
    `);
    return {
      queued: false,
      mode,
      deckId: row.deck_id,
      joinedAt,
      matchedRoomCode: recoveredWhileQueued,
      counts,
    };
  }

  await db.execute(sql`
    UPDATE public.card_warriors_matchmaking_queue
    SET updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId} AND matched_room_code IS NULL
  `);

  return {
    queued: true,
    mode,
    deckId: row.deck_id,
    joinedAt,
    matchedRoomCode: null,
    counts,
  };
}

/** Joins the Ranked or Casual matchmaking queue and immediately pairs compatible opponents. */
export async function joinMatchmakingQueue(params: {
  actor: CwActor;
  isAdmin?: boolean;
  mode: "ranked" | "casual";
  deckId?: string;
}): Promise<{ ok: true; status: MatchmakingStatus } | { ok: false; error: string }> {
  await ensureCardWarriorsSchema();
  await syncCustomCardsIntoCatalog().catch(() => {});
  const prof = await ensureMemberProfile(params.actor);
  const exemptAdmin = Boolean(params.isAdmin) || (await isUserIdAdmin(params.actor.userId));
  if (
    !exemptAdmin &&
    prof.pvpCooldownUntil &&
    new Date(prof.pvpCooldownUntil).getTime() > Date.now()
  ) {
    return { ok: false, error: "ragequit_cooldown_active" };
  }

  const mode: "ranked" | "casual" = params.mode === "casual" ? "casual" : "ranked";
  const decks = await getMemberDecks(params.actor.userId);
  const selectedDeck =
    decks.find((d) => d.id === params.deckId) ?? decks.find((d) => d.isActive) ?? decks[0];
  if (!selectedDeck) return { ok: false, error: "no_valid_deck" };

  const inv = await getMemberInventory(params.actor.userId);
  const owned = new Map<number, number>(inv.cards.map((c) => [c.cardId, c.quantity]));
  if (!validateDeck(selectedDeck.mainCards, selectedDeck.spCards, owned).valid) {
    return { ok: false, error: "invalid_deck" };
  }
  if (mode === "ranked" && deckHasExclusiveCards(selectedDeck.mainCards, selectedDeck.spCards)) {
    return { ok: false, error: "exclusive_cards_not_allowed" };
  }

  await cleanupStaleMatchmakingRows();

  // If the caller already received a match before clicking again, deliver it cleanly.
  const selfRes = await db.execute(sql`
    SELECT matched_room_code, joined_at, clock_timestamp() AS _fresh
    FROM public.card_warriors_matchmaking_queue
    WHERE user_id = ${params.actor.userId}
    LIMIT 1
  `);
  const selfRow = rowsOf<{ matched_room_code: string | null; joined_at: string | Date }>(
    selfRes,
  )[0];
  if (selfRow?.matched_room_code) {
    await db.execute(sql`
      DELETE FROM public.card_warriors_matchmaking_queue
      WHERE user_id = ${params.actor.userId} AND matched_room_code = ${selfRow.matched_room_code}
    `);
    const counts = await readQueueCounts();
    return {
      ok: true,
      status: {
        queued: false,
        mode,
        deckId: selectedDeck.id,
        joinedAt: new Date(selfRow.joined_at).toISOString(),
        matchedRoomCode: selfRow.matched_room_code,
        counts,
      },
    };
  }

  const existingActiveRoom = await findRecentActiveMatchmadeRoom(params.actor.userId);
  if (existingActiveRoom) {
    await db.execute(sql`
      DELETE FROM public.card_warriors_matchmaking_queue
      WHERE user_id = ${params.actor.userId}
    `);
    const counts = await readQueueCounts();
    return {
      ok: true,
      status: {
        queued: false,
        mode,
        deckId: selectedDeck.id,
        joinedAt: new Date().toISOString(),
        matchedRoomCode: existingActiveRoom,
        counts,
      },
    };
  }

  const oppRes =
    mode === "ranked"
      ? await db.execute(sql`
          SELECT user_id, username, avatar, deck_id, deck_name, rank_points,
                 clock_timestamp() AS _fresh
          FROM public.card_warriors_matchmaking_queue
          WHERE mode = 'ranked'
            AND matched_room_code IS NULL
            AND user_id <> ${params.actor.userId}
            AND updated_at >= CURRENT_TIMESTAMP - make_interval(secs => ${MM_QUEUE_ACTIVE_SECONDS})
          ORDER BY ABS(rank_points - ${prof.rankPoints}::integer) ASC, joined_at ASC
          LIMIT 5
        `)
      : await db.execute(sql`
          SELECT user_id, username, avatar, deck_id, deck_name, rank_points,
                 clock_timestamp() AS _fresh
          FROM public.card_warriors_matchmaking_queue
          WHERE mode = 'casual'
            AND matched_room_code IS NULL
            AND user_id <> ${params.actor.userId}
            AND updated_at >= CURRENT_TIMESTAMP - make_interval(secs => ${MM_QUEUE_ACTIVE_SECONDS})
          ORDER BY joined_at ASC
          LIMIT 5
        `);

  const candidates = rowsOf<{
    user_id: string;
    username: string;
    avatar: string | null;
    deck_id: string;
    deck_name: string;
    rank_points: number;
  }>(oppRes);

  for (const opp of candidates) {
    const code = generateRoomCode();
    const claimed = await db.execute(sql`
      UPDATE public.card_warriors_matchmaking_queue
      SET matched_room_code = ${code},
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${opp.user_id}
        AND mode = ${mode}
        AND matched_room_code IS NULL
      RETURNING user_id
    `);
    if (rowsOf(claimed).length === 0) continue;

    // Atomically ensure we weren't simultaneously claimed by someone else before creating a room.
    const selfStillFree = await db.execute(sql`
      SELECT matched_room_code, clock_timestamp() AS _fresh
      FROM public.card_warriors_matchmaking_queue
      WHERE user_id = ${params.actor.userId}
      LIMIT 1
    `);
    const concurrentMatch =
      rowsOf<{ matched_room_code: string | null }>(selfStillFree)[0]?.matched_room_code ?? null;
    if (concurrentMatch) {
      await db.execute(sql`
        UPDATE public.card_warriors_matchmaking_queue
        SET matched_room_code = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${opp.user_id} AND matched_room_code = ${code}
      `);
      await db.execute(sql`
        DELETE FROM public.card_warriors_matchmaking_queue
        WHERE user_id = ${params.actor.userId} AND matched_room_code = ${concurrentMatch}
      `);
      const counts = await readQueueCounts();
      return {
        ok: true,
        status: {
          queued: false,
          mode,
          deckId: selectedDeck.id,
          joinedAt: new Date().toISOString(),
          matchedRoomCode: concurrentMatch,
          counts,
        },
      };
    }

    const wager: WagerConfig = {
      mode: "none",
      zeniAmount: 0,
      cardCount: 0,
      allowWinnerChoice: false,
      startingHp: 30000,
      allowExclusiveCards: mode === "casual",
    };
    const prepDeadline = new Date(Date.now() + PREP_COUNTDOWN_SECONDS * 1000).toISOString();

    await db.execute(sql`
      INSERT INTO public.card_warriors_rooms (
        code, match_mode, prep_deadline_at,
        host_id, host_name, host_avatar, host_deck_id, host_deck_name,
        host_accepted_wager, host_ready,
        guest_id, guest_name, guest_avatar, guest_deck_id, guest_deck_name,
        guest_accepted_wager, guest_ready,
        wager_config, status
      )
      VALUES (
        ${code}, ${mode}, ${prepDeadline}::timestamp,
        ${opp.user_id}, ${opp.username}, ${opp.avatar}, ${opp.deck_id}, ${opp.deck_name},
        TRUE, FALSE,
        ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
        ${selectedDeck.id}, ${selectedDeck.name},
        TRUE, FALSE,
        ${JSON.stringify(wager)}::jsonb, ${"waiting"}
      )
    `);
    await db.execute(sql`
      DELETE FROM public.card_warriors_matchmaking_queue
      WHERE user_id = ${params.actor.userId} AND matched_room_code IS NULL
    `);
    const label = mode === "ranked" ? "Classé" : "Amical";
    await addSystemMessage(
      code,
      `Adversaire trouvé (${label}) ! Préparation de ${PREP_COUNTDOWN_SECONDS}s avant le lancement automatique.`,
    );
    const counts = await readQueueCounts();
    return {
      ok: true,
      status: {
        queued: false,
        mode,
        deckId: selectedDeck.id,
        joinedAt: new Date().toISOString(),
        matchedRoomCode: code,
        counts,
      },
    };
  }

  // Guard ON CONFLICT so a concurrent match that just landed on our row is NEVER wiped back to NULL.
  const upsertRes = await db.execute(sql`
    INSERT INTO public.card_warriors_matchmaking_queue (
      user_id, username, avatar, mode, deck_id, deck_name, rank_points,
      matched_room_code, joined_at, updated_at
    )
    VALUES (
      ${params.actor.userId}, ${params.actor.username}, ${params.actor.avatar},
      ${mode}, ${selectedDeck.id}, ${selectedDeck.name}, ${prof.rankPoints}::integer,
      NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
    ON CONFLICT (user_id) DO UPDATE SET
      username = EXCLUDED.username,
      avatar = EXCLUDED.avatar,
      mode = EXCLUDED.mode,
      deck_id = EXCLUDED.deck_id,
      deck_name = EXCLUDED.deck_name,
      rank_points = EXCLUDED.rank_points,
      matched_room_code = NULL,
      joined_at = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP
    WHERE public.card_warriors_matchmaking_queue.matched_room_code IS NULL
    RETURNING user_id
  `);
  if (rowsOf(upsertRes).length === 0) {
    const wonRace = await db.execute(sql`
      SELECT matched_room_code, joined_at, clock_timestamp() AS _fresh
      FROM public.card_warriors_matchmaking_queue
      WHERE user_id = ${params.actor.userId}
      LIMIT 1
    `);
    const raceRow = rowsOf<{ matched_room_code: string | null; joined_at: string | Date }>(
      wonRace,
    )[0];
    if (raceRow?.matched_room_code) {
      await db.execute(sql`
        DELETE FROM public.card_warriors_matchmaking_queue
        WHERE user_id = ${params.actor.userId} AND matched_room_code = ${raceRow.matched_room_code}
      `);
      const counts = await readQueueCounts();
      return {
        ok: true,
        status: {
          queued: false,
          mode,
          deckId: selectedDeck.id,
          joinedAt: new Date(raceRow.joined_at).toISOString(),
          matchedRoomCode: raceRow.matched_room_code,
          counts,
        },
      };
    }
  }
  const counts = await readQueueCounts();
  return {
    ok: true,
    status: {
      queued: true,
      mode,
      deckId: selectedDeck.id,
      joinedAt: new Date().toISOString(),
      matchedRoomCode: null,
      counts,
    },
  };
}

/** Leaves the matchmaking queue if not yet matched into a duel room. */
export async function leaveMatchmakingQueue(userId: string): Promise<MatchmakingStatus> {
  await ensureCardWarriorsSchema();
  await db.execute(sql`
    DELETE FROM public.card_warriors_matchmaking_queue
    WHERE user_id = ${userId} AND matched_room_code IS NULL
  `);
  return pollMatchmakingStatus(userId);
}
