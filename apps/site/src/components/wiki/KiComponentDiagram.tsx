// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

type ComponentId = "genki" | "yuki" | "shoki" | "spirit";

interface DiagramNode {
  id: ComponentId;
  badge: string;
  kanji: string;
  titleKey: string;
  ringColor: string;
  glowColor: string;
  badgeClass: string;
  dotClass: string;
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
    ringColor: "#38bdf8",
    glowColor: "rgba(56, 189, 248, 0.35)",
    badgeClass: "border-sky-400/50 bg-sky-500/15 text-sky-300",
    dotClass: "bg-sky-400",
    cx: 210,
    cy: 46,
    links: [
      { href: "/wiki/techniques/genkidama", labelKey: "links.genkidama" },
      { href: "/wiki/manga/20515", labelKey: "links.chapter515" },
      { href: "/wiki/databooks/9?page=92", labelKey: "links.seg92" },
    ],
  },
  {
    id: "yuki",
    badge: "YŪKI",
    kanji: "勇気",
    titleKey: "components.yukiTitle",
    ringColor: "#fbbf24",
    glowColor: "rgba(251, 191, 36, 0.35)",
    badgeClass: "border-amber-400/50 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400",
    cx: 86,
    cy: 242,
    links: [
      { href: "/wiki/databooks/9?page=92", labelKey: "links.seg92" },
      { href: "/wiki/databooks/16?page=31", labelKey: "links.genkidama" },
    ],
  },
  {
    id: "shoki",
    badge: "SHŌKI",
    kanji: "正気",
    titleKey: "components.shokiTitle",
    ringColor: "#34d399",
    glowColor: "rgba(52, 211, 153, 0.35)",
    badgeClass: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
    cx: 334,
    cy: 242,
    links: [
      { href: "/wiki/episodes/129", labelKey: "links.segChar74" },
      { href: "/wiki/databooks/6?page=74", labelKey: "links.seg58" },
      { href: "/wiki/databooks/9?page=58", labelKey: "links.seg92" },
    ],
  },
  {
    id: "spirit",
    badge: "SPIRIT",
    kanji: "スピリット",
    titleKey: "components.spiritTitle",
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

export function KiComponentDiagram({
  embedded = false,
  access,
}: {
  embedded?: boolean;
  access?: AccessSnapshot | null;
}) {
  const t = useTranslations("wiki.kiEncyclopedia");
  const tCite = useTranslations("wikiUi.citation");
  const [selectedId, setSelectedId] = useState<ComponentId>("genki");
  const active = DIAGRAM_NODES.find((n) => n.id === selectedId) ?? DIAGRAM_NODES[0];

  const content = (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-2">
            <p className="font-scouter text-xs uppercase tracking-[0.22em] text-dbz-orange">
              {t("diagram.kicker")}
            </p>
            <h3 className="font-saiyan text-2xl uppercase tracking-wider text-white sm:text-3xl">
              {t("diagram.heading")}
            </h3>
            <p className="max-w-3xl text-sm leading-relaxed text-white/80 sm:text-base">
              {t("diagram.lead")}
            </p>
          </div>
          <ClientGatedWrap
            access={access}
            href="/wiki/databooks/9?page=92"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-dbz-orange/40 bg-dbz-orange/15 px-4 py-2 font-mono text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black"
          >
            <span>{tCite("page", { title: "Super Exciting Guide", page: 92 })}</span>
            <span aria-hidden>-&gt;</span>
          </ClientGatedWrap>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Graphique interactif style Dragon Ball */}
        <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-black/65 via-zinc-950/85 to-black/75 p-4 sm:p-6">
          <svg
            viewBox="0 0 420 320"
            className="mx-auto h-auto w-full max-w-[440px] select-none"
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
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0.65" />
              </linearGradient>
            </defs>

            <circle
              cx="210"
              cy="160"
              r="128"
              fill="none"
              stroke="rgba(192, 132, 252, 0.28)"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            <text
              x="210"
              y="18"
              textAnchor="middle"
              fill="rgba(255,255,255,0.55)"
              fontSize="9.5"
              fontFamily="monospace"
              letterSpacing="1.4"
            >
              {t("diagram.controlRing").toUpperCase()}
            </text>

            <polygon
              points="210,46 86,242 334,242"
              fill="rgba(255, 107, 0, 0.05)"
              stroke="url(#ki-triad-stroke)"
              strokeWidth="2"
            />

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
                  strokeWidth={isSelected ? "2.8" : "1.2"}
                  strokeOpacity={isSelected ? "0.95" : "0.3"}
                  strokeDasharray={node.id === "spirit" ? "4 3" : undefined}
                />
              );
            })}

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
              {t("diagram.spiritualTriad")}
            </text>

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
          <div className="mt-4 rounded-xl border border-white/10 bg-black/55 p-4">
            <div className="mb-2 flex items-center justify-between font-mono text-xs">
              <span className="font-bold uppercase tracking-wider text-white/85">
                {t("diagram.physicalWallLabel")}
              </span>
              <span className="font-bold text-dbz-orange">{t("diagram.kiBonus")}</span>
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
            <p className="mt-2.5 text-sm leading-relaxed text-white/75">
              {t("diagram.physicalWallNote")}
            </p>
          </div>
        </div>

        {/* Panneau d'inspection enrichi : explication complète + citation VO/FR + sources */}
        <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-white/60">
                {t("diagram.inspectTitle")}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold ${active.badgeClass}`}
              >
                <span className={`size-2 rounded-full ${active.dotClass}`} />
                {active.badge} · <span lang="ja">{active.kanji}</span>
              </span>
            </div>

            <div className="space-y-3">
              <h4 className="text-xl font-extrabold text-white sm:text-2xl">
                {t(active.titleKey)}
              </h4>
              <p className="text-sm leading-relaxed text-white/85 sm:text-base">
                {t(`diagram.details.${active.id}.explanation`)}
              </p>
            </div>

            {/* Citation sourcée */}
            <blockquote className="space-y-2 rounded-xl border border-dbz-orange/25 bg-black/45 p-4">
              <p lang="ja" className="font-jp text-xs leading-relaxed text-white/60 sm:text-sm">
                {t(`diagram.details.${active.id}.quoteJa`)}
              </p>
              <p className="text-sm font-medium leading-relaxed text-amber-100/95">
                « {t(`diagram.details.${active.id}.quoteText`)} »
              </p>
              <footer className="font-mono text-xs text-dbz-orange">
                — {t(`diagram.details.${active.id}.quoteSource`)}
              </footer>
            </blockquote>

            {/* Sélecteur rapide */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {DIAGRAM_NODES.map((node) => {
                const isSelected = node.id === selectedId;
                return (
                  <button
                    key={`btn-${node.id}`}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-11 items-center justify-between rounded-lg border px-3.5 py-2 text-left text-sm font-semibold transition-all ${
                      isSelected
                        ? "border-dbz-orange bg-dbz-orange/15 text-white shadow-sm"
                        : "border-white/10 bg-black/40 text-white/70 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <span>{node.badge}</span>
                    <span lang="ja" className="text-xs text-white/55">
                      {node.kanji}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 border-t border-white/10 pt-4">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-white/60">
              {t("diagram.sourcesLabel")}
            </p>
            <div className="flex flex-wrap gap-2">
              {active.links.map((lnk) => (
                <ClientGatedWrap
                  access={access}
                  key={`${active.id}-${lnk.href}`}
                  href={lnk.href}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 font-mono text-xs text-white/90 transition-colors hover:border-dbz-orange hover:text-dbz-orange"
                >
                  <span>{t(lnk.labelKey)}</span>
                  <span aria-hidden>-&gt;</span>
                </ClientGatedWrap>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="dbz-panel relative space-y-6 overflow-hidden border-t-4 border-t-dbz-orange p-6 sm:p-8">
      {content}
    </div>
  );
}
