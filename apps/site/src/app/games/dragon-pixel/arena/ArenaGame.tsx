// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Gamepad2,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  createGame,
  FIGHTERS,
  step,
  STORY_CHAPTERS,
  type ArenaId,
  type CombatEvent,
  type FighterId,
  type GameInput,
  type GameMode,
  type GameState,
  type MultiverseDimension,
} from "@aphrody/shenron-engine/pixel-engine";
import { useLangue } from "@/lib/i18n/client";
import fr from "../../../../../messages/dragon-arena/fr.json";
import en from "../../../../../messages/dragon-arena/en.json";
import ja from "../../../../../messages/dragon-arena/ja.json";
import { ArenaAudio } from "./arena-audio";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  renderArenaFrame,
  type FloatingText,
  type Particle,
} from "./arena-renderer";

const dictionaries = { fr, en, ja } as const;
const BEST_SCORE_KEY = "dragon-pixel-arena-best-score";
const ZENI_KEY = "dragon-pixel-arena-zeni";
const HISTORY_KEY = "dragon-pixel-arena-history";

const FIGHTER_IDS = Object.keys(FIGHTERS) as FighterId[];
const ARENA_IDS: ArenaId[] = ["budokai", "paozu", "wasteland", "namek", "cell_games", "kaiohshin"];
const GAME_MODES: GameMode[] = ["arcade", "story", "survival", "dojo"];
const DIMENSIONS: MultiverseDimension[] = [
  "xenoverse",
  "fighterz",
  "butoden",
  "tenkaichi",
  "legend",
];

interface MatchRecord {
  id: number;
  fighterId: FighterId;
  mode: GameMode;
  score: number;
  won: boolean;
}

interface HudSnapshot {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  stamina: number;
  maxStamina: number;
  score: number;
  wave: number;
  combo: number;
  powerLevel: number;
  formName: string;
  formLevel: number;
  auraColor: string;
  dimension: MultiverseDimension;
  powerBalance: number;
  sparkingActive: boolean;
  maxPowerActive: boolean;
  status: GameState["status"];
  enemiesLeft: number;
  time: number;
  clashTension: number | null;
}

function readStatus(s: GameState): GameState["status"] {
  return s.status;
}

function buildHudSnapshot(state: GameState): HudSnapshot {
  const p = state.player;
  const def = FIGHTERS[p.fighterId];
  const form = def.forms[p.formLevel] ?? def.forms[0]!;
  return {
    hp: Math.round(p.hp),
    maxHp: p.maxHp,
    energy: Math.round(p.energy),
    maxEnergy: p.maxEnergy,
    stamina: Math.round(state.multiverse.stamina),
    maxStamina: state.multiverse.maxStamina,
    score: state.score,
    wave: state.wave,
    combo: p.combo,
    powerLevel: p.powerLevel,
    formName: form.name,
    formLevel: p.formLevel,
    auraColor: form.auraColor,
    dimension: state.multiverse.dimension,
    powerBalance: Math.round(state.multiverse.powerBalance),
    sparkingActive: state.multiverse.sparkingActive,
    maxPowerActive: state.multiverse.maxPowerActive,
    status: state.status,
    enemiesLeft: state.enemies.length,
    time: state.time,
    clashTension: state.clash?.active ? state.clash.tension : null,
  };
}

