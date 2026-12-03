// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { Activity, GitBranch, Zap } from "lucide-react";
import type { AuraThemeStyle } from "@/lib/transformations-lore";
import { T } from "@/components/T";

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
        href: "/wiki/transformations/super-saiyan",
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
        href: "/wiki/transformations/forme-finale",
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
        href: "/wiki/transformations/beast",
        current: k.includes("beast"),
      },
    ];
  }
  return null;
}

interface YTick {
  label: string;
  /** 0..1 position on the Y axis */
  ratio: number;
  highlight?: boolean;
}

interface PowerCurveProfile {
  scaleNote: string;
  peakLabel: string;
  yTicks: YTick[];
  /** 6 proportional Y ratios (0..1) on the shared scale: Avant (-2, -1), Déclenchement (0), Après (+1, +2, +3) */
  points: [number, number, number, number, number, number];
  caption: string;
}

const SAIYAN_TICKS: YTick[] = [
  { label: "1 200 M (SSJ3)", ratio: 1.0 },
  { label: "600 M", ratio: 0.5 },
  { label: "300 M (SSJ2)", ratio: 0.25 },
  { label: "150 M (SSJ1)", ratio: 0.125 },
  { label: "3 M (Base)", ratio: 0.0025 },
];

const FREEZER_TICKS: YTick[] = [
  { label: "120 M (100%)", ratio: 1.0 },
  { label: "60 M (50%)", ratio: 0.5 },
  { label: "30 M", ratio: 0.25 },
  { label: "530 k (1re)", ratio: 0.0044 },
];

const RELATIVE_TICKS: YTick[] = [
  { label: "Ultime", ratio: 0.95 },
  { label: "Blue / Doré", ratio: 0.68 },
  { label: "Divin / God", ratio: 0.44 },
  { label: "Base", ratio: 0.06 },
];

