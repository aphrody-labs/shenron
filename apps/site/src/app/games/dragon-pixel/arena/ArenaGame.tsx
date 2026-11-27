// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Coins,
  Gamepad2,
  Globe,
  LogOut,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Swords,
  Volume2,
  VolumeX,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { SignInDiscord } from "@/components/SignInDiscord";
import { useLangue } from "@/lib/i18n/client";
import fr from "../../../../../messages/dragon-arena/fr.json";
import en from "../../../../../messages/dragon-arena/en.json";
import ja from "../../../../../messages/dragon-arena/ja.json";
import { ArenaAudio } from "./arena-audio";
import { renderMatchFrame } from "./arena-renderer";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  createMatch,
  stepMatch,
  type ArenaId,
  type CombatInput,
  type Difficulty,
  type MatchState,
  type SoloMode,
} from "./combat-engine";
import { calcSoloReward, nextLockedCharacter, STARTER_CHARACTER_IDS } from "./economy";
import { OnlineLobby } from "./OnlineLobby";
import {
  CHARACTERS,
  getCharacter,
  type AnimState,
  type CharacterDefinition,
} from "./sprite-loader";
import { SpritePreviewCanvas } from "./SpritePreviewCanvas";

const dictionaries = { fr, en, ja } as const;

const LS_ZENIS = "dc_arena_zenis";
const LS_UNLOCKED = "dc_arena_unlocked";
const LS_EQUIPPED = "dc_arena_equipped";
const LS_KEYS = "dc_arena_keymap";
const LS_LAYOUT = "dc_arena_kbd_layout";

const ARENA_IDS: ArenaId[] = ["budokai", "paozu", "wasteland", "namek", "cell_games", "kaiohshin"];
const PREVIEW_ANIMS: AnimState[] = ["idle", "move", "melee_1", "ki_charge", "special", "transform"];

type KeyAction =
  | "up"
  | "down"
  | "left"
  | "right"
  | "melee"
  | "blast"
  | "charge"
  | "guardOrVanish"
  | "special"
  | "ultimate"
  | "transform";

type KeyMap = Record<KeyAction, string>;

const AZERTY_DEFAULT: KeyMap = {
  up: "KeyZ",
  down: "KeyS",
  left: "KeyQ",
  right: "KeyD",
  melee: "KeyJ",
  blast: "KeyK",
  charge: "KeyL",
  guardOrVanish: "Space",
  special: "KeyU",
  ultimate: "KeyI",
  transform: "KeyO",
};

const QWERTY_DEFAULT: KeyMap = {
  ...AZERTY_DEFAULT,
  up: "KeyW",
  left: "KeyA",
};

function formatKeyCode(code: string): string {
  if (code === "Space") return "Espace";
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Arrow")) return code.slice(5);
  return code;
}

interface CloudProfile {
  discordId: string;
  username: string;
  avatar: string | null;
  zenis: number;
  unlockedIds: string[];
  equippedId: string;
  pvpWins: number;
  pvpLosses: number;
  soloWins: number;
  localMerged: boolean;
}

interface HudSnap {
  p1Hp: number;
  p1MaxHp: number;
  p1Ki: number;
  p1KiMax: number;
  p1Form: string;
  p2Hp: number;
  p2MaxHp: number;
  p2Ki: number;
  p2KiMax: number;
  p2Form: string;
  p2Name: string;
  wave: number;
  score: number;
  time: number;
  status: MatchState["status"];
  clashTension: number | null;
}

function readMatchStatus(m: MatchState): MatchState["status"] {
  return m.status;
}

function snapMatch(m: MatchState): HudSnap {
  const f1 = m.p1.character.transformations[m.p1.formLevel]?.name ?? "Base";
  const f2 = m.p2.character.transformations[m.p2.formLevel]?.name ?? "Base";
  return {
    p1Hp: m.p1.hp,
    p1MaxHp: m.p1.maxHp,
    p1Ki: Math.round(m.p1.ki),
    p1KiMax: m.p1.kiMax,
    p1Form: f1,
    p2Hp: m.p2.hp,
    p2MaxHp: m.p2.maxHp,
    p2Ki: Math.round(m.p2.ki),
    p2KiMax: m.p2.kiMax,
    p2Form: f2,
    p2Name: m.p2.character.name,
    wave: m.wave,
    score: m.score,
    time: m.time,
    status: m.status,
    clashTension: m.clash?.active ? m.clash.tension : null,
  };
}

