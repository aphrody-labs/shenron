"use client";

import { useState } from "react";
import { PARALLEL_TIMELINES, type ParallelTimelineBranch } from "@/lib/timeline-chronology-data";
import { useT } from "@/components/T";
import { SITE_URL } from "@/lib/config";

type GroupFilter = "all" | ParallelTimelineBranch["group"];

export function ParallelTimelinesDiagram({
  selectedBranchId,
  onSelectBranch,
}: {
  selectedBranchId: string | null;
  onSelectBranch: (id: string | null) => void;
}) {
  const t = useT();
  const [group, setGroup] = useState<GroupFilter>("all");
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const branches =
    group === "all" ? PARALLEL_TIMELINES : PARALLEL_TIMELINES.filter((b) => b.group === group);

  const activeBranch =
    PARALLEL_TIMELINES.find((b) => b.id === (hoveredId ?? selectedBranchId)) ?? branches[0] ?? null;

  const groups: { key: GroupFilter; label: string }[] = [
    { key: "all", label: t("wikiTimeline.branchesAll") },
    { key: "cyborgs", label: t("wikiTimeline.branchesCyborgs") },
    { key: "dbs_future", label: t("wikiTimeline.branchesDbsFuture") },
    { key: "movies_d6", label: t("wikiTimeline.branchesMoviesD6") },
    { key: "shin_budokai", label: t("wikiTimeline.branchesShinBudokai") },
    { key: "xenoverse", label: t("wikiTimeline.branchesXenoverse") },
    { key: "sdbh", label: t("wikiTimeline.branchesSdbh") },
    { key: "spin_off", label: t("wikiTimeline.branchesSpinOff") },
  ];

  return (
    <section
      id="timelines-paralleles"
      aria-labelledby="parallel-timelines-title"
      className="rounded-2xl border border-white/10 bg-[#0d0f14] p-5 sm:p-7 space-y-6 scroll-mt-24"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-400">
            {t("wikiTimeline.branchesKicker")}
          </p>
          <h3
            id="parallel-timelines-title"
            className="font-saiyan text-2xl sm:text-3xl uppercase tracking-wide text-white"
          >
            {t("wikiTimeline.branchesTitle")}
          </h3>
          <p className="text-xs sm:text-sm text-white/65 leading-relaxed">
            {t("wikiTimeline.branchesLead")}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <button
              key={g.key}
              type="button"
              aria-pressed={group === g.key}
              onClick={() => setGroup(g.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                group === g.key
                  ? "bg-cyan-500 text-black shadow-md shadow-cyan-950/50"
                  : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive SVG Trunk + Branching Arrows */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.4fr)] items-start">
        <div className="space-y-3">
          {/* Main Timeline Trunk Banner */}
          <div className="flex items-center justify-between rounded-xl border border-orange-500/40 bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-cyan-500/15 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 rounded-full bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.9)]" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-orange-300">
                  {t("wikiTimeline.mainTrunkTitle")}
                </p>
                <p className="text-[11px] text-white/60">{t("wikiTimeline.mainTrunkSub")}</p>
              </div>
            </div>
            <span className="hidden sm:inline-block rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 font-mono text-[10px] text-white/70">
              Âge -5M → 784+
            </span>
          </div>

          {/* Branch cards with curved SVG divergence arrows */}
          <div className="relative pl-6 sm:pl-10 space-y-3">
            {/* Vertical trunk spine */}
            <div
              aria-hidden
              className="absolute left-2.5 sm:left-4 top-0 bottom-4 w-0.5 bg-gradient-to-b from-orange-500 via-cyan-400 to-rose-500/60"
            />

            {branches.map((branch) => {
              const isSelected = activeBranch?.id === branch.id;
              return (
                <div key={branch.id} className="relative">
                  {/* Curved SVG Arrow from trunk to branch card */}
                  <svg
                    aria-hidden
                    viewBox="0 0 40 36"
                    className="absolute -left-[22px] sm:-left-[30px] top-3 h-9 w-8 overflow-visible pointer-events-none"
                  >
                    <path
                      d="M 2 0 C 2 22, 14 24, 34 24"
                      fill="none"
                      stroke={branch.color}
                      strokeWidth={isSelected ? 2.8 : 1.8}
                      strokeDasharray={
                        branch.group === "xenoverse" ||
                        branch.group === "sdbh" ||
                        branch.group === "shin_budokai" ||
                        branch.group === "movies_d6" ||
                        branch.group === "spin_off"
                          ? "4 3"
                          : undefined
                      }
                      opacity={isSelected ? 1 : 0.65}
                    />
                    <polygon
                      points="30,19 38,24 30,29"
                      fill={branch.color}
                      opacity={isSelected ? 1 : 0.75}
                    />
                  </svg>

                  <button
                    type="button"
                    onMouseEnter={() => setHoveredId(branch.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(branch.id)}
                    onClick={() =>
                      onSelectBranch(selectedBranchId === branch.id ? null : branch.id)
                    }
                    className={`w-full text-left rounded-xl border p-3.5 sm:p-4 transition-all ${
                      isSelected
                        ? "bg-white/[0.07] shadow-lg"
                        : "bg-white/[0.02] hover:bg-white/[0.05]"
                    }`}
                    style={{
                      borderColor: isSelected ? branch.color : "rgba(255,255,255,0.1)",
                      boxShadow: isSelected ? `0 0 18px ${branch.color}22` : undefined,
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: branch.color }}
                        />
                        <span className="font-display text-sm font-bold text-white">
                          {branch.title}
                        </span>
                      </div>
                      <span
                        className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                        style={{
                          color: branch.color,
                          borderColor: `${branch.color}55`,
                          backgroundColor: `${branch.color}15`,
                        }}
                      >
                        {branch.divergenceLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-white/60">{branch.subtitle}</p>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected / Hovered Branch Detail Panel */}
        {activeBranch && (
          <div
            className="rounded-xl border bg-black/50 p-5 space-y-4 sticky top-24"
            style={{ borderColor: `${activeBranch.color}66` }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: `${activeBranch.color}22`,
                  color: activeBranch.color,
                }}
              >
                {activeBranch.divergenceLabel}
              </span>
            </div>

            <div>
              <h4 className="font-display text-lg font-bold text-white">{activeBranch.title}</h4>
              <p className="text-xs text-white/55">{activeBranch.subtitle}</p>
            </div>

            <p className="text-sm leading-relaxed text-white/80">{activeBranch.summary}</p>

            {activeBranch.chronologicalEvents && activeBranch.chronologicalEvents.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    {t("wikiTimeline.branchChronology")} ({activeBranch.chronologicalEvents.length})
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 max-h-[380px] overflow-y-auto pr-1">
                  {activeBranch.chronologicalEvents.map((ce) => (
                    <div
                      key={`${ce.date}:${ce.title}`}
                      className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 flex flex-col justify-between gap-1.5 hover:border-white/25 transition-colors"
                    >
                      <div>
                        <p
                          className="font-mono text-[10px] font-bold"
                          style={{ color: activeBranch.color }}
                        >
                          {ce.date}
                        </p>
                        <p className="text-xs font-semibold text-white mt-0.5">{ce.title}</p>
                        <p className="text-[11px] text-white/70 leading-snug mt-1">{ce.detail}</p>
                      </div>
                      {ce.movieSlug && (
                        <a
                          href={`${SITE_URL}/wiki/movies/${ce.movieSlug}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-300 hover:text-white transition-colors pt-1"
                        >
                          <span>🎬</span>
                          <span>Voir la fiche du film →</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                {t("wikiTimeline.branchKeyEvents")}
              </p>
              <ul className="space-y-1.5 text-xs text-white/75">
                {activeBranch.keyEvents.map((ke) => (
                  <li key={ke} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: activeBranch.color }}
                    />
                    <span>{ke}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
              {activeBranch.characters.map((c) => (
                <span key={c} className="rounded bg-white/5 px-2 py-0.5 text-[11px] text-white/70">
                  {c}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
              <span className="text-white/45 italic">📖 {activeBranch.sourceRef}</span>
              <div className="flex flex-wrap gap-2">
                {activeBranch.sagaSlugs.slice(0, 2).map((slug) => (
                  <a
                    key={slug}
                    href={`${SITE_URL}/wiki/sagas/${slug}`}
                    className="font-semibold text-cyan-400 hover:text-white"
                  >
                    {t("wikiTimeline.openSaga")} ({slug}) →
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Frise dédiée des Films (Daizenshuu 6 & Chōzenshū) */}
      {(group === "all" || group === "movies_d6") && <Daizenshuu6MoviesStrip />}

      {/* Matrice des 4 Lignes Temporelles (Chōzenshū 4 pp. 28-29) */}
      {(group === "all" || group === "cyborgs") && <FourTimelinesMatrix />}
    </section>
  );
}

const TIMELINE_MATRIX_ROWS: Array<{
  age: string;
  t1: string;
  t2: string;
  t3: string;
  t4: string;
  jump?: string;
}> = [
  {
    age: "Âge 763",
    t1: "—",
    t2: "—",
    t3: "Arrivée de Cell sous forme d'œuf (venu de 788 de T1).",
    t4: "—",
    jump: "Cell (T1 788 → T3 763)",
  },
  {
    age: "Âge 764",
    t1: "Goku se téléporte et abat Mecha Freeza & Roi Cold.",
    t2: "Trunks (autre) tue Freeza & Cold, remet le médicament.",
    t3: "Trunks (de T4) tue Mecha Freeza & Cold et prévient Goku.",
    t4: "Trunks part vers 764 (T3) puis revient avec l'espoir.",
    jump: "Trunks (T4 784 ↔ T3 764)",
  },
  {
    age: "Âge 766",
    t1: "Goku meurt du virus cardiaque.",
    t2: "Goku guérit grâce au médicament.",
    t3: "Goku prend le médicament de Trunks et survit au virus.",
    t4: "Goku meurt du virus cardiaque.",
  },
  {
    age: "Âge 767",
    t1: "C-17 & C-18 massacrent les Z-Warriors.",
    t2: "Cyborgs désactivés via les plans ; pas d'intrusion de Cell.",
    t3: "Cell Games : Gohan SSJ2 bat Cell ; sacrifice de Goku.",
    t4: "C-17 & C-18 détruisent la Terre ; mort de Piccolo & Vegeta.",
    jump: "Trunks (T4 784 ↔ T3 767)",
  },
  {
    age: "Âge 774",
    t1: "—",
    t2: "—",
    t3: "Saga Majin Buu : résurrection & défaite de Kid Buu.",
    t4: "—",
  },
  {
    age: "Âge 780",
    t1: "Mort de Gohan du Futur ; Trunks devient Super Saiyan.",
    t2: "—",
    t3: "Tournoi du Pouvoir (DBS).",
    t4: "Mort de Gohan du Futur ; éveil de Trunks en SSJ.",
  },
  {
    age: "Âge 784",
    t1: "Trunks achève la Machine à remonter le temps.",
    t2: "—",
    t3: "28e Tenkaichi Budōkai ; départ de Goku avec Oob.",
    t4: "Trunks voyage en 764 puis 767 (T3) et s'entraîne.",
  },
  {
    age: "Âge 785",
    t1: "Trunks désactive C-17 & C-18 grâce aux plans de T2.",
    t2: "—",
    t3: "—",
    t4: "Trunks détruit C-17, C-18 et Cell imparfait dans son futur.",
  },
  {
    age: "Âge 788",
    t1: "Cell assassine Trunks et vole sa machine vers 763 (T3).",
    t2: "—",
    t3: "—",
    t4: "Crise Goku Black & Zamasu (futur lointain ~796).",
    jump: "Cell quitte T1 (788) → T3 (763)",
  },
];

function Daizenshuu6MoviesStrip() {
  const d6 = PARALLEL_TIMELINES.find((b) => b.id === "daizenshuu6-movies");
  const movies = d6?.chronologicalEvents ?? [];
  if (movies.length === 0) return null;

  return (
    <div className="rounded-xl border border-orange-500/30 bg-black/45 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
            Daizenshuu 6 &amp; Chōzenshū · Autre Dimension
          </p>
          <h4 className="font-display text-base font-bold text-white">
            Frise chronologique des Films hors trame principale ({movies.length} œuvres)
          </h4>
        </div>
        <p className="text-[11px] text-white/60 max-w-xl">
          Note : Garlic Jr. (Âges 761 &amp; 763), La Revanche de Cooler (1er film, Âge 764) et
          Bojack (Âge 767) figurent dans la frise principale ci-dessus selon le Chōzenshū 4 &amp;
          Daizenshuu 7.
        </p>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="inline-flex items-stretch gap-2.5 min-w-full">
          {movies.map((m, idx) => (
            <div
              key={`${m.date}:${m.title}`}
              className="w-[210px] shrink-0 rounded-xl border border-orange-500/25 bg-white/[0.03] p-3 flex flex-col justify-between gap-2 hover:border-orange-400/60 hover:bg-white/[0.06] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                  <span className="text-orange-400 font-bold">#{idx + 1}</span>
                  <span className="text-white/55 truncate">{m.date}</span>
                </div>
                <h5 className="mt-1 text-xs font-bold text-white leading-snug">{m.title}</h5>
                <p className="mt-1 text-[11px] text-white/65 leading-snug line-clamp-3">
                  {m.detail}
                </p>
              </div>
              {m.movieSlug && (
                <a
                  href={`${SITE_URL}/wiki/movies/${m.movieSlug}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-300 hover:text-white pt-1.5 border-t border-white/10"
                >
                  <span>🎬</span>
                  <span>Voir le film →</span>
                </a>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FourTimelinesMatrix() {
  return (
    <div className="rounded-xl border border-cyan-500/30 bg-black/45 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
            Chōzenshū 4 (pp. 28–29) · Paradoxes temporels
          </p>
          <h4 className="font-display text-base font-bold text-white">
            Tableau comparatif des 4 Lignes Temporelles (Arc Cyborgs &amp; Cell)
          </h4>
        </div>
        <span className="text-[11px] font-mono text-white/50">
          Histoire 1 (Principale) · Histoire 2 (Trunks) · Histoire 3 (Cell) · Histoire 4
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-white/15 text-[11px] uppercase tracking-wider">
              <th className="py-2 pr-3 font-mono text-white/60 w-24">Âge</th>
              <th className="py-2 px-3 text-lime-300 bg-lime-500/10 rounded-tl-lg">
                Timeline 1 (« Histoire 3 » · Cell)
              </th>
              <th className="py-2 px-3 text-purple-300 bg-purple-500/10">
                Timeline 2 (« Histoire 4 » · Inconnue)
              </th>
              <th className="py-2 px-3 text-orange-300 bg-orange-500/15">
                Timeline 3 (« Histoire 1 » · Principale)
              </th>
              <th className="py-2 px-3 text-sky-300 bg-sky-500/10 rounded-tr-lg">
                Timeline 4 (« Histoire 2 » · Trunks)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {TIMELINE_MATRIX_ROWS.map((row) => (
              <tr key={row.age} className="hover:bg-white/[0.03] align-top">
                <td className="py-2.5 pr-3 font-mono text-[11px] font-bold text-white whitespace-nowrap">
                  <div>{row.age}</div>
                  {row.jump && (
                    <span className="mt-1 inline-block rounded bg-fuchsia-500/20 border border-fuchsia-500/35 px-1.5 py-0.5 text-[9px] text-fuchsia-300 font-sans font-semibold">
                      ⇄ {row.jump}
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-[11px] text-white/75 bg-lime-500/[0.03]">
                  {row.t1}
                </td>
                <td className="py-2.5 px-3 text-[11px] text-white/75 bg-purple-500/[0.03]">
                  {row.t2}
                </td>
                <td className="py-2.5 px-3 text-[11px] text-white/90 font-medium bg-orange-500/[0.05]">
                  {row.t3}
                </td>
                <td className="py-2.5 px-3 text-[11px] text-white/75 bg-sky-500/[0.03]">
                  {row.t4}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
