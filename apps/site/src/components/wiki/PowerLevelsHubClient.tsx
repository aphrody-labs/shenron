// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { KiComponentDiagram } from "@/components/wiki/KiComponentDiagram";
import { EnergyFormsExplorer } from "@/components/wiki/EnergyFormsExplorer";
import { KiSoulDeathSection } from "@/components/wiki/KiSoulDeathSection";
import { PowerLevelsTable } from "@/components/wiki/PowerLevelsTable";
import type { PowerLevel } from "@/lib/db-universe";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

type ViewTab = "ki" | "units";

interface KiQuoteSpec {
  id: string;
  ja: string;
  translationKey: string;
  sourceHref: string;
  sourceLabelKey: string;
}

interface KiLawSpec {
  id: string;
  titleKey: string;
  bodyKey: string;
  sourceHref: string;
  sourceLabelKey: string;
}

const KI_QUOTES: readonly KiQuoteSpec[] = [
  {
    id: "toriyama-triad",
    ja: "闘いにおいてもっとも重要なのは、気の大きさと、そのコントロールです。「気」というものにはもちろん、元気や勇気、正気といった精神力も含まれています。肉体的な強さにはどう鍛えても限界があり、それを超えるには「気」しかないのです。",
    translationKey: "quotes.toriyamaTriadText",
    sourceHref: "/wiki/databooks/9?page=92",
    sourceLabelKey: "quotes.toriyamaTriadSource",
  },
  {
    id: "chozenshu-limits",
    ja: "肉体そのものの強さには物理的な限界があるので、「気」の壁を越えるには「気」の増大が必要です。通常、気を増大させるほどコントロールが難しくなるので、気のコントロールも重要ですね。",
    translationKey: "quotes.chozenshuLimitsText",
    sourceHref: "/wiki/databooks/16?page=31",
    sourceLabelKey: "quotes.chozenshuLimitsSource",
  },
  {
    id: "mutaito-origin",
    ja: "[00:13:49] 気の力じゃ。気とは人間の根源的なエネルギー… [00:14:47] 大切なのは集中力じゃ。すべての集中力を拳に懸け、一気にエネルギーを解き放つ。一点の邪念もあってはならない。",
    translationKey: "quotes.mutaitoOriginText",
    sourceHref: "/wiki/episodes/129",
    sourceLabelKey: "quotes.mutaitoOriginSource",
  },
  {
    id: "vegeta-meditation",
    ja: "[00:29:47] あの圧倒的に強かったジレン、実は力そのものはオレたちとそれほど大きな差はない… 一瞬の攻撃をする時以外は体も精神もリラックスさせている… だからオレはまず頭の中でトレーニングしている。",
    translationKey: "quotes.vegetaMeditationText",
    sourceHref: "/wiki/movies/dragon-ball-super-super-hero",
    sourceLabelKey: "quotes.vegetaMeditationSource",
  },
];

