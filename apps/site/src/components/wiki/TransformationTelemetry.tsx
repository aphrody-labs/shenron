// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { Activity, ShieldAlert, Sparkles, Zap } from "lucide-react";
import {
  CANON_BADGE_META,
  classifyTransformation,
  type AuraThemeStyle,
} from "@/lib/transformations-lore";

interface RadarMetrics {
  power: number; // 0..100
  speed: number;
  kiControl: number;
  stamina: number;
  canonImpact: number;
  note: string;
}

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getTelemetryMetrics(rawName: string): RadarMetrics {
  const k = norm(rawName);
  if (k === "super saiyan")
    return {
      power: 72,
      speed: 74,
      kiControl: 80,
      stamina: 82,
      canonImpact: 100,
      note: "Grade 1 : ×50 (agressif) · Grade 4 : fuite de Ki éliminée (Ch. 390).",
    };
  if (k === "super saiyan 2")
    return {
      power: 80,
      speed: 84,
      kiControl: 78,
      stamina: 74,
      canonImpact: 92,
      note: "×100 la base (×2 SSJ1) · Éclairs bio-électriques continus (SEG p. 62).",
    };
  if (k === "super saiyan 3")
    return {
      power: 88,
      speed: 82,
      kiControl: 48,
      stamina: 28,
      canonImpact: 85,
      note: "×400 la base (×4 SSJ2) · Consommation de Ki critique sur corps vivant.",
    };
  if (k === "super saiyan 4")
    return {
      power: 90,
      speed: 88,
      kiControl: 82,
      stamina: 84,
      canonImpact: 78,
      note: "Condense la force de l'Ōzaru Doré sans la perte d'endurance du SSJ3.",
    };
  if (k === "super saiyan god")
    return {
      power: 92,
      speed: 90,
      kiControl: 92,
      stamina: 90,
      canonImpact: 94,
      note: "Ki Divin stable avec régénération cellulaire partielle (DBS ép. 12).",
    };
  if (k === "super saiyan blue")
    return {
      power: 95,
      speed: 93,
      kiControl: 94,
      stamina: 78,
      canonImpact: 95,
      note: "SSJ × SSG · Maîtrise calme autorisant le Kaiōken et le Blue Parfait.",
    };
  if (k === "super saiyan rose")
    return {
      power: 94,
      speed: 92,
      kiControl: 90,
      stamina: 85,
      canonImpact: 88,
      note: "Ki divin inné d'un Kaïōshin dans un corps Saiyan (DBS ép. 56).",
    };
  if (k === "ultra instinct")
    return {
      power: 99,
      speed: 100,
      kiControl: 100,
      stamina: 62,
      canonImpact: 98,
      note: "Réflexe autonome des Anges · Contrecoup sévère si corps non préparé.",
    };
  if (k === "ultra ego")
    return {
      power: 98,
      speed: 90,
      kiControl: 84,
      stamina: 58,
      canonImpact: 90,
      note: "Convertit les dégâts encaissés en puissance · Usure réelle accumulée.",
    };
  if (k.includes("beast"))
    return {
      power: 99,
      speed: 95,
      kiControl: 86,
      stamina: 85,
      canonImpact: 92,
      note: "Éveil hybride ultime au-delà de l'Ultimate · Colère maîtrisée (Ch. 103).",
    };
  if (k.includes("black freezer"))
    return {
      power: 100,
      speed: 98,
      kiControl: 98,
      stamina: 92,
      canonImpact: 94,
      note: "10 ans d'entraînement en salle temporelle · Activation instantanée (Ch. 87).",
    };
  if (k.includes("golden freezer"))
    return {
      power: 94,
      speed: 92,
      kiControl: 82,
      stamina: 72,
      canonImpact: 90,
      note: "4 mois d'entraînement · Défaut d'endurance corrigé en Enfer (DBS ép. 95).",
    };
  if (k.includes("orange piccolo"))
    return {
      power: 94,
      speed: 86,
      kiControl: 90,
      stamina: 88,
      canonImpact: 90,
      note: "Bonus de Shenron · Compatible avec la Gigantification face à Cell Max.",
    };
  if (k.includes("potentiel"))
    return {
      power: 90,
      speed: 90,
      kiControl: 96,
      stamina: 96,
      canonImpact: 92,
      note: "Coût énergétique nul · Dépasse le SSJ3 sans transformation capillaire.",
    };
  if (k.includes("fusion"))
    return {
      power: 99,
      speed: 96,
      kiControl: 88,
      stamina: 65,
      canonImpact: 98,
      note: "Multiplication des forces · Durée limitée (30 min Métamol / 1h Potara).",
    };
  if (k.includes("ozaru"))
    return {
      power: 68,
      speed: 55,
      kiControl: 40,
      stamina: 75,
      canonImpact: 96,
      note: "×10 la base via ondes Blutz ≥ 17M zeno · Vulnérable à la coupe de la queue.",
    };
  if (k.includes("100%"))
    return {
      power: 74,
      speed: 68,
      kiControl: 55,
      stamina: 35,
      canonImpact: 90,
      note: "120 000 000 (Freezer) · Chute rapide d'endurance sur la durée (Ch. 325).",
    };
  return {
    power: 82,
    speed: 78,
    kiControl: 76,
    stamina: 74,
    canonImpact: 76,
    note: "Profil analytique synthétisé à partir des apparitions et guides officiels.",
  };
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
      { label: "Ōzaru (×10)", href: "/wiki/transformations/ozaru-grand-singe", current: k.includes("ozaru") },
      { label: "SSJ1 (×50)", href: "/wiki/transformations/super-saiyan-1", current: k === "super saiyan" },
      { label: "SSJ2 (×100)", href: "/wiki/transformations/super-saiyan-2", current: k === "super saiyan 2" },
      { label: "SSJ3 (×400)", href: "/wiki/transformations/super-saiyan-3", current: k === "super saiyan 3" },
    ];
  }
  if (k.includes("god") || k.includes("blue") || k.includes("instinct") || k.includes("ego")) {
    return [
      { label: "SSJ God", href: "/wiki/transformations/super-saiyan-god", current: k === "super saiyan god" },
      { label: "SSJ Blue", href: "/wiki/transformations/super-saiyan-blue", current: k === "super saiyan blue" },
      { label: "Ultra Instinct", href: "/wiki/transformations/ultra-instinct", current: k === "ultra instinct" },
      { label: "Ultra Ego", href: "/wiki/transformations/ultra-ego", current: k === "ultra ego" },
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
      { label: "Réduction (1–3)", href: "/wiki/transformations/formes-de-reduction-contention", current: k.includes("reduction") },
      { label: "Forme Finale", href: "/wiki/transformations/forme-finale-superieure", current: k.includes("finale") },
      { label: "100 %", href: "/wiki/transformations/forme-100-full-power", current: k.includes("100%") },
      { label: "Golden", href: "/wiki/transformations/golden-freezer", current: k.includes("golden") },
      { label: "Black", href: "/wiki/transformations/black-freezer", current: k.includes("black") },
    ];
  }
  if (k.includes("potentiel") || k.includes("beast")) {
    return [
      { label: "SSJ2", href: "/wiki/transformations/super-saiyan-2" },
      { label: "Potentiel Éveillé", href: "/wiki/transformations/potentiel-eveille-ultimate-gohan", current: k.includes("potentiel") },
      { label: "Gohan Beast", href: "/wiki/transformations/gohan-beast", current: k.includes("beast") },
    ];
  }
  return null;
}

