// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  CARD_BY_ID,
  deckHasExclusiveCards,
  MAIN_DECK_SIZE,
  MAX_SP_DECK_SIZE,
  validateDeck,
} from "@/lib/card-warriors/catalog";
import {
  ARENA_HAZARDS,
  encodeBattleEmote,
  parseBattleEmote,
  type BattleEmoteId,
} from "@/lib/card-warriors/battle-log-i18n";
import type {
  AdminCheatCommand,
  ArenaHazardId,
  BattleAction,
  CwDeck,
  LeaderboardEntry,
  MatchmakingStatus,
  OwnedCardRecord,
  PvpRoomView,
  TenkaichiTournamentView,
  WagerConfig,
  WagerMode,
} from "@/lib/card-warriors/types";
import { CwBattleArena } from "./CwBattleArena";
import { CwCardVisual } from "./CwCardVisual";
import { CwPlayerProfileModal } from "./CwPlayerProfileModal";

interface OpenRoomSummary {
  code: string;
  hostName: string;
  hostAvatar: string | null;
  wager: WagerConfig;
  status: string;
  createdAt: string;
}

interface CwPvpLobbyAndMatchProps {
  authenticated: boolean;
  isAdmin?: boolean;
  myUserId: string | null;
  pvpCooldownUntil?: string | null;
  afkStrikesToForfeit?: number;
  seenCardIds?: number[];
  onCardsSeen?: (cardIds: number[]) => void;
  decks: CwDeck[];
  inventory: OwnedCardRecord[];
  openRooms: OpenRoomSummary[];
  leaderboard: LeaderboardEntry[];
  tournament: TenkaichiTournamentView | null;
  initialInviteCode?: string | null;
  initialSpectateCode?: string | null;
  quickQueueMode?: "ranked" | "casual" | null;
  onConsumeQuickQueue?: () => void;
  onOpenCollection?: () => void;
  onRefreshGlobal: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CwPvpLobbyAndMatch({
  authenticated,
  isAdmin = false,
  myUserId,
  pvpCooldownUntil = null,
  afkStrikesToForfeit = 2,
  seenCardIds,
  onCardsSeen,
  decks,
  inventory,
  openRooms,
  leaderboard,
  tournament,
  initialInviteCode,
  initialSpectateCode,
  quickQueueMode = null,
  onConsumeQuickQueue,
  onOpenCollection,
  onRefreshGlobal,
  onNotify,
}: CwPvpLobbyAndMatchProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [pvpSubTab, setPvpSubTab] = useState<"arena" | "tournament" | "leaderboard">("arena");
  const [lbSearch, setLbSearch] = useState("");
  const [room, setRoom] = useState<PvpRoomView | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState(
    initialInviteCode ?? initialSpectateCode ?? "",
  );
  const [busy, setBusy] = useState(false);

  // Room creation options
  const [wagerMode, setWagerMode] = useState<WagerMode>("none");
  const [wagerZeni, setWagerZeni] = useState<number>(250);
  const [wagerCardCount, setWagerCardCount] = useState<number>(1);
  const [wagerAllowChoice, setWagerAllowChoice] = useState<boolean>(false);
  const [allowExclusiveCards, setAllowExclusiveCards] = useState<boolean>(false);
  const [startingHp, setStartingHp] = useState<10000 | 15000 | 20000 | 30000 | 50000>(30000);
  const [startingEnergy, setStartingEnergy] = useState<1 | 2 | 3 | 5>(1);
  const [roomTurnSeconds, setRoomTurnSeconds] = useState<20 | 30 | 45 | 60 | 90 | 120>(45);
  const [drawPerTurn, setDrawPerTurn] = useState<1 | 2>(1);
  const [maxRarity, setMaxRarity] = useState<0 | 2 | 3 | 4>(0);
  const [banSpDeck, setBanSpDeck] = useState<boolean>(false);
  const [banEvents, setBanEvents] = useState<boolean>(false);
  const [banPerks, setBanPerks] = useState<boolean>(false);
  const [arenaHazard, setArenaHazard] = useState<ArenaHazardId>("none");
  const [isPrivateRoom, setIsPrivateRoom] = useState<boolean>(false);
  const [bestOf, setBestOf] = useState<1 | 3>(1);
  const [emoteBubble, setEmoteBubble] = useState<{
    id: string;
    seat: 0 | 1;
    emote: BattleEmoteId;
  } | null>(null);
  const seenEmoteIdsRef = useRef<Set<string>>(new Set());
  const emoteInitRoomRef = useRef<string | null>(null);
  const [inspectPlayerId, setInspectPlayerId] = useState<string | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    decks.find((d) => d.isActive)?.id ?? decks[0]?.id ?? "",
  );

  // Pre-match stake selection
  const [myStakedIds, setMyStakedIds] = useState<number[]>([]);
  const [acceptedWager, setAcceptedWager] = useState(false);

  // Chat & Report modal
  const [chatInput, setChatInput] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("insults");
  const [reportDetails, setReportDetails] = useState("");
  const [reportedMsgId, setReportedMsgId] = useState<string | undefined>(undefined);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Matchmaking state (Ranked / Casual) + prep countdown clock tick
  const [mmStatus, setMmStatus] = useState<MatchmakingStatus>({
    queued: false,
    mode: null,
    deckId: null,
    joinedAt: null,
    matchedRoomCode: null,
    counts: { ranked: 0, casual: 0 },
  });
  const [mmBusy, setMmBusy] = useState(false);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const serverOffsetRef = useRef(0);
  // Continuous matchmaking intent: never silently drops unless player explicitly cancels or matches.
  const mmIntentRef = useRef<{ mode: "ranked" | "casual"; deckId: string } | null>(null);
  const mmCancellingRef = useRef(false);
  const mmInFlightRef = useRef(false);
  const mmReqSeqRef = useRef(0);
  const dismissedRoomsRef = useRef<Set<string>>(new Set());

  const ownedMap = useMemo(
    () => new Map<number, number>(inventory.map((c) => [c.cardId, c.quantity])),
    [inventory],
  );
  const deckChecks = useMemo(() => {
    const map = new Map<string, { valid: boolean; hasExclusive: boolean }>();
    for (const d of decks) {
      map.set(d.id, {
        valid: validateDeck(d.mainCards, d.spCards, ownedMap).valid,
        hasExclusive: deckHasExclusiveCards(d.mainCards, d.spCards),
      });
    }
    return map;
  }, [decks, ownedMap]);
  const selectedDeck = decks.find((d) => d.id === selectedDeckId) ?? decks[0] ?? null;
  const selectedDeckCheck = selectedDeck
    ? (deckChecks.get(selectedDeck.id) ?? { valid: false, hasExclusive: false })
    : { valid: false, hasExclusive: false };

  // Keep selectedDeckId synced if decks load after mount
  useEffect(() => {
    if (!selectedDeckId && decks.length > 0) {
      setSelectedDeckId(decks.find((d) => d.isActive)?.id ?? decks[0]!.id);
    }
  }, [decks, selectedDeckId]);

