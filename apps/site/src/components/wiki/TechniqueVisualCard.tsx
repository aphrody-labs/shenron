"use client";
// SPDX-License-Identifier: Apache-2.0
import Image from "next/image";
import { assetUrl } from "@/lib/assets";

export interface TechniquePalette {
  border: string;
  hoverBorder: string;
  glow: string;
  badge: string;
  accentText: string;
  ringStroke: string;
  kanji: string;
}

const PALETTES: Record<string, TechniquePalette> = {
  ki_blast: {
    border: "border-sky-500/25",
    hoverBorder: "group-hover/card:border-sky-400/70",
    glow: "from-sky-500/20 via-blue-600/10 to-transparent",
    badge: "border-sky-400/35 bg-sky-500/15 text-sky-300",
    accentText: "text-sky-300",
    ringStroke: "#38bdf8",
    kanji: "気",
  },
  transformation: {
    border: "border-amber-400/30",
    hoverBorder: "group-hover/card:border-amber-300/80",
    glow: "from-amber-400/25 via-orange-500/10 to-transparent",
    badge: "border-amber-400/40 bg-amber-500/15 text-amber-200",
    accentText: "text-amber-300",
    ringStroke: "#fbbf24",
    kanji: "変",
  },
  fusion: {
    border: "border-fuchsia-400/25",
    hoverBorder: "group-hover/card:border-fuchsia-300/75",
    glow: "from-fuchsia-500/20 via-amber-500/10 to-transparent",
    badge: "border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-200",
    accentText: "text-fuchsia-300",
    ringStroke: "#e879f9",
    kanji: "合",
  },
  sceau: {
    border: "border-violet-400/25",
    hoverBorder: "group-hover/card:border-violet-300/75",
    glow: "from-violet-500/20 via-indigo-600/10 to-transparent",
    badge: "border-violet-400/35 bg-violet-500/15 text-violet-200",
    accentText: "text-violet-300",
    ringStroke: "#a78bfa",
    kanji: "封",
  },
  combat: {
    border: "border-orange-500/25",
    hoverBorder: "group-hover/card:border-orange-400/75",
    glow: "from-orange-500/20 via-red-600/10 to-transparent",
    badge: "border-orange-400/35 bg-orange-500/15 text-orange-200",
    accentText: "text-orange-300",
    ringStroke: "#fb923c",
    kanji: "闘",
  },
  support: {
    border: "border-emerald-400/25",
    hoverBorder: "group-hover/card:border-emerald-300/75",
    glow: "from-emerald-500/20 via-teal-600/10 to-transparent",
    badge: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
    accentText: "text-emerald-300",
    ringStroke: "#34d399",
    kanji: "援",
  },
  deplacement: {
    border: "border-cyan-400/25",
    hoverBorder: "group-hover/card:border-cyan-300/75",
    glow: "from-cyan-500/20 via-teal-600/10 to-transparent",
    badge: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
    accentText: "text-cyan-300",
    ringStroke: "#22d3ee",
    kanji: "瞬",
  },
};

const DEFAULT_PALETTE: TechniquePalette = {
  border: "border-dbz-orange/25",
  hoverBorder: "group-hover/card:border-dbz-orange/75",
  glow: "from-dbz-orange/20 via-amber-600/10 to-transparent",
  badge: "border-dbz-orange/35 bg-dbz-orange/15 text-orange-200",
  accentText: "text-dbz-orange",
  ringStroke: "#f97316",
  kanji: "武",
};

export function techniquePalette(type: string | null | undefined): TechniquePalette {
  const key = (type ?? "").toLowerCase();
  if (key.includes("transfo") || key.includes("etat") || key.includes("forme"))
    return PALETTES.transformation!;
  if (key.includes("fusion")) return PALETTES.fusion!;
  if (key.includes("magie") || key.includes("sceau") || key.includes("divin"))
    return PALETTES.sceau!;
  if (key.includes("soin") || key.includes("support") || key.includes("telepath"))
    return PALETTES.support!;
  if (key.includes("deplac") || key.includes("vitesse") || key.includes("teleport"))
    return PALETTES.deplacement!;
  if (key.includes("phys") || key.includes("combat") || key.includes("martial"))
    return PALETTES.combat!;
  if (key.includes("ki") || key.includes("energ") || key.includes("rayon") || key.includes("vague"))
    return PALETTES.ki_blast!;
  return DEFAULT_PALETTE;
}

