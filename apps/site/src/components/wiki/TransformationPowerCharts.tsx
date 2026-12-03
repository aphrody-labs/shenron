// SPDX-License-Identifier: Apache-2.0
"use client";

import { Flame, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  classifyTransformation,
  type TransformationCanonStatus,
  type TransformationFamily,
} from "@/lib/transformations-lore";
import type { TransformationCatalogueGroup } from "./TransformationsCatalogue";

export function TransformationPowerCharts({ groups }: { groups: TransformationCatalogueGroup[] }) {
  const t = useTranslations("wiki.transformations.charts");
  const originCounts: Record<TransformationCanonStatus, number> = {
    canon: 0,
    supervised: 0,
    anime_filler: 0,
    non_canon: 0,
  };
  const familyCounts: Record<TransformationFamily, number> = {
    saiyan: 0,
    divine: 0,
    size_shape: 0,
    fusion_absorption: 0,
    other: 0,
  };

  for (const g of groups) {
    const c = classifyTransformation(g.name);
    originCounts[c.canon]++;
    familyCounts[c.family]++;
  }

  const total = Math.max(1, groups.length);
  const mangaPct = Math.round((originCounts.canon / total) * 100);
  const superPct = Math.round((originCounts.supervised / total) * 100);
  const derivedPct = Math.max(0, 100 - mangaPct - superPct);

  const familyBars = [
    {
      id: "saiyan",
      label: t("familySaiyan"),
      count: familyCounts.saiyan,
      color: "bg-amber-400",
      text: "text-amber-300",
    },
    {
      id: "divine",
      label: t("familyDivine"),
      count: familyCounts.divine,
      color: "bg-cyan-400",
      text: "text-cyan-300",
    },
    {
      id: "fusion",
      label: t("familyFusion"),
      count: familyCounts.fusion_absorption + familyCounts.size_shape,
      color: "bg-emerald-400",
      text: "text-emerald-300",
    },
    {
      id: "other",
      label: t("familyOther"),
      count: familyCounts.other,
      color: "bg-purple-400",
      text: "text-purple-300",
    },
  ];

  return (
    <section
      aria-label={t("sectionLabel")}
      className="relative overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-zinc-950/95 via-black/90 to-cyan-950/20 p-5 sm:p-6 shadow-[0_0_40px_rgba(34,211,238,0.08)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5 border-b border-white/10 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {t("eyebrow", { count: groups.length })}
          </div>
          <h2 className="mt-1 font-saiyan text-2xl sm:text-3xl text-white tracking-wide">
            {t("title")}
          </h2>
        </div>
        <span className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 font-scouter text-xs font-bold text-cyan-300">
          {t("formsCount", { count: groups.length })}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Colonne gauche : Origine éditoriale */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-white/80">
            <span>{t("originTitle")}</span>
            <span className="font-scouter text-cyan-300">{t("fullySourced")}</span>
          </div>
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/10 p-0.5 gap-0.5">
            <div
              className="h-full rounded-l-full bg-gradient-to-r from-amber-500 to-amber-300"
              style={{ width: `${mangaPct}%` }}
              title={t("mangaTitle", { count: originCounts.canon })}
            />
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-sky-400"
              style={{ width: `${superPct}%` }}
              title={t("superTitle", { count: originCounts.supervised })}
            />
            <div
              className="h-full rounded-r-full bg-gradient-to-r from-purple-500 to-fuchsia-400"
              style={{ width: `${derivedPct}%` }}
              title={t("derivedTitle", {
                count: originCounts.non_canon + originCounts.anime_filler,
              })}
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5 pt-1 text-[11px]">
            <div className="rounded-xl border border-amber-500/20 bg-amber-950/30 px-3 py-2.5">
              <div className="text-[10px] text-amber-300/80 uppercase font-bold">
                {t("mangaShort")}
              </div>
              <div className="font-scouter text-xl font-extrabold text-amber-300">
                {originCounts.canon}
              </div>
            </div>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-950/30 px-3 py-2.5">
              <div className="text-[10px] text-cyan-300/80 uppercase font-bold">
                {t("superShort")}
              </div>
              <div className="font-scouter text-xl font-extrabold text-cyan-300">
                {originCounts.supervised}
              </div>
            </div>
            <div className="rounded-xl border border-purple-500/20 bg-purple-950/30 px-3 py-2.5">
              <div className="text-[10px] text-purple-300/80 uppercase font-bold">
                {t("derivedShort")}
              </div>
              <div className="font-scouter text-xl font-extrabold text-purple-300">
                {originCounts.non_canon + originCounts.anime_filler}
              </div>
            </div>
          </div>
        </div>

        {/* Colonne droite : Répartition par lignée */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-white/80">
            <Flame className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />
            {t("familyTitle")}
          </div>
          <div className="space-y-2.5">
            {familyBars.map((fb) => {
              const w = Math.round((fb.count / total) * 100);
              return (
                <div key={fb.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/85 font-medium">{fb.label}</span>
                    <span className={`font-scouter font-bold ${fb.text}`}>
                      {fb.count} ({w}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className={`h-full rounded-full ${fb.color}`} style={{ width: `${w}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-5 text-[11px] text-white/50 border-t border-white/10 pt-3">
        {t("footnote")}
      </p>
    </section>
  );
}