  const pollRoom = useCallback(async (code: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(code)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as { ok: boolean; room?: PvpRoomView };
      if (data.ok && data.room) {
        if (data.room.serverNow) {
          serverOffsetRef.current = Date.parse(data.room.serverNow) - Date.now();
        }
        setRoom(data.room);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const enterMatchedRoom = useCallback(
    async (code: string): Promise<boolean> => {
      for (let attempt = 0; attempt < 3; attempt++) {
        const ok = await pollRoom(code);
        if (ok) return true;
        await new Promise((r) => setTimeout(r, 350));
      }
      return false;
    },
    [pollRoom],
  );

  const persistMmIntent = useCallback(
    (intent: { mode: "ranked" | "casual"; deckId: string } | null) => {
      mmIntentRef.current = intent;
      try {
        if (intent) {
          localStorage.setItem("cw-mm-queue-v1", JSON.stringify(intent));
        } else {
          localStorage.removeItem("cw-mm-queue-v1");
        }
      } catch {
        // ignore storage quota / privacy mode
      }
    },
    [],
  );

  const pollMatchmaking = useCallback(async () => {
    if (mmInFlightRef.current || mmCancellingRef.current) return;
    const seq = ++mmReqSeqRef.current;
    try {
      const res = await fetch("/api/card-warriors/matchmaking", { cache: "no-store" });
      if (seq !== mmReqSeqRef.current || mmInFlightRef.current || mmCancellingRef.current) return;
      const data = (await res.json()) as { ok?: boolean } & Partial<MatchmakingStatus>;
      if (!data.ok) return;
      const next: MatchmakingStatus = {
        queued: Boolean(data.queued),
        mode: data.mode === "ranked" || data.mode === "casual" ? data.mode : null,
        deckId: data.deckId ?? null,
        joinedAt: data.joinedAt ?? null,
        matchedRoomCode: data.matchedRoomCode ?? null,
        counts: {
          ranked: Number(data.counts?.ranked ?? 0),
          casual: Number(data.counts?.casual ?? 0),
        },
      };
      if (next.matchedRoomCode && !dismissedRoomsRef.current.has(next.matchedRoomCode)) {
        const entered = await enterMatchedRoom(next.matchedRoomCode);
        if (entered) {
          persistMmIntent(null);
          setMmStatus({ ...next, queued: false });
          cwAudio.playSpSummon();
          onNotify(t("mmMatchFoundToast"));
          return;
        }
        // Keep polling/retrying rather than leaving the user stranded out of both queue and room.
        setMmStatus((prev) => ({ ...prev, counts: next.counts }));
        return;
      }
      // If the player explicitly intended to search and did NOT cancel, never stop searching silently:
      // automatically re-register their ticket if a transient lag/cold-start dropped it.
      if (!next.queued && mmIntentRef.current && !mmCancellingRef.current && authenticated) {
        const intent = mmIntentRef.current;
        mmInFlightRef.current = true;
        try {
          const rejoinRes = await fetch("/api/card-warriors/matchmaking", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "join", mode: intent.mode, deckId: intent.deckId }),
          }).catch(() => null);
          if (rejoinRes?.ok && !mmCancellingRef.current) {
            const rejoined = (await rejoinRes.json()) as {
              ok?: boolean;
              status?: MatchmakingStatus;
            };
            if (rejoined.ok && rejoined.status) {
              if (
                rejoined.status.matchedRoomCode &&
                !dismissedRoomsRef.current.has(rejoined.status.matchedRoomCode)
              ) {
                const entered = await enterMatchedRoom(rejoined.status.matchedRoomCode);
                if (entered) {
                  persistMmIntent(null);
                  setMmStatus({ ...rejoined.status, queued: false });
                  cwAudio.playSpSummon();
                  onNotify(t("mmMatchFoundToast"));
                  return;
                }
              }
              setMmStatus(rejoined.status);
              return;
            }
          } else if (rejoinRes && rejoinRes.status === 400) {
            persistMmIntent(null);
            setMmStatus({ ...next, queued: false });
            return;
          }
        } finally {
          mmInFlightRef.current = false;
        }
        // Keep searching UI active even if network hiccup occurred
        setMmStatus((prev) => ({
          ...prev,
          queued: true,
          mode: intent.mode,
          deckId: intent.deckId,
          counts: next.counts,
        }));
        return;
      }
      setMmStatus({ ...next, matchedRoomCode: null });
    } catch {
      // Never drop search on transient network hiccup
    }
  }, [authenticated, enterMatchedRoom, onNotify, persistMmIntent, t]);

  // Resume active matchmaking search across page reloads or tab switches
  useEffect(() => {
    if (!authenticated || room) return;
    try {
      const saved = localStorage.getItem("cw-mm-queue-v1");
      if (saved && !mmIntentRef.current) {
        const parsed = JSON.parse(saved) as { mode?: string; deckId?: string };
        if ((parsed.mode === "ranked" || parsed.mode === "casual") && parsed.deckId) {
          mmIntentRef.current = { mode: parsed.mode, deckId: parsed.deckId };
          setMmStatus((prev) => ({
            ...prev,
            queued: true,
            mode: parsed.mode === "casual" ? "casual" : "ranked",
            deckId: parsed.deckId ?? null,
          }));
        }
      }
    } catch {
      // ignore
    }
  }, [authenticated, room]);

  // Poll matchmaking status & live queue counts while in lobby
  useEffect(() => {
    if (room) return;
    void pollMatchmaking();
    const intervalMs = mmStatus.queued ? 1200 : 8000;
    const id = setInterval(() => {
      void pollMatchmaking();
    }, intervalMs);
    return () => clearInterval(id);
  }, [room, mmStatus.queued, pollMatchmaking]);

