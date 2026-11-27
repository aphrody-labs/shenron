// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export interface EnergyTypeSpec {
  id: string;
  kanji: string;
  accentClass: string;
  badgeClass: string;
  dotClass: string;
  links: Array<{ href: string; labelKey: string }>;
}

const ENERGY_TYPES: readonly EnergyTypeSpec[] = [
  {
    id: "mortal-ki",
    kanji: "気・気功",
    accentClass: "border-l-amber-400",
    badgeClass: "border-amber-400/40 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400",
    links: [
      { href: "/wiki/databooks/9?page=92", labelKey: "source1" },
      { href: "/wiki/databooks/6?page=74", labelKey: "source2" },
      { href: "/wiki/episodes/129", labelKey: "source3" },
    ],
  },
  {
    id: "cosmic-genki",
    kanji: "元気玉",
    accentClass: "border-l-sky-400",
    badgeClass: "border-sky-400/40 bg-sky-500/15 text-sky-300",
    dotClass: "bg-sky-400",
    links: [
      { href: "/wiki/manga/20515", labelKey: "source1" },
      { href: "/wiki/databooks/4?page=135", labelKey: "source2" },
      { href: "/wiki/techniques/genkidama", labelKey: "source3" },
    ],
  },
  {
    id: "spirit-control",
    kanji: "スピリット",
    accentClass: "border-l-purple-400",
    badgeClass: "border-purple-400/40 bg-purple-500/15 text-purple-300",
    dotClass: "bg-purple-400",
    links: [
      { href: "/wiki/manga/1366", labelKey: "source1" },
      { href: "/wiki/locations/planete-yardrat", labelKey: "source2" },
      { href: "/wiki/techniques/teleportation", labelKey: "source3" },
    ],
  },
  {
    id: "infinite-energy",
    kanji: "永久エネルギー炉",
    accentClass: "border-l-emerald-400",
    badgeClass: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
    links: [
      { href: "/wiki/databooks/4?page=74", labelKey: "source2" },
      { href: "/wiki/databooks/19?page=49", labelKey: "source3" },
    ],
  },
  {
    id: "bio-energy",
    kanji: "生体エキス",
    accentClass: "border-l-lime-400",
    badgeClass: "border-lime-400/40 bg-lime-500/15 text-lime-300",
    dotClass: "bg-lime-400",
    links: [{ href: "/wiki/databooks/4?page=74", labelKey: "source2" }],
  },
  {
    id: "psychic-powers",
    kanji: "超能力",
    accentClass: "border-l-indigo-400",
    badgeClass: "border-indigo-400/40 bg-indigo-500/15 text-indigo-300",
    dotClass: "bg-indigo-400",
    links: [
      { href: "/wiki/databooks/4?page=49", labelKey: "source2" },
      { href: "/wiki/databooks/19?page=49", labelKey: "source3" },
    ],
  },
  {
    id: "blutz-waves",
    kanji: "ブルーツ波",
    accentClass: "border-l-yellow-400",
    badgeClass: "border-yellow-400/40 bg-yellow-500/15 text-yellow-300",
    dotClass: "bg-yellow-400",
    links: [
      { href: "/wiki/databooks/4?page=151", labelKey: "source2" },
      { href: "/wiki/techniques/power-ball", labelKey: "source3" },
    ],
  },
  {
    id: "kiri",
    kanji: "キリ",
    accentClass: "border-l-orange-400",
    badgeClass: "border-orange-400/40 bg-orange-500/15 text-orange-300",
    dotClass: "bg-orange-400",
    links: [{ href: "/wiki/databooks/19?page=49", labelKey: "source2" }],
  },
  {
    id: "magic",
    kanji: "魔術・魔力",
    accentClass: "border-l-fuchsia-400",
    badgeClass: "border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-300",
    dotClass: "bg-fuchsia-400",
    links: [{ href: "/wiki/episodes/545", labelKey: "source1" }],
  },
  {
    id: "god-ki",
    kanji: "神の気",
    accentClass: "border-l-cyan-400",
    badgeClass: "border-cyan-400/40 bg-cyan-500/15 text-cyan-300",
    dotClass: "bg-cyan-400",
    links: [{ href: "/wiki/databooks/19?page=49", labelKey: "source1" }],
  },
  {
    id: "hakai",
    kanji: "破壊",
    accentClass: "border-l-violet-400",
    badgeClass: "border-violet-400/40 bg-violet-500/15 text-violet-300",
    dotClass: "bg-violet-400",
    links: [{ href: "/wiki/episodes/631", labelKey: "source2" }],
  },
  {
    id: "ultra-instinct",
    kanji: "身勝手の極意",
    accentClass: "border-l-slate-200",
    badgeClass: "border-slate-300/40 bg-slate-400/15 text-slate-200",
    dotClass: "bg-slate-200",
    links: [{ href: "/wiki/episodes/631", labelKey: "source1" }],
  },
  {
    id: "jaki",
    kanji: "邪気",
    accentClass: "border-l-rose-400",
    badgeClass: "border-rose-400/40 bg-rose-500/15 text-rose-300",
    dotClass: "bg-rose-400",
    links: [{ href: "/wiki/movies/fusion-reborn", labelKey: "source1" }],
  },
  {
    id: "plus-minus",
    kanji: "プラス／マイナス",
    accentClass: "border-l-red-400",
    badgeClass: "border-red-400/40 bg-red-500/15 text-red-300",
    dotClass: "bg-red-400",
    links: [{ href: "/wiki/episodes/605", labelKey: "source1" }],
  },
];

