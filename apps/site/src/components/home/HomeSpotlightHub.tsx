"use client";

// SPDX-License-Identifier: Apache-2.0
import { useState } from "react";
import Link from "next/link";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { FlecheDroite } from "@aphrody/shenron-ui/icones";
import { useT } from "@/components/T";
import { WikiImg } from "@/components/wiki/WikiImg";
import type { FeaturedTechnique } from "./types";
import { focusRing, tactilePress } from "./ui";

const RADAR_BLIPS: ReadonlyArray<{ x: number; y: number; delay: string }> = [
  { x: 34, y: 28, delay: "0s" },
  { x: 64, y: 24, delay: "0.4s" },
  { x: 72, y: 52, delay: "0.9s" },
  { x: 46, y: 46, delay: "1.3s" },
  { x: 26, y: 62, delay: "1.7s" },
  { x: 58, y: 72, delay: "2.1s" },
  { x: 40, y: 78, delay: "2.5s" },
];

export function HomeSpotlightHub({
  techniques,
  initialTechniqueIndex = 0,
}: {
  techniques: readonly FeaturedTechnique[];
  initialTechniqueIndex?: number;
}) {
  const t = useT();
  const [techIndex, setTechIndex] = useState(
    techniques.length > 0
      ? ((initialTechniqueIndex % techniques.length) + techniques.length) % techniques.length
      : 0,
  );
  const tech = techniques[techIndex] ?? null;

  const nextTech = () => {
    if (techniques.length <= 1) return;
    setTechIndex((current) => (current + 1) % techniques.length);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {/* Left: Featured Technique of the Day */}
      {tech ? (
        <section
          id="technique-vedette"
          aria-labelledby="accueil-technique-titre"
          className="home-card-sheen relative flex flex-col justify-between overflow-hidden rounded-2xl border border-violet-300/25 bg-gradient-to-br from-violet-500/[0.14] via-dbz-card/90 to-dbz-bg/95 p-5 shadow-[0_16px_44px_-16px_rgba(0,0,0,0.75)] sm:p-6"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_60%_75%_at_18%_0%,rgba(168,85,247,0.22),transparent_72%)]"
          />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-violet-400 to-fuchsia-300 shadow-[0_0_12px_rgba(168,85,247,0.65)]" />
              <h2
                id="accueil-technique-titre"
                className="bg-gradient-to-r from-white via-white to-violet-200 bg-clip-text font-display text-lg font-[850] tracking-tight text-transparent sm:text-xl"
              >
                {t("accueil.techniqueSpotlight.title")}
              </h2>
            </div>
            {techniques.length > 1 && (
              <button
                type="button"
                onClick={nextTech}
                className={`inline-flex min-h-9 items-center rounded-full border border-violet-300/35 bg-violet-400/15 px-3 text-xs font-bold text-violet-100 hover:border-violet-300 hover:bg-violet-400/25 ${tactilePress} ${focusRing}`}
              >
                {t("accueil.techniqueSpotlight.another")}
              </button>
            )}
          </div>

          <div className="relative z-10 mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
            {tech.image ? (
              <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl border border-white/12 bg-black/40 sm:h-32 sm:w-40">
                <WikiImg
                  src={tech.image}
                  alt=""
                  sizes="(min-width: 640px) 160px, 90vw"
                  className="absolute inset-0 h-full w-full object-cover object-top"
                />
              </div>
            ) : null}
            <div className="min-w-0 flex-1 space-y-1.5">
              {tech.type && (
                <span className="inline-flex rounded-full border border-violet-300/35 bg-violet-500/20 px-2.5 py-0.5 text-[0.6875rem] font-bold text-violet-200">
                  {tech.type}
                </span>
              )}
              <h3 className="font-display text-xl font-black leading-tight text-white sm:text-2xl">
                {tech.name}
              </h3>
              {(tech.nameJa || tech.nameRomaji) && (
                <p className="text-xs font-semibold text-violet-200/85">
                  {tech.nameJa && (
                    <span lang="ja" className="font-jp">
                      {tech.nameJa}
                    </span>
                  )}
                  {tech.nameJa && tech.nameRomaji ? " · " : null}
                  {tech.nameRomaji}
                </p>
              )}
              {tech.description && (
                <p className="line-clamp-3 text-sm leading-relaxed text-white/75">
                  {tech.description}
                </p>
              )}
            </div>
          </div>

          <div className="relative z-10 mt-5 flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
            <ClientGatedWrap
              access={null}
              href={`/wiki/techniques/${tech.slug}`}
              className={`group inline-flex min-h-10 items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-dbz-orange px-4 text-xs font-extrabold text-white shadow-[0_6px_20px_-6px_rgba(168,85,247,0.55)] transition-[transform,filter] duration-150 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97] motion-reduce:transition-none ${focusRing}`}
            >
              <span>{t("accueil.techniqueSpotlight.openDossier")}</span>
              <span className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none">
                <FlecheDroite size={14} />
              </span>
            </ClientGatedWrap>
            <ClientGatedWrap
              access={null}
              href="/wiki/techniques"
              className={`inline-flex min-h-10 items-center rounded-full border border-white/15 bg-white/[0.04] px-4 text-xs font-bold text-white/85 transition-colors hover:border-dbz-gold hover:text-dbz-gold ${focusRing}`}
            >
              {t("accueil.techniqueSpotlight.allTechniques")}
            </ClientGatedWrap>
          </div>
        </section>
      ) : null}

      {/* Right: Animated Dragon Radar -> /community & /tierlists */}
      <section
        id="dragon-radar"
        aria-labelledby="accueil-radar-titre"
        className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/[0.12] via-dbz-card/90 to-dbz-bg/95 p-5 shadow-[0_16px_44px_-16px_rgba(0,0,0,0.75)] sm:p-6 ${
          tech ? "" : "lg:col-span-2"
        }`}
      >
        <div className="relative z-10 flex items-center gap-2.5">
          <span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-emerald-400 to-amber-300 shadow-[0_0_12px_rgba(52,211,153,0.65)]" />
          <h2
            id="accueil-radar-titre"
            className="bg-gradient-to-r from-white via-emerald-100 to-amber-200 bg-clip-text font-display text-lg font-[850] tracking-tight text-transparent sm:text-xl"
          >
            {t("accueil.dragonRadar.title")}
          </h2>
        </div>

        <div className="relative z-10 my-4 flex items-center gap-4">
          {/* Animated circular Dragon Radar */}
          <div
            aria-hidden
            className="relative size-28 shrink-0 overflow-hidden rounded-full border-2 border-emerald-300/60 bg-emerald-950/90 shadow-[0_0_28px_-6px_rgba(16,185,129,0.6),inset_0_0_18px_rgba(16,185,129,0.35)]"
          >
            <svg viewBox="0 0 100 100" className="h-full w-full">
              <circle
                cx="50"
                cy="50"
                r="34"
                fill="none"
                stroke="rgba(52,211,153,0.28)"
                strokeWidth="0.7"
              />
              <circle
                cx="50"
                cy="50"
                r="18"
                fill="none"
                stroke="rgba(52,211,153,0.28)"
                strokeWidth="0.7"
              />
              <line
                x1="50"
                y1="0"
                x2="50"
                y2="100"
                stroke="rgba(52,211,153,0.25)"
                strokeWidth="0.7"
              />
              <line
                x1="0"
                y1="50"
                x2="100"
                y2="50"
                stroke="rgba(52,211,153,0.25)"
                strokeWidth="0.7"
              />
              <polygon points="50,45 47,53 53,53" fill="#ef4444" />
            </svg>
            <div className="home-radar-beam" />
            {RADAR_BLIPS.map((blip) => (
              <span
                key={`${blip.x}-${blip.y}`}
                className="home-radar-blip"
                style={{ left: `${blip.x}%`, top: `${blip.y}%`, animationDelay: blip.delay }}
              />
            ))}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-sm font-extrabold text-white">{t("accueil.dragonRadar.subtitle")}</p>
            <p className="text-xs leading-relaxed text-white/70">
              {t("accueil.dragonRadar.description")}
            </p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
          <Link
            href="/community"
            className={`inline-flex min-h-10 items-center rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 px-4 text-xs font-extrabold text-black shadow-[0_6px_18px_-6px_rgba(52,211,153,0.55)] transition-[transform,filter] duration-150 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97] motion-reduce:transition-none ${focusRing}`}
          >
            {t("accueil.dragonRadar.huntCta")}
          </Link>
          <Link
            href="/tierlists"
            className={`inline-flex min-h-10 items-center rounded-full border border-white/15 bg-white/[0.05] px-4 text-xs font-bold text-white/85 transition-colors hover:border-amber-300 hover:text-amber-200 ${focusRing}`}
          >
            {t("accueil.dragonRadar.tierlistsCta")}
          </Link>
        </div>
      </section>
    </div>
  );
}
