// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { KiComponentDiagram } from "@/components/wiki/KiComponentDiagram";
import { onTablistKeyDown } from "@/lib/tablist-keys";

type FoundationTab = "diagram" | "quotes" | "laws" | "soul-death";

interface KiQuoteSpec {
  id: string;
  ja: string;
  translationKey: string;
  sourceHref: string;
  sourceLabelKey: string;
  accentClass: string;
}

interface KiLawSpec {
  id: string;
  titleKey: string;
  bodyKey: string;
  sourceHref: string;
  sourceLabelKey: string;
  accentClass: string;
}

interface SoulDeathSpec {
  id: "duality" | "vitalLink" | "afterlifeBody" | "erasure";
  accentBorder: string;
  badgeClass: string;
  sourceHref: string;
}

const KI_QUOTES: readonly KiQuoteSpec[] = [
  {
    id: "toriyama-triad",
    ja: "闘いにおいてもっとも重要なのは、気の大きさと、そのコントロールです。「気」というものにはもちろん、元気や勇気、正気といった精神力も含まれています。肉体的な強さにはどう鍛えても限界があり、それを超えるには「気」しかないのです。",
    translationKey: "quotes.toriyamaTriadText",
    sourceHref: "/wiki/databooks/9?page=92",
    sourceLabelKey: "quotes.toriyamaTriadSource",
    accentClass: "border-l-amber-400 bg-amber-500/[0.05]",
  },
  {
    id: "chozenshu-limits",
    ja: "肉体そのものの強さには物理的な限界があるので、「気」の壁を越えるには「気」の増大が必要です。通常、気を増大させるほどコントロールが難しくなるので、気のコントロールも重要ですね。",
    translationKey: "quotes.chozenshuLimitsText",
    sourceHref: "/wiki/databooks/16?page=31",
    sourceLabelKey: "quotes.chozenshuLimitsSource",
    accentClass: "border-l-sky-400 bg-sky-500/[0.05]",
  },
  {
    id: "mutaito-origin",
    ja: "[00:13:49] 気の力じゃ。気とは人間の根源的なエネルギー… [00:14:47] 大切なのは集中力じゃ。すべての集中力を拳に懸け、一気にエネルギーを解き放つ。一点の邪念もあってはならない。",
    translationKey: "quotes.mutaitoOriginText",
    sourceHref: "/wiki/episodes/129",
    sourceLabelKey: "quotes.mutaitoOriginSource",
    accentClass: "border-l-emerald-400 bg-emerald-500/[0.05]",
  },
  {
    id: "vegeta-meditation",
    ja: "[00:29:47] あの圧倒的に強かったジレン、実は力そのものはオレたちとそれほど大きな差はない… 一瞬の攻撃をする時以外は体も精神もリラックスさせている… だからオレはまず頭の中でトレーニングしている。",
    translationKey: "quotes.vegetaMeditationText",
    sourceHref: "/wiki/movies/dragon-ball-super-super-hero",
    sourceLabelKey: "quotes.vegetaMeditationSource",
    accentClass: "border-l-purple-400 bg-purple-500/[0.05]",
  },
];

const KI_LAWS: readonly KiLawSpec[] = [
  {
    id: "amplification",
    titleKey: "laws.amplificationTitle",
    bodyKey: "laws.amplificationBody",
    sourceHref: "/wiki/databooks/6?page=74",
    sourceLabelKey: "laws.amplificationSource",
    accentClass: "border-t-orange-400 bg-orange-500/[0.04]",
  },
  {
    id: "barrier",
    titleKey: "laws.barrierTitle",
    bodyKey: "laws.barrierBody",
    sourceHref: "/wiki/techniques/barriere-bouclier",
    sourceLabelKey: "laws.barrierSource",
    accentClass: "border-t-cyan-400 bg-cyan-500/[0.04]",
  },
  {
    id: "blutz",
    titleKey: "laws.blutzTitle",
    bodyKey: "laws.blutzBody",
    sourceHref: "/wiki/techniques/power-ball",
    sourceLabelKey: "laws.blutzSource",
    accentClass: "border-t-yellow-400 bg-yellow-500/[0.04]",
  },
  {
    id: "transcendence",
    titleKey: "laws.transcendenceTitle",
    bodyKey: "laws.transcendenceBody",
    sourceHref: "/wiki/episodes/423",
    sourceLabelKey: "laws.transcendenceSource",
    accentClass: "border-t-emerald-400 bg-emerald-500/[0.04]",
  },
];

const SOUL_DEATH_ITEMS: readonly SoulDeathSpec[] = [
  {
    id: "duality",
    accentBorder: "border-t-sky-400 bg-sky-500/[0.04]",
    badgeClass: "border-sky-400/40 bg-sky-500/15 text-sky-300",
    sourceHref: "/wiki/databooks/19?page=36",
  },
  {
    id: "vitalLink",
    accentBorder: "border-t-amber-400 bg-amber-500/[0.04]",
    badgeClass: "border-amber-400/40 bg-amber-500/15 text-amber-300",
    sourceHref: "/wiki/databooks/6?page=76",
  },
  {
    id: "afterlifeBody",
    accentBorder: "border-t-purple-400 bg-purple-500/[0.04]",
    badgeClass: "border-purple-400/40 bg-purple-500/15 text-purple-300",
    sourceHref: "/wiki/databooks/9?page=58",
  },
  {
    id: "erasure",
    accentBorder: "border-t-rose-400 bg-rose-500/[0.04]",
    badgeClass: "border-rose-400/40 bg-rose-500/15 text-rose-300",
    sourceHref: "/wiki/databooks/19?page=47",
  },
];

