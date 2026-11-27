// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { BarChart3, Flame, Sparkles } from "lucide-react";
import {
  classifyTransformation,
  type TransformationCanonStatus,
  type TransformationFamily,
} from "@/lib/transformations-lore";
import type { TransformationCatalogueGroup } from "./TransformationsCatalogue";

interface MultiplierBar {
  label: string;
  sub: string;
  valueLabel: string;
  /** Pourcentage visuel sur l'échelle logarithmique (0..100). */
  pct: number;
  gradient: string;
  href: string;
  source: string;
}

const OFFICIAL_MULTIPLIERS: MultiplierBar[] = [
  {
    label: "Forme Rapetissée",
    sub: "Corps de Majin Buu",
    valueLabel: "÷ 100",
    pct: 12,
    gradient: "from-emerald-500 to-teal-400",
    href: "/wiki/transformations/forme-geante",
    source: "Manga T.42 Ch. 507",
  },
  {
    label: "Ōzaru (Grand Singe)",
    sub: "Ondes Blutz ≥ 17M zeno",
    valueLabel: "× 10",
    pct: 36,
    gradient: "from-orange-600 to-amber-500",
    href: "/wiki/transformations/ozaru-grand-singe",
    source: "Manga T.20 Ch. 233 · Daizenshuu 7",
  },
  {
    label: "Super Saiyan (1 & 4)",
    sub: "Dai-Ichi / Dai-Shi Dankai",
    valueLabel: "× 50",
    pct: 60,
    gradient: "from-amber-400 to-yellow-300",
    href: "/wiki/transformations/super-saiyan-1",
    source: "Daizenshuu 7 p. 83 · SEG p. 62",
  },
  {
    label: "Super Saiyan 2",
    sub: "Grade 5 · Éclairs bio-électriques",
    valueLabel: "× 100",
    pct: 76,
    gradient: "from-yellow-300 to-amber-200",
    href: "/wiki/transformations/super-saiyan-2",
    source: "SEG: Story Vol. p. 62",
  },
  {
    label: "Super Saiyan 3",
    sub: "Extraction maximale mortelle",
    valueLabel: "× 400",
    pct: 100,
    gradient: "from-amber-300 via-orange-400 to-rose-400",
    href: "/wiki/transformations/super-saiyan-3",
    source: "SEG: Story Vol. p. 62",
  },
];

