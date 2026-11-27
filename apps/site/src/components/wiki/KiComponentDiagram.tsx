// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

type ComponentId = "genki" | "yuki" | "shoki" | "spirit";

interface DiagramNode {
  id: ComponentId;
  badge: string;
  kanji: string;
  titleKey: string;
  bodyKey: string;
  ringColor: string;
  glowColor: string;
  badgeClass: string;
  dotClass: string;
  /** SVG coordinates in a 420x320 viewBox */
  cx: number;
  cy: number;
  links: Array<{ href: string; labelKey: string }>;
}

const DIAGRAM_NODES: readonly DiagramNode[] = [
  {
    id: "genki",
    badge: "GENKI",
    kanji: "元気",
    titleKey: "components.genkiTitle",
    bodyKey: "components.genkiBody",
    ringColor: "#38bdf8",
    glowColor: "rgba(56, 189, 248, 0.35)",
    badgeClass: "border-sky-400/50 bg-sky-500/15 text-sky-300",
    dotClass: "bg-sky-400",
    cx: 210,
    cy: 46,
    links: [
      { href: "/wiki/techniques/genkidama", labelKey: "links.genkidama" },
      { href: "/wiki/manga/20515", labelKey: "links.chapter515" },
    ],
  },
  {
    id: "yuki",
    badge: "YŪKI",
    kanji: "勇気",
    titleKey: "components.yukiTitle",
    bodyKey: "components.yukiBody",
    ringColor: "#fbbf24",
    glowColor: "rgba(251, 191, 36, 0.35)",
    badgeClass: "border-amber-400/50 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400",
    cx: 86,
    cy: 242,
    links: [{ href: "/wiki/databooks/9?page=92", labelKey: "links.seg92" }],
  },
  {
    id: "shoki",
    badge: "SHŌKI",
    kanji: "正気",
    titleKey: "components.shokiTitle",
    bodyKey: "components.shokiBody",
    ringColor: "#34d399",
    glowColor: "rgba(52, 211, 153, 0.35)",
    badgeClass: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
    cx: 334,
    cy: 242,
    links: [
      { href: "/wiki/databooks/6?page=74", labelKey: "links.segChar74" },
      { href: "/wiki/databooks/9?page=58", labelKey: "links.seg58" },
    ],
  },
  {
    id: "spirit",
    badge: "SPIRIT",
    kanji: "スピリット",
    titleKey: "components.spiritTitle",
    bodyKey: "components.spiritBody",
    ringColor: "#c084fc",
    glowColor: "rgba(192, 132, 252, 0.35)",
    badgeClass: "border-purple-400/50 bg-purple-500/15 text-purple-300",
    dotClass: "bg-purple-400",
    cx: 210,
    cy: 282,
    links: [
      { href: "/wiki/locations/planete-yardrat", labelKey: "links.yardrat" },
      { href: "/wiki/techniques/teleportation", labelKey: "links.teleportation" },
      { href: "/wiki/manga/1366", labelKey: "links.dbs52" },
    ],
  },
];