function getPowerCurveProfile(rawName: string): PowerCurveProfile {
  const k = norm(rawName);

  // Lignée Saiyan officielle (échelle linéaire commune 0 → 1 200 M basée sur Goku Namek = 3 M)
  if (k.includes("ozaru")) {
    return {
      scaleNote: "Référentiel Namek : Base 3 M → ×10 = 30 M (Daizenshuu 7)",
      peakLabel: "30 M (×10)",
      yTicks: SAIYAN_TICKS.map((t) => ({ ...t, highlight: false })),
      points: [0.0025, 0.0025, 0.025, 0.025, 0.025, 0.025],
      caption:
        "Sur la même échelle que SSJ1–3 (0 → 1 200 M), l'Ōzaru décuple la base (3 M → 30 M). Chute immédiate si la queue est coupée (Manga T.20 Ch. 233).",
    };
  }
  if (k === "super saiyan") {
    return {
      scaleNote: "Référentiel Namek : Goku 3 M × 50 = 150 M (Daizenshuu 7)",
      peakLabel: "150 M (×50)",
      yTicks: SAIYAN_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.125 })),
      points: [0.0025, 0.0025, 0.125, 0.125, 0.125, 0.125],
      caption:
        "Base Goku sur Namek (3 M) multipliée par 50 → 150 M (12,5 % de l'échelle SSJ3). Le Grade 4 stabilise ce palier sans fuite de Ki (Ch. 390).",
    };
  }
  if (k === "super saiyan 2") {
    return {
      scaleNote: "Référentiel Namek : 3 M × 100 = 300 M (2× SSJ1 · SEG p. 62)",
      peakLabel: "300 M (×100)",
      yTicks: SAIYAN_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.25 })),
      points: [0.0025, 0.0025, 0.25, 0.25, 0.245, 0.24],
      caption:
        "Exactement 2× plus puissant que le SSJ1 (150 M → 300 M sur la même base de 3 M), soit un quart du plafond SSJ3.",
    };
  }
  if (k === "super saiyan 3") {
    return {
      scaleNote: "Référentiel Namek : 3 M × 400 = 1 200 M (4× SSJ2 · SEG p. 62)",
      peakLabel: "1 200 M (×400)",
      yTicks: SAIYAN_TICKS.map((t) => ({ ...t, highlight: t.ratio === 1.0 })),
      points: [0.0025, 0.0025, 1.0, 0.94, 0.62, 0.34],
      caption:
        "4× le SSJ2 et 8× le SSJ1 (3 M × 400 = 1,2 Md sur cette base). Pic colossal suivi d'une chute rapide d'endurance sur corps vivant (Ch. 474, 510).",
    };
  }

  // Lignée Freezer officielle (échelle linéaire commune 0 → 120 M unités, Daizenshuu 7)
  if (k.includes("reduction")) {
    return {
      scaleNote: "Unités Namek officielles : 120 M → 530 k (Daizenshuu 7)",
      peakLabel: "530 k → 2,5 M",
      yTicks: FREEZER_TICKS,
      points: [1.0, 1.0, 0.0044, 0.0083, 0.021, 0.5],
      caption:
        "Part d'une base réelle à 120 M bridée à 530 000 (1re forme), puis 1 M (2e), ~2,5 M (3e) avant le retour à la Forme Finale (Ch. 296–303).",
    };
  }
  if (k.includes("finale")) {
    return {
      scaleNote: "Unités Namek officielles : 60 M (50%) → 120 M (Daizenshuu 7)",
      peakLabel: "60 M → 120 M",
      yTicks: FREEZER_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.5 })),
      points: [0.025, 0.025, 0.5, 0.5, 0.72, 1.0],
      caption:
        "Lève toutes les mues de contention : Freezer déploie 50 % (60 M) sans effort avant de monter jusqu'à 120 M.",
    };
  }
  if (k.includes("100%")) {
    return {
      scaleNote: "Unités Namek officielles : 60 M → 120 M (Daizenshuu 7)",
      peakLabel: "120 000 000",
      yTicks: FREEZER_TICKS.map((t) => ({ ...t, highlight: t.ratio === 1.0 })),
      points: [0.5, 0.5, 1.0, 0.95, 0.7, 0.45],
      caption:
        "Libération maximale à 120 000 000 d'unités, suivie d'une érosion rapide d'endurance face au Super Saiyan (Ch. 325).",
    };
  }

  // Échelle relative cohérente entre formes sans multiplicateur officiel publié
  if (k.includes("god")) {
    return {
      scaleNote: "Échelle relative (aucun chiffre officiel publié)",
      peakLabel: "Palier Divin",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.44 })),
      points: [0.06, 0.06, 0.44, 0.44, 0.45, 0.44],
      caption:
        "Fait basculer le guerrier dans le Ki Divin avec une grande stabilité et une régénération partielle.",
    };
  }
  if (k.includes("super saiyan 4")) {
    return {
      scaleNote: "Échelle relative (GT / condensé de l'Ōzaru Doré)",
      peakLabel: "Palier SSJ4",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.44 })),
      points: [0.06, 0.06, 0.48, 0.48, 0.47, 0.46],
      caption:
        "Condense la puissance de l'Ōzaru Doré dans un corps humanoïde, sans la perte d'endurance du SSJ3.",
    };
  }
  if (k.includes("blue") || k.includes("rose")) {
    return {
      scaleNote: "Échelle relative : supérieur au SSJ God",
      peakLabel: "SSJ × Divin",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.68 })),
      points: [0.06, 0.06, 0.68, 0.66, 0.6, 0.58],
      caption:
        "Nettement au-dessus du Super Saiyan God ; la maîtrise calme (Blue Parfait) évite la fuite d'endurance.",
    };
  }
  if (k.includes("golden")) {
    return {
      scaleNote: "Échelle relative : niveau SSJ Blue",
      peakLabel: "Évolution Dorée",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.68 })),
      points: [0.1, 0.1, 0.72, 0.7, 0.62, 0.64],
      caption:
        "Dépasse initialement le SSJ Blue avant de chuter par manque de rodage (Résurrection de 'F'), puis devient parfaitement stable.",
    };
  }
  if (k.includes("orange piccolo")) {
    return {
      scaleNote: "Échelle relative : niveau divin avancé",
      peakLabel: "Orange Piccolo",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.68 })),
      points: [0.08, 0.08, 0.72, 0.72, 0.72, 0.7],
      caption:
        "Bonus accordé par Shenron hissant Piccolo au niveau des formes divines de Goku et Vegeta (DBS: Super Hero).",
    };
  }
  if (k.includes("potentiel")) {
    return {
      scaleNote: "Échelle relative (supérieur au SSJ3 dans l'arc Buu)",
      peakLabel: "Ultimate",
      yTicks: RELATIVE_TICKS,
      points: [0.06, 0.06, 0.52, 0.52, 0.52, 0.52],
      caption:
        "Libère le potentiel latent au-delà des limites ordinaires sans contrainte physique ni fuite de Ki (Ch. 496).",
    };
  }
  if (k.includes("beast")) {
    return {
      scaleNote: "Échelle relative : au-delà de l'Ultimate",
      peakLabel: "Gohan Beast",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.95 })),
      points: [0.08, 0.08, 0.9, 0.9, 0.9, 0.89],
      caption:
        "Explosion de colère dépassant le Potentiel Éveillé et rivalisant avec l'Ultra Instinct maîtrisé (DBS Ch. 102–103).",
    };
  }
  if (k.includes("instinct")) {
    return {
      scaleNote: "Échelle relative : sommet angélique",
      peakLabel: "Ultra Instinct",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.95 })),
      points: [0.06, 0.06, 0.94, 0.92, 0.78, 0.64],
      caption:
        "Sommet défensif et offensif ; provoque un contrecoup physique sévère tant que le corps n'est pas habitué.",
    };
  }
  if (k.includes("ego")) {
    return {
      scaleNote: "Échelle relative : Ki de Destruction",
      peakLabel: "Ultra Ego",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.95 })),
      points: [0.06, 0.06, 0.7, 0.8, 0.9, 0.96],
      caption:
        "Sa puissance grimpe continuellement à mesure que Vegeta brûle son ardeur et encaisse des coups (DBS Ch. 74–85).",
    };
  }
  if (k.includes("black")) {
    return {
      scaleNote: "Échelle relative : sommet post-10 ans",
      peakLabel: "Black Freezer",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.95 })),
      points: [0.1, 0.1, 0.98, 0.98, 0.98, 0.98],
      caption:
        "Domination instantanée et stable sur True Ultra Instinct et Ultra Ego simultanément (DBS Ch. 87).",
    };
  }
  if (k.includes("fusion")) {
    return {
      scaleNote: "Échelle relative : A × B bornée dans le temps",
      peakLabel: "Fusion",
      yTicks: RELATIVE_TICKS.map((t) => ({ ...t, highlight: t.ratio === 0.95 })),
      points: [0.1, 0.1, 0.94, 0.94, 0.92, 0.12],
      caption:
        "Multiplication explosive des deux guerriers, limitée à 30 min (Métamol) ou 1 h (Potara hors Kaiōshin).",
    };
  }

  return {
    scaleNote: "Échelle relative (aucun chiffre officiel publié)",
    peakLabel: "Palier actif",
    yTicks: RELATIVE_TICKS,
    points: [0.06, 0.06, 0.62, 0.62, 0.6, 0.58],
    caption:
      "Élévation de puissance entre l'état de base (avant transformation) et l'état transformé.",
  };
}

