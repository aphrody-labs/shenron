// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import Link from "next/link";
import type { CommunityConfig } from "@/lib/community";

const FEATURE_LABELS: ReadonlyArray<{
  key: keyof CommunityConfig["features"];
  label: string;
  desc: string;
}> = [
  { key: "questsEnabled", label: "Quêtes quotidiennes", desc: "Quêtes Site ↔ Discord + streak" },
  {
    key: "dragonBallsEnabled",
    label: "Chasse aux 7 Dragon Balls",
    desc: "Dragon Radar & vœu de Shenron",
  },
  { key: "galleryEnabled", label: "Galerie des cartes", desc: "Cartes 1000×360 + bouton ⚡ Ki" },
  { key: "raceWarEnabled", label: "Guerre des Races", desc: "Classement des factions du serveur" },
  {
    key: "fusionWallEnabled",
    label: "Mur des Duos Fusionnés",
    desc: "Cartes Duo Fusion & classement",
  },
  {
    key: "activityFeedEnabled",
    label: "Fil d'activité live",
    desc: "Fusions, achats et succès récents",
  },
  {
    key: "giftingEnabled",
    label: "Cadeaux boutique",
    desc: "Bouton 🎁 Offrir à un membre dans /shop",
  },
  {
    key: "profileCompareEnabled",
    label: "Comparateur de profils",
    desc: "Duel côte à côte sur /profile/[id]",
  },
];

