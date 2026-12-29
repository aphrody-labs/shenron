// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Map as MapIcon,
  Music,
  Pause,
  Play,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  UserCog,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { HUB_BG_URL } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import {
  ARENA_MAPS,
  MAP_BY_ID,
  PVP_STAKE,
  battleRoyaleKillReward,
} from "@/lib/ryoki-arena/catalog";
import { RyokiCombatEngine } from "@/lib/ryoki-arena/combat-engine";
import { gamepadButtonLabels, sharedGamepadManager } from "@/lib/ryoki-arena/gamepad-manager";
import { drawFighterPortrait, preloadDragonPixelAssets } from "@/lib/ryoki-arena/pixel-renderer";
import type {
  AppearanceConfig,
  CombatHudSnapshot,
  GameMode,
  GamepadSnapshot,
  LeaderboardRow,
  MapId,
  PassiveSkillId,
  RyokiProfile,
  SkillSlotId,
  TransformationConfig,
  UnlockableWeaponId,
  WeaponId,
} from "@/lib/ryoki-arena/types";
import { BattlePassPanel } from "./BattlePassPanel";
import { CharacterCreator } from "./CharacterCreator";
import { MapSelectModal } from "./MapSelectModal";
import { ShopPanel } from "./ShopPanel";
import { SkillTreePanel } from "./SkillTreePanel";
import "./ryoki-arena.css";

type Screen =
  | "hub"
  | "map_select"
  | "fight"
  | "creator"
  | "shop"
  | "pass"
  | "skills"
  | "leaderboard";

interface RyokiArenaClientProps {
  username: string;
}

async function safeJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text.trim()) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return {} as T;
  }
}