export function KiFoundationsHub() {
  const t = useTranslations("wiki.kiEncyclopedia");
  const [active, setActive] = useState<FoundationTab>("diagram");

  return (
    <section
      id="fondements-ki"
      className="dbz-panel relative space-y-5 overflow-hidden border-t-4 border-t-amber-400 bg-gradient-to-br from-orange-950/20 via-black/60 to-sky-950/20 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1.5">
          <p className="font-scouter text-xs uppercase tracking-[0.22em] text-amber-400">
            {t("foundations.kicker")}
          </p>
          <h2 className="font-saiyan text-2xl uppercase tracking-wider text-white sm:text-3xl">
            {t("foundations.heading")}
          </h2>
          <p className="max-w-3xl text-sm leading-relaxed text-white/80">{t("foundations.lead")}</p>
        </div>

        {/* Sélecteur condensé des 4 volets */}
        <div
          role="tablist"
          aria-label={t("foundations.heading")}
          onKeyDown={onTablistKeyDown}
          className="flex flex-wrap gap-2 rounded-xl border border-white/10 bg-black/50 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={active === "diagram"}
            onClick={() => setActive("diagram")}
            className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-all sm:text-sm ${
              active === "diagram"
                ? "bg-gradient-to-r from-dbz-orange to-amber-400 text-black shadow-md shadow-orange-950/40"
                : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            {t("foundations.tabDiagram")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={active === "quotes"}
            onClick={() => setActive("quotes")}
            className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-all sm:text-sm ${
              active === "quotes"
                ? "bg-gradient-to-r from-orange-500 to-amber-500 text-black shadow-md shadow-orange-950/40"
                : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            {t("foundations.tabQuotes")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={active === "laws"}
            onClick={() => setActive("laws")}
            className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-all sm:text-sm ${
              active === "laws"
                ? "bg-gradient-to-r from-cyan-400 to-sky-500 text-black shadow-md shadow-sky-950/40"
                : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            {t("foundations.tabLaws")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={active === "soul-death"}
            onClick={() => setActive("soul-death")}
            className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-all sm:text-sm ${
              active === "soul-death"
                ? "bg-gradient-to-r from-purple-400 to-rose-400 text-black shadow-md shadow-purple-950/40"
                : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            {t("foundations.tabSoulDeath")}
          </button>
        </div>
      </div>

      {active === "diagram" && (
        <div role="tabpanel">
          <KiComponentDiagram embedded />
        </div>
      )}

      {active === "quotes" && (
        <div role="tabpanel" className="grid gap-4 md:grid-cols-2">
          {KI_QUOTES.map((q) => (
            <blockquote
              key={q.id}
              className={`flex flex-col justify-between space-y-3 rounded-xl border border-white/10 border-l-4 ${q.accentClass} p-4 sm:p-5`}
            >
              <div className="space-y-2">
                <p lang="ja" className="font-jp text-xs leading-relaxed text-white/60 sm:text-sm">
                  {q.ja}
                </p>
                <p className="text-sm leading-relaxed text-white/95 sm:text-base">
                  « {t(q.translationKey)} »
                </p>
              </div>
              <footer className="border-t border-white/10 pt-2.5">
                <Link
                  href={q.sourceHref}
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
                >
                  <span>{t(q.sourceLabelKey)}</span>
                  <span aria-hidden>-&gt;</span>
                </Link>
              </footer>
            </blockquote>
          ))}
        </div>
      )}

      {active === "laws" && (
        <div role="tabpanel" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {KI_LAWS.map((law) => (
            <div
              key={law.id}
              className={`flex flex-col justify-between space-y-3 rounded-xl border border-white/10 border-t-4 ${law.accentClass} p-4 sm:p-5`}
            >
              <div className="space-y-2">
                <h3 className="text-base font-bold text-white">{t(law.titleKey)}</h3>
                <p className="text-sm leading-relaxed text-white/80">{t(law.bodyKey)}</p>
              </div>
              <Link
                href={law.sourceHref}
                className="inline-flex items-center gap-1.5 border-t border-white/10 pt-2.5 font-mono text-xs text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
              >
                <span>{t(law.sourceLabelKey)}</span>
                <span aria-hidden>-&gt;</span>
              </Link>
            </div>
          ))}
        </div>
      )}

      {active === "soul-death" && (
        <div role="tabpanel" className="space-y-4">
          <p className="text-sm leading-relaxed text-white/85 sm:text-base">
            {t("soulAndDeath.lead")}
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {SOUL_DEATH_ITEMS.map((item) => {
              const base = `soulAndDeath.items.${item.id}`;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col justify-between space-y-3 rounded-xl border border-white/10 border-t-4 ${item.accentBorder} p-4 sm:p-5`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-wider ${item.badgeClass}`}
                      >
                        {t(`${base}.badge`)}
                      </span>
                      <span lang="ja" className="font-jp text-xs text-white/55">
                        {t(`${base}.kanji`)}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-white sm:text-lg">
                      {t(`${base}.title`)}
                    </h3>
                    <p className="text-sm leading-relaxed text-white/85">{t(`${base}.body`)}</p>
                    <blockquote className="space-y-1 rounded-lg border border-white/10 bg-black/45 p-3">
                      <p lang="ja" className="font-jp text-xs leading-relaxed text-white/60">
                        {t(`${base}.quoteJa`)}
                      </p>
                      <p className="text-xs leading-relaxed text-amber-100/90 sm:text-sm">
                        « {t(`${base}.quoteText`)} »
                      </p>
                    </blockquote>
                  </div>
                  <div className="border-t border-white/10 pt-2.5">
                    <Link
                      href={item.sourceHref}
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
                    >
                      <span>{t(`${base}.sourceLabel`)}</span>
                      <span aria-hidden>-&gt;</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
