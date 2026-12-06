"use client";
// SPDX-License-Identifier: Apache-2.0

export interface ItemPalette {
  border: string;
  hoverBorder: string;
  glow: string;
  badge: string;
  accent: string;
  stroke: string;
  kanji: string;
}

const ITEM_PALETTES: Record<string, ItemPalette> = {
  technologie: {
    border: "border-sky-500/25",
    hoverBorder: "hover:border-sky-400/70",
    glow: "from-sky-500/20 via-blue-600/10 to-transparent",
    badge: "border-sky-400/35 bg-sky-500/15 text-sky-200",
    accent: "text-sky-300",
    stroke: "#38bdf8",
    kanji: "科",
  },
  relique_magique: {
    border: "border-amber-400/30",
    hoverBorder: "hover:border-amber-300/75",
    glow: "from-amber-400/25 via-orange-500/10 to-transparent",
    badge: "border-amber-400/40 bg-amber-500/15 text-amber-200",
    accent: "text-amber-300",
    stroke: "#fbbf24",
    kanji: "神",
  },
  vehicule: {
    border: "border-orange-500/25",
    hoverBorder: "hover:border-orange-400/75",
    glow: "from-orange-500/20 via-amber-600/10 to-transparent",
    badge: "border-orange-400/35 bg-orange-500/15 text-orange-200",
    accent: "text-orange-300",
    stroke: "#fb923c",
    kanji: "飛",
  },
  armement: {
    border: "border-rose-500/25",
    hoverBorder: "hover:border-rose-400/75",
    glow: "from-rose-500/20 via-red-600/10 to-transparent",
    badge: "border-rose-400/35 bg-rose-500/15 text-rose-200",
    accent: "text-rose-300",
    stroke: "#f43f5e",
    kanji: "剣",
  },
  medical: {
    border: "border-emerald-400/25",
    hoverBorder: "hover:border-emerald-300/75",
    glow: "from-emerald-500/20 via-teal-600/10 to-transparent",
    badge: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
    accent: "text-emerald-300",
    stroke: "#34d399",
    kanji: "仙",
  },
};

export function itemPalette(category: string | null | undefined): ItemPalette {
  return ITEM_PALETTES[category ?? ""] ?? ITEM_PALETTES.relique_magique!;
}

function ItemCategorySvg({
  category,
  slug,
  stroke,
}: {
  category: string;
  slug: string;
  stroke: string;
}) {
  const s = `${slug} ${category}`.toLowerCase();
  if (s.includes("radar") || s.includes("scouter") || s.includes("detect")) {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true" className="h-14 w-14">
        <circle cx="32" cy="32" r="22" fill="#0b1824" stroke={stroke} strokeWidth="2.5" />
        <circle
          cx="32"
          cy="32"
          r="14"
          fill="none"
          stroke={stroke}
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <line
          x1="32"
          y1="10"
          x2="32"
          y2="54"
          stroke={stroke}
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <line
          x1="10"
          y1="32"
          x2="54"
          y2="32"
          stroke={stroke}
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <polygon points="32,27 36,35 28,35" fill="#fbbf24" />
        <circle cx="41" cy="22" r="2.5" fill="#facc15" />
      </svg>
    );
  }
  if (category === "medical" || s.includes("senzu")) {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true" className="h-14 w-14">
        <ellipse cx="32" cy="34" rx="16" ry="11" fill="#15803d" stroke={stroke} strokeWidth="2" />
        <path
          d="M22 30 C27 25, 37 25, 42 30"
          fill="none"
          stroke="#86efac"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="39" cy="21" r="4" fill="#34d399" fillOpacity="0.35" />
      </svg>
    );
  }
  if (category === "technologie" || s.includes("capsule")) {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true" className="h-14 w-14">
        <rect
          x="20"
          y="12"
          width="24"
          height="40"
          rx="12"
          fill="#0f172a"
          stroke={stroke}
          strokeWidth="2.5"
        />
        <path d="M20 32 H44" stroke={stroke} strokeWidth="2" />
        <rect x="20" y="12" width="24" height="20" rx="12" fill={stroke} fillOpacity="0.28" />
        <circle cx="32" cy="22" r="4.5" fill="#ffffff" fillOpacity="0.85" />
      </svg>
    );
  }
  if (category === "vehicule" || s.includes("vaisseau") || s.includes("pod")) {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true" className="h-14 w-14">
        <circle cx="32" cy="32" r="20" fill="#181210" stroke={stroke} strokeWidth="2.5" />
        <ellipse
          cx="32"
          cy="29"
          rx="11"
          ry="7"
          fill={stroke}
          fillOpacity="0.35"
          stroke={stroke}
          strokeWidth="1.5"
        />
        <path d="M16 42 Q32 48 48 42" fill="none" stroke={stroke} strokeWidth="2" />
      </svg>
    );
  }
  if (category === "armement" || s.includes("epee") || s.includes("baton")) {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true" className="h-14 w-14">
        <path d="M18 46 L46 18" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
        <path d="M23 35 L29 41" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
        <circle cx="47" cy="17" r="3.5" fill="#ffffff" fillOpacity="0.9" />
      </svg>
    );
  }
  // Default: 4-Star Dragon Ball
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="h-14 w-14">
      <defs>
        <radialGradient id={`db-${slug}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="20" fill={`url(#db-${slug})`} stroke="#fde047" strokeWidth="1.5" />
      <circle cx="26" cy="27" r="2.2" fill="#dc2626" />
      <circle cx="38" cy="27" r="2.2" fill="#dc2626" />
      <circle cx="26" cy="37" r="2.2" fill="#dc2626" />
      <circle cx="38" cy="37" r="2.2" fill="#dc2626" />
    </svg>
  );
}

export function ItemVisualFallback({
  category,
  slug,
  nameJa,
}: {
  category: string;
  slug: string;
  nameJa?: string | null;
}) {
  const palette = itemPalette(category);
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0a0c14] p-3 select-none">
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${palette.glow} opacity-80 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none`}
      />
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="pointer-events-none absolute h-28 w-28 opacity-20 transition-transform duration-700 group-hover:scale-110 animate-[spin_30s_linear_infinite] motion-reduce:animate-none motion-reduce:transition-none"
      >
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke={palette.stroke}
          strokeWidth="1.2"
          strokeDasharray="5 5"
        />
      </svg>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-2.5 top-1.5 font-serif text-xl font-black opacity-20 ${palette.accent}`}
      >
        {palette.kanji}
      </span>
      <div className="relative z-10 transition-transform duration-500 group-hover:scale-110 motion-reduce:transition-none">
        <ItemCategorySvg category={category} slug={slug} stroke={palette.stroke} />
      </div>
      {nameJa && (
        <p className="relative z-10 mt-1 max-w-full truncate font-mono text-[10px] text-white/60">
          {nameJa}
        </p>
      )}
    </div>
  );
}
