// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

interface SoulDeathSpec {
  id: "duality" | "vitalLink" | "afterlifeBody" | "erasure";
  accentBorder: string;
  badgeClass: string;
  sourceHref: string;
}

const SOUL_DEATH_ITEMS: readonly SoulDeathSpec[] = [
  {
    id: "duality",
    accentBorder: "border-t-sky-400",
    badgeClass: "border-sky-400/40 bg-sky-500/15 text-sky-300",
    sourceHref: "/wiki/databooks/19?page=36",
  },
  {
    id: "vitalLink",
    accentBorder: "border-t-amber-400",
    badgeClass: "border-amber-400/40 bg-amber-500/15 text-amber-300",
    sourceHref: "/wiki/databooks/6?page=76",
  },
  {
    id: "afterlifeBody",
    accentBorder: "border-t-purple-400",
    badgeClass: "border-purple-400/40 bg-purple-500/15 text-purple-300",
    sourceHref: "/wiki/databooks/9?page=58",
  },
  {
    id: "erasure",
    accentBorder: "border-t-rose-400",
    badgeClass: "border-rose-400/40 bg-rose-500/15 text-rose-300",
    sourceHref: "/wiki/databooks/19?page=47",
  },
];

export function KiSoulDeathSection() {
  const t = useTranslations("wiki.kiEncyclopedia.soulAndDeath");

  return (
    <section id="ame-mort-ki" className="dbz-panel space-y-6 p-6 sm:p-8">
      <div className="space-y-2 border-b border-white/10 pb-5">
        <p className="font-scouter text-xs uppercase tracking-[0.22em] text-dbz-orange">
          {t("kicker")}
        </p>
        <h3 className="font-saiyan text-2xl uppercase tracking-wider text-white sm:text-3xl">
          {t("heading")}
        </h3>
        <p className="max-w-4xl text-sm leading-relaxed text-white/80 sm:text-base">{t("lead")}</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {SOUL_DEATH_ITEMS.map((item) => {
          const base = `items.${item.id}`;
          return (
            <article
              key={item.id}
              className={`flex flex-col justify-between space-y-4 rounded-2xl border border-white/10 border-t-4 ${item.accentBorder} bg-white/[0.03] p-5 sm:p-6`}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider ${item.badgeClass}`}
                  >
                    {t(`${base}.badge`)}
                  </span>
                  <span lang="ja" className="font-jp text-xs text-white/55">
                    {t(`${base}.kanji`)}
                  </span>
                </div>

                <h4 className="text-lg font-extrabold text-white sm:text-xl">
                  {t(`${base}.title`)}
                </h4>

                <p className="text-sm leading-relaxed text-white/85 sm:text-base">
                  {t(`${base}.body`)}
                </p>

                <blockquote className="space-y-1.5 rounded-xl border border-white/10 bg-black/45 p-4">
                  <p lang="ja" className="font-jp text-xs leading-relaxed text-white/60 sm:text-sm">
                    {t(`${base}.quoteJa`)}
                  </p>
                  <p className="text-sm leading-relaxed text-amber-100/90">
                    « {t(`${base}.quoteText`)} »
                  </p>
                </blockquote>
              </div>

              <div className="border-t border-white/10 pt-3">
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
    </section>
  );
}