  // Smooth tick for matchmaking elapsed seconds and 30s pre-match countdown ring
  useEffect(() => {
    const needTick = Boolean(
      mmStatus.queued || (room?.status === "waiting" && room.prepDeadlineAt),
    );
    if (!needTick) return;
    setClockNow(Date.now());
    const id = setInterval(() => setClockNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [mmStatus.queued, room?.status, room?.prepDeadlineAt]);

  const handleJoinMatchmaking = useCallback(
    async (mode: "ranked" | "casual") => {
      if (!authenticated) {
        onNotify(t("errSignInRequired"), true);
        return;
      }
      if (!isAdmin && pvpCooldownUntil && new Date(pvpCooldownUntil).getTime() > Date.now()) {
        onNotify(t("errRagequitCooldown"), true);
        return;
      }
      if (!selectedDeck || !selectedDeckCheck.valid) {
        onNotify(t("mmInvalidDeckToast"), true);
        return;
      }
      if (mode === "ranked" && selectedDeckCheck.hasExclusive) {
        onNotify(t("mmExclusiveBlockedToast"), true);
        return;
      }
      setPvpSubTab("arena");
      mmCancellingRef.current = false;
      mmInFlightRef.current = true;
      ++mmReqSeqRef.current;
      persistMmIntent({ mode, deckId: selectedDeck.id });
      setMmBusy(true);
      try {
        cwAudio.playClick();
        const res = await fetch("/api/card-warriors/matchmaking", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "join", mode, deckId: selectedDeck.id }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          status?: MatchmakingStatus;
          error?: string;
        };
        if (!data.ok || !data.status) {
          persistMmIntent(null);
          onNotify(
            data.error === "ragequit_cooldown_active"
              ? t("errRagequitCooldown")
              : data.error === "exclusive_cards_not_allowed"
                ? t("mmExclusiveBlockedToast")
                : t("mmInvalidDeckToast"),
            true,
          );
          return;
        }
        setMmStatus(data.status);
        if (data.status.matchedRoomCode) {
          dismissedRoomsRef.current.delete(data.status.matchedRoomCode);
          const entered = await enterMatchedRoom(data.status.matchedRoomCode);
          if (entered) {
            persistMmIntent(null);
            setMmStatus({ ...data.status, queued: false });
            cwAudio.playSpSummon();
            onNotify(t("mmMatchFoundToast"));
          } else {
            persistMmIntent({ mode, deckId: selectedDeck.id });
          }
        }
      } finally {
        mmInFlightRef.current = false;
        setMmBusy(false);
      }
    },
    [
      authenticated,
      enterMatchedRoom,
      isAdmin,
      onNotify,
      persistMmIntent,
      pvpCooldownUntil,
      selectedDeck,
      selectedDeckCheck.hasExclusive,
      selectedDeckCheck.valid,
      t,
    ],
  );

  // Quick-launch matchmaking straight from the Hub menu button
  useEffect(() => {
    if (!quickQueueMode || room) return;
    onConsumeQuickQueue?.();
    void handleJoinMatchmaking(quickQueueMode);
  }, [quickQueueMode, room, onConsumeQuickQueue, handleJoinMatchmaking]);

  const handleLeaveMatchmaking = async () => {
    mmCancellingRef.current = true;
    mmInFlightRef.current = true;
    ++mmReqSeqRef.current;
    persistMmIntent(null);
    setMmBusy(true);
    try {
      const res = await fetch("/api/card-warriors/matchmaking", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "leave" }),
      });
      const data = (await res.json()) as { ok: boolean; status?: MatchmakingStatus };
      if (data.ok && data.status) setMmStatus(data.status);
    } finally {
      mmInFlightRef.current = false;
      mmCancellingRef.current = false;
      setMmBusy(false);
    }
  };

  // Auto-join invite link code when present
  useEffect(() => {
    if (!initialInviteCode || room) return;
    const code = initialInviteCode.trim().toUpperCase();
    if (!code) return;
    if (authenticated) {
      fetch(`/api/card-warriors/rooms/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "join", deckId: selectedDeckId || undefined }),
      })
        .then((r) => r.json())
        .then((d: { ok: boolean; room?: PvpRoomView }) => {
          if (d.ok && d.room) setRoom(d.room);
          else pollRoom(code);
        })
        .catch(() => {});
    } else {
      pollRoom(code);
    }
  }, [initialInviteCode, authenticated, room, selectedDeckId, pollRoom]);

  // Auto-open spectator room when `?spectate=CODE` is present
  useEffect(() => {
    if (!initialSpectateCode || room) return;
    const code = initialSpectateCode.trim().toUpperCase();
    if (code) void pollRoom(code);
  }, [initialSpectateCode, room, pollRoom]);

  const handleJoinTournament = async () => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/tournaments", { method: "POST" });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        onNotify(
          data.error === "insufficient_zeni"
            ? t("errInsufficientZeni")
            : data.error === "already_registered"
              ? t("tournamentAlreadyIn")
              : t("tournamentJoinFailed"),
          true,
        );
        return;
      }
      cwAudio.playSpSummon();
      onNotify(t("tournamentJoinedSuccess"));
      await onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceTournament = async (matchIndex: number, winnerId: string) => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/tournaments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "advance", matchIndex, winnerId }),
      });
      const data = (await res.json()) as { ok?: boolean };
      if (data.ok) {
        cwAudio.playSpSummon();
        onNotify(t("tournamentAdvancedToast"));
        await onRefreshGlobal();
      } else {
        onNotify(t("tournamentJoinFailed"), true);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopySpectate = async () => {
    if (!room || typeof window === "undefined") return;
    const url = `${window.location.origin}/card-warriors?spectate=${encodeURIComponent(room.code)}`;
    try {
      await navigator.clipboard.writeText(url);
      onNotify(t("spectateLinkCopied"));
    } catch {
      onNotify(url);
    }
  };

  // Fast 1.2s polling while inside a room
  useEffect(() => {
    if (!room) return;
    const id = setInterval(() => {
      void pollRoom(room.code);
    }, 1200);
    return () => clearInterval(id);
  }, [room?.code, pollRoom]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [room?.messages.length]);

  const handleCreateRoom = async () => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/rooms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          deckId: selectedDeckId || undefined,
          wager: {
            mode: wagerMode,
            zeniAmount: wagerMode === "zeni" || wagerMode === "combined" ? wagerZeni : 0,
            cardCount:
              wagerMode === "staked_cards" || wagerMode === "combined" ? wagerCardCount : 0,
            allowWinnerChoice:
              wagerMode === "winner_choice" || (wagerMode === "combined" && wagerAllowChoice),
            startingHp,
            startingEnergy,
            turnSeconds: roomTurnSeconds,
            drawPerTurn,
            maxRarity,
            banSpDeck,
            banEvents,
            banPerks,
            arenaHazard,
            isPrivate: isPrivateRoom,
            allowExclusiveCards,
            bestOf,
          },
        }),
      });
      const data = (await res.json()) as { ok: boolean; room?: PvpRoomView; error?: string };
      if (!data.ok || !data.room) {
        onNotify(
          data.error === "ragequit_cooldown_active"
            ? t("errRagequitCooldown")
            : data.error === "exclusive_cards_not_allowed"
              ? t("errExclusiveCardsNotAllowed")
              : data.error === "events_banned_in_room"
                ? t("errEventsBannedInRoom")
                : data.error === "rarity_cap_exceeded"
                  ? t("errRarityCapExceeded")
                  : t("errRoomCreateFailed"),
          true,
        );
        return;
      }
      persistMmIntent(null);
      setRoom(data.room);
      setMyStakedIds([]);
      setAcceptedWager(false);
      onNotify(t("roomCreatedSuccess"));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (code: string) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(clean)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "join", deckId: selectedDeckId || undefined }),
      });
      const data = (await res.json()) as { ok: boolean; room?: PvpRoomView; error?: string };
      if (!data.ok || !data.room) {
        onNotify(t("errRoomJoinFailed"), true);
        return;
      }
      persistMmIntent(null);
      setRoom(data.room);
      setMyStakedIds([]);
      setAcceptedWager(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!room || typeof window === "undefined") return;
    const url = `${window.location.origin}/card-warriors?invite=${encodeURIComponent(room.code)}`;
    try {
      await navigator.clipboard.writeText(url);
      onNotify(t("inviteCopiedSuccess"));
    } catch {
      onNotify(url);
    }
  };

  const handleConfirmSetup = async (ready: boolean) => {
    if (!room) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(room.code)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "setup",
          deckId: selectedDeckId || undefined,
          stakedCardIds: myStakedIds,
          acceptedWager: room.wager.mode === "none" ? true : acceptedWager,
          ready,
        }),
      });
      const data = (await res.json()) as { ok: boolean; room?: PvpRoomView; error?: string };
      if (!data.ok) {
        onNotify(
          data.error === "exclusive_cards_not_allowed"
            ? t("errExclusiveCardsNotAllowed")
            : data.error === "events_banned_in_room"
              ? t("errEventsBannedInRoom")
              : data.error === "rarity_cap_exceeded"
                ? t("errRarityCapExceeded")
                : data.error === "host_invalid_deck" || data.error === "guest_invalid_deck"
                  ? t("errPvpInvalidDeck")
                  : t("errRoomSetupFailed"),
          true,
        );
        return;
      }
      if (data.room) setRoom(data.room);
    } finally {
      setBusy(false);
    }
  };

  const handleBattleAction = async (action: BattleAction) => {
    if (!room) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(room.code)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "battle",
          battleAction: action,
          expectedActionSeq: room.actionSeq,
        }),
      });
      const data = (await res.json()) as { ok: boolean; room?: PvpRoomView; error?: string };
      if (data.ok && data.room) {
        setRoom(data.room);
        if (data.room.status === "finished" || data.room.status === "trophy_pending") {
          await onRefreshGlobal();
        }
      } else if (data.error) {
        const msgKey =
          data.error === "rate_limited"
            ? "errPvpRateLimited"
            : data.error === "stale_action_sequence"
              ? "errPvpStaleAction"
              : "errBattleActionInvalid";
        onNotify(t(msgKey), true);
        await pollRoom(room.code);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAdminCheat = async (cheat: AdminCheatCommand) => {
    if (!room || !isAdmin) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(room.code)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "cheat", cheat }),
      });
      const data = (await res.json()) as { ok: boolean; room?: PvpRoomView; error?: string };
      if (data.ok && data.room) {
        setRoom(data.room);
        if (data.room.status === "finished" || data.room.status === "trophy_pending") {
          await onRefreshGlobal();
        }
      } else {
        onNotify(t("adminCheat.errFailed"), true);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleClaimTimeout = async () => {
    if (!room) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(room.code)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "claim_timeout" }),
      });
      const data = (await res.json()) as { ok: boolean; room?: PvpRoomView };
      if (data.ok && data.room) {
        setRoom(data.room);
        onNotify(t("timeoutWinClaimedSuccess"));
        await onRefreshGlobal();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleClaimTrophy = async (cardId: number) => {
    if (!room) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(room.code)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "claim_trophy", cardId }),
      });
      const data = (await res.json()) as { ok: boolean; room?: PvpRoomView };
      if (data.ok && data.room) {
        setRoom(data.room);
        onNotify(t("trophyClaimedSuccess"));
        await onRefreshGlobal();
      }
    } finally {
      setBusy(false);
    }
  };

  // Detect incoming quick-reaction Dragon Ball emotes from room chat (never replay old ones on join)
  useEffect(() => {
    if (!room) {
      emoteInitRoomRef.current = null;
      seenEmoteIdsRef.current.clear();
      return;
    }
    if (emoteInitRoomRef.current !== room.code) {
      emoteInitRoomRef.current = room.code;
      seenEmoteIdsRef.current = new Set(room.messages.map((m) => m.id));
      return;
    }
    for (const msg of room.messages) {
      if (seenEmoteIdsRef.current.has(msg.id)) continue;
      seenEmoteIdsRef.current.add(msg.id);
      const emote = parseBattleEmote(msg.body);
      if (emote) {
        const seat: 0 | 1 = msg.senderId === room.host.userId ? 0 : 1;
        setEmoteBubble({ id: msg.id, seat, emote });
        setTimeout(() => setEmoteBubble((cur) => (cur?.id === msg.id ? null : cur)), 2900);
      }
    }
  }, [room]);

  const handleSendChat = async (textOverride?: string) => {
    if (!room) return;
    const msg = (textOverride ?? chatInput).trim();
    if (!msg) return;
    if (!textOverride) setChatInput("");
    const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(room.code)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "chat", message: msg }),
    });
    if (res.ok) {
      await pollRoom(room.code);
    } else if (res.status === 429) {
      onNotify(t("errPvpChatRateLimited"), true);
    }
  };

  const handleSubmitReport = async () => {
    if (!room) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/card-warriors/rooms/${encodeURIComponent(room.code)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "report",
          reason: t(`reportReasons.${reportReason}`),
          details: reportDetails,
          reportedMessageId: reportedMsgId,
        }),
      });
      if (res.ok) {
        onNotify(t("reportSubmittedSuccess"));
        setReportOpen(false);
        setReportDetails("");
        setReportedMsgId(undefined);
      } else {
        onNotify(t("errReportFailed"), true);
      }
    } finally {
      setBusy(false);
    }
  };

  const availableStakeCards = inventory.filter((c) => c.quantity - c.lockedQuantity > 0);

  // --- ROOM LOBBY OR ACTIVE MATCH ---
  if (room) {
    const isHost = room.host.userId === myUserId;
    const isGuest = room.guest?.userId === myUserId;
    const viewerIdx: 0 | 1 = isGuest ? 1 : 0;
    const inviteLink =
      typeof window !== "undefined"
        ? `${window.location.origin}/card-warriors?invite=${room.code}`
        : `/card-warriors?invite=${room.code}`;

    return (
      <div className="space-y-4">
        {/* Room Header Bar with Invite Link + Report Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400/50 bg-slate-900/95 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-black text-slate-950">
              {room.code}
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 text-[10px] font-black uppercase ${
                room.matchMode === "ranked"
                  ? "border border-amber-400/60 bg-amber-500/20 text-amber-200"
                  : room.matchMode === "casual"
                    ? "border border-sky-400/60 bg-sky-500/20 text-sky-200"
                    : "border border-white/20 bg-white/10 text-slate-200"
              }`}
            >
              {t(`pvpMatchMode.${room.matchMode}`)}
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="cw-btn-sky px-3 py-1 text-xs"
            >
              {t("btnCopyInviteLink")}
            </button>
            <button
              type="button"
              onClick={handleCopySpectate}
              className="cw-btn-ghost px-3 py-1 text-xs"
            >
              {t("btnCopySpectateLink")}
            </button>
            <span className="hidden max-w-[260px] truncate text-[11px] text-slate-400 md:inline">
              {inviteLink}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {(isHost || isGuest) && room.guest && (
              <button
                type="button"
                onClick={() => {
                  setReportedMsgId(undefined);
                  setReportOpen(true);
                }}
                className="rounded-lg border border-rose-500/60 bg-rose-950/80 px-3 py-1.5 text-xs font-black uppercase text-rose-200 hover:bg-rose-900"
              >
                {t("btnReportPlayer")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                dismissedRoomsRef.current.add(room.code);
                persistMmIntent(null);
                setRoom(null);
              }}
              className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
            >
              {t("btnLeaveRoom")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
          {/* Left: Pre-Match Wager Setup OR Live Battle Arena OR Trophy Picker */}
          <div>
            {room.status === "waiting" &&
              (() => {
                const prepMs = room.prepDeadlineAt
                  ? Math.max(
                      0,
                      Date.parse(room.prepDeadlineAt) - (clockNow + serverOffsetRef.current),
                    )
                  : null;
                const prepSec = prepMs !== null ? Math.ceil(prepMs / 1000) : null;
                const prepPct = prepMs !== null ? Math.max(0, Math.min(1, prepMs / 30_000)) : 0;
                const prepCircumference = 2 * Math.PI * 34;
                const prepStroke =
                  prepSec !== null && prepSec <= 8
                    ? "#fb7185"
                    : prepSec !== null && prepSec <= 16
                      ? "#fbbf24"
                      : "#38bdf8";
                const myParticipant = isHost ? room.host : isGuest ? room.guest : null;

                return (
                  <div className="space-y-4 rounded-2xl border-2 border-amber-400/35 bg-slate-900/92 p-5 shadow-2xl">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                            room.matchMode === "ranked"
                              ? "border border-amber-400/60 bg-amber-500/20 text-amber-200"
                              : room.matchMode === "casual"
                                ? "border border-sky-400/60 bg-sky-500/20 text-sky-200"
                                : "border border-white/20 bg-white/10 text-slate-200"
                          }`}
                        >
                          {t(`pvpMatchMode.${room.matchMode}`)}
                        </span>
                        <h3 className="cw-comic-title mt-1 text-2xl text-amber-300">
                          {t("pvpPreMatchTitle")}
                        </h3>
                        {prepSec !== null && (
                          <p className="text-xs font-semibold text-sky-200">
                            {t("prepAutoStartHint")}
                          </p>
                        )}
                      </div>

                      {prepSec !== null && (
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                              {t("prepCountdownLabel")}
                            </div>
                            <div
                              className={`text-sm font-black ${
                                prepSec <= 8
                                  ? "text-rose-400"
                                  : prepSec <= 16
                                    ? "text-amber-300"
                                    : "text-sky-300"
                              }`}
                            >
                              {t("prepSecondsValue", { seconds: prepSec })}
                            </div>
                          </div>
                          <div className="cw-prep-countdown-ring">
                            <svg width="78" height="78" className="-rotate-90">
                              <circle
                                cx="39"
                                cy="39"
                                r="34"
                                fill="none"
                                stroke="rgba(255,255,255,0.12)"
                                strokeWidth="6"
                              />
                              <circle
                                cx="39"
                                cy="39"
                                r="34"
                                fill="none"
                                stroke={prepStroke}
                                strokeWidth="6"
                                strokeLinecap="round"
                                strokeDasharray={prepCircumference}
                                strokeDashoffset={prepCircumference * (1 - prepPct)}
                                style={{
                                  transition: "stroke-dashoffset 220ms linear, stroke 180ms ease",
                                }}
                              />
                            </svg>
                            <span className="absolute text-xl font-black tabular-nums text-white">
                              {`${prepSec}`}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* VS Banner */}
                    <div className="cw-pvp-vs-banner">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-sky-400 bg-slate-900 text-sm font-black text-sky-200">
                          {room.host.avatar ? (
                            <img
                              src={room.host.avatar}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            room.host.username.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-black uppercase text-sky-300">
                            {t("hostLabel")}
                          </div>
                          <div className="truncate text-base font-black text-white">
                            {room.host.username}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">
                            {room.host.deckName ?? ""}
                          </div>
                          <div
                            className={`mt-0.5 text-[11px] font-black ${
                              room.host.ready ? "text-lime-300" : "text-amber-200"
                            }`}
                          >
                            {room.host.ready ? t("statusReady") : t("statusPreparing")}
                          </div>
                        </div>
                      </div>

                      <div className="cw-pvp-vs-badge">{t("pvpVsBadge")}</div>

                      <div className="flex flex-row-reverse items-center gap-3 text-right">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-rose-400 bg-slate-900 text-sm font-black text-rose-200">
                          {room.guest?.avatar ? (
                            <img
                              src={room.guest.avatar}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            (room.guest?.username ?? "??").slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-black uppercase text-rose-300">
                            {t("guestLabel")}
                          </div>
                          <div className="truncate text-base font-black text-white">
                            {room.guest ? room.guest.username : t("waitingForOpponent")}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">
                            {room.guest?.deckName ?? ""}
                          </div>
                          {room.guest && (
                            <div
                              className={`mt-0.5 text-[11px] font-black ${
                                room.guest.ready ? "text-lime-300" : "text-amber-200"
                              }`}
                            >
                              {room.guest.ready ? t("statusReady") : t("statusPreparing")}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Wager Summary Banner */}
                    <div className="rounded-xl border border-amber-400/40 bg-slate-950/90 p-3 text-xs">
                      <div className="font-black uppercase text-amber-300">
                        {t(`wagerMode.${room.wager.mode}`)}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 text-slate-200">
                        <span>{t("wagerHpSummary", { hp: room.wager.startingHp })}</span>
                        {(room.wager.startingEnergy ?? 1) > 1 && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-black text-amber-200">
                            {t("roomEnergyBadge", { n: room.wager.startingEnergy ?? 1 })}
                          </span>
                        )}
                        {room.wager.turnSeconds && (
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-black text-sky-200">
                            {t("roomTimerBadge", { sec: room.wager.turnSeconds })}
                          </span>
                        )}
                        {room.wager.bestOf === 3 && (
                          <span className="rounded bg-fuchsia-500/25 px-1.5 py-0.5 font-black text-fuchsia-200">
                            {t("pvpBo3Badge")}
                          </span>
                        )}
                        {room.wager.drawPerTurn === 2 && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-black text-emerald-200">
                            {t("roomDrawBadge", { n: 2 })}
                          </span>
                        )}
                        {room.wager.maxRarity && room.wager.maxRarity > 0 && (
                          <span className="rounded bg-orange-500/20 px-1.5 py-0.5 font-black text-orange-200">
                            {t("roomRarityBadge", { max: room.wager.maxRarity })}
                          </span>
                        )}
                        {room.wager.banSpDeck && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-black text-rose-200">
                            {t("roomBanSpBadge")}
                          </span>
                        )}
                        {room.wager.banEvents && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-black text-rose-200">
                            {t("roomBanEventsBadge")}
                          </span>
                        )}
                        {room.wager.zeniAmount > 0 && (
                          <span className="font-bold text-amber-300">
                            {t("wagerZeniSummary", { amount: room.wager.zeniAmount })}
                          </span>
                        )}
                        {room.wager.cardCount > 0 && (
                          <span className="font-bold text-rose-300">
                            {t("wagerCardsSummary", { count: room.wager.cardCount })}
                          </span>
                        )}
                        {room.wager.allowWinnerChoice && (
                          <span className="font-bold text-fuchsia-300">
                            {t("wagerWinnerChoiceSummary")}
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 font-black ${
                            room.wager.allowExclusiveCards
                              ? "bg-fuchsia-500/25 text-fuchsia-200"
                              : "bg-sky-500/20 text-sky-200"
                          }`}
                        >
                          {room.wager.allowExclusiveCards
                            ? t("pvpExclusiveAllowedBadge")
                            : t("pvpExclusiveStandardBadge")}
                        </span>
                      </div>
                    </div>

                    {/* My Deck & Staked Cards Selection */}
                    {(isHost || isGuest) && (
                      <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/75 p-4">
                        <label className="block text-xs font-bold text-slate-200">
                          {t("selectBattleDeckLabel")}
                          <select
                            value={selectedDeckId}
                            onChange={(e) => setSelectedDeckId(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                          >
                            {decks.map((d) => {
                              const check = deckChecks.get(d.id);
                              return (
                                <option key={d.id} value={d.id}>
                                  {t("pvpDeckOptionLabel", {
                                    name: d.name,
                                    main: d.mainCards.length,
                                    mainMax: MAIN_DECK_SIZE,
                                    sp: d.spCards.length,
                                    spMax: MAX_SP_DECK_SIZE,
                                    exclusive: check?.hasExclusive ? 1 : 0,
                                  })}
                                </option>
                              );
                            })}
                          </select>
                        </label>

                        {room.wager.cardCount > 0 && (
                          <div>
                            <div className="mb-2 text-xs font-black text-rose-300">
                              {t("selectStakedCardsPrompt", {
                                selected: myStakedIds.length,
                                required: room.wager.cardCount,
                              })}
                            </div>
                            <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto p-1">
                              {availableStakeCards.slice(0, 40).map((rec) => {
                                const c = CARD_BY_ID.get(rec.cardId);
                                if (!c) return null;
                                const isPicked = myStakedIds.includes(rec.cardId);
                                return (
                                  <CwCardVisual
                                    key={`stake-${rec.cardId}`}
                                    card={c}
                                    size="xs"
                                    selected={isPicked}
                                    onClick={() => {
                                      setMyStakedIds((prev) => {
                                        if (prev.includes(rec.cardId)) {
                                          return prev.filter((id) => id !== rec.cardId);
                                        }
                                        if (prev.length >= room.wager.cardCount) return prev;
                                        return [...prev, rec.cardId];
                                      });
                                    }}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {room.wager.mode !== "none" && (
                          <label className="flex items-center gap-2 text-xs font-bold text-amber-200">
                            <input
                              type="checkbox"
                              checked={acceptedWager}
                              onChange={(e) => setAcceptedWager(e.target.checked)}
                              className="h-4 w-4 accent-amber-400"
                            />
                            <span>{t("acceptWagerCheckbox")}</span>
                          </label>
                        )}

                        <button
                          type="button"
                          disabled={
                            busy ||
                            (room.wager.mode !== "none" && !acceptedWager) ||
                            myStakedIds.length < room.wager.cardCount
                          }
                          onClick={() => handleConfirmSetup(!myParticipant?.ready)}
                          className={`w-full rounded-xl py-3 text-sm font-black uppercase shadow-lg transition disabled:opacity-40 ${
                            myParticipant?.ready
                              ? "border-2 border-lime-400 bg-lime-950/60 text-lime-200 hover:bg-lime-900/60"
                              : "bg-lime-400 text-slate-950 hover:bg-lime-300"
                          }`}
                        >
                          {myParticipant?.ready ? t("statusReady") : t("btnReadyForDuel")}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

            {(room.status === "playing" || room.status === "finished") && room.battle && (
              <CwBattleArena
                battle={room.battle}
                viewerIndex={viewerIdx}
                readOnly={!isHost && !isGuest}
                isAdmin={isAdmin}
                isPvp
                arenaTheme="tournament_power"
                seenCardIds={seenCardIds}
                onCardsSeen={onCardsSeen}
                emoteBubble={emoteBubble}
                onSendEmote={
                  isHost || isGuest
                    ? (em) => {
                        void handleSendChat(encodeBattleEmote(em));
                      }
                    : undefined
                }
                busy={busy}
                turnDeadlineAt={room.turnDeadlineAt}
                serverNow={room.serverNow}
                turnSeconds={room.turnSeconds}
                afkStrikes={room.afkStrikes}
                afkStrikesToForfeit={afkStrikesToForfeit}
                disconnected={room.disconnected}
                disconnectSeconds={room.disconnectSeconds}
                timeoutClaimable={room.timeoutClaimable}
                onClaimTimeout={handleClaimTimeout}
                onAdminCheat={isAdmin ? handleAdminCheat : undefined}
                onAction={handleBattleAction}
                onRematch={() => {
                  dismissedRoomsRef.current.add(room.code);
                  persistMmIntent(null);
                  setRoom(null);
                  void handleCreateRoom();
                }}
                onExit={() => {
                  dismissedRoomsRef.current.add(room.code);
                  persistMmIntent(null);
                  setRoom(null);
                }}
              />
            )}

            {/* Winner's Choice Trophy Picker */}
            {room.status === "trophy_pending" && (
              <div className="space-y-4 rounded-2xl border-2 border-amber-400 bg-slate-900/95 p-5">
                <h3 className="cw-comic-title text-2xl text-amber-300">{t("trophyPickerTitle")}</h3>
                {room.winnerUserId === myUserId ? (
                  <>
                    <p className="text-sm text-slate-200">{t("trophyPickerWinnerDesc")}</p>
                    <div className="grid grid-cols-2 place-items-center gap-3 sm:grid-cols-4 md:grid-cols-5">
                      {room.loserEligibleTrophyCards.map((item) => {
                        const c = CARD_BY_ID.get(item.cardId);
                        if (!c) return null;
                        return (
                          <div
                            key={`trophy-${item.cardId}`}
                            className="flex flex-col items-center gap-1"
                          >
                            <CwCardVisual
                              card={c}
                              size="sm"
                              playable
                              onClick={() => handleClaimTrophy(item.cardId)}
                            />
                            <span className="max-w-[96px] truncate text-[11px] font-bold text-white">
                              {c.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-amber-200">{t("trophyPickerWaitingLoser")}</p>
                )}
              </div>
            )}
          </div>

          {/* Right Sidebar: Live Room Chat + Message Reporting */}
          <div className="cw-pvp-chat-shell flex h-[540px] flex-col p-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-black uppercase text-amber-300">
                {t("roomChatTitle")}
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                {t("roomChatCount", { count: room.messages.length })}
              </span>
            </div>

            <div className="my-2 flex-1 space-y-2 overflow-y-auto pr-1">
              {room.messages.map((m) => {
                const isOpp = !m.isSystem && m.senderId !== myUserId;
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl p-2 text-xs ${
                      m.isSystem
                        ? "bg-amber-500/15 text-amber-200"
                        : isOpp
                          ? "bg-rose-950/60 text-slate-100"
                          : "bg-sky-950/70 text-slate-100"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-white">{m.senderName}</span>
                      {isOpp && (
                        <button
                          type="button"
                          onClick={() => {
                            setReportedMsgId(m.id);
                            setReportOpen(true);
                          }}
                          className="text-[10px] font-bold text-rose-300 underline hover:text-rose-200"
                        >
                          {t("btnReportShort")}
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 break-words">
                      {(() => {
                        const em = parseBattleEmote(m.body);
                        return em ? t(`emotes.${em}`) : m.body;
                      })()}
                    </p>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Dragon Ball Callouts */}
            <div className="mb-2 flex flex-wrap gap-1">
              {(["callout1", "callout2", "callout3"] as const).map((ck) => (
                <button
                  key={ck}
                  type="button"
                  onClick={() => handleSendChat(t(`quickChat.${ck}`))}
                  className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-white/20"
                >
                  {t(`quickChat.${ck}`)}
                </button>
              ))}
            </div>

            {/* Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendChat();
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t("chatInputPlaceholder")}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-300"
              >
                {t("btnSend")}
              </button>
            </form>
          </div>
        </div>

        {/* Report Opponent Modal */}
        {reportOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
            onClick={() => setReportOpen(false)}
          >
            <div
              className="w-full max-w-md space-y-3 rounded-2xl border-2 border-rose-500 bg-slate-900 p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="cw-comic-title text-xl text-rose-300">{t("reportModalTitle")}</h3>
              <p className="text-xs text-slate-300">{t("reportModalDesc")}</p>

              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="insults">{t("reportReasons.insults")}</option>
                <option value="harassment">{t("reportReasons.harassment")}</option>
                <option value="cheating">{t("reportReasons.cheating")}</option>
                <option value="other">{t("reportReasons.other")}</option>
              </select>

              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder={t("reportDetailsPlaceholder")}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-lg bg-white/10 px-4 py-2 text-xs font-bold text-white"
                >
                  {t("close")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSubmitReport}
                  className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-black uppercase text-white hover:bg-rose-400"
                >
                  {t("btnSubmitReport")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- PVP LOBBY (CREATE ROOM WITH WAGERS / JOIN / LEADERBOARD / ANTI-RAGEQUIT STATUS) ---
  const hasCooldown = Boolean(
    !isAdmin && pvpCooldownUntil && new Date(pvpCooldownUntil).getTime() > Date.now(),
  );

  return (
    <div className="space-y-4">
      {/* Sub-tabs: Arena Rooms vs Weekly Tenkaichi Tournament vs PvP Leaderboard */}
      <div className="cw-panel-card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setPvpSubTab("arena");
            }}
            className={`px-4 py-2 text-xs ${pvpSubTab === "arena" ? "cw-btn-gold" : "cw-btn-ghost"}`}
          >
            {t("pvpTabRooms")}
          </button>
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setPvpSubTab("tournament");
            }}
            className={`px-4 py-2 text-xs ${
              pvpSubTab === "tournament" ? "cw-btn-rose" : "cw-btn-ghost"
            }`}
          >
            {t("pvpTabTournament", {
              count: tournament?.entrants.length ?? 0,
              max: tournament?.maxPlayers ?? 8,
            })}
          </button>
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setPvpSubTab("leaderboard");
            }}
            className={`px-4 py-2 text-xs ${
              pvpSubTab === "leaderboard" ? "cw-btn-sky" : "cw-btn-ghost"
            }`}
          >
            {t("pvpTabLeaderboard", { count: leaderboard.length })}
          </button>
        </div>

        <span className="cw-badge-gold px-2.5 py-1 text-[11px]">{t("antiCheatBadge")}</span>
      </div>

      {hasCooldown && (
        <div className="rounded-xl border-2 border-rose-500 bg-rose-950/90 p-3 text-xs font-bold text-rose-200">
          {t("errRagequitCooldown")}
        </div>
      )}

      {pvpSubTab === "tournament" ? (
        <div className="space-y-4">
          <div className="cw-panel-accent flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <span className="cw-badge-lime px-2.5 py-0.5 text-[10px] uppercase">
                {t("tournamentWeekBadge", { week: tournament?.weekNumber ?? 1 })}
              </span>
              <h3 className="cw-comic-title mt-1 text-2xl text-amber-300">
                {t("tournamentTitle")}
              </h3>
              <p className="text-xs text-slate-300">
                {t("tournamentSubtitle", {
                  fee: (tournament?.entryFeeZeni ?? 15000).toLocaleString(locale),
                  prize: (tournament?.prizePoolZeni ?? 30000).toLocaleString(locale),
                })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-amber-400/50 bg-slate-950 px-4 py-2 text-right">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  {t("tournamentPrizePoolLabel")}
                </div>
                <div className="text-lg font-black text-amber-300">
                  {t("zeniAmount", {
                    amount: (tournament?.prizePoolZeni ?? 30000).toLocaleString(locale),
                  })}
                </div>
              </div>
              <button
                type="button"
                disabled={
                  busy ||
                  !authenticated ||
                  tournament?.status !== "open" ||
                  Boolean(tournament?.entrants.some((e) => e.userId === myUserId))
                }
                onClick={handleJoinTournament}
                className="cw-btn-gold px-4 py-2.5 text-xs"
              >
                {tournament?.entrants.some((e) => e.userId === myUserId)
                  ? t("tournamentRegisteredBtn")
                  : t("tournamentJoinBtn", {
                      fee: (tournament?.entryFeeZeni ?? 15000).toLocaleString(locale),
                    })}
              </button>
            </div>
          </div>

          {/* 8-Player Elimination Bracket Grid (QF -> SF -> Final) */}
          {tournament?.championName && (
            <div className="rounded-xl border-2 border-amber-400 bg-amber-500/15 px-4 py-2.5 text-center text-sm font-black uppercase text-amber-200">
              {t("tournamentChampionBanner", { name: tournament.championName })}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {([1, 2, 3] as const).map((roundNum) => {
              const matches = (tournament?.bracket ?? []).filter((m) => m.round === roundNum);
              return (
                <div key={`round-${roundNum}`} className="cw-panel-card space-y-2.5 p-3.5">
                  <div className="cw-comic-title text-base text-amber-300">
                    {t(`tournamentRound.${roundNum}`)}
                  </div>
                  {matches.map((m) => {
                    const realIdx = tournament?.bracket.indexOf(m) ?? -1;
                    return (
                      <div
                        key={m.matchId}
                        className="space-y-1.5 rounded-xl border border-white/15 bg-slate-950/90 p-2.5 text-xs"
                      >
                        {([m.playerA, m.playerB] as const).map((pl, pIdx) => {
                          const isWinner = Boolean(pl && m.winnerId === pl.userId);
                          return (
                            <div
                              key={`${m.matchId}-${pIdx}`}
                              className={`flex items-center justify-between gap-2 rounded px-2.5 py-1.5 font-bold ${
                                isWinner
                                  ? "border border-lime-400/60 bg-lime-500/20 text-lime-200"
                                  : "bg-white/5 text-white"
                              }`}
                            >
                              <span className="truncate">
                                {pl ? pl.username : t("tournamentSlotOpen")}
                              </span>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {pl && (
                                  <span className="text-[10px] text-amber-300">
                                    {pl.rankPoints}
                                  </span>
                                )}
                                {isAdmin && pl && realIdx >= 0 && !m.winnerId && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleAdvanceTournament(realIdx, pl.userId)}
                                    className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950 hover:bg-amber-300"
                                  >
                                    {t("tournamentAdvanceBtn")}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ) : pvpSubTab === "leaderboard" ? (
        <div className="cw-panel-card overflow-x-auto p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="cw-comic-title text-2xl text-amber-300">{t("leaderboardTitle")}</h3>
            <input
              type="text"
              value={lbSearch}
              onChange={(e) => setLbSearch(e.target.value)}
              placeholder={t("playerSearch.placeholder")}
              className="w-full max-w-xs rounded-lg border border-white/20 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
            />
          </div>
          {leaderboard.length === 0 ? (
            <p className="text-xs text-slate-400">{t("leaderboardEmpty")}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/15 text-[11px] font-black uppercase text-slate-400">
                  <th className="py-2 pr-3">{t("lbColRank")}</th>
                  <th className="py-2 pr-3">{t("lbColPlayer")}</th>
                  <th className="py-2 pr-3">{t("lbColLeague")}</th>
                  <th className="py-2 pr-3">{t("lbColPoints")}</th>
                  <th className="py-2 pr-3">{t("lbColWinsLosses")}</th>
                  <th className="py-2 pr-3">{t("lbColWinRate")}</th>
                  <th className="py-2">{t("lbColFairPlay")}</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard
                  .filter((entry) => {
                    const q = lbSearch.trim().toLowerCase();
                    if (!q) return true;
                    const needle = q.startsWith("d:") ? q.slice(2) : q;
                    return (
                      entry.username.toLowerCase().includes(q) ||
                      entry.userId.toLowerCase().includes(needle)
                    );
                  })
                  .map((entry) => (
                    <tr
                      key={entry.userId}
                      className={`border-b border-white/5 ${
                        entry.userId === myUserId ? "bg-amber-400/10" : ""
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-black text-amber-300">{`#${entry.rank}`}</td>
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => {
                            cwAudio.playClick();
                            setInspectPlayerId(entry.userId);
                          }}
                          className="flex items-center gap-2 text-left transition hover:text-amber-300"
                        >
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-[10px] font-black text-amber-300">
                            {entry.avatar ? (
                              <img
                                src={entry.avatar}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              entry.username.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <span className="font-black text-white underline decoration-amber-400/50 underline-offset-2">
                            {entry.username}
                          </span>
                        </button>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="cw-badge-gold px-2 py-0.5 text-[10px]">
                          {t(`leagues.${entry.leagueKey}`)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-black text-amber-300">{entry.rankPoints}</td>
                      <td className="py-2.5 pr-3 font-bold text-slate-200">
                        {t("profileRecord", { wins: entry.wins, losses: entry.losses })}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-emerald-300">{`${entry.winRate}%`}</td>
                      <td className="py-2.5">
                        {entry.ragequits === 0 ? (
                          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            {t("fairPlayClean")}
                          </span>
                        ) : (
                          <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                            {t("fairPlayRagequits", { count: entry.ragequits })}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Tenkaichi PvP Hero Banner */}
          <div className="cw-pvp-hero p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-xl">
                <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
                  {t("pvpHeroKicker")}
                </span>
                <h2 className="cw-comic-title mt-1.5 text-3xl text-amber-300 sm:text-4xl">
                  {t("pvpHeroTitle")}
                </h2>
                <p className="mt-1 text-xs text-slate-200 sm:text-sm">{t("pvpHeroSubtitle")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-xl border border-amber-400/50 bg-slate-950/80 px-3 py-1.5 text-xs font-black text-amber-200">
                  {t("mmQueueCount", { count: mmStatus.counts.ranked })}
                </span>
                <span className="rounded-xl border border-sky-400/50 bg-slate-950/80 px-3 py-1.5 text-xs font-black text-sky-200">
                  {t("mmQueueCount", { count: mmStatus.counts.casual })}
                </span>
              </div>
            </div>
          </div>

          {/* Pre-Match Deck Selector */}
          <div className="cw-panel-card space-y-2.5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                {t("pvpDeckSelectTitle")}
              </h3>
              {selectedDeck && (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                      selectedDeckCheck.valid
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {selectedDeckCheck.valid ? t("pvpDeckValidBadge") : t("pvpDeckInvalidBadge")}
                  </span>
                  {selectedDeckCheck.hasExclusive && (
                    <span className="rounded-full bg-fuchsia-500/20 px-2.5 py-0.5 text-[10px] font-black text-fuchsia-200">
                      {t("pvpDeckExclusiveWarn")}
                    </span>
                  )}
                </div>
              )}
            </div>
            {!authenticated && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-950/35 px-3 py-2 text-xs font-bold text-amber-100">
                <span>{t("mmNeedSignInHint")}</span>
                <a
                  href="/signin?callbackURL=%2Fcard-warriors"
                  className="cw-btn-gold px-3 py-1 text-[10px]"
                >
                  {t("btnSignInToPlay")}
                </a>
              </div>
            )}
            {authenticated && !selectedDeckCheck.valid && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/50 bg-rose-950/40 px-3 py-2 text-xs font-bold text-rose-100">
                <span>{t("mmInvalidDeckToast")}</span>
                {onOpenCollection && (
                  <button
                    type="button"
                    onClick={onOpenCollection}
                    className="cw-btn-lime px-3 py-1 text-[10px]"
                  >
                    {t("btnGoDeckBuilder")}
                  </button>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {decks.map((d) => {
                const check = deckChecks.get(d.id) ?? { valid: false, hasExclusive: false };
                const active = d.id === selectedDeckId;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      cwAudio.playClick();
                      setSelectedDeckId(d.id);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 text-left transition ${
                      active
                        ? "border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/10"
                        : "border-white/10 bg-slate-950/75 hover:border-white/30"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-black text-white">{d.name}</div>
                      <div className="text-[10px] font-bold text-slate-400">
                        {t("pvpDeckCountLabel", {
                          main: d.mainCards.length,
                          mainMax: MAIN_DECK_SIZE,
                          sp: d.spCards.length,
                          spMax: MAX_SP_DECK_SIZE,
                        })}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {check.hasExclusive && (
                        <span className="rounded bg-fuchsia-500/25 px-1.5 py-0.5 text-[9px] font-black text-fuchsia-200">
                          {t("pvpExclusiveAllowedBadge")}
                        </span>
                      )}
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          check.valid ? "bg-emerald-400" : "bg-rose-400"
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Matchmaking Searching Radar OR Ranked / Casual Cards */}
          {mmStatus.queued ? (
            <div className="cw-pvp-hero flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
              <div className="cw-mm-radar shrink-0" />
              <div className="min-w-0 flex-1 space-y-1">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                    mmStatus.mode === "ranked"
                      ? "bg-amber-400/20 text-amber-200"
                      : "bg-sky-400/20 text-sky-200"
                  }`}
                >
                  {t(`pvpMatchMode.${mmStatus.mode ?? "ranked"}`)}
                </span>
                <h3 className="cw-comic-title text-2xl text-emerald-300">
                  {t("mmSearchingTitle")}
                </h3>
                <p className="text-xs text-slate-300">{t("mmSearchingDesc")}</p>
                <div className="text-xs font-black text-amber-300">
                  {t("mmElapsed", {
                    seconds: mmStatus.joinedAt
                      ? Math.max(0, Math.floor((clockNow - Date.parse(mmStatus.joinedAt)) / 1000))
                      : 0,
                  })}
                </div>
              </div>
              <button
                type="button"
                disabled={mmBusy}
                onClick={handleLeaveMatchmaking}
                className="cw-btn-rose shrink-0 px-5 py-2.5 text-xs"
              >
                {t("mmCancelBtn")}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Ranked Matchmaking */}
              <div className="cw-mm-card cw-mm-card-ranked flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
                      {t("pvpMatchMode.ranked")}
                    </span>
                    <span className="rounded-full border border-amber-400/40 bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-black text-amber-200">
                      {t("mmQueueCount", { count: mmStatus.counts.ranked })}
                    </span>
                  </div>
                  <h3 className="cw-comic-title text-2xl text-amber-300">{t("mmRankedTitle")}</h3>
                  <p className="text-xs text-slate-200">{t("mmRankedDesc")}</p>
                </div>
                <button
                  type="button"
                  disabled={mmBusy}
                  onClick={() => handleJoinMatchmaking("ranked")}
                  className="cw-btn-gold w-full py-3 text-xs uppercase disabled:opacity-40"
                >
                  {t("mmRankedBtn")}
                </button>
              </div>

              {/* Casual Matchmaking */}
              <div className="cw-mm-card cw-mm-card-casual flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-sky-400/60 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase text-sky-200">
                      {t("pvpMatchMode.casual")}
                    </span>
                    <span className="rounded-full border border-sky-400/40 bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-black text-sky-200">
                      {t("mmQueueCount", { count: mmStatus.counts.casual })}
                    </span>
                  </div>
                  <h3 className="cw-comic-title text-2xl text-sky-300">{t("mmCasualTitle")}</h3>
                  <p className="text-xs text-slate-200">{t("mmCasualDesc")}</p>
                </div>
                <button
                  type="button"
                  disabled={mmBusy}
                  onClick={() => handleJoinMatchmaking("casual")}
                  className="cw-btn-sky w-full py-3 text-xs uppercase disabled:opacity-40"
                >
                  {t("mmCasualBtn")}
                </button>
              </div>
            </div>
          )}

          {/* Private Rooms Header */}
          <div className="flex items-center gap-2 pt-2">
            <span className="h-px flex-1 bg-white/10" />
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-300">
              {t("pvpTabPrivate")}
            </span>
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Create Room Card */}
            <div className="space-y-3 rounded-2xl border-2 border-amber-400/40 bg-slate-900/90 p-5">
              <h3 className="cw-comic-title text-2xl text-amber-300">{t("pvpCreateTitle")}</h3>
              <p className="text-xs text-slate-300">{t("pvpCreateSubtitle")}</p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-200">
                  {t("wagerModeLabel")}
                  <select
                    value={wagerMode}
                    onChange={(e) => setWagerMode(e.target.value as WagerMode)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="none">{t("wagerMode.none")}</option>
                    <option value="zeni">{t("wagerMode.zeni")}</option>
                    <option value="staked_cards">{t("wagerMode.staked_cards")}</option>
                    <option value="winner_choice">{t("wagerMode.winner_choice")}</option>
                    <option value="combined">{t("wagerMode.combined")}</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-slate-200">
                  {t("startingHpLabel")}
                  <select
                    value={startingHp}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setStartingHp(
                        v === 10000 || v === 15000 || v === 20000 || v === 50000 ? v : 30000,
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value={10000}>{t("roomHpOption", { hp: "10 000" })}</option>
                    <option value={15000}>{t("hpOption15k")}</option>
                    <option value={20000}>{t("roomHpOption", { hp: "20 000" })}</option>
                    <option value={30000}>{t("hpOption30k")}</option>
                    <option value={50000}>{t("roomHpOption", { hp: "50 000" })}</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-slate-200">
                  {t("roomEnergyLabel")}
                  <select
                    value={startingEnergy}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setStartingEnergy(v === 2 || v === 3 || v === 5 ? v : 1);
                    }}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value={1}>{t("roomEnergyOpt", { n: 1 })}</option>
                    <option value={2}>{t("roomEnergyOpt", { n: 2 })}</option>
                    <option value={3}>{t("roomEnergyOpt", { n: 3 })}</option>
                    <option value={5}>{t("roomEnergyOpt", { n: 5 })}</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-slate-200">
                  {t("roomTimerLabel")}
                  <select
                    value={roomTurnSeconds}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setRoomTurnSeconds(
                        v === 20 || v === 30 || v === 60 || v === 90 || v === 120 ? v : 45,
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value={20}>{t("roomTimerOpt", { sec: 20 })}</option>
                    <option value={30}>{t("roomTimerOpt", { sec: 30 })}</option>
                    <option value={45}>{t("roomTimerOpt", { sec: 45 })}</option>
                    <option value={60}>{t("roomTimerOpt", { sec: 60 })}</option>
                    <option value={90}>{t("roomTimerOpt", { sec: 90 })}</option>
                    <option value={120}>{t("roomTimerOpt", { sec: 120 })}</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-slate-200">
                  {t("roomDrawLabel")}
                  <select
                    value={drawPerTurn}
                    onChange={(e) => setDrawPerTurn(Number(e.target.value) === 2 ? 2 : 1)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value={1}>{t("roomDrawOpt", { n: 1 })}</option>
                    <option value={2}>{t("roomDrawOpt", { n: 2 })}</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-slate-200">
                  {t("roomRarityCapLabel")}
                  <select
                    value={maxRarity}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setMaxRarity(v === 2 || v === 3 || v === 4 ? v : 0);
                    }}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value={0}>{t("roomRarityAll")}</option>
                    <option value={4}>{t("roomRarityNoSup")}</option>
                    <option value={3}>{t("roomRarityMaxSr")}</option>
                    <option value={2}>{t("roomRarityMaxRare")}</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-slate-200">
                  {t("pvpBo3Label")}
                  <select
                    value={bestOf}
                    onChange={(e) => setBestOf(Number(e.target.value) === 3 ? 3 : 1)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value={1}>{t("pvpBo1Option")}</option>
                    <option value={3}>{t("pvpBo3Option")}</option>
                  </select>
                </label>
              </div>

              {/* Extra Duel Rules Checkboxes */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-xs font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={banSpDeck}
                    onChange={(e) => setBanSpDeck(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                  <span>{t("roomBanSpLabel")}</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-xs font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={banEvents}
                    onChange={(e) => setBanEvents(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                  <span>{t("roomBanEventsLabel")}</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-xs font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={banPerks}
                    onChange={(e) => setBanPerks(e.target.checked)}
                    className="h-4 w-4 accent-fuchsia-400"
                  />
                  <span>{t("roomBanPerksLabel")}</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-xs font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={isPrivateRoom}
                    onChange={(e) => setIsPrivateRoom(e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                  <span>{t("roomPrivateOnlyLabel")}</span>
                </label>
                <label className="flex flex-col gap-1 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-xs font-bold text-slate-200">
                  <span>{t("roomHazardLabel")}</span>
                  <select
                    value={arenaHazard}
                    onChange={(e) => setArenaHazard(e.target.value as ArenaHazardId)}
                    className="rounded border border-white/15 bg-slate-900 px-2 py-1 text-xs font-bold text-amber-200"
                  >
                    {ARENA_HAZARDS.map((hz) => (
                      <option key={hz.id} value={hz.id}>
                        {t(`hazards.${hz.id}.label`)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {(wagerMode === "zeni" || wagerMode === "combined") && (
                <label className="block text-xs font-bold text-amber-200">
                  {t("wagerZeniInputLabel")}
                  <input
                    type="number"
                    min={50}
                    max={500000}
                    step={50}
                    value={wagerZeni}
                    onChange={(e) => setWagerZeni(Math.max(0, Number(e.target.value)))}
                    className="mt-1 w-full rounded-lg border border-amber-400/35 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </label>
              )}

              {(wagerMode === "staked_cards" || wagerMode === "combined") && (
                <label className="block text-xs font-bold text-rose-200">
                  {t("wagerCardCountInputLabel")}
                  <select
                    value={wagerCardCount}
                    onChange={(e) => setWagerCardCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-rose-400/35 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value={1}>{"1"}</option>
                    <option value={2}>{"2"}</option>
                    <option value={3}>{"3"}</option>
                  </select>
                </label>
              )}

              {wagerMode === "combined" && (
                <label className="flex items-center gap-2 text-xs font-bold text-fuchsia-200">
                  <input
                    type="checkbox"
                    checked={wagerAllowChoice}
                    onChange={(e) => setWagerAllowChoice(e.target.checked)}
                    className="h-4 w-4 accent-fuchsia-400"
                  />
                  <span>{t("wagerIncludeWinnerChoice")}</span>
                </label>
              )}

              {/* Toggle: Allow Exclusive / Off-Gameplay Custom Cards in this PvP Room */}
              <label className="flex items-start gap-2.5 rounded-xl border border-fuchsia-400/35 bg-fuchsia-950/25 p-2.5 text-xs font-bold text-fuchsia-100">
                <input
                  type="checkbox"
                  checked={allowExclusiveCards}
                  onChange={(e) => setAllowExclusiveCards(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-fuchsia-400"
                />
                <span>
                  <span className="block font-black text-fuchsia-200">
                    {t("pvpAllowExclusiveCheckbox")}
                  </span>
                  <span className="text-[11px] font-medium text-slate-300">
                    {t("pvpAllowExclusiveHint")}
                  </span>
                </span>
              </label>

              <button
                type="button"
                disabled={busy || !authenticated}
                onClick={handleCreateRoom}
                className="w-full rounded-xl bg-amber-400 py-3 text-sm font-black uppercase text-slate-950 shadow-lg hover:bg-amber-300 disabled:opacity-40"
              >
                {t("btnCreatePvpRoom")}
              </button>
            </div>

            {/* Join By Invite Code & Open Rooms */}
            <div className="space-y-4 rounded-2xl border border-white/15 bg-slate-900/90 p-5">
              <div>
                <h3 className="cw-comic-title text-2xl text-sky-300">{t("pvpJoinTitle")}</h3>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder={t("inviteCodePlaceholder")}
                    className="flex-1 rounded-lg border border-white/20 bg-slate-950 px-3 py-2 text-xs font-black uppercase tracking-wider text-white"
                  />
                  <button
                    type="button"
                    disabled={busy || !joinCodeInput.trim()}
                    onClick={() => handleJoinRoom(joinCodeInput)}
                    className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-sky-300 disabled:opacity-40"
                  >
                    {t("btnJoinRoom")}
                  </button>
                </div>
              </div>

              <div className="border-t border-white/10 pt-3">
                <div className="mb-2 text-xs font-black uppercase text-slate-300">
                  {t("openRoomsTitle", { count: openRooms.length })}
                </div>
                {openRooms.length === 0 ? (
                  <p className="text-xs text-slate-400">{t("openRoomsEmpty")}</p>
                ) : (
                  <div className="space-y-2">
                    {openRooms.map((r) => (
                      <div
                        key={r.code}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/80 p-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-black text-white">{`${r.hostName} (${r.code})`}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                r.wager.allowExclusiveCards
                                  ? "bg-fuchsia-500/25 text-fuchsia-200"
                                  : "bg-sky-500/20 text-sky-200"
                              }`}
                            >
                              {r.wager.allowExclusiveCards
                                ? t("pvpExclusiveAllowedBadge")
                                : t("pvpExclusiveStandardBadge")}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-amber-300">
                            <span>
                              {t(`wagerMode.${r.wager.mode}`)}
                              {r.wager.zeniAmount > 0
                                ? ` — ${t("zeniAmount", { amount: r.wager.zeniAmount })}`
                                : ""}
                            </span>
                            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-black text-slate-200">
                              {t("roomHpShort", { hp: r.wager.startingHp })}
                            </span>
                            {(r.wager.startingEnergy ?? 1) > 1 && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black text-amber-200">
                                {t("roomEnergyBadge", { n: r.wager.startingEnergy ?? 1 })}
                              </span>
                            )}
                            {r.wager.banSpDeck && (
                              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-black text-rose-200">
                                {t("roomBanSpBadge")}
                              </span>
                            )}
                            {r.wager.banEvents && (
                              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-black text-rose-200">
                                {t("roomBanEventsBadge")}
                              </span>
                            )}
                            {r.wager.bestOf === 3 && (
                              <span className="rounded bg-fuchsia-500/25 px-1.5 py-0.5 text-[9px] font-black text-fuchsia-200">
                                {t("pvpBo3Badge")}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy || !authenticated}
                          onClick={() => handleJoinRoom(r.code)}
                          className="rounded-lg bg-lime-400 px-3 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-lime-300 disabled:opacity-40"
                        >
                          {t("btnDuel")}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {inspectPlayerId && (
        <CwPlayerProfileModal userId={inspectPlayerId} onClose={() => setInspectPlayerId(null)} />
      )}
    </div>
  );
}