function pollGamepadInput(prevButtons: boolean[]): {
  input: Partial<GameInput>;
  nextButtons: boolean[];
  pausePressed: boolean;
} {
  if (typeof navigator === "undefined" || !navigator.getGamepads) {
    return { input: {}, nextButtons: [], pausePressed: false };
  }
  const pads = navigator.getGamepads();
  const pad = Array.from(pads).find((g) => g && g.connected);
  if (!pad) {
    return { input: {}, nextButtons: [], pausePressed: false };
  }
  const pressed = pad.buttons.map((b) => b.pressed);
  const rising = (idx: number) => Boolean(pressed[idx] && !prevButtons[idx]);
  const axisX = pad.axes[0] ?? 0;
  const axisY = pad.axes[1] ?? 0;

  return {
    input: {
      left: axisX < -0.35 || Boolean(pressed[14]),
      right: axisX > 0.35 || Boolean(pressed[15]),
      jump: axisY < -0.45 || Boolean(pressed[12]),
      guard: axisY > 0.45 || Boolean(pressed[13]),
      punch: Boolean(pressed[2] || pressed[0]), // X / Square or A / Cross
      blast: Boolean(pressed[1]), // B / Circle
      special: Boolean(pressed[3]), // Y / Triangle
      charge: Boolean(pressed[4]), // LB / L1
      vanish: rising(5), // RB / R1
      transform: rising(6), // LT / L2
      dimensionSwitch: rising(7), // RT / R2
      mash: rising(0) || rising(2),
    },
    nextButtons: pressed,
    pausePressed: rising(9), // Start
  };
}