function readGamepad(prevButtons: boolean[]): {
  input: CombatInput;
  nextButtons: boolean[];
  pausePressed: boolean;
} {
  if (typeof navigator === "undefined" || !navigator.getGamepads) {
    return { input: {}, nextButtons: [], pausePressed: false };
  }
  const pad = Array.from(navigator.getGamepads()).find((g) => g && g.connected);
  if (!pad) return { input: {}, nextButtons: [], pausePressed: false };

  const pressed = pad.buttons.map((b) => b.pressed);
  const rising = (i: number) => Boolean(pressed[i] && !prevButtons[i]);
  const ax = pad.axes[0] ?? 0;
  const ay = pad.axes[1] ?? 0;

  return {
    input: {
      left: ax < -0.35 || Boolean(pressed[14]),
      right: ax > 0.35 || Boolean(pressed[15]),
      up: ay < -0.45 || Boolean(pressed[12]),
      down: ay > 0.45 || Boolean(pressed[13]),
      melee: rising(2) || rising(0),
      blast: Boolean(pressed[1]),
      charge: Boolean(pressed[4]),
      guardOrVanish: Boolean(pressed[5]),
      special: rising(3),
      ultimate: rising(6),
      transform: rising(7),
      mash: rising(0) || rising(2),
    },
    nextButtons: pressed,
    pausePressed: rising(9),
  };
}

