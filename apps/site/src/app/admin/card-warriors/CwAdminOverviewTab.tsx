// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CARD_BY_ID, cardNumberInfo } from "@/lib/card-warriors/catalog";
import type { AdminStudioOverview } from "@/lib/card-warriors/db-admin-overview";
import { DOJO_DEFS } from "@/lib/card-warriors/dojos";
import {
  getActiveFlashEvent,
  type CwGameSettings,
  type FlashEventConfig,
} from "@/lib/card-warriors/game-settings";
import { applyGameSettingsRuntime } from "@/lib/card-warriors/game-settings-runtime";
import { getCurrentSeasonInfo } from "@/lib/card-warriors/packs";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import { getActiveWeeklyRule } from "@/lib/card-warriors/weekly-rules";

export type StudioJumpTab =
  | "overview"
  | "moderation"
  | "liveops"
  | "cards"
  | "baseCards"
  | "codes"
  | "players"
  | "settings"
  | "layout"
  | "aiAch"
  | "flash"
  | "audio";

interface CwAdminOverviewTabProps {
  overview: AdminStudioOverview;
  settings: CwGameSettings;
  customCardsCount: number;
  overridesCount: number;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  onSettingsChange: (next: CwGameSettings) => void;
  onFeedback: (fb: { msg: string; isError?: boolean } | null) => void;
  onJump: (tab: StudioJumpTab) => void;
}

