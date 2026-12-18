// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Flamme, Scouter } from "@aphrody/shenron-ui/icones";
import { KiFoundationsHub } from "@/components/wiki/KiFoundationsHub";
import { EnergyFormsExplorer } from "@/components/wiki/EnergyFormsExplorer";
import { PowerLevelsTable } from "@/components/wiki/PowerLevelsTable";
import type { PowerLevel } from "@/lib/db-universe";
import { onTablistKeyDown } from "@/lib/tablist-keys";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

type ViewTab = "ki" | "units";

export function PowerLevelsHubClient({
  powers,
  access,
  initialTab = "ki",
}: {
  powers: PowerLevel[];
  access: AccessSnapshot | null;
  initialTab?: ViewTab;
}) {
  const t = useTranslations("wiki.kiEncyclopedia");
  const tp = useTranslations("wikiPower.table");
  const format = useFormatter();
  const [activeTab, setActiveTab] = useState<ViewTab>(initialTab);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "units" || window.location.hash === "#units") {
      setActiveTab("units");
    }
  }, []);

  const summary = useMemo(() => {
    let canon = 0;
    const sources = new Set<string>();
    for (const p of powers) {
      if (p.canon) canon++;
      if (p.source_kind) sources.add(p.source_kind);
    }
    return {
      total: powers.length,
      canon,
      derived: Math.max(0, powers.length - canon),
      sources: sources.size,
    };
  }, [powers]);

  const switchTab = (tab: ViewTab) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    if (tab === "units") {
      url.searchParams.set("tab", "units");
    } else {
      url.searchParams.delete("tab");
    }
    window.history.replaceState(null, "", url.toString());
  };

  return (
    <div className="min-w-0 space-y-8">
      {/* Primary hub switcher */}
      <div
        role="tablist"
        aria-label={t("tabs.ariaLabel")}
        onKeyDown={onTablistKeyDown}
        className="grid min-w-0 gap-3 rounded-2xl border border-white/12 bg-zinc-950/90 p-2 shadow-lg shadow-black/50 sm:grid-cols-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ki"}
          onClick={() => switchTab("ki")}
          className={`group relative flex min-h-16 min-w-0 items-start gap-3.5 overflow-hidden rounded-xl border px-4 py-3.5 text-left transition-all sm:px-5 ${
            activeTab === "ki"
              ? "border-dbz-orange/80 bg-gradient-to-br from-dbz-orange/22 via-amber-500/10 to-transparent text-white shadow-md shadow-orange-950/40"
              : "border-white/8 bg-white/[0.02] text-white/70 hover:border-white/20 hover:bg-white/[0.05] hover:text-white"
          }`}
        >
          <span
            aria-hidden
            className={`mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              activeTab === "ki"
                ? "border-dbz-orange/60 bg-dbz-orange/20 text-amber-300"
                : "border-white/10 bg-black/40 text-white/55 group-hover:text-white/85"
            }`}
          >
            <Flamme size={18} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-saiyan text-sm font-extrabold uppercase tracking-wider sm:text-base">
                {t("tabs.kiLabel")}
              </span>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-wider ${
                  activeTab === "ki"
                    ? "bg-gradient-to-r from-dbz-orange to-amber-400 text-black"
                    : "border border-white/10 bg-white/5 text-white/60"
                }`}
              >
                {t("tabs.kiBadge")}
              </span>
            </span>
            <span className="text-xs leading-snug text-white/70">{t("tabs.kiSub")}</span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "units"}
          onClick={() => switchTab("units")}
          className={`group relative flex min-h-16 min-w-0 items-start gap-3.5 overflow-hidden rounded-xl border px-4 py-3.5 text-left transition-all sm:px-5 ${
            activeTab === "units"
              ? "border-emerald-400/80 bg-gradient-to-br from-emerald-500/20 via-emerald-950/35 to-amber-500/10 text-white shadow-md shadow-emerald-950/40"
              : "border-white/8 bg-white/[0.02] text-white/70 hover:border-white/20 hover:bg-white/[0.05] hover:text-white"
          }`}
        >
          <span
            aria-hidden
            className={`mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              activeTab === "units"
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300"
                : "border-white/10 bg-black/40 text-white/55 group-hover:text-white/85"
            }`}
          >
            <Scouter size={18} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-saiyan text-sm font-extrabold uppercase tracking-wider sm:text-base">
                {t("tabs.unitsLabel")}
              </span>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-wider ${
                  activeTab === "units"
                    ? "bg-gradient-to-r from-emerald-400 to-amber-300 text-black"
                    : "border border-white/10 bg-white/5 text-white/60"
                }`}
              >
                {t("tabs.unitsBadge")}
              </span>
            </span>
            <span className="text-xs leading-snug text-white/70">
              {t("tabs.unitsSub", { count: powers.length })}
            </span>
          </span>
        </button>
      </div>

      {activeTab === "ki" ? (
        <div role="tabpanel" className="min-w-0 space-y-8">
          <KiFoundationsHub />
          <EnergyFormsExplorer access={access} />
        </div>
      ) : (
        <div role="tabpanel" className="min-w-0 space-y-7">
          {/* Unified Scouter HUD header + corpus telemetry + Toriyama methodology */}
          <section className="relative overflow-hidden rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-emerald-950/35 via-zinc-950/95 to-amber-950/20 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.45)] sm:p-7">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-emerald-400 via-amber-400 to-dbz-orange"
            />
            <div
              aria-hidden
              className="toriyama-halftone pointer-events-none absolute inset-0 opacity-[0.07]"
            />

            <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
              <div className="min-w-0 space-y-2.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-scouter text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-300">
                  <Scouter size={14} aria-hidden />
                  <span>{t("multipliers.kicker")}</span>
                </div>
                <h2 className="font-saiyan text-2xl font-extrabold uppercase tracking-wide text-white sm:text-3xl">
                  {t("multipliers.heading")}
                </h2>
                <p className="max-w-3xl text-sm leading-relaxed text-white/80">
                  {t("multipliers.lead")}
                </p>
              </div>

              {/* Scouter telemetry counters */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2 lg:min-w-[290px]">
                <div className="rounded-xl border border-white/10 bg-black/45 px-3.5 py-2.5">
                  <div className="font-scouter text-[10px] uppercase tracking-wider text-white/55">
                    {tp("statTotalLabel")}
                  </div>
                  <div className="mt-1 font-scouter text-xl font-extrabold tabular-nums text-white">
                    {format.number(summary.total)}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.08] px-3.5 py-2.5">
                  <div className="font-scouter text-[10px] uppercase tracking-wider text-emerald-300/80">
                    {tp("statCanonLabel")}
                  </div>
                  <div className="mt-1 font-scouter text-xl font-extrabold tabular-nums text-emerald-300">
                    {format.number(summary.canon)}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3.5 py-2.5">
                  <div className="font-scouter text-[10px] uppercase tracking-wider text-amber-300/80">
                    {tp("statDerivedLabel")}
                  </div>
                  <div className="mt-1 font-scouter text-xl font-extrabold tabular-nums text-amber-300">
                    {format.number(summary.derived)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/45 px-3.5 py-2.5">
                  <div className="font-scouter text-[10px] uppercase tracking-wider text-white/55">
                    {tp("statSourcesLabel")}
                  </div>
                  <div className="mt-1 font-scouter text-xl font-extrabold tabular-nums text-white/90">
                    {format.number(summary.sources)}
                  </div>
                </div>
              </div>
            </div>

            <div className="relative mt-5 rounded-xl border border-amber-400/20 border-l-4 border-l-amber-400 bg-black/45 px-4 py-3.5 text-xs leading-relaxed text-amber-100/85 sm:text-sm">
              <strong className="font-semibold text-amber-300">{t("page.doctrineTitle")}</strong>{" "}
              {t("page.doctrineBody")}
            </div>
          </section>

          <PowerLevelsTable powers={powers} access={access} />
        </div>
      )}
    </div>
  );
}