export default function ArenaGame() {
  const { locale } = useLangue();
  const t = dictionaries[locale] ?? dictionaries.fr;
  const { data: session } = authClient.useSession();

  const [tab, setTab] = useState<"solo" | "shop" | "online">("solo");
  const [zenis, setZenis] = useState(0);
  const [unlockedIds, setUnlockedIds] = useState<string[]>([...STARTER_CHARACTER_IDS]);
  const [equippedId, setEquippedId] = useState<string>("goku_base");
  const [cloudProfile, setCloudProfile] = useState<CloudProfile | null>(null);

  // Solo setup & battle state
  const [soloPhase, setSoloPhase] = useState<"setup" | "battle">("setup");
  const [soloMode, setSoloMode] = useState<SoloMode>("quick");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [arena, setArena] = useState<ArenaId>("budokai");
  const [opponentId, setOpponentId] = useState<string>("vegeta_base");
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<HudSnap | null>(null);
  const [lastReward, setLastReward] = useState<number>(0);

  // Controls, audio, responsive touch
  const [kbdLayout, setKbdLayout] = useState<"azerty" | "qwerty">("azerty");
  const [keyMap, setKeyMap] = useState<KeyMap>(AZERTY_DEFAULT);
  const [remappingAction, setRemappingAction] = useState<KeyAction | null>(null);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [touchOpacity, setTouchOpacity] = useState(55);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bgmMuted, setBgmMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Shop preview animation
  const [previewAnim, setPreviewAnim] = useState<AnimState>("idle");

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const matchRef = useRef<MatchState | null>(null);
  const keysDownRef = useRef<Set<string>>(new Set());
  const oneShotRef = useRef<Partial<CombatInput>>({});
  const touchHoldRef = useRef<Partial<CombatInput>>({});
  const prevPadButtonsRef = useRef<boolean[]>([]);
  const audioRef = useRef<ArenaAudio | null>(null);
  const rewardClaimedRef = useRef(false);

  // Initialize local preferences + touch/gamepad listeners
  useEffect(() => {
    audioRef.current = new ArenaAudio();
    try {
      const z = Number(window.localStorage.getItem(LS_ZENIS) ?? "0");
      if (Number.isFinite(z) && z >= 0) setZenis(z);
      const uRaw = window.localStorage.getItem(LS_UNLOCKED);
      if (uRaw) {
        const arr = JSON.parse(uRaw) as string[];
        if (Array.isArray(arr) && arr.length > 0) setUnlockedIds(arr);
      }
      const eq = window.localStorage.getItem(LS_EQUIPPED);
      if (eq) setEquippedId(eq);
      const layout = window.localStorage.getItem(LS_LAYOUT);
      if (layout === "qwerty" || layout === "azerty") setKbdLayout(layout);
      const km = window.localStorage.getItem(LS_KEYS);
      if (km) setKeyMap({ ...AZERTY_DEFAULT, ...(JSON.parse(km) as Partial<KeyMap>) });
    } catch {
      // Ignore storage errors
    }

    const checkDevice = () => {
      const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
      setIsTouchDevice(coarse);
      setShowTouchControls(coarse);
      setIsLandscape(window.innerWidth > window.innerHeight);
    };
    checkDevice();
    window.addEventListener("resize", checkDevice);

    const onPad = () => {
      if (!navigator.getGamepads) return;
      setGamepadConnected(Array.from(navigator.getGamepads()).some((g) => g && g.connected));
    };
    window.addEventListener("gamepadconnected", onPad);
    window.addEventListener("gamepaddisconnected", onPad);
    onPad();

    return () => {
      window.removeEventListener("resize", checkDevice);
      window.removeEventListener("gamepadconnected", onPad);
      window.removeEventListener("gamepaddisconnected", onPad);
      audioRef.current?.stopBgm();
    };
  }, []);

  // Load & auto-merge cloud profile when Discord session is active
  const syncCloudProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/games/dragon-crystal/profile");
      if (!res.ok) return;
      const prof = (await res.json()) as CloudProfile;
      setCloudProfile(prof);

      if (!prof.localMerged) {
        const localZenis = Number(window.localStorage.getItem(LS_ZENIS) ?? "0") || 0;
        const localUnlocked = JSON.parse(
          window.localStorage.getItem(LS_UNLOCKED) ?? "[]",
        ) as string[];
        if (localZenis > 0 || localUnlocked.length > 2) {
          const mRes = await fetch("/api/games/dragon-crystal/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "merge_local",
              localZenis,
              localUnlocked,
            }),
          });
          if (mRes.ok) {
            const mData = (await mRes.json()) as { profile: CloudProfile };
            setCloudProfile(mData.profile);
            setZenis(mData.profile.zenis);
            setUnlockedIds(mData.profile.unlockedIds);
            setEquippedId(mData.profile.equippedId);
            return;
          }
        }
      }

      setZenis(prof.zenis);
      setUnlockedIds(prof.unlockedIds);
      setEquippedId(prof.equippedId);
    } catch {
      // Offline / no DB fallback stays on localStorage
    }
  }, []);

  useEffect(() => {
    if (session?.user) {
      void syncCloudProfile();
    } else {
      setCloudProfile(null);
    }
  }, [session?.user, syncCloudProfile]);

  const persistLocal = useCallback((nextZenis: number, nextUnlocked: string[], nextEq: string) => {
    try {
      window.localStorage.setItem(LS_ZENIS, String(nextZenis));
      window.localStorage.setItem(LS_UNLOCKED, JSON.stringify(nextUnlocked));
      window.localStorage.setItem(LS_EQUIPPED, nextEq);
    } catch {
      // Ignore
    }
  }, []);

  const claimSoloVictory = useCallback(
    async (defeatedId: string, wave: number) => {
      if (cloudProfile) {
        try {
          const res = await fetch("/api/games/dragon-crystal/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "claim_solo_win",
              opponentId: defeatedId,
              difficulty,
              wave,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as { profile: CloudProfile; reward: number };
            setCloudProfile(data.profile);
            setZenis(data.profile.zenis);
            setLastReward((prev) => prev + data.reward);
            return;
          }
        } catch {
          // Fallback local
        }
      }
      const reward = calcSoloReward(defeatedId, difficulty, wave);
      setZenis((prev) => {
        const next = prev + reward;
        persistLocal(next, unlockedIds, equippedId);
        return next;
      });
      setLastReward((prev) => prev + reward);
    },
    [cloudProfile, difficulty, unlockedIds, equippedId, persistLocal],
  );

  const handleBuyOrEquip = useCallback(
    async (char: CharacterDefinition) => {
      const unlocked = unlockedIds.includes(char.id);
      if (unlocked) {
        if (cloudProfile) {
          const res = await fetch("/api/games/dragon-crystal/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "equip_character", characterId: char.id }),
          });
          if (res.ok) {
            const data = (await res.json()) as { profile: CloudProfile };
            setCloudProfile(data.profile);
            setEquippedId(data.profile.equippedId);
            return;
          }
        }
        setEquippedId(char.id);
        persistLocal(zenis, unlockedIds, char.id);
        return;
      }

      if (zenis < char.price) return;
      if (cloudProfile) {
        const res = await fetch("/api/games/dragon-crystal/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "buy_character", characterId: char.id }),
        });
        if (res.ok) {
          const data = (await res.json()) as { profile: CloudProfile };
          setCloudProfile(data.profile);
          setZenis(data.profile.zenis);
          setUnlockedIds(data.profile.unlockedIds);
          setEquippedId(data.profile.equippedId);
          return;
        }
      }
      const nextZ = zenis - char.price;
      const nextU = [...unlockedIds, char.id];
      setZenis(nextZ);
      setUnlockedIds(nextU);
      setEquippedId(char.id);
      persistLocal(nextZ, nextU, char.id);
    },
    [unlockedIds, cloudProfile, zenis, persistLocal],
  );

  const startSoloBattle = useCallback(() => {
    const match = createMatch({
      p1Id: equippedId,
      p2Id: opponentId,
      arena,
      mode: soloMode,
      difficulty,
    });
    matchRef.current = match;
    rewardClaimedRef.current = false;
    setLastReward(0);
    setPaused(false);
    setHud(snapMatch(match));
    setSoloPhase("battle");
    audioRef.current?.startBgm(arena);
  }, [equippedId, opponentId, arena, soloMode, difficulty]);

  const stopSoloBattle = useCallback(() => {
    audioRef.current?.stopBgm();
    setSoloPhase("setup");
  }, []);

  // Key remapping listener
  useEffect(() => {
    if (!remappingAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      const next = { ...keyMap, [remappingAction]: e.code };
      setKeyMap(next);
      setRemappingAction(null);
      try {
        window.localStorage.setItem(LS_KEYS, JSON.stringify(next));
      } catch {
        // Ignore
      }
    };
    window.addEventListener("keydown", onKey, { once: true });
    return () => window.removeEventListener("keydown", onKey);
  }, [remappingAction, keyMap]);

  // Solo keyboard & focus loss pause
  useEffect(() => {
    if (tab !== "solo" || soloPhase !== "battle" || remappingAction) return;

    const prevent = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
    const onDown = (e: KeyboardEvent) => {
      if (prevent.has(e.code)) e.preventDefault();
      if (e.code === "Escape" || e.code === "KeyP") {
        setPaused((p) => !p);
        return;
      }
      if (!e.repeat) {
        if (e.code === keyMap.melee) oneShotRef.current.melee = true;
        if (e.code === keyMap.special) oneShotRef.current.special = true;
        if (e.code === keyMap.ultimate) oneShotRef.current.ultimate = true;
        if (e.code === keyMap.transform) oneShotRef.current.transform = true;
        if (e.code === keyMap.melee || e.code === keyMap.guardOrVanish || e.code === "Space") {
          oneShotRef.current.mash = true;
        }
      }
      keysDownRef.current.add(e.code);
    };

    const onUp = (e: KeyboardEvent) => keysDownRef.current.delete(e.code);
    const onBlur = () => {
      keysDownRef.current.clear();
      setPaused(true);
    };

    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [tab, soloPhase, keyMap, remappingAction]);

  // Solo 60 FPS loop
  useEffect(() => {
    if (tab !== "solo" || soloPhase !== "battle") return;

    let raf = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const pad = readGamepad(prevPadButtonsRef.current);
      prevPadButtonsRef.current = pad.nextButtons;
      if (pad.pausePressed) setPaused((p) => !p);

      const m = matchRef.current;
      const ctx = canvasRef.current?.getContext("2d");

      if (m && ctx) {
        if (!paused && m.status === "playing") {
          const k = keysDownRef.current;
          const th = touchHoldRef.current;
          const os = oneShotRef.current;

          const input: CombatInput = {
            left:
              k.has(keyMap.left) ||
              k.has("ArrowLeft") ||
              Boolean(th.left) ||
              Boolean(pad.input.left),
            right:
              k.has(keyMap.right) ||
              k.has("ArrowRight") ||
              Boolean(th.right) ||
              Boolean(pad.input.right),
            up: k.has(keyMap.up) || k.has("ArrowUp") || Boolean(th.up) || Boolean(pad.input.up),
            down:
              k.has(keyMap.down) ||
              k.has("ArrowDown") ||
              Boolean(th.down) ||
              Boolean(pad.input.down),
            melee: Boolean(os.melee || th.melee || pad.input.melee),
            blast: k.has(keyMap.blast) || Boolean(th.blast) || Boolean(pad.input.blast),
            charge: k.has(keyMap.charge) || Boolean(th.charge) || Boolean(pad.input.charge),
            guardOrVanish:
              k.has(keyMap.guardOrVanish) ||
              k.has("ShiftLeft") ||
              Boolean(th.guardOrVanish) ||
              Boolean(pad.input.guardOrVanish),
            special: Boolean(os.special || th.special || pad.input.special),
            ultimate: Boolean(os.ultimate || th.ultimate || pad.input.ultimate),
            transform: Boolean(os.transform || th.transform || pad.input.transform),
            mash: Boolean(os.mash || th.mash || pad.input.mash),
          };
          oneShotRef.current = {};

          stepMatch(m, input, dt, {
            onSfx: (kind) => audioRef.current?.play(kind),
            onWaveClear: (wave, defeatedId) => {
              void claimSoloVictory(defeatedId, wave);
            },
          });

          const nextStatus = readMatchStatus(m);
          if (nextStatus === "won" || nextStatus === "lost") {
            audioRef.current?.stopBgm();
          }
        }

        renderMatchFrame(ctx, m);

        hudTimer += dt;
        if (hudTimer >= 0.05 || m.status !== "playing") {
          hudTimer = 0;
          setHud(snapMatch(m));
        }
      }

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [tab, soloPhase, paused, keyMap, claimSoloVictory]);

  const switchKbdLayout = useCallback((layout: "azerty" | "qwerty") => {
    setKbdLayout(layout);
    const next = layout === "azerty" ? AZERTY_DEFAULT : QWERTY_DEFAULT;
    setKeyMap(next);
    try {
      window.localStorage.setItem(LS_LAYOUT, layout);
      window.localStorage.setItem(LS_KEYS, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
        if (next) audioRef.current.stopBgm();
      }
      return next;
    });
  }, []);

  const toggleBgm = useCallback(() => {
    setBgmMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.bgmMuted = next;
        if (next) audioRef.current.stopBgm();
        else if (soloPhase === "battle" && matchRef.current && !paused) {
          audioRef.current.startBgm(matchRef.current.arena);
        }
      }
      return next;
    });
  }, [soloPhase, paused]);

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) void el.requestFullscreen().catch(() => {});
    else void document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const equippedChar = useMemo(() => getCharacter(equippedId), [equippedId]);
  const nextUnlock = useMemo(() => nextLockedCharacter(unlockedIds), [unlockedIds]);

  const renderTouchControls = (landscapeOverlay: boolean) => {
    const style = landscapeOverlay ? { opacity: touchOpacity / 100 } : undefined;
    const hold = (k: keyof CombatInput, v: boolean) => {
      touchHoldRef.current[k] = v;
    };
    const tap = (k: keyof CombatInput) => {
      oneShotRef.current[k] = true;
    };

    return (
      <div
        style={style}
        className={
          landscapeOverlay
            ? "pointer-events-none absolute inset-x-2 bottom-2 flex items-end justify-between"
            : "mt-2 grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-2.5"
        }
      >
        <div className="pointer-events-auto grid w-36 grid-cols-3 gap-1">
          <div />
          <button
            type="button"
            onPointerDown={() => hold("up", true)}
            onPointerUp={() => hold("up", false)}
            onPointerLeave={() => hold("up", false)}
            className="h-10 rounded bg-slate-800 text-xs font-bold text-white active:bg-amber-500"
          >
            ↑
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => hold("left", true)}
            onPointerUp={() => hold("left", false)}
            onPointerLeave={() => hold("left", false)}
            className="h-10 rounded bg-slate-800 text-xs font-bold text-white active:bg-amber-500"
          >
            ←
          </button>
          <button
            type="button"
            onPointerDown={() => hold("down", true)}
            onPointerUp={() => hold("down", false)}
            onPointerLeave={() => hold("down", false)}
            className="h-10 rounded bg-slate-800 text-xs font-bold text-white active:bg-amber-500"
          >
            ↓
          </button>
          <button
            type="button"
            onPointerDown={() => hold("right", true)}
            onPointerUp={() => hold("right", false)}
            onPointerLeave={() => hold("right", false)}
            className="h-10 rounded bg-slate-800 text-xs font-bold text-white active:bg-amber-500"
          >
            →
          </button>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              tap("melee");
              tap("mash");
            }}
            className="h-10 rounded bg-amber-500/80 px-3 text-xs font-black text-slate-950"
          >
            CàC
          </button>
          <button
            type="button"
            onPointerDown={() => hold("blast", true)}
            onPointerUp={() => hold("blast", false)}
            onPointerLeave={() => hold("blast", false)}
            className="h-10 rounded bg-sky-500/80 px-3 text-xs font-bold text-slate-950"
          >
            Ki
          </button>
          <button
            type="button"
            onPointerDown={() => hold("charge", true)}
            onPointerUp={() => hold("charge", false)}
            onPointerLeave={() => hold("charge", false)}
            className="h-10 rounded bg-emerald-500/80 px-2.5 text-xs font-bold text-slate-950"
          >
            Charge
          </button>
          <button
            type="button"
            onPointerDown={() => hold("guardOrVanish", true)}
            onPointerUp={() => hold("guardOrVanish", false)}
            onPointerLeave={() => hold("guardOrVanish", false)}
            className="h-10 rounded bg-indigo-500/80 px-2.5 text-xs font-bold text-white"
          >
            Garde
          </button>
          <button
            type="button"
            onClick={() => tap("special")}
            className="h-10 rounded bg-rose-500/80 px-2.5 text-xs font-bold text-white"
          >
            Spé
          </button>
          <button
            type="button"
            onClick={() => tap("ultimate")}
            className="h-10 rounded bg-purple-600/80 px-2.5 text-xs font-bold text-white"
          >
            Ult
          </button>
          <button
            type="button"
            onClick={() => tap("transform")}
            className="h-10 rounded bg-yellow-400/90 px-2.5 text-xs font-bold text-slate-950"
          >
            SSJ
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6">
      {/* Top Bar: Title + Zeni + Discord Auth */}
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
            {t.eyebrow}
          </p>
          <h1 className="text-xl font-black text-white sm:text-2xl">{t.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {gamepadConnected ? (
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-300">
              <Gamepad2 size={14} />
              {t.controls.gamepadConnected}
            </span>
          ) : null}

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-black text-amber-300">
            <Coins size={14} />
            {zenis.toLocaleString()} Ƶ
          </span>

          {session?.user ? (
            <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1">
              {session.user.image ? (
                <img
                  src={session.user.image}
                  alt={session.user.name ?? "Discord"}
                  className="h-6 w-6 rounded-full"
                />
              ) : null}
              <span className="text-xs font-bold text-white">
                {cloudProfile?.username ?? session.user.name}
              </span>
              <button
                type="button"
                onClick={() => void authClient.signOut()}
                title={t.auth.signOut}
                className="text-slate-400 hover:text-rose-400"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <SignInDiscord
              callbackURL="/games/dragon-pixel/arena"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
            >
              {t.auth.signInDiscord}
            </SignInDiscord>
          )}

          <Link
            href="/games"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft size={14} />
            {t.backToGames}
          </Link>
        </div>
      </header>

      {/* Main Navigation Tabs */}
      <nav className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("solo")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "solo"
              ? "bg-amber-500 text-slate-950"
              : "border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
          }`}
        >
          <Swords size={16} />
          {t.tabs.solo}
        </button>
        <button
          type="button"
          onClick={() => setTab("shop")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "shop"
              ? "bg-amber-500 text-slate-950"
              : "border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
          }`}
        >
          <ShoppingBag size={16} />
          {t.tabs.shop}
        </button>
        <button
          type="button"
          onClick={() => {
            audioRef.current?.stopBgm();
            setTab("online");
          }}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "online"
              ? "bg-amber-500 text-slate-950"
              : "border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
          }`}
        >
          <Globe size={16} />
          {t.tabs.online}
        </button>
      </nav>

      {/* TAB 1: SOLO BATTLE */}
      {tab === "solo" ? (
        soloPhase === "setup" ? (
          <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="grid gap-4 lg:grid-cols-3">
              <div>
                <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  {t.setup.mode}
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {(["quick", "tournament"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSoloMode(m)}
                      className={`rounded-xl border p-3 text-left text-xs font-bold ${
                        soloMode === m
                          ? "border-amber-400 bg-amber-500/15 text-white"
                          : "border-slate-700 bg-slate-950 text-slate-300"
                      }`}
                    >
                      {m === "quick" ? t.setup.quickMatch : t.setup.tournament}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  {t.setup.difficulty}
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {(["easy", "normal", "hard"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`rounded-xl border p-3 text-center text-xs font-bold ${
                        difficulty === d
                          ? "border-sky-400 bg-sky-500/15 text-white"
                          : "border-slate-700 bg-slate-950 text-slate-300"
                      }`}
                    >
                      {t.setup[d]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <SpritePreviewCanvas character={equippedChar} anim="idle" width={72} height={72} />
                <div>
                  <p className="text-[11px] uppercase text-slate-400">{t.setup.equipped}</p>
                  <p className="text-sm font-black text-white">{equippedChar.name}</p>
                  <p className="text-[11px] text-amber-300">
                    {equippedChar.moves.specialName} · {equippedChar.moves.ultimateName}
                  </p>
                </div>
              </div>
            </div>

            {soloMode === "quick" ? (
              <div>
                <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  {t.setup.opponent}
                </h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                  {CHARACTERS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setOpponentId(c.id)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                        opponentId === c.id
                          ? "border-rose-400 bg-rose-500/15 text-white"
                          : "border-slate-700 bg-slate-950 text-slate-300"
                      }`}
                    >
                      <span className="block truncate">{c.name}</span>
                      <span className="text-[10px] text-slate-400">
                        {t.shop.tier} {c.tier}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                {t.setup.arena}
              </h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {ARENA_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setArena(id)}
                    className={`rounded-xl border px-3 py-2 text-center text-xs font-bold ${
                      arena === id
                        ? "border-amber-400 bg-amber-500/15 text-white"
                        : "border-slate-700 bg-slate-950 text-slate-300"
                    }`}
                  >
                    {t.arenas[id]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={startSoloBattle}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-black text-slate-950 shadow-lg hover:bg-amber-400"
              >
                <Swords size={18} />
                {t.setup.playNow}
              </button>
            </div>
          </div>
        ) : (
          <div ref={stageRef} className="space-y-2">
            {/* 16:9 Arena Canvas with Ultra-Compact Corner HUD */}
            <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-black">
              <canvas
                ref={canvasRef}
                width={ARENA_WIDTH}
                height={ARENA_HEIGHT}
                className="block aspect-video w-full select-none"
              />

              {/* Corner HUD ONLY (never blocks arena center) */}
              {hud ? (
                <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-start justify-between gap-2">
                  {/* P1 Top-Left */}
                  <div className="w-44 rounded-lg bg-slate-950/75 p-2 sm:w-56">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="truncate text-white">{equippedChar.name}</span>
                      <span className="text-amber-300">{hud.p1Form}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded bg-slate-800">
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${Math.max(0, (hud.p1Hp / hud.p1MaxHp) * 100)}%` }}
                      />
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-800">
                      <div
                        className="h-full bg-sky-400 transition-all"
                        style={{ width: `${Math.max(0, (hud.p1Ki / hud.p1KiMax) * 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Center compact controls & wave */}
                  <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-slate-200">
                    {soloMode === "tournament" ? (
                      <span className="text-amber-400">
                        {t.hud.wave} {hud.wave}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setPaused((p) => !p)}
                      title={paused ? t.setup.resume : t.setup.pause}
                      className="p-1 hover:text-amber-400"
                    >
                      {paused ? <Play size={13} /> : <Pause size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={toggleBgm}
                      title={bgmMuted ? t.audio.bgmOff : t.audio.bgmOn}
                      className="p-1 hover:text-amber-400"
                    >
                      <Music size={13} className={bgmMuted ? "text-slate-500" : "text-amber-300"} />
                    </button>
                    <button
                      type="button"
                      onClick={toggleMute}
                      title={muted ? t.audio.soundOff : t.audio.soundOn}
                      className="p-1 hover:text-amber-400"
                    >
                      {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      title={isFullscreen ? t.audio.exitFullscreen : t.audio.fullscreen}
                      className="p-1 hover:text-amber-400"
                    >
                      {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                    </button>
                  </div>

                  {/* P2 Top-Right */}
                  <div className="w-44 rounded-lg bg-slate-950/75 p-2 text-right sm:w-56">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-amber-300">{hud.p2Form}</span>
                      <span className="truncate text-white">{hud.p2Name}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded bg-slate-800">
                      <div
                        className="ml-auto h-full bg-rose-500 transition-all"
                        style={{ width: `${Math.max(0, (hud.p2Hp / hud.p2MaxHp) * 100)}%` }}
                      />
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-800">
                      <div
                        className="ml-auto h-full bg-sky-400 transition-all"
                        style={{ width: `${Math.max(0, (hud.p2Ki / hud.p2KiMax) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Beam Clash Tug-of-War */}
              {hud?.clashTension !== null && hud?.clashTension !== undefined ? (
                <div className="pointer-events-none absolute inset-x-0 top-16 mx-auto max-w-sm rounded-xl border border-amber-400 bg-slate-950/85 px-4 py-2 text-center">
                  <p className="text-xs font-black text-amber-400">{t.hud.clashTitle}</p>
                  <p className="text-[11px] text-slate-200">{t.hud.clashPrompt}</p>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-rose-900">
                    <div
                      className="h-full bg-sky-400"
                      style={{ width: `${Math.max(5, Math.min(95, 50 + hud.clashTension / 2))}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {/* Mobile Landscape Touch Overlay (only on touch devices in landscape) */}
              {isTouchDevice && showTouchControls && isLandscape ? renderTouchControls(true) : null}

              {/* Pause / Victory / Defeat Modal */}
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
                    {lastReward > 0 ? (
                      <p className="mt-2 text-sm font-bold text-emerald-300">
                        {t.hud.zeniEarned} : +{lastReward} Ƶ
                      </p>
                    ) : null}
                    {nextUnlock ? (
                      <p className="mt-1 text-xs text-slate-400">
                        {t.hud.nextUnlock} : {nextUnlock.name} ({zenis}/{nextUnlock.price} Ƶ)
                      </p>
                    ) : null}
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      {paused && hud?.status === "playing" ? (
                        <button
                          type="button"
                          onClick={() => setPaused(false)}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-slate-950"
                        >
                          <Play size={14} />
                          {t.setup.resume}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={startSoloBattle}
                        className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-4 py-2 text-xs font-black text-slate-950"
                      >
                        <RotateCcw size={14} />
                        {t.setup.restart}
                      </button>
                      <button
                        type="button"
                        onClick={stopSoloBattle}
                        className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-bold text-white"
                      >
                        {t.setup.backToMenu}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Mobile Portrait Dock BELOW Arena (never covers the fight) */}
            {isTouchDevice && showTouchControls && !isLandscape ? renderTouchControls(false) : null}

            {/* Touch device settings bar */}
            {isTouchDevice ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowTouchControls((s) => !s)}
                  className="font-bold text-amber-400"
                >
                  {t.controls.touchToggle}: {showTouchControls ? "ON" : "OFF"}
                </button>
                {isLandscape && showTouchControls ? (
                  <label className="flex items-center gap-2 text-slate-300">
                    <span>{t.controls.opacity}</span>
                    <input
                      type="range"
                      min={25}
                      max={80}
                      value={touchOpacity}
                      onChange={(e) => setTouchOpacity(Number(e.target.value))}
                    />
                  </label>
                ) : null}
              </div>
            ) : null}
          </div>
        )
      ) : null}

      {/* TAB 2: SHOP & CHARACTERS */}
      {tab === "shop" ? (
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              {t.shop.previewAnim}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PREVIEW_ANIMS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setPreviewAnim(a)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    previewAnim === a
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-950 text-slate-300"
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHARACTERS.map((char) => {
              const isUnlocked = unlockedIds.includes(char.id);
              const isEquipped = equippedId === char.id;
              const canAfford = zenis >= char.price;

              return (
                <article
                  key={char.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    isEquipped
                      ? "border-amber-400 bg-amber-500/10"
                      : "border-slate-800 bg-slate-950/70"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-amber-400">
                          {t.shop.tier} {char.tier}
                        </span>
                        <h3 className="text-base font-black text-white">{char.name}</h3>
                      </div>
                      <SpritePreviewCanvas
                        character={char}
                        anim={previewAnim}
                        formLevel={
                          previewAnim === "transform" ? char.transformations.length - 1 : 0
                        }
                        width={84}
                        height={84}
                      />
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-slate-300">
                      <div>
                        {t.shop.stats.hp}: <strong className="text-white">{char.stats.hp}</strong>
                      </div>
                      <div>
                        {t.shop.stats.attack}:{" "}
                        <strong className="text-white">{char.stats.attack}</strong>
                      </div>
                      <div>
                        {t.shop.stats.kiMax}:{" "}
                        <strong className="text-white">{char.stats.kiMax}</strong>
                      </div>
                      <div>
                        {t.shop.stats.speed}:{" "}
                        <strong className="text-white">{char.stats.speed}</strong>
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] text-sky-300">
                      {t.shop.specials}: {char.moves.specialName} / {char.moves.ultimateName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {t.shop.forms}: {char.transformations.map((f) => f.name).join(" → ")}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isEquipped || (!isUnlocked && !canAfford)}
                    onClick={() => void handleBuyOrEquip(char)}
                    className={`mt-4 w-full rounded-xl py-2 text-xs font-black transition ${
                      isEquipped
                        ? "bg-emerald-500/20 text-emerald-300"
                        : isUnlocked
                          ? "bg-sky-500 text-slate-950 hover:bg-sky-400"
                          : canAfford
                            ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                            : "bg-slate-800 text-slate-500"
                    }`}
                  >
                    {isEquipped
                      ? t.shop.equippedBadge
                      : isUnlocked
                        ? t.shop.equip
                        : `${t.shop.buy} · ${char.price === 0 ? t.shop.free : `${char.price} Ƶ`}`}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* TAB 3: ONLINE MAP & PVP */}
      {tab === "online" ? (
        <OnlineLobby
          isAuthenticated={Boolean(session?.user)}
          myDiscordId={cloudProfile?.discordId ?? null}
          labels={{
            ...t.auth,
            ...t.online,
            ping: t.hud.ping,
            ki: t.hud.ki,
          }}
          onPvpEnd={() => void syncCloudProfile()}
        />
      ) : null}

      {/* Collapsible Thin Controls Strip BELOW the Canvas (never overlaps combat) */}
      <section className="mt-3 rounded-xl border border-slate-800 bg-slate-900/70">
        <button
          type="button"
          onClick={() => setControlsOpen((o) => !o)}
          className="flex w-full items-center justify-between px-4 py-2 text-xs font-bold text-slate-300 hover:text-white"
        >
          <span>
            {t.controls.toggleBar} ({kbdLayout.toUpperCase()})
          </span>
          {controlsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>

        {controlsOpen ? (
          <div className="border-t border-slate-800 px-4 py-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">{t.controls.layoutLabel}:</span>
                <button
                  type="button"
                  onClick={() => switchKbdLayout("azerty")}
                  className={`rounded px-2 py-1 font-bold ${
                    kbdLayout === "azerty"
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {t.controls.azerty}
                </button>
                <button
                  type="button"
                  onClick={() => switchKbdLayout("qwerty")}
                  className={`rounded px-2 py-1 font-bold ${
                    kbdLayout === "qwerty"
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {t.controls.qwerty}
                </button>
              </div>
              <span className="text-slate-400">{t.controls.remapHint}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 lg:grid-cols-6">
              {(
                [
                  ["up", t.controls.moveUp],
                  ["down", t.controls.moveDown],
                  ["left", t.controls.moveLeft],
                  ["right", t.controls.moveRight],
                  ["melee", t.controls.melee],
                  ["blast", t.controls.blast],
                  ["charge", t.controls.charge],
                  ["guardOrVanish", t.controls.guard],
                  ["special", t.controls.special],
                  ["ultimate", t.controls.ultimate],
                  ["transform", t.controls.transform],
                ] as [KeyAction, string][]
              ).map(([action, label]) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => setRemappingAction(action)}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                    remappingAction === action
                      ? "border-amber-400 bg-amber-500/20 text-amber-300"
                      : "border-slate-800 bg-slate-950 text-slate-300"
                  }`}
                >
                  <span className="truncate">{label}</span>
                  <kbd className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-white">
                    {remappingAction === action
                      ? t.controls.pressKey
                      : formatKeyCode(keyMap[action])}
                  </kbd>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