export function TransformationPowerCharts({
  groups,
}: {
  groups: TransformationCatalogueGroup[];
}) {
  const canonCounts: Record<TransformationCanonStatus, number> = {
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
    canonCounts[c.canon]++;
    familyCounts[c.family]++;
  }

  const total = Math.max(1, groups.length);
  const canonPct = Math.round((canonCounts.canon / total) * 100);
  const supPct = Math.round((canonCounts.supervised / total) * 100);
  const nonCanonPct = Math.max(0, 100 - canonPct - supPct);

  const familyBars = [
    {
      label: "Lignée Saiyan",
      count: familyCounts.saiyan,
      color: "bg-amber-400",
      text: "text-amber-300",
    },
    {
      label: "Ki Divin & Suprême",
      count: familyCounts.divine,
      color: "bg-cyan-400",
      text: "text-cyan-300",
    },
    {
      label: "Fusions & Formes",
      count: familyCounts.fusion_absorption + familyCounts.size_shape,
      color: "bg-emerald-400",
      text: "text-emerald-300",
    },
    {
      label: "Autres & Dérivés",
      count: familyCounts.other,
      color: "bg-purple-400",
      text: "text-purple-300",
    },
  ];

  return (
    <section
      aria-label="Graphiques analytiques des transformations"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5"
    >
      {/* Graphique 1 : Échelle logarithmique des multiplicateurs officiels */}
      <div className="lg:col-span-7 relative overflow-hidden rounded-2xl border border-amber-500/25 bg-gradient-to-br from-zinc-950/95 via-black/90 to-amber-950/20 p-5 sm:p-6 shadow-[0_0_40px_rgba(245,158,11,0.08)]">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden />
              Données officielles · Échelle logarithmique
            </div>
            <h2 className="mt-1 font-saiyan text-2xl sm:text-3xl text-white tracking-wide">
              ÉCHELLE DES MULTIPLICATEURS
            </h2>
          </div>
          <span className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 font-scouter text-[11px] font-bold text-amber-300">
            ×10 → ×400
          </span>
        </div>

        <div className="space-y-3.5">
          {OFFICIAL_MULTIPLIERS.map((bar) => (
            <Link
              key={bar.label}
              href={bar.href}
              className="group block rounded-xl border border-white/5 bg-white/[0.02] p-3 transition-all hover:border-amber-400/40 hover:bg-white/[0.04]"
            >
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-white group-hover:text-amber-300 transition-colors">
                    {bar.label}
                  </span>
                  <span className="ml-2 text-[11px] text-white/45 hidden sm:inline">
                    {bar.sub}
                  </span>
                </div>
                <span className="font-scouter text-sm font-extrabold text-amber-300 shrink-0">
                  {bar.valueLabel}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${bar.gradient} transition-all duration-500 group-hover:brightness-110`}
                  style={{ width: `${bar.pct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-white/40">
                <span>Source : {bar.source}</span>
                <span className="text-amber-300/70 opacity-0 group-hover:opacity-100 transition-opacity">
                  Voir la fiche →
                </span>
              </div>
            </Link>
          ))}
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-white/50 border-t border-white/10 pt-3">
          Les formes divines (God, Blue, Ultra Instinct, Ultra Ego, Beast, Black Freezer) et
          les fusions (multiplication) ne possèdent aucun multiplicateur chiffré officiel dans
          les databooks.
        </p>
      </div>

      {/* Graphique 2 : Répartition par série & lignée */}
      <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-zinc-950/95 via-black/90 to-cyan-950/20 p-5 sm:p-6 shadow-[0_0_40px_rgba(34,211,238,0.08)] flex flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Atlas analytique · {groups.length} fiches
          </div>
          <h2 className="mt-1 font-saiyan text-2xl sm:text-3xl text-white tracking-wide">
            RÉPARTITION &amp; ORIGINES
          </h2>

          {/* Barre segmentée par œuvre d'origine */}
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-white/80">
              <span>Origine éditoriale du corpus</span>
              <span className="font-scouter text-cyan-300">{groups.length} FORMES</span>
            </div>
            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/10 p-0.5 gap-0.5">
              <div
                className="h-full rounded-l-full bg-gradient-to-r from-amber-500 to-amber-300"
                style={{ width: `${canonPct}%` }}
                title={`Manga original : ${canonCounts.canon}`}
              />
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-sky-400"
                style={{ width: `${supPct}%` }}
                title={`Dragon Ball Super & Films : ${canonCounts.supervised}`}
              />
              <div
                className="h-full rounded-r-full bg-gradient-to-r from-purple-500 to-fuchsia-400"
                style={{ width: `${nonCanonPct}%` }}
                title={`GT, SDBH & Jeux : ${canonCounts.non_canon + canonCounts.anime_filler}`}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
              <div className="rounded-lg border border-amber-500/20 bg-amber-950/30 px-2.5 py-2">
                <div className="text-[10px] text-amber-300/80 uppercase font-bold">Manga DB</div>
                <div className="font-scouter text-lg font-extrabold text-amber-300">
                  {canonCounts.canon}
                </div>
              </div>
              <div className="rounded-lg border border-cyan-500/20 bg-cyan-950/30 px-2.5 py-2">
                <div className="text-[10px] text-cyan-300/80 uppercase font-bold">DBS &amp; Films</div>
                <div className="font-scouter text-lg font-extrabold text-cyan-300">
                  {canonCounts.supervised}
                </div>
              </div>
              <div className="rounded-lg border border-purple-500/20 bg-purple-950/30 px-2.5 py-2">
                <div className="text-[10px] text-purple-300/80 uppercase font-bold">GT &amp; Jeux</div>
                <div className="font-scouter text-lg font-extrabold text-purple-300">
                  {canonCounts.non_canon + canonCounts.anime_filler}
                </div>
              </div>
            </div>
          </div>

          {/* Répartition par famille */}
          <div className="mt-6 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white/80">
              <Flame className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />
              Répartition par lignée
            </div>
            <div className="space-y-2.5">
              {familyBars.map((fb) => {
                const w = Math.round((fb.count / total) * 100);
                return (
                  <div key={fb.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/80 font-medium">{fb.label}</span>
                      <span className={`font-scouter font-bold ${fb.text}`}>
                        {fb.count} ({w}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div className={`h-full rounded-full ${fb.color}`} style={{ width: `${w}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <p className="mt-5 text-[11px] text-white/50 border-t border-white/10 pt-3">
          Chaque fiche détaille les citations japonaises sourcées, les combats menés, les
          utilisateurs et les variantes illustrées.
        </p>
      </div>
    </section>
  );
}
