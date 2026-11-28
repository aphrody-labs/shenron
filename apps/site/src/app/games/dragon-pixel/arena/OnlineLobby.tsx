// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Swords, Users, Wifi, Zap } from "lucide-react";
import { ARENA_WS_URL } from "@/lib/config";
import { SignInDiscord } from "@/components/SignInDiscord";
import { ARENA_HEIGHT, ARENA_WIDTH, GROUND_Y, type CombatInput } from "./combat-engine";
import { drawArenaBackdrop } from "./arena-renderer";
import { drawCharacterSprite, getCharacter, type AnimState } from "./sprite-loader";

interface LobbyPlayerView {
  discordId: string;
  username: string;
  avatar: string | null;
  equippedId: string;
  pvpWins: number;
  status: "available" | "in_battle";
  x: number;
  y: number;
  facing: 1 | -1;
  anim: AnimState;
}

interface PvpFighterSnap {
  x: number;
  y: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  ki: number;
  kiMax: number;
  formLevel: number;
  guarding: boolean;
  anim: AnimState;
}

interface PvpSnapshot {
  p1: PvpFighterSnap;
  p2: PvpFighterSnap;
  projectiles: {
    id: number;
    x: number;
    y: number;
    isBeam: boolean;
    width: number;
    height: number;
    color: string;
  }[];
  clash: { active: boolean; x: number; y: number; tension: number } | null;
}

interface ChallengePrompt {
  fromDiscordId: string;
  fromUsername: string;
  secondsLeft: number;
}