export function TransformationTelemetry({
  name,
  ki,
  aura,
}: {
  name: string;
  ki: string | null;
  aura: AuraThemeStyle;
}) {
  const chain = getLineageChain(name);
  const curve = getPowerCurveProfile(name);

  // SVG plot area: x = [108..532], y = [26..166] (height 140)
  const xs = [114, 186, 256, 344, 434, 524];
  const yBottom = 166;
  const yHeight = 140;
  const coords = curve.points.map((val, idx) => ({
    x: xs[idx]!,
    y: Math.round(yBottom - val * yHeight),
  }));

  const linePath = coords
    .map((p, idx) => {
      if (idx === 0) return `M ${p.x} ${p.y}`;
      const prev = coords[idx - 1]!;
      const cx = Math.round((prev.x + p.x) / 2);
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");

  const areaPath = `${linePath} L ${coords[coords.length - 1]!.x} ${yBottom} L ${coords[0]!.x} ${yBottom} Z`;
  const triggerX = xs[2]!;

  return (
    <section
      aria-labelledby="transformation-telemetry-label"
      className={`wiki-content-card border ${aura.border} ${aura.glow} space-y-5`}
    >
      {/* Server component on a cached page: the accessible names are rendered
          through <T> so they follow the reader's language after hydration. */}
      <span id="transformation-telemetry-label" className="sr-only">
        <T k="wiki.transformations.telemetry.sectionLabel" />
      </span>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <div className={`h-6 w-1.5 rounded-full ${aura.bar}`} />
          <div>
            <h2 className="font-saiyan text-xl sm:text-2xl text-white tracking-wider">
              <T k="wiki.transformations.telemetry.title" />
            </h2>
            <p className="text-[11px] text-white/55">{curve.scaleNote}</p>
          </div>
        </div>
        {ki && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2">
            <Zap className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden />
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80">
              <T k="wiki.transformations.telemetry.multiplier" />
            </span>
            <span className="font-scouter text-xs sm:text-sm font-extrabold text-amber-300">
              {ki}
            </span>
          </div>
        )}
      </div>

      {/* Graphique gradué Puissance (vertical) vs Temps (horizontal) */}
      <div className="rounded-xl border border-white/10 bg-black/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.16em] text-amber-300">
            <Activity className="h-3.5 w-3.5" aria-hidden />
            <T k="wiki.transformations.telemetry.curveTitle" />
          </span>
          <span className="font-scouter text-xs font-bold text-white/80">
            <T k="wiki.transformations.telemetry.peak" />{" "}
            <span className="text-amber-300">{curve.peakLabel}</span>
          </span>
        </div>

        <div className="w-full overflow-hidden">
          <svg
            viewBox="0 0 560 208"
            className="w-full h-auto max-h-60"
            role="img"
            aria-labelledby="transformation-telemetry-graph-title"
          >
            <title id="transformation-telemetry-graph-title">
              <T k="wiki.transformations.telemetry.graphLabel" values={{ name }} />
            </title>
            <defs>
              <linearGradient id="powerAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(245, 158, 11)" stopOpacity="0.42" />
                <stop offset="100%" stopColor="rgb(245, 158, 11)" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Graduations horizontales */}
            {curve.yTicks.map((tick) => {
              const gy = Math.round(yBottom - tick.ratio * yHeight);
              return (
                <g key={tick.label}>
                  <line
                    x1="108"
                    y1={gy}
                    x2="534"
                    y2={gy}
                    stroke={tick.highlight ? "rgba(251, 191, 36, 0.38)" : "rgba(255,255,255,0.09)"}
                    strokeDasharray={tick.highlight ? "none" : "4 4"}
                    strokeWidth={tick.highlight ? "1.2" : "1"}
                  />
                  <text
                    x="102"
                    y={gy + 3}
                    textAnchor="end"
                    className={
                      tick.highlight
                        ? "fill-amber-300 text-[9px] font-bold"
                        : "fill-white/55 text-[8.5px]"
                    }
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line
              x1="108"
              y1="20"
              x2="108"
              y2={yBottom}
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="1.5"
            />
            <line
              x1="108"
              y1={yBottom}
              x2="538"
              y2={yBottom}
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="1.5"
            />

            {/* Label axe Y */}
            <text
              x="14"
              y="95"
              transform="rotate(-90 14 95)"
              textAnchor="middle"
              className="fill-white/60 text-[9.5px] font-bold uppercase tracking-widest"
            >
              <T k="wiki.transformations.telemetry.power" />
            </text>

            {/* Ligne verticale de déclenchement (t = 0) */}
            <line
              x1={triggerX}
              y1="22"
              x2={triggerX}
              y2={yBottom}
              stroke="rgba(251, 146, 60, 0.55)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />

            {/* Aire et courbe */}
            <path d={areaPath} fill="url(#powerAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke="rgb(251, 191, 36)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />

            {/* Points clés */}
            {coords.map((pt, i) => (
              <circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r={i === 2 ? 4.6 : 3.2}
                className={i === 2 ? "fill-dbz-orange stroke-black" : "fill-amber-300 stroke-black"}
                strokeWidth="1.5"
              />
            ))}

            {/* Labels axe X (Temps) */}
            <text x="150" y="185" textAnchor="middle" className="fill-white/55 text-[9.5px]">
              <T k="wiki.transformations.telemetry.before" />
            </text>
            <text
              x={triggerX}
              y="185"
              textAnchor="middle"
              className="fill-dbz-orange text-[9.5px] font-bold"
            >
              <T k="wiki.transformations.telemetry.trigger" />
            </text>
            <text
              x="434"
              y="185"
              textAnchor="middle"
              className="fill-white/75 text-[9.5px] font-medium"
            >
              <T k="wiki.transformations.telemetry.after" />
            </text>
          </svg>
        </div>

        <div className="border-t border-white/10 pt-2.5 text-[11px] text-white/70">
          {curve.caption}
        </div>
      </div>

      {/* Bandeau de progression de lignée */}
      {chain && (
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/55">
            <GitBranch className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />
            <T k="wiki.transformations.telemetry.lineagePosition" />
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