const KI_LAWS: readonly KiLawSpec[] = [
  {
    id: "amplification",
    titleKey: "laws.amplificationTitle",
    bodyKey: "laws.amplificationBody",
    sourceHref: "/wiki/databooks/6?page=74",
    sourceLabelKey: "laws.amplificationSource",
  },
  {
    id: "barrier",
    titleKey: "laws.barrierTitle",
    bodyKey: "laws.barrierBody",
    sourceHref: "/wiki/techniques/barriere-bouclier",
    sourceLabelKey: "laws.barrierSource",
  },
  {
    id: "blutz",
    titleKey: "laws.blutzTitle",
    bodyKey: "laws.blutzBody",
    sourceHref: "/wiki/techniques/power-ball",
    sourceLabelKey: "laws.blutzSource",
  },
  {
    id: "transcendence",
    titleKey: "laws.transcendenceTitle",
    bodyKey: "laws.transcendenceBody",
    sourceHref: "/wiki/episodes/423",
    sourceLabelKey: "laws.transcendenceSource",
  },
];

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
        className="grid gap-3 rounded-2xl border border-dbz-orange/30 bg-gradient-to-r from-black/75 via-zinc-950/85 to-black/75 p-2.5 shadow-lg shadow-black/40 sm:grid-cols-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ki"}
          onClick={() => switchTab("ki")}
          className={`flex min-h-16 flex-col items-start justify-center gap-1 rounded-xl border px-5 py-3.5 text-left transition-all ${
            activeTab === "ki"
              ? "border-dbz-orange bg-gradient-to-r from-dbz-orange/25 to-amber-500/10 text-white shadow-md shadow-orange-950/40"
              : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/25 hover:bg-white/[0.05] hover:text-white"
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-saiyan text-lg uppercase tracking-wider sm:text-xl">
              {t("tabs.kiLabel")}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                activeTab === "ki" ? "bg-dbz-orange text-black" : "bg-white/10 text-white/60"
              }`}
            >
              {t("tabs.kiBadge")}
            </span>
          </div>
          <span className="text-xs text-white/65">{t("tabs.kiSub")}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "units"}
          onClick={() => switchTab("units")}
          className={`flex min-h-16 flex-col items-start justify-center gap-1 rounded-xl border px-5 py-3.5 text-left transition-all ${
            activeTab === "units"
              ? "border-amber-400 bg-gradient-to-r from-amber-500/25 to-orange-500/10 text-white shadow-md shadow-amber-950/40"
              : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/25 hover:bg-white/[0.05] hover:text-white"
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-saiyan text-lg uppercase tracking-wider sm:text-xl">
              {t("tabs.unitsLabel")}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                activeTab === "units" ? "bg-amber-400 text-black" : "bg-white/10 text-white/60"
              }`}
            >
              {t("tabs.unitsBadge")}
            </span>
          </div>
          <span className="text-xs text-white/65">
            {t("tabs.unitsSub", { count: powers.length })}
          </span>
        </button>
      </div>

      {activeTab === "ki" ? (
        <div role="tabpanel" className="space-y-8">
          {/* Graphique interactif du Ki et de ses composantes */}
          <KiComponentDiagram />

          {/* Sélecteur vertical des formes d'énergie et de magie */}
          <EnergyFormsExplorer />

          {/* Lien entre l'Âme, la Mort et le Ki */}
          <KiSoulDeathSection />

          {/* Citations verbatim & Lois énergétiques */}
          <div className="dbz-panel space-y-6 p-6 sm:p-8">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <h3 className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-dbz-orange">
                  {t("quotesHeading")}
                </h3>
                <div className="h-px flex-1 bg-gradient-to-r from-dbz-orange/35 to-transparent" />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {KI_QUOTES.map((q) => (
                  <blockquote
                    key={q.id}
                    className="flex flex-col justify-between space-y-3 rounded-xl border border-white/10 bg-black/40 p-4"
                  >
                    <div className="space-y-2">
                      <p lang="ja" className="font-jp text-xs leading-relaxed text-white/55">
                        {q.ja}
                      </p>
                      <p className="text-xs leading-relaxed text-white/90 sm:text-sm">
                        « {t(q.translationKey)} »
                      </p>
                    </div>
                    <footer className="border-t border-white/10 pt-2">
                      <Link
                        href={q.sourceHref}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
                      >
                        <span>{t(q.sourceLabelKey)}</span>
                        <span aria-hidden>-&gt;</span>
                      </Link>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-5">
              <div className="flex items-center gap-2">
                <h3 className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-dbz-orange">
                  {t("lawsHeading")}
                </h3>
                <div className="h-px flex-1 bg-gradient-to-r from-dbz-orange/35 to-transparent" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {KI_LAWS.map((law) => (
                  <div
                    key={law.id}
                    className="flex flex-col justify-between space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4"
                  >
                    <div className="space-y-1.5">
                      <h4 className="text-sm font-bold text-white">{t(law.titleKey)}</h4>
                      <p className="text-xs leading-relaxed text-white/70">{t(law.bodyKey)}</p>
                    </div>
                    <Link
                      href={law.sourceHref}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
                    >
                      <span>{t(law.sourceLabelKey)}</span>
                      <span aria-hidden>-&gt;</span>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div role="tabpanel" className="space-y-6">
          <div className="dbz-panel space-y-2 border-t-4 border-t-amber-400 p-5 sm:p-6">
            <p className="font-scouter text-[10px] uppercase tracking-[0.2em] text-amber-400">
              {t("multipliers.kicker")}
            </p>
            <h2 className="font-saiyan text-2xl uppercase tracking-wider text-white sm:text-3xl">
              {t("multipliers.heading")}
            </h2>
            <p className="text-xs leading-relaxed text-white/70 sm:text-sm">
              {t("multipliers.lead")}
            </p>
          </div>

          <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-xs leading-relaxed text-amber-200/80">
            <strong>{t("page.doctrineTitle")}</strong> {t("page.doctrineBody")}
          </div>

          <PowerLevelsTable powers={powers} access={access} />
        </div>
      )}
    </div>
  );
}
