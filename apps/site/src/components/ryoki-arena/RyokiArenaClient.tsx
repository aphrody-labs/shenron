// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Map as MapIcon,
  Maximize2,
  Medal,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Shield,
  ShoppingBag,
  Skull,
  Sliders,
  Sparkles,
  Swords,
  Target,
  Trophy,
  UserCog,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { HUB_BG_URL, UI_ASSETS } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import {
  ARENA_MAPS,
  BOSS_RAIDS,
  MAP_BY_ID,
  PVP_STAKE,
  SPECIAL_TECHNIQUES,
  TOURNAMENT_ROUNDS,
  ULTIMATE_TECHNIQUES,
  battleRoyaleKillReward,
} from "@/lib/ryoki-arena/catalog";
import { RyokiCombatEngine } from "@/lib/ryoki-arena/combat-engine";
import {
  DEFAULT_CONTROL_BINDINGS,
  formatKeyCodeLabel,
  gamepadButtonLabels,
  loadControlBindings,
  resetControlBindings,
  saveControlBindings,
  sharedGamepadManager,
} from "@/lib/ryoki-arena/gamepad-manager";
import {
  drawFighterPortrait,
  drawPixelFighter,
  preloadDragonPixelAssets,
  subscribeAssetLoad,
} from "@/lib/ryoki-arena/pixel-renderer";
import {
  COLORBLIND_MODES,
  DEFAULT_PLAYER_PREFERENCES,
} from "@/lib/ryoki-arena/systems-v10";
import type {
  AppearanceConfig,
  AssistId,
  BossRaidDef,
  BrServerRoomSnapshot,
  CombatHudSnapshot,
  ControlBindings,
  CosmeticItem,
  GameMode,
  GamepadSnapshot,
  LeaderboardRow,
  MapId,
  MovesetLoadout,
  PassiveSkillId,
  PlayerPreferences,
  PrivateRoomRules,
  RyokiProfile,
  SkillSlotId,
  TournamentRoundDef,
  TrainingAiMode,
  TransformationConfig,
  UnlockableWeaponId,
  WeaponId,
} from "@/lib/ryoki-arena/types";
import { AchievementsModal } from "./AchievementsModal";
import { ArcadeModesPanel } from "./ArcadeModesPanel";
import { BattlePassPanel } from "./BattlePassPanel";
import { BattleRoyaleLobbyModal } from "./BattleRoyaleLobbyModal";
import { BossSelectModal } from "./BossSelectModal";
import { CharacterCreator } from "./CharacterCreator";
import { ControlsModal } from "./ControlsModal";
import { Local2PSelectModal } from "./Local2PSelectModal";
import { MapSelectModal } from "./MapSelectModal";
import { ShopPanel } from "./ShopPanel";
import { SkillTreePanel } from "./SkillTreePanel";
import { SocialClansMarketPanel } from "./SocialClansMarketPanel";
import { TournamentModal } from "./TournamentModal";
import "./ryoki-arena.css";

type Screen =
  | "hub"
  | "arcade"
  | "social"
  | "map_select"
  | "br_servers"
  | "boss_select"
  | "tournament"
  | "local_2p_select"
  | "fight"
  | "creator"
  | "shop"
  | "pass"
  | "skills"
  | "achievements"
  | "controls"
  | "leaderboard";

interface RyokiArenaClientProps {
  username: string;
}