export default function ArenaGame() {
  const { locale } = useLangue();
  const t = dictionaries[locale] ?? dictionaries.fr;

  const [screen, setScreen] = useState<"setup" | "battle">("setup");
  const [selectedFighter, setSelectedFighter] = useState<FighterId>("goku");
  const [selectedMode, setSelectedMode] = useState<GameMode>("arcade");
  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [selectedArena, setSelectedArena] = useState<ArenaId>("budokai");
  const [selectedDimension, setSelectedDimension] = useState<MultiverseDimension>("xenoverse");

  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bgmMuted, setBgmMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [gamepadActive, setGamepadActive] = useState(false);
  const [bestScore, setBestScore] = useState(0);
  const [zeni, setZeni] = useState(0);
  const [history, setHistory] = useState<MatchRecord[]>([]);
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameState | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const touchInputRef = useRef<Partial<GameInput>>({});
  const oneShotRef = useRef<Partial<GameInput>>({});
  const prevPadButtonsRef = useRef<boolean[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const nextTextIdRef = useRef(1);
  const audioRef = useRef<ArenaAudio | null>(null);
  const matchRecordedRef = useRef(false);

  useEffect(() => {
    audioRef.current = new ArenaAudio();
    try {
      const saved = Number(window.localStorage.getItem(BEST_SCORE_KEY) ?? "0");
      if (Number.isFinite(saved) && saved > 0) setBestScore(saved);
      const savedZeni = Number(window.localStorage.getItem(ZENI_KEY) ?? "0");
      if (Number.isFinite(savedZeni) && savedZeni > 0) setZeni(savedZeni);
      const rawHist = window.localStorage.getItem(HISTORY_KEY);
      if (rawHist) {
        const parsed = JSON.parse(rawHist) as MatchRecord[];
        if (Array.isArray(parsed)) setHistory(parsed.slice(0, 6));
      }
    } catch {
      // Ignore storage errors
    }

    const onPadChange = () => {
      if (typeof navigator === "undefined" || !navigator.getGamepads) return;
      const connected = Array.from(navigator.getGamepads()).some((g) => g && g.connected);
      setGamepadActive(connected);
    };
    window.addEventListener("gamepadconnected", onPadChange);
    window.addEventListener("gamepaddisconnected", onPadChange);
    onPadChange();

    return () => {
      window.removeEventListener("gamepadconnected", onPadChange);
      window.removeEventListener("gamepaddisconnected", onPadChange);
      audioRef.current?.stopBgm();
    };
  }, []);

  const awardMatchResult = useCallback((state: GameState, won: boolean) => {
    if (matchRecordedRef.current) return;
    matchRecordedRef.current = true;
    const reward = won ? 100 : Math.max(10, Math.floor(state.score / 50));
    setZeni((prev) => {
      const next = prev + reward;
      try {
        window.localStorage.setItem(ZENI_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setHistory((prev) => {
      const entry: MatchRecord = {
        id: Date.now(),
        fighterId: state.player.fighterId,
        mode: state.mode,
        score: state.score,
        won,
      };
      const next = [entry, ...prev].slice(0, 6);
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const spawnParticles = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 180;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 3 + Math.random() * 5,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }, []);

  const spawnText = useCallback((x: number, y: number, text: string, color: string) => {
    floatingTextsRef.current.push({
      id: nextTextIdRef.current++,
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }, []);

  const startBattle = useCallback(() => {
    const state = createGame(selectedFighter, selectedMode, selectedChapter);
    if (selectedMode !== "story") {
      state.arena = selectedArena;
    }
    state.multiverse.dimension = selectedDimension;
    gameRef.current = state;
    matchRecordedRef.current = false;
    particlesRef.current = [];
    floatingTextsRef.current = [];
    keysRef.current.clear();
    touchInputRef.current = {};
    oneShotRef.current = {};
    setPaused(false);
    setHud(buildHudSnapshot(state));
    setScreen("battle");
    audioRef.current?.startBgm(state.arena);
  }, [selectedFighter, selectedMode, selectedChapter, selectedArena, selectedDimension]);

  const exitToSetup = useCallback(() => {
    audioRef.current?.stopBgm();
    setScreen("setup");
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
        if (next) audioRef.current.stopBgm();
        else if (screen === "battle" && gameRef.current && !paused) {
          audioRef.current.startBgm(gameRef.current.arena);
        }
      }
      return next;
    });
  }, [screen, paused]);

  const toggleBgm = useCallback(() => {
    setBgmMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.bgmMuted = next;
        if (next) audioRef.current.stopBgm();
        else if (screen === "battle" && gameRef.current && !paused) {
          audioRef.current.startBgm(gameRef.current.arena);
        }
      }
      return next;
    });
  }, [screen, paused]);

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen().catch(() => {});
    } else {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    if (screen !== "battle") return;

    const preventKeys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
    const onKeyDown = (e: KeyboardEvent) => {
      if (preventKeys.has(e.code)) e.preventDefault();
      if (e.code === "Escape" || e.code === "KeyP") {
        setPaused((p) => !p);
        return;
      }
      if (!e.repeat) {
        if (e.code === "KeyT") oneShotRef.current.transform = true;
        if (e.code === "KeyV") oneShotRef.current.vanish = true;
        if (e.code === "KeyX") oneShotRef.current.dimensionSwitch = true;
        if (e.code === "Space") oneShotRef.current.mash = true;
      }
      keysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [screen]);

  useEffect(() => {
    if (screen !== "battle") return;

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const pad = pollGamepadInput(prevPadButtonsRef.current);
      prevPadButtonsRef.current = pad.nextButtons;
      if (pad.pausePressed) {
        setPaused((p) => !p);
      }

      const state = gameRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");

      if (state && ctx) {
        let isMoving = false;
        let isCharging = false;

        if (!paused && state.status === "playing") {
          const k = keysRef.current;
          const touch = touchInputRef.current;
          const one = oneShotRef.current;

          const input: GameInput = {
            left:
              k.has("ArrowLeft") ||
              k.has("KeyA") ||
              k.has("KeyQ") ||
              Boolean(touch.left) ||
              Boolean(pad.input.left),
            right:
              k.has("ArrowRight") ||
              k.has("KeyD") ||
              Boolean(touch.right) ||
              Boolean(pad.input.right),
            jump:
              k.has("ArrowUp") ||
              k.has("KeyW") ||
              k.has("KeyZ") ||
              Boolean(touch.jump) ||
              Boolean(pad.input.jump),
            guard:
              k.has("ArrowDown") ||
              k.has("KeyS") ||
              Boolean(touch.guard) ||
              Boolean(pad.input.guard),
            punch: k.has("KeyJ") || Boolean(touch.punch) || Boolean(pad.input.punch),
            blast: k.has("KeyK") || Boolean(touch.blast) || Boolean(pad.input.blast),
            special: k.has("KeyL") || Boolean(touch.special) || Boolean(pad.input.special),
            charge: k.has("KeyC") || Boolean(touch.charge) || Boolean(pad.input.charge),
            transform: Boolean(one.transform || touch.transform || pad.input.transform),
            vanish: Boolean(one.vanish || touch.vanish || pad.input.vanish),
            dimensionSwitch: Boolean(
              one.dimensionSwitch || touch.dimensionSwitch || pad.input.dimensionSwitch,
            ),
            mash: Boolean(one.mash || touch.mash || pad.input.mash),
          };
          oneShotRef.current = {};
          isMoving = Boolean((input.left || input.right) && !input.guard && !input.charge);
          isCharging = Boolean(input.charge);

          const prevHp = state.player.hp;
          const prevForm = state.player.formLevel;
          const prevScore = state.score;
          const prevShots = state.shots.length;
          const prevEnemyTotalHp = state.enemies.reduce((acc, e) => acc + e.hp, 0);
          const prevClash = Boolean(state.clash?.active);

          const onEvent = (ev: CombatEvent) => {
            if (ev.type === "special") {
              audioRef.current?.play("beam");
              const def = FIGHTERS[ev.fighterId];
              spawnParticles(
                state.player.x + state.player.facing * 35,
                state.player.y - 30,
                def.themeColor,
                16,
              );
            }
          };

          step(state, input, dt, onEvent);

          const postStepStatus = readStatus(state);

          if (state.mode === "survival" && postStepStatus === "won") {
            state.status = "playing";
            state.wave += 1;
            state.player.hp = Math.min(state.player.maxHp, state.player.hp + 20);
            for (let i = 0; i < Math.min(6, state.wave + 1); i++) {
              state.enemies.push({
                x: 640 + i * 48,
                y: 320,
                hp: 45 + state.wave * 12,
                cooldown: 0.4 + i * 0.2,
                facing: -1,
                powerLevel: 8000 * state.wave,
              });
            }
            spawnText(
              state.player.x,
              state.player.y - 95,
              `${t.hud.wave} ${state.wave}!`,
              "#facc15",
            );
          }

          if (state.mode === "dojo" && (postStepStatus === "lost" || state.player.hp < 25)) {
            state.status = "playing";
            state.player.hp = state.player.maxHp;
          }

          if (state.player.formLevel > prevForm) {
            audioRef.current?.play("transform");
            const formDef = FIGHTERS[state.player.fighterId].forms[state.player.formLevel];
            spawnParticles(
              state.player.x,
              state.player.y - 32,
              formDef?.auraColor ?? "#facc15",
              22,
            );
            if (formDef) {
              spawnText(state.player.x, state.player.y - 95, formDef.name, formDef.auraColor);
            }
          }
          if (input.vanish && state.player.vanishCooldown > 1.2) {
            audioRef.current?.play("vanish");
            spawnParticles(state.player.x, state.player.y - 32, "#38bdf8", 10);
          }
          if (state.shots.length > prevShots) {
            audioRef.current?.play("blast");
          }
          const nextEnemyTotalHp = state.enemies.reduce((acc, e) => acc + e.hp, 0);
          if (nextEnemyTotalHp < prevEnemyTotalHp) {
            const diff = Math.round(prevEnemyTotalHp - nextEnemyTotalHp);
            audioRef.current?.play("punch");
            const target = state.enemies[0];
            if (target) {
              spawnParticles(target.x, target.y - 35, "#facc15", 8);
              spawnText(target.x, target.y - 75, `-${diff}`, "#fde047");
            }
          }
          if (state.player.hp < prevHp) {
            const diff = Math.round(prevHp - state.player.hp);
            spawnParticles(state.player.x, state.player.y - 35, "#ef4444", 6);
            spawnText(state.player.x, state.player.y - 75, `-${diff}`, "#f87171");
          }
          if (state.clash?.active && !prevClash) {
            audioRef.current?.play("clash");
          }

          const finalStatus = readStatus(state);
          if (finalStatus === "won") {
            audioRef.current?.stopBgm();
            audioRef.current?.play("victory");
            awardMatchResult(state, true);
          } else if (finalStatus === "lost") {
            audioRef.current?.stopBgm();
            audioRef.current?.play("ko");
            awardMatchResult(state, false);
          }

          if (state.score > prevScore) {
            setBestScore((prevBest) => {
              if (state.score <= prevBest) return prevBest;
              try {
                window.localStorage.setItem(BEST_SCORE_KEY, String(state.score));
              } catch {
                // Ignore storage errors
              }
              return state.score;
            });
          }
        }

        particlesRef.current = particlesRef.current
          .map((pt) => ({
            ...pt,
            x: pt.x + pt.vx * dt,
            y: pt.y + pt.vy * dt,
            vy: pt.vy + 220 * dt,
            life: pt.life - dt,
          }))
          .filter((pt) => pt.life > 0);

        floatingTextsRef.current = floatingTextsRef.current
          .map((ft) => ({
            ...ft,
            y: ft.y - 38 * dt,
            life: ft.life - dt,
          }))
          .filter((ft) => ft.life > 0);

        renderArenaFrame(ctx, state, particlesRef.current, floatingTextsRef.current, {
          isMoving,
          isCharging,
        });

        hudTimer += dt;
        if (hudTimer >= 0.05 || state.status !== "playing") {
          hudTimer = 0;
          setHud(buildHudSnapshot(state));
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [screen, paused, spawnParticles, spawnText, awardMatchResult, t.hud.wave]);

  const setTouchHold = useCallback((key: keyof GameInput, active: boolean) => {
    touchInputRef.current[key] = active;
  }, []);

  const triggerOneShot = useCallback((key: keyof GameInput) => {
    oneShotRef.current[key] = true;
  }, []);

  const activeChapter = useMemo(
    () => STORY_CHAPTERS.find((c) => c.id === selectedChapter) ?? STORY_CHAPTERS[0]!,
    [selectedChapter],
  );

  const chapterTexts = t.storyChapters as Record<string, { title: string; objective: string }>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
            {t.eyebrow}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-slate-300">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {gamepadActive ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">
              <Gamepad2 size={15} aria-hidden="true" />
              {t.gamepadConnected}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300">
            {zeni.toLocaleString()} Ƶ · {t.zeniBalance}
          </span>
          <Link
            href="/games"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-amber-400/60 hover:text-white"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {t.backToGames}
          </Link>
        </div>
      </div>

      {screen === "setup" ? (
        <div className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl sm:p-6">
          {/* Mode selection */}
          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-400">
              {t.selectMode}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {GAME_MODES.map((mode) => {
                const active = selectedMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSelectedMode(mode)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      active
                        ? "border-amber-400 bg-amber-500/15 text-white"
                        : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <p className="font-bold">{t.modes[mode].label}</p>
                    <p className="mt-1 text-xs text-slate-400">{t.modes[mode].description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Story chapter selector */}
          {selectedMode === "story" ? (
            <section>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-400">
                {t.selectChapter}
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {STORY_CHAPTERS.map((chap) => {
                  const active = selectedChapter === chap.id;
                  const localized = chapterTexts[String(chap.id)];
                  return (
                    <button
                      key={chap.id}
                      type="button"
                      onClick={() => setSelectedChapter(chap.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-amber-400 bg-amber-500/15 text-white"
                          : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      <p className="text-xs font-semibold text-amber-400">
                        {t.hud.chapter} {chap.id}
                      </p>
                      <p className="font-bold">{localized?.title ?? chap.title}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {localized?.objective ?? chap.objective}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <>
              <section>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-400">
                  {t.selectFighter}
                </h2>
                <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {FIGHTER_IDS.map((id) => {
                    const f = FIGHTERS[id];
                    const active = selectedFighter === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedFighter(id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-amber-400 bg-amber-500/15 text-white"
                            : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: f.themeColor }}
                          />
                          <span className="truncate text-sm font-bold">{f.name}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {t.styles[f.style]} · {f.forms.length} {t.hud.form}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-400">
                  {t.selectArena}
                </h2>
                <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
                  {ARENA_IDS.map((arenaId) => {
                    const active = selectedArena === arenaId;
                    return (
                      <button
                        key={arenaId}
                        type="button"
                        onClick={() => setSelectedArena(arenaId)}
                        className={`rounded-xl border px-3 py-2.5 text-center text-sm font-semibold transition ${
                          active
                            ? "border-sky-400 bg-sky-500/15 text-white"
                            : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500"
                        }`}
                      >
                        {t.arenas[arenaId]}
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* Multiverse Dimension */}
          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-400">
              {t.selectDimension}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {DIMENSIONS.map((dim) => {
                const active = selectedDimension === dim;
                return (
                  <button
                    key={dim}
                    type="button"
                    onClick={() => setSelectedDimension(dim)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-purple-400 bg-purple-500/15 text-white"
                        : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <p className="text-sm font-bold">{t.dimensions[dim].label}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{t.dimensions[dim].hint}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
            <div className="flex items-center gap-2 text-sm text-slate-300">
              <Trophy size={16} className="text-amber-400" aria-hidden="true" />
              <span>
                {t.hud.bestScore} : <strong className="text-white">{bestScore}</strong>
              </span>
              {selectedMode === "story" ? (
                <span className="ml-3 text-xs text-slate-400">
                  {chapterTexts[String(activeChapter.id)]?.title ?? activeChapter.title} —{" "}
                  {t.arenas[activeChapter.arena]}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={startBattle}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-base font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-400"
            >
              <Swords size={18} aria-hidden="true" />
              {t.playNow}
            </button>
          </div>

          {/* Recent Battles */}
          <section className="border-t border-slate-800 pt-4">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.matchHistory}
            </h2>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noMatchesYet}</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {history.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{FIGHTERS[m.fighterId].name}</span>
                      <span className="ml-2 text-slate-400">{t.modes[m.mode].label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-amber-300">{m.score}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-bold ${
                          m.won
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {m.won ? t.victoryBadge : t.defeatBadge}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div
          ref={stageRef}
          className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-2xl"
        >
          {/* Top HUD */}
          {hud ? (
            <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/90 p-3 sm:grid-cols-3">
              <div className="space-y-2">
                <div>
                  <div className="mb-0.5 flex justify-between text-xs font-bold">
                    <span className="text-rose-400">
                      {t.hud.hp} ({hud.hp}/{hud.maxHp})
                    </span>
                    <span style={{ color: hud.auraColor }}>{hud.formName}</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all"
                      style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="mb-0.5 flex justify-between text-xs font-bold">
                    <span className="text-sky-400">
                      {t.hud.ki} ({hud.energy}/{hud.maxEnergy})
                    </span>
                    <span className="text-emerald-400">
                      {t.hud.stamina} {hud.stamina}%
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all"
                      style={{ width: `${Math.max(0, (hud.energy / hud.maxEnergy) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center text-center">
                <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <span>
                    {selectedMode === "story" ? t.hud.chapter : t.hud.wave}{" "}
                    <strong className="text-amber-400">{hud.wave}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    {t.hud.score} <strong className="text-white">{hud.score}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    {t.hud.combo} <strong className="text-amber-300">x{hud.combo}</strong>
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-300">
                  <Zap size={13} className="text-purple-400" aria-hidden="true" />
                  <span>{t.dimensions[hud.dimension].label}</span>
                  <span>·</span>
                  <span>
                    {t.hud.scouter}: {hud.powerLevel.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
                >
                  {paused ? <Play size={14} /> : <Pause size={14} />}
                  {paused ? t.resume : t.pause}
                </button>
                <button
                  type="button"
                  onClick={toggleBgm}
                  aria-label={bgmMuted ? t.bgmOff : t.bgmOn}
                  title={bgmMuted ? t.bgmOff : t.bgmOn}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    bgmMuted
                      ? "border-slate-700 bg-slate-900 text-slate-500"
                      : "border-amber-500/50 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  <Music size={14} />
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? t.soundOff : t.soundOn}
                  title={muted ? t.soundOff : t.soundOn}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
                >
                  {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
                >
                  {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
                <button
                  type="button"
                  onClick={exitToSetup}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
                >
                  {t.changeSetup}
                </button>
              </div>
            </div>
          ) : null}

          {/* Canvas Arena */}
          <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-black">
            <canvas
              ref={canvasRef}
              width={ARENA_WIDTH}
              height={ARENA_HEIGHT}
              className="block aspect-[2/1] w-full select-none"
            />

            {hud?.clashTension !== null && hud?.clashTension !== undefined ? (
              <div className="pointer-events-none absolute inset-x-0 top-4 mx-auto max-w-md rounded-xl border border-amber-400/70 bg-slate-950/85 px-4 py-3 text-center shadow-lg">
                <p className="text-sm font-black tracking-wider text-amber-400">
                  {t.hud.clashTitle}
                </p>
                <p className="mt-0.5 text-xs text-slate-200">{t.hud.clashPrompt}</p>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-rose-900">
                  <div
                    className="h-full bg-sky-400 transition-all"
                    style={{ width: `${Math.max(5, Math.min(95, 50 + hud.clashTension / 2))}%` }}
                  />
                </div>
              </div>
            ) : null}

            {paused || hud?.status === "won" || hud?.status === "lost" ? (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
                <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
                  <h2 className="text-2xl font-black text-amber-400">
                    {hud?.status === "won"
                      ? t.hud.victoryTitle
                      : hud?.status === "lost"
                        ? t.hud.defeatTitle
                        : t.hud.pausedTitle}
                  </h2>
                  <p className="mt-1 text-sm text-slate-300">
                    {hud?.status === "won"
                      ? t.hud.victorySubtitle
                      : hud?.status === "lost"
                        ? t.hud.defeatSubtitle
                        : t.hud.pausedSubtitle}
                  </p>
                  <p className="mt-3 text-sm font-bold text-white">
                    {t.hud.score} : {hud?.score ?? 0} · {t.hud.bestScore} : {bestScore}
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    {paused && hud?.status === "playing" ? (
                      <button
                        type="button"
                        onClick={() => setPaused(false)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
                      >
                        <Play size={16} />
                        {t.resume}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={startBattle}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400"
                    >
                      <RotateCcw size={16} />
                      {t.restart}
                    </button>
                    <button
                      type="button"
                      onClick={exitToSetup}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:border-slate-400"
                    >
                      {t.changeSetup}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Touch & Mouse Arcade Controls */}
          <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/75 p-3 sm:grid-cols-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onPointerDown={() => setTouchHold("left", true)}
                onPointerUp={() => setTouchHold("left", false)}
                onPointerLeave={() => setTouchHold("left", false)}
                className="min-h-11 min-w-16 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 active:bg-slate-700"
              >
                ← {t.touch.left}
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchHold("jump", true)}
                onPointerUp={() => setTouchHold("jump", false)}
                onPointerLeave={() => setTouchHold("jump", false)}
                className="min-h-11 min-w-16 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 active:bg-slate-700"
              >
                ↑ {t.touch.jump}
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchHold("guard", true)}
                onPointerUp={() => setTouchHold("guard", false)}
                onPointerLeave={() => setTouchHold("guard", false)}
                className="min-h-11 min-w-16 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-sky-300 active:bg-sky-900"
              >
                ↓ {t.touch.guard}
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchHold("right", true)}
                onPointerUp={() => setTouchHold("right", false)}
                onPointerLeave={() => setTouchHold("right", false)}
                className="min-h-11 min-w-16 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 active:bg-slate-700"
              >
                {t.touch.right} →
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onPointerDown={() => setTouchHold("punch", true)}
                onPointerUp={() => setTouchHold("punch", false)}
                onPointerLeave={() => setTouchHold("punch", false)}
                className="min-h-11 rounded-lg border border-amber-500/50 bg-amber-500/20 px-3 text-xs font-bold text-amber-200 active:bg-amber-500/40"
              >
                {t.touch.punch} (J)
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchHold("blast", true)}
                onPointerUp={() => setTouchHold("blast", false)}
                onPointerLeave={() => setTouchHold("blast", false)}
                className="min-h-11 rounded-lg border border-sky-500/50 bg-sky-500/20 px-3 text-xs font-bold text-sky-200 active:bg-sky-500/40"
              >
                {t.touch.blast} (K)
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchHold("special", true)}
                onPointerUp={() => setTouchHold("special", false)}
                onPointerLeave={() => setTouchHold("special", false)}
                className="min-h-11 rounded-lg border border-rose-500/50 bg-rose-500/20 px-3 text-xs font-bold text-rose-200 active:bg-rose-500/40"
              >
                {t.touch.special} (L)
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchHold("charge", true)}
                onPointerUp={() => setTouchHold("charge", false)}
                onPointerLeave={() => setTouchHold("charge", false)}
                className="min-h-11 rounded-lg border border-emerald-500/50 bg-emerald-500/20 px-3 text-xs font-bold text-emerald-200 active:bg-emerald-500/40"
              >
                {t.touch.charge} (C)
              </button>
              <button
                type="button"
                onClick={() => triggerOneShot("transform")}
                className="min-h-11 rounded-lg border border-yellow-400/60 bg-yellow-500/20 px-3 text-xs font-bold text-yellow-200 active:bg-yellow-500/40"
              >
                {t.touch.transform} (T)
              </button>
              <button
                type="button"
                onClick={() => triggerOneShot("vanish")}
                className="min-h-11 rounded-lg border border-purple-500/50 bg-purple-500/20 px-3 text-xs font-bold text-purple-200 active:bg-purple-500/40"
              >
                {t.touch.vanish} (V)
              </button>
              <button
                type="button"
                onClick={() => triggerOneShot("dimensionSwitch")}
                className="min-h-11 rounded-lg border border-slate-600 bg-slate-800 px-3 text-xs font-bold text-slate-200 active:bg-slate-700"
              >
                {t.touch.dimension} (X)
              </button>
              {hud?.clashTension !== null && hud?.clashTension !== undefined ? (
                <button
                  type="button"
                  onClick={() => triggerOneShot("mash")}
                  className="min-h-11 animate-pulse rounded-lg bg-amber-400 px-4 text-xs font-black text-slate-950"
                >
                  {t.touch.clash}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Controls legend */}
      <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-400">
          {t.controls.title}
        </h2>
        <div className="grid gap-2 text-xs text-slate-300 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <strong className="text-white">{t.controls.move} :</strong> {t.controls.moveKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.jump} :</strong> {t.controls.jumpKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.guard} :</strong> {t.controls.guardKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.punch} :</strong> {t.controls.punchKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.blast} :</strong> {t.controls.blastKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.special} :</strong> {t.controls.specialKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.charge} :</strong> {t.controls.chargeKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.transform} :</strong>{" "}
            {t.controls.transformKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.vanish} :</strong> {t.controls.vanishKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.dimension} :</strong>{" "}
            {t.controls.dimensionKeys}
          </div>
          <div>
            <strong className="text-white">{t.controls.clash} :</strong> {t.controls.clashKeys}
          </div>
        </div>
      </section>
    </div>
  );
}