const MATCHED_SVG_ICONS: Array<[RegExp, string]> = [
  [/kamehameha/i, "/techniques/kamehameha.svg"],
  [/genkidama|genki\s*dama/i, "/techniques/genkidama.svg"],
  [/kienzan|destructo/i, "/techniques/kienzan.svg"],
  [/makank/i, "/techniques/makankosappo.svg"],
  [/final\s*flash/i, "/techniques/final-flash.svg"],
  [/big\s*bang/i, "/techniques/big-bang.svg"],
  [/garric|galick/i, "/techniques/canon-garric.svg"],
  [/shin[\s-]*kikoho/i, "/techniques/shin-kikoho.svg"],
  [/kikoho/i, "/techniques/kikoho.svg"],
  [/masenko/i, "/techniques/masenko.svg"],
  [/mafuba/i, "/techniques/mafuba.svg"],
  [/kaioken/i, "/techniques/kaioken.svg"],
  [/dodompa|dodonpa/i, "/techniques/dodompa.svg"],
  [/teleport|shunkan/i, "/techniques/teleportation.svg"],
  [/sokidan/i, "/techniques/sokidan.svg"],
  [/morsure|taiyoken|tayoken/i, "/techniques/morsure-du-soleil.svg"],
  [/super\s*saiy/i, "/techniques/super-saiyen.svg"],
  [/fantome|kamikaze/i, "/techniques/super-fantomes-kamikazes.svg"],
  [/beignet|galactic\s*donut/i, "/techniques/beignets-galactiques.svg"],
  [/loup|roga\s*fufu/i, "/techniques/technique-du-loup.svg"],
  [/boule\s*de\s*la\s*mort|death\s*ball/i, "/techniques/boule-de-la-mort.svg"],
  [/grenade/i, "/techniques/grenade-infernale.svg"],
  [/echange|body\s*change/i, "/techniques/echange-des-corps.svg"],
  [/remanente|zanzoken/i, "/techniques/image-remanente.svg"],
  [/oculaire|eye\s*laser/i, "/techniques/rayon-oculaire.svg"],
  [/autodestruction/i, "/techniques/autodestruction.svg"],
  [/dynamite/i, "/techniques/dynamite-kick.svg"],
];

function matchTechniqueSvg(name: string, slug: string): string | null {
  const haystack = `${slug} ${name}`;
  for (const [re, path] of MATCHED_SVG_ICONS) {
    if (re.test(haystack)) return path;
  }
  return null;
}

export function TechniqueVisualFallback({
  name,
  nameJa,
  slug,
  type,
}: {
  name: string;
  nameJa?: string | null;
  slug: string;
  type: string | null;
}) {
  const palette = techniquePalette(type);
  const svgIcon = matchTechniqueSvg(name, slug);

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0a0c14] p-4 select-none">
      {/* Radial Ki Aura */}
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${palette.glow} opacity-80 transition-opacity duration-500 group-hover/card:opacity-100 motion-reduce:transition-none`}
      />
      {/* Rotating Sacred Dragon Ball Aura Ring (GPU transform only) */}
      <svg
        viewBox="0 0 120 120"
        aria-hidden="true"
        className="pointer-events-none absolute h-36 w-36 opacity-20 transition-transform duration-700 group-hover/card:scale-110 group-hover/card:opacity-40 animate-[spin_28s_linear_infinite] motion-reduce:animate-none motion-reduce:transition-none"
      >
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke={palette.ringStroke}
          strokeWidth="1.2"
          strokeDasharray="6 5"
        />
        <circle
          cx="60"
          cy="60"
          r="40"
          fill="none"
          stroke={palette.ringStroke}
          strokeWidth="0.8"
          strokeDasharray="2 6"
        />
      </svg>

      {/* Watermark Kanji */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-2.5 top-2 font-serif text-2xl font-black opacity-20 ${palette.accentText}`}
      >
        {palette.kanji}
      </span>

      {/* Center Emblem (either matched technique SVG or crisp energy emblem) */}
      <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-black/50 shadow-inner transition-transform duration-500 group-hover/card:scale-110 motion-reduce:transition-none">
        {svgIcon ? (
          <Image
            src={assetUrl(svgIcon)}
            alt=""
            width={56}
            height={56}
            unoptimized
            className="h-14 w-14 object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.22)]"
          />
        ) : (
          <svg viewBox="0 0 64 64" aria-hidden="true" className="h-12 w-12">
            <defs>
              <radialGradient id={`ki-${slug}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="45%" stopColor={palette.ringStroke} stopOpacity="0.85" />
                <stop offset="100%" stopColor={palette.ringStroke} stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="32" cy="32" r="24" fill={`url(#ki-${slug})`} />
            <path
              d="M32 10 L36 26 L52 24 L39 34 L48 48 L32 39 L16 48 L25 34 L12 24 L28 26 Z"
              fill="#ffffff"
              fillOpacity="0.9"
            />
          </svg>
        )}
      </div>

      {nameJa && (
        <p className="relative z-10 mt-3 max-w-full truncate font-mono text-[11px] font-medium text-white/65">
          {nameJa}
        </p>
      )}
    </div>
  );
}
