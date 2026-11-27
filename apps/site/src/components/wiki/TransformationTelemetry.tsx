// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { Activity, GitBranch, Zap } from "lucide-react";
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

interface PowerCurveProfile {
  peakLabel: string;
  triggerLabel: string;
  postLabel: string;
  /** Y coordinates (0 = bottom base, 1 = top peak) across 6 time points: Avant (-2, -1), Trigger (0), Après (+1, +2, +3) */
  points: [number, number, number, number, number, number];
  caption: string;
}

function getPowerCurveProfile(rawName: string): PowerCurveProfile {
  const k = norm(rawName);
  if (k.includes("ozaru")) {
    return {
      peakLabel: "× 10 (Base)",
      triggerLabel: "Ondes Blutz (≥ 17M zeno)",
      postLabel: "Maintien tant que la queue et la lune restent intactes",
      points: [0.15, 0.15, 0.72, 0.72, 0.72, 0.72],
      caption:
        "Multiplication par 10 de la puissance de base (Manga T.20 Ch. 233). Retour immédiat à la normale si la queue est coupée ou la lune détruite.",
    };
  }
  if (k === "super saiyan") {
    return {
      peakLabel: "× 50 (Base)",
      triggerLabel: "Colère / Cellules S",
      postLabel: "Plateau stable (fuite de Ki nulle en Grade 4)",
      points: [0.14, 0.14, 0.78, 0.8, 0.8, 0.78],
      caption:
        "Multiplicateur officiel ×50 (Daizenshuu 7, SEG p. 62). La maîtrise du Grade 4 (Ch. 390) stabilise la dépense de Ki comme un état naturel.",
    };
  }
  if (k === "super saiyan 2") {
    return {
      peakLabel: "× 100 (× 2 SSJ1)",
      triggerLabel: "Rupture émotionnelle",
      postLabel: "Maintien explosif & arcs bio-électriques",
      points: [0.14, 0.14, 0.84, 0.85, 0.83, 0.81],
      caption:
        "Double la puissance du Super Saiyan (×100 la base, SEG p. 62) tout en conservant vitesse et réactivité.",
    };
  }
  if (k === "super saiyan 3") {
    return {
      peakLabel: "× 400 (× 4 SSJ2)",
      triggerLabel: "Extraction maximale",
      postLabel: "Décroissance rapide sur corps vivant",
      points: [0.14, 0.14, 0.96, 0.92, 0.64, 0.36],
      caption:
        "Multiplicateur ×400 (SEG p. 62). Consommation de Ki extrême provoquant une chute brutale d'endurance hors de l'Autre Monde (Ch. 474, 510).",
    };
  }
  if (k.includes("100%")) {
    return {
      peakLabel: "120 000 000",
      triggerLabel: "Libération musculaire",
      postLabel: "Déclin progressif par fatigue musculaire",
      points: [0.35, 0.35, 0.9, 0.86, 0.66, 0.48],
      caption:
        "Pic maximal de Freezer sur Namek (Daizenshuu 7), suivi d'une perte d'endurance continue qui précipite sa défaite (Ch. 325).",
    };
  }
  if (k.includes("reduction")) {
    return {
      peakLabel: "Puissance bridée",
      triggerLabel: "Mues de contention",
      postLabel: "Paliers croissants vers la Forme Finale",
      points: [0.85, 0.85, 0.3, 0.45, 0.62, 0.78],
      caption:
        "Formes de régression destinées à contenir une puissance excessive ; chaque mue lève un verrou jusqu'à la forme véritable (Ch. 296–303).",
    };
  }
  if (k.includes("fusion")) {
    return {
      peakLabel: "A × B (décuplée)",
      triggerLabel: "Danse Métamol / Potara",
      postLabel: "Limite temporelle (30 min / 1 h)",
      points: [0.22, 0.22, 0.95, 0.95, 0.92, 0.25],
      caption:
        "Puissance bien supérieure à la somme des deux guerriers, bornée par la durée de fusion (30 min Métamol ; 1 h Potara hors Kaiōshin).",
    };
  }
  if (k.includes("god")) {
    return {
      peakLabel: "Ki Divin",
      triggerLabel: "Rituel ou entraînement divin",
      postLabel: "Stabilité élevée & régénération partielle",
      points: [0.14, 0.14, 0.86, 0.86, 0.87, 0.86],
      caption:
        "Fait basculer le Saiyan dans le Ki Divin imperceptible aux mortels, avec une faible dépense d'énergie et une régénération partielle.",
    };
  }
  if (k.includes("blue")) {
    return {
      peakLabel: "SSJ × Ki Divin",
      triggerLabel: "Contrôle calme du Ki",
      postLabel: "Très puissant mais exigeant (Blue Parfait stable)",
      points: [0.16, 0.16, 0.9, 0.86, 0.78, 0.74],
      caption:
        "Superpose le Super Saiyan au Super Saiyan God ; la version maîtrisée (Blue Parfait) scelle le Ki à l'intérieur du corps pour éviter la chute d'endurance.",
    };
  }
  if (k.includes("instinct")) {
    return {
      peakLabel: "Éveil Angélique",
      triggerLabel: "Dépassement des limites",
      postLabel: "Pic fulgurant · Contrecoup physique si non maîtrisé",
      points: [0.16, 0.16, 0.96, 0.94, 0.82, 0.68],
      caption:
        "Réaction autonome du corps sans passer par la pensée ; exige une sérénité absolue sous peine d'un contrecoup sévère (Arc Survie de l'Univers).",
    };
  }
  if (k.includes("ego")) {
    return {
      peakLabel: "Ki de Destruction",
      triggerLabel: "Instinct de combat pur",
      postLabel: "Monte en puissance au fil des dégâts encaissés",
      points: [0.16, 0.16, 0.78, 0.85, 0.92, 0.96],
      caption:
        "Plus l'utilisateur brûle son ardeur et encaisse de coups, plus sa puissance augmente, jusqu'à la limite physique de son corps (DBS Ch. 74–85).",
    };
  }
  if (k.includes("golden")) {
    return {
      peakLabel: "Évolution Dorée",
      triggerLabel: "4 mois d'entraînement",
      postLabel: "Érosion d'endurance initiale, puis stabilisée",
      points: [0.2, 0.2, 0.9, 0.88, 0.84, 0.82],
      caption:
        "Dépassant d'abord le SSJ Blue avant de chuter par manque d'habitude (Résurrection de 'F'), la forme est ensuite totalement stabilisée par contrôle mental.",
    };
  }
  if (k.includes("black")) {
    return {
      peakLabel: "Évolution Noire",
      triggerLabel: "10 ans en Salle de l'Esprit",
      postLabel: "Domination instantanée & stable",
      points: [0.22, 0.22, 0.97, 0.97, 0.97, 0.97],
      caption:
        "Atteinte après dix années d'entraînement dans une dimension temporelle, lui permettant de terrasser Goku True UI et Vegeta Ultra Ego en un coup (DBS Ch. 87).",
    };
  }
  return {
    peakLabel: "Palier actif",
    triggerLabel: "Activation",
    postLabel: "Maintien en combat",
    points: [0.16, 0.16, 0.84, 0.84, 0.82, 0.8],
    caption:
      "Élévation de puissance entre l'état de base (avant transformation) et l'état transformé observé dans l'œuvre.",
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

  // SVG chart coordinates: plot area x = [56..526], y = [28..164] (height 136)
  const xs = [64, 150, 232, 326, 424, 518];
  const yBottom = 164;
  const yHeight = 132;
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
      aria-label="Courbe puissance-temps et lignée évolutive"
      className={`wiki-content-card border ${aura.border} ${aura.glow} space-y-5`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <div className={`h-6 w-1.5 rounded-full ${aura.bar}`} />
          <div>
            <h2 className="font-saiyan text-xl sm:text-2xl text-white tracking-wider">
              REPÈRES &amp; LIGNÉE ÉVOLUTIVE
            </h2>
            <p className="text-[11px] text-white/55">
              Évolution de la puissance avant, au déclenchement et après transformation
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

      {/* Vrai graphique Puissance (vertical) vs Temps (horizontal) */}
      <div className="rounded-xl border border-white/10 bg-black/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.16em] text-amber-300">
            <Activity className="h-3.5 w-3.5" aria-hidden />
            Courbe Puissance / Temps
          </span>
          <span className="font-scouter text-xs font-bold text-white/80">
            Pic : <span className="text-amber-300">{curve.peakLabel}</span>
          </span>
        </div>

        <div className="w-full overflow-hidden">
          <svg
            viewBox="0 0 560 205"
            className="w-full h-auto max-h-56"
            role="img"
            aria-label={`Graphique puissance en fonction du temps avant et après ${name}`}
          >
            <defs>
              <linearGradient id="powerAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(245, 158, 11)" stopOpacity="0.42" />
                <stop offset="100%" stopColor="rgb(245, 158, 11)" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Grille horizontale */}
            {[32, 76, 120, 164].map((gy) => (
              <line
                key={gy}
                x1="54"
                y1={gy}
                x2="532"
                y2={gy}
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="4 4"
              />
            ))}

            {/* Axes */}
            <line
              x1="54"
              y1="22"
              x2="54"
              y2="164"
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1.5"
            />
            <line
              x1="54"
              y1="164"
              x2="536"
              y2="164"
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1.5"
            />

            {/* Labels axe Y (Puissance) */}
            <text
              x="16"
              y="95"
              transform="rotate(-90 16 95)"
              textAnchor="middle"
              className="fill-white/60 text-[10px] font-bold uppercase tracking-widest"
            >
              Puissance
            </text>
            <text x="48" y="36" textAnchor="end" className="fill-amber-300 text-[9px] font-bold">
              Max
            </text>
            <text x="48" y="150" textAnchor="end" className="fill-white/50 text-[9px]">
              Base
            </text>

            {/* Ligne verticale de déclenchement (t = 0) */}
            <line
              x1={triggerX}
              y1="24"
              x2={triggerX}
              y2="164"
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
                r={i === 2 ? 4.8 : 3.4}
                className={i === 2 ? "fill-dbz-orange stroke-black" : "fill-amber-300 stroke-black"}
                strokeWidth="1.5"
              />
            ))}

            {/* Labels axe X (Temps) */}
            <text x="106" y="182" textAnchor="middle" className="fill-white/55 text-[10px]">
              Avant (Base)
            </text>
            <text
              x={triggerX}
              y="182"
              textAnchor="middle"
              className="fill-dbz-orange text-[10px] font-bold"
            >
              Déclenchement
            </text>
            <text
              x="424"
              y="182"
              textAnchor="middle"
              className="fill-white/75 text-[10px] font-medium"
            >
              Après transformation (Temps →)
            </text>
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-white/65">
          <span>{curve.caption}</span>
        </div>
      </div>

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
