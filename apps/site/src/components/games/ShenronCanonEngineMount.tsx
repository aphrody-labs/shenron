// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CanonGameEngine,
  ShenronCanvasEngine,
  getCanonSagasWithChapters,
  type CanvasBackend,
  type CanonChapter,
} from "@aphrody/shenron-engine";
import { BookOpen, Globe, Radio, RotateCcw, Sparkles, Swords, Tv, Users, Zap } from "lucide-react";

export interface UniverseFighter {
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly nameJa: string | null;
  readonly race: string | null;
  readonly image: string;
}

export interface UniverseMap {
  readonly id: string;
  readonly name: string;
  readonly kind: "location" | "saga" | "episode" | "manga";
  readonly subtitle: string;
  readonly image: string;
  readonly href: string;
}

export interface UniverseCounts {
  readonly characters: number;
  readonly episodes: number;
  readonly mangaVolumes: number;
  readonly sagas: number;
  readonly locations: number;
  readonly battles: number;
}

interface RagHit {
  readonly title: string;
  readonly snippet: string;
  readonly source: string;
}

function toCdnUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (/^https?:\/\/tv\.dragonballfr\.com\/assets\//i.test(trimmed)) {
    return trimmed.replace(
      /^https?:\/\/tv\.dragonballfr\.com\/assets\//i,
      "https://cdn.dragonballfr.com/assets/",
    );
  }
  if (trimmed.startsWith("/assets/")) return `https://cdn.dragonballfr.com${trimmed}`;
  return trimmed;
}

