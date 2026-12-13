// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { CommunityConfig } from "@/lib/community";

const FEATURE_META: ReadonlyArray<{
  key: keyof CommunityConfig["features"];
  labelKey: string;
  descKey: string;
}> = [
  {
    key: "questsEnabled",
    labelKey: "features.questsEnabledLabel",
    descKey: "features.questsEnabledDesc",
  },
  {
    key: "dragonBallsEnabled",
    labelKey: "features.dragonBallsEnabledLabel",
    descKey: "features.dragonBallsEnabledDesc",
  },
  {
    key: "galleryEnabled",
    labelKey: "features.galleryEnabledLabel",
    descKey: "features.galleryEnabledDesc",
  },
  {
    key: "raceWarEnabled",
    labelKey: "features.raceWarEnabledLabel",
    descKey: "features.raceWarEnabledDesc",
  },
  {
    key: "fusionWallEnabled",
    labelKey: "features.fusionWallEnabledLabel",
    descKey: "features.fusionWallEnabledDesc",
  },
  {
    key: "activityFeedEnabled",
    labelKey: "features.activityFeedEnabledLabel",
    descKey: "features.activityFeedEnabledDesc",
  },
  {
    key: "giftingEnabled",
    labelKey: "features.giftingEnabledLabel",
    descKey: "features.giftingEnabledDesc",
  },
  {
    key: "profileCompareEnabled",
    labelKey: "features.profileCompareEnabledLabel",
    descKey: "features.profileCompareEnabledDesc",
  },
];

export function AdminCommunityClient({ initialConfig }: { initialConfig: CommunityConfig }) {
  const t = useTranslations("adminCommunity");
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
        setStatus({ ok: false, text: data.error || t("saveError") });
        return;
      }
      if (data.config) setCfg(data.config);
      setStatus({
        ok: true,
        text: t("saveSuccess"),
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
        setStatus({ ok: true, text: t("resetSuccess") });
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
            {t("eyebrow")}
          </p>
          <h1 className="text-2xl font-bold text-white">{t("title")}</h1>
          <p className="mt-1 text-xs text-zinc-400">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/community"
            target="_blank"
            className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-white/40 hover:text-white"
          >
            {t("openCommunity")}
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleReset()}
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
          >
            {t("reset")}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-lg bg-dbz-orange px-4 py-2 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-50"
          >
            {saving ? t("saving") : t("saveLive")}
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
        <h2 className="text-base font-bold text-white">{t("sec1Title")}</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-zinc-300">{t("bannerLabel")}</label>
            <input
              type="text"
              maxLength={280}
              value={cfg.bannerAnnouncement}
              onChange={(e) => setCfg({ ...cfg, bannerAnnouncement: e.target.value })}
              placeholder={t("bannerPlaceholder")}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300">{t("seasonLabel")}</label>
            <input
              type="text"
              maxLength={60}
              value={cfg.seasonLabel}
              onChange={(e) => setCfg({ ...cfg, seasonLabel: e.target.value })}
              placeholder={t("seasonPlaceholder")}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-zinc-300">
                {t("nightStartLabel")}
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
                {t("nightEndLabel")}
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
        <h2 className="text-base font-bold text-white">{t("sec2Title")}</h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_META.map((f) => {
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
                  <p className="text-xs font-bold text-white">{t(f.labelKey)}</p>
                  <p className="text-[11px] text-zinc-400">{t(f.descKey)}</p>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* 3. Quêtes Quotidiennes & Paliers Streak */}
      <section className="rounded-2xl border border-white/10 bg-dbz-card p-5 space-y-4">
        <h2 className="text-base font-bold text-white">{t("sec3Title")}</h2>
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
                <label className="block text-[10px] text-zinc-400">{t("zeniLabel")}</label>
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
                <label className="block text-[10px] text-zinc-400">{t("xpLabel")}</label>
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
          <p className="mb-2 text-xs font-bold text-amber-300">{t("streakTitle")}</p>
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
                    title={t("daysTitle")}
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
                    title={t("bonusZeniTitle")}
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
          <h2 className="text-base font-bold text-white">{t("sec4Title")}</h2>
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
            {t("useCustomSpots")}
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs text-zinc-400">{t("wishFortune")}</label>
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
            <label className="block text-xs text-zinc-400">{t("wishAwakening")}</label>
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
            <label className="block text-xs text-zinc-400">{t("wishBadgeBonus")}</label>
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
            <label className="block text-xs text-zinc-400">{t("wishBadgeKey")}</label>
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
                  placeholder={t("spotHrefPlaceholder")}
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
                  placeholder={t("spotCluePlaceholder")}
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