export function KiComponentDiagram() {
  const t = useTranslations("wiki.kiEncyclopedia");
  const [selectedId, setSelectedId] = useState<ComponentId>("genki");
  const active = DIAGRAM_NODES.find((n) => n.id === selectedId) ?? DIAGRAM_NODES[0];

  return (
    <div className="dbz-panel relative overflow-hidden border-t-4 border-t-dbz-orange p-6 sm:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1.5">
          <p className="font-scouter text-[10px] uppercase tracking-[0.22em] text-dbz-orange">
            {t("diagram.kicker")}
          </p>
          <h3 className="font-saiyan text-2xl uppercase tracking-wider text-white sm:text-3xl">
            {t("diagram.heading")}
          </h3>
          <p className="max-w-2xl text-xs leading-relaxed text-white/70 sm:text-sm">
            {t("diagram.lead")}
          </p>
        </div>
        <Link
          href="/wiki/databooks/9?page=92"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-dbz-orange/40 bg-dbz-orange/15 px-3.5 py-2 font-mono text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black"
        >
          <span>SEG Story p. 92</span>
          <span aria-hidden>-&gt;</span>
        </Link>
      </div>

      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* Graphique interactif style Dragon Ball */}
        <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-black/60 via-zinc-950/80 to-black/70 p-4 sm:p-6">
          <svg
            viewBox="0 0 420 320"
            className="mx-auto h-auto w-full max-w-[460px] select-none"
            role="img"
            aria-label={t("diagram.heading")}
          >
            <defs>
              <radialGradient id="ki-core-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ff9a2e" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#ff6b00" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#ff6b00" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="ki-triad-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
                <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0.6" />
              </linearGradient>
            </defs>

            {/* Cercle externe : Contrôle de l'Esprit */}
            <circle
              cx="210"
              cy="160"
              r="128"
              fill="none"
              stroke="rgba(192, 132, 252, 0.25)"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            <text
              x="210"
              y="18"
              textAnchor="middle"
              fill="rgba(255,255,255,0.45)"
              fontSize="9"
              fontFamily="monospace"
              letterSpacing="1.5"
            >
              {t("diagram.controlRing").toUpperCase()}
            </text>

            {/* Triangle de la Triade (Genki - Yuki - Shoki) */}
            <polygon
              points="210,46 86,242 334,242"
              fill="rgba(255, 107, 0, 0.04)"
              stroke="url(#ki-triad-stroke)"
              strokeWidth="2"
            />

            {/* Rayons du centre vers chaque composante */}
            {DIAGRAM_NODES.map((node) => {
              const isSelected = node.id === selectedId;
              return (
                <line
                  key={`ray-${node.id}`}
                  x1="210"
                  y1="164"
                  x2={node.cx}
                  y2={node.cy}
                  stroke={node.ringColor}
                  strokeWidth={isSelected ? "2.5" : "1.2"}
                  strokeOpacity={isSelected ? "0.95" : "0.3"}
                  strokeDasharray={node.id === "spirit" ? "4 3" : undefined}
                />
              );
            })}

            {/* Coeur du Ki */}
            <circle cx="210" cy="164" r="64" fill="url(#ki-core-glow)" />
            <circle cx="210" cy="164" r="42" fill="#111115" stroke="#ff7a18" strokeWidth="2.5" />
            <text
              x="210"
              y="160"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="18"
              fontWeight="800"
              letterSpacing="1"
            >
              {t("diagram.coreTitle")}
            </text>
            <text
              x="210"
              y="179"
              textAnchor="middle"
              fill="#fdba74"
              fontSize="9"
              fontFamily="monospace"
            >
              GENKI · YŪKI · SHŌKI
            </text>

            {/* Noeuds cliquables */}
            {DIAGRAM_NODES.map((node) => {
              const isSelected = node.id === selectedId;
              return (
                <g
                  key={node.id}
                  onClick={() => setSelectedId(node.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(node.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${node.badge} (${node.kanji})`}
                  className="cursor-pointer focus:outline-none"
                >
                  {isSelected && <circle cx={node.cx} cy={node.cy} r="34" fill={node.glowColor} />}
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r="26"
                    fill="#0d0d12"
                    stroke={node.ringColor}
                    strokeWidth={isSelected ? "3" : "1.75"}
                  />
                  <text
                    x={node.cx}
                    y={node.cy - 2}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="12"
                    fontWeight="700"
                  >
                    {node.kanji}
                  </text>
                  <text
                    x={node.cx}
                    y={node.cy + 12}
                    textAnchor="middle"
                    fill={node.ringColor}
                    fontSize="8"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {node.badge}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Barre Limite Physique vs Ki */}
          <div className="mt-4 rounded-xl border border-white/10 bg-black/50 p-3.5">
            <div className="mb-2 flex items-center justify-between text-[11px] font-mono">
              <span className="font-bold uppercase tracking-wider text-white/75">
                {t("diagram.physicalWallLabel")}
              </span>
              <span className="text-dbz-orange font-bold">+ KI (気)</span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full bg-zinc-500/70"
                style={{ width: "28%" }}
                title={t("diagram.physicalWallLabel")}
              />
              <div
                className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-sky-400"
                style={{ width: "72%" }}
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-white/60">
              {t("diagram.physicalWallNote")}
            </p>
          </div>
        </div>

        {/* Panneau d'inspection de la composante sélectionnée */}
        <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">
                {t("diagram.inspectTitle")}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${active.badgeClass}`}
              >
                <span className={`size-1.5 rounded-full ${active.dotClass}`} />
                {active.badge} · <span lang="ja">{active.kanji}</span>
              </span>
            </div>

            <div className="space-y-2">
              <h4 className="text-lg font-extrabold text-white sm:text-xl">{t(active.titleKey)}</h4>
              <p className="text-sm leading-relaxed text-white/80">{t(active.bodyKey)}</p>
            </div>

            {/* Sélecteur rapide sous forme de pilules pour accessibilité tactile */}
            <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-4 lg:grid-cols-2">
              {DIAGRAM_NODES.map((node) => {
                const isSelected = node.id === selectedId;
                return (
                  <button
                    key={`btn-${node.id}`}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-10 items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-all ${
                      isSelected
                        ? "border-dbz-orange bg-dbz-orange/15 text-white shadow-sm"
                        : "border-white/10 bg-black/40 text-white/65 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <span>{node.badge}</span>
                    <span lang="ja" className="text-[11px] text-white/50">
                      {node.kanji}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/50">
              {t("diagram.sourcesLabel")}
            </p>
            <div className="flex flex-wrap gap-2">
              {active.links.map((lnk) => (
                <Link
                  key={lnk.href}
                  href={lnk.href}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-white/15 bg-black/50 px-3 py-1 font-mono text-[11px] text-white/85 transition-colors hover:border-dbz-orange hover:text-dbz-orange"
                >
                  <span>{t(lnk.labelKey)}</span>
                  <span aria-hidden>-&gt;</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
