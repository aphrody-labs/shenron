// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  SHENRON_WISHES,
  STREAK_MILESTONES,
  type DailyQuestId,
  type ShenronWishId,
} from "@/lib/community";
import type { CommunityHubData, MemberCommunityState } from "@/lib/community-db";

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
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  const kiGivenSet = useMemo(() => new Set(member?.kiGivenToday ?? []), [member?.kiGivenToday]);

  const filteredGallery = useMemo(() => {
    if (layoutFilter === "all") return hub.gallery;
    return hub.gallery.filter((c) => c.layout === layoutFilter);
  }, [hub.gallery, layoutFilter]);

  const maxRaceXp = useMemo(() => Math.max(1, ...hub.races.map((r) => r.totalXp)), [hub.races]);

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
              streak: data.streak ?? prev.streak,
              quests: prev.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
            }
          : prev,
      );
      const bonusTxt = data.streakBonusZeni ? ` + ${data.streakBonusZeni} Ƶ bonus de série !` : "";
      setFlash({
        ok: true,
        text: `Quête validée : +${data.rewardZeni ?? 0} Ƶ et +${data.rewardXp ?? 0} XP crédités sur Site & Discord${bonusTxt}`,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleTrackWikiQuest = async () => {
    if (!member) return;
    await fetch("/api/community/quests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "track", questId: "explore_wiki" }),
    }).catch(() => {});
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
  };

  const handleWish = async (wishId: ShenronWishId) => {
    setBusyKey(`wish:${wishId}`);
    setFlash(null);
    try {
      const res = await fetch("/api/community/dragon-balls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "wish", wish: wishId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        summary?: string;
      };
      if (!res.ok || !data.ok) {
        setFlash({ ok: false, text: data.error || "Impossible d'invoquer Shenron." });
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
      setFlash({
        ok: true,
        text: `🐉 Shenron a exaucé ton vœu ! Récompense reçue : ${data.summary}`,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const collectedSet = new Set(member?.dragonBalls.collected ?? []);
  const allSeven = collectedSet.size === 7;
  const cfg = hub.config;
  const features = cfg.features;
  const dynamicWishes = SHENRON_WISHES.map((w) => ({
    ...w,
    rewardSummary:
      w.id === "zeni"
        ? `+${fmtCompact(cfg.dragonBalls.wishZeniAmount)} Ƶ`
        : w.id === "xp"
          ? `+${fmtCompact(cfg.dragonBalls.wishXpAmount)} XP`
          : `Badge exclusif + ${fmtCompact(cfg.dragonBalls.wishBadgeBonusZeni)} Ƶ`,
  }));

  return (
    <div className="space-y-10">
      {/* Annonce admin optionnelle */}
      {cfg.bannerAnnouncement && (
        <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-amber-500/20 px-4 py-3 text-sm font-bold text-amber-100">
          📣 {cfg.bannerAnnouncement}
        </div>
      )}

      {/* Flash notification */}
      {flash && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            flash.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {flash.text}
        </div>
      )}

      {/* 1. Bandeau Pouls du Sanctuaire */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-dbz-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Guerriers inscrits
          </p>
          <p className="mt-1 font-saiyan text-3xl text-white">
            {fmtCompact(hub.pulse.totalWarriors)}
          </p>
          <p className="mt-0.5 text-xs text-emerald-300">
            {fmtCompact(hub.pulse.activeWeek)} actifs cette semaine
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-dbz-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Saison en cours
          </p>
          <p className="mt-1 text-lg font-bold text-amber-300">{hub.pulse.currentSeason}</p>
          <Link
            href="/leaderboard?period=month"
            className="mt-1 inline-block text-xs text-cyan-300 hover:underline"
          >
            Voir le classement du mois →
          </Link>
        </div>
        <div className="rounded-2xl border border-white/10 bg-dbz-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Duos Fusionnés
          </p>
          <p className="mt-1 font-saiyan text-3xl text-pink-400">
            {fmtCompact(hub.pulse.totalFusions)}
          </p>
          <a href="#fusions" className="mt-0.5 inline-block text-xs text-zinc-400 hover:text-white">
            Mur des fusions ↓
          </a>
        </div>
        <div className="rounded-2xl border border-white/10 bg-dbz-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Bonus Serveur
          </p>
          <p className="mt-1 text-base font-bold text-white">
            {hub.pulse.nightBoostActive ? "🌙 Boost de Nuit ACTIF" : "☀️ Entraînement de jour"}
          </p>
          <p className="mt-0.5 text-xs text-zinc-400">
            {hub.pulse.nightBoostActive
              ? "XP bonus en vocal & écrit sur Discord"
              : `Boost de nuit de ${cfg.nightBoostStartHour}h à ${cfg.nightBoostEndHour}h (Paris)`}
          </p>
        </div>
      </section>

      {/* Liens rapides Communauté */}
      <nav className="flex flex-wrap gap-2" aria-label="Raccourcis communauté">
        {[
          { href: "#quests", label: "Quêtes du jour" },
          { href: "#dragon-balls", label: "Chasse aux 7 Dragon Balls" },
          { href: "#gallery", label: "Galerie des Cartes" },
          { href: "#races", label: "Guerre des Races" },
          { href: "#fusions", label: "Mur des Fusions" },
          { href: "/leaderboard?period=month", label: "Top Saisonnier" },
          { href: "/shop", label: "Boutique & Cadeaux" },
          { href: "/tierlists", label: "Tier Lists" },
        ].map((lnk) => (
          <Link
            key={lnk.href}
            href={lnk.href}
            className="rounded-full border border-white/15 bg-black/40 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-dbz-orange hover:text-dbz-orange"
          >
            {lnk.label}
          </Link>
        ))}
      </nav>

      {/* 2. Quêtes Quotidiennes + Chasse aux 7 Dragon Balls (2 colonnes) */}
      {(features.questsEnabled || features.dragonBallsEnabled) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Quêtes quotidiennes */}
          {features.questsEnabled && (
            <section id="quests" className="rounded-2xl border border-amber-500/25 bg-dbz-card p-5">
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
                    className="rounded-lg bg-dbz-orange px-3 py-1.5 text-xs font-bold text-black hover:bg-amber-400"
                  >
                    Connexion Discord
                  </Link>
                )}
              </div>

              <p className="mt-2 text-xs text-zinc-400">
                Les Zéni et l&apos;XP gagnés ici sont crédités instantanément sur ton profil du site
                et sur le bot Discord.
              </p>

              <div className="mt-4 space-y-2.5">
                {(
                  member?.quests ?? [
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
                      description:
                        "Consulte une fiche du Wiki canon (techniques, personnages, databooks).",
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
                  ]
                ).map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{q.title}</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-zinc-300">
                          {q.platform === "discord" ? "Discord" : "Site"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">{q.description}</p>
                      <p className="mt-1 text-[11px] font-semibold text-amber-300">
                        +{q.rewardZeni} Ƶ · +{q.rewardXp} XP
                      </p>
                    </div>
                    <div>
                      {!member ? (
                        <Link
                          href="/signin"
                          className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:border-amber-400"
                        >
                          Se connecter
                        </Link>
                      ) : q.claimed ? (
                        <span className="inline-block rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
                          ✓ Réclamé
                        </span>
                      ) : q.completed ? (
                        <button
                          type="button"
                          disabled={busyKey === `quest:${q.id}`}
                          onClick={() => void handleClaimQuest(q.id)}
                          className="rounded-lg bg-dbz-orange px-3.5 py-1.5 text-xs font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
                        >
                          {busyKey === `quest:${q.id}` ? "…" : "Réclamer"}
                        </button>
                      ) : q.id === "explore_wiki" ? (
                        <Link
                          href={q.actionHref}
                          onClick={() => void handleTrackWikiQuest()}
                          className="inline-block rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                        >
                          {q.actionLabel}
                        </Link>
                      ) : (
                        <Link
                          href={q.actionHref}
                          className="inline-block rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-white/40"
                        >
                          {q.actionLabel}
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Paliers de série */}
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(cfg.streakMilestones.length > 0 ? cfg.streakMilestones : STREAK_MILESTONES).map(
                  (m) => {
                    const reached = (member?.streak ?? 0) >= m.days;
                    return (
                      <div
                        key={m.days}
                        className={`rounded-lg border px-2.5 py-2 text-center ${
                          reached
                            ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                            : "border-white/10 bg-black/25 text-zinc-500"
                        }`}
                      >
                        <p className="text-[11px] font-bold">{m.days} jours</p>
                        <p className="text-[10px]">+{m.bonusZeni} Ƶ</p>
                      </div>
                    );
                  },
                )}
              </div>
            </section>
          )}

          {/* Chasse aux 7 Dragon Balls */}
          {features.dragonBallsEnabled && (
            <section
              id="dragon-balls"
              className="rounded-2xl border border-orange-500/30 bg-dbz-card p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-orange-400">
                    Défi Hebdomadaire · {member?.dragonBalls.weekKey ?? "Cette semaine"}
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold text-white">Chasse aux 7 Dragon Balls</h2>
                </div>
                <span className="rounded-full border border-orange-400/40 bg-orange-500/15 px-3 py-1 text-xs font-bold text-orange-200">
                  {collectedSet.size} / 7 réunies
                </span>
              </div>

              <p className="mt-2 text-xs text-zinc-400">
                Explore les 7 zones indiquées par le Dragon Radar : clique sur la Dragon Ball qui
                apparaît en bas de page pour la ramasser, puis invoque Shenron !
              </p>

              {/* 7 Orbes */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                {[1, 2, 3, 4, 5, 6, 7].map((star) => {
                  const found = collectedSet.has(star);
                  return (
                    <div
                      key={star}
                      title={`Dragon Ball à ${star} étoile${star > 1 ? "s" : ""}`}
                      className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-xs font-black transition ${
                        found
                          ? "border-yellow-300 bg-gradient-to-br from-amber-300 via-orange-500 to-orange-700 text-red-950 shadow-[0_0_14px_rgba(245,158,11,0.55)]"
                          : "border-white/15 bg-black/50 text-zinc-600"
                      }`}
                    >
                      {star}★
                    </div>
                  );
                })}
              </div>

              {/* Indices de la semaine */}
              {member && (
                <div className="mt-4 space-y-1.5">
                  {member.dragonBalls.spots.map((spot) => {
                    const found = collectedSet.has(spot.star);
                    return (
                      <div
                        key={spot.star}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          found
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                            : "border-white/10 bg-black/30 text-zinc-300"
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
                            Trouvée
                          </span>
                        ) : (
                          <Link
                            href={spot.href}
                            className="shrink-0 rounded border border-orange-400/40 bg-orange-500/10 px-2 py-0.5 text-[11px] font-semibold text-orange-200 hover:bg-orange-500/20"
                          >
                            Chercher →
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!member && (
                <div className="mt-4 rounded-xl border border-white/10 bg-black/35 p-4 text-center text-xs text-zinc-400">
                  Connecte-toi avec Discord pour activer ton Dragon Radar et conserver tes Dragon
                  Balls.
                </div>
              )}

              {/* Invocation de Shenron */}
              {member && allSeven && !member.dragonBalls.wishedThisWeek && (
                <div className="mt-4 rounded-xl border border-emerald-400/50 bg-emerald-950/40 p-4">
                  <p className="text-sm font-bold text-emerald-300">
                    🐉 Les 7 Dragon Balls sont réunies ! Énonce ton vœu à Shenron :
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {dynamicWishes.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        disabled={busyKey === `wish:${w.id}`}
                        onClick={() => void handleWish(w.id)}
                        className="rounded-xl border border-emerald-400/40 bg-black/45 p-3 text-left transition hover:border-amber-300 hover:bg-emerald-900/40 disabled:opacity-50"
                      >
                        <p className="text-xs font-bold text-white">{w.title}</p>
                        <p className="mt-1 text-[11px] font-bold text-amber-300">
                          {w.rewardSummary}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {member && member.dragonBalls.wishedThisWeek && (
                <p className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-center text-xs font-semibold text-emerald-200">
                  🐉 Vœu exaucé cette semaine ! Les 7 Dragon Balls réapparaîtront lundi prochain.
                </p>
              )}
            </section>
          )}
        </div>
      )}

      {/* 3. Galerie des Cartes du Sanctuaire */}
      {features.galleryEnabled && (
        <section id="gallery" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                Studio Officiel 1000×360
              </p>
              <h2 className="text-2xl font-bold text-white">Galerie des Cartes des Membres</h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                ["all", "Toutes"],
                ["classic", "Classique"],
                ["cinema", "Cinéma"],
                ["scouter", "Scouter"],
                ["manga", "Manga"],
                ["carddass", "Carddass"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLayoutFilter(id!)}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                    layoutFilter === id
                      ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                      : "border-white/10 bg-black/30 text-zinc-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredGallery.map((card) => {
              const given = kiGivenSet.has(card.discordId);
              const isSelf = member?.discordId === card.discordId;
              return (
                <article
                  key={card.discordId}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-dbz-card transition hover:border-dbz-orange/50"
                >
                  <Link href={`/profile/${card.discordId}`} className="block bg-black/60">
                    <img
                      src={`/api/profile-card/${card.discordId}`}
                      alt={`Carte officielle de ${card.username}`}
                      loading="lazy"
                      className="aspect-[1000/360] w-full object-cover"
                    />
                  </Link>
                  <div className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <Link
                        href={`/profile/${card.discordId}`}
                        className="block truncate text-sm font-bold text-white hover:text-dbz-orange"
                      >
                        {card.username}
                      </Link>
                      <p className="text-[11px] text-zinc-400">
                        Rang #{card.rank} · {fmtCompact(card.xp)} Ki
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {features.profileCompareEnabled && member && !isSelf && (
                        <Link
                          href={`/profile/${card.discordId}?compare=${member.discordId}`}
                          className="rounded-lg border border-white/15 px-2 py-1 text-[11px] font-semibold text-zinc-300 hover:border-white/40 hover:text-white"
                        >
                          Comparer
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
        </section>
      )}

      {/* 4. Guerre des Races + Mur des Fusions + Fil d'activité */}
      {(features.raceWarEnabled || features.fusionWallEnabled || features.activityFeedEnabled) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Guerre des Races */}
          {features.raceWarEnabled && (
            <section id="races" className="rounded-2xl border border-white/10 bg-dbz-card p-5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                Factions du Serveur
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-white">Guerre des Races</h2>
              <div className="mt-4 space-y-3">
                {hub.races.map((r, idx) => {
                  const pct = Math.max(6, Math.round((r.totalXp / maxRaceXp) * 100));
                  return (
                    <div key={r.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">
                          {idx === 0 ? "👑 " : ""}
                          {r.label} <span className="font-normal text-zinc-400">({r.members})</span>
                        </span>
                        <span className="font-mono text-[11px] text-zinc-300">
                          {fmtCompact(r.totalXp)} Ki
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/50">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: r.color }}
                        />
                      </div>
                      {r.leaderName && r.leaderId && (
                        <p className="text-[10px] text-zinc-500">
                          Champion :{" "}
                          <Link
                            href={`/profile/${r.leaderId}`}
                            className="text-zinc-300 hover:underline"
                          >
                            {r.leaderName}
                          </Link>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Mur des Duos Fusionnés */}
          {features.fusionWallEnabled && (
            <section id="fusions" className="rounded-2xl border border-pink-500/25 bg-dbz-card p-5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-pink-400">
                Potara &amp; Métamol
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-white">Mur des Duos Fusionnés</h2>

              {hub.fusions.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-400">
                  Aucune fusion active pour le moment. Utilise <code>/fusion</code> sur Discord !
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {/* Carte Duo Fusion #1 en vedette */}
                  <Link
                    href={`/profile/${hub.fusions[0]!.userA.id}`}
                    className="block overflow-hidden rounded-xl border border-pink-400/40 bg-black/50"
                  >
                    <img
                      src={`/api/profile-card/${hub.fusions[0]!.userA.id}?mode=fusion`}
                      alt={`Fusion ${hub.fusions[0]!.userA.username} × ${hub.fusions[0]!.userB.username}`}
                      loading="lazy"
                      className="aspect-[1000/360] w-full object-cover"
                    />
                  </Link>
                  <div className="space-y-2">
                    {hub.fusions.slice(0, 6).map((f, idx) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 truncate">
                          <span className="mr-1.5 font-bold text-pink-300">#{idx + 1}</span>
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
                        <span className="shrink-0 font-mono text-[11px] text-amber-300">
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
            <section className="rounded-2xl border border-white/10 bg-dbz-card p-5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                En direct du Sanctuaire
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-white">Activité Récente</h2>
              <div className="mt-4 space-y-2.5">
                {hub.activity.length === 0 ? (
                  <p className="text-xs text-zinc-400">Aucune activité récente enregistrée.</p>
                ) : (
                  hub.activity.slice(0, 10).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start gap-2.5 rounded-lg border border-white/5 bg-black/30 p-2.5 text-xs"
                    >
                      <img
                        src={ev.actorAvatar}
                        alt={ev.actorName}
                        className="h-7 w-7 shrink-0 rounded-full border border-white/15 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-zinc-200">
                          <Link
                            href={`/profile/${ev.actorId}`}
                            className="font-bold text-white hover:text-dbz-orange"
                          >
                            {ev.actorName}
                          </Link>{" "}
                          {ev.text}
                        </p>
                        <p className="mt-0.5 text-[10px] text-zinc-500">{fmtRelative(ev.at)}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