export function EnergyFormsExplorer() {
  const t = useTranslations("wiki.kiEncyclopedia.energyExplorer");
  const [selectedId, setSelectedId] = useState<string>(ENERGY_TYPES[0].id);
  const active = ENERGY_TYPES.find((e) => e.id === selectedId) ?? ENERGY_TYPES[0];
  const baseKey = `entries.${active.id}`;

  return (
    <section id="formes-energie" className="dbz-panel space-y-6 p-6 sm:p-8">
      <div className="space-y-1.5 border-b border-white/10 pb-4">
        <p className="font-scouter text-[10px] uppercase tracking-[0.22em] text-dbz-orange">
          {t("kicker")}
        </p>
        <h3 className="font-saiyan text-2xl uppercase tracking-wider text-white sm:text-3xl">
          {t("heading")}
        </h3>
        <p className="max-w-3xl text-xs leading-relaxed text-white/70 sm:text-sm">{t("lead")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        {/* Sélecteur vertical des formes d'énergie et de magie */}
        <div
          role="listbox"
          aria-label={t("listAria")}
          className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-black/40 p-2.5"
        >
          {ENERGY_TYPES.map((item) => {
            const isSelected = item.id === active.id;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => setSelectedId(item.id)}
                className={`group flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-all ${
                  isSelected
                    ? "border-dbz-orange bg-dbz-orange/15 text-white shadow-md shadow-orange-950/30"
                    : "border-transparent bg-white/[0.02] text-white/70 hover:border-white/15 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={`size-2 shrink-0 rounded-full ${item.dotClass}`} />
                  <span className="truncate text-xs font-bold sm:text-[13px]">
                    {t(`entries.${item.id}.short`)}
                  </span>
                </span>
                <span
                  lang="ja"
                  className="shrink-0 font-jp text-[10px] text-white/45 group-hover:text-white/65"
                >
                  {item.kanji}
                </span>
              </button>
            );
          })}
        </div>

        {/* Fiche détaillée de l'énergie / magie sélectionnée */}
        <article
          className={`flex flex-col justify-between space-y-5 rounded-2xl border border-white/10 border-l-4 ${active.accentClass} bg-white/[0.025] p-5 sm:p-7`}
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${active.badgeClass}`}
                  >
                    <span className={`size-1.5 rounded-full ${active.dotClass}`} />
                    {t(`${baseKey}.era`)}
                  </span>
                  <span className="rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 font-mono text-[10px] text-white/75">
                    {t("continuityLabel")} : {t(`${baseKey}.continuity`)}
                  </span>
                </div>
                <h4 className="pt-1 font-saiyan text-2xl tracking-wide text-white sm:text-3xl">
                  {t(`${baseKey}.title`)}
                </h4>
              </div>
              <span
                lang="ja"
                className="rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 font-jp text-sm text-white/65"
              >
                {active.kanji}
              </span>
            </div>

            <div className="space-y-2">
              <h5 className="font-mono text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
                {t("mechanicsLabel")}
              </h5>
              <p className="text-sm leading-relaxed text-white/85">{t(`${baseKey}.summary`)}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-black/35 p-4">
                <h5 className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white/55">
                  {t("usersLabel")}
                </h5>
                <p className="text-xs leading-relaxed text-white/80">{t(`${baseKey}.users`)}</p>
              </div>
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4">
                <h5 className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  {t("canonCaveatLabel")}
                </h5>
                <p className="text-xs leading-relaxed text-amber-100/80">
                  {t(`${baseKey}.caveat`)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-white/10 pt-4">
            <h5 className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/55">
              {t("sourcesLabel")}
            </h5>
            <ul className="space-y-1.5">
              {[1, 2, 3].map((idx) => {
                const label = t(`${baseKey}.source${idx}`);
                const link = active.links.find((l) => l.labelKey === `source${idx}`);
                return (
                  <li key={idx} className="flex items-center gap-2 text-xs text-white/75">
                    <span className="font-mono text-[10px] text-dbz-orange">[{idx}]</span>
                    {link ? (
                      <Link
                        href={link.href}
                        className="text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
                      >
                        {label} -&gt;
                      </Link>
                    ) : (
                      <span>{label}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </article>
      </div>
    </section>
  );
}
