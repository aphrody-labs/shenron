// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { BookOpen, GitBranch, Zap } from "lucide-react";
import type { AuraThemeStyle } from "@/lib/transformations-lore";

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

interface LineageNode {
  label: string;
  href?: string;
  current?: boolean;
}

function getLineageChain(rawName: string): LineageNode[] | null {
  const k = norm(rawName);
  if (
    k === "super saiyan" ||
    k === "super saiyan 2" ||
    k === "super saiyan 3" ||
    k.includes("ozaru")
  ) {
    return [
      {
        label: "Ōzaru (×10)",
        href: "/wiki/transformations/ozaru-grand-singe",
        current: k.includes("ozaru"),
      },
      {
        label: "SSJ1 (×50)",
        href: "/wiki/transformations/super-saiyan-1",
        current: k === "super saiyan",
      },
      {
        label: "SSJ2 (×100)",
        href: "/wiki/transformations/super-saiyan-2",
        current: k === "super saiyan 2",
      },
      {
        label: "SSJ3 (×400)",
        href: "/wiki/transformations/super-saiyan-3",
        current: k === "super saiyan 3",
      },
    ];
  }
  if (k.includes("god") || k.includes("blue") || k.includes("instinct") || k.includes("ego")) {
    return [
      {
        label: "SSJ God",
        href: "/wiki/transformations/super-saiyan-god",
        current: k === "super saiyan god",
      },
      {
        label: "SSJ Blue",
        href: "/wiki/transformations/super-saiyan-blue",
        current: k === "super saiyan blue",
      },
      {
        label: "Ultra Instinct",
        href: "/wiki/transformations/ultra-instinct",
        current: k === "ultra instinct",
      },
      {
        label: "Ultra Ego",
        href: "/wiki/transformations/ultra-ego",
        current: k === "ultra ego",
      },
    ];
  }
  if (
    k.includes("reduction") ||
    k.includes("finale") ||
    k.includes("100%") ||
    k.includes("golden") ||
    k.includes("black freezer")
  ) {
    return [
      {
        label: "Réduction (1–3)",
        href: "/wiki/transformations/formes-de-reduction-contention",
        current: k.includes("reduction"),
      },
      {
        label: "Forme Finale",
        href: "/wiki/transformations/forme-finale-superieure",
        current: k.includes("finale"),
      },
      {
        label: "100 %",
        href: "/wiki/transformations/forme-100-full-power",
        current: k.includes("100%"),
      },
      {
        label: "Golden",
        href: "/wiki/transformations/golden-freezer",
        current: k.includes("golden"),
      },
      {
        label: "Black",
        href: "/wiki/transformations/black-freezer",
        current: k.includes("black"),
      },
    ];
  }
  if (k.includes("potentiel") || k.includes("beast")) {
    return [
      { label: "SSJ2", href: "/wiki/transformations/super-saiyan-2" },
      {
        label: "Potentiel Éveillé",
        href: "/wiki/transformations/potentiel-eveille-ultimate-gohan",
        current: k.includes("potentiel"),
      },
      {
        label: "Gohan Beast",
        href: "/wiki/transformations/gohan-beast",
        current: k.includes("beast"),
      },
    ];
  }
  return null;
}

interface OfficialMultiplierRow {
  label: string;
  mult: string;
  pct: number;
  match: (k: string) => boolean;
  href: string;
}

const OFFICIAL_DATABOOK_MULTIPLIERS: OfficialMultiplierRow[] = [
  {
    label: "Ōzaru",
    mult: "×10",
    pct: 25,
    match: (k) => k.includes("ozaru"),
    href: "/wiki/transformations/ozaru-grand-singe",
  },
  {
    label: "Super Saiyan",
    mult: "×50",
    pct: 52,
    match: (k) => k === "super saiyan",
    href: "/wiki/transformations/super-saiyan-1",
  },
  {
    label: "Super Saiyan 2",
    mult: "×100",
    pct: 74,
    match: (k) => k === "super saiyan 2",
    href: "/wiki/transformations/super-saiyan-2",
  },
  {
    label: "Super Saiyan 3",
    mult: "×400",
    pct: 100,
    match: (k) => k === "super saiyan 3",
    href: "/wiki/transformations/super-saiyan-3",
  },
];

export function TransformationTelemetry({
  name,
  ki,
  aura,
}: {
  name: string;
  ki: string | null;
  aura: AuraThemeStyle;
}) {
  const k = norm(name);
  const chain = getLineageChain(name);
  const showOfficialScale = OFFICIAL_DATABOOK_MULTIPLIERS.some((row) => row.match(k));

  if (!ki && !chain && !showOfficialScale) {
    return null;
  }

  return (
    <section
      aria-label="Repères officiels et lignée évolutive"
      className={`wiki-content-card border ${aura.border} ${aura.glow} space-y-4`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <div className={`h-6 w-1.5 rounded-full ${aura.bar}`} />
          <div>
            <h2 className="font-saiyan text-xl sm:text-2xl text-white tracking-wider">
              REPÈRES &amp; LIGNÉE ÉVOLUTIVE
            </h2>
            <p className="text-[11px] text-white/55">
              Données factuelles issues du manga et des guides officiels
            </p>
          </div>
        </div>
        {ki && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2">
            <Zap className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden />
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80">
              Multiplicateur / Ki :
            </span>
            <span className="font-scouter text-xs sm:text-sm font-extrabold text-amber-300">
              {ki}
            </span>
          </div>
        )}
      </div>

      {/* Comparatif chiffré uniquement pour les 4 formes à multiplicateur officiel publié */}
      {showOfficialScale && (
        <div className="rounded-xl border border-white/10 bg-black/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.16em] text-amber-300/90">
              <BookOpen className="h-3.5 w-3.5" aria-hidden />
              Multiplicateurs officiels de la lignée Saiyan
            </span>
            <span className="text-white/45">
              Sources : Manga T.20 Ch. 233 · Daizenshuu 7 · SEG p. 62
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {OFFICIAL_DATABOOK_MULTIPLIERS.map((row) => {
              const active = row.match(k);
              return (
                <Link
                  key={row.label}
                  href={row.href}
                  className={`rounded-xl border p-3 transition-all ${
                    active
                      ? `${aura.border} bg-amber-500/15 shadow-[0_0_18px_rgba(245,158,11,0.18)]`
                      : "border-white/10 bg-white/[0.02] hover:border-amber-400/35 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`text-xs font-bold ${active ? "text-amber-200" : "text-white/80"}`}
                    >
                      {row.label}
                    </span>
                    <span className="font-scouter text-sm font-extrabold text-amber-300">
                      {row.mult}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${active ? aura.bar : "bg-amber-400/55"}`}
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Bandeau de progression de lignée */}
      {chain && (
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/55">
            <GitBranch className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />
            Position dans la lignée évolutive
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {chain.map((node, idx) => (
              <div key={node.label} className="flex items-center gap-1.5">
                {node.href && !node.current ? (
                  <Link
                    href={node.href}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-white/75 transition-colors hover:border-dbz-orange/60 hover:text-white"
                  >
                    {node.label}
                  </Link>
                ) : (
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      node.current
                        ? `${aura.chip} shadow-[0_0_12px_rgba(255,140,0,0.2)]`
                        : "border-white/10 bg-white/[0.03] text-white/60"
                    }`}
                  >
                    {node.label}
                  </span>
                )}
                {idx < chain.length - 1 && (
                  <span className="text-white/30 text-xs font-bold" aria-hidden>
                    →
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