export function CwAdminOverviewTab({
  overview,
  settings,
  customCardsCount,
  overridesCount,
  refreshing,
  onRefresh,
  onSettingsChange,
  onFeedback,
  onJump,
}: CwAdminOverviewTabProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [flashBusy, setFlashBusy] = useState(false);

  const season = getCurrentSeasonInfo();
  const weeklyRule = getActiveWeeklyRule();
  const activeFlash = getActiveFlashEvent(settings);
  const hasWebhook = Boolean(settings.discordWebhookUrl?.trim());
  const audioRev = settings.audio.revision ?? 0;

  const applyFlashPreset = async (nextFlash: FlashEventConfig) => {
    setFlashBusy(true);
    onFeedback(null);
    try {
      const res = await fetch("/api/admin/card-warriors/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settings: { ...settings, flashEvent: nextFlash } }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: CwGameSettings;
        error?: string;
      };
      if (!data.ok || !data.settings) {
        onFeedback({ msg: t("adminOverview.flashErrToast"), isError: true });
        return;
      }
      applyGameSettingsRuntime(data.settings);
      onSettingsChange(data.settings);
      onFeedback({
        msg: nextFlash.enabled
          ? t("adminOverview.flashEnabledToast", { label: nextFlash.label || "" })
          : t("adminOverview.flashDisabledToast"),
      });
    } catch {
      onFeedback({ msg: t("adminOverview.flashErrToast"), isError: true });
    } finally {
      setFlashBusy(false);
    }
  };

  const kpis: {
    id: string;
    label: string;
    value: string;
    sub: string;
    accent: string;
    jump: StudioJumpTab;
  }[] = [
    {
      id: "players",
      label: t("adminOverview.kpiPlayers"),
      value: overview.totalProfiles.toLocaleString(locale),
      sub: t("adminOverview.kpiPlayersSub", {
        active: overview.active7dProfiles.toLocaleString(locale),
      }),
      accent: "border-sky-500/40 bg-sky-500/10",
      jump: "players",
    },
    {
      id: "packs",
      label: t("adminOverview.kpiPacks"),
      value: overview.packsOpenedTotal.toLocaleString(locale),
      sub: t("adminOverview.kpiPacksSub", {
        recent: overview.packsOpened24h.toLocaleString(locale),
      }),
      accent: "border-amber-500/40 bg-amber-500/10",
      jump: "settings",
    },
    {
      id: "cards",
      label: t("adminOverview.kpiCards"),
      value: overview.totalCardsOwned.toLocaleString(locale),
      sub: t("adminOverview.kpiCardsSub", {
        foils: overview.foilHoldersCount.toLocaleString(locale),
      }),
      accent: "border-purple-500/40 bg-purple-500/10",
      jump: "cards",
    },
    {
      id: "matches",
      label: t("adminOverview.kpiMatches"),
      value: overview.totalWins.toLocaleString(locale),
      sub: t("adminOverview.kpiMatchesSub", {
        rooms: overview.openRooms.toLocaleString(locale),
      }),
      accent: "border-emerald-500/40 bg-emerald-500/10",
      jump: "aiAch",
    },
    {
      id: "market",
      label: t("adminOverview.kpiMarket"),
      value: overview.activeMarketListings.toLocaleString(locale),
      sub: t("adminOverview.kpiMarketSub", {
        trades: overview.pendingTrades.toLocaleString(locale),
      }),
      accent: "border-rose-500/40 bg-rose-500/10",
      jump: "settings",
    },
    {
      id: "codes",
      label: t("adminOverview.kpiCodes"),
      value: overview.activePromoCodes.toLocaleString(locale),
      sub: t("adminOverview.kpiCodesSub", {
        uses: overview.totalPromoRedemptions.toLocaleString(locale),
      }),
      accent: "border-lime-500/40 bg-lime-500/10",
      jump: "codes",
    },
  ];

  const quickActions: { id: StudioJumpTab; title: string; desc: string }[] = [
    {
      id: "cards",
      title: t("adminOverview.qaCardsTitle"),
      desc: t("adminOverview.qaCardsDesc", { count: customCardsCount }),
    },
    {
      id: "baseCards",
      title: t("adminOverview.qaBaseTitle"),
      desc: t("adminOverview.qaBaseDesc", { count: overridesCount }),
    },
    {
      id: "codes",
      title: t("adminOverview.qaCodesTitle"),
      desc: t("adminOverview.qaCodesDesc", { count: overview.activePromoCodes }),
    },
    {
      id: "players",
      title: t("adminOverview.qaPlayersTitle"),
      desc: t("adminOverview.qaPlayersDesc"),
    },
    {
      id: "flash",
      title: t("adminOverview.qaFlashTitle"),
      desc: activeFlash
        ? t("adminOverview.flashOnBadge", {
            label: activeFlash.label || t("adminOverview.flashDefaultLabel"),
          })
        : t("adminOverview.qaFlashDesc"),
    },
    {
      id: "aiAch",
      title: t("adminOverview.qaAiAchTitle"),
      desc: t("adminOverview.qaAiAchDesc", {
        ai: overview.aiPhotosCount,
        ach: overview.achIconsCount,
      }),
    },
    {
      id: "layout",
      title: t("adminOverview.qaLayoutTitle"),
      desc: t("adminOverview.qaLayoutDesc"),
    },
    {
      id: "audio",
      title: t("adminOverview.qaAudioTitle"),
      desc: t("adminOverview.qaAudioDesc", { rev: audioRev }),
    },
  ];

  const maxDojoPts = Math.max(1, ...overview.dojos.rankings.map((r) => r.points));
  const maxDailyVal = Math.max(1, ...overview.dailyActivity.flatMap((d) => [d.packs, d.matches]));
  const flashExpired = Boolean(
    settings.flashEvent?.enabled &&
    settings.flashEvent?.endsAt &&
    Date.parse(settings.flashEvent.endsAt) <= Date.now(),
  );

  return (
    <div className="space-y-5">
      {(overview.openReportsCount > 0 || flashExpired) && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/10 px-4 py-3 text-xs font-bold text-rose-600 dark:text-rose-200">
          {overview.openReportsCount > 0 && (
            <button
              type="button"
              onClick={() => onJump("moderation")}
              className="rounded-lg bg-rose-500/20 px-2.5 py-1 font-black hover:bg-rose-500/30"
            >
              {t("adminOverview.alertOpenReports", { count: overview.openReportsCount })}
            </button>
          )}
          {flashExpired && (
            <button
              type="button"
              onClick={() => onJump("flash")}
              className="rounded-lg bg-amber-500/20 px-2.5 py-1 font-black text-amber-600 hover:bg-amber-500/30 dark:text-amber-300"
            >
              {t("adminOverview.alertFlashExpired")}
            </button>
          )}
        </div>
      )}

      {/* Live Status Strip */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-black text-primary">
              {t("adminOverview.seasonBadge", { season: season.seasonNumber })}
            </span>
            <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-bold text-sky-600 dark:text-sky-300">
              {t(`weeklyRules.${weeklyRule.rule.id}.badge`)}
            </span>
            <button
              type="button"
              onClick={() => onJump("flash")}
              className={`rounded-full border px-3 py-1 text-xs font-black transition ${
                activeFlash
                  ? "border-amber-500/60 bg-amber-500/20 text-amber-600 dark:text-amber-300"
                  : "border-border bg-muted/50 text-muted-foreground hover:bg-muted"
              }`}
            >
              {activeFlash
                ? t("adminOverview.flashOnBadge", {
                    label: activeFlash.label || t("adminOverview.flashDefaultLabel"),
                  })
                : t("adminOverview.flashOffBadge")}
            </button>
            <button
              type="button"
              onClick={() => onJump("audio")}
              className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-bold text-foreground hover:bg-muted"
            >
              {t("adminOverview.audioRevBadge", { rev: audioRev })}
            </button>
            <button
              type="button"
              onClick={() => onJump("flash")}
              className={`rounded-full border px-3 py-1 text-xs font-bold ${
                hasWebhook
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                  : "border-border bg-muted/50 text-muted-foreground"
              }`}
            >
              {hasWebhook ? t("adminOverview.webhookOnBadge") : t("adminOverview.webhookOffBadge")}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-muted-foreground">
              {t("adminOverview.updatedAtLabel", {
                time: new Date(overview.generatedAt).toLocaleTimeString(locale, {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              })}
            </span>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void onRefresh()}
              className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted disabled:opacity-50"
            >
              {refreshing ? t("loading") : t("adminOverview.refreshBtn")}
            </button>
            <Link
              href="/card-warriors"
              target="_blank"
              className="rounded-xl bg-primary px-3.5 py-1.5 text-xs font-black text-primary-foreground hover:opacity-90"
            >
              {t("adminOverview.openGameBtn")}
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => onJump(k.jump)}
            className={`rounded-2xl border p-4 text-left transition hover:scale-[1.01] ${k.accent}`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {k.label}
            </div>
            <div className="mt-1 text-3xl font-black text-foreground">{k.value}</div>
            <div className="mt-1 text-xs font-bold text-muted-foreground">{k.sub}</div>
          </button>
        ))}
      </section>

      {/* Inline Flash Event Quick Controls + Economy Health */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-amber-500/35 bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-foreground">
                {t("adminOverview.flashControlTitle")}
              </h2>
              <p className="text-xs text-muted-foreground">{t("adminOverview.flashControlDesc")}</p>
            </div>
            <button
              type="button"
              onClick={() => onJump("flash")}
              className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
            >
              {t("adminOverview.flashCustomizeBtn")}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              disabled={flashBusy}
              onClick={() =>
                void applyFlashPreset({
                  enabled: true,
                  label: t("adminOverview.presetZeniLabel"),
                  zeniMultiplier: 2,
                  passXpMultiplier: 1,
                  packDiscountPercent: 0,
                  endsAt: new Date(Date.now() + 2 * 3_600_000).toISOString(),
                })
              }
              className="rounded-xl border border-amber-500/45 bg-amber-500/10 px-2.5 py-2 text-xs font-black text-amber-600 transition hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
            >
              {t("adminOverview.presetZeniBtn")}
            </button>
            <button
              type="button"
              disabled={flashBusy}
              onClick={() =>
                void applyFlashPreset({
                  enabled: true,
                  label: t("adminOverview.presetXpLabel"),
                  zeniMultiplier: 1,
                  passXpMultiplier: 2,
                  packDiscountPercent: 0,
                  endsAt: new Date(Date.now() + 4 * 3_600_000).toISOString(),
                })
              }
              className="rounded-xl border border-sky-500/45 bg-sky-500/10 px-2.5 py-2 text-xs font-black text-sky-600 transition hover:bg-sky-500/20 disabled:opacity-50 dark:text-sky-300"
            >
              {t("adminOverview.presetXpBtn")}
            </button>
            <button
              type="button"
              disabled={flashBusy}
              onClick={() =>
                void applyFlashPreset({
                  enabled: true,
                  label: t("adminOverview.presetPromoLabel"),
                  zeniMultiplier: 1,
                  passXpMultiplier: 1,
                  packDiscountPercent: 20,
                  endsAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
                })
              }
              className="rounded-xl border border-emerald-500/45 bg-emerald-500/10 px-2.5 py-2 text-xs font-black text-emerald-600 transition hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
            >
              {t("adminOverview.presetPromoBtn")}
            </button>
            <button
              type="button"
              disabled={flashBusy || !activeFlash}
              onClick={() =>
                void applyFlashPreset({
                  enabled: false,
                  label: "",
                  zeniMultiplier: 1,
                  passXpMultiplier: 1,
                  packDiscountPercent: 0,
                  endsAt: null,
                })
              }
              className="rounded-xl border border-destructive/45 bg-destructive/10 px-2.5 py-2 text-xs font-black text-destructive transition hover:bg-destructive/20 disabled:opacity-40"
            >
              {t("adminOverview.presetStopBtn")}
            </button>
          </div>
          {activeFlash && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-foreground">
              {t("adminOverview.flashActiveDetail", {
                label: activeFlash.label || t("adminOverview.flashDefaultLabel"),
                zeni: activeFlash.zeniMultiplier,
                xp: activeFlash.passXpMultiplier,
                discount: activeFlash.packDiscountPercent,
              })}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-black text-foreground">
            {t("adminOverview.economyTitle")}
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-background p-3">
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                {t("adminOverview.econShards")}
              </div>
              <div className="mt-1 text-xl font-black text-sky-500">
                {overview.economy.totalKiShards.toLocaleString(locale)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background p-3">
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                {t("adminOverview.econDecks")}
              </div>
              <div className="mt-1 text-xl font-black text-purple-500">
                {overview.economy.totalDecks.toLocaleString(locale)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background p-3">
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                {t("adminOverview.econMarketActive")}
              </div>
              <div className="mt-1 text-xl font-black text-amber-500">
                {t("zeniAmount", {
                  amount: overview.economy.totalMarketVolumeZeni.toLocaleString(locale),
                })}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background p-3">
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                {t("adminOverview.econSalesTotal")}
              </div>
              <div className="mt-1 text-xl font-black text-emerald-500">
                {t("zeniAmount", {
                  amount: overview.economy.totalSalesVolumeZeni.toLocaleString(locale),
                })}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background p-3">
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                {t("adminOverview.econFlow7d")}
              </div>
              <div className="mt-1 text-xs font-black">
                <span className="text-emerald-500">
                  {`+${overview.economy.zeniInflow7d.toLocaleString(locale)}`}
                </span>
                <span className="mx-1.5 text-muted-foreground">/</span>
                <span className="text-rose-500">
                  {`-${overview.economy.zeniOutflow7d.toLocaleString(locale)}`}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background p-3">
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                {t("adminOverview.econNewPlayers7d")}
              </div>
              <div className="mt-1 text-xl font-black text-lime-500">
                {`+${overview.newPlayers7d.toLocaleString(locale)}`}
              </div>
            </div>
          </div>
        </section>
      </div>

      {overview.metaCards.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-black text-foreground">{t("adminOverview.metaTitle")}</h2>
          <div className="flex flex-wrap gap-2">
            {overview.metaCards.map((mc) => {
              const card = CARD_BY_ID.get(mc.cardId);
              return (
                <button
                  key={mc.cardId}
                  type="button"
                  onClick={() => onJump("baseCards")}
                  className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:border-primary/60"
                >
                  <span>{card ? translateCardName(card.name, locale) : `#${mc.cardId}`}</span>
                  <span className="ml-2 font-black text-primary">
                    {t("adminOverview.metaDeckCount", { count: mc.deckCount })}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 7-Day Activity Chart + Quick Actions */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-foreground">
                {t("adminOverview.chartTitle")}
              </h2>
              <p className="text-xs text-muted-foreground">{t("adminOverview.chartDesc")}</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="flex items-center gap-1.5 text-amber-500">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                {t("adminOverview.chartLegendPacks")}
              </span>
              <span className="flex items-center gap-1.5 text-sky-500">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
                {t("adminOverview.chartLegendMatches")}
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 420 150"
              className="h-40 w-full min-w-[320px]"
              role="img"
              aria-label={t("adminOverview.chartTitle")}
            >
              {[0, 0.5, 1].map((frac) => {
                const y = 120 - frac * 100;
                return (
                  <line
                    key={frac}
                    x1="12"
                    x2="408"
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity="0.12"
                    strokeDasharray="4 4"
                  />
                );
              })}
              {overview.dailyActivity.map((pt, i) => {
                const slotX = 20 + i * 56;
                const pH = Math.max(
                  pt.packs > 0 ? 4 : 1,
                  Math.round((pt.packs / maxDailyVal) * 100),
                );
                const mH = Math.max(
                  pt.matches > 0 ? 4 : 1,
                  Math.round((pt.matches / maxDailyVal) * 100),
                );
                const label = pt.day.slice(5);
                return (
                  <g key={pt.day}>
                    <rect x={slotX} y={120 - pH} width="18" height={pH} rx="3" fill="#fbbf24">
                      <title>{`${pt.day}: ${pt.packs}`}</title>
                    </rect>
                    <rect x={slotX + 21} y={120 - mH} width="18" height={mH} rx="3" fill="#38bdf8">
                      <title>{`${pt.day}: ${pt.matches}`}</title>
                    </rect>
                    <text
                      x={slotX + 19}
                      y="138"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="currentColor"
                      opacity="0.65"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h2 className="text-base font-black text-foreground">
              {t("adminOverview.quickActionsTitle")}
            </h2>
            <p className="text-xs text-muted-foreground">{t("adminOverview.quickActionsDesc")}</p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {quickActions.map((qa) => (
              <button
                key={qa.id}
                type="button"
                onClick={() => onJump(qa.id)}
                className="flex flex-col items-start gap-0.5 rounded-xl border border-border bg-background p-3 text-left transition hover:border-primary/60 hover:bg-muted/40"
              >
                <span className="text-xs font-black text-foreground">{qa.title}</span>
                <span className="truncate text-[10px] text-muted-foreground">{qa.desc}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* 6 Race Dojos Live Standings */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-foreground">
              {t("adminOverview.dojosTitle")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("adminOverview.dojosDesc", { week: overview.dojos.weekKey })}
            </p>
          </div>
          <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-foreground">
            {t("adminOverview.dojosCountBadge")}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {overview.dojos.rankings.map((row, idx) => {
            const def = DOJO_DEFS.find((d) => d.id === row.id)!;
            const pct =
              row.points > 0 ? Math.max(5, Math.round((row.points / maxDojoPts) * 100)) : 0;
            return (
              <div
                key={row.id}
                className="space-y-1.5 rounded-xl border border-border bg-background p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: def.color }}
                    />
                    <span className="text-xs font-black text-foreground">
                      {`#${idx + 1} ${t(`dojos.items.${row.id}`)}`}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-muted-foreground">
                    {t("dojos.membersLabel", { count: row.members })}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: def.color }}
                  />
                </div>
                <div className="text-right text-[11px] font-black text-foreground">
                  {t("dojos.pointsLabel", { pts: row.points.toLocaleString(locale) })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top 5 PvP + Top 5 Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-foreground">
              {t("adminOverview.topPvpTitle")}
            </h2>
            <button
              type="button"
              onClick={() => onJump("players")}
              className="text-[11px] font-bold text-primary hover:underline"
            >
              {t("adminOverview.managePlayersLink")}
            </button>
          </div>
          {overview.topPvp.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("adminOverview.recentEmpty")}</p>
          ) : (
            <div className="space-y-2">
              {overview.topPvp.map((pl, idx) => {
                const dojoDef = pl.raceDojoId
                  ? DOJO_DEFS.find((d) => d.id === pl.raceDojoId)
                  : undefined;
                return (
                  <div
                    key={pl.userId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-5 font-black text-amber-500">{`#${idx + 1}`}</span>
                      <span className="truncate font-bold text-foreground">{pl.username}</span>
                      {dojoDef && (
                        <span
                          className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black text-slate-950"
                          style={{ backgroundColor: dojoDef.color }}
                        >
                          {t(`dojos.items.${dojoDef.id}`)}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-right font-black">
                      <span className="text-primary">
                        {t("dojos.pointsLabel", { pts: pl.rankPoints.toLocaleString(locale) })}
                      </span>
                      <span className="ml-2 text-[10px] font-bold text-muted-foreground">
                        {t("adminOverview.pvpRecord", { wins: pl.pvpWins, losses: pl.pvpLosses })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-black text-foreground">
            {t("adminOverview.topCardsTitle")}
          </h2>
          {overview.topCards.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("adminOverview.recentEmpty")}</p>
          ) : (
            <div className="space-y-2">
              {overview.topCards.map((tc, idx) => {
                const c = CARD_BY_ID.get(tc.cardId);
                return (
                  <div
                    key={tc.cardId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-5 font-black text-purple-500">{`#${idx + 1}`}</span>
                      <span className="truncate font-bold text-foreground">
                        {c ? translateCardName(c.name, locale) : `#${tc.cardId}`}
                      </span>
                      {c && (
                        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                          {cardNumberInfo(c).label}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-right text-[11px] font-bold">
                      <span className="text-foreground">
                        {t("adminOverview.copiesCount", { count: tc.totalCopies })}
                      </span>
                      <span className="ml-2 text-muted-foreground">
                        {t("dojos.membersLabel", { count: tc.ownerCount })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Activity (3 columns) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-black text-foreground">
            {t("adminOverview.recentRoomsTitle")}
          </h2>
          {overview.recentRooms.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("adminOverview.recentEmpty")}</p>
          ) : (
            <div className="space-y-2">
              {overview.recentRooms.map((r) => (
                <div
                  key={r.code}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-mono font-black text-primary">{r.code}</span>
                    <span className="ml-2 font-bold text-foreground">
                      {r.guestName ? `${r.hostName} vs ${r.guestName}` : r.hostName}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-black text-foreground">
            {t("adminOverview.recentSalesTitle")}
          </h2>
          {overview.recentSales.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("adminOverview.recentEmpty")}</p>
          ) : (
            <div className="space-y-2">
              {overview.recentSales.map((s) => {
                const c = s.cardId ? CARD_BY_ID.get(s.cardId) : undefined;
                const label = c
                  ? translateCardName(c.name, locale)
                  : s.packId
                    ? t(`packs.${s.packId}.name`)
                    : s.itemKind;
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-bold text-foreground">{label}</span>
                      <span className="ml-2 text-muted-foreground">{s.sellerName}</span>
                    </div>
                    <span className="shrink-0 font-black text-amber-500">
                      {t("zeniAmount", { amount: s.priceZeni.toLocaleString(locale) })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-black text-foreground">
            {t("adminOverview.recentRedemptionsTitle")}
          </h2>
          {overview.recentRedemptions.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("adminOverview.recentEmpty")}</p>
          ) : (
            <div className="space-y-2">
              {overview.recentRedemptions.map((red, idx) => (
                <div
                  key={`${red.codeId}-${red.redeemedAt}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                >
                  <span className="truncate font-bold text-foreground">{red.username}</span>
                  <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-500">
                    {red.codeId.slice(0, 12)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
