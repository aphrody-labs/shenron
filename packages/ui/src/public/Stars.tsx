/* oxlint-disable jsx-a11y/prefer-tag-over-role -- behavior-preserving legacy pattern, reviewed */
/**
 * Affichage / saisie d'étoiles sur 10 par demi-étoiles (5 étoiles SVG).
 * Présentation pure + mode interactif (1 = 0,5 ★ … 10 = 5 ★).
 */
"use client";

import { useTranslations } from "use-intl";

type StarsProps = {
  /** Score on the 0–10 scale (fractional averages supported; 5 full stars = 10/10). */
  value: number;
  /** Taille visuelle. */
  size?: "sm" | "md" | "lg";
  /** Si true, chaque demi-étoile (1..10) est cliquable. */
  interactive?: boolean;
  /** Hover preview (0–10). */
  hover?: number | null;
  onHover?: (n: number | null) => void;
  onSelect?: (n: number) => void;
  /** Label accessibilité. */
  label?: string;
  className?: string;
};

const SIZE = {
  sm: "h-3.5 w-3.5",
  md: "h-5 w-5",
  lg: "h-7 w-7",
} as const;

function StarIcon({
  fill,
  className,
}: {
  /** 0 = empty, 0.5 = half star, 1 = full star (clipped smoothly for averages). */
  fill: number;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(1, fill)) * 100;
  return (
    <span className={`relative inline-block ${className ?? ""}`} aria-hidden>
      {/* Contour vide */}
      <svg viewBox="0 0 24 24" className="absolute inset-0 text-white/20" fill="currentColor">
        <path d="M12 2.5l2.9 6.1 6.7.9-4.9 4.6 1.3 6.6L12 17.5 6 20.7l1.3-6.6L2.4 9.5l6.7-.9L12 2.5z" />
      </svg>
      {/* Remplissage orange (clippé au pourcentage exact pour les demi-étoiles et moyennes) */}
      <span className="absolute inset-0 overflow-hidden" style={{ width: `${pct}%` }}>
        <svg viewBox="0 0 24 24" className="h-full w-auto text-dbz-orange" fill="currentColor">
          <path d="M12 2.5l2.9 6.1 6.7.9-4.9 4.6 1.3 6.6L12 17.5 6 20.7l1.3-6.6L2.4 9.5l6.7-.9L12 2.5z" />
        </svg>
      </span>
    </span>
  );
}

export function Stars({
  value,
  size = "md",
  interactive = false,
  hover = null,
  onHover,
  onSelect,
  label,
  className = "",
}: StarsProps) {
  const t = useTranslations("kit.stars");
  const name = label ?? t("label");
  const displayScore = hover != null ? hover : value;
  const displayStars = displayScore / 2;
  const sz = SIZE[size];

  return (
    <div
      className={`inline-flex items-center gap-0.5 ${className}`}
      role={interactive ? "radiogroup" : "img"}
      aria-label={
        interactive
          ? name
          : t("valueLabel", {
              label: name,
              value: value > 0 ? value.toFixed(1).replace(/\.0$/, "") : "—",
            })
      }
      onMouseLeave={interactive ? () => onHover?.(null) : undefined}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, displayStars - (n - 1)));
        if (!interactive) {
          return <StarIcon key={n} fill={fill} className={sz} />;
        }
        const halfScore = n * 2 - 1;
        const fullScore = n * 2;
        const interactiveFill = fill >= 0.75 ? 1 : fill >= 0.25 ? 0.5 : 0;
        return (
          <span
            key={n}
            className="relative inline-grid min-h-11 min-w-11 place-items-center rounded-lg transition-transform hover:scale-110"
          >
            <StarIcon fill={interactiveFill} className={sz} />
            <button
              type="button"
              role="radio"
              aria-checked={Math.round(value) === halfScore}
              aria-label={t("scoreOutOfTen", { score: halfScore })}
              className="absolute inset-y-0 left-0 w-1/2 cursor-pointer rounded-l-lg focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange"
              onMouseEnter={() => onHover?.(halfScore)}
              onFocus={() => onHover?.(halfScore)}
              onBlur={() => onHover?.(null)}
              onClick={() => onSelect?.(halfScore)}
            />
            <button
              type="button"
              role="radio"
              aria-checked={Math.round(value) === fullScore}
              aria-label={t("scoreOutOfTen", { score: fullScore })}
              className="absolute inset-y-0 right-0 w-1/2 cursor-pointer rounded-r-lg focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange"
              onMouseEnter={() => onHover?.(fullScore)}
              onFocus={() => onHover?.(fullScore)}
              onBlur={() => onHover?.(null)}
              onClick={() => onSelect?.(fullScore)}
            />
          </span>
        );
      })}
    </div>
  );
}

/** Badge compact moyenne /10 + count (listes / cartes). */
export function RatingBadge({
  average,
  count,
  className = "",
}: {
  average: number;
  count: number;
  className?: string;
}) {
  const t = useTranslations("kit.stars");
  if (count <= 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-display tracking-wide text-white/50 ${className}`}
      >
        <span className="text-white/25">★</span> {t("notRated")}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[12px] font-display font-semibold text-dbz-orange ${className}`}
      title={t("ratingCount", { count })}
    >
      <span aria-hidden>★</span>
      <span className="tabular-nums text-white">{average.toFixed(1)}/10</span>
      <span className="text-white/50 font-normal">({count})</span>
    </span>
  );
}