export function RyokiArenaClient({ username }: RyokiArenaClientProps) {
  const t = useTranslations("ryokiArena");
  const [screen, setScreen] = useState<Screen>("hub");
  const [profile, setProfile] = useState<RyokiProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<GameMode>("pvp");
  const [selectedMapId, setSelectedMapId] = useState<MapId>("namek_violet");
  const [hud, setHud] = useState<CombatHudSnapshot | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [showTouch, setShowTouch] = useState(false);
  const [showMoveset, setShowMoveset] = useState(false);
  const [gamepadSnap, setGamepadSnap] = useState<GamepadSnapshot>(() =>
    sharedGamepadManager.getSnapshot(),
  );
  const [muted, setMuted] = useState(false);
  const [bgmMuted, setBgmMuted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitRef = useRef<HTMLCanvasElement | null>(null);
  const combatPortraitRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RyokiCombatEngine | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ryoki-arena/profile", { cache: "no-store" });
      const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
      if (!res.ok || !data.ok || !data.profile) {
        throw new Error(data.error === "unauthorized" ? t("errorUnauthorized") : t("errorServer"));
      }
      setProfile(data.profile);
      if (data.profile.dailyRewardJustClaimed) {
        setBannerMsg(`${t("passSourceDaily")} · +100 ${t("ryoki")}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadProfile();
    preloadDragonPixelAssets();
    dragonPixelAudio.preloadCombatSfx();
    sharedGamepadManager.attach();
    const unsub = sharedGamepadManager.subscribe((s) => setGamepadSnap(s));
    if (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches) {
      setShowTouch(true);
    }
    const id = window.setInterval(() => {
      setGamepadSnap(sharedGamepadManager.getSnapshot());
    }, 650);
    return () => {
      unsub();
      window.clearInterval(id);
      dragonPixelAudio.stopBgm();
    };
  }, [loadProfile]);

  useEffect(() => {
    if (screen !== "fight") {
      const onFirstInteract = () => {
        dragonPixelAudio.unlock();
        dragonPixelAudio.playBgm("hub");
      };
      window.addEventListener("pointerdown", onFirstInteract, { once: true });
      window.addEventListener("keydown", onFirstInteract, { once: true });
      return () => {
        window.removeEventListener("pointerdown", onFirstInteract);
        window.removeEventListener("keydown", onFirstInteract);
      };
    }
    return undefined;
  }, [screen]);

  const loadLeaderboard = useCallback(async () => {
    const res = await fetch("/api/ryoki-arena/leaderboard", { cache: "no-store" });
    const data = await safeJson<{ ok?: boolean; leaderboard?: LeaderboardRow[] }>(res);
    if (data.ok && Array.isArray(data.leaderboard)) {
      setLeaderboard(data.leaderboard);
    }
  }, []);

  useEffect(() => {
    if (screen !== "hub" || !profile) return;
    let raf = 0;
    const render = () => {
      const c = portraitRef.current;
      if (c) {
        const ctx = c.getContext("2d");
        if (ctx) {
          drawFighterPortrait(
            ctx,
            c.width,
            profile.appearance,
            profile.transformation,
            false,
            profile.equippedWeapon,
          );
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [screen, profile]);

  useEffect(() => {
    if (screen !== "fight" || !hud) return;
    const c = combatPortraitRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    drawFighterPortrait(
      ctx,
      c.width,
      hud.player.appearance,
      hud.player.transformation,
      hud.player.transformed,
      hud.player.weapon,
    );
  }, [screen, hud?.player.transformed, hud?.player.weapon]);

  useEffect(() => {
    if (screen !== "fight" || !profile) return;
    const map = MAP_BY_ID.get(selectedMapId) ?? ARENA_MAPS[0]!;
    const masteryLvl =
      profile.equippedWeapon !== "none" ? (profile.weaponMastery[profile.equippedWeapon] ?? 0) : 0;

    const engine = new RyokiCombatEngine({
      map,
      mode: selectedMode,
      playerName: profile.appearance.fighterName || username,
      stats: profile.stats,
      appearance: profile.appearance,
      transformation: profile.transformation,
      weapon: profile.equippedWeapon,
      weaponMasteryLevel: masteryLvl,
      ryokiBalance: profile.ryoki,
      callbacks: {
        onHudUpdate: (snap) => {
          setHud(snap);
          setGamepadSnap(snap.gamepad);
        },
        onMatchEnd: async (result, opponentName) => {
          const res = await fetch("/api/ryoki-arena/match/settle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "pvp",
              result,
              opponentName,
              mapId: selectedMapId,
            }),
          });
          const data = await safeJson<{
            ok?: boolean;
            ryokiDelta?: number;
            xpGained?: number;
            passXpGained?: number;
            leveledUp?: boolean;
            profile?: RyokiProfile;
          }>(res);
          if (data.ok && data.profile) {
            setProfile(data.profile);
            const sign = (data.ryokiDelta ?? 0) >= 0 ? "+" : "";
            setBannerMsg(
              `${sign}${data.ryokiDelta ?? 0} ${t("ryoki")} · +${data.xpGained ?? 0} XP · +${data.passXpGained ?? 0} XP Pass`,
            );
          }
        },
        onBrKill: async (streak, _reward, victimName) => {
          const res = await fetch("/api/ryoki-arena/match/settle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "battle_royale",
              result: "kill",
              streak,
              opponentName: victimName,
              mapId: selectedMapId,
            }),
          });
          const data = await safeJson<{ ok?: boolean; profile?: RyokiProfile }>(res);
          if (data.ok && data.profile) {
            setProfile(data.profile);
          }
        },
      },
    });
    engineRef.current = engine;
    if (canvasRef.current) {
      engine.mount(canvasRef.current);
    }

    const keyMap = (code: string): Parameters<RyokiCombatEngine["setKey"]>[0] | null => {
      switch (code) {
        case "KeyA":
        case "KeyQ":
        case "ArrowLeft":
          return "left";
        case "KeyD":
        case "ArrowRight":
          return "right";
        case "KeyW":
        case "KeyZ":
        case "ArrowUp":
        case "Space":
          return "up";
        case "KeyS":
        case "ArrowDown":
          return "down";
        case "KeyJ":
          return "light";
        case "KeyK":
          return "medium";
        case "KeyL":
          return "heavy";
        case "KeyI":
          return "special";
        case "KeyO":
          return "ultimate";
        case "ShiftLeft":
        case "ShiftRight":
          return "guard";
        case "KeyU":
          return "charge";
        case "KeyT":
          return "transform";
        case "KeyF":
          return "flyToggle";
        case "KeyC":
          return "sprintToggle";
        case "KeyE":
          return "superDash";
        default:
          return null;
      }
    };

    const onDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        engine.togglePause();
        return;
      }
      const mapped = keyMap(e.code);
      if (mapped) {
        e.preventDefault();
        engine.setKey(mapped, true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const mapped = keyMap(e.code);
      if (mapped) {
        e.preventDefault();
        engine.setKey(mapped, false);
      }
    };

    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      engine.destroy();
      engineRef.current = null;
    };
  }, [screen, selectedMapId, selectedMode, username, t]);

  async function handleSaveCustomization(
    appearance: AppearanceConfig,
    transformation: TransformationConfig,
  ) {
    const res = await fetch("/api/ryoki-arena/customize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appearance, transformation }),
    });
    const data = await safeJson<{ ok?: boolean; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) throw new Error(t("errorGeneric"));
    setProfile(data.profile);
  }

  async function handleBuyCosmetic(itemId: string) {
    const res = await fetch("/api/ryoki-arena/shop/buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "cosmetic", itemId }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(data.error === "already_owned" ? t("owned") : t("errorGeneric"));
    }
    setProfile(data.profile);
  }

  async function handleBuyDailyOffer(offerId: string) {
    const res = await fetch("/api/ryoki-arena/shop/buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "daily_offer", offerId }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(data.error === "already_purchased_today" ? t("owned") : t("errorGeneric"));
    }
    setProfile(data.profile);
  }

  async function handleBuySkillPoint() {
    const res = await fetch("/api/ryoki-arena/shop/buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "skill_point" }),
    });
    const data = await safeJson<{ ok?: boolean; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(t("errorGeneric"));
    }
    setProfile(data.profile);
  }

  async function handleSkillAction(body: Record<string, unknown>) {
    const res = await fetch("/api/ryoki-arena/skill-tree", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await safeJson<{ ok?: boolean; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(t("errorGeneric"));
    }
    setProfile(data.profile);
  }

  async function handleUpgradePassPremium(): Promise<string> {
    const res = await fetch("/api/ryoki-arena/pass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upgrade_premium" }),
    });
    const data = await safeJson<{
      ok?: boolean;
      rewardSummary?: string;
      profile?: RyokiProfile;
    }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(t("errorGeneric"));
    }
    setProfile(data.profile);
    return data.rewardSummary ?? t("passActive");
  }

  async function handleClaimPassTier(tier: number, track: "free" | "premium"): Promise<string> {
    const res = await fetch("/api/ryoki-arena/pass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim_tier", tier, track }),
    });
    const data = await safeJson<{
      ok?: boolean;
      rewardSummary?: string;
      profile?: RyokiProfile;
    }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(t("errorGeneric"));
    }
    setProfile(data.profile);
    return data.rewardSummary ?? t("passDone");
  }

  function startMode(mode: GameMode) {
    dragonPixelAudio.unlock();
    dragonPixelAudio.playSfx("ui_select", { volume: 0.55 });
    if (mode === "pvp" && profile && profile.ryoki < PVP_STAKE) {
      setBannerMsg(`${profile.ryoki} ${t("ryoki")} < ${PVP_STAKE}`);
      return;
    }
    setSelectedMode(mode);
    setScreen("map_select");
  }

  const gpLabels = gamepadButtonLabels(gamepadSnap.family);

  if (loading) {
    return (
      <div className="ra-root ra-gold-frame mx-auto my-6 max-w-4xl rounded-xl p-10 text-center">
        <div className="ra-gold-text text-2xl font-black uppercase">{t("brand")}</div>
        <p className="mt-2 text-xs text-slate-300">{t("loading")}</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="ra-root ra-gold-frame mx-auto my-6 max-w-xl rounded-xl p-8 text-center">
        <p className="text-sm font-bold text-rose-300">{error ?? t("errorGeneric")}</p>
        <button
          type="button"
          onClick={() => void loadProfile()}
          className="ra-btn-pill ra-btn-gold mt-4 px-6 py-2 text-xs"
        >
          {t("retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="ra-root mx-auto max-w-6xl space-y-4">
      {/* Top status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-amber-400/70 bg-slate-950/95 px-4 py-2.5 shadow-lg">
        <div className="flex flex-wrap items-center gap-3">
          <span className="ra-gold-text text-lg font-black uppercase tracking-wider">
            {t("brand")}
          </span>
          <span className="rounded-full border border-rose-400/60 bg-rose-950/60 px-2.5 py-0.5 text-[10px] font-black uppercase text-rose-200">
            {t("rankBadge", {
              rank: profile.evolutionRank,
              title: profile.stats.evolutionTitle,
            })}
          </span>
          <span className="rounded-full border border-sky-400/50 bg-sky-950/60 px-2.5 py-0.5 text-[10px] font-bold text-sky-200">
            {t("levelXpBadge", {
              level: profile.level,
              xp: profile.xp,
              need: profile.xpForNextLevel,
            })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMoveset((v) => !v)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-black transition ${
              gamepadSnap.connected
                ? "border-emerald-400 bg-emerald-950/80 text-emerald-300"
                : "border-slate-600 bg-slate-900 text-slate-300 hover:border-amber-400"
            }`}
            title={t("gamepadTooltip")}
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            {gamepadSnap.connected
              ? t("gamepadConnected", { family: gamepadSnap.family.toUpperCase() })
              : t("gamepadDisconnected")}
          </button>

          <button
            type="button"
            onClick={() => {
              const m = dragonPixelAudio.toggleMute();
              setMuted(m);
            }}
            aria-label={t("audioSfxAria")}
            className="rounded-full border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-amber-400"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-300" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              const m = dragonPixelAudio.toggleBgmMute();
              setBgmMuted(m);
            }}
            aria-label={t("audioBgmAria")}
            className="rounded-full border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-amber-400"
          >
            <Music
              className={`h-4 w-4 ${bgmMuted || muted ? "text-rose-400" : "text-amber-300"}`}
            />
          </button>

          <div className="flex items-center gap-1.5 rounded-full border-2 border-amber-400 bg-amber-950/50 px-3 py-0.5 text-xs font-black text-amber-300">
            <Coins className="h-3.5 w-3.5" />
            {`${profile.ryoki} ${t("ryoki")}`}
          </div>
        </div>
      </div>

      {/* Moveset & Gamepad Reference Drawer */}
      {showMoveset && (
        <div className="ra-gold-frame rounded-xl p-4 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 font-black uppercase text-amber-300">
              <Gamepad2 className="h-4 w-4" />
              {gamepadSnap.connected
                ? t("movesetConnectedTitle", {
                    name: gamepadSnap.name || gamepadSnap.family.toUpperCase(),
                  })
                : t("movesetDefaultTitle")}
            </div>
            <button
              type="button"
              onClick={() => setShowMoveset(false)}
              className="rounded bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-200"
            >
              {t("close")}
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <MoveRow label={t("mvMove")} pad={t("mvMovePad")} kb={t("mvMoveKb")} />
            <MoveRow label={t("mvJump")} pad={gpLabels.jump} kb={t("mvJumpKb")} />
            <MoveRow label={t("mvLight")} pad={gpLabels.light} kb={t("mvLightKb")} />
            <MoveRow label={t("mvMedium")} pad={gpLabels.medium} kb={t("mvMediumKb")} />
            <MoveRow label={t("mvHeavy")} pad={gpLabels.heavy} kb={t("mvHeavyKb")} />
            <MoveRow label={t("mvSpecial")} pad={gpLabels.special} kb={t("mvSpecialKb")} />
            <MoveRow label={t("mvUltimate")} pad={gpLabels.ultimate} kb={t("mvUltimateKb")} />
            <MoveRow label={t("mvGuard")} pad={gpLabels.guard} kb={t("mvGuardKb")} />
            <MoveRow label={t("mvDash")} pad={gpLabels.dash} kb={t("mvDashKb")} />
            <MoveRow label={t("mvCharge")} pad={gpLabels.charge} kb={t("mvChargeKb")} />
            <MoveRow label={t("mvTransform")} pad={gpLabels.transform} kb={t("mvTransformKb")} />
            <MoveRow
              label={t("mvFlyPause")}
              pad={`${gpLabels.fly} / ${gpLabels.pause}`}
              kb={t("mvFlyPauseKb")}
            />
          </div>
        </div>
      )}

      {bannerMsg && (
        <div className="flex items-center justify-between rounded-lg border-2 border-amber-400 bg-amber-950/75 px-4 py-2 text-xs font-bold text-amber-100">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="ml-3 rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-black uppercase text-amber-200"
          >
            {t("okBtn")}
          </button>
        </div>
      )}

      {/* HUB SCREEN */}
      {screen === "hub" && (
        <div
          className="ra-hub-backdrop relative overflow-hidden rounded-2xl border-4 border-amber-400 p-5 shadow-2xl sm:p-8"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.74) 0%, rgba(15,23,42,0.88) 100%), url("${HUB_BG_URL}")`,
          }}
        >
          <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
            {/* Left: Real-Sprite Fighter Card */}
            <div className="ra-gold-frame flex flex-col items-center rounded-xl p-4 text-center">
              <canvas
                ref={portraitRef}
                width={176}
                height={176}
                className="ra-pixel-canvas rounded-xl border-2 border-amber-300 shadow-lg"
              />
              <div className="mt-3 text-lg font-black uppercase text-amber-300">
                {profile.appearance.fighterName}
              </div>
              <div className="text-[11px] font-bold text-sky-300">
                {t("rankBadge", {
                  rank: profile.evolutionRank,
                  title: profile.stats.evolutionTitle,
                })}
              </div>

              <div className="mt-3 grid w-full grid-cols-2 gap-1.5 text-[11px]">
                <MiniStat label={t("hp")} value={`${profile.stats.hp}`} color="#22c55e" />
                <MiniStat label={t("force")} value={`${profile.stats.force}`} color="#f97316" />
                <MiniStat
                  label={t("speed")}
                  value={t("speedLevelVal", { speed: profile.stats.speed })}
                  color="#38bdf8"
                />
                <MiniStat label={t("ki")} value={`${profile.stats.ki}`} color="#facc15" />
              </div>

              <div className="mt-3 w-full rounded-lg border border-purple-400/50 bg-slate-950/80 px-2.5 py-1.5 text-[11px]">
                <div className="flex items-center justify-between font-bold text-purple-200">
                  <span>{t("passBtn")}</span>
                  <span>
                    {t("hubPassTierShort", {
                      tier: profile.battlePass.tier,
                      max: profile.battlePass.maxTier,
                    })}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
                    style={{
                      width: `${Math.min(100, Math.round((profile.battlePass.tier / profile.battlePass.maxTier) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Right: Game Modes & Progression Hub */}
            <div className="flex flex-col justify-between space-y-5">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-950/70 px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" /> {t("hubTagline")}
                </div>
                <h1 className="ra-gold-text mt-2 text-3xl font-black uppercase tracking-wider sm:text-4xl">
                  {t("hubTitle")}
                </h1>
                <p className="mt-1.5 max-w-2xl text-xs text-slate-200 sm:text-sm">{t("hubSub")}</p>

                {/* Primary Play Modes */}
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => startMode("pvp")}
                    className="ra-btn-pill ra-btn-gold flex flex-col items-center gap-1 rounded-2xl px-4 py-3.5 text-center"
                  >
                    <Swords className="h-6 w-6" />
                    <span className="text-sm font-black">{t("modePvp")}</span>
                    <span className="text-[10px] font-bold opacity-85">{t("hubPvpSub")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startMode("battle_royale")}
                    className="ra-btn-pill ra-btn-green flex flex-col items-center gap-1 rounded-2xl px-4 py-3.5 text-center"
                  >
                    <Flame className="h-6 w-6" />
                    <span className="text-sm font-black">{t("modeBr")}</span>
                    <span className="text-[10px] font-bold opacity-85">
                      {t("hubBrSub", {
                        first: battleRoyaleKillReward(1),
                        fifth: battleRoyaleKillReward(5),
                      })}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startMode("training")}
                    className="ra-btn-pill ra-btn-violet flex flex-col items-center gap-1 rounded-2xl px-4 py-3.5 text-center"
                  >
                    <Shield className="h-6 w-6" />
                    <span className="text-sm font-black">{t("modeTraining")}</span>
                    <span className="text-[10px] font-bold opacity-90">{t("hubTrainingSub")}</span>
                  </button>
                </div>
              </div>

              {/* Progression & Shop Navigation Buttons */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <HubNavBtn
                  icon={<UserCog className="h-5 w-5 text-sky-300" />}
                  label={t("hubCreatorLabel")}
                  sub={t("hubCreatorSub")}
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                    setScreen("creator");
                  }}
                />
                <HubNavBtn
                  icon={<ShoppingBag className="h-5 w-5 text-amber-300" />}
                  label={t("hubShopLabel")}
                  sub={t("shopDailySub")}
                  badge={t("shopDailyBadge")}
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                    setScreen("shop");
                  }}
                />
                <HubNavBtn
                  icon={<Award className="h-5 w-5 text-purple-300" />}
                  label={t("passBtn")}
                  sub={t("hubPassTierShort", {
                    tier: profile.battlePass.tier,
                    max: profile.battlePass.maxTier,
                  })}
                  badge={
                    profile.battlePass.claimableCount > 0
                      ? `${profile.battlePass.claimableCount}`
                      : undefined
                  }
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                    setScreen("pass");
                  }}
                />
                <HubNavBtn
                  icon={<Zap className="h-5 w-5 text-emerald-300" />}
                  label={t("hubSkillsLabel")}
                  sub={t("hubSkillsSub", {
                    pts: profile.skillPoints,
                    rank: profile.evolutionRank,
                  })}
                  badge={profile.skillPoints > 0 ? `${profile.skillPoints}` : undefined}
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                    setScreen("skills");
                  }}
                />
                <HubNavBtn
                  icon={<Trophy className="h-5 w-5 text-yellow-300" />}
                  label={t("hubLbLabel")}
                  sub={t("hubLbSub", { wins: profile.pvpWins, kills: profile.brKills })}
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                    void loadLeaderboard();
                    setScreen("leaderboard");
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MAP SELECT */}
      {screen === "map_select" && (
        <MapSelectModal
          selectedMapId={selectedMapId}
          onSelect={setSelectedMapId}
          onConfirm={() => setScreen("fight")}
          onBack={() => setScreen("hub")}
        />
      )}

      {/* CHARACTER CREATOR */}
      {screen === "creator" && (
        <CharacterCreator
          profile={profile}
          onSave={handleSaveCustomization}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* SHOP + DAILY ROTATING SHOP */}
      {screen === "shop" && (
        <ShopPanel
          profile={profile}
          onBuyCosmetic={handleBuyCosmetic}
          onBuyDailyOffer={handleBuyDailyOffer}
          onBuySkillPoint={handleBuySkillPoint}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* SEASON 1 BATTLE PASS */}
      {screen === "pass" && (
        <BattlePassPanel
          profile={profile}
          onUpgradePremium={handleUpgradePassPremium}
          onClaimTier={handleClaimPassTier}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* SKILL TREE + CHARACTER EVOLUTION */}
      {screen === "skills" && (
        <SkillTreePanel
          profile={profile}
          onUnlockTree={() => handleSkillAction({ action: "unlock_tree" })}
          onUpgradeSlot={(slot: SkillSlotId, weaponId?: UnlockableWeaponId) =>
            handleSkillAction({ action: "upgrade", slot, weaponId })
          }
          onUpgradePassive={(passiveId: PassiveSkillId) =>
            handleSkillAction({ action: "upgrade_passive", passiveId })
          }
          onEvolveCharacter={() => handleSkillAction({ action: "evolve_character" })}
          onEquipWeapon={(weaponId: WeaponId) =>
            handleSkillAction({ action: "equip_weapon", weaponId })
          }
          onClose={() => setScreen("hub")}
        />
      )}

      {/* LEADERBOARD */}
      {screen === "leaderboard" && (
        <div className="ra-gold-frame rounded-xl p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase">
              <Crown className="h-6 w-6 text-amber-400" /> {t("lbTitle")}
            </h2>
            <button
              type="button"
              onClick={() => setScreen("hub")}
              className="ra-btn-pill ra-btn-silver px-4 py-1.5 text-xs"
            >
              {t("back")}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-amber-400/40 text-[11px] uppercase text-amber-300">
                  <th className="py-2 pr-3">{t("lbRank")}</th>
                  <th className="py-2 pr-3">{t("lbFighter")}</th>
                  <th className="py-2 pr-3">{t("lbLevelRank")}</th>
                  <th className="py-2 pr-3">{t("lbPvpW")}</th>
                  <th className="py-2 pr-3">{t("lbBrKo")}</th>
                  <th className="py-2">{t("ryoki")}</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row) => (
                  <tr key={`${row.rank}-${row.username}`} className="border-b border-slate-800/80">
                    <td className="py-2 pr-3 font-black text-amber-300">{`#${row.rank}`}</td>
                    <td className="py-2 pr-3 font-bold text-white">{row.username}</td>
                    <td className="py-2 pr-3 text-sky-300">
                      {t("lbLevelRankVal", { level: row.level, rank: row.evolutionRank })}
                    </td>
                    <td className="py-2 pr-3 font-bold text-emerald-300">{row.pvpWins}</td>
                    <td className="py-2 pr-3 text-purple-300">
                      {t("lbBrKillsVal", { kills: row.brKills, streak: row.brBestStreak })}
                    </td>
                    <td className="py-2 font-black text-amber-300">{row.ryoki}</td>
                  </tr>
                ))}
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      {t("lbEmpty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ACTIVE COMBAT ARENA */}
      {screen === "fight" && (
        <div className="space-y-3">
          {/* Combat HUD */}
          {hud && (
            <div className="grid items-center gap-3 rounded-xl border-2 border-amber-400/80 bg-slate-950/95 p-3 sm:grid-cols-[1fr_auto_1fr]">
              {/* Player bar */}
              <div className="flex items-center gap-2.5">
                <canvas
                  ref={combatPortraitRef}
                  width={56}
                  height={56}
                  className="ra-pixel-canvas h-14 w-14 shrink-0 rounded-lg border-2 border-amber-300"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="truncate text-amber-300">
                      {hud.player.name}
                      {hud.player.transformed ? ` [${hud.player.transformationName}]` : ""}
                    </span>
                    <span className="text-emerald-300">
                      {`${hud.player.hp}/${hud.player.maxHp}`}
                    </span>
                  </div>
                  <div className="mt-1 h-3 overflow-hidden rounded bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-lime-300 transition-all"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.player.hp / hud.player.maxHp) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded bg-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-sky-400 to-yellow-300 transition-all"
                        style={{
                          width: `${Math.max(0, Math.min(100, (hud.player.ki / hud.player.maxKi) * 100))}%`,
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-black text-sky-300">
                      {t("hudKiVal", { ki: hud.player.ki, max: hud.player.maxKi })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Center Timer / Mode */}
              <div className="flex flex-col items-center justify-center px-2 text-center">
                <div className="text-2xl font-black text-amber-300">
                  {hud.mode === "training" ? t("hudInf") : hud.timerSec}
                </div>
                <div className="text-[10px] font-black uppercase text-slate-400">
                  {hud.mode === "battle_royale"
                    ? t("hudBrStreak", { streak: hud.brStreak, earned: hud.brTotalEarned })
                    : hud.mode.toUpperCase()}
                </div>
                {hud.player.comboCount >= 2 && (
                  <div className="mt-0.5 rounded bg-orange-500 px-2 py-0.5 text-[10px] font-black text-slate-950">
                    {t("hudHitsCombo", {
                      count: hud.player.comboCount,
                      dmg: hud.player.comboDamage,
                    })}
                  </div>
                )}
              </div>

              {/* Opponent bar */}
              <div className="flex flex-row-reverse items-center gap-2.5">
                {hud.opponent.portraitUrl && (
                  <img
                    src={hud.opponent.portraitUrl}
                    alt={hud.opponent.name}
                    className="ra-pixel-canvas h-14 w-14 shrink-0 rounded-lg border-2 border-rose-400 object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-rose-300">
                      {`${hud.opponent.hp}/${hud.opponent.maxHp}`}
                    </span>
                    <span className="truncate text-rose-200">{hud.opponent.name}</span>
                  </div>
                  <div className="mt-1 h-3 overflow-hidden rounded bg-slate-800">
                    <div
                      className="ml-auto h-full bg-gradient-to-l from-rose-500 to-orange-400 transition-all"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.opponent.hp / hud.opponent.maxHp) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-end gap-2 text-[10px] font-bold text-slate-400">
                    <span>{t("hudKiVal", { ki: hud.opponent.ki, max: hud.opponent.maxKi })}</span>
                    {hud.mode === "battle_royale" && (
                      <span>{t("hudAliveBots", { count: hud.aliveBots })}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Main 1280x720 Canvas */}
          <div className="relative overflow-hidden rounded-2xl border-4 border-amber-400 bg-slate-950 shadow-2xl">
            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              className="ra-pixel-canvas block aspect-video w-full"
            />

            {hud?.parryFlash && (
              <div className="pointer-events-none absolute inset-0 border-4 border-emerald-400/90 bg-emerald-400/15" />
            )}

            {hud?.koBanner && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/35">
                <div className="ra-gold-text rounded-xl border-4 border-amber-300 bg-slate-950/90 px-8 py-4 text-center text-3xl font-black uppercase sm:text-5xl">
                  {hud.koBanner}
                </div>
              </div>
            )}

            {(hud?.phase === "paused" || hud?.phase === "victory" || hud?.phase === "defeat") && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 p-4">
                <div className="ra-gold-frame max-w-sm rounded-xl p-6 text-center">
                  <div className="ra-gold-text text-2xl font-black uppercase">
                    {hud.phase === "paused"
                      ? t("hudPauseTitle")
                      : hud.phase === "victory"
                        ? t("hudVictoryTitle")
                        : t("hudDefeatTitle")}
                  </div>
                  <div className="mt-4 flex flex-wrap justify-center gap-3">
                    {hud.phase === "paused" && (
                      <button
                        type="button"
                        onClick={() => engineRef.current?.togglePause()}
                        className="ra-btn-pill ra-btn-green flex items-center gap-1.5 px-5 py-2 text-xs"
                      >
                        <Play className="h-4 w-4" /> {t("hudResume")}
                      </button>
                    )}
                    {hud.phase !== "paused" && (
                      <button
                        type="button"
                        onClick={() => {
                          setScreen("map_select");
                        }}
                        className="ra-btn-pill ra-btn-gold flex items-center gap-1.5 px-5 py-2 text-xs"
                      >
                        <MapIcon className="h-4 w-4" /> {t("replay")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setScreen("hub")}
                      className="ra-btn-pill ra-btn-silver px-5 py-2 text-xs"
                    >
                      {t("hudBackHub")}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dynamic Gamepad / Keyboard Combat Controls Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-[11px] text-slate-300">
            <div className="flex flex-wrap items-center gap-3">
              {gamepadSnap.connected ? (
                <>
                  <span className="font-black text-emerald-300">{t("hudPadPrefix")}</span>
                  <span>{t("hudPadPunch", { btn: gpLabels.light })}</span>
                  <span>{t("hudPadKick", { btn: gpLabels.medium })}</span>
                  <span>{t("hudPadHeavy", { btn: gpLabels.heavy })}</span>
                  <span>{t("hudPadKi", { btn: gpLabels.special })}</span>
                  <span>{t("hudPadUlt", { btn: gpLabels.ultimate })}</span>
                  <span>{t("hudPadParry", { btn: gpLabels.guard })}</span>
                  <span>{t("hudPadDash", { btn: gpLabels.dash })}</span>
                  <span>{t("hudPadCharge", { btn: gpLabels.charge })}</span>
                  <span>{t("hudPadTransform", { btn: gpLabels.transform })}</span>
                </>
              ) : (
                <>
                  <span className="font-black text-amber-300">{t("hudKbPrefix")}</span>
                  <span>{t("hudKbMove")}</span>
                  <span>{t("hudKbMelee")}</span>
                  <span>{t("hudKbKiUlt")}</span>
                  <span>{t("hudKbParry")}</span>
                  <span>{t("hudKbChargeDash")}</span>
                  <span>{t("hudKbTransformFly")}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowTouch((v) => !v)}
                className="rounded border border-slate-600 bg-slate-900 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-200"
              >
                {showTouch ? t("hideTouch") : t("showTouch")}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="inline-flex items-center gap-1 rounded border border-amber-400/60 bg-slate-900 px-2.5 py-1 text-[10px] font-black uppercase text-amber-300"
              >
                <Pause className="h-3 w-3" /> {t("hudPauseBtn")}
              </button>
            </div>
          </div>

          {/* Optional Touch Controls */}
          {showTouch && (
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-700 bg-slate-950/90 p-3">
              <div className="flex items-center gap-2">
                <TouchHoldBtn
                  label={<ArrowLeft className="h-5 w-5" />}
                  onHold={(v) => engineRef.current?.setKey("left", v, true)}
                />
                <TouchHoldBtn
                  label={<ArrowRight className="h-5 w-5" />}
                  onHold={(v) => engineRef.current?.setKey("right", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchJump")}
                  onHold={(v) => engineRef.current?.setKey("up", v, true)}
                />
                <TouchHoldBtn
                  label={<Wind className="h-4 w-4" />}
                  onHold={(v) => engineRef.current?.setKey("flyToggle", v, true)}
                />
              </div>
              <div className="flex flex-wrap justify-end gap-1.5">
                <TouchHoldBtn
                  label={t("touchPunch")}
                  amber
                  onHold={(v) => engineRef.current?.setKey("light", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchKick")}
                  amber
                  onHold={(v) => engineRef.current?.setKey("medium", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchHeavy")}
                  amber
                  onHold={(v) => engineRef.current?.setKey("heavy", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchKi")}
                  onHold={(v) => engineRef.current?.setKey("special", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchUlt")}
                  amber
                  onHold={(v) => engineRef.current?.setKey("ultimate", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchParry")}
                  onHold={(v) => engineRef.current?.setKey("guard", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchCharge")}
                  onHold={(v) => engineRef.current?.setKey("charge", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchTransform")}
                  amber
                  onHold={(v) => engineRef.current?.setKey("transform", v, true)}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function HubNavBtn({
  icon,
  label,
  sub,
  badge,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  sub: string;
  badge?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex flex-col items-center justify-center rounded-xl border-2 border-amber-400/60 bg-slate-950/90 px-2.5 py-3 text-center transition hover:border-amber-300 hover:bg-slate-900"
    >
      {badge && (
        <span className="absolute -top-2 right-2 rounded-full border border-white bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white shadow">
          {badge}
        </span>
      )}
      {icon}
      <span className="mt-1 text-xs font-black uppercase text-white">{label}</span>
      <span className="text-[10px] text-slate-400">{sub}</span>
    </button>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded border border-slate-700/80 bg-slate-950/90 px-2 py-1">
      <div className="text-[9px] font-bold uppercase text-slate-400">{label}</div>
      <div className="text-xs font-black" style={{ color }}>
        {value}
      </div>
    </div>
  );
}

function MoveRow({ label, pad, kb }: { label: string; pad: string; kb: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/85 px-2.5 py-1.5">
      <span className="font-bold text-white">{label}</span>
      <span className="text-right text-[10px]">
        <span className="font-black text-emerald-300">{pad}</span>
        <span className="mx-1 text-slate-500">/</span>
        <span className="text-amber-200">{kb}</span>
      </span>
    </div>
  );
}

function TouchHoldBtn({
  label,
  amber = false,
  onHold,
}: {
  label: React.ReactNode;
  amber?: boolean;
  onHold: (pressed: boolean) => void;
}) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        onHold(true);
      }}
      onPointerUp={() => onHold(false)}
      onPointerCancel={() => onHold(false)}
      onPointerLeave={() => onHold(false)}
      className={`ra-touch-btn ${amber ? "ra-touch-btn-amber" : ""} flex h-11 min-w-11 items-center justify-center rounded-full px-2.5 text-[10px] font-black uppercase`}
    >
      {label}
    </button>
  );
}