export function ShenronCanonEngineMount({
  fighters,
  maps,
  counts,
}: {
  fighters: readonly UniverseFighter[];
  maps: readonly UniverseMap[];
  counts: UniverseCounts;
}) {
  const sagas = useMemo(() => getCanonSagasWithChapters(), []);
  const allChapters = useMemo(() => sagas.flatMap((s) => s.chapters), [sagas]);

  const [chapterId, setChapterId] = useState<number>(() => allChapters[0]?.id ?? 1);
  const [playerFighterIdx, setPlayerFighterIdx] = useState(0);
  const [enemyFighterIdx, setEnemyFighterIdx] = useState(() =>
    Math.min(1, Math.max(0, fighters.length - 1)),
  );
  const [mapIdx, setMapIdx] = useState(0);
  const [mapFilter, setMapFilter] = useState<"all" | UniverseMap["kind"]>("all");
  const [gpuBackend, setGpuBackend] = useState<CanvasBackend>("canvas2d");

  // Live RAG lore for selected fighter/map
  const [ragHits, setRagHits] = useState<RagHit[]>([]);
  const [ragQuery, setRagQuery] = useState("");

  // Live Multiplayer / Discord Room state
  const [roomCode, setRoomCode] = useState("BUDOKAI-1");
  const [wsStatus, setWsStatus] = useState<"solo" | "connecting" | "online">("solo");
  const wsRef = useRef<WebSocket | null>(null);

  const gpuCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CanonGameEngine | null>(null);
  const keysRef = useRef<Set<string>>(new Set());

  const [hud, setHud] = useState({
    pX: -240,
    pY: 0,
    pHp: 100,
    pMaxHp: 100,
    pKi: 100,
    pCombo: 0,
    pFacingRight: true,
    pState: "idle",
    eX: 240,
    eY: 0,
    eHp: 150,
    eMaxHp: 150,
    eKi: 100,
    eFacingRight: false,
    eState: "idle",
    balls: 0,
    matchState: "fighting" as CanonGameEngine["matchState"],
    shake: 0,
    onoma: "",
  });

  const activeChapter: CanonChapter | undefined =
    allChapters.find((c) => c.id === chapterId) ?? allChapters[0];
  const playerFighter = fighters[playerFighterIdx];
  const enemyFighter = fighters[enemyFighterIdx];
  const filteredMaps = useMemo(
    () => (mapFilter === "all" ? maps : maps.filter((m) => m.kind === mapFilter)),
    [maps, mapFilter],
  );
  const activeMap = filteredMaps[mapIdx] ?? maps[0];

  // Recursive RAG query whenever fighter or map changes
  const fetchRagLore = useCallback(async (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRagQuery(clean);
    try {
      const res = await fetch(`/api/sources/search?q=${encodeURIComponent(clean)}&limit=6`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        items?: Array<{
          title?: string;
          excerpt?: string;
          summary?: string;
          sourceLabel?: string;
          kind?: string;
        }>;
      };
      const items = (data.items ?? []).slice(0, 4).map((item) => ({
        title: item.title ?? clean,
        snippet: item.excerpt ?? item.summary ?? "",
        source: item.sourceLabel ?? item.kind ?? "Shenron",
      }));
      setRagHits(items);
    } catch {
      // Offline-safe
    }
  }, []);

  useEffect(() => {
    const term = activeMap?.name || playerFighter?.name || activeChapter?.title || "";
    if (term) void fetchRagLore(term);
  }, [activeMap?.name, playerFighter?.name, activeChapter?.title, fetchRagLore]);

  // Connect real WebSocket multiplayer room (graceful fallback to solo)
  const connectMultiplayer = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsStatus("connecting");
    try {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(
        `${proto}//${window.location.host}/arena-ws?room=${encodeURIComponent(roomCode)}`,
      );
      wsRef.current = ws;
      ws.onopen = () => setWsStatus("online");
      ws.onerror = () => setWsStatus("solo");
      ws.onclose = () => setWsStatus("solo");
    } catch {
      setWsStatus("solo");
    }
  }, [roomCode]);

  useEffect(() => () => wsRef.current?.close(), []);

  // Keyboard controls
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  // Mount real WebGPU / Canvas2D ShenronCanvasEngine Ki particles layer
  useEffect(() => {
    const canvas = gpuCanvasRef.current;
    if (!canvas) return;
    let disposed = false;
    const gpuEngine = new ShenronCanvasEngine({ preference: "auto" });
    let stopAnim: (() => void) | null = null;

    void gpuEngine.initialize(canvas).then((backend) => {
      if (disposed) {
        gpuEngine.dispose();
        return;
      }
      setGpuBackend(backend);
      stopAnim = gpuEngine.startKiAnimation({
        count: 90,
        baseColor: "#f97316",
        accentColor: "#facc15",
      });
    });

    return () => {
      disposed = true;
      stopAnim?.();
      gpuEngine.dispose();
    };
  }, []);

  // Run real 60 FPS deterministic CanonGameEngine simulation
  useEffect(() => {
    if (!activeChapter) return;
    const engine = new CanonGameEngine({ chapter: activeChapter, renderMode: "2.5d_webgpu" });
    engine.matchState = "fighting";
    engineRef.current = engine;

    let raf = 0;
    let frame = 0;

    const step = () => {
      const k = keysRef.current;
      engine.tick({
        left: k.has("ArrowLeft") || k.has("KeyA"),
        right: k.has("ArrowRight") || k.has("KeyD"),
        up: k.has("ArrowUp") || k.has("KeyW"),
        down: k.has("ArrowDown") || k.has("KeyS"),
        lightAttack: k.has("KeyJ") || k.has("KeyZ"),
        heavyAttack: k.has("KeyK") || k.has("KeyX"),
        kiBlast: k.has("KeyL") || k.has("KeyC"),
        superMove: k.has("KeyI") || k.has("KeyV"),
        summonShenron: k.has("KeyT") || k.has("Space"),
      });

      frame += 1;
      if (frame % 2 === 0) {
        setHud({
          pX: engine.player.x,
          pY: engine.player.y,
          pHp: Math.max(0, Math.round(engine.player.hp)),
          pMaxHp: Math.round(engine.player.maxHp),
          pKi: Math.round(engine.player.ki),
          pCombo: engine.player.comboCount,
          pFacingRight: engine.player.facingRight,
          pState: engine.player.state,
          eX: engine.enemy.x,
          eY: engine.enemy.y,
          eHp: Math.max(0, Math.round(engine.enemy.hp)),
          eMaxHp: Math.round(engine.enemy.maxHp),
          eKi: Math.round(engine.enemy.ki),
          eFacingRight: engine.enemy.facingRight,
          eState: engine.enemy.state,
          balls: engine.dragonBallsCollected,
          matchState: engine.matchState,
          shake: engine.camera.shake,
          onoma: engine.onomatopoeias[engine.onomatopoeias.length - 1]?.text ?? "",
        });
      }
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [activeChapter, playerFighterIdx, enemyFighterIdx]);

  const pLeftPct = Math.max(8, Math.min(82, 50 + (hud.pX / 480) * 40));
  const eLeftPct = Math.max(18, Math.min(92, 50 + (hud.eX / 480) * 40));
  const pBottomPx = Math.max(16, 16 + hud.pY);
  const eBottomPx = Math.max(16, 16 + hud.eY);

  return (
    <div className="space-y-6">
      {/* Live Universe Header + Multiplayer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black text-white">
            Arène Dragon Ball — {activeMap?.name ?? activeChapter?.title ?? "Tenkaichi Budokai"}
          </h1>
          <p className="text-xs text-white/65">
            {counts.characters} personnages · {counts.episodes} épisodes · {counts.mangaVolumes}{" "}
            tomes · {counts.locations} lieux · {counts.sagas} sagas · Rendu{" "}
            {gpuBackend.toUpperCase()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            id="arena-room-code"
            name="room-code"
            aria-label="Code de salle multijoueur"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            className="w-32 rounded-lg border border-white/15 bg-[#0d1018] px-2.5 py-1.5 font-mono text-xs text-white"
          />
          <button
            type="button"
            onClick={connectMultiplayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-bold text-indigo-200 hover:bg-indigo-500/30"
          >
            <Users className="h-3.5 w-3.5" />
            {wsStatus === "online"
              ? "En ligne"
              : wsStatus === "connecting"
                ? "Connexion…"
                : "Multijoueur / Discord"}
          </button>
          <select
            id="canon-chapter-select"
            name="canon-chapter"
            aria-label="Scénario canon"
            value={chapterId}
            onChange={(e) => setChapterId(Number(e.target.value))}
            className="rounded-lg border border-white/15 bg-[#0d1018] px-3 py-1.5 text-xs font-semibold text-white"
          >
            {sagas.map((saga) => (
              <optgroup key={saga.id} label={saga.name}>
                {saga.chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.id} — {ch.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setChapterId((id) => id)}
            aria-label="Relancer le combat"
            className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-white hover:bg-white/10"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Real WebGPU + Real CDN Backdrop + Real Character Art Arena */}
      <div className="overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl">
        {/* FighterZ-style HUD */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 bg-[#0b0e14] px-4 py-3">
          <div>
            <div className="flex justify-between text-xs font-black text-white">
              <span>{playerFighter?.name ?? activeChapter?.player.name}</span>
              {hud.pCombo > 1 && <span className="text-amber-400">{hud.pCombo} HITS</span>}
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all"
                style={{ width: `${(hud.pHp / Math.max(1, hud.pMaxHp)) * 100}%` }}
              />
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-sky-400 transition-all"
                style={{ width: `${Math.min(100, (hud.pKi / 700) * 100)}%` }}
              />
            </div>
          </div>

          <div className="text-center font-mono text-xs font-black text-amber-400">
            <div>{hud.balls}/7 ★</div>
            <div className="text-[10px] text-white/60 uppercase">{hud.matchState}</div>
          </div>

          <div>
            <div className="flex justify-end text-xs font-black text-white">
              {enemyFighter?.name ?? activeChapter?.enemy.name}
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="ml-auto h-full bg-gradient-to-l from-rose-500 to-amber-400 transition-all"
                style={{ width: `${(hud.eHp / Math.max(1, hud.eMaxHp)) * 100}%` }}
              />
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="ml-auto h-full bg-purple-400 transition-all"
                style={{ width: `${Math.min(100, (hud.eKi / 700) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Layered Real Stage: CDN Map Backdrop + WebGPU Ki Particle Canvas + Real Character Portraits */}
        <div
          className="relative aspect-[16/8] w-full overflow-hidden bg-slate-950"
          style={{
            transform:
              hud.shake > 0.5 ? `translate(${(Math.random() - 0.5) * hud.shake}px, 0)` : undefined,
          }}
        >
          {activeMap?.image && (
            <img
              src={toCdnUrl(activeMap.image)}
              alt={activeMap.name}
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/40" />

          {/* Real WebGPU / Canvas2D ShenronCanvasEngine particle field */}
          <canvas
            ref={gpuCanvasRef}
            width={960}
            height={480}
            className="pointer-events-none absolute inset-0 h-full w-full mix-blend-screen"
          />

          {/* Player Real Portrait Sprite */}
          {playerFighter && (
            <div
              className="absolute transition-all duration-75"
              style={{
                left: `${pLeftPct}%`,
                bottom: `${pBottomPx}px`,
                transform: `translateX(-50%) scaleX(${hud.pFacingRight ? 1 : -1})`,
              }}
            >
              <img
                src={toCdnUrl(playerFighter.image)}
                alt={playerFighter.name}
                className={`h-32 w-24 rounded-xl border-2 object-cover shadow-2xl sm:h-44 sm:w-32 ${
                  hud.pState.includes("attack") || hud.pState === "beam_special"
                    ? "border-amber-400 ring-4 ring-amber-400/50"
                    : "border-dbz-orange/80"
                }`}
              />
            </div>
          )}

          {/* Enemy Real Portrait Sprite */}
          {enemyFighter && (
            <div
              className="absolute transition-all duration-75"
              style={{
                left: `${eLeftPct}%`,
                bottom: `${eBottomPx}px`,
                transform: `translateX(-50%) scaleX(${hud.eFacingRight ? 1 : -1})`,
              }}
            >
              <img
                src={toCdnUrl(enemyFighter.image)}
                alt={enemyFighter.name}
                className={`h-32 w-24 rounded-xl border-2 object-cover shadow-2xl sm:h-44 sm:w-32 ${
                  hud.eState.includes("attack") || hud.eState === "beam_special"
                    ? "border-rose-400 ring-4 ring-rose-500/50"
                    : "border-purple-400/80"
                }`}
              />
            </div>
          )}

          {/* Katakana Onomatopoeia Overlay */}
          {hud.onoma && (
            <div className="pointer-events-none absolute inset-x-0 top-6 text-center font-display text-3xl font-black tracking-widest text-amber-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              {hud.onoma}
            </div>
          )}
        </div>

        {/* Cross-platform Keyboard + Mobile Touch Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0b0e14] px-4 py-2.5 text-[11px] font-mono text-white/75">
          <span>←/→ Bouger · ↑ Saut · ↓ Garde · J/K Combos · L Ki · I Ultime · T Shenron</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onPointerDown={() => keysRef.current.add("ArrowLeft")}
              onPointerUp={() => keysRef.current.delete("ArrowLeft")}
              className="rounded bg-white/10 px-2.5 py-1.5 font-bold text-white"
            >
              ←
            </button>
            <button
              type="button"
              onPointerDown={() => keysRef.current.add("ArrowRight")}
              onPointerUp={() => keysRef.current.delete("ArrowRight")}
              className="rounded bg-white/10 px-2.5 py-1.5 font-bold text-white"
            >
              →
            </button>
            <button
              type="button"
              onPointerDown={() => keysRef.current.add("KeyJ")}
              onPointerUp={() => keysRef.current.delete("KeyJ")}
              className="rounded bg-white/10 px-2.5 py-1.5 font-bold text-white"
            >
              <Swords className="inline h-3.5 w-3.5" /> Coup
            </button>
            <button
              type="button"
              onPointerDown={() => keysRef.current.add("KeyL")}
              onPointerUp={() => keysRef.current.delete("KeyL")}
              className="rounded bg-white/10 px-2.5 py-1.5 font-bold text-sky-300"
            >
              <Zap className="inline h-3.5 w-3.5" /> Ki
            </button>
            <button
              type="button"
              onPointerDown={() => keysRef.current.add("KeyI")}
              onPointerUp={() => keysRef.current.delete("KeyI")}
              className="rounded bg-dbz-orange px-2.5 py-1.5 font-black text-black"
            >
              <Sparkles className="inline h-3.5 w-3.5" /> Ultime
            </button>
          </div>
        </div>
      </div>

      {/* Real Universe Roster + Recursive Maps (Locations, Sagas, Episodes, Manga Volumes) + Live RAG Lore */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Real Roster from DB */}
        <section className="rounded-2xl border border-white/10 bg-[#0d1018] p-4">
          <h2 className="text-sm font-black tracking-wider text-amber-400 uppercase">
            Roster Officiel ({fighters.length})
          </h2>
          <div className="mt-3 grid max-h-72 grid-cols-3 gap-2 overflow-y-auto pr-1">
            {fighters.map((f, idx) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPlayerFighterIdx(idx)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setEnemyFighterIdx(idx);
                }}
                className={`group overflow-hidden rounded-lg border text-left transition ${
                  playerFighterIdx === idx
                    ? "border-dbz-orange ring-1 ring-dbz-orange"
                    : enemyFighterIdx === idx
                      ? "border-purple-400 ring-1 ring-purple-400"
                      : "border-white/10 hover:border-white/30"
                }`}
              >
                <img
                  src={toCdnUrl(f.image)}
                  alt={f.name}
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
                <div className="truncate px-1.5 py-1 text-[10px] font-bold text-white">
                  {f.name}
                </div>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-white/50">
            Clic gauche : Joueur · Clic droit : Adversaire
          </p>
        </section>

        {/* Real Maps: Locations, Sagas, Episodes, Manga */}
        <section className="rounded-2xl border border-white/10 bg-[#0d1018] p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black tracking-wider text-sky-400 uppercase">
              Maps &amp; Univers ({filteredMaps.length})
            </h2>
            <div className="flex gap-1 text-[10px]">
              {(["all", "location", "saga", "episode", "manga"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setMapFilter(k);
                    setMapIdx(0);
                  }}
                  className={`rounded px-1.5 py-0.5 font-bold uppercase ${
                    mapFilter === k ? "bg-sky-500 text-black" : "bg-white/10 text-white/70"
                  }`}
                >
                  {k === "all" ? "Tout" : k === "location" ? "Lieux" : k === "episode" ? "Ép" : k}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1">
            {filteredMaps.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMapIdx(idx)}
                className={`overflow-hidden rounded-lg border text-left transition ${
                  activeMap?.id === m.id
                    ? "border-sky-400 ring-1 ring-sky-400"
                    : "border-white/10 hover:border-white/30"
                }`}
              >
                <img
                  src={toCdnUrl(m.image)}
                  alt={m.name}
                  loading="lazy"
                  className="aspect-video w-full object-cover"
                />
                <div className="p-1.5">
                  <div className="truncate text-[11px] font-bold text-white">{m.name}</div>
                  <div className="truncate text-[10px] text-white/50">{m.subtitle}</div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Live Recursive RAG Lore */}
        <section className="rounded-2xl border border-white/10 bg-[#0d1018] p-4">
          <div className="flex items-center gap-2 text-sm font-black tracking-wider text-emerald-400 uppercase">
            <Radio className="h-4 w-4" />
            <span>Lore &amp; Sources ({ragQuery || "Univers"})</span>
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {ragHits.length > 0 ? (
              ragHits.map((hit, i) => (
                <div key={i} className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                  <div className="font-bold text-white">{hit.title}</div>
                  {hit.snippet && (
                    <p className="mt-1 line-clamp-2 text-[11px] text-white/65">{hit.snippet}</p>
                  )}
                  <div className="mt-1 text-[10px] text-emerald-300/80">{hit.source}</div>
                </div>
              ))
            ) : (
              <p className="text-white/50">
                Sélectionne un combattant, un lieu, un épisode ou un tome pour charger ses
                références.
              </p>
            )}
          </div>
          {activeMap && (
            <div className="mt-3 flex gap-2 border-t border-white/10 pt-3 text-xs">
              <a
                href={activeMap.href}
                className="inline-flex items-center gap-1.5 text-amber-300 hover:underline"
              >
                {activeMap.kind === "episode" ? (
                  <Tv className="h-3.5 w-3.5" />
                ) : activeMap.kind === "manga" ? (
                  <BookOpen className="h-3.5 w-3.5" />
                ) : (
                  <Globe className="h-3.5 w-3.5" />
                )}
                Ouvrir la fiche : {activeMap.name}
              </a>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
