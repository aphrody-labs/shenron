// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Map as MapIcon,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  UserCog,
  Wind,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ARENA_MAPS,
  MAP_BY_ID,
  PVP_STAKE,
  battleRoyaleKillReward,
} from "@/lib/ryoki-arena/catalog";
import { RyokiCombatEngine } from "@/lib/ryoki-arena/combat-engine";
import { drawFighterPortrait } from "@/lib/ryoki-arena/pixel-renderer";
import type {
  AppearanceConfig,
  CombatHudSnapshot,
  GameMode,
  LeaderboardRow,
  MapId,
  RyokiProfile,
  SkillSlotId,
  TransformationConfig,
  WeaponId,
} from "@/lib/ryoki-arena/types";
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
  const [showTouch, setShowTouch] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RyokiCombatEngine | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ryoki-arena/profile", { cache: "no-store" });
      const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
      if (!res.ok || !data.ok || !data.profile) {
        throw new Error(data.error === "unauthorized" ? "Connexion requise." : "Erreur serveur.");
      }
      setProfile(data.profile);
      if (data.profile.dailyRewardJustClaimed) {
        setBannerMsg("Recompense quotidienne : +100 Ryoki ajoutes !");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de charger le profil.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const loadLeaderboard = useCallback(async () => {
    const res = await fetch("/api/ryoki-arena/leaderboard", { cache: "no-store" });
    const data = await safeJson<{ ok?: boolean; leaderboard?: LeaderboardRow[] }>(res);
    if (data.ok && Array.isArray(data.leaderboard)) {
      setLeaderboard(data.leaderboard);
    }
  }, []);

  // Active combat loop
  useEffect(() => {
    if (screen !== "fight" || !profile) return;
    const map = MAP_BY_ID.get(selectedMapId) ?? ARENA_MAPS[0]!;
    const masteryLvl =
      profile.equippedWeapon !== "none"
        ? profile.weaponMastery[profile.equippedWeapon] ?? 0
        : 0;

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
        onHudUpdate: (snap) => setHud(snap),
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
            profile?: RyokiProfile;
            xpGained?: number;
            leveledUp?: boolean;
          }>(res);
          if (data.ok && data.profile) {
            setProfile(data.profile);
            engine.setRyokiBalance(data.profile.ryoki);
            setBannerMsg(
              result === "win"
                ? `Victoire ! +30 Ryoki (+${data.xpGained ?? 0} XP)${data.leveledUp ? " — NIVEAU SUPERIEUR !" : ""}`
                : `Defaite : -10 Ryoki (+${data.xpGained ?? 0} XP)`,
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
            engine.setRyokiBalance(data.profile.ryoki);
          }
        },
      },
    });
    engineRef.current = engine;

    const keyMap = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
        e.preventDefault();
      }
      if (k === "a" || k === "q" || k === "arrowleft") engine.setInput({ left: down });
      else if (k === "d" || k === "arrowright") engine.setInput({ right: down });
      else if (k === "w" || k === "z" || k === "arrowup" || k === " ") engine.setInput({ up: down });
      else if (k === "s" || k === "arrowdown") engine.setInput({ down: down });
      else if (k === "j") engine.setInput({ light: down });
      else if (k === "k") engine.setInput({ medium: down });
      else if (k === "l") engine.setInput({ heavy: down });
      else if (k === "u") engine.setInput({ special: down });
      else if (k === "i") engine.setInput({ ultimate: down });
      else if (k === "o") engine.setInput({ guard: down });
      else if (k === "c" || k === "e") engine.setInput({ charge: down });
      else if (k === "t") engine.setInput({ transform: down });
      else if (k === "f") engine.setInput({ flyToggle: down });
      else if (k === "shift") engine.setInput({ sprintToggle: down });
      else if (k === "v") engine.setInput({ superDash: down });
    };

    const onKeyDown = (e: KeyboardEvent) => keyMap(e, true);
    const onKeyUp = (e: KeyboardEvent) => keyMap(e, false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      engine.step(dt);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) engine.render(ctx);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, selectedMapId, selectedMode]);

  // Update portrait canvas in HUD
  useEffect(() => {
    if (!portraitRef.current || !hud) return;
    drawFighterPortrait(
      portraitRef.current,
      hud.player.appearance,
      hud.player.transformation,
      hud.player.transformed,
    );
  }, [hud]);

  async function handleSaveCustomization(
    appearance: AppearanceConfig,
    transformation: TransformationConfig,
  ) {
    const res = await fetch("/api/ryoki-arena/customize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appearance, transformation }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) throw new Error(data.error || "save_failed");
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
      throw new Error(
        data.error === "insufficient_ryoki"
          ? "Ryoki insuffisants pour cet achat."
          : "Achat impossible.",
      );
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
      throw new Error(
        data.error === "insufficient_ryoki" ? "Ryoki insuffisants." : "Achat impossible.",
      );
    }
    setProfile(data.profile);
  }

  async function handleSkillAction(body: {
    action: "unlock_tree" | "upgrade" | "equip_weapon";
    slot?: SkillSlotId;
    weaponId?: WeaponId;
  }) {
    const res = await fetch("/api/ryoki-arena/skill-tree", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await safeJson<{ ok?: boolean; error?: string; profile?: RyokiProfile }>(res);
    if (!res.ok || !data.ok || !data.profile) {
      throw new Error(
        data.error === "tori_kyo_level_required"
          ? "Tori-Kyo est verrouille jusqu'au niveau 80."
          : data.error === "insufficient_skill_points"
            ? "Aucun point de competence disponible."
            : "Action impossible.",
      );
    }
    setProfile(data.profile);
  }

  function startMode(mode: GameMode) {
    if (!profile) return;
    if (mode === "pvp" && profile.ryoki < PVP_STAKE) {
      setBannerMsg(
        "Solde insuffisant (< 10 Ryoki). Le PvP est verrouille jusqu'a demain (+100 Ryoki de connexion). Le Battle Royale reste ouvert 24/7 !",
      );
      return;
    }
    setSelectedMode(mode);
    setScreen("map_select");
  }

  const touchBind = (patch: Partial<Parameters<RyokiCombatEngine["setInput"]>[0]>) => ({
    onPointerDown: () => engineRef.current?.setInput(patch),
    onPointerUp: () => {
      const off: Record<string, boolean> = {};
      for (const k of Object.keys(patch)) off[k] = false;
      engineRef.current?.setInput(off);
    },
    onPointerLeave: () => {
      const off: Record<string, boolean> = {};
      for (const k of Object.keys(patch)) off[k] = false;
      engineRef.current?.setInput(off);
    },
  });

  if (loading) {
    return (
      <div className="ra-root ra-gold-frame mx-auto my-8 max-w-4xl rounded-xl p-10 text-center">
        <div className="ra-gold-text text-2xl font-black uppercase">{t("loading")}</div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="ra-root ra-gold-frame mx-auto my-8 max-w-xl rounded-xl p-8 text-center">
        <div className="text-lg font-bold text-rose-300">{error ?? t("errorGeneric")}</div>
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
      {/* Persistent status bar */}
      <div className="ra-gold-frame flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="ra-gold-text text-lg font-black uppercase">{t("brand")}</span>
          <span className="rounded bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-sky-300">
            {t("levelLabel")} {profile.level} ({profile.xp}/{profile.xpForNextLevel})
          </span>
          <span className="rounded bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
            {`${profile.skillPoints} ${t("pointsLabel")}`}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-400 bg-slate-950 px-3 py-0.5 text-sm font-black text-amber-300">
            <Coins className="h-4 w-4" />
            {`${profile.ryoki} ${t("ryoki")}`}
          </span>
          {screen !== "hub" && (
            <button
              type="button"
              onClick={() => setScreen("hub")}
              className="ra-btn-pill ra-btn-silver px-3 py-1 text-[11px]"
            >
              {t("menu")}
            </button>
          )}
        </div>
      </div>

      {bannerMsg && (
        <div className="flex items-center justify-between rounded-lg border-2 border-amber-400 bg-amber-950/80 px-4 py-2 text-xs font-bold text-amber-200">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="ml-4 text-amber-400 hover:text-white"
          >
            {t("close")}
          </button>
        </div>
      )}

      {/* HUB (Dragon Crystal title screen style) */}
      {screen === "hub" && (
        <div className="ra-title-bg relative overflow-hidden rounded-2xl border-4 border-amber-400 p-6 shadow-2xl sm:p-10">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-amber-300/70 bg-slate-950/60 px-4 py-1 text-xs font-black uppercase tracking-widest text-amber-200">
              <Gamepad2 className="h-4 w-4" /> {t("hubBadge")}
            </div>
            <h1 className="ra-gold-text mt-3 text-4xl font-black uppercase tracking-wider sm:text-6xl">
              {t("brand")}
            </h1>
            <p className="mx-auto mt-2 max-w-2xl text-xs font-semibold text-white/90 sm:text-sm">
              {t("hubDesc")}
            </p>
          </div>

          <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => startMode("pvp")}
              className="ra-btn-pill ra-btn-green flex items-center justify-center gap-2 px-6 py-4 text-sm"
            >
              <Swords className="h-5 w-5" />
              {t("modePvp")}
            </button>
            <button
              type="button"
              onClick={() => startMode("battle_royale")}
              className="ra-btn-pill ra-btn-gold flex items-center justify-center gap-2 px-6 py-4 text-sm"
            >
              <Flame className="h-5 w-5" />
              {t("modeBr")}
            </button>
            <button
              type="button"
              onClick={() => setScreen("creator")}
              className="ra-btn-pill ra-btn-violet flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
            >
              <UserCog className="h-5 w-5" />
              {t("modeCreator")}
            </button>
            <button
              type="button"
              onClick={() => setScreen("shop")}
              className="ra-btn-pill ra-btn-silver flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
            >
              <ShoppingBag className="h-5 w-5" />
              {t("modeShop")}
            </button>
            <button
              type="button"
              onClick={() => setScreen("skills")}
              className="ra-btn-pill ra-btn-silver flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
            >
              <Zap className="h-5 w-5" />
              {t("modeSkills")}
            </button>
            <button
              type="button"
              onClick={() => startMode("training")}
              className="ra-btn-pill ra-btn-green flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
            >
              <MapIcon className="h-5 w-5" />
              {t("modeTraining")}
            </button>
          </div>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => {
                void loadLeaderboard();
                setScreen("leaderboard");
              }}
              className="inline-flex items-center gap-2 rounded-full border-2 border-amber-300 bg-slate-950/75 px-5 py-1.5 text-xs font-black uppercase text-amber-200 hover:bg-slate-900"
            >
              <Trophy className="h-4 w-4" /> {t("leaderboardBtn")}
            </button>
          </div>

          {/* Stats & Rules summary */}
          <div className="mx-auto mt-6 grid max-w-4xl gap-2 text-center text-[11px] sm:grid-cols-5">
            <div className="rounded-lg border border-white/30 bg-slate-950/65 p-2">
              <div className="text-slate-300">{t("hp")}</div>
              <div className="text-base font-black text-emerald-300">{profile.stats.hp}</div>
            </div>
            <div className="rounded-lg border border-white/30 bg-slate-950/65 p-2">
              <div className="text-slate-300">{t("force")}</div>
              <div className="text-base font-black text-orange-300">{profile.stats.force}</div>
            </div>
            <div className="rounded-lg border border-white/30 bg-slate-950/65 p-2">
              <div className="text-slate-300">{t("speed")}</div>
              <div className="text-base font-black text-sky-300">{profile.stats.speed}</div>
            </div>
            <div className="rounded-lg border border-white/30 bg-slate-950/65 p-2">
              <div className="text-slate-300">{t("ki")}</div>
              <div className="text-base font-black text-amber-300">{profile.stats.ki}</div>
            </div>
            <div className="rounded-lg border border-white/30 bg-slate-950/65 p-2">
              <div className="text-slate-300">{t("winsKo")}</div>
              <div className="text-base font-black text-purple-300">
                {`${profile.pvpWins} / ${profile.brKills}`}
              </div>
            </div>
          </div>

          <div className="mx-auto mt-4 max-w-4xl rounded-lg border border-white/20 bg-slate-950/60 p-3 text-center text-[11px] text-slate-200">
            <strong>{t("controlsTitle")}</strong> {t("controlsDesc")}
          </div>
        </div>
      )}

      {screen === "map_select" && (
        <MapSelectModal
          selectedMapId={selectedMapId}
          onSelect={setSelectedMapId}
          onConfirm={() => setScreen("fight")}
          onBack={() => setScreen("hub")}
        />
      )}

      {screen === "creator" && (
        <CharacterCreator
          profile={profile}
          onSave={handleSaveCustomization}
          onClose={() => setScreen("hub")}
        />
      )}

      {screen === "shop" && (
        <ShopPanel
          profile={profile}
          onBuyCosmetic={handleBuyCosmetic}
          onBuySkillPoint={handleBuySkillPoint}
          onClose={() => setScreen("hub")}
        />
      )}

      {screen === "skills" && (
        <SkillTreePanel
          profile={profile}
          onUnlockTree={() => handleSkillAction({ action: "unlock_tree" })}
          onUpgradeSlot={(slot, weaponId) =>
            handleSkillAction({ action: "upgrade", slot, weaponId })
          }
          onEquipWeapon={(weaponId) =>
            handleSkillAction({ action: "equip_weapon", weaponId })
          }
          onClose={() => setScreen("hub")}
        />
      )}

      {screen === "leaderboard" && (
        <div className="ra-gold-frame rounded-xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ra-gold-text flex items-center gap-2 text-2xl font-black uppercase">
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
              <thead className="border-b border-amber-400/40 text-amber-300">
                <tr>
                  <th className="p-2">{t("lbRank")}</th>
                  <th className="p-2">{t("lbFighter")}</th>
                  <th className="p-2">{t("lbLevel")}</th>
                  <th className="p-2">{t("lbPvpW")}</th>
                  <th className="p-2">{t("lbBrKo")}</th>
                  <th className="p-2">{t("lbStreak")}</th>
                  <th className="p-2">{t("ryoki")}</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row) => (
                  <tr key={`${row.rank}-${row.username}`} className="border-b border-slate-800">
                    <td className="p-2 font-black text-amber-300">{row.rank}</td>
                    <td className="p-2 font-bold text-white">{row.username}</td>
                    <td className="p-2">{row.level}</td>
                    <td className="p-2 text-emerald-300">{row.pvpWins}</td>
                    <td className="p-2 text-orange-300">{row.brKills}</td>
                    <td className="p-2 text-purple-300">{String(row.brBestStreak)}</td>
                    <td className="p-2 font-bold text-amber-300">{row.ryoki}</td>
                  </tr>
                ))}
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400">
                      {t("lbEmpty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ACTIVE COMBAT VIEW */}
      {screen === "fight" && (
        <div className="relative overflow-hidden rounded-xl border-4 border-amber-400 bg-slate-950 shadow-2xl">
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            className="ra-pixel-canvas block h-auto w-full"
          />

          {/* Top-left Dragon Crystal portrait + bars */}
          {hud && (
            <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-2 rounded-lg border-3 border-amber-400 bg-slate-950/85 p-1.5 shadow-lg sm:top-3 sm:left-3">
              <canvas
                ref={portraitRef}
                width={52}
                height={52}
                className="ra-pixel-canvas h-11 w-11 rounded border-2 border-amber-300 sm:h-13 sm:w-13"
              />
              <div className="min-w-[140px] sm:min-w-[190px]">
                <div className="flex items-center justify-between text-[10px] font-black uppercase text-white sm:text-xs">
                  <span>{hud.player.name}</span>
                  <span className="text-amber-300">
                    {hud.player.transformed ? hud.player.transformationName : `V${hud.player.speedTier}`}
                  </span>
                </div>
                <div className="mt-1 h-3 w-full overflow-hidden rounded border border-amber-500 bg-slate-900">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-lime-400 transition-all"
                    style={{
                      width: `${Math.max(0, (hud.player.hp / Math.max(1, hud.player.maxHp)) * 100)}%`,
                    }}
                  />
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded border border-sky-400 bg-slate-900">
                  <div
                    className="h-full bg-gradient-to-r from-sky-400 to-cyan-200 transition-all"
                    style={{
                      width: `${Math.max(0, (hud.player.ki / Math.max(1, hud.player.maxKi)) * 100)}%`,
                    }}
                  />
                </div>
                <div className="mt-0.5 flex justify-between text-[9px] font-bold text-slate-300">
                  <span>{`${t("hp")} ${Math.ceil(hud.player.hp)}/${hud.player.maxHp}`}</span>
                  <span>{`${t("ki")} ${Math.floor(hud.player.ki)}/${hud.player.maxKi}`}</span>
                </div>
              </div>
            </div>
          )}

          {/* Top-right notifications & BR streak */}
          {hud && (
            <div className="pointer-events-none absolute top-2 right-2 flex max-w-[260px] flex-col items-end gap-1 text-right sm:top-3 sm:right-3">
              {selectedMode === "battle_royale" && (
                <div className="rounded border-2 border-amber-400 bg-slate-950/85 px-2.5 py-1 text-[11px] font-black text-amber-300">
                  {t("streakLabel")} {hud.brStreak} ({t("nextLabel")} +{battleRoyaleKillReward(hud.brStreak + 1)} {t("ryoki")})
                </div>
              )}
              {hud.player.comboCount > 1 && (
                <div className="ra-gold-text text-xl font-black sm:text-2xl">
                  {`${hud.player.comboCount} ${t("hitsLabel")} (${hud.player.comboDamage})`}
                </div>
              )}
              {hud.lastFeed.slice(0, 3).map((line) => (
                <div
                  key={line}
                  className="rounded bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold uppercase text-white"
                >
                  {line}
                </div>
              ))}
            </div>
          )}

          {/* KO / Victory / Defeat overlay */}
          {hud && (hud.phase === "victory" || hud.phase === "defeat") && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 p-4">
              <div className="ra-gold-frame max-w-sm rounded-xl p-6 text-center">
                <div className="ra-gold-text text-3xl font-black uppercase">
                  {hud.koBanner ?? (hud.phase === "victory" ? "VICTOIRE !" : "DEFAITE")}
                </div>
                <div className="mt-5 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreen("hub")}
                    className="ra-btn-pill ra-btn-silver px-5 py-2 text-xs"
                  >
                    {t("menu")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen("hub");
                      setTimeout(() => setScreen("fight"), 20);
                    }}
                    className="ra-btn-pill ra-btn-green px-5 py-2 text-xs"
                  >
                    {t("replay")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Touch Controls Toggle */}
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-2">
            <button
              type="button"
              onClick={() => setShowTouch((v) => !v)}
              className="rounded-full border border-white/40 bg-slate-950/75 px-3 py-1 text-[10px] font-bold uppercase text-white"
            >
              {showTouch ? t("hideTouch") : t("showTouch")}
            </button>
            <button
              type="button"
              onClick={() => setScreen("hub")}
              className="rounded-full border border-amber-400/60 bg-slate-950/75 px-3 py-1 text-[10px] font-bold uppercase text-amber-300"
            >
              {t("quit")}
            </button>
          </div>

          {/* Dragon Crystal style circular touch controls */}
          {showTouch && (
            <>
              <div className="absolute bottom-3 left-3 flex gap-2">
                <button
                  type="button"
                  aria-label={t("touchLeft")}
                  {...touchBind({ left: true })}
                  className="ra-touch-btn flex h-12 w-12 items-center justify-center rounded-full"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label={t("touchRight")}
                  {...touchBind({ right: true })}
                  className="ra-touch-btn flex h-12 w-12 items-center justify-center rounded-full"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label={t("touchFly")}
                  onClick={() => engineRef.current?.toggleFlight()}
                  className="ra-touch-btn flex h-12 w-12 items-center justify-center rounded-full text-[10px] font-black"
                >
                  <Wind className="h-5 w-5" />
                </button>
              </div>

              <div className="absolute right-3 bottom-3 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  {...touchBind({ transform: true })}
                  className="ra-touch-btn flex h-11 w-11 items-center justify-center rounded-full text-[10px] font-black"
                >
                  <Sparkles className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  {...touchBind({ special: true })}
                  className="ra-touch-btn ra-touch-btn-amber flex h-11 w-11 items-center justify-center rounded-full text-[10px] font-black"
                >
                  {t("touchKi")}
                </button>
                <button
                  type="button"
                  {...touchBind({ guard: true })}
                  className="ra-touch-btn flex h-11 w-11 items-center justify-center rounded-full"
                >
                  <Shield className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  {...touchBind({ charge: true })}
                  className="ra-touch-btn ra-touch-btn-amber flex h-11 w-11 items-center justify-center rounded-full text-[10px] font-black"
                >
                  {t("touchCharge")}
                </button>
                <button
                  type="button"
                  {...touchBind({ light: true })}
                  className="ra-touch-btn ra-touch-btn-amber flex h-11 w-11 items-center justify-center rounded-full text-[10px] font-black"
                >
                  {t("touchLm")}
                </button>
                <button
                  type="button"
                  {...touchBind({ heavy: true })}
                  className="ra-touch-btn ra-touch-btn-amber flex h-11 w-11 items-center justify-center rounded-full text-[10px] font-black"
                >
                  {t("touchH")}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
