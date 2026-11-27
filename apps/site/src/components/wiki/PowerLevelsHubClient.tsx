// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { KiFoundationsHub } from "@/components/wiki/KiFoundationsHub";
import { KiComponentDiagram } from "@/components/wiki/KiComponentDiagram";
import { EnergyFormsExplorer } from "@/components/wiki/EnergyFormsExplorer";
import { PowerLevelsTable } from "@/components/wiki/PowerLevelsTable";
import type { PowerLevel } from "@/lib/db-universe";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

type ViewTab = "ki" | "units";

export function PowerLevelsHubClient({
  powers,
  access,
}: {
  powers: PowerLevel[];
  access: AccessSnapshot | null;
}) {
  const t = useTranslations("wiki.kiEncyclopedia");
  const [activeTab, setActiveTab] = useState<ViewTab>("ki");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "units" || window.location.hash === "#units") {
      setActiveTab("units");
    }
  }, []);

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
    <div className="space-y-8">
      {/* Sélecteur principal bien visible en haut de page */}
      <div
        role="tablist"
        aria-label={t("tabs.ariaLabel")}
        className="grid gap-3 rounded-2xl border border-dbz-orange/40 bg-gradient-to-r from-orange-950/35 via-zinc-950/90 to-amber-950/35 p-2.5 shadow-lg shadow-black/50 sm:grid-cols-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ki"}
          onClick={() => switchTab("ki")}
          className={`flex min-h-16 flex-col items-start justify-center gap-1 rounded-xl border px-5 py-3.5 text-left transition-all ${
            activeTab === "ki"
              ? "border-dbz-orange bg-gradient-to-r from-dbz-orange/30 via-amber-500/15 to-transparent text-white shadow-md shadow-orange-950/40"
              : "border-white/10 bg-white/[0.02] text-white/70 hover:border-white/25 hover:bg-white/[0.05] hover:text-white"
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-saiyan text-lg uppercase tracking-wider sm:text-xl">
              {t("tabs.kiLabel")}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                activeTab === "ki"
                  ? "bg-gradient-to-r from-dbz-orange to-amber-400 text-black"
                  : "bg-white/10 text-white/60"
              }`}
            >
              {t("tabs.kiBadge")}
            </span>
          </div>
          <span className="text-xs text-white/75">{t("tabs.kiSub")}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "units"}
          onClick={() => switchTab("units")}
          className={`flex min-h-16 flex-col items-start justify-center gap-1 rounded-xl border px-5 py-3.5 text-left transition-all ${
            activeTab === "units"
              ? "border-emerald-400 bg-gradient-to-r from-emerald-500/25 via-amber-500/15 to-transparent text-white shadow-md shadow-emerald-950/40"
              : "border-white/10 bg-white/[0.02] text-white/70 hover:border-white/25 hover:bg-white/[0.05] hover:text-white"
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-saiyan text-lg uppercase tracking-wider sm:text-xl">
              {t("tabs.unitsLabel")}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                activeTab === "units"
                  ? "bg-gradient-to-r from-emerald-400 to-amber-400 text-black"
                  : "bg-white/10 text-white/60"
              }`}
            >
              {t("tabs.unitsBadge")}
            </span>
          </div>
          <span className="text-xs text-white/75">
            {t("tabs.unitsSub", { count: powers.length })}
          </span>
        </button>
      </div>

      {activeTab === "ki" ? (
        <div role="tabpanel" className="space-y-8">
          {/* Bloc condensé en 3 volets : Citations, Lois, Âme & Mort */}
          <KiFoundationsHub />

          {/* Graphique interactif du Ki et de ses composantes */}
          <KiComponentDiagram />

          {/* Sélecteur vertical des formes d'énergie et de magie */}
          <EnergyFormsExplorer />
        </div>
      ) : (
        <div role="tabpanel" className="space-y-6">
          <div className="dbz-panel space-y-2 border-t-4 border-t-emerald-400 bg-gradient-to-r from-emerald-950/20 via-black/50 to-amber-950/20 p-5 sm:p-6">
            <p className="font-scouter text-xs uppercase tracking-[0.2em] text-emerald-400">
              {t("multipliers.kicker")}
            </p>
            <h2 className="font-saiyan text-2xl uppercase tracking-wider text-white sm:text-3xl">
              {t("multipliers.heading")}
            </h2>
            <p className="text-sm leading-relaxed text-white/80">{t("multipliers.lead")}</p>
          </div>

          <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-100/90">
            <strong>{t("page.doctrineTitle")}</strong> {t("page.doctrineBody")}
          </div>

          <PowerLevelsTable powers={powers} access={access} />
        </div>
      )}
    </div>
  );
}
