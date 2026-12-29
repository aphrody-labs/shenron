// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Clock,
  Film,
  Flame,
  GraduationCap,
  KeyRound,
  MessageSquare,
  Play,
  Scale,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  QUICK_CHAT_PHRASES,
  STORY_CAMPAIGN_CHAPTERS,
  SURVIVAL_TOWER_PERKS,
  TIME_ATTACK_TRIALS,
  getWeeklyChaosMutator,
} from "@/lib/ryoki-arena/systems-v10";
import type {
  GameMode,
  MapId,
  MatchReplayRecord,
  PrivateRoomRules,
  PrivateRoomSnapshot,
  RyokiProfile,
  WorldRaidSnapshot,
} from "@/lib/ryoki-arena/types";

interface ArcadeModesPanelProps {
  profile: RyokiProfile;
  onLaunchMode: (opts: {
    mode: GameMode;
    mapId?: MapId;
    storyChapter?: number;
    timeAttackTrialId?: string;
    privateRules?: PrivateRoomRules;
  }) => void;
  onProfileUpdate: (profile: RyokiProfile) => void;
  onClose: () => void;
}

export function ArcadeModesPanel({
  profile,
  onLaunchMode,
  onProfileUpdate,
  onClose,
}: ArcadeModesPanelProps) {
  const t = useTranslations("ryokiArena");
  const v10 = profile.v10;
  const mutator = getWeeklyChaosMutator();

  const [tab, setTab] = useState<"modes" | "story" | "rooms" | "replays">("modes");
  const [worldRaid, setWorldRaid] = useState<WorldRaidSnapshot | null>(null);
  const [replays, setReplays] = useState<MatchReplayRecord[]>([]);
  const [room, setRoom] = useState<PrivateRoomSnapshot | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [roomHpMul, setRoomHpMul] = useState(1.5);
  const [roomInfKi, setRoomInfKi] = useState(false);
  const [roomGravity, setRoomGravity] = useState(1.0);
  const [roomBalanced, setRoomBalanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/ryoki-arena/v10?scope=hub")
      .then((r) => r.json())
      .then((d: { ok?: boolean; worldRaid?: WorldRaidSnapshot; replays?: MatchReplayRecord[] }) => {
        if (d.worldRaid) setWorldRaid(d.worldRaid);
        if (d.replays) setReplays(d.replays);
      })
      .catch(() => undefined);
  }, []);

  async function postV10(body: Record<string, unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ryoki-arena/v10", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        profile?: RyokiProfile;
        room?: PrivateRoomSnapshot;
        worldRaid?: WorldRaidSnapshot;
        replays?: MatchReplayRecord[];
      };
      if (!res.ok || !data.ok) {
        setNotice(data.error ?? t("errorGeneric"));
        return;
      }
      if (data.profile) onProfileUpdate(data.profile);
      if (data.room) setRoom(data.room);
      if (data.worldRaid) setWorldRaid(data.worldRaid);
      if (data.replays) setReplays(data.replays);
      if (data.message) setNotice(data.message);
    } catch {
      setNotice(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border-2 border-amber-400/70 bg-slate-950/95 p-4 shadow-2xl sm:p-6">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase">
            <Swords className="h-5 w-5 text-amber-300" />
            {t("v10ArcadeTitle")}
          </h2>
          <p className="text-xs text-slate-300">{t("v10ArcadeSubtitle")}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="ra-btn-pill ra-btn-silver px-4 py-1.5 text-xs"
        >
          {t("back")}
        </button>
      </div>

      {/* Shared Hourly World Raid Banner (#46) */}
      {worldRaid && (
        <div className="mb-4 rounded-xl border border-rose-500/60 bg-gradient-to-r from-rose-950/75 via-slate-900 to-amber-950/60 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-rose-300">
                {t("v10WorldRaidBadge")}
              </div>
              <div className="text-sm font-black uppercase text-white">
                {t("v10WorldRaidBossTitle", {
                  name: worldRaid.bossName,
                  title: worldRaid.bossTitle,
                })}
              </div>
              <div className="mt-1 h-2.5 w-64 max-w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400"
                  style={{
                    width: `${Math.max(0, Math.min(100, (worldRaid.currentHp / Math.max(1, worldRaid.maxHp)) * 100))}%`,
                  }}
                />
              </div>
              <div className="mt-1 text-[11px] font-bold text-slate-300">
                {t("v10WorldRaidHpText", {
                  hp: worldRaid.currentHp,
                  maxHp: worldRaid.maxHp,
                  players: worldRaid.participants,
                })}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void postV10({ action: "world_raid_attack", damage: 650 })}
                className="ra-btn-pill ra-btn-gold px-4 py-1.5 text-xs disabled:opacity-45"
              >
                {t("v10WorldRaidStrikeBtn")}
              </button>
              <button
                type="button"
                onClick={() => onLaunchMode({ mode: "coop_raid", mapId: "lava_cave" })}
                className="ra-btn-pill ra-btn-violet px-4 py-1.5 text-xs"
              >
                {t("v10CoopRaidLaunchBtn")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            { id: "modes", label: t("v10TabArcadeModes"), icon: <Flame className="h-4 w-4" /> },
            { id: "story", label: t("v10TabStoryCampaign"), icon: <BookOpen className="h-4 w-4" /> },
            { id: "rooms", label: t("v10TabPrivateRooms"), icon: <KeyRound className="h-4 w-4" /> },
            { id: "replays", label: t("v10TabReplays"), icon: <Film className="h-4 w-4" /> },
          ] as const
        ).map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-black uppercase transition ${
              tab === tb.id
                ? "border-amber-300 bg-amber-400 text-slate-950"
                : "border-slate-800 bg-slate-900 text-slate-200 hover:border-sky-400"
            }`}
          >
            {tb.icon}
            <span>{tb.label}</span>
          </button>
        ))}
      </div>

      {notice && (
        <div className="mb-4 rounded-xl border border-amber-400/60 bg-amber-950/50 px-3 py-2 text-xs font-bold text-amber-200">
          {notice}
        </div>
      )}

      {/* TAB 1: ALL NEW GAME MODES (#51, #53, #55, #56, #57, #59, #60, #100) */}
      {tab === "modes" && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {/* Interactive 60s Dojo Tutorial (#100) */}
          <div className="flex flex-col justify-between rounded-xl border border-emerald-400/50 bg-slate-900/90 p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm font-black uppercase text-emerald-300">
                  <GraduationCap className="h-4 w-4" />
                  {t("v10ModeTutorialTitle")}
                </span>
                {v10?.tutorialCompleted && (
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                    {t("v10DoneTag")}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-300">{t("v10ModeTutorialDesc")}</p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchMode({ mode: "tutorial", mapId: "dojo_celeste" })}
              className="ra-btn-pill ra-btn-green mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" /> {t("v10LaunchBtn")}
            </button>
          </div>

          {/* Survival Tower (#51) */}
          <div className="flex flex-col justify-between rounded-xl border border-amber-400/50 bg-slate-900/90 p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm font-black uppercase text-amber-300">
                  <Trophy className="h-4 w-4" />
                  {t("v10ModeTowerTitle")}
                </span>
                <span className="text-[10px] font-black text-amber-200">
                  {t("v10BestFloorLabel", { floor: v10?.towerBestFloor ?? 0 })}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-300">{t("v10ModeTowerDesc")}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {SURVIVAL_TOWER_PERKS.map((pk) => (
                  <span
                    key={pk.id}
                    className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] text-sky-300"
                  >
                    {pk.title}
                  </span>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onLaunchMode({ mode: "survival_tower", mapId: "martial_temple" })}
              className="ra-btn-pill ra-btn-gold mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" /> {t("v10LaunchBtn")}
            </button>
          </div>

          {/* Weekly Chaos Mutator (#56) */}
          <div className="flex flex-col justify-between rounded-xl border border-purple-400/50 bg-slate-900/90 p-4">
            <div>
              <span className="flex items-center gap-1.5 text-sm font-black uppercase text-purple-300">
                <Zap className="h-4 w-4" />
                {t("v10ModeChaosTitle")}
              </span>
              <div className="mt-1 text-xs font-black text-amber-300">{mutator.title}</div>
              <p className="mt-1 text-xs text-slate-300">{mutator.desc}</p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchMode({ mode: "chaos_weekly", mapId: "ruins_city" })}
              className="ra-btn-pill ra-btn-violet mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" /> {t("v10LaunchBtn")}
            </button>
          </div>

          {/* Team Tag 3v3 (#55) */}
          <div className="flex flex-col justify-between rounded-xl border border-sky-400/50 bg-slate-900/90 p-4">
            <div>
              <span className="flex items-center gap-1.5 text-sm font-black uppercase text-sky-300">
                <Users className="h-4 w-4" />
                {t("v10ModeTagTitle")}
              </span>
              <p className="mt-1.5 text-xs text-slate-300">{t("v10ModeTagDesc")}</p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchMode({ mode: "team_tag", mapId: "namek_violet" })}
              className="ra-btn-pill ra-btn-violet mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" /> {t("v10LaunchBtn")}
            </button>
          </div>

          {/* Balanced No-Stats Pure Skill PvP (#59) */}
          <div className="flex flex-col justify-between rounded-xl border border-cyan-400/50 bg-slate-900/90 p-4">
            <div>
              <span className="flex items-center gap-1.5 text-sm font-black uppercase text-cyan-300">
                <Scale className="h-4 w-4" />
                {t("v10ModeBalancedTitle")}
              </span>
              <p className="mt-1.5 text-xs text-slate-300">{t("v10ModeBalancedDesc")}</p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchMode({ mode: "balanced_pvp", mapId: "martial_temple" })}
              className="ra-btn-pill ra-btn-green mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" /> {t("v10LaunchBtn")}
            </button>
          </div>

          {/* Gravity Drone Dodge Training (#57) */}
          <div className="flex flex-col justify-between rounded-xl border border-orange-400/50 bg-slate-900/90 p-4">
            <div>
              <span className="flex items-center gap-1.5 text-sm font-black uppercase text-orange-300">
                <Shield className="h-4 w-4" />
                {t("v10ModeGravityTitle")}
              </span>
              <p className="mt-1.5 text-xs text-slate-300">{t("v10ModeGravityDesc")}</p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchMode({ mode: "gravity_training", mapId: "space_arena" })}
              className="ra-btn-pill ra-btn-gold mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" /> {t("v10LaunchBtn")}
            </button>
          </div>

          {/* Time Attack Trials (#53) */}
          <div className="rounded-xl border border-amber-400/40 bg-slate-900/90 p-4 md:col-span-2 lg:col-span-3">
            <div className="mb-3 flex items-center gap-2 text-sm font-black uppercase text-amber-300">
              <Clock className="h-4 w-4" />
              {t("v10ModeTimeAttackTitle")}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {TIME_ATTACK_TRIALS.map((tr) => {
                const best = v10?.timeAttackBestMs?.[tr.id];
                return (
                  <div
                    key={tr.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950 p-3"
                  >
                    <div>
                      <div className="text-xs font-black uppercase text-white">{tr.title}</div>
                      <p className="mt-1 text-[11px] text-slate-400">{tr.desc}</p>
                      <div className="mt-2 text-[11px] font-bold text-sky-300">
                        {best
                          ? t("v10BestTimeMs", { sec: (best / 1000).toFixed(2) })
                          : t("v10GoldTargetSec", { sec: tr.goldTimeSec })}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchMode({
                          mode: "time_attack",
                          mapId: tr.mapId,
                          timeAttackTrialId: tr.id,
                        })
                      }
                      className="mt-2.5 rounded-lg border border-amber-400/60 bg-amber-950/60 py-1.5 text-[11px] font-black uppercase text-amber-200 hover:bg-amber-900"
                    >
                      {t("v10LaunchBtn")}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STORY CAMPAIGN 6 CHAPTERS (#52) */}
      {tab === "story" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STORY_CAMPAIGN_CHAPTERS.map((ch) => {
            const unlocked = ch.chapter <= (v10?.storyChapterUnlocked ?? 1);
            return (
              <div
                key={ch.chapter}
                className={`flex flex-col justify-between rounded-xl border-2 p-4 ${
                  unlocked
                    ? "border-amber-400/60 bg-slate-900/95"
                    : "border-slate-800 bg-slate-950/60 opacity-60"
                }`}
              >
                <div>
                  <div className="text-xs font-black uppercase text-amber-300">{ch.title}</div>
                  <p className="mt-1 text-xs text-slate-300">{ch.subtitle}</p>
                  <div className="mt-2 rounded-lg border border-slate-800 bg-slate-950 p-2 text-[11px] text-sky-200">
                    {t("v10StoryBossReward", {
                      boss: ch.enemyName,
                      zeni: ch.rewardZeni,
                      crystals: ch.rewardCrystals,
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() =>
                    onLaunchMode({
                      mode: "story_campaign",
                      mapId: ch.mapId,
                      storyChapter: ch.chapter,
                    })
                  }
                  className="ra-btn-pill ra-btn-gold mt-3 w-full py-2 text-xs disabled:opacity-40"
                >
                  {unlocked ? t("v10LaunchBtn") : t("v10LockedLabel")}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: PRIVATE CUSTOM ROOMS & QUICK CHAT (#50, #78) */}
      {tab === "rooms" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/85 p-4 text-xs">
            <div className="text-sm font-black uppercase text-amber-300">
              {t("v10RoomCreateTitle")}
            </div>
            <label className="block">
              <span className="font-bold text-sky-300">
                {t("v10RoomHpMulLabel", { val: roomHpMul.toFixed(1) })}
              </span>
              <input
                type="range"
                min={0.5}
                max={4}
                step={0.5}
                value={roomHpMul}
                onChange={(e) => setRoomHpMul(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </label>
            <label className="block">
              <span className="font-bold text-sky-300">
                {t("v10RoomGravityLabel", { val: roomGravity.toFixed(2) })}
              </span>
              <input
                type="range"
                min={0.5}
                max={1.8}
                step={0.1}
                value={roomGravity}
                onChange={(e) => setRoomGravity(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-slate-200">
                <input
                  type="checkbox"
                  checked={roomInfKi}
                  onChange={(e) => setRoomInfKi(e.target.checked)}
                />
                <span>{t("v10RoomInfiniteKi")}</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-slate-200">
                <input
                  type="checkbox"
                  checked={roomBalanced}
                  onChange={(e) => setRoomBalanced(e.target.checked)}
                />
                <span>{t("v10RoomBalancedStats")}</span>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void postV10({
                    action: "room_create",
                    mapId: "martial_temple",
                    mode: "pvp",
                    rules: {
                      hpMultiplier: roomHpMul,
                      infiniteKi: roomInfKi,
                      gravityScale: roomGravity,
                      balancedStats: roomBalanced,
                    },
                  })
                }
                className="ra-btn-pill ra-btn-green px-4 py-2 text-xs"
              >
                {t("v10RoomCreateBtn")}
              </button>
              <button
                type="button"
                onClick={() =>
                  onLaunchMode({
                    mode: "pvp",
                    mapId: "martial_temple",
                    privateRules: {
                      hpMultiplier: roomHpMul,
                      infiniteKi: roomInfKi,
                      gravityScale: roomGravity,
                      balancedStats: roomBalanced,
                    },
                  })
                }
                className="ra-btn-pill ra-btn-gold px-4 py-2 text-xs"
              >
                {t("v10RoomStartNowBtn")}
              </button>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <div className="mb-1.5 font-black uppercase text-sky-300">{t("v10RoomJoinTitle")}</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={t("v10RoomCodePlaceholder")}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs uppercase text-amber-300"
                />
                <button
                  type="button"
                  disabled={busy || !joinCode.trim()}
                  onClick={() => void postV10({ action: "room_join", code: joinCode })}
                  className="ra-btn-pill ra-btn-violet px-4 py-1.5 text-xs disabled:opacity-45"
                >
                  {t("v10RoomJoinBtn")}
                </button>
              </div>
            </div>
          </div>

          {/* Active Private Room + Quick Chat Wheel (#78) */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/85 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-black uppercase text-sky-300">
                <MessageSquare className="h-4 w-4" />
                {t("v10QuickChatTitle")}
              </span>
              {room && (
                <span className="rounded bg-amber-500/25 px-2 py-0.5 font-mono text-xs font-black text-amber-200">
                  {room.code}
                </span>
              )}
            </div>
            {room ? (
              <>
                <div className="text-[11px] text-slate-300">
                  {t("v10RoomPlayersList", { players: room.players.join(", ") })}
                </div>
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 p-2">
                  {room.chatMessages.map((m, idx) => {
                    const ph = QUICK_CHAT_PHRASES.find((p) => p.id === m.phraseId);
                    return (
                      <div key={`${m.at}-${idx}`} className="text-[11px]">
                        <span className="font-black text-amber-300">{m.sender}</span>
                        <span className="text-slate-200">{`: ${ph?.text ?? m.phraseId}`}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CHAT_PHRASES.map((ph) => (
                    <button
                      key={ph.id}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void postV10({ action: "room_chat", code: room.code, phraseId: ph.id })
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-amber-400"
                    >
                      {ph.text}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-400">{t("v10RoomEmptyHint")}</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: REPLAYS ARCHIVE (#58) */}
      {tab === "replays" && (
        <div className="space-y-2">
          {replays.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 text-center text-xs text-slate-400">
              {t("v10ReplaysEmpty")}
            </div>
          ) : (
            replays.map((rp) => (
              <div
                key={rp.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-xs"
              >
                <div>
                  <div className="font-black text-white">
                    {t("v10ReplayRowTitle", {
                      author: rp.authorName,
                      opponent: rp.opponentName,
                      mode: rp.mode,
                    })}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {t("v10ReplayRowMeta", {
                      combo: rp.maxCombo,
                      sec: rp.durationSec,
                      frames: rp.frames.length,
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(JSON.stringify(rp));
                    setNotice(t("v10ReplayCopied", { id: rp.id }));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-400/60 bg-sky-950/60 px-3 py-1 text-[11px] font-black uppercase text-sky-200 hover:bg-sky-900"
                >
                  <Sparkles className="h-3.5 w-3.5" /> {t("v10ReplayCopyJson")}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
