// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  CORE_RACE_WAR_KEYS,
  RACE_WAR_META,
  SHENRON_WISHES,
  STREAK_MILESTONES,
  normalizeRaceKey,
  type DailyQuestId,
  type ShenronWishId,
} from "@/lib/community";
import type {
  CommunityCardGalleryItem,
  CommunityHubData,
  MemberCommunityState,
} from "@/lib/community-db";
import {
  DragonBallSphere,
  DragonRadarDisplay,
  PotaraEarrings,
  ShenronSilhouette,
} from "@aphrody/shenron-ui/toriyama";

function fmtCompact(n: number): string {
  return new Intl.NumberFormat("fr-FR", {
    notation: Math.abs(n) >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(n);
}

function fmtRelative(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `il y a ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} j`;
}

const RADAR_BLIP_POSITIONS: Record<number, { x: number; y: number }> = {
  1: { x: 34, y: 38 },
  2: { x: 64, y: 36 },
  3: { x: 28, y: 62 },
  4: { x: 50, y: 54 },
  5: { x: 70, y: 64 },
  6: { x: 40, y: 78 },
  7: { x: 60, y: 76 },
};

const LAYOUT_FILTERS: ReadonlyArray<[string, string]> = [
  ["all", "Tous styles"],
  ["classic", "Classique"],
  ["cinema", "Cinéma"],
  ["scouter", "Scouter"],
  ["manga", "Manga"],
  ["carddass", "Carddass"],
];

type GallerySort = "ki" | "rank" | "xp";
type ActivityFilter = "all" | "fusion" | "purchase" | "achievement";

const GALLERY_TOP_LIMIT = 6;

const GALLERY_SORT_OPTIONS: ReadonlyArray<{
  key: GallerySort;
  label: string;
  shortLabel: string;
  activeClass: string;
}> = [
  {
    key: "ki",
    label: "⚡ Plus de Ki",
    shortLabel: "Top 6 · Plus de Ki",
    activeClass:
      "border-amber-400 bg-gradient-to-r from-dbz-orange/30 to-amber-400/25 text-amber-100 shadow-[0_0_16px_-4px_rgba(245,158,11,0.6)]",
  },
  {
    key: "rank",
    label: "🏆 Meilleur Rang",
    shortLabel: "Top 6 · Meilleur Rang",
    activeClass:
      "border-cyan-400 bg-gradient-to-r from-cyan-500/30 to-sky-400/25 text-cyan-100 shadow-[0_0_16px_-4px_rgba(34,211,238,0.6)]",
  },
  {
    key: "xp",
    label: "🔥 Plus d'XP",
    shortLabel: "Top 6 · Plus d'XP",
    activeClass:
      "border-fuchsia-400 bg-gradient-to-r from-fuchsia-500/30 to-pink-500/25 text-fuchsia-100 shadow-[0_0_16px_-4px_rgba(217,70,239,0.6)]",
  },
];

const HERO_SPARKS: ReadonlyArray<{
  left: string;
  bottom: string;
  size: number;
  color: string;
  dur: string;
  delay: string;
}> = [
  { left: "8%", bottom: "12%", size: 6, color: "#f97316", dur: "4.8s", delay: "0s" },
  { left: "22%", bottom: "6%", size: 5, color: "#facc15", dur: "5.6s", delay: "1.1s" },
  { left: "38%", bottom: "15%", size: 4, color: "#38bdf8", dur: "6.2s", delay: "0.6s" },
  { left: "54%", bottom: "8%", size: 7, color: "#a855f7", dur: "5.2s", delay: "1.8s" },
  { left: "70%", bottom: "14%", size: 5, color: "#10b981", dur: "5.9s", delay: "0.4s" },
  { left: "86%", bottom: "10%", size: 6, color: "#f472b6", dur: "4.9s", delay: "2.2s" },
];

export function CommunityHubClient({
  initialHub,
  initialMember,
}: {
  initialHub: CommunityHubData;
  initialMember: MemberCommunityState | null;
}) {
  const [hub, setHub] = useState<CommunityHubData>(initialHub);
  const [member, setMember] = useState<MemberCommunityState | null>(initialMember);
  const [layoutFilter, setLayoutFilter] = useState<string>("all");
  const [raceFilter, setRaceFilter] = useState<string>("all");
  const [galleryQuery, setGalleryQuery] = useState<string>("");
  const [gallerySort, setGallerySort] = useState<GallerySort>("ki");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [previewCard, setPreviewCard] = useState<CommunityCardGalleryItem | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!previewCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewCard(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewCard]);

  const kiGivenSet = useMemo(() => new Set(member?.kiGivenToday ?? []), [member?.kiGivenToday]);

  const filteredGallery = useMemo(() => {
    const q = galleryQuery.trim().toLowerCase();
    const list = hub.gallery.filter((c) => {
      if (layoutFilter !== "all" && c.layout !== layoutFilter) return false;
      if (raceFilter !== "all" && c.raceKey !== raceFilter) return false;
      if (q && !c.username.toLowerCase().includes(q)) return false;
      return true;
    });
    const sorted = [...list];
    if (gallerySort === "ki") {
      sorted.sort((a, b) => b.kiCount - a.kiCount || b.xp - a.xp);
    } else if (gallerySort === "rank") {
      sorted.sort((a, b) => (a.rank || 999_999) - (b.rank || 999_999));
    } else {
      sorted.sort((a, b) => b.xp - a.xp);
    }
    return sorted;
  }, [hub.gallery, layoutFilter, raceFilter, galleryQuery, gallerySort]);

  const topSixGallery = useMemo(
    () => filteredGallery.slice(0, GALLERY_TOP_LIMIT),
    [filteredGallery],
  );

  const activeSortMeta = useMemo(
    () => GALLERY_SORT_OPTIONS.find((opt) => opt.key === gallerySort) ?? GALLERY_SORT_OPTIONS[0]!,
    [gallerySort],
  );

  const filteredActivity = useMemo(() => {
    if (activityFilter === "all") return hub.activity;
    return hub.activity.filter((ev) => ev.kind === activityFilter);
  }, [hub.activity, activityFilter]);

  const maxRaceXp = useMemo(() => Math.max(1, ...hub.races.map((r) => r.totalXp)), [hub.races]);

  const leadingRace = useMemo(
    () => hub.races.find((r) => r.key !== "other" && r.totalXp > 0) ?? hub.races[0] ?? null,
    [hub.races],
  );

  const handleGiveKi = async (targetId: string) => {
    setBusyKey(`ki:${targetId}`);
    setFlash(null);
    try {
      const res = await fetch("/api/community/ki", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        kiCount?: number;
        alreadyGiven?: boolean;
      };
      if (!res.ok || !data.ok) {
        setFlash({ ok: false, text: data.error || "Connecte-toi avec Discord pour donner du Ki." });
        return;
      }
      setHub((prev) => ({
        ...prev,
        gallery: prev.gallery.map((g) =>
          g.discordId === targetId && typeof data.kiCount === "number"
            ? { ...g, kiCount: data.kiCount }
            : g,
        ),
      }));
      setPreviewCard((prev) =>
        prev && prev.discordId === targetId && typeof data.kiCount === "number"
          ? { ...prev, kiCount: data.kiCount }
          : prev,
      );
      setMember((prev) =>
        prev
          ? {
              ...prev,
              kiGivenToday: prev.kiGivenToday.includes(targetId)
                ? prev.kiGivenToday
                : [...prev.kiGivenToday, targetId],
              quests: prev.quests.map((q) => (q.id === "give_ki" ? { ...q, completed: true } : q)),
            }
          : prev,
      );
      setFlash({
        ok: true,
        text: data.alreadyGiven
          ? "Tu as déjà envoyé ton Ki à cette carte aujourd'hui !"
          : "⚡ Ton Ki a été transmis ! Quête « Partage ton Ki » validée.",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimQuest = async (questId: DailyQuestId) => {
    setBusyKey(`quest:${questId}`);
    setFlash(null);
    try {
      const res = await fetch("/api/community/quests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim", questId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        rewardZeni?: number;
        rewardXp?: number;
        streakBonusZeni?: number;
        streak?: number;
      };
      if (!res.ok || !data.ok) {
        setFlash({ ok: false, text: data.error || "Impossible de réclamer cette quête." });
        return;
      }
      setMember((prev) =>
        prev
          ? {
              ...prev,
              streak: typeof data.streak === "number" ? data.streak : prev.streak,
              quests: prev.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
            }
          : prev,
      );
      const bonusTxt =
        data.streakBonusZeni && data.streakBonusZeni > 0
          ? ` (+${data.streakBonusZeni} Ƶ bonus de série !)`
          : "";
      setFlash({
        ok: true,
        text: `🎁 Récompense créditée sur ton profil et Discord : +${data.rewardZeni ?? 0} Ƶ et +${data.rewardXp ?? 0} XP${bonusTxt}`,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleTrackWikiQuest = async () => {
    if (!member) return;
    try {
      await fetch("/api/community/quests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "track", questId: "explore_wiki" }),
      });
      setMember((prev) =>
        prev
          ? {
              ...prev,
              quests: prev.quests.map((q) =>
                q.id === "explore_wiki" ? { ...q, completed: true } : q,
              ),
            }
          : prev,
      );
    } catch {
      // Non-blocking
    }
  };

  const handleWish = async (wishId: ShenronWishId) => {
    setBusyKey(`wish:${wishId}`);
    setFlash(null);
    try {
      const res = await fetch("/api/community/dragon-balls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "wish", wishId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setFlash({ ok: false, text: data.error || "Impossible d'exaucer ce vœu." });
        return;
      }
      setMember((prev) =>
        prev
          ? {
              ...prev,
              dragonBalls: {
                ...prev.dragonBalls,
                wishedThisWeek: true,
                wishesTotal: prev.dragonBalls.wishesTotal + 1,
              },
            }
          : prev,
      );
      setFlash({ ok: true, text: `🐉 ${data.message ?? "Ton vœu a été exaucé par Shenron !"}` });
    } finally {
      setBusyKey(null);
    }
  };

  const collectedSet = useMemo(
    () => new Set(member?.dragonBalls.collected ?? []),
    [member?.dragonBalls.collected],
  );
  const allSeven = collectedSet.size >= 7;

  const radarBlips = useMemo(() => {
    return [1, 2, 3, 4, 5, 6, 7]
      .filter((s) => !collectedSet.has(s))
      .map((s) => RADAR_BLIP_POSITIONS[s]!)
      .filter(Boolean);
  }, [collectedSet]);

  const cfg = hub.config;
  const features = cfg.features;
  const dynamicWishes = useMemo(
    () =>
      SHENRON_WISHES.map((w) =>
        w.id === "zeni"
          ? {
              ...w,
              rewardSummary: `+${cfg.dragonBalls.wishZeniAmount.toLocaleString("fr-FR")} Ƶ`,
            }
          : w.id === "xp"
            ? {
                ...w,
                rewardSummary: `+${cfg.dragonBalls.wishXpAmount.toLocaleString("fr-FR")} XP`,
              }
            : {
                ...w,
                rewardSummary: `Badge exclusif + ${cfg.dragonBalls.wishBadgeBonusZeni.toLocaleString("fr-FR")} Ƶ`,
              },
      ),
    [cfg.dragonBalls],
  );

  const questsList = member?.quests ?? [
    {
      id: "visit_sanctuary" as const,
      title: "Présence au Sanctuaire",
      description: "Rejoins le Hub Communauté et valide ta présence quotidienne.",
      platform: "site" as const,
      rewardZeni: 150,
      rewardXp: 250,
      actionHref: "/community",
      actionLabel: "Valider",
      completed: false,
      claimed: false,
    },
    {
      id: "give_ki" as const,
      title: "Partage ton Ki",
      description: "Envoie un ⚡ Respect / Ki à la carte d'un autre guerrier.",
      platform: "site" as const,
      rewardZeni: 200,
      rewardXp: 300,
      actionHref: "#gallery",
      actionLabel: "Galerie",
      completed: false,
      claimed: false,
    },
    {
      id: "explore_wiki" as const,
      title: "Étude des Archives",
      description: "Consulte une fiche du Wiki canon (techniques, personnages, databooks).",
      platform: "site" as const,
      rewardZeni: 200,
      rewardXp: 350,
      actionHref: "/wiki/techniques",
      actionLabel: "Ouvrir le Wiki",
      completed: false,
      claimed: false,
    },
    {
      id: "discord_activity" as const,
      title: "Entraînement sur Discord",
      description: "Participe sur le serveur Discord (messages, vocal ou /daily).",
      platform: "discord" as const,
      rewardZeni: 250,
      rewardXp: 400,
      actionHref: "/commands",
      actionLabel: "Commandes",
      completed: false,
      claimed: false,
    },
  ];

  const claimedQuestsCount = member ? member.quests.filter((q) => q.claimed).length : 0;
  const claimableQuestsCount = member
    ? member.quests.filter((q) => q.completed && !q.claimed).length
    : 0;
  const questsTotal = Math.max(1, questsList.length);

  const jumpToGalleryWithRace = (raceKey: string) => {
    setRaceFilter(raceKey);
    const el = document.getElementById("gallery");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-8 pb-8">
      {/* 0. HERO CINÉMATIQUE DU SANCTUAIRE */}
      <section className="sanctuary-hero rounded-3xl border border-amber-400/35 p-6 shadow-2xl sm:p-8">
        <div
          aria-hidden="true"
          className="sanctuary-halftone pointer-events-none absolute inset-0 opacity-70"
        />
        {/* Particules de Ki ascendantes */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {HERO_SPARKS.map((sp, i) => (
            <span
              key={i}
              className="sanctuary-spark"
              style={
                {
                  left: sp.left,
                  bottom: sp.bottom,
                  width: `${sp.size}px`,
                  height: `${sp.size}px`,
                  backgroundColor: sp.color,
                  boxShadow: `0 0 14px 3px ${sp.color}`,
                  "--spark-dur": sp.dur,
                  "--spark-delay": sp.delay,
                } as CSSProperties
              }
            />
          ))}
        </div>
        <div
          aria-hidden="true"
          className="sanctuary-float-slow pointer-events-none absolute -right-10 -top-10 opacity-20 sm:opacity-25"
        >
          <ShenronSilhouette size={240} color="#10b981" decorative />
        </div>

        <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          {/* Colonne gauche : Identité & Actions */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-dbz-orange/40 bg-dbz-orange/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
                🐉 Communauté · Site ↔ Discord
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-semibold text-zinc-200">
                Saison : <strong className="text-amber-300">{hub.pulse.currentSeason}</strong>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${
                  hub.pulse.nightBoostActive
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    : "border-white/10 bg-black/35 text-zinc-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    hub.pulse.nightBoostActive ? "animate-pulse bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                {hub.pulse.nightBoostActive
                  ? "Boost de Nuit ACTIF"
                  : `Boost de nuit ${cfg.nightBoostStartHour}h–${cfg.nightBoostEndHour}h`}
              </span>
            </div>

            <div>
              <h1 className="sanctuary-title-gradient font-saiyan text-4xl tracking-wide drop-shadow-[0_4px_22px_rgba(249,115,22,0.45)] sm:text-5xl">
                Sanctuaire des Guerriers
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-base">
                Accomplis tes quêtes quotidiennes synchronisées avec Discord, rassemble les{" "}
                <strong className="text-amber-300">7 Dragon Balls</strong>, défends ta faction dans
                la <strong className="text-purple-300">Guerre des Races</strong> et transmets ton Ki
                aux cartes officielles du serveur.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href={member ? `/profile/${member.discordId}` : "/signin"}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-dbz-orange to-amber-400 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-black shadow-lg shadow-orange-500/20 transition hover:brightness-110"
              >
                {member ? "⚡ Mon Profil & Studio" : "⚡ Connexion Discord"}
              </Link>
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20"
              >
                🎁 Boutique & Cadeaux
              </Link>
              <Link
                href="/leaderboard?period=month"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/45 px-4 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-white/35 hover:text-white"
              >
                🏆 Classement Saisonnier
              </Link>
              <Link
                href="/tierlists"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/45 px-4 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-white/35 hover:text-white"
              >
                📊 Tier Lists
              </Link>
            </div>
          </div>

          {/* Colonne droite : Carte de Statut Personnel */}
          <div className="lg:col-span-5">
            {member ? (
              <div className="rounded-2xl border border-amber-400/30 bg-black/55 p-5 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                      Tableau de Bord Guerrier
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-white">
                      Série active : {member.streak} jour{member.streak > 1 ? "s" : ""} 🔥
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-right">
                    <p className="text-[10px] uppercase tracking-wider text-amber-300">Ki reçu</p>
                    <p className="font-mono text-sm font-extrabold text-white">
                      ⚡ {fmtCompact(member.kiReceived)}
                    </p>
                  </div>
                </div>

                {/* Progression Quêtes */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300">Quêtes du jour</span>
                    <span className="font-mono font-bold text-amber-300">
                      {claimedQuestsCount} / {questsTotal}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-dbz-orange to-amber-300 transition-all duration-500"
                      style={{ width: `${Math.round((claimedQuestsCount / questsTotal) * 100)}%` }}
                    />
                  </div>
                  {claimableQuestsCount > 0 && (
                    <a
                      href="#quests"
                      className="inline-block text-[11px] font-bold text-emerald-300 hover:underline"
                    >
                      ✨ {claimableQuestsCount} récompense{claimableQuestsCount > 1 ? "s" : ""}{" "}
                      prête{claimableQuestsCount > 1 ? "s" : ""} à réclamer ↓
                    </a>
                  )}
                </div>

                {/* Mini 7 Dragon Balls */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3.5">
                  <div className="flex items-center gap-1">
                    {([1, 2, 3, 4, 5, 6, 7] as const).map((star) => {
                      const found = collectedSet.has(star);
                      return (
                        <span
                          key={star}
                          className={found ? "opacity-100" : "opacity-25 grayscale"}
                          title={`Dragon Ball ${star}★`}
                        >
                          <DragonBallSphere stars={star} size={24} glow={found} decorative />
                        </span>
                      );
                    })}
                  </div>
                  <a
                    href="#dragon-balls"
                    className="shrink-0 text-[11px] font-bold text-orange-300 hover:underline"
                  >
                    {collectedSet.size}/7 {allSeven ? "· Invoquer !" : "· Radar →"}
                  </a>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/15 bg-black/55 p-5 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <div className="sanctuary-float shrink-0">
                    <DragonBallSphere stars={4} size={46} glow decorative />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                      Synchronisation Site ↔ Discord
                    </p>
                    <h2 className="text-base font-bold text-white">Connecte ton compte Discord</h2>
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-zinc-300">
                  <li>✓ Réclame Zéni &amp; XP chaque jour (crédités en temps réel)</li>
                  <li>✓ Active ton Dragon Radar pour la chasse aux 7 Dragon Balls</li>
                  <li>✓ Envoie du Ki ⚡ sur la Galerie &amp; défends ta race</li>
                </ul>
                <Link
                  href="/signin"
                  className="mt-4 block w-full rounded-xl bg-dbz-orange py-2.5 text-center text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-amber-400"
                >
                  Se connecter avec Discord
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Bandeau d'annonce admin */}
        {cfg.bannerAnnouncement && (
          <div className="relative z-10 mt-5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-sm font-medium text-amber-100">
            📣 {cfg.bannerAnnouncement}
          </div>
        )}

        {/* 4 KPIs Live du Sanctuaire */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="sanctuary-card-glow rounded-2xl border border-orange-400/25 bg-gradient-to-br from-orange-500/15 via-black/55 to-black/70 p-4 backdrop-blur-sm">
            <p className="text-[10px] font-bold uppercase tracking-widest text-orange-300">
              Guerriers du Sanctuaire
            </p>
            <p className="mt-1 font-saiyan text-3xl text-white">
              {fmtCompact(hub.pulse.totalWarriors)}
            </p>
            <p className="mt-0.5 text-xs text-emerald-300">
              ● {fmtCompact(hub.pulse.activeWeek)} actifs cette semaine
            </p>
          </div>

          <div className="sanctuary-card-glow rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-500/15 via-black/55 to-black/70 p-4 backdrop-blur-sm">
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
              Puissance Cumulée
            </p>
            <p className="mt-1 font-saiyan text-3xl text-amber-300">
              {fmtCompact(hub.pulse.totalXp)} <span className="text-lg">Ki</span>
            </p>
            <p className="mt-0.5 text-xs text-cyan-200/80">
              {fmtCompact(hub.pulse.totalZeni)} Ƶ en circulation
            </p>
          </div>

          <div
            className="sanctuary-card-glow rounded-2xl border bg-gradient-to-br from-purple-500/15 via-black/55 to-black/70 p-4 backdrop-blur-sm"
            style={{
              borderColor: leadingRace ? `${leadingRace.color}55` : "rgba(255,255,255,0.12)",
            }}
          >
            <p className="text-[10px] font-bold uppercase tracking-widest text-purple-300">
              Faction en Tête
            </p>
            {leadingRace ? (
              <>
                <p
                  className="mt-1 truncate text-lg font-extrabold"
                  style={{ color: leadingRace.color }}
                >
                  👑 {leadingRace.emoji} {leadingRace.label}
                </p>
                <a
                  href="#races"
                  className="mt-0.5 inline-block text-xs text-zinc-300 hover:text-white"
                >
                  {leadingRace.sharePct}% du Ki · Guerre des Races ↓
                </a>
              </>
            ) : (
              <p className="mt-1 text-sm text-zinc-400">En cours d&apos;évaluation</p>
            )}
          </div>

          <div className="sanctuary-card-glow rounded-2xl border border-pink-400/25 bg-gradient-to-br from-pink-500/15 via-black/55 to-black/70 p-4 backdrop-blur-sm">
            <p className="text-[10px] font-bold uppercase tracking-widest text-pink-300">
              Duos Fusionnés
            </p>
            <p className="mt-1 font-saiyan text-3xl text-pink-400">
              {fmtCompact(hub.pulse.totalFusions)}
            </p>
            <a
              href="#fusions"
              className="mt-0.5 inline-block text-xs text-zinc-300 hover:text-white"
            >
              Potara &amp; Métamol · Mur des fusions ↓
            </a>
          </div>
        </div>
      </section>

      {/* Navigation Rapide des Sections */}
      <nav
        className="mobile-scroll-x flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        aria-label="Navigation des sections du Sanctuaire"
      >
        {[
          hub.podium.length > 0 ? { href: "#podium", label: "🏆 Top Guerriers" } : null,
          features.questsEnabled
            ? {
                href: "#quests",
                label: `🔥 Quêtes du jour${claimableQuestsCount > 0 ? ` (${claimableQuestsCount})` : ""}`,
              }
            : null,
          features.dragonBallsEnabled
            ? { href: "#dragon-balls", label: `🐉 7 Dragon Balls (${collectedSet.size}/7)` }
            : null,
          features.raceWarEnabled
            ? { href: "#races", label: `⚔️ Guerre des Races (${hub.races.length})` }
            : null,
          features.galleryEnabled ? { href: "#gallery", label: "🃏 Top 6 Cartes" } : null,
          features.fusionWallEnabled ? { href: "#fusions", label: "✨ Mur des Fusions" } : null,
          features.activityFeedEnabled ? { href: "#activity", label: "📡 Activité Live" } : null,
        ]
          .filter((item): item is { href: string; label: string } => item !== null)
          .map((lnk) => (
            <a
              key={lnk.href}
              href={lnk.href}
              className="shrink-0 whitespace-nowrap rounded-full border border-white/12 bg-dbz-card px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-dbz-orange hover:text-dbz-orange sm:py-1.5"
            >
              {lnk.label}
            </a>
          ))}
      </nav>

      {/* Notification Flash */}
      {flash && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
            flash.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{flash.text}</span>
          <button
            type="button"
            onClick={() => setFlash(null)}
            className="text-xs opacity-70 hover:opacity-100"
            aria-label="Fermer la notification"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. PODIUM LIVE DES GUERRIERS */}
      {hub.podium.length > 0 && (
        <section
          id="podium"
          className="sanctuary-section sanctuary-panel-podium rounded-3xl border border-amber-400/25 p-5 shadow-xl sm:p-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                Panthéon en Direct
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-white sm:text-2xl">
                Top Guerriers du Sanctuaire
              </h2>
            </div>
            <Link
              href="/leaderboard"
              className="text-xs font-bold text-cyan-300 transition hover:text-cyan-200 hover:underline"
            >
              Voir tout le classement →
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {hub.podium.slice(0, 3).map((u, idx) => {
              const rKey = normalizeRaceKey(u.race);
              const rMeta = RACE_WAR_META[rKey] ?? RACE_WAR_META.other!;
              const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉";
              const ringClass =
                idx === 0
                  ? "border-amber-400/50 bg-gradient-to-b from-amber-500/15 to-black/50"
                  : idx === 1
                    ? "border-zinc-300/35 bg-gradient-to-b from-zinc-400/10 to-black/50"
                    : "border-orange-500/35 bg-gradient-to-b from-orange-500/10 to-black/50";
              return (
                <Link
                  key={u.id}
                  href={`/profile/${u.id}`}
                  className={`sanctuary-card-glow sanctuary-shine flex items-center gap-3.5 rounded-2xl border p-4 ${ringClass}`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={u.avatarUrl}
                      alt={u.username}
                      className="h-14 w-14 rounded-full border-2 object-cover"
                      style={{ borderColor: idx === 0 ? "#F59E0B" : rMeta.color }}
                    />
                    <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/90 text-sm shadow">
                      {medal}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-white">{u.username}</p>
                    <p className="mt-0.5 text-[11px] font-semibold" style={{ color: rMeta.color }}>
                      {rMeta.emoji} {rMeta.label}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="text-amber-300">{fmtCompact(u.xp)} Ki</span>
                      <span className="text-zinc-500">·</span>
                      <span className="text-zinc-300">{fmtCompact(u.zeni)} Ƶ</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {hub.podium.length > 3 && (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {hub.podium.slice(3, 6).map((u, i) => {
                const rMeta = RACE_WAR_META[normalizeRaceKey(u.race)] ?? RACE_WAR_META.other!;
                return (
                  <Link
                    key={u.id}
                    href={`/profile/${u.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs transition hover:border-white/25"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono font-bold text-zinc-500">#{i + 4}</span>
                      <img
                        src={u.avatarUrl}
                        alt={u.username}
                        className="h-6 w-6 shrink-0 rounded-full object-cover"
                      />
                      <span className="truncate font-semibold text-zinc-100">{u.username}</span>
                      <span className="shrink-0 text-[10px]" title={rMeta.label}>
                        {rMeta.emoji}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-amber-300">
                      {fmtCompact(u.xp)} Ki
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. QUÊTES QUOTIDIENNES + CHASSE AUX 7 DRAGON BALLS */}
      {(features.questsEnabled || features.dragonBallsEnabled) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Quêtes Quotidiennes */}
          {features.questsEnabled && (
            <section
              id="quests"
              className="sanctuary-section sanctuary-panel-quests flex flex-col justify-between rounded-3xl border border-amber-400/30 p-5 shadow-xl sm:p-6"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                      Fidélisation Site ↔ Discord
                    </p>
                    <h2 className="mt-0.5 text-xl font-bold text-white">Quêtes Quotidiennes</h2>
                  </div>
                  {member ? (
                    <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-200">
                      🔥 Série : {member.streak} jour{member.streak > 1 ? "s" : ""}
                    </span>
                  ) : (
                    <Link
                      href="/signin"
                      className="rounded-xl bg-dbz-orange px-3.5 py-1.5 text-xs font-bold text-black transition hover:bg-amber-400"
                    >
                      Connexion Discord
                    </Link>
                  )}
                </div>

                <p className="mt-2 text-xs text-zinc-400">
                  Les Zéni et l&apos;XP gagnés ici sont crédités instantanément sur ton profil du
                  site et sur le bot Discord.
                </p>

                <div className="mt-4 space-y-2.5">
                  {questsList.map((q) => (
                    <div
                      key={q.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition ${
                        q.claimed
                          ? "border-emerald-500/25 bg-emerald-950/20"
                          : q.completed
                            ? "border-amber-400/45 bg-amber-500/10"
                            : "border-white/10 bg-black/35"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-white">{q.title}</span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              q.platform === "discord"
                                ? "bg-indigo-500/25 text-indigo-200"
                                : "bg-amber-500/20 text-amber-200"
                            }`}
                          >
                            {q.platform === "discord" ? "Discord" : "Site"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">{q.description}</p>
                        <p className="mt-1.5 text-[11px] font-bold text-amber-300">
                          +{q.rewardZeni} Ƶ · +{q.rewardXp} XP
                        </p>
                      </div>
                      <div className="shrink-0">
                        {!member ? (
                          <Link
                            href="/signin"
                            className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:border-amber-400"
                          >
                            Se connecter
                          </Link>
                        ) : q.claimed ? (
                          <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
                            ✓ Réclamé
                          </span>
                        ) : q.completed ? (
                          <button
                            type="button"
                            disabled={busyKey === `quest:${q.id}`}
                            onClick={() => void handleClaimQuest(q.id)}
                            className="rounded-xl bg-gradient-to-r from-dbz-orange to-amber-400 px-4 py-1.5 text-xs font-extrabold text-black shadow-md shadow-orange-500/25 transition hover:brightness-110 disabled:opacity-50"
                          >
                            {busyKey === `quest:${q.id}` ? "…" : "Réclamer"}
                          </button>
                        ) : q.id === "explore_wiki" ? (
                          <Link
                            href={q.actionHref}
                            onClick={() => void handleTrackWikiQuest()}
                            className="inline-block rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                          >
                            {q.actionLabel} →
                          </Link>
                        ) : (
                          <Link
                            href={q.actionHref}
                            className="inline-block rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-white/40"
                          >
                            {q.actionLabel}
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Paliers de Série */}
              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="mb-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  Paliers de Série de Connexion
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(cfg.streakMilestones.length > 0 ? cfg.streakMilestones : STREAK_MILESTONES).map(
                    (m) => {
                      const reached = (member?.streak ?? 0) >= m.days;
                      return (
                        <div
                          key={m.days}
                          className={`rounded-xl border px-2.5 py-2 text-center transition ${
                            reached
                              ? "border-amber-400/50 bg-amber-500/15 text-amber-100"
                              : "border-white/10 bg-black/30 text-zinc-500"
                          }`}
                        >
                          <p className="text-xs font-extrabold">
                            {reached ? "🔥 " : ""}
                            {m.days}j
                          </p>
                          <p className="text-[10px] font-semibold">+{m.bonusZeni} Ƶ</p>
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Chasse aux 7 Dragon Balls & Dragon Radar */}
          {features.dragonBallsEnabled && (
            <section
              id="dragon-balls"
              className="sanctuary-section sanctuary-radar-panel flex flex-col justify-between rounded-3xl border border-orange-500/30 p-5 sm:p-6"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-orange-400">
                      Défi Hebdomadaire · {member?.dragonBalls.weekKey ?? "Cette semaine"}
                    </p>
                    <h2 className="mt-0.5 text-xl font-bold text-white">
                      Chasse aux 7 Dragon Balls
                    </h2>
                    <p className="mt-1.5 text-xs text-zinc-400">
                      Suis le Dragon Radar, explore les 7 zones du site et ramasse chaque sphère
                      pour invoquer Shenron !
                    </p>
                  </div>
                  <div className="shrink-0">
                    <DragonRadarDisplay
                      size={64}
                      blips={radarBlips.length > 0 ? radarBlips : [{ x: 50, y: 50 }]}
                      scanning={!allSeven}
                      decorative
                    />
                  </div>
                </div>

                {/* 7 Sphères SVG Toriyama */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-black/40 p-3.5">
                  {([1, 2, 3, 4, 5, 6, 7] as const).map((star) => {
                    const found = collectedSet.has(star);
                    return (
                      <div
                        key={star}
                        title={`Dragon Ball à ${star} étoile${star > 1 ? "s" : ""}${found ? " (Trouvée)" : ""}`}
                        className={`flex flex-col items-center gap-1 rounded-full p-0.5 transition ${
                          found
                            ? "sanctuary-orb-collected scale-105"
                            : "opacity-30 grayscale hover:opacity-55"
                        }`}
                      >
                        <DragonBallSphere stars={star} size={42} glow={found} decorative />
                      </div>
                    );
                  })}
                </div>

                {/* Indices de la semaine */}
                {member ? (
                  <div className="mt-4 space-y-1.5">
                    {member.dragonBalls.spots.map((spot) => {
                      const found = collectedSet.has(spot.star);
                      return (
                        <div
                          key={spot.star}
                          className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-xs transition ${
                            found
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                              : "border-white/10 bg-black/35 text-zinc-200 hover:border-orange-400/40"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="mr-2 font-black text-amber-400">{spot.star}★</span>
                            <span className={found ? "line-through opacity-70" : ""}>
                              {spot.clue}
                            </span>
                          </div>
                          {found ? (
                            <span className="shrink-0 text-[11px] font-bold text-emerald-300">
                              ✓ Trouvée
                            </span>
                          ) : (
                            <Link
                              href={spot.href}
                              className="shrink-0 rounded-lg border border-orange-400/40 bg-orange-500/15 px-2.5 py-1 text-[11px] font-bold text-orange-200 transition hover:bg-orange-500/25"
                            >
                              Chercher →
                            </Link>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-5 text-center">
                    <p className="text-xs text-zinc-300">
                      Connecte-toi avec Discord pour activer ton Dragon Radar et sauvegarder les 7
                      Dragon Balls trouvées cette semaine.
                    </p>
                    <Link
                      href="/signin"
                      className="mt-3 inline-block rounded-xl border border-orange-400/40 bg-orange-500/15 px-4 py-1.5 text-xs font-bold text-orange-200 hover:bg-orange-500/25"
                    >
                      Activer le Dragon Radar
                    </Link>
                  </div>
                )}
              </div>

              {/* Autel d'Invocation de Shenron */}
              {member && allSeven && !member.dragonBalls.wishedThisWeek && (
                <div className="sanctuary-shenron-altar mt-4 rounded-2xl border border-emerald-400/50 p-4">
                  <div className="flex items-center gap-3">
                    <ShenronSilhouette size={44} color="#34d399" decorative />
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                        Les 7 Dragon Balls sont réunies !
                      </p>
                      <p className="text-sm font-bold text-white">Énonce ton vœu à Shenron :</p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {dynamicWishes.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        disabled={busyKey === `wish:${w.id}`}
                        onClick={() => void handleWish(w.id)}
                        className="rounded-xl border border-emerald-400/40 bg-black/55 p-3 text-left transition hover:border-amber-300 hover:bg-emerald-950/60 disabled:opacity-50"
                      >
                        <p className="text-xs font-bold text-white">{w.title}</p>
                        <p className="mt-1 text-[11px] font-extrabold text-amber-300">
                          {w.rewardSummary}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {member && member.dragonBalls.wishedThisWeek && (
                <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-center text-xs font-semibold text-emerald-200">
                  🐉 Vœu exaucé cette semaine ({member.dragonBalls.wishesTotal} au total) ! Les 7
                  Dragon Balls réapparaîtront lundi prochain.
                </p>
              )}
            </section>
          )}
        </div>
      )}

      <div className="sanctuary-divider" aria-hidden="true" />

      {/* 3. GUERRE DES RACES — ARÈNE PLEINE LARGEUR (incluant Démons du Froid !) */}
      {features.raceWarEnabled && (
        <section
          id="races"
          className="sanctuary-section sanctuary-panel-races rounded-3xl border border-purple-400/35 p-5 shadow-xl sm:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-purple-300">
                ⚔️ Factions du Serveur · Classement en Direct
              </p>
              <h2 className="mt-0.5 text-2xl font-bold text-white">Guerre des Races</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Toutes les factions du serveur — dont les{" "}
                <span className="font-semibold text-purple-300">Démons du Froid</span> —
                s&apos;affrontent par leur Ki cumulé. Choisis ta race avec{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-amber-300">/race</code> sur
                Discord !
              </p>
            </div>
            <Link
              href="/wiki/races"
              className="rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs font-bold text-zinc-200 transition hover:border-purple-400/50 hover:text-white"
            >
              Encyclopédie des Races →
            </Link>
          </div>

          {/* Barre de Domination Globale */}
          <div className="mt-5">
            <div className="flex h-3.5 w-full overflow-hidden rounded-full border border-white/10 bg-black/60">
              {hub.races
                .filter((r) => r.sharePct > 0)
                .map((r) => (
                  <div
                    key={r.key}
                    style={{
                      width: `${Math.max(2, r.sharePct)}%`,
                      backgroundColor: r.color,
                    }}
                    title={`${r.label} : ${r.sharePct}% (${fmtCompact(r.totalXp)} Ki)`}
                    className="h-full transition-all duration-500"
                  />
                ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-zinc-300">
              {hub.races.map((r) => (
                <span key={r.key} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                  <span className="font-semibold text-white">{r.label}</span>
                  <span className="font-mono text-zinc-400">{r.sharePct}%</span>
                </span>
              ))}
            </div>
          </div>

          {/* Grille des Factions */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {hub.races.map((r, idx) => {
              const pct =
                r.totalXp > 0 ? Math.max(5, Math.round((r.totalXp / maxRaceXp) * 100)) : 0;
              const isLeader = idx === 0 && r.totalXp > 0;
              const isFrostDemon = r.key === "frost_demon";
              return (
                <article
                  key={r.key}
                  className="sanctuary-card-glow flex flex-col justify-between rounded-2xl border bg-black/40 p-4"
                  style={{
                    borderColor: isLeader
                      ? `${r.color}88`
                      : isFrostDemon
                        ? "rgba(168, 85, 247, 0.42)"
                        : "rgba(255, 255, 255, 0.1)",
                  }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                          style={{
                            backgroundColor: `${r.color}22`,
                            border: `1px solid ${r.color}55`,
                          }}
                        >
                          {r.emoji}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-extrabold text-white">{r.label}</h3>
                            {isLeader && (
                              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                                👑 #1
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] italic text-zinc-400">{r.motto}</p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-zinc-400">#{idx + 1}</span>
                    </div>

                    {/* Bonus serveur */}
                    <p
                      className="mt-3 rounded-lg px-2.5 py-1.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: `${r.color}14`,
                        color: "#e4e4e7",
                        borderLeft: `3px solid ${r.color}`,
                      }}
                    >
                      {r.perk}
                    </p>

                    {/* Barre de Ki */}
                    <div className="mt-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-300">
                          {r.members} guerrier{r.members > 1 ? "s" : ""}
                        </span>
                        <span className="font-mono font-bold text-white">
                          {fmtCompact(r.totalXp)} Ki
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="sanctuary-energy-bar h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: r.color }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span>Moy. {fmtCompact(r.avgXp)} Ki / guerrier</span>
                        <span>Part : {r.sharePct}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Footer : Champion + Liens */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px]">
                    <div className="min-w-0 truncate text-zinc-400">
                      {r.leaderName && r.leaderId ? (
                        <>
                          Champion :{" "}
                          <Link
                            href={`/profile/${r.leaderId}`}
                            className="font-bold text-white hover:underline"
                          >
                            {r.leaderName}
                          </Link>
                        </>
                      ) : (
                        <span className="italic text-zinc-500">Aucun champion actif</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {features.galleryEnabled && r.members > 0 && (
                        <button
                          type="button"
                          onClick={() => jumpToGalleryWithRace(r.key)}
                          className="font-semibold text-zinc-300 hover:text-dbz-orange"
                        >
                          Cartes
                        </button>
                      )}
                      <Link
                        href={r.wikiHref}
                        className="font-semibold hover:underline"
                        style={{ color: r.color }}
                      >
                        Wiki →
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <div className="sanctuary-divider" aria-hidden="true" />

      {/* 4. GALERIE DES CARTES OFFICIELLES — TOP 6 PAR TRI */}
      {features.galleryEnabled && (
        <section
          id="gallery"
          className="sanctuary-section sanctuary-panel-gallery space-y-5 rounded-3xl border border-cyan-400/30 p-5 shadow-xl sm:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
                  Studio Officiel 1000×360
                </p>
                <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                  {activeSortMeta.shortLabel}
                </span>
              </div>
              <h2 className="mt-0.5 text-2xl font-bold text-white">
                Galerie des Cartes des Membres
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Les <strong className="text-white">6 profils principaux</strong> pour chaque critère
                de tri — change d&apos;onglet pour découvrir les meilleurs guerriers !
              </p>
            </div>
            <Link
              href={member ? `/profile/${member.discordId}` : "/signin"}
              className="rounded-xl border border-cyan-400/45 bg-gradient-to-r from-cyan-500/20 to-sky-500/15 px-4 py-2 text-xs font-extrabold text-cyan-100 transition hover:brightness-115"
            >
              🎨 Personnaliser ma carte →
            </Link>
          </div>

          {/* Barre de Tri Principal (Top 6), Recherche & Filtres */}
          <div className="space-y-3 rounded-2xl border border-white/12 bg-black/45 p-4 backdrop-blur-sm">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Boutons de tri mis en avant */}
              <div className="flex flex-wrap items-center gap-2">
                {GALLERY_SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setGallerySort(opt.key)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                      gallerySort === opt.key
                        ? opt.activeClass
                        : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <input
                type="search"
                value={galleryQuery}
                onChange={(e) => setGalleryQuery(e.target.value)}
                placeholder="Rechercher un guerrier…"
                aria-label="Rechercher un guerrier dans la galerie"
                className="w-full rounded-xl border border-white/15 bg-black/55 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none lg:max-w-xs"
              />
            </div>

            {/* Filtre par Style */}
            <div className="mobile-scroll-x flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {LAYOUT_FILTERS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLayoutFilter(id)}
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition sm:py-1 ${
                    layoutFilter === id
                      ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                      : "border-white/10 bg-black/35 text-zinc-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Filtre par Race (avec Démons du Froid !) */}
            <div className="mobile-scroll-x flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => setRaceFilter("all")}
                className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-bold transition sm:py-1 ${
                  raceFilter === "all"
                    ? "border-white/45 bg-white/15 text-white"
                    : "border-white/10 bg-black/35 text-zinc-400 hover:text-white"
                }`}
              >
                Toutes les races
              </button>
              {CORE_RACE_WAR_KEYS.map((rk) => {
                const meta = RACE_WAR_META[rk]!;
                const active = raceFilter === rk;
                return (
                  <button
                    key={rk}
                    type="button"
                    onClick={() => setRaceFilter(active ? "all" : rk)}
                    className="shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-bold transition sm:py-1"
                    style={
                      active
                        ? {
                            borderColor: meta.color,
                            backgroundColor: `${meta.color}30`,
                            color: "#ffffff",
                            boxShadow: `0 0 12px -3px ${meta.color}`,
                          }
                        : {
                            borderColor: "rgba(255,255,255,0.1)",
                            backgroundColor: "rgba(0,0,0,0.35)",
                            color: "#a1a1aa",
                          }
                    }
                  >
                    {meta.emoji} {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          {topSixGallery.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-black/40 p-8 text-center">
              <p className="text-sm font-semibold text-zinc-300">
                Aucune carte ne correspond à ces filtres pour le moment.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLayoutFilter("all");
                  setRaceFilter("all");
                  setGalleryQuery("");
                }}
                className="mt-3 rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-bold text-amber-300 hover:border-amber-400"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {topSixGallery.map((card, idx) => {
                const given = kiGivenSet.has(card.discordId);
                const isSelf = member?.discordId === card.discordId;
                const rMeta = RACE_WAR_META[card.raceKey] ?? RACE_WAR_META.other!;
                const medalBadge =
                  idx === 0
                    ? "border-amber-300/70 bg-amber-500/85 text-black"
                    : idx === 1
                      ? "border-zinc-200/70 bg-zinc-200/85 text-black"
                      : idx === 2
                        ? "border-orange-300/70 bg-orange-500/85 text-black"
                        : "border-white/25 bg-black/75 text-white";
                return (
                  <article
                    key={card.discordId}
                    className="sanctuary-card-glow sanctuary-shine group overflow-hidden rounded-2xl border border-white/12 bg-black/55 hover:border-dbz-orange/60"
                  >
                    <div className="relative bg-black/60">
                      <Link href={`/profile/${card.discordId}`} className="block">
                        <img
                          src={`/api/profile-card/${card.discordId}`}
                          alt={`Carte officielle de ${card.username}`}
                          loading="lazy"
                          decoding="async"
                          className="aspect-[1000/360] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        />
                      </Link>
                      <span
                        className={`absolute left-2 top-2 rounded-lg border px-2 py-0.5 font-mono text-[11px] font-black shadow-md backdrop-blur-sm ${medalBadge}`}
                      >
                        {idx === 0 ? "👑 #1" : `#${idx + 1}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewCard(card)}
                        title="Agrandir la carte"
                        className="absolute right-2 top-2 rounded-lg border border-white/20 bg-black/70 px-2 py-1 text-[10px] font-bold text-white opacity-0 backdrop-blur-sm transition hover:border-amber-400 group-hover:opacity-100 focus:opacity-100"
                      >
                        🔍 Aperçu
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 p-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/profile/${card.discordId}`}
                            className="truncate text-sm font-bold text-white hover:text-dbz-orange"
                          >
                            {card.username}
                          </Link>
                          <span
                            className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: `${rMeta.color}25`,
                              color: rMeta.color,
                            }}
                            title={rMeta.label}
                          >
                            {rMeta.emoji}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          Rang #{card.rank} · {fmtCompact(card.xp)} Ki
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {features.profileCompareEnabled && member && !isSelf && (
                          <Link
                            href={`/profile/${card.discordId}?compare=${member.discordId}`}
                            className="rounded-lg border border-white/15 px-2 py-1 text-[11px] font-semibold text-zinc-300 hover:border-white/40 hover:text-white"
                          >
                            Duel
                          </Link>
                        )}
                        <button
                          type="button"
                          disabled={isSelf || given || busyKey === `ki:${card.discordId}`}
                          onClick={() => void handleGiveKi(card.discordId)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                            given
                              ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                              : "border-dbz-orange/50 bg-dbz-orange/15 text-dbz-orange hover:bg-dbz-orange hover:text-black"
                          } disabled:opacity-60`}
                        >
                          ⚡ {card.kiCount}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 5. MUR DES DUOS FUSIONNÉS + ACTIVITÉ LIVE (2 colonnes) */}
      {(features.fusionWallEnabled || features.activityFeedEnabled) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Mur des Duos Fusionnés */}
          {features.fusionWallEnabled && (
            <section
              id="fusions"
              className="sanctuary-section sanctuary-panel-fusions rounded-3xl border border-pink-400/35 p-5 shadow-xl sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-pink-400">
                    Potara &amp; Métamol
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold text-white">Mur des Duos Fusionnés</h2>
                </div>
                <PotaraEarrings size={34} orbColor="yellow" decorative />
              </div>

              {hub.fusions.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/35 p-6 text-center text-xs text-zinc-400">
                  Aucune fusion active pour le moment. Utilise{" "}
                  <code className="rounded bg-white/10 px-1.5 py-0.5 text-pink-300">/fusion</code>{" "}
                  sur Discord pour créer le premier duo !
                </div>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {/* Carte Duo Fusion #1 en vedette */}
                  <div className="overflow-hidden rounded-2xl border border-pink-400/40 bg-black/55">
                    <Link href={`/profile/${hub.fusions[0]!.userA.id}`} className="block">
                      <img
                        src={`/api/profile-card/${hub.fusions[0]!.userA.id}?mode=fusion`}
                        alt={`Fusion ${hub.fusions[0]!.userA.username} × ${hub.fusions[0]!.userB.username}`}
                        loading="lazy"
                        className="aspect-[1000/360] w-full object-cover"
                      />
                    </Link>
                    <div className="flex items-center justify-between px-3.5 py-2 text-xs">
                      <span className="font-bold text-pink-200">
                        👑 Duo #1 · {hub.fusions[0]!.userA.username} ×{" "}
                        {hub.fusions[0]!.userB.username}
                      </span>
                      <span className="font-mono font-bold text-amber-300">
                        {fmtCompact(hub.fusions[0]!.combinedXp)} Ki
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {hub.fusions.slice(0, 6).map((f, idx) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono font-bold text-pink-300">#{idx + 1}</span>
                          <div className="flex -space-x-2">
                            <img
                              src={f.userA.avatarUrl}
                              alt={f.userA.username}
                              className="h-6 w-6 rounded-full border border-pink-400/60 object-cover"
                            />
                            <img
                              src={f.userB.avatarUrl}
                              alt={f.userB.username}
                              className="h-6 w-6 rounded-full border border-amber-400/60 object-cover"
                            />
                          </div>
                          <div className="min-w-0 truncate">
                            <Link
                              href={`/profile/${f.userA.id}`}
                              className="font-semibold text-white hover:underline"
                            >
                              {f.userA.username}
                            </Link>
                            <span className="mx-1 text-pink-400">×</span>
                            <Link
                              href={`/profile/${f.userB.id}`}
                              className="font-semibold text-white hover:underline"
                            >
                              {f.userB.username}
                            </Link>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-bold text-amber-300">
                          {fmtCompact(f.combinedXp)} Ki
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Fil d'activité en direct */}
          {features.activityFeedEnabled && (
            <section
              id="activity"
              className="sanctuary-section sanctuary-panel-activity rounded-3xl border border-emerald-400/30 p-5 shadow-xl sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                    En Direct du Sanctuaire
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold text-white">Activité Récente</h2>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ["all", "Tout"],
                      ["fusion", "Fusions"],
                      ["purchase", "Boutique"],
                      ["achievement", "Succès"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setActivityFilter(k)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                        activityFilter === k
                          ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
                          : "border-white/10 bg-black/30 text-zinc-400 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {filteredActivity.length === 0 ? (
                  <p className="rounded-xl border border-white/10 bg-black/30 p-5 text-center text-xs text-zinc-400">
                    Aucune activité récente dans cette catégorie.
                  </p>
                ) : (
                  filteredActivity.slice(0, 10).map((ev) => {
                    const badge =
                      ev.kind === "fusion"
                        ? { label: "Fusion", cls: "bg-pink-500/20 text-pink-200" }
                        : ev.kind === "achievement"
                          ? { label: "Succès", cls: "bg-amber-500/20 text-amber-200" }
                          : { label: "Boutique", cls: "bg-cyan-500/20 text-cyan-200" };
                    return (
                      <div
                        key={ev.id}
                        className="flex items-start gap-2.5 rounded-xl border border-white/8 bg-black/35 p-3 text-xs"
                      >
                        <img
                          src={ev.actorAvatar}
                          alt={ev.actorName}
                          className="h-8 w-8 shrink-0 rounded-full border border-white/15 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/profile/${ev.actorId}`}
                              className="font-bold text-white hover:text-dbz-orange"
                            >
                              {ev.actorName}
                            </Link>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <p className="mt-0.5 text-zinc-300">{ev.text}</p>
                          <p className="mt-0.5 text-[10px] text-zinc-500">{fmtRelative(ev.at)}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 6. PORTAILS DU SANCTUAIRE */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            href: "/shop",
            emoji: "🏪",
            title: "Boutique Capsule Corp",
            desc: "Bannières, fonds d'archives, auras et cadeaux entre membres.",
            accent:
              "border-amber-400/35 bg-gradient-to-br from-amber-500/15 via-dbz-card to-dbz-card hover:border-amber-300",
          },
          {
            href: "/tierlists",
            emoji: "📊",
            title: "Tier Lists des Fans",
            desc: "Classe les personnages par saga, race et publie sur ton profil.",
            accent:
              "border-cyan-400/35 bg-gradient-to-br from-cyan-500/15 via-dbz-card to-dbz-card hover:border-cyan-300",
          },
          {
            href: "/games",
            emoji: "🎮",
            title: "Salle des Mini-Jeux",
            desc: "Entraîne-toi et remporte des Zéni bonus (+50 % pour les Majins).",
            accent:
              "border-pink-400/35 bg-gradient-to-br from-pink-500/15 via-dbz-card to-dbz-card hover:border-pink-300",
          },
          {
            href: "/commands",
            emoji: "🤖",
            title: "Commandes Bot Discord",
            desc: "Découvre /race, /fusion, /daily et tout l'arsenal de Shenron.",
            accent:
              "border-purple-400/35 bg-gradient-to-br from-purple-500/15 via-dbz-card to-dbz-card hover:border-purple-300",
          },
        ].map((portal) => (
          <Link
            key={portal.href}
            href={portal.href}
            className={`sanctuary-card-glow sanctuary-shine rounded-2xl border p-4 ${portal.accent}`}
          >
            <span className="text-2xl">{portal.emoji}</span>
            <h3 className="mt-2 text-sm font-bold text-white">{portal.title}</h3>
            <p className="mt-1 text-xs text-zinc-400">{portal.desc}</p>
          </Link>
        ))}
      </section>

      {/* Lightbox Aperçu Carte Officielle */}
      {previewCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Aperçu de la carte de ${previewCard.username}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setPreviewCard(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-3xl border border-amber-400/35 bg-dbz-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={`/api/profile-card/${previewCard.discordId}`}
              alt={`Carte officielle de ${previewCard.username}`}
              className="aspect-[1000/360] w-full bg-black object-cover"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-base font-extrabold text-white">{previewCard.username}</p>
                <p className="text-xs text-zinc-400">
                  Rang #{previewCard.rank} · {fmtCompact(previewCard.xp)} Ki ·{" "}
                  {fmtCompact(previewCard.zeni)} Ƶ
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/profile/${previewCard.discordId}`}
                  className="rounded-xl bg-dbz-orange px-3.5 py-2 text-xs font-extrabold text-black hover:bg-amber-400"
                >
                  Voir le profil
                </Link>
                {member && member.discordId !== previewCard.discordId && (
                  <button
                    type="button"
                    disabled={
                      kiGivenSet.has(previewCard.discordId) ||
                      busyKey === `ki:${previewCard.discordId}`
                    }
                    onClick={() => void handleGiveKi(previewCard.discordId)}
                    className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-60"
                  >
                    ⚡ {previewCard.kiCount} Ki
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewCard(null)}
                  className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-white/40 hover:text-white"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