export function OnlineLobby({
  isAuthenticated,
  myDiscordId,
  labels,
  onPvpEnd,
}: {
  isAuthenticated: boolean;
  myDiscordId: string | null;
  labels: {
    onlineLockedTitle: string;
    onlineLockedDesc: string;
    signInDiscord: string;
    connecting: string;
    disconnected: string;
    playersOnline: string;
    quickMatch: string;
    searching: string;
    challenge: string;
    available: string;
    inBattle: string;
    challengeFrom: string;
    accept: string;
    decline: string;
    moveHint: string;
    ping: string;
    ki: string;
  };
  onPvpEnd: () => void;
}) {
  const [connState, setConnState] = useState<"connecting" | "ready" | "error">("connecting");
  const [players, setPlayers] = useState<LobbyPlayerView[]>([]);
  const [searching, setSearching] = useState(false);
  const [pingMs, setPingMs] = useState<number>(0);
  const [challenge, setChallenge] = useState<ChallengePrompt | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<LobbyPlayerView | null>(null);
  const [pvpRoom, setPvpRoom] = useState<{
    p1: { discordId: string; username: string; characterId: string };
    p2: { discordId: string; username: string; characterId: string };
  } | null>(null);
  const [pvpSnap, setPvpSnap] = useState<PvpSnapshot | null>(null);
  const [showSidebar, setShowSidebar] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const myPosRef = useRef({ x: 320, y: GROUND_Y, facing: 1 as 1 | -1, anim: "idle" as AnimState });
  const playersRef = useRef<LobbyPlayerView[]>([]);
  const pvpSnapRef = useRef<PvpSnapshot | null>(null);
  const pvpRoomRef = useRef(pvpRoom);
  pvpRoomRef.current = pvpRoom;

  useEffect(() => {
    if (!isAuthenticated) return;

    let closed = false;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    void (async () => {
      try {
        const res = await fetch("/api/games/dragon-crystal/ws-token");
        if (!res.ok) {
          setConnState("error");
          return;
        }
        const data = (await res.json()) as { token: string };
        if (closed) return;

        const wsBase = ARENA_WS_URL || `${window.location.origin.replace(/^http/, "ws")}/arena-ws`;
        const ws = new WebSocket(`${wsBase}?token=${encodeURIComponent(data.token)}`);
        wsRef.current = ws;

        ws.onopen = () => {
          ws.send(JSON.stringify({ type: "auth_join", token: data.token }));
          setConnState("ready");
          pingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "ping", ts: Date.now() }));
            }
          }, 3000);
        };

        ws.onerror = () => {
          setConnState("error");
        };

        ws.onclose = () => {
          if (!closed) setConnState("error");
        };

        ws.onmessage = (ev) => {
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          } catch {
            return;
          }
          const t = String(msg.type ?? "");
          if (t === "pong") {
            setPingMs(Math.max(1, Date.now() - Number(msg.ts ?? Date.now())));
          } else if (t === "lobby_state") {
            const list = (msg.players ?? []) as LobbyPlayerView[];
            playersRef.current = list;
            setPlayers(list);
          } else if (t === "queue_waiting") {
            setSearching(true);
          } else if (t === "challenge_received") {
            setChallenge({
              fromDiscordId: String(msg.fromDiscordId ?? ""),
              fromUsername: String(msg.fromUsername ?? ""),
              secondsLeft: Number(msg.expiresIn ?? 15),
            });
          } else if (t === "pvp_start") {
            setSearching(false);
            setChallenge(null);
            setPvpRoom({
              p1: msg.p1 as { discordId: string; username: string; characterId: string },
              p2: msg.p2 as { discordId: string; username: string; characterId: string },
            });
          } else if (t === "pvp_state") {
            const snap = msg as unknown as PvpSnapshot;
            pvpSnapRef.current = snap;
            setPvpSnap(snap);
          } else if (t === "pvp_end") {
            setPvpRoom(null);
            setPvpSnap(null);
            pvpSnapRef.current = null;
            onPvpEnd();
          }
        };
      } catch {
        setConnState("error");
      }
    })();

    return () => {
      closed = true;
      if (pingTimer) clearInterval(pingTimer);
      wsRef.current?.close();
    };
  }, [isAuthenticated, onPvpEnd]);

  // Challenge countdown
  useEffect(() => {
    if (!challenge) return;
    const id = setInterval(() => {
      setChallenge((prev) => {
        if (!prev || prev.secondsLeft <= 1) return null;
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [challenge]);

  // Keyboard movement in lobby & PvP
  useEffect(() => {
    if (!isAuthenticated || connState !== "ready") return;
    const prevent = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
    const onDown = (e: KeyboardEvent) => {
      if (prevent.has(e.code)) e.preventDefault();
      keysRef.current.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [isAuthenticated, connState]);

  // Render & input sync loop (25 Hz network, 60 Hz canvas)
  useEffect(() => {
    if (connState !== "ready") return;
    let raf = 0;
    let lastSend = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const k = keysRef.current;

      const input: CombatInput = {
        left: k.has("ArrowLeft") || k.has("KeyQ") || k.has("KeyA"),
        right: k.has("ArrowRight") || k.has("KeyD"),
        up: k.has("ArrowUp") || k.has("KeyZ") || k.has("KeyW"),
        down: k.has("ArrowDown") || k.has("KeyS"),
        melee: k.has("KeyJ"),
        blast: k.has("KeyK"),
        charge: k.has("KeyL"),
        guardOrVanish: k.has("Space") || k.has("ShiftLeft"),
        special: k.has("KeyU"),
        ultimate: k.has("KeyI"),
        transform: k.has("KeyO"),
        mash: k.has("KeyJ") || k.has("Space"),
      };

      const ws = wsRef.current;
      if (pvpRoomRef.current && ws?.readyState === WebSocket.OPEN && now - lastSend >= 40) {
        lastSend = now;
        ws.send(JSON.stringify({ type: "pvp_input", input }));
      } else if (!pvpRoomRef.current) {
        const pos = myPosRef.current;
        const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
        if (dx !== 0 || dy !== 0) {
          pos.x = Math.max(40, Math.min(ARENA_WIDTH - 40, pos.x + dx * 260 * dt));
          pos.y = Math.max(70, Math.min(GROUND_Y, pos.y + dy * 220 * dt));
          if (dx !== 0) pos.facing = dx > 0 ? 1 : -1;
          pos.anim = pos.y < GROUND_Y - 4 ? "fly" : "move";
          if (ws?.readyState === WebSocket.OPEN && now - lastSend >= 50) {
            lastSend = now;
            ws.send(JSON.stringify({ type: "lobby_move", ...pos }));
          }
        } else if (pos.anim !== "idle") {
          pos.anim = pos.y < GROUND_Y - 4 ? "fly" : "idle";
          if (ws?.readyState === WebSocket.OPEN && now - lastSend >= 50) {
            lastSend = now;
            ws.send(JSON.stringify({ type: "lobby_move", ...pos }));
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        drawArenaBackdrop(ctx, pvpRoomRef.current ? "budokai" : "paozu", now / 1000);

        if (pvpRoomRef.current && pvpSnapRef.current) {
          const snap = pvpSnapRef.current;
          const c1 = getCharacter(pvpRoomRef.current.p1.characterId);
          const c2 = getCharacter(pvpRoomRef.current.p2.characterId);
          drawCharacterSprite(ctx, {
            character: c1,
            x: snap.p1.x,
            y: snap.p1.y,
            facing: snap.p1.facing,
            anim: snap.p1.anim,
            animTime: now / 1000,
            formLevel: snap.p1.formLevel,
            guarding: snap.p1.guarding,
          });
          drawCharacterSprite(ctx, {
            character: c2,
            x: snap.p2.x,
            y: snap.p2.y,
            facing: snap.p2.facing,
            anim: snap.p2.anim,
            animTime: now / 1000,
            formLevel: snap.p2.formLevel,
            guarding: snap.p2.guarding,
          });
          for (const pr of snap.projectiles) {
            ctx.fillStyle = pr.color;
            if (pr.isBeam)
              ctx.fillRect(pr.x - pr.width / 2, pr.y - pr.height / 2, pr.width, pr.height);
            else {
              ctx.beginPath();
              ctx.arc(pr.x, pr.y, 10, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else {
          for (const pl of playersRef.current) {
            const isMe = pl.discordId === myDiscordId;
            const px = isMe ? myPosRef.current.x : pl.x;
            const py = isMe ? myPosRef.current.y : pl.y;
            const pf = isMe ? myPosRef.current.facing : pl.facing;
            const pa = isMe ? myPosRef.current.anim : pl.anim;
            drawCharacterSprite(ctx, {
              character: getCharacter(pl.equippedId),
              x: px,
              y: py,
              facing: pf,
              anim: pa,
              animTime: now / 1000,
              formLevel: 0,
              guarding: false,
            });
            ctx.font = "bold 12px sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = isMe ? "#fde047" : "#ffffff";
            ctx.fillText(pl.username, px, py - 88);
          }
        }
      }

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [connState, myDiscordId]);

  const sendChallenge = useCallback((targetDiscordId: string) => {
    wsRef.current?.send(JSON.stringify({ type: "challenge", targetDiscordId }));
  }, []);

  const respondChallenge = useCallback(
    (accept: boolean) => {
      if (!challenge) return;
      wsRef.current?.send(
        JSON.stringify({
          type: "challenge_response",
          fromDiscordId: challenge.fromDiscordId,
          accept,
        }),
      );
      setChallenge(null);
    },
    [challenge],
  );

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-8 text-center">
        <h2 className="text-xl font-black text-amber-400">{labels.onlineLockedTitle}</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-300">{labels.onlineLockedDesc}</p>
        <div className="mt-5 flex justify-center">
          <SignInDiscord
            callbackURL="/games/dragon-pixel/arena"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-500"
          >
            {labels.signInDiscord}
          </SignInDiscord>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5">
        <div className="flex items-center gap-3 text-xs font-semibold text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Wifi
              size={14}
              className={connState === "ready" ? "text-emerald-400" : "text-rose-400"}
            />
            {connState === "ready"
              ? `${labels.ping}: ${pingMs} ms`
              : connState === "connecting"
                ? labels.connecting
                : labels.disconnected}
          </span>
          <span>·</span>
          <span>
            {labels.playersOnline}: <strong className="text-white">{players.length}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!pvpRoom ? (
            <button
              type="button"
              disabled={connState !== "ready" || searching}
              onClick={() => wsRef.current?.send(JSON.stringify({ type: "quick_match" }))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              <Zap size={14} />
              {searching ? labels.searching : labels.quickMatch}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setShowSidebar((s) => !s)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200"
          >
            <Users size={14} />
            {players.length}
          </button>
        </div>
      </div>

      {challenge ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400 bg-amber-500/15 px-4 py-3">
          <p className="text-sm font-bold text-white">
            {labels.challengeFrom} <span className="text-amber-300">{challenge.fromUsername}</span>{" "}
            ({challenge.secondsLeft}s)
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => respondChallenge(true)}
              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
            >
              {labels.accept}
            </button>
            <button
              type="button"
              onClick={() => respondChallenge(false)}
              className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white"
            >
              {labels.decline}
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-[1fr_240px]">
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-black">
          <canvas
            ref={canvasRef}
            width={ARENA_WIDTH}
            height={ARENA_HEIGHT}
            className="block aspect-video w-full select-none"
          />
          {pvpRoom && pvpSnap ? (
            <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-start justify-between gap-4">
              <div className="w-52 rounded-lg bg-slate-950/80 p-2">
                <p className="truncate text-[11px] font-bold text-white">{pvpRoom.p1.username}</p>
                <div className="mt-1 h-2 overflow-hidden rounded bg-slate-800">
                  <div
                    className="h-full bg-rose-500"
                    style={{ width: `${(pvpSnap.p1.hp / pvpSnap.p1.maxHp) * 100}%` }}
                  />
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-800">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${(pvpSnap.p1.ki / pvpSnap.p1.kiMax) * 100}%` }}
                  />
                </div>
              </div>
              <div className="w-52 rounded-lg bg-slate-950/80 p-2 text-right">
                <p className="truncate text-[11px] font-bold text-white">{pvpRoom.p2.username}</p>
                <div className="mt-1 h-2 overflow-hidden rounded bg-slate-800">
                  <div
                    className="ml-auto h-full bg-rose-500"
                    style={{ width: `${(pvpSnap.p2.hp / pvpSnap.p2.maxHp) * 100}%` }}
                  />
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-800">
                  <div
                    className="ml-auto h-full bg-sky-400"
                    style={{ width: `${(pvpSnap.p2.ki / pvpSnap.p2.kiMax) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/75 px-2.5 py-1 text-[11px] text-slate-300">
              {labels.moveHint}
            </p>
          )}
        </div>

        {showSidebar ? (
          <aside className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              {labels.playersOnline}
            </h3>
            <ul className="space-y-2">
              {players.map((pl) => {
                const isMe = pl.discordId === myDiscordId;
                return (
                  <li
                    key={pl.discordId}
                    className={`rounded-lg border p-2 text-xs ${
                      selectedTarget?.discordId === pl.discordId
                        ? "border-amber-400 bg-amber-500/10"
                        : "border-slate-800 bg-slate-950/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-bold text-white">{pl.username}</span>
                      <span
                        className={`text-[10px] font-semibold ${
                          pl.status === "available" ? "text-emerald-400" : "text-amber-400"
                        }`}
                      >
                        {pl.status === "available" ? labels.available : labels.inBattle}
                      </span>
                    </div>
                    {!isMe && pl.status === "available" && !pvpRoom ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTarget(pl);
                          sendChallenge(pl.discordId);
                        }}
                        className="mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded bg-amber-500 px-2 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                      >
                        <Swords size={12} />
                        {labels.challenge}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