const HUB_MODES: readonly GameMode[] = [
  "pvp",
  "wave_survival",
  "battle_royale",
  "boss_raid",
  "tournament",
  "training",
];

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
  const [selectedBoss, setSelectedBoss] = useState<BossRaidDef>(BOSS_RAIDS[0]!);
  const [selectedBrServerName, setSelectedBrServerName] = useState<string>("Serveur FR #1");
  const [tourneyRound, setTourneyRound] = useState<1 | 2 | 3 | 4>(1);
  const [tourneyCompleted, setTourneyCompleted] = useState<number[]>([]);
  const [selectedP2Fighter, setSelectedP2Fighter] = useState<AssistId | "mirror">("dark_neff");
  const [storyChapter, setStoryChapter] = useState<number>(1);
  const [timeAttackTrialId, setTimeAttackTrialId] = useState<string>("ta_dojo_sprint");
  const [privateRules, setPrivateRules] = useState<PrivateRoomRules | undefined>(undefined);
  const [rankedQueue, setRankedQueue] = useState<boolean>(false);
  const [rematchNonce, setRematchNonce] = useState(0);
  const [lastMatchZeniDelta, setLastMatchZeniDelta] = useState<number | null>(null);
  const [hubPadIdx, setHubPadIdx] = useState<number>(0);
  const [wavePadIdx, setWavePadIdx] = useState<number>(0);
  const [bindings, setBindings] = useState<ControlBindings>(DEFAULT_CONTROL_BINDINGS);
  const [hud, setHud] = useState<CombatHudSnapshot | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [showTouch, setShowTouch] = useState(false);
  const [showMoveset, setShowMoveset] = useState(false);
  const [returnToCreator, setReturnToCreator] = useState(false);
  const [minimalHud, setMinimalHud] = useState(false);
  const [gamepadSnap, setGamepadSnap] = useState<GamepadSnapshot>(() =>
    sharedGamepadManager.getSnapshot(),
  );
  const [muted, setMuted] = useState(() => dragonPixelAudio.isMuted());
  const [bgmMuted, setBgmMuted] = useState(() => dragonPixelAudio.isBgmMuted());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arenaContainerRef = useRef<HTMLDivElement | null>(null);
  const portraitRef = useRef<HTMLCanvasElement | null>(null);
  const combatPortraitRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RyokiCombatEngine | null>(null);

  const translateApiError = useCallback(
    (code?: string): string => {
      switch (code) {
        case "insufficient_zeni":
        case "insufficient_ryoki":
          return t("errInsufficientZeni");
        case "already_owned":
        case "already_purchased_today":
          return t("owned");
        case "already_claimed":
          return t("errAlreadyClaimed");
        case "quest_not_completed":
          return t("questsInProgress");
        case "level_too_low":
          return t("errLevelTooLow");
        case "no_skill_points":
          return t("errNoSkillPoints");
        case "not_unlocked":
          return t("errNotUnlocked");
        case "max_level":
          return t("skillsMax");
        case "invalid_code":
        case "code_not_found":
          return t("errCodeNotFound");
        case "code_inactive":
        case "code_expired":
          return t("errCodeExpired");
        case "code_exhausted":
          return t("errCodeExhausted");
        case "code_already_redeemed":
          return t("errCodeAlreadyUsed");
        default:
          return t("errorGeneric");
      }
    },
    [t],
  );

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
        setBannerMsg(`${t("passSourceDaily")} · +100 ${t("zeni")}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    setBindings(loadControlBindings());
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

  const startMode = useCallback(
    (mode: GameMode) => {
      dragonPixelAudio.unlock();
      dragonPixelAudio.playSfx("ui_select", { volume: 0.55 });
      if (mode === "pvp" && profile && profile.zeni < PVP_STAKE) {
        setBannerMsg(`${profile.zeni} ${t("zeni")} < ${PVP_STAKE}`);
        return;
      }
      setSelectedMode(mode);
      if (mode === "battle_royale") {
        setScreen("br_servers");
      } else if (mode === "boss_raid") {
        setScreen("boss_select");
      } else if (mode === "tournament") {
        setScreen("tournament");
      } else if (mode === "local_2p") {
        setScreen("local_2p_select");
      } else {
        setScreen("map_select");
      }
    },
    [profile, t],
  );

  // Gamepad D-Pad + A/B navigation on the Hub
  useEffect(() => {
    if (screen !== "hub" || !gamepadSnap.connected) return;
    const id = window.setInterval(() => {
      const nav = sharedGamepadManager.pollMenuNav();
      if (nav.left) {
        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
        setHubPadIdx((i) => (i - 1 + HUB_MODES.length) % HUB_MODES.length);
      } else if (nav.right) {
        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
        setHubPadIdx((i) => (i + 1) % HUB_MODES.length);
      } else if (nav.confirm) {
        startMode(HUB_MODES[hubPadIdx] ?? "pvp");
      }
    }, 90);
    return () => window.clearInterval(id);
  }, [screen, gamepadSnap.connected, hubPadIdx, startMode]);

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
    const start = performance.now();
    const render = (now: number) => {
      const c = portraitRef.current;
      if (c) {
        const ctx = c.getContext("2d");
        if (ctx) {
          const elapsed = (now - start) / 1000;
          ctx.clearRect(0, 0, c.width, c.height);
          ctx.imageSmoothingEnabled = false;
          const bg = ctx.createRadialGradient(
            c.width / 2,
            c.height * 0.62,
            12,
            c.width / 2,
            c.height * 0.55,
            c.width * 0.62,
          );
          bg.addColorStop(0, `${profile.appearance.auraColor}44`);
          bg.addColorStop(1, "rgba(2, 6, 23, 0.94)");
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, c.width, c.height);

          drawPixelFighter(ctx, {
            x: c.width / 2,
            y: c.height - 26,
            facing: 1,
            state: "idle",
            time: elapsed,
            scale: 2.85,
            appearance: profile.appearance,
            transformation: profile.transformation,
            transformed: false,
            weapon: profile.equippedWeapon,
            auraIntensity: 0.48,
          });
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [screen, profile]);

  useEffect(() => {
    if (screen !== "fight" || !hud) return;
    const paint = () => {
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
    };
    paint();
    return subscribeAssetLoad(paint);
  }, [screen, hud?.player.transformed, hud?.player.weapon, hud?.player.appearance]);

  // Quick keyboard rematch shortcut (R) on Victory/Defeat overlay + Backspace instant Dojo reset
  useEffect(() => {
    if (screen !== "fight") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyR" && (hud?.phase === "victory" || hud?.phase === "defeat")) {
        e.preventDefault();
        setRematchNonce((n) => n + 1);
      } else if (e.code === "Backspace" && hud?.mode === "training" && hud?.phase === "fighting") {
        e.preventDefault();
        engineRef.current?.trainingReset();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, hud?.phase, hud?.mode]);

  // Keyboard 1/2/3 + R & Gamepad D-Pad + A/B shortcuts during WOTU Wave Upgrade Selection
  useEffect(() => {
    const choices = hud?.waveState?.pendingChoices;
    if (screen !== "fight" || !choices || choices.length === 0) return;
    setWavePadIdx(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Digit1" || e.code === "Numpad1") {
        e.preventDefault();
        if (choices[0]) engineRef.current?.pickWaveUpgrade(choices[0].id);
      } else if (e.code === "Digit2" || e.code === "Numpad2") {
        e.preventDefault();
        if (choices[1]) engineRef.current?.pickWaveUpgrade(choices[1].id);
      } else if (e.code === "Digit3" || e.code === "Numpad3") {
        e.preventDefault();
        if (choices[2]) engineRef.current?.pickWaveUpgrade(choices[2].id);
      } else if (e.code === "KeyR") {
        e.preventDefault();
        engineRef.current?.rerollWaveUpgrades();
      }
    };
    window.addEventListener("keydown", onKey);
    const padId = window.setInterval(() => {
      if (!sharedGamepadManager.getSnapshot().connected) return;
      const nav = sharedGamepadManager.pollMenuNav();
      if (nav.left) {
        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
        setWavePadIdx((idx) => (idx - 1 + choices.length) % choices.length);
      } else if (nav.right) {
        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
        setWavePadIdx((idx) => (idx + 1) % choices.length);
      } else if (nav.confirm) {
        setWavePadIdx((cur) => {
          const picked = choices[cur] ?? choices[0];
          if (picked) engineRef.current?.pickWaveUpgrade(picked.id);
          return cur;
        });
      } else if (nav.cancel) {
        engineRef.current?.rerollWaveUpgrades();
      }
    }, 95);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearInterval(padId);
    };
  }, [screen, hud?.waveState?.pendingChoices]);

  // Live server presence heartbeat when inside a 24/7 Battle Royale server map
  useEffect(() => {
    if (screen !== "fight" || selectedMode !== "battle_royale") return;
    const ping = () => {
      void fetch("/api/ryoki-arena/br-servers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mapId: selectedMapId }),
      }).catch(() => undefined);
    };
    ping();
    const id = window.setInterval(ping, 25000);
    return () => {
      window.clearInterval(id);
      void fetch("/api/ryoki-arena/br-servers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leave: true }),
      }).catch(() => undefined);
    };
  }, [screen, selectedMode, selectedMapId]);

  const availableMaps = useMemo(
    () => (profile?.customMaps && profile.customMaps.length > 0 ? profile.customMaps : [...ARENA_MAPS]),
    [profile?.customMaps],
  );

  useEffect(() => {
    if (screen !== "fight" || !profile) return;
    setLastMatchZeniDelta(null);
    const map =
      availableMaps.find((m) => m.id === selectedMapId) ??
      MAP_BY_ID.get(selectedMapId) ??
      ARENA_MAPS[0]!;
    const masteryLvl =
      profile.equippedWeapon !== "none" ? (profile.weaponMastery[profile.equippedWeapon] ?? 0) : 0;
    const forgeLvl =
      profile.equippedWeapon !== "none"
        ? (profile.v10?.weaponForgeLevels?.[profile.equippedWeapon] ?? 0)
        : 0;

    const activeTourneyDef: TournamentRoundDef | null =
      selectedMode === "tournament"
        ? (TOURNAMENT_ROUNDS.find((r) => r.round === tourneyRound) ?? TOURNAMENT_ROUNDS[0]!)
        : null;

    const engine = new RyokiCombatEngine({
      map,
      mode: selectedMode,
      boss: selectedMode === "boss_raid" ? selectedBoss : null,
      customAis: profile.customAis,
      tournamentRound: activeTourneyDef,
      p2FighterId: selectedP2Fighter,
      brServerName: selectedMode === "battle_royale" ? selectedBrServerName : undefined,
      bindings,
      playerName: profile.appearance.fighterName || username,
      clanTag: profile.clanTag,
      loadout: profile.loadout,
      stats: profile.stats,
      appearance: profile.appearance,
      transformation: profile.transformation,
      multiTransformStages: profile.v10?.multiTransformStages,
      preferences: profile.v10?.preferences,
      liveConfig: profile.liveConfig,
      privateRules,
      storyChapter,
      timeAttackTrialId,
      ghostProfile: profile.v10?.ghostProfile,
      weapon: profile.equippedWeapon,
      weaponMasteryLevel: masteryLvl,
      weaponForgeLevel: forgeLvl,
      zeniBalance: profile.zeni,
      callbacks: {
        onHudUpdate: (snap) => {
          setHud(snap);
          setGamepadSnap(snap.gamepad);
        },
        onMatchEnd: async (result, opponentName, telemetry) => {
          if (selectedMode === "local_2p" || selectedMode === "training") return;
          if (selectedMode === "tutorial" && result === "win") {
            const trRes = await fetch("/api/ryoki-arena/v10", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "complete_tutorial" }),
            });
            const trData = await safeJson<{ ok?: boolean; message?: string; profile?: RyokiProfile }>(trRes);
            if (trData.profile) setProfile(trData.profile);
            if (trData.message) setBannerMsg(trData.message);
            return;
          }
          // Save compact match replay (#58) & V10 mode/ranked/rivalry/ghost stats
          const rep = engineRef.current?.getRecordedReplay();
          const ghostSample = engineRef.current?.getGhostSample();
          if (rep && rep.frames.length > 4) {
            void fetch("/api/ryoki-arena/v10", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "save_replay",
                opponentName,
                mode: selectedMode,
                mapId: selectedMapId,
                winner: result === "win" ? "player" : "opponent",
                maxCombo: telemetry.maxCombo,
                durationSec: rep.durationSec,
                frames: rep.frames,
              }),
            }).catch(() => undefined);
          }

          const isV10Mode =
            selectedMode === "wave_survival" ||
            selectedMode === "survival_tower" ||
            selectedMode === "story_campaign" ||
            selectedMode === "time_attack" ||
            selectedMode === "chaos_weekly" ||
            selectedMode === "gravity_training" ||
            selectedMode === "team_tag" ||
            selectedMode === "coop_raid" ||
            selectedMode === "balanced_pvp";

          if (isV10Mode || rankedQueue) {
            const vRes = await fetch("/api/ryoki-arena/v10", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "record_mode_run",
                mode: selectedMode,
                won: result === "win",
                opponentName,
                chapter: storyChapter,
                trialId: timeAttackTrialId,
                floor: hud?.towerFloor ?? 1,
                wave: telemetry.waveReached ?? 1,
                zeniEarned: telemetry.waveZeniEarned ?? 0,
                elapsedMs: (rep?.durationSec ?? 30) * 1000,
                parries: telemetry.perfectParries,
                maxCombo: telemetry.maxCombo,
                ranked: rankedQueue,
                ghostSample,
              }),
            });
            const vData = await safeJson<{ ok?: boolean; zeniReward?: number; profile?: RyokiProfile }>(vRes);
            if (vData.profile) setProfile(vData.profile);
            if (selectedMode === "wave_survival") {
              const earned = vData.zeniReward ?? telemetry.waveZeniEarned ?? 0;
              setLastMatchZeniDelta(earned);
              setBannerMsg(
                t("waveEndBanner", {
                  wave: telemetry.waveReached ?? 1,
                  zeni: earned,
                }),
              );
            }
            if (isV10Mode) return;
          }

          if (selectedMode === "tournament" && result === "win") {
            setTourneyCompleted((prev) =>
              prev.includes(tourneyRound) ? prev : [...prev, tourneyRound],
            );
          }
          const res = await fetch("/api/ryoki-arena/match/settle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: selectedMode,
              result,
              opponentName,
              mapId: selectedMapId,
              bossId: telemetry.bossId,
              tournamentRound: selectedMode === "tournament" ? tourneyRound : undefined,
              maxCombo: telemetry.maxCombo,
              perfectParries: telemetry.perfectParries,
            }),
          });
          const data = await safeJson<{
            ok?: boolean;
            zeniDelta?: number;
            ryokiDelta?: number;
            xpGained?: number;
            passXpGained?: number;
            profile?: RyokiProfile;
          }>(res);
          if (data.ok && data.profile) {
            setProfile(data.profile);
            const delta = data.zeniDelta ?? data.ryokiDelta ?? 0;
            setLastMatchZeniDelta(delta);
            const sign = delta >= 0 ? "+" : "";
            setBannerMsg(
              `${sign}${delta} ${t("zeni")} · +${data.xpGained ?? 0} XP · +${data.passXpGained ?? 0} XP Pass`,
            );
          }
        },
        onBrKill: async (streak, _reward, victimName, telemetry) => {
          const res = await fetch("/api/ryoki-arena/match/settle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "battle_royale",
              result: "kill",
              streak,
              opponentName: victimName,
              mapId: selectedMapId,
              maxCombo: telemetry.maxCombo,
              perfectParries: telemetry.perfectParries,
            }),
          });
          const data = await safeJson<{ ok?: boolean; profile?: RyokiProfile }>(res);
          if (data.ok && data.profile) {
            setProfile(data.profile);
          }
        },
        onBrEventKill: async (kind, victimName, _rewardZeni, _rewardXp, telemetry) => {
          const res = await fetch("/api/ryoki-arena/match/settle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "battle_royale",
              result: kind,
              opponentName: victimName,
              mapId: selectedMapId,
              maxCombo: telemetry.maxCombo,
              perfectParries: telemetry.perfectParries,
            }),
          });
          const data = await safeJson<{
            ok?: boolean;
            zeniDelta?: number;
            xpGained?: number;
            profile?: RyokiProfile;
          }>(res);
          if (data.ok && data.profile) {
            setProfile(data.profile);
            if (kind === "world_boss_kill") {
              setBannerMsg(
                `${victimName} · +${data.zeniDelta ?? 150} ${t("zeni")} · +${data.xpGained ?? 140} XP`,
              );
            }
          }
        },
      },
    });
    engineRef.current = engine;
    if (canvasRef.current) {
      engine.mount(canvasRef.current);
    }

    const kb = bindings.keyboard;
    const is2P = selectedMode === "local_2p";

    const keyMapP1 = (code: string): Parameters<RyokiCombatEngine["setKey"]>[0] | null => {
      if (code === "KeyA" || code === "KeyQ" || (!is2P && code === "ArrowLeft")) return "left";
      if (code === "KeyD" || (!is2P && code === "ArrowRight")) return "right";
      if (code === "KeyW" || code === "KeyZ" || code === "Space" || (!is2P && code === "ArrowUp")) {
        return "up";
      }
      if (code === "KeyS" || (!is2P && code === "ArrowDown")) return "down";
      if (code === "KeyC") return "sprintToggle";
      if (code === "KeyG") return "grab";
      if (code === "KeyB") return "taunt";
      if (code === "KeyX") return "tagSwap";
      if (code === kb.light) return "light";
      if (code === kb.medium) return "medium";
      if (code === kb.heavy) return "heavy";
      if (code === kb.special) return "special";
      if (code === kb.special2) return "special2";
      if (code === kb.ultimate) return "ultimate";
      if (code === kb.guard || (kb.guard === "ShiftLeft" && code === "ShiftRight")) return "guard";
      if (code === kb.charge) return "charge";
      if (code === kb.superDash) return "superDash";
      if (code === kb.vanish) return "vanish";
      if (code === kb.assist) return "assist";
      if (code === kb.transform) return "transform";
      if (code === kb.flyToggle) return "flyToggle";
      if (code === kb.targetSwitch) return "targetSwitch";
      return null;
    };

    const keyMapP2 = (code: string): Parameters<RyokiCombatEngine["setKeyP2"]>[0] | null => {
      if (!is2P) return null;
      switch (code) {
        case "ArrowLeft":
          return "left";
        case "ArrowRight":
          return "right";
        case "ArrowUp":
          return "up";
        case "ArrowDown":
          return "down";
        case "Numpad1":
          return "light";
        case "Numpad2":
          return "medium";
        case "Numpad3":
          return "heavy";
        case "Numpad4":
          return "special";
        case "Numpad5":
          return "ultimate";
        case "Numpad0":
        case "ControlRight":
          return "guard";
        case "Numpad6":
          return "charge";
        case "Numpad7":
          return "superDash";
        case "Numpad8":
          return "transform";
        case "Numpad9":
          return "flyToggle";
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
      const p1 = keyMapP1(e.code);
      if (p1) {
        e.preventDefault();
        engine.setKey(p1, true);
        return;
      }
      const p2 = keyMapP2(e.code);
      if (p2) {
        e.preventDefault();
        engine.setKeyP2(p2, true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const p1 = keyMapP1(e.code);
      if (p1) {
        e.preventDefault();
        engine.setKey(p1, false);
        return;
      }
      const p2 = keyMapP2(e.code);
      if (p2) {
        e.preventDefault();
        engine.setKeyP2(p2, false);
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
  }, [
    screen,
    selectedMapId,
    selectedMode,
    selectedBoss,
    selectedBrServerName,
    tourneyRound,
    selectedP2Fighter,
    rematchNonce,
    bindings,
    username,
    t,
  ]);

  async function handleSaveCustomization(
    appearance: AppearanceConfig,
    transformation: TransformationConfig,
    clanTag: string,
    loadout: MovesetLoadout,
  ) {
    const res = await fetch("/api/ryoki-arena/customize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appearance, transformation, clanTag, loadout }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) throw new Error(translateApiError(data.error));
    setProfile(data.profile);
  }

  async function handleEquipFromShop(item: CosmeticItem) {
    if (!profile) return;
    const next = { ...profile.appearance };
    if (item.slot === "hair") {
      next.hairStyle = item.styleKey;
      next.hairColor = item.previewColor;
    } else if (item.slot === "hat") {
      next.hatStyle = item.styleKey;
      next.hatColor = item.previewColor;
    } else if (item.slot === "head") {
      next.headStyle = item.styleKey;
      next.headColor = item.previewColor;
    } else if (item.slot === "mask") {
      next.maskStyle = item.styleKey;
      next.maskColor = item.previewColor;
    } else if (item.slot === "top") {
      next.topStyle = item.styleKey;
      next.topColor = item.previewColor;
    } else if (item.slot === "overtop") {
      next.overtopStyle = item.styleKey;
      next.overtopColor = item.previewColor;
    } else if (item.slot === "overall") {
      next.overallStyle = item.styleKey;
      next.overallColor = item.previewColor;
    } else if (item.slot === "design") {
      next.designStyle = item.styleKey;
      next.designColor = item.previewColor;
    } else if (item.slot === "belt") {
      next.beltStyle = item.styleKey;
      next.beltColor = item.previewColor;
    } else if (item.slot === "bottom") {
      next.bottomStyle = item.styleKey;
      next.bottomColor = item.previewColor;
    } else if (item.slot === "boots") {
      next.bootsStyle = item.styleKey;
      next.bootsColor = item.previewColor;
    } else if (item.slot === "gloves") {
      next.glovesStyle = item.styleKey;
      next.glovesColor = item.previewColor;
    } else if (item.slot === "back") {
      next.backStyle = item.styleKey;
      next.backColor = item.previewColor;
    } else if (item.slot === "aura") {
      next.auraStyle = item.styleKey;
      next.auraColor = item.previewColor;
    } else if (item.slot === "ki_color") {
      next.kiBlastColor = item.styleKey;
    }
    await handleSaveCustomization(next, profile.transformation, profile.clanTag, profile.loadout);
  }

  async function handleBuyCosmetic(itemId: string) {
    const res = await fetch("/api/ryoki-arena/shop/buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "cosmetic", itemId }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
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
      throw new Error(translateApiError(data.error));
    }
    setProfile(data.profile);
  }

  async function handleBuySkillPoint() {
    const res = await fetch("/api/ryoki-arena/shop/buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "skill_point" }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
    }
    setProfile(data.profile);
  }

  async function handleSkillAction(body: Record<string, unknown>) {
    const res = await fetch("/api/ryoki-arena/skill-tree", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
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
      error?: string;
      rewardSummary?: string;
      profile?: RyokiProfile;
    }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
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
      error?: string;
      rewardSummary?: string;
      profile?: RyokiProfile;
    }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
    }
    setProfile(data.profile);
    return data.rewardSummary ?? t("passDone");
  }

  async function handleClaimQuest(questId: string): Promise<string> {
    const res = await fetch("/api/ryoki-arena/quests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questId }),
    });
    const data = await safeJson<{
      ok?: boolean;
      error?: string;
      rewardZeni?: number;
      rewardPassXp?: number;
      profile?: RyokiProfile;
    }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
    }
    setProfile(data.profile);
    return t("questsReward", {
      zeni: data.rewardZeni ?? 0,
      xp: data.rewardPassXp ?? 0,
    });
  }

  async function handleClaimAchievement(achievementId: string): Promise<string> {
    const res = await fetch("/api/ryoki-arena/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim", achievementId }),
    });
    const data = await safeJson<{
      ok?: boolean;
      error?: string;
      rewardSummary?: string;
      profile?: RyokiProfile;
    }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
    }
    setProfile(data.profile);
    return data.rewardSummary ?? t("owned");
  }

  async function handleEquipTitle(title: string): Promise<void> {
    const res = await fetch("/api/ryoki-arena/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "equip_title", title }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
    }
    setProfile(data.profile);
  }

  async function handleRedeemCode(code: string): Promise<string> {
    const res = await fetch("/api/ryoki-arena/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await safeJson<{
      ok?: boolean;
      error?: string;
      code?: string;
      rewardZeni?: number;
      rewardSkillPoints?: number;
      rewardPassXp?: number;
      unlockedCosmetics?: string[];
      profile?: RyokiProfile;
    }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(translateApiError(data.error));
    }
    setProfile(data.profile);
    const parts: string[] = [];
    if (data.rewardZeni) parts.push(`+${data.rewardZeni} ${t("zeni")}`);
    if (data.rewardSkillPoints) parts.push(`+${data.rewardSkillPoints} SP`);
    if (data.rewardPassXp) parts.push(`+${data.rewardPassXp} XP Pass`);
    if (data.unlockedCosmetics && data.unlockedCosmetics.length > 0) {
      parts.push(data.unlockedCosmetics.join(", "));
    }
    return t("redeemSuccess", { code: data.code ?? code, rewards: parts.join(" · ") });
  }

  const claimableQuests = useMemo(
    () => (profile?.dailyQuests ?? []).filter((q) => !q.claimed && q.progress >= q.target).length,
    [profile?.dailyQuests],
  );

  const gpLabels = gamepadButtonLabels(gamepadSnap.family, bindings.gamepad);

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

  const totalPassNotif = profile.battlePass.claimableCount + claimableQuests;
  const cbFilter =
    COLORBLIND_MODES.find((m) => m.id === (profile.v10?.preferences?.colorblindMode ?? "none"))
      ?.filter ?? "none";

  return (
    <div
      className="ra-root mx-auto max-w-6xl space-y-4"
      style={cbFilter !== "none" ? { filter: cbFilter } : undefined}
    >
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
          {profile.isAdmin && (
            <a
              href="/admin/dragon-pixel"
              className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-950/75 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-200 hover:bg-amber-900"
            >
              <Crown className="h-3 w-3 text-amber-300" />
              {t("adminUnlockAllBadge")}
            </a>
          )}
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
            {gamepadSnap.connectedCount > 1
              ? t("gamepadMultiConnected", { count: gamepadSnap.connectedCount })
              : gamepadSnap.connected
                ? t("gamepadConnected", { family: gamepadSnap.family.toUpperCase() })
                : t("gamepadDisconnected")}
          </button>

          <button
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
              setScreen(screen === "controls" ? "hub" : "controls");
            }}
            className="flex items-center gap-1 rounded-full border border-slate-600 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-amber-400"
          >
            <Sliders className="h-3.5 w-3.5 text-amber-300" />
            {t("controlsRemapBtn")}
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

          <div
            className="ra-tex-slot-gold flex items-center gap-1.5 px-3 py-0.5 text-xs font-black text-amber-300"
            title={profile.zeniLinkedToBot ? t("zeniSyncedBadge") : t("zeniLocalBadge")}
          >
            <img
              src={UI_ASSETS.iconZeni}
              alt={t("zeni")}
              className="ra-pixel-canvas h-4 w-4 object-contain"
            />
            {`${profile.zeni} ${t("zeni")}`}
          </div>
        </div>
      </div>

      {/* Moveset & Gamepad Reference Drawer */}
      {showMoveset && (
        <div className="ra-gold-frame rounded-xl p-4 text-xs">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-black uppercase text-amber-300">
              <Gamepad2 className="h-4 w-4" />
              {gamepadSnap.connected
                ? t("movesetConnectedTitle", {
                    name: gamepadSnap.name || gamepadSnap.family.toUpperCase(),
                  })
                : t("movesetDefaultTitle")}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowMoveset(false);
                  setScreen("controls");
                }}
                className="rounded bg-amber-500 px-2.5 py-0.5 text-[10px] font-black text-slate-950"
              >
                {t("controlsRemapBtn")}
              </button>
              <button
                type="button"
                onClick={() => setShowMoveset(false)}
                className="rounded bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-200"
              >
                {t("close")}
              </button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <MoveRow label={t("mvMove")} pad={t("mvMovePad")} kb={t("mvMoveKb")} />
            <MoveRow label={t("mvJump")} pad={gpLabels.jump} kb={t("mvJumpKb")} />
            <MoveRow
              label={t("mvLight")}
              pad={gpLabels.light}
              kb={formatKeyCodeLabel(bindings.keyboard.light)}
            />
            <MoveRow
              label={t("mvMedium")}
              pad={gpLabels.medium}
              kb={formatKeyCodeLabel(bindings.keyboard.medium)}
            />
            <MoveRow
              label={t("mvHeavy")}
              pad={gpLabels.heavy}
              kb={formatKeyCodeLabel(bindings.keyboard.heavy)}
            />
            <MoveRow
              label={t("mvSpecial")}
              pad={gpLabels.special}
              kb={formatKeyCodeLabel(bindings.keyboard.special)}
            />
            <MoveRow
              label={t("mvSpecial2")}
              pad={gpLabels.special2}
              kb={formatKeyCodeLabel(bindings.keyboard.special2)}
            />
            <MoveRow
              label={t("mvUltimate")}
              pad={gpLabels.ultimate}
              kb={formatKeyCodeLabel(bindings.keyboard.ultimate)}
            />
            <MoveRow
              label={t("mvGuard")}
              pad={gpLabels.guard}
              kb={formatKeyCodeLabel(bindings.keyboard.guard)}
            />
            <MoveRow
              label={t("mvDash")}
              pad={gpLabels.dash}
              kb={formatKeyCodeLabel(bindings.keyboard.superDash)}
            />
            <MoveRow
              label={t("mvVanish")}
              pad={gpLabels.vanish}
              kb={formatKeyCodeLabel(bindings.keyboard.vanish)}
            />
            <MoveRow
              label={t("mvTargetSwitch")}
              pad={gpLabels.targetSwitch}
              kb={formatKeyCodeLabel(bindings.keyboard.targetSwitch)}
            />
            <MoveRow
              label={t("mvAssist")}
              pad={gpLabels.assist}
              kb={formatKeyCodeLabel(bindings.keyboard.assist)}
            />
            <MoveRow
              label={t("mvDragonRush")}
              pad={t("mvDragonRushDesc")}
              kb={t("mvDragonRushDesc")}
            />
            <MoveRow
              label={t("mvCharge")}
              pad={gpLabels.charge}
              kb={formatKeyCodeLabel(bindings.keyboard.charge)}
            />
            <MoveRow
              label={t("mvTransform")}
              pad={gpLabels.transform}
              kb={formatKeyCodeLabel(bindings.keyboard.transform)}
            />
            <MoveRow
              label={t("mvFlyPause")}
              pad={`${gpLabels.fly} / ${gpLabels.pause}`}
              kb={`${formatKeyCodeLabel(bindings.keyboard.flyToggle)} / Esc`}
            />
          </div>
        </div>
      )}

      {/* Live Admin Announcement Banner (#89) */}
      {profile.liveConfig?.announcementActive && profile.liveConfig.announcementBanner && (
        <div className="rounded-xl border-2 border-rose-400/80 bg-gradient-to-r from-rose-950/90 via-amber-950/85 to-rose-950/90 px-4 py-2 text-center text-xs font-black uppercase tracking-wide text-amber-200 shadow-lg">
          {profile.liveConfig.announcementBanner}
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

      {/* REDESIGNED MODERN FIGHTING-GAME HUB SCREEN */}
      {screen === "hub" && (
        <div
          className="ra-hub-backdrop relative overflow-hidden rounded-3xl border-2 border-amber-400/80 p-5 shadow-2xl sm:p-7"
          style={{
            backgroundImage: `linear-gradient(135deg, rgba(2,6,23,0.92) 0%, rgba(15,23,42,0.82) 55%, rgba(2,6,23,0.94) 100%), url("${HUB_BG_URL}")`,
          }}
        >
          <div className="grid gap-6 lg:grid-cols-[296px_1fr]">
            {/* Left: Full-Body Animated Fighter Showcase */}
            <div className="ra-tex-panel-blue flex flex-col justify-between p-3.5 shadow-xl">
              <div className="flex flex-col items-center text-center">
                <div className="relative w-full overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950">
                  <canvas
                    ref={portraitRef}
                    width={240}
                    height={236}
                    className="ra-pixel-canvas mx-auto w-full"
                  />
                  <span className="absolute top-2 left-2 rounded-full border border-emerald-400/50 bg-slate-950/85 px-2 py-0.5 text-[9px] font-black uppercase text-emerald-300">
                    {profile.zeniLinkedToBot ? t("zeniSyncedBadge") : t("zeniLocalBadge")}
                  </span>
                </div>

                <div className="mt-3 text-lg font-black uppercase tracking-wide text-white">
                  {profile.clanTag
                    ? `[${profile.clanTag}] ${profile.appearance.fighterName}`
                    : profile.appearance.fighterName}
                </div>
                {profile.equippedTitle && (
                  <div className="text-[10px] font-black uppercase tracking-widest text-purple-300">
                    {`« ${profile.equippedTitle} »`}
                  </div>
                )}
                <div className="mt-0.5 text-[11px] font-bold text-amber-300">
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

                <div className="mt-3 w-full rounded-xl border border-purple-500/35 bg-slate-900/90 px-3 py-2 text-[11px]">
                  <div className="flex items-center justify-between font-bold text-purple-200">
                    <span>{t("passBtn")}</span>
                    <span>
                      {t("hubPassTierShort", {
                        tier: profile.battlePass.tier,
                        max: profile.battlePass.maxTier,
                      })}
                    </span>
                  </div>
                  <div className="ra-bar-track mt-1.5 h-3">
                    <div
                      className="ra-bar-ki h-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((profile.battlePass.tier / profile.battlePass.maxTier) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                  setScreen("creator");
                }}
                className="ra-btn-pill ra-btn-gold mt-4 flex w-full items-center justify-center gap-2 py-2.5 text-xs"
              >
                <UserCog className="h-4 w-4" />
                {t("hubCustomizeCta")}
              </button>
            </div>

            {/* Right: Modern Play Mode Theater + Clean Dock */}
            <div className="flex flex-col justify-between space-y-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-950/60 px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" /> {t("hubTagline")}
                  </div>
                  {gamepadSnap.connected && (
                    <span className="rounded-full border border-emerald-400/60 bg-emerald-950/70 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                      {t("hubPadNavHint")}
                    </span>
                  )}
                </div>
                <h1 className="ra-gold-text mt-2 text-3xl font-black uppercase tracking-wider sm:text-4xl">
                  {t("hubTitle")}
                </h1>
                <p className="mt-1 max-w-2xl text-xs text-slate-300 sm:text-sm">{t("hubSub")}</p>

                {/* Featured Hero Play Modes (Condensed: Duel 1v1 + WOTU Wave Survival Roguelite) */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div
                    className={`ra-tex-prize-gold group relative overflow-hidden p-3 text-left shadow-xl ${
                      gamepadSnap.connected && hubPadIdx === 0 ? "ring-4 ring-white" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setRankedQueue(false);
                        startMode("pvp");
                      }}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between">
                        <img
                          src={UI_ASSETS.badgeOffensive}
                          alt=""
                          className="ra-pixel-canvas h-10 w-auto object-contain"
                        />
                        <span className="rounded-full border border-amber-300/70 bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-200">
                          {t("hubFeaturedTag")}
                        </span>
                      </div>
                      <div className="mt-2 text-lg font-black uppercase text-white">
                        {t("modePvp")}
                      </div>
                      <div className="mt-0.5 text-xs text-amber-100/95">{t("hubPvpSub")}</div>
                    </button>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setRankedQueue(false);
                          startMode("pvp");
                        }}
                        className="rounded border border-amber-300/70 bg-slate-950/80 px-2 py-0.5 text-[10px] font-black uppercase text-amber-200 hover:bg-amber-900/70"
                      >
                        {t("hubDuelVsAi")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRankedQueue(true);
                          setSelectedMode("pvp");
                          setSelectedMapId("martial_temple");
                          setScreen("fight");
                        }}
                        className="rounded border border-emerald-300/70 bg-emerald-950/80 px-2 py-0.5 text-[10px] font-black uppercase text-emerald-200 hover:bg-emerald-900/70"
                      >
                        {t("hubDuelRanked")}
                      </button>
                      <button
                        type="button"
                        onClick={() => startMode("local_2p")}
                        className="rounded border border-sky-300/70 bg-sky-950/80 px-2 py-0.5 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-900/70"
                      >
                        {t("modeLocal2p")}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => startMode("wave_survival")}
                    className={`ra-tex-panel-blue ra-card-interactive group relative overflow-hidden p-3 text-left shadow-xl ${
                      gamepadSnap.connected && hubPadIdx === 1 ? "ring-4 ring-white" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="ra-pixel-canvas inline-block h-10 w-10 rounded-lg border border-amber-300/70 bg-slate-950/80"
                          style={{
                            backgroundImage: `url("${UI_ASSETS.waveUpgradesStrip8}")`,
                            backgroundSize: "304px 38px",
                            backgroundPosition: "-76px 0px",
                            backgroundRepeat: "no-repeat",
                          }}
                        />
                        <span className="rounded-full border border-amber-300/80 bg-amber-950/85 px-2 py-0.5 text-[10px] font-black uppercase text-amber-200">
                          {t("hubWavesBadge")}
                        </span>
                      </div>
                      <span className="rounded-full border border-purple-300/70 bg-purple-950/80 px-2.5 py-0.5 text-[10px] font-black uppercase text-purple-200">
                        {t("waveBestBadge", { best: profile.v10?.towerBestFloor ?? 0 })}
                      </span>
                    </div>
                    <div className="mt-2.5 text-lg font-black uppercase text-white">
                      {t("hubModeWaves")}
                    </div>
                    <div className="mt-0.5 text-xs text-sky-100/95">{t("hubWavesSub")}</div>
                  </button>
                </div>

                {/* Condensed Core Play Modes Row (3 clean textured pillars: BR 24/7, Boss/Tournoi, Dojo) */}
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => startMode("battle_royale")}
                    className={`ra-tex-slot ra-card-interactive flex flex-col items-start gap-1 p-2.5 text-left ${
                      gamepadSnap.connected && hubPadIdx === 2 ? "ring-4 ring-white" : ""
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <img
                        src={UI_ASSETS.badgeUnique}
                        alt=""
                        className="ra-pixel-canvas h-5 w-auto object-contain"
                      />
                      <span className="rounded bg-emerald-950/80 px-1.5 py-0.5 text-[9px] font-black uppercase text-emerald-300">
                        {t("hubLive247Tag")}
                      </span>
                    </div>
                    <span className="text-xs font-black uppercase text-white">{t("modeBr")}</span>
                    <span className="text-[10px] text-slate-300">
                      {t("hubBrSub", {
                        first: battleRoyaleKillReward(1),
                        fifth: battleRoyaleKillReward(5),
                      })}
                    </span>
                  </button>

                  <div
                    className={`ra-tex-slot flex flex-col justify-between gap-1.5 p-2.5 text-left ${
                      gamepadSnap.connected && (hubPadIdx === 3 || hubPadIdx === 4)
                        ? "ring-4 ring-white"
                        : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Skull className="h-5 w-5 text-rose-400" />
                      <img
                        src={UI_ASSETS.iconTrophy}
                        alt=""
                        className="ra-pixel-canvas h-5 w-5 object-contain"
                      />
                    </div>
                    <div className="text-xs font-black uppercase text-white">
                      {t("hubChallengesTitle")}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => startMode("boss_raid")}
                        className="flex-1 rounded border border-rose-400/70 bg-rose-950/75 px-2 py-1 text-[10px] font-black uppercase text-rose-200 hover:bg-rose-900"
                      >
                        {t("modeBossRaid")}
                      </button>
                      <button
                        type="button"
                        onClick={() => startMode("tournament")}
                        className="flex-1 rounded border border-amber-400/70 bg-amber-950/75 px-2 py-1 text-[10px] font-black uppercase text-amber-200 hover:bg-amber-900"
                      >
                        {t("modeTournament")}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => startMode("training")}
                    className={`ra-tex-slot ra-card-interactive flex flex-col items-start gap-1 p-2.5 text-left ${
                      gamepadSnap.connected && hubPadIdx === 5 ? "ring-4 ring-white" : ""
                    }`}
                  >
                    <img
                      src={UI_ASSETS.badgeShield}
                      alt=""
                      className="ra-pixel-canvas h-5 w-auto object-contain"
                    />
                    <span className="text-xs font-black uppercase text-white">
                      {t("modeTraining")}
                    </span>
                    <span className="text-[10px] text-slate-300">{t("hubTrainingSub")}</span>
                  </button>
                </div>
              </div>

              {/* V10 Quick Access Banners: Arcade Modes & Social/Clans/Forge/Market */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                    setScreen("arcade");
                  }}
                  className="ra-tex-slot-gold ra-card-interactive flex items-center justify-between px-3 py-2 text-left"
                >
                  <div>
                    <div className="text-xs font-black uppercase text-amber-300">
                      {t("v10HubArcadeBtn")}
                    </div>
                    <div className="text-[10px] text-slate-200">{t("v10HubArcadeSub")}</div>
                  </div>
                  <img
                    src={UI_ASSETS.bannerPassWarriors}
                    alt=""
                    className="ra-pixel-canvas h-10 w-auto object-contain"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                    setScreen("social");
                  }}
                  className="ra-tex-slot-gold ra-card-interactive flex items-center justify-between px-3 py-2 text-left"
                >
                  <div>
                    <div className="text-xs font-black uppercase text-emerald-300">
                      {t("v10HubSocialBtn")}
                    </div>
                    <div className="text-[10px] text-slate-200">{t("v10HubSocialSub")}</div>
                  </div>
                  <img
                    src={UI_ASSETS.iconCrown}
                    alt=""
                    className="ra-pixel-canvas h-8 w-auto object-contain"
                  />
                </button>
              </div>

              {/* Clean Bottom Progression & Shop Dock */}
              <div>
                <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  {t("hubSectionProgression")}
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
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
                  badge={totalPassNotif > 0 ? `${totalPassNotif}` : undefined}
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
                  icon={<Medal className="h-5 w-5 text-rose-300" />}
                  label={t("hubAchievementsLabel")}
                  sub={t("hubAchievementsSub", {
                    done: profile.achievements.filter((a) => a.claimed).length,
                    total: profile.achievements.length,
                  })}
                  badge={
                    profile.claimableAchievements > 0
                      ? `${profile.claimableAchievements}`
                      : undefined
                  }
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                    setScreen("achievements");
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

              {/* Quick Daily Missions strip on the Hub */}
              {profile.dailyQuests && profile.dailyQuests.length > 0 && (
                <div className="rounded-xl border border-sky-400/50 bg-slate-950/85 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[11px] font-black uppercase text-sky-300">
                      <Target className="h-3.5 w-3.5 text-amber-300" />
                      {t("hubDailyQuestsShort")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setScreen("pass")}
                      className="text-[10px] font-bold text-amber-300 underline-offset-2 hover:underline"
                    >
                      {t("hubOpenPassQuests")}
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {profile.dailyQuests.map((q) => {
                      const canClaim = !q.claimed && q.progress >= q.target;
                      return (
                        <div
                          key={q.questId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-bold text-white">
                              {q.title}
                            </div>
                            <div className="text-[10px] font-bold text-amber-300">
                              {`${q.progress}/${q.target} · +${q.rewardZeni} ${t("zeni")}`}
                            </div>
                          </div>
                          {canClaim ? (
                            <button
                              type="button"
                              onClick={() => {
                                void handleClaimQuest(q.questId)
                                  .then((msg) => {
                                    dragonPixelAudio.playSfx("level_up", { volume: 0.75 });
                                    setBannerMsg(`${q.title} : ${msg}`);
                                  })
                                  .catch((err) => {
                                    setBannerMsg(
                                      err instanceof Error ? err.message : t("errorGeneric"),
                                    );
                                  });
                              }}
                              className="ra-btn-pill ra-btn-gold shrink-0 px-2.5 py-0.5 text-[9px]"
                            >
                              {t("questsClaim")}
                            </button>
                          ) : q.claimed ? (
                            <span className="shrink-0 text-[9px] font-black uppercase text-emerald-400">
                              {t("questsClaimed")}
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* V10 ARCADE MODES, STORY CAMPAIGN, PRIVATE ROOMS & REPLAYS */}
      {screen === "arcade" && (
        <ArcadeModesPanel
          profile={profile}
          onProfileUpdate={setProfile}
          onLaunchMode={(opts) => {
            setSelectedMode(opts.mode);
            if (opts.mapId) setSelectedMapId(opts.mapId);
            if (opts.storyChapter) setStoryChapter(opts.storyChapter);
            if (opts.timeAttackTrialId) setTimeAttackTrialId(opts.timeAttackTrialId);
            setPrivateRules(opts.privateRules);
            setRankedQueue(false);
            setScreen("fight");
          }}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* V10 SOCIAL, CLANS, RANKED, FORGE, CALENDAR, MARKET & PRESTIGE */}
      {screen === "social" && (
        <SocialClansMarketPanel
          profile={profile}
          onProfileUpdate={setProfile}
          onLaunchRanked={() => {
            setSelectedMode("pvp");
            setSelectedMapId("martial_temple");
            setPrivateRules(undefined);
            setRankedQueue(true);
            setScreen("fight");
          }}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* CONTROLS REMAPPER & AUDIO / ACCESSIBILITY MIXER */}
      {screen === "controls" && (
        <ControlsModal
          bindings={bindings}
          gamepad={gamepadSnap}
          preferences={profile.v10?.preferences ?? DEFAULT_PLAYER_PREFERENCES}
          onPreferencesChange={(nextPrefs: PlayerPreferences) => {
            setProfile((p) => (p && p.v10 ? { ...p, v10: { ...p.v10, preferences: nextPrefs } } : p));
            engineRef.current?.updatePreferences(nextPrefs);
            if (nextPrefs.touchControlsMode === "on") setShowTouch(true);
            if (nextPrefs.touchControlsMode === "off") setShowTouch(false);
            void fetch("/api/ryoki-arena/v10", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "save_preferences", preferences: nextPrefs }),
            }).catch(() => undefined);
          }}
          onChange={(next) => {
            setBindings(next);
            saveControlBindings(next);
          }}
          onReset={() => {
            const def = resetControlBindings();
            setBindings(def);
          }}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* 24/7 BATTLE ROYALE SERVER BROWSER */}
      {screen === "br_servers" && (
        <BattleRoyaleLobbyModal
          onJoinServer={(room: BrServerRoomSnapshot) => {
            setSelectedBrServerName(room.serverName);
            setSelectedMapId(room.mapId);
            setSelectedMode("battle_royale");
            setScreen("fight");
          }}
          onBack={() => setScreen("hub")}
        />
      )}

      {/* TENKAICHI TOURNAMENT */}
      {screen === "tournament" && (
        <TournamentModal
          currentRound={tourneyRound}
          completedRounds={tourneyCompleted}
          tournamentWins={profile.tournamentWins}
          onLaunchRound={(rDef) => {
            setTourneyRound(rDef.round);
            setSelectedMapId(rDef.mapId);
            setSelectedMode("tournament");
            setScreen("fight");
          }}
          onRestart={() => {
            setTourneyRound(1);
            setTourneyCompleted([]);
          }}
          onBack={() => setScreen("hub")}
        />
      )}

      {/* LOCAL 2P FIGHTER SELECT */}
      {screen === "local_2p_select" && (
        <Local2PSelectModal
          selectedP2={selectedP2Fighter}
          onSelect={setSelectedP2Fighter}
          onContinue={() => setScreen("map_select")}
          onBack={() => setScreen("hub")}
        />
      )}

      {/* ACHIEVEMENTS & TITLES */}
      {screen === "achievements" && (
        <AchievementsModal
          profile={profile}
          onClaimAchievement={handleClaimAchievement}
          onEquipTitle={handleEquipTitle}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* BOSS SELECT */}
      {screen === "boss_select" && (
        <BossSelectModal
          selectedBossId={selectedBoss.id}
          onSelect={(b) => {
            setSelectedBoss(b);
            setSelectedMapId(b.mapId);
          }}
          onLaunch={(b) => {
            setSelectedBoss(b);
            setSelectedMapId(b.mapId);
            setSelectedMode("boss_raid");
            setScreen("fight");
          }}
          onBack={() => setScreen("hub")}
        />
      )}

      {/* MAP SELECT */}
      {screen === "map_select" && (
        <MapSelectModal
          maps={availableMaps}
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
          onProfileUpdate={setProfile}
          onTestInDojo={() => {
            setReturnToCreator(true);
            setSelectedMode("training");
            setScreen("fight");
          }}
          onOpenShop={() => setScreen("shop")}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* VISUAL SHOP + LIVE TRY-ON */}
      {screen === "shop" && (
        <ShopPanel
          profile={profile}
          onBuyCosmetic={handleBuyCosmetic}
          onBuyDailyOffer={handleBuyDailyOffer}
          onBuySkillPoint={handleBuySkillPoint}
          onEquipCosmetic={handleEquipFromShop}
          onRedeemCode={handleRedeemCode}
          onClose={() => setScreen("hub")}
        />
      )}

      {/* SEASON 1 BATTLE PASS + DAILY QUESTS */}
      {screen === "pass" && (
        <BattlePassPanel
          profile={profile}
          onUpgradePremium={handleUpgradePassPremium}
          onClaimTier={handleClaimPassTier}
          onClaimQuest={handleClaimQuest}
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
                  <th className="py-2 pr-3">{t("lbBossW")}</th>
                  <th className="py-2 pr-3">{t("lbTourneyW")}</th>
                  <th className="py-2">{t("zeni")}</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row) => (
                  <tr key={`${row.rank}-${row.username}`} className="border-b border-slate-800/80">
                    <td className="py-2 pr-3 font-black text-amber-300">{`#${row.rank}`}</td>
                    <td className="py-2 pr-3">
                      <div className="font-bold text-white">
                        {row.clanTag ? `[${row.clanTag}] ${row.username}` : row.username}
                      </div>
                      {row.equippedTitle && (
                        <div className="text-[10px] font-bold text-purple-300">
                          {`« ${row.equippedTitle} »`}
                        </div>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-sky-300">
                      {t("lbLevelRankVal", { level: row.level, rank: row.evolutionRank })}
                    </td>
                    <td className="py-2 pr-3 font-bold text-emerald-300">{row.pvpWins}</td>
                    <td className="py-2 pr-3 text-purple-300">
                      {t("lbBrKillsVal", { kills: row.brKills, streak: row.brBestStreak })}
                    </td>
                    <td className="py-2 pr-3 font-bold text-rose-300">{row.bossWins ?? 0}</td>
                    <td className="py-2 pr-3 font-bold text-yellow-300">
                      {row.tournamentWins ?? 0}
                    </td>
                    <td className="py-2 font-black text-amber-300">{row.zeni}</td>
                  </tr>
                ))}
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-400">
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
            <div className="space-y-2">
              <div className="ra-hud-arcade grid items-center gap-3 rounded-xl p-3 sm:grid-cols-[1fr_auto_1fr]">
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
                        {hud.player.clanTag ? `[${hud.player.clanTag}] ` : ""}
                        {hud.player.name}
                        {hud.player.transformed ? ` [${hud.player.transformationName}]` : ""}
                      </span>
                      <span className="text-emerald-300">
                        {`${hud.player.hp}/${hud.player.maxHp}`}
                      </span>
                    </div>
                    <div className="ra-bar-track relative mt-1 h-4">
                      <div
                        className="absolute inset-y-0 left-0 bg-rose-500/80 transition-all duration-300"
                        style={{
                          width: `${Math.max(0, Math.min(100, hud.playerHpTrailPct ?? 100))}%`,
                        }}
                      />
                      <div
                        className="ra-bar-hp relative z-10 h-full transition-all duration-100"
                        style={{
                          width: `${Math.max(0, Math.min(100, (hud.player.hp / hud.player.maxHp) * 100))}%`,
                        }}
                      />
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="ra-bar-track h-3 flex-1">
                        <div
                          className="ra-bar-ki h-full transition-all duration-150"
                          style={{
                            width: `${Math.max(0, Math.min(100, (hud.player.ki / hud.player.maxKi) * 100))}%`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-black text-sky-300">
                        {t("hudKiVal", { ki: hud.player.ki, max: hud.player.maxKi })}
                      </span>
                    </div>
                    {/* Z-Assist Ally Gauge & Active Fury Buff */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1.5 rounded border border-emerald-400/50 bg-slate-900 px-1.5 py-0.5 text-[9px] font-black">
                        <img
                          src={hud.assistPortraitUrl}
                          alt={hud.assistName}
                          className="ra-pixel-canvas h-4 w-4 rounded object-cover"
                        />
                        <span className={hud.assistReady ? "text-emerald-300" : "text-slate-400"}>
                          {hud.assistReady
                            ? t("hudAssistReady", {
                                btn: gamepadSnap.connected
                                  ? gpLabels.assist
                                  : formatKeyCodeLabel(bindings.keyboard.assist),
                              })
                            : t("hudAssistLoading", { pct: hud.assistCooldownPct })}
                        </span>
                      </div>
                      {hud.activeBuffLabel && (
                        <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                          {hud.activeBuffLabel}
                        </span>
                      )}
                      {hud.playerStatus && (
                        <span className="rounded border border-amber-300/70 bg-amber-950/85 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-200">
                          {hud.playerStatus === "burn"
                            ? t("statusBurn")
                            : hud.playerStatus === "slow"
                              ? t("statusSlow")
                              : t("statusShock")}
                        </span>
                      )}
                      {hud.player.flying && (
                        <span className="rounded border border-sky-400/60 bg-sky-950/80 px-1.5 py-0.5 text-[9px] font-black uppercase text-sky-200">
                          {t("hudFlyingBadge")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Center Timer / Mode */}
                <div className="flex flex-col items-center justify-center px-2 text-center">
                  <div className="text-2xl font-black text-amber-300">
                    {hud.mode === "wave_survival" && hud.waveState
                      ? t("waveHudTitle", { wave: hud.waveState.wave })
                      : hud.mode === "training" || hud.mode === "battle_royale"
                        ? t("hudInf")
                        : hud.timerSec}
                  </div>
                  <div className="text-[10px] font-black uppercase text-slate-300">
                    {hud.mode === "wave_survival" && hud.waveState
                      ? t("waveHudRemaining", {
                          left: hud.waveState.enemiesRemaining,
                          total: hud.waveState.enemiesTotal,
                          zeni: hud.waveState.zeniEarned,
                        })
                      : hud.mode === "battle_royale"
                        ? t("hudBrStreak", { streak: hud.brStreak, earned: hud.brTotalEarned })
                        : hud.mode === "local_2p"
                          ? t("hudLocal2pInfo")
                          : hud.mode === "boss_raid"
                            ? t("hudModeBoss")
                            : hud.mode === "tournament"
                              ? t("hudModeTournament", {
                                  round: hud.tournamentRound ?? tourneyRound,
                                })
                              : hud.mode === "training"
                                ? t("hudModeTraining")
                                : t("hudModePvp")}
                  </div>
                  {hud.mode === "battle_royale" && (
                    <div className="mt-0.5 flex flex-wrap justify-center gap-1.5 text-[9px] font-bold">
                      {hud.brServerName && (
                        <span className="rounded bg-emerald-950/90 px-1.5 py-0.5 text-emerald-300">
                          {t("brHudServerTag", { server: hud.brServerName })}
                        </span>
                      )}
                      <span className="rounded bg-sky-950/90 px-1.5 py-0.5 text-sky-300">
                        {t("brHudMinions", { count: hud.activeMinions })}
                      </span>
                      {!hud.worldBoss && (
                        <span className="rounded bg-rose-950/90 px-1.5 py-0.5 text-rose-300">
                          {t("brHudNextBoss", { sec: hud.nextWorldEventSec })}
                        </span>
                      )}
                    </div>
                  )}
                  {hud.player.comboCount >= 2 && (
                    <div className="ra-combo-splat mt-1 px-4 py-1 text-[11px] font-black text-amber-300 drop-shadow">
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
                      className="ra-pixel-canvas h-14 w-14 shrink-0 rounded-lg border-2 border-rose-400 object-cover object-top"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="text-rose-300">
                        {`${hud.opponent.hp}/${hud.opponent.maxHp}`}
                      </span>
                      <span className="flex items-center gap-1.5 truncate text-rose-200">
                        {hud.opponent.bossPhase === 2 && (
                          <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                            {t("bossPhase2Badge")}
                          </span>
                        )}
                        {hud.opponent.name}
                      </span>
                    </div>
                    <div className="ra-bar-glass relative mt-1 h-3.5 rounded bg-slate-800">
                      <div
                        className="absolute inset-y-0 right-0 bg-amber-400/70 transition-all duration-300"
                        style={{
                          width: `${Math.max(0, Math.min(100, hud.oppHpTrailPct ?? 100))}%`,
                        }}
                      />
                      <div
                        className="relative z-10 ml-auto h-full bg-gradient-to-l from-rose-500 via-red-400 to-orange-400 transition-all duration-100"
                        style={{
                          width: `${Math.max(0, Math.min(100, (hud.opponent.hp / hud.opponent.maxHp) * 100))}%`,
                        }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-end gap-2 text-[10px] font-bold text-slate-400">
                      {hud.oppStatus && (
                        <span className="rounded border border-rose-400/70 bg-rose-950/85 px-1.5 py-0.5 text-[9px] font-black uppercase text-rose-200">
                          {hud.oppStatus === "burn"
                            ? t("statusBurn")
                            : hud.oppStatus === "slow"
                              ? t("statusSlow")
                              : t("statusShock")}
                        </span>
                      )}
                      <span>{t("hudKiVal", { ki: hud.opponent.ki, max: hud.opponent.maxKi })}</span>
                      {hud.mode === "battle_royale" && (
                        <span>{t("hudAliveBots", { count: hud.aliveBots })}</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Dedicated Wave Boss Health Bar (Kashiw / Zakius) */}
              {hud.waveState?.bossHp !== undefined && hud.waveState.bossMaxHp && (
                <div className="ra-boss-bar flex items-center gap-3 rounded-xl px-3.5 py-2">
                  {hud.waveState.bossPortraitUrl && (
                    <img
                      src={hud.waveState.bossPortraitUrl}
                      alt={hud.waveState.bossName ?? ""}
                      className="ra-pixel-canvas h-12 w-12 shrink-0 rounded-lg border-2 border-amber-300 object-cover object-top"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black uppercase">
                      <span className="flex items-center gap-2 text-amber-300">
                        <Skull className="h-4 w-4 text-rose-400" />
                        {hud.waveState.bossName}
                      </span>
                      <span className="text-rose-200">
                        {`${hud.waveState.bossHp}/${hud.waveState.bossMaxHp}`}
                      </span>
                    </div>
                    <div className="ra-bar-glass mt-1 h-3 rounded bg-slate-900">
                      <div
                        className="h-full bg-gradient-to-r from-purple-600 via-rose-500 to-amber-400 transition-all duration-150"
                        style={{
                          width: `${Math.max(0, Math.min(100, (hud.waveState.bossHp / hud.waveState.bossMaxHp) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Dedicated World Boss Health Bar when active in 24/7 Battle Royale */}
              {hud.worldBoss && (
                <div className="ra-boss-bar flex items-center gap-3 rounded-xl px-3.5 py-2">
                  <img
                    src={hud.worldBoss.portraitUrl}
                    alt={hud.worldBoss.name}
                    className="ra-pixel-canvas h-11 w-11 shrink-0 rounded-lg border-2 border-amber-300 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black uppercase">
                      <span className="flex items-center gap-2 text-amber-300">
                        <Skull className="h-4 w-4 text-rose-400" />
                        {`${t("brHudWorldBossTag")} : ${hud.worldBoss.name}`}
                        {hud.worldBoss.phase === 2 && (
                          <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] text-white">
                            {t("bossPhase2Badge")}
                          </span>
                        )}
                      </span>
                      <span className="text-rose-200">
                        {`${hud.worldBoss.hp}/${hud.worldBoss.maxHp}`}
                      </span>
                    </div>
                    <div className="ra-bar-glass mt-1 h-3 rounded bg-slate-900">
                      <div
                        className="h-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 transition-all duration-150"
                        style={{
                          width: `${Math.max(0, Math.min(100, (hud.worldBoss.hp / hud.worldBoss.maxHp) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Wave Survival Roguelite Upgrades & Synergies Bar */}
          {hud?.waveState &&
            (hud.waveState.activeUpgrades.length > 0 ||
              (hud.waveState.activeSynergies && hud.waveState.activeSynergies.length > 0)) && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-400/50 bg-slate-950/90 px-3 py-1.5">
                <span className="text-[10px] font-black uppercase text-amber-300">
                  {t("waveActivePowersLabel")}
                </span>
                {hud.waveState.activeSynergies?.map((syn) => (
                  <div
                    key={syn.id}
                    title={syn.desc}
                    className="flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase"
                    style={{
                      borderColor: syn.accentColor,
                      backgroundColor: `${syn.accentColor}26`,
                      color: syn.accentColor,
                    }}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{syn.name}</span>
                  </div>
                ))}
                {hud.waveState.activeUpgrades.map((up) => (
                  <div
                    key={up.id}
                    title={up.name}
                    className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-black text-white"
                  >
                    <span
                      className="ra-pixel-canvas inline-block h-5 w-5 shrink-0 overflow-hidden"
                      style={{
                        backgroundImage: `url("${UI_ASSETS.waveUpgradesStrip8}")`,
                        backgroundSize: "160px 20px",
                        backgroundPosition: `-${up.iconFrame * 20}px 0px`,
                        backgroundRepeat: "no-repeat",
                      }}
                    />
                    <span>{up.name}</span>
                    <span className="rounded bg-amber-500/20 px-1 text-amber-300">{up.stacks}</span>
                  </div>
                ))}
              </div>
            )}

          {/* Main 1280x720 Canvas */}
          <div
            ref={arenaContainerRef}
            className="ra-arena-viewport relative overflow-hidden rounded-2xl border-4 border-amber-400 bg-slate-950 shadow-2xl"
          >
            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              className="ra-pixel-canvas block aspect-video w-full"
            />

            {/* WOTU Wave Survival Roguelite Upgrade Choice Overlay */}
            {hud?.waveState?.pendingChoices && hud.waveState.pendingChoices.length > 0 && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm">
                <div className="ra-tex-panel-gold w-full max-w-3xl space-y-4 p-5 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="ra-gold-text text-xl font-black uppercase sm:text-2xl">
                        {t("waveUpgradeModalTitle", { wave: hud.waveState.wave })}
                      </div>
                      <p className="text-xs text-slate-300">{t("waveUpgradeModalSub")}</p>
                    </div>
                    <button
                      type="button"
                      disabled={hud.waveState.rerollsLeft <= 0}
                      onClick={() => engineRef.current?.rerollWaveUpgrades()}
                      className="flex items-center gap-1.5 rounded-lg border-2 border-amber-400/70 bg-slate-900 px-3 py-1.5 text-xs font-black uppercase text-amber-200 hover:bg-amber-950 disabled:opacity-40"
                    >
                      <span
                        className="ra-pixel-canvas inline-block h-5 w-5"
                        style={{
                          backgroundImage: `url("${UI_ASSETS.waveSkipStrip8}")`,
                          backgroundSize: "160px 20px",
                          backgroundPosition: "0px 0px",
                          backgroundRepeat: "no-repeat",
                        }}
                      />
                      {t("waveRerollBtn", { count: hud.waveState.rerollsLeft })}
                    </button>
                  </div>

                  {hud.waveState.runStats && (
                    <div className="flex flex-wrap gap-2 rounded-lg border border-slate-700/80 bg-slate-950/85 px-3 py-1.5 text-[10px] font-black">
                      <span className="text-orange-300">
                        {t("waveRunStatMelee", { pct: hud.waveState.runStats.meleePct })}
                      </span>
                      <span className="text-sky-300">
                        {t("waveRunStatKi", { pct: hud.waveState.runStats.kiPct })}
                      </span>
                      <span className="text-cyan-300">
                        {t("waveRunStatSpeed", { pct: hud.waveState.runStats.speedPct })}
                      </span>
                      {hud.waveState.runStats.lifestealPct > 0 && (
                        <span className="text-rose-300">
                          {t("waveRunStatVamp", { pct: hud.waveState.runStats.lifestealPct })}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-3">
                    {hud.waveState.pendingChoices.map((ch, idx) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => engineRef.current?.pickWaveUpgrade(ch.id)}
                        className={`ra-tex-slot ra-card-interactive flex flex-col justify-between gap-2 p-3 text-left transition hover:ring-2 hover:ring-amber-300 ${
                          gamepadSnap.connected && wavePadIdx === idx ? "ring-4 ring-white" : ""
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="ra-pixel-canvas inline-block h-10 w-10 rounded-lg border border-amber-300/60 bg-slate-950"
                              style={{
                                backgroundImage: `url("${UI_ASSETS.waveUpgradesStrip8}")`,
                                backgroundSize: "304px 38px",
                                backgroundPosition: `-${ch.iconFrame * 38}px 0px`,
                                backgroundRepeat: "no-repeat",
                              }}
                            />
                            <span
                              className="rounded-full px-2 py-0.5 text-[9px] font-black uppercase"
                              style={{
                                backgroundColor: `${ch.accentColor}26`,
                                color: ch.accentColor,
                                border: `1px solid ${ch.accentColor}`,
                              }}
                            >
                              {ch.rarity}
                            </span>
                          </div>
                          <div className="mt-2 text-sm font-black uppercase text-white">
                            {ch.name}
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                            {ch.desc}
                          </p>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-700/80 pt-2 text-[10px] font-black">
                          <span className="text-sky-300">
                            {t("waveUpgradeStack", {
                              cur: ch.currentStacks + 1,
                              max: ch.maxStacks,
                            })}
                          </span>
                          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-amber-300">
                            {`[${idx + 1}]`}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {hud?.parryFlash && (
              <div className="pointer-events-none absolute inset-0 border-4 border-emerald-400/90 bg-emerald-400/15" />
            )}

            {hud?.worldAlertBanner && (
              <div className="pointer-events-none absolute inset-x-4 top-3 flex justify-center">
                <div className="rounded-full border-2 border-rose-300 bg-rose-950/90 px-4 py-1 text-center text-xs font-black uppercase text-amber-200 shadow-lg">
                  {hud.worldAlertBanner}
                </div>
              </div>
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
                <div className="ra-gold-frame max-w-md rounded-xl p-6 text-center">
                  <div className="ra-gold-text text-2xl font-black uppercase">
                    {hud.phase === "paused"
                      ? t("hudPauseTitle")
                      : hud.mode === "local_2p"
                        ? hud.phase === "victory"
                          ? t("hudVictoryP1")
                          : t("hudVictoryP2")
                        : hud.mode === "tournament" && hud.phase === "victory" && tourneyRound === 4
                          ? t("tourneyChampionTitle")
                          : hud.phase === "victory"
                            ? t("hudVictoryTitle")
                            : t("hudDefeatTitle")}
                  </div>

                  {hud.phase !== "paused" && (
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
                      {hud.phase === "victory" && (() => {
                        const hpPct = Math.round((hud.player.hp / Math.max(1, hud.player.maxHp)) * 100);
                        const rank =
                          hpPct >= 75 && (hud.maxCombo >= 5 || hud.perfectParries >= 2)
                            ? "S"
                            : hpPct >= 50 || hud.maxCombo >= 4
                              ? "A"
                              : hpPct >= 25
                                ? "B"
                                : "C";
                        const rankStyle =
                          rank === "S"
                            ? "border-amber-300 bg-amber-500/25 text-amber-200"
                            : rank === "A"
                              ? "border-sky-300 bg-sky-500/25 text-sky-200"
                              : rank === "B"
                                ? "border-emerald-300 bg-emerald-500/25 text-emerald-200"
                                : "border-slate-400 bg-slate-800 text-slate-200";
                        return (
                          <span className={`rounded-lg border-2 px-3 py-1 text-xs font-black uppercase tracking-wider shadow ${rankStyle}`}>
                            {t("hudSummaryRank", { rank })}
                          </span>
                        );
                      })()}
                      {hud.waveState?.medalLabel && typeof hud.waveState.medalFrame === "number" && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-950/75 px-2.5 py-1 text-amber-200">
                          <span
                            className="ra-pixel-canvas inline-block h-6 w-8 overflow-hidden"
                            style={{
                              backgroundImage: `url("${UI_ASSETS.medalsStrip17}")`,
                              backgroundSize: "544px 24px",
                              backgroundPosition: `-${hud.waveState.medalFrame * 32}px 0px`,
                              backgroundRepeat: "no-repeat",
                            }}
                          />
                          {t("waveMedalEarned", { medal: hud.waveState.medalLabel })}
                        </span>
                      )}
                      <span className="rounded-lg border border-orange-400/50 bg-slate-900 px-2.5 py-1 text-orange-300">
                        {t("hudSummaryCombo", { count: hud.maxCombo })}
                      </span>
                      <span className="rounded-lg border border-emerald-400/50 bg-slate-900 px-2.5 py-1 text-emerald-300">
                        {t("hudSummaryParry", { count: hud.perfectParries })}
                      </span>
                      {hud.phase === "victory" && (
                        <span className="rounded-lg border border-sky-400/50 bg-slate-900 px-2.5 py-1 text-sky-300">
                          {t("hudSummaryHpLeft", {
                            pct: Math.round((hud.player.hp / Math.max(1, hud.player.maxHp)) * 100),
                          })}
                        </span>
                      )}
                      {hud.waveState && (
                        <span className="rounded-lg border border-purple-400/50 bg-purple-950/60 px-2.5 py-1 text-purple-200">
                          {t("hudSummaryWave", {
                            wave: hud.waveState.wave,
                            score: hud.waveState.score,
                          })}
                        </span>
                      )}
                      {lastMatchZeniDelta !== null && (
                        <span className="rounded-lg border border-amber-400/60 bg-amber-950/50 px-2.5 py-1 text-amber-300">
                          {t("hudSummaryZeni", {
                            delta: `${lastMatchZeniDelta >= 0 ? "+" : ""}${lastMatchZeniDelta}`,
                          })}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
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
                      <>
                        {selectedMode === "tournament" &&
                        hud.phase === "victory" &&
                        tourneyRound < 4 ? (
                          <button
                            type="button"
                            onClick={() => {
                              const nextR = (tourneyRound + 1) as 1 | 2 | 3 | 4;
                              const nextDef =
                                TOURNAMENT_ROUNDS.find((r) => r.round === nextR) ??
                                TOURNAMENT_ROUNDS[0]!;
                              setTourneyRound(nextR);
                              setSelectedMapId(nextDef.mapId);
                              setRematchNonce((n) => n + 1);
                            }}
                            className="ra-btn-pill ra-btn-gold flex items-center gap-1.5 px-5 py-2 text-xs"
                          >
                            <Trophy className="h-4 w-4" />
                            {t("tourneyNextRoundBtn", { next: tourneyRound + 1 })}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setRematchNonce((n) => n + 1)}
                            className="ra-btn-pill ra-btn-green flex items-center gap-1.5 px-4 py-2 text-xs"
                          >
                            <RotateCcw className="h-4 w-4" /> {t("hudRematchBtn")}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setScreen(
                              selectedMode === "boss_raid"
                                ? "boss_select"
                                : selectedMode === "tournament"
                                  ? "tournament"
                                  : selectedMode === "battle_royale"
                                    ? "br_servers"
                                    : "map_select",
                            );
                          }}
                          className="ra-btn-pill ra-btn-gold flex items-center gap-1.5 px-4 py-2 text-xs"
                        >
                          <MapIcon className="h-4 w-4" /> {t("hudChangeArenaBtn")}
                        </button>
                      </>
                    )}
                    {returnToCreator && selectedMode === "training" && (
                      <button
                        type="button"
                        onClick={() => {
                          setReturnToCreator(false);
                          setScreen("creator");
                        }}
                        className="ra-btn-pill ra-btn-gold px-4 py-2 text-xs"
                      >
                        {t("hudBackCreator")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReturnToCreator(false);
                        setScreen("hub");
                      }}
                      className="ra-btn-pill ra-btn-silver px-4 py-2 text-xs"
                    >
                      {t("hudBackHub")}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* V10 Live Combat Extra HUD Strip (Beam Clash, Guard Stamina, Tutorial, Dialogue, Mutator, Dojo Frames, Kill Feed) */}
          {hud && (
            <div className="space-y-1.5">
              {hud.beamClashActive && (
                <div className="rounded-xl border-2 border-amber-300 bg-slate-950/95 p-2 text-center">
                  <div className="text-xs font-black uppercase text-amber-300">
                    {t("v10BeamClashPrompt")}
                  </div>
                  <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-rose-600">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{ width: `${hud.beamClashBalance ?? 50}%` }}
                    />
                  </div>
                </div>
              )}
              {hud.dialogueBanner && (
                <div className="rounded-xl border border-amber-400/70 bg-slate-950/90 px-3 py-1.5 text-xs">
                  <span className="font-black uppercase text-amber-300">
                    {hud.dialogueBanner.speaker}
                  </span>
                  <span className="text-white">{` — « ${hud.dialogueBanner.text} »`}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-sky-400/50 bg-slate-950 px-2 py-0.5 font-bold text-sky-200">
                    {t("v10GuardStamina", { pct: hud.guardStaminaPct ?? 100 })}
                  </span>
                  {hud.activeMutatorLabel && (
                    <span className="rounded border border-purple-400/60 bg-purple-950/70 px-2 py-0.5 font-black text-purple-200">
                      {hud.activeMutatorLabel}
                    </span>
                  )}
                  {hud.tutorialStepLabel && (
                    <span className="rounded border border-emerald-400/70 bg-emerald-950/70 px-2 py-0.5 font-black text-emerald-200">
                      {hud.tutorialStepLabel}
                    </span>
                  )}
                  {hud.dojoFrameInfo && (
                    <span className="rounded border border-cyan-400/60 bg-slate-950 px-2 py-0.5 font-mono text-cyan-200">
                      {hud.dojoFrameInfo}
                    </span>
                  )}
                  {hud.dragonBallsCollected !== undefined && (
                    <span className="rounded border border-amber-400/60 bg-amber-950/60 px-2 py-0.5 font-black text-amber-200">
                      {t("v10DragonBallsHud", { count: hud.dragonBallsCollected })}
                    </span>
                  )}
                  {hud.stormRadiusPct !== undefined && (
                    <span className="rounded border border-purple-400/60 bg-purple-950/60 px-2 py-0.5 font-bold text-purple-200">
                      {t("v10StormZoneHud", { pct: hud.stormRadiusPct })}
                    </span>
                  )}
                  {hud.towerFloor !== undefined && (
                    <span className="rounded border border-amber-400/60 bg-amber-950/60 px-2 py-0.5 font-black text-amber-200">
                      {t("v10TowerFloorHud", { floor: hud.towerFloor })}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedMode === "team_tag" && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.swapTeamMember()}
                      className="rounded border border-sky-400/70 bg-sky-950/70 px-2.5 py-0.5 text-[10px] font-black uppercase text-sky-200"
                    >
                      {t("v10TagSwapBtn")}
                    </button>
                  )}
                  {selectedMode === "training" && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleDummyRecord()}
                      className="rounded border border-rose-400/70 bg-rose-950/70 px-2.5 py-0.5 text-[10px] font-black uppercase text-rose-200"
                    >
                      {t("v10DojoRecBtn")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerQuickTaunt()}
                    className="rounded border border-amber-400/60 bg-amber-950/60 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-200"
                  >
                    {t("v10TauntBtn")}
                  </button>
                </div>
              </div>
              {hud.killFeed && hud.killFeed.length > 0 && (
                <div className="flex flex-wrap gap-2 text-[10px] text-slate-300">
                  {hud.killFeed.slice(0, 3).map((kf, idx) => (
                    <span
                      key={`${kf.killer}-${kf.victim}-${idx}`}
                      className="rounded border border-slate-700 bg-slate-950/90 px-2 py-0.5"
                    >
                      {t("v10KillFeedItem", {
                        killer: kf.killer,
                        victim: kf.victim,
                        move: kf.move,
                      })}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Techniques & Ki Readiness Strip */}
          {hud && !minimalHud && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                {
                  key: "sp1",
                  ready: hud.special1Ready ?? true,
                  btn: gamepadSnap.connected
                    ? gpLabels.special
                    : formatKeyCodeLabel(bindings.keyboard.special),
                  label:
                    SPECIAL_TECHNIQUES.find((s) => s.id === profile.loadout.special1)?.name ??
                    t("mvSpecial"),
                  color: "#38bdf8",
                },
                {
                  key: "sp2",
                  ready: hud.special2Ready ?? true,
                  btn: gamepadSnap.connected
                    ? gpLabels.special2
                    : formatKeyCodeLabel(bindings.keyboard.special2),
                  label:
                    SPECIAL_TECHNIQUES.find((s) => s.id === profile.loadout.special2)?.name ??
                    t("ctrlSpecial2"),
                  color: "#a855f7",
                },
                {
                  key: "ult",
                  ready: hud.ultimateReady ?? false,
                  btn: gamepadSnap.connected
                    ? gpLabels.ultimate
                    : formatKeyCodeLabel(bindings.keyboard.ultimate),
                  label:
                    ULTIMATE_TECHNIQUES.find((u) => u.id === profile.loadout.ultimate)?.name ??
                    t("mvUltimate"),
                  color: "#f43f5e",
                },
                {
                  key: "vanish",
                  ready: hud.vanishReady ?? true,
                  btn: gamepadSnap.connected
                    ? gpLabels.vanish
                    : formatKeyCodeLabel(bindings.keyboard.vanish),
                  label: t("hudSkillVanish"),
                  color: "#c084fc",
                },
                {
                  key: "assist",
                  ready: hud.assistReady,
                  btn: gamepadSnap.connected
                    ? gpLabels.assist
                    : formatKeyCodeLabel(bindings.keyboard.assist),
                  label: hud.assistName,
                  color: "#22c55e",
                },
              ].map((sk) => (
                <div
                  key={sk.key}
                  className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-black transition ${
                    sk.ready
                      ? sk.key === "ult"
                        ? "border-amber-300 bg-rose-950/80 text-white ring-2 ring-amber-300/75 shadow-lg shadow-amber-500/20"
                        : "border-amber-400/70 bg-slate-900/95 text-white shadow"
                      : "border-slate-800 bg-slate-950/75 text-slate-500"
                  }`}
                >
                  <span className="truncate" style={sk.ready ? { color: sk.color } : undefined}>
                    {sk.label}
                  </span>
                  <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-amber-300">
                    {sk.btn}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Live Combat Feed line */}
          {hud?.lastFeed?.[0] && (
            <div className="rounded-lg border border-amber-400/40 bg-slate-950/90 px-3 py-1.5 text-center text-xs font-bold text-amber-200">
              {hud.lastFeed[0]}
            </div>
          )}

          {/* Dynamic Gamepad / Keyboard Combat Controls Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-[11px] text-slate-300">
            <div className="flex flex-wrap items-center gap-3">
              {selectedMode === "local_2p" && (
                <span className="font-black text-sky-300">{t("hudP2Keys")}</span>
              )}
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
                  <span>
                    {`${formatKeyCodeLabel(bindings.keyboard.light)}/${formatKeyCodeLabel(bindings.keyboard.medium)}/${formatKeyCodeLabel(bindings.keyboard.heavy)}`}
                  </span>
                  <span>
                    {t("hudPadKi", { btn: formatKeyCodeLabel(bindings.keyboard.special) })}
                  </span>
                  <span>
                    {t("hudPadUlt", { btn: formatKeyCodeLabel(bindings.keyboard.ultimate) })}
                  </span>
                  <span>
                    {t("hudPadParry", { btn: formatKeyCodeLabel(bindings.keyboard.guard) })}
                  </span>
                  <span>
                    {t("hudPadCharge", { btn: formatKeyCodeLabel(bindings.keyboard.charge) })}
                  </span>
                  <span>
                    {t("hudPadDash", { btn: formatKeyCodeLabel(bindings.keyboard.superDash) })}
                  </span>
                  <span>
                    {t("hudPadTransform", { btn: formatKeyCodeLabel(bindings.keyboard.transform) })}
                  </span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedMode === "battle_royale" && (
                <button
                  type="button"
                  onClick={() => setScreen("br_servers")}
                  className="inline-flex items-center gap-1 rounded border border-emerald-400/60 bg-emerald-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-200 hover:bg-emerald-900"
                >
                  <Radio className="h-3 w-3" /> {t("brLobbySwitchBtn")}
                </button>
              )}
              {selectedMode === "training" && (
                <>
                  <select
                    value={hud?.trainingAiMode ?? "dummy"}
                    onChange={(e) =>
                      engineRef.current?.setTrainingAiMode(e.target.value as TrainingAiMode)
                    }
                    className="rounded border border-purple-400/60 bg-slate-900 px-2 py-1 text-[10px] font-black uppercase text-purple-200"
                  >
                    <option value="dummy">{t("hudDojoAiDummy")}</option>
                    <option value="guard">{t("hudDojoAiGuard")}</option>
                    <option value="counter">{t("hudDojoAiCounter")}</option>
                    <option value="fight">{t("hudDojoAiFight")}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.trainingRefillKi()}
                    className="inline-flex items-center gap-1 rounded border border-amber-400/60 bg-amber-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-amber-200 hover:bg-amber-900"
                  >
                    <Zap className="h-3 w-3" /> {t("hudDojoRefillKiBtn")}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.trainingReset()}
                    className="inline-flex items-center gap-1 rounded border border-sky-400/60 bg-sky-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-900"
                  >
                    <RotateCcw className="h-3 w-3" /> {t("hudDojoResetBtn")}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  const el = arenaContainerRef.current;
                  if (!el) return;
                  if (document.fullscreenElement) {
                    void document.exitFullscreen().catch(() => undefined);
                  } else {
                    void el.requestFullscreen().catch(() => undefined);
                  }
                }}
                className="inline-flex items-center gap-1 rounded border border-sky-400/60 bg-slate-900 px-2.5 py-1 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-950"
              >
                <Maximize2 className="h-3 w-3" /> {t("hudFullscreenBtn")}
              </button>
              <button
                type="button"
                onClick={() => setMinimalHud((v) => !v)}
                className="rounded border border-slate-600 bg-slate-900 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-200 hover:border-amber-400"
              >
                {t("hudMinimalToggle")}
              </button>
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

          {/* Optional Touch Controls (real WOTU arcade virtual buttons) */}
          {showTouch && (
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-700 bg-slate-950/90 p-3">
              <div className="flex items-center gap-2">
                <TouchHoldBtn
                  label={<ArrowLeft className="h-5 w-5" />}
                  vkeyFrame={1}
                  ariaLabel={t("mapPrev")}
                  onHold={(v) => engineRef.current?.setKey("left", v, true)}
                />
                <TouchHoldBtn
                  label={<ArrowRight className="h-5 w-5" />}
                  vkeyFrame={2}
                  ariaLabel={t("mapNext")}
                  onHold={(v) => engineRef.current?.setKey("right", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchJump")}
                  vkeyFrame={3}
                  ariaLabel={t("touchJump")}
                  onHold={(v) => engineRef.current?.setKey("up", v, true)}
                />
                <TouchHoldBtn
                  label={<Wind className="h-4 w-4" />}
                  ariaLabel={t("touchJump")}
                  onHold={(v) => engineRef.current?.setKey("flyToggle", v, true)}
                />
              </div>
              <div className="flex flex-wrap justify-end gap-1.5">
                <TouchHoldBtn
                  label={t("touchPunch")}
                  vkeyFrame={5}
                  ariaLabel={t("touchPunch")}
                  amber
                  onHold={(v) => engineRef.current?.setKey("light", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchKick")}
                  vkeyFrame={6}
                  ariaLabel={t("touchKick")}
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
                  vkeyFrame={7}
                  ariaLabel={t("touchKi")}
                  onHold={(v) => engineRef.current?.setKey("special", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchSpecial2")}
                  onHold={(v) => engineRef.current?.setKey("special2", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchUlt")}
                  amber
                  onHold={(v) => engineRef.current?.setKey("ultimate", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchVanish")}
                  onHold={(v) => engineRef.current?.setKey("vanish", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchParry")}
                  vkeyFrame={8}
                  ariaLabel={t("touchParry")}
                  onHold={(v) => engineRef.current?.setKey("guard", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchCharge")}
                  vkeyFrame={9}
                  ariaLabel={t("touchCharge")}
                  onHold={(v) => engineRef.current?.setKey("charge", v, true)}
                />
                <TouchHoldBtn
                  label={t("touchAssist")}
                  onHold={(v) => engineRef.current?.setKey("assist", v, true)}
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
  vkeyFrame,
  ariaLabel,
  onHold,
}: {
  label: React.ReactNode;
  amber?: boolean;
  vkeyFrame?: number;
  ariaLabel?: string;
  onHold: (pressed: boolean) => void;
}) {
  if (typeof vkeyFrame === "number") {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        onPointerDown={(e) => {
          e.preventDefault();
          onHold(true);
        }}
        onPointerUp={() => onHold(false)}
        onPointerCancel={() => onHold(false)}
        onPointerLeave={() => onHold(false)}
        className="ra-pixel-canvas h-12 w-12 shrink-0 select-none rounded-full shadow-lg transition active:scale-90"
        style={{
          backgroundImage: `url("${UI_ASSETS.vkeysStrip10}")`,
          backgroundSize: "1000% 100%",
          backgroundPosition: `${(vkeyFrame / 9) * 100}% 0%`,
          backgroundRepeat: "no-repeat",
          touchAction: "none",
        }}
      />
    );
  }
  return (
    <button
      type="button"
      aria-label={ariaLabel}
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