export function AdminCommunityClient({ initialConfig }: { initialConfig: CommunityConfig }) {
  const [cfg, setCfg] = useState<CommunityConfig>(initialConfig);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/community", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: cfg }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        config?: CommunityConfig;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatus({ ok: false, text: data.error || "Erreur lors de l'enregistrement." });
        return;
      }
      if (data.config) setCfg(data.config);
      setStatus({
        ok: true,
        text: "Configuration communautaire enregistrée et active immédiatement sur dragonballfr.com !",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        config?: CommunityConfig;
      };
      if (res.ok && data.ok && data.config) {
        setCfg(data.config);
        setStatus({ ok: true, text: "Paramètres réinitialisés aux valeurs par défaut." });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            Administration · Communauté
          </p>
          <h1 className="text-2xl font-bold text-white">Pilotage du Hub Communauté</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Modifie en direct les quêtes, récompenses Zéni/XP, paliers de série, chasse aux 7 Dragon
            Balls, vœux de Shenron et modules actifs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/community"
            target="_blank"
            className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-white/40 hover:text-white"
          >
            Ouvrir /community ↗
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleReset()}
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
          >
            Réinitialiser
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-lg bg-dbz-orange px-4 py-2 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-50"
          >
            {saving ? "Enregistrement…" : "Enregistrer en direct"}
          </button>
        </div>
      </div>

      {status && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            status.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {status.text}
        </div>
      )}

      {/* 1. Général & Saison */}
      <section className="rounded-2xl border border-white/10 bg-dbz-card p-5 space-y-4">
        <h2 className="text-base font-bold text-white">1. Bandeau, Saison &amp; Boost de Nuit</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-zinc-300">
              Annonce en haut de /community (optionnel)
            </label>
            <input
              type="text"
              maxLength={280}
              value={cfg.bannerAnnouncement}
              onChange={(e) => setCfg({ ...cfg, bannerAnnouncement: e.target.value })}
              placeholder="Ex. Tournoi Tenkaichi ce samedi 21h sur Discord — double XP !"
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300">
              Nom de la saison (vide = mois/année auto)
            </label>
            <input
              type="text"
              maxLength={60}
              value={cfg.seasonLabel}
              onChange={(e) => setCfg({ ...cfg, seasonLabel: e.target.value })}
              placeholder="Ex. Saison 4 — Arc Cell"
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-zinc-300">
                Début Boost de nuit (h Paris)
              </label>
              <input
                type="number"
                min={0}
                max={23}
                value={cfg.nightBoostStartHour}
                onChange={(e) =>
                  setCfg({ ...cfg, nightBoostStartHour: Number(e.target.value) || 0 })
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs font-semibold text-zinc-300">
                Fin Boost de nuit (h Paris)
              </label>
              <input
                type="number"
                min={0}
                max={23}
                value={cfg.nightBoostEndHour}
                onChange={(e) => setCfg({ ...cfg, nightBoostEndHour: Number(e.target.value) || 0 })}
                className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Modules actifs */}
      <section className="rounded-2xl border border-white/10 bg-dbz-card p-5 space-y-3">
        <h2 className="text-base font-bold text-white">2. Modules actifs</h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_LABELS.map((f) => {
            const on = cfg.features[f.key];
            return (
              <label
                key={f.key}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                  on
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : "border-white/10 bg-black/30 opacity-70"
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      features: { ...cfg.features, [f.key]: e.target.checked },
                    })
                  }
                  className="mt-0.5 accent-amber-400"
                />
                <div>
                  <p className="text-xs font-bold text-white">{f.label}</p>
                  <p className="text-[11px] text-zinc-400">{f.desc}</p>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* 3. Quêtes Quotidiennes & Paliers Streak */}
      <section className="rounded-2xl border border-white/10 bg-dbz-card p-5 space-y-4">
        <h2 className="text-base font-bold text-white">3. Quêtes Quotidiennes &amp; Récompenses</h2>
        <div className="space-y-3">
          {cfg.quests.map((q, idx) => (
            <div
              key={q.id}
              className="grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-black/35 p-3 md:grid-cols-12"
            >
              <div className="flex items-center gap-2 md:col-span-3">
                <input
                  type="checkbox"
                  checked={q.enabled}
                  onChange={(e) => {
                    const next = [...cfg.quests];
                    next[idx] = { ...q, enabled: e.target.checked };
                    setCfg({ ...cfg, quests: next });
                  }}
                  className="accent-amber-400"
                />
                <input
                  type="text"
                  value={q.title}
                  onChange={(e) => {
                    const next = [...cfg.quests];
                    next[idx] = { ...q, title: e.target.value };
                    setCfg({ ...cfg, quests: next });
                  }}
                  className="w-full rounded border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs font-bold text-white"
                />
              </div>
              <div className="md:col-span-5">
                <input
                  type="text"
                  value={q.description}
                  onChange={(e) => {
                    const next = [...cfg.quests];
                    next[idx] = { ...q, description: e.target.value };
                    setCfg({ ...cfg, quests: next });
                  }}
                  className="w-full rounded border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-zinc-200"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] text-zinc-400">Zéni</label>
                <input
                  type="number"
                  min={0}
                  value={q.rewardZeni}
                  onChange={(e) => {
                    const next = [...cfg.quests];
                    next[idx] = { ...q, rewardZeni: Number(e.target.value) || 0 };
                    setCfg({ ...cfg, quests: next });
                  }}
                  className="w-full rounded border border-white/15 bg-black/50 px-2 py-1 text-xs text-amber-300"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] text-zinc-400">XP</label>
                <input
                  type="number"
                  min={0}
                  value={q.rewardXp}
                  onChange={(e) => {
                    const next = [...cfg.quests];
                    next[idx] = { ...q, rewardXp: Number(e.target.value) || 0 };
                    setCfg({ ...cfg, quests: next });
                  }}
                  className="w-full rounded border border-white/15 bg-black/50 px-2 py-1 text-xs text-cyan-300"
                />
              </div>
            </div>
          ))}
        </div>

        <div>
          <p className="mb-2 text-xs font-bold text-amber-300">
            Paliers de série (Streak bonus Zéni)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {cfg.streakMilestones.map((m, idx) => (
              <div
                key={idx}
                className="space-y-1.5 rounded-xl border border-white/10 bg-black/35 p-3"
              >
                <input
                  type="text"
                  value={m.label}
                  onChange={(e) => {
                    const next = [...cfg.streakMilestones];
                    next[idx] = { ...m, label: e.target.value };
                    setCfg({ ...cfg, streakMilestones: next });
                  }}
                  className="w-full rounded border border-white/15 bg-black/50 px-2 py-1 text-xs font-semibold text-white"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    value={m.days}
                    onChange={(e) => {
                      const next = [...cfg.streakMilestones];
                      next[idx] = { ...m, days: Number(e.target.value) || 1 };
                      setCfg({ ...cfg, streakMilestones: next });
                    }}
                    className="w-1/2 rounded border border-white/15 bg-black/50 px-2 py-1 text-xs text-zinc-200"
                    title="Jours"
                  />
                  <input
                    type="number"
                    min={0}
                    value={m.bonusZeni}
                    onChange={(e) => {
                      const next = [...cfg.streakMilestones];
                      next[idx] = { ...m, bonusZeni: Number(e.target.value) || 0 };
                      setCfg({ ...cfg, streakMilestones: next });
                    }}
                    className="w-1/2 rounded border border-white/15 bg-black/50 px-2 py-1 text-xs text-amber-300"
                    title="Bonus Zéni"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Chasse aux 7 Dragon Balls & Vœux de Shenron */}
      <section className="rounded-2xl border border-white/10 bg-dbz-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">
            4. Chasse aux 7 Dragon Balls &amp; Vœux de Shenron
          </h2>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-amber-200">
            <input
              type="checkbox"
              checked={cfg.dragonBalls.useCustomSpots}
              onChange={(e) =>
                setCfg({
                  ...cfg,
                  dragonBalls: { ...cfg.dragonBalls, useCustomSpots: e.target.checked },
                })
              }
              className="accent-amber-400"
            />
            Forcer des emplacements personnalisés (sinon rotation auto chaque semaine)
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs text-zinc-400">Vœu Fortune (Zéni)</label>
            <input
              type="number"
              min={0}
              value={cfg.dragonBalls.wishZeniAmount}
              onChange={(e) =>
                setCfg({
                  ...cfg,
                  dragonBalls: {
                    ...cfg.dragonBalls,
                    wishZeniAmount: Number(e.target.value) || 0,
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-amber-300"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400">Vœu Éveil (XP)</label>
            <input
              type="number"
              min={0}
              value={cfg.dragonBalls.wishXpAmount}
              onChange={(e) =>
                setCfg({
                  ...cfg,
                  dragonBalls: { ...cfg.dragonBalls, wishXpAmount: Number(e.target.value) || 0 },
                })
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-cyan-300"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400">Vœu Badge · Bonus Zéni</label>
            <input
              type="number"
              min={0}
              value={cfg.dragonBalls.wishBadgeBonusZeni}
              onChange={(e) =>
                setCfg({
                  ...cfg,
                  dragonBalls: {
                    ...cfg.dragonBalls,
                    wishBadgeBonusZeni: Number(e.target.value) || 0,
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-amber-300"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400">Clé du Badge exclusif</label>
            <input
              type="text"
              value={cfg.dragonBalls.wishBadgeKey}
              onChange={(e) =>
                setCfg({
                  ...cfg,
                  dragonBalls: { ...cfg.dragonBalls, wishBadgeKey: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs font-mono text-white"
            />
          </div>
        </div>

        {cfg.dragonBalls.useCustomSpots && (
          <div className="space-y-2 pt-2">
            {cfg.dragonBalls.customSpots.map((spot, idx) => (
              <div
                key={spot.star}
                className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-black/35 p-2.5 md:grid-cols-12"
              >
                <div className="flex items-center font-black text-amber-400 md:col-span-1">
                  {spot.star}★
                </div>
                <input
                  type="text"
                  value={spot.href}
                  onChange={(e) => {
                    const next = [...cfg.dragonBalls.customSpots];
                    next[idx] = { ...spot, href: e.target.value };
                    setCfg({ ...cfg, dragonBalls: { ...cfg.dragonBalls, customSpots: next } });
                  }}
                  placeholder="/wiki/techniques"
                  className="rounded border border-white/15 bg-black/50 px-2 py-1 text-xs font-mono text-cyan-200 md:col-span-3"
                />
                <input
                  type="text"
                  value={spot.clue}
                  onChange={(e) => {
                    const next = [...cfg.dragonBalls.customSpots];
                    next[idx] = { ...spot, clue: e.target.value };
                    setCfg({ ...cfg, dragonBalls: { ...cfg.dragonBalls, customSpots: next } });
                  }}
                  placeholder="Indice affiché sur /community"
                  className="rounded border border-white/15 bg-black/50 px-2 py-1 text-xs text-white md:col-span-8"
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