const AXES = [
  { key: "power", label: "Puissance" },
  { key: "speed", label: "Vitesse" },
  { key: "kiControl", label: "Contrôle Ki" },
  { key: "stamina", label: "Endurance" },
  { key: "canonImpact", label: "Impact" },
] as const;

export function TransformationTelemetry({
  name,
  ki,
  aura,
}: {
  name: string;
  ki: string | null;
  aura: AuraThemeStyle;
}) {
  const metrics = getTelemetryMetrics(name);
  const { canon } = classifyTransformation(name);
  const canonMeta = CANON_BADGE_META[canon];
  const chain = getLineageChain(name);

  // Compute 5-axis SVG pentagon radar coordinates (center 110,110, radius 76)
  const cx = 110;
  const cy = 110;
  const rMax = 74;
  const vals = [
    metrics.power,
    metrics.speed,
    metrics.kiControl,
    metrics.stamina,
    metrics.canonImpact,
  ];
  const point = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
    return [cx + Math.cos(angle) * rMax * ratio, cy + Math.sin(angle) * rMax * ratio] as const;
  };
  const polyPoints = vals
    .map((v, i) => {
      const [x, y] = point(i, v / 100);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const statRows = [
    { label: "Puissance brute", value: metrics.power, icon: FlameIcon },
    { label: "Vitesse & réactivité", value: metrics.speed, icon: Zap },
    { label: "Maîtrise du Ki", value: metrics.kiControl, icon: Sparkles },
    { label: "Endurance / Stabilité", value: metrics.stamina, icon: Activity },
  ];

  return (
    <section
      aria-label="Télémétrie et profil analytique"
      className={`wiki-content-card border ${aura.border} ${aura.glow} space-y-5`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-3">
          <div className={`h-6 w-1.5 rounded-full ${aura.bar}`} />
          <div>
            <h2 className="font-saiyan text-xl sm:text-2xl text-white tracking-wider">
              PROFIL ANALYTIQUE &amp; TÉLÉMÉTRIE SCOUTER
            </h2>
            <p className="text-[11px] text-white/55">
              Synthèse qualitative basée sur le manga et les databooks officiels
            </p>
          </div>
        </div>
        <span
          className={`rounded border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${canonMeta.className}`}
        >
          {canonMeta.label}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Radar SVG 5 axes */}
        <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-white/10 bg-black/50 p-3">
          <svg
            viewBox="0 0 220 220"
            className="w-48 h-48 sm:w-52 sm:h-52 overflow-visible"
            role="img"
            aria-label={`Graphique radar de ${name}`}
          >
            {[0.33, 0.66, 1].map((ring) => (
              <polygon
                key={ring}
                points={AXES.map((_, i) => point(i, ring).map((n) => n.toFixed(1)).join(",")).join(
                  " ",
                )}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="1"
              />
            ))}
            {AXES.map((ax, i) => {
              const [x2, y2] = point(i, 1);
              const [lx, ly] = point(i, 1.24);
              return (
                <g key={ax.key}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={x2}
                    y2={y2}
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="1"
                  />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-white/75 text-[9px] font-bold uppercase tracking-wider"
                  >
                    {ax.label}
                  </text>
                </g>
              );
            })}
            <polygon
              points={polyPoints}
              fill="rgba(255, 140, 0, 0.24)"
              stroke="rgb(251, 191, 36)"
              strokeWidth="2"
            />
            {vals.map((v, i) => {
              const [x, y] = point(i, v / 100);
              return (
                <circle
                  key={AXES[i]!.key}
                  cx={x}
                  cy={y}
                  r="3.2"
                  className="fill-amber-300 stroke-black"
                  strokeWidth="1"
                />
              );
            })}
          </svg>
        </div>

        {/* Jauges + Note technique */}
        <div className="md:col-span-7 space-y-3.5">
          {ki && (
            <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80">
                Multiplicateur / Ki
              </span>
              <span className="font-scouter text-xs sm:text-sm font-extrabold text-amber-300 text-right">
                {ki}
              </span>
            </div>
          )}

          <div className="space-y-2.5">
            {statRows.map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-white/85 font-medium">
                      <Icon className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />
                      {row.label}
                    </span>
                    <span className="font-scouter text-xs font-bold text-amber-300">
                      {row.value}/100
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${aura.bar}`}
                      style={{ width: `${row.value}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="flex items-start gap-2 rounded-lg border border-white/10 bg-black/40 p-2.5 text-[11px] leading-relaxed text-white/70">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden />
            <span>{metrics.note}</span>
          </p>
        </div>
      </div>

      {/* Bandeau de progression de lignée */}
      {chain && (
        <div className="border-t border-white/10 pt-3.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/50 mb-2">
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

function FlameIcon({ className }: { className?: string }) {
  return <Zap className={className} />;
}
