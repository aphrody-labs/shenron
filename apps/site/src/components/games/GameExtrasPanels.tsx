// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { BoxAdviceItem } from "@/lib/game-extras";

export interface SummonUnitView {
  id: string;
  name: string;
  rarity: string;
  isTopPull: boolean;
  imageUrl?: string;
  badgeIconUrl?: string;
  rarityIconUrl?: string;
}

export function GameSummonSimulator({
  game,
  pool,
  onAddPullsToBox,
}: {
  game: "legends" | "dokkan";
  pool: SummonUnitView[];
  onAddPullsToBox: (unitIds: string[]) => void;
}) {
  const [results, setResults] = useState<SummonUnitView[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string>("");
  const [spent, setSpent] = useState(0);
  const [totalTopPulls, setTotalTopPulls] = useState(0);
  const [addedToast, setAddedToast] = useState(false);

  const currency = game === "legends" ? "Cristaux du Temps" : "Pierres du Dragon";
  const multiCost = game === "legends" ? 1000 : 50;

  const rollMulti = () => {
    if (pool.length === 0) return;
    const topUnits = pool.filter((u) => u.isTopPull);
    const midUnits = pool.filter((u) => !u.isTopPull);
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

    const pulls: SummonUnitView[] = [];
    let topHits = 0;
    for (let i = 0; i < 10; i++) {
      const r = Math.random();
      const guaranteedSlot = i === 9;
      const topRate = game === "legends" ? (guaranteedSlot ? 0.14 : 0.06) : guaranteedSlot ? 0.18 : 0.08;
      if (topUnits.length > 0 && r < topRate) {
        pulls.push(pick(topUnits));
        topHits++;
      } else if (midUnits.length > 0) {
        pulls.push(pick(midUnits));
      } else {
        pulls.push(pick(pool));
      }
    }

    setResults(pulls);
    setSpent((s) => s + multiCost);
    setTotalTopPulls((t) => t + topHits);
    setAddedToast(false);

    if (topHits >= 2) {
      setBannerMsg(
        game === "legends"
          ? "🔥 CIEL ROUGE + SHENRON + BROLY ! DOUBLE TIRAGE ULTRA / LL !"
          : "🔥 WHIS REWIND + ZENO ! DOUBLE TIRAGE LR GARANTI !",
      );
    } else if (topHits === 1) {
      setBannerMsg(
        game === "legends"
          ? "⚡ CRAQUAGE D'ÉCRAN ! Un combattant ULTRA / Legends Limited apparaît !"
          : "⚡ FUSION VEGITO BLUE ! Un LR Dokkan Fest rejoint le tirage !",
      );
    } else {
      setBannerMsg(
        game === "legends"
          ? "✨ Ciel doré · 10 capsules ouvertes (Sparking garanti sur le 10e)."
          : "✨ 5 capsules · Super Saiyan 3 ! 10 cartes invoquées.",
      );
    }
  };

  const handleAddAll = () => {
    if (results.length === 0) return;
    onAddPullsToBox(results.map((r) => r.id));
    setAddedToast(true);
  };

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl border p-5 space-y-4 ${
          game === "legends"
            ? "border-amber-400/40 bg-gradient-to-br from-amber-500/12 via-zinc-950 to-purple-500/12"
            : "border-red-400/40 bg-gradient-to-br from-red-500/12 via-zinc-950 to-amber-500/12"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              Simulateur d&apos;Invocations {game === "legends" ? "Legends" : "Dokkan"} (Multi ×10)
            </h2>
            <p className="text-xs text-zinc-300 mt-0.5">
              Teste ta chance sur tout le catalogue officiel ({pool.length} personnages) et ajoute
              tes tirages directement dans ta Box !
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={rollMulti}
              className={`min-h-11 rounded-xl px-5 text-xs font-black cursor-pointer shadow-lg ${
                game === "legends"
                  ? "bg-amber-400 text-zinc-950 hover:bg-amber-300"
                  : "bg-red-500 text-white hover:bg-red-400"
              }`}
            >
              Invoquer ×10 ({multiCost.toLocaleString("fr-FR")}{" "}
              {game === "legends" ? "CC" : "DS"}) ⚡
            </button>
            {results.length > 0 && (
              <button
                type="button"
                onClick={handleAddAll}
                className="min-h-11 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
              >
                {addedToast ? "Ajoutés à ta Box ✓" : "+ Tout ajouter à ma Box"}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-300">
          <span className="rounded-lg border border-white/10 bg-black/45 px-3 py-1.5">
            Dépensés : <strong className="text-amber-300">{spent.toLocaleString("fr-FR")}</strong>{" "}
            {currency}
          </span>
          <span className="rounded-lg border border-white/10 bg-black/45 px-3 py-1.5">
            {game === "legends" ? "ULTRA / LL obtenus" : "LR obtenus"} :{" "}
            <strong className="text-emerald-300">{totalTopPulls}</strong>
          </span>
          {bannerMsg && (
            <span className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200">
              {bannerMsg}
            </span>
          )}
        </div>

        {results.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {results.map((u, idx) => (
              <div
                key={`${u.id}-${idx}`}
                className={`game-tile rounded-xl border p-2 flex flex-col justify-between ${
                  u.isTopPull
                    ? "border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
                    : "border-white/15"
                }`}
              >
                {u.imageUrl && (
                  <div className="game-art-layer" aria-hidden="true">
                    <img
                      src={u.imageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      style={{ objectPosition: "50% 16%" }}
                    />
                    <div className="game-art-fade" />
                  </div>
                )}
                <div className="relative z-10 flex items-start justify-between">
                  {u.rarityIconUrl ? (
                    <img
                      src={u.rarityIconUrl}
                      alt={u.rarity}
                      referrerPolicy="no-referrer"
                      className="h-4 w-auto object-contain drop-shadow"
                    />
                  ) : (
                    <span className="rounded bg-black/70 px-1 text-[9px] font-black text-amber-300">
                      {u.rarity}
                    </span>
                  )}
                  {u.badgeIconUrl && (
                    <img
                      src={u.badgeIconUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-6 w-6 object-contain drop-shadow"
                    />
                  )}
                </div>
                <div className="relative z-10 mt-auto">
                  {u.isTopPull && (
                    <span className="inline-block rounded bg-amber-400 px-1.5 py-0.5 text-[8px] font-black text-zinc-950 mb-0.5">
                      ★ JACKPOT
                    </span>
                  )}
                  <div className="truncate text-[11px] font-extrabold text-white drop-shadow">
                    {u.name}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface CommunityLeader {
  discordId: string;
  displayName: string;
  ownedCount: number;
  highlightCount: number;
  teamCount: number;
}

interface CommunityTeam {
  id: string;
  authorId: string;
  authorName: string;
  name: string;
  slotIds: (string | null)[];
  supportMemoryId?: string | null;
}

export function GameCommunityPanel({
  game,
  unitLookup,
  onLoadTeam,
}: {
  game: "legends" | "dokkan";
  unitLookup: Record<string, { name: string; imageUrl?: string }>;
  onLoadTeam: (team: { name: string; slotIds: (string | null)[]; supportMemoryId?: string | null }) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<CommunityLeader[]>([]);
  const [teams, setTeams] = useState<CommunityTeam[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/games/community?game=${game}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { leaderboard?: CommunityLeader[]; teams?: CommunityTeam[] } | null) => {
        if (!active || !d) return;
        setLeaderboard(d.leaderboard ?? []);
        setTeams(d.teams ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [game]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-6 text-center text-xs text-zinc-400">
        Chargement des équipes et du classement de la communauté…
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Shared Teams Gallery */}
      <div className="rounded-2xl border border-white/12 bg-zinc-950/85 p-5 space-y-3 lg:col-span-2">
        <h2 className="text-base font-extrabold text-white">
          Galerie des Équipes de la Communauté ({teams.length})
        </h2>
        {teams.length === 0 ? (
          <p className="text-xs text-zinc-400">
            Aucune équipe publique enregistrée pour l&apos;instant — sauvegarde ta première équipe
            en étant connecté avec Discord pour apparaître ici !
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {teams.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-white/12 bg-black/50 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-white">{t.name}</div>
                    <Link
                      href={`/profile/${t.authorId}`}
                      className="text-[10px] font-semibold text-amber-300 hover:underline"
                    >
                      par {t.authorName}
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onLoadTeam({
                        name: t.name,
                        slotIds: t.slotIds,
                        supportMemoryId: t.supportMemoryId,
                      })
                    }
                    className="shrink-0 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                  >
                    Copier →
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {t.slotIds.map((sid, i) => {
                    const u = sid ? unitLookup[sid] : null;
                    return (
                      <div
                        key={i}
                        title={u?.name ?? "Vide"}
                        className="aspect-square overflow-hidden rounded-lg border border-white/15 bg-zinc-900"
                      >
                        {u?.imageUrl ? (
                          <img
                            src={u.imageUrl}
                            alt={u.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[9px] text-zinc-600">
                            —
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Box Collector Leaderboard */}
      <div className="rounded-2xl border border-white/12 bg-zinc-950/85 p-5 space-y-3">
        <h2 className="text-base font-extrabold text-white">
          Classement des Box ({leaderboard.length})
        </h2>
        {leaderboard.length === 0 ? (
          <p className="text-xs text-zinc-400">
            Ajoute des personnages à ta Box en étant connecté pour entrer dans le classement !
          </p>
        ) : (
          <div className="space-y-2">
            {leaderboard.map((m, idx) => (
              <Link
                key={m.discordId}
                href={`/profile/${m.discordId}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 hover:border-amber-400/50 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                      idx === 0
                        ? "bg-amber-400 text-zinc-950"
                        : idx === 1
                          ? "bg-zinc-300 text-zinc-950"
                          : idx === 2
                            ? "bg-orange-400 text-zinc-950"
                            : "bg-white/10 text-zinc-300"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">{m.displayName}</div>
                    <div className="text-[10px] text-zinc-400">
                      {m.highlightCount}{" "}
                      {game === "legends" ? "14★/Z7" : "100% ★"} · {m.teamCount} éq.
                    </div>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-black text-amber-300">
                  {m.ownedCount}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GameBoxAdvisorStrip({
  title,
  items,
}: {
  title: string;
  items: BoxAdviceItem[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/20 p-4 space-y-2.5">
      <h3 className="text-xs font-black uppercase tracking-wider text-emerald-300">{title}</h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it, i) => (
          <div key={i} className="rounded-xl border border-white/10 bg-black/45 p-2.5 space-y-1">
            <span className="inline-block rounded bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
              {it.tag}
            </span>
            <div className="text-xs font-bold text-white leading-snug">{it.title}</div>
            <p className="text-[10px] text-zinc-400 leading-relaxed">{it.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
