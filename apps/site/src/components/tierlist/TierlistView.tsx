import { assetUrl } from "@/lib/assets";
import type { TierlistTier } from "@/db/schema";

/**
 * Rendu lecture seule d'une tierlist (pages publiques, aperçu d'index et profil).
 * Composant présentation pur (pas de `use client`) → rendu côté serveur.
 */
export function TierlistView({
  tiers,
  compact = false,
}: {
  tiers: TierlistTier[];
  compact?: boolean;
}) {
  const cell = compact
    ? "h-10 w-10 rounded-md"
    : "h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem] rounded-lg";
  const label = compact ? "w-10 text-sm" : "w-16 sm:w-20 text-lg sm:text-xl";
  const displayedTiers = compact ? tiers.slice(0, 5) : tiers;

  return (
    <div className="flex flex-col gap-1.5">
      {displayedTiers.map((t) => (
        <div
          key={t.id}
          className="flex overflow-hidden rounded-xl border border-white/12 bg-black/35"
        >
          <div
            className={`flex ${label} shrink-0 flex-col items-center justify-center px-1 py-1 text-center font-black text-black/85 shadow-[inset_0_1px_0_rgba(255,255,255,.35)]`}
            style={{ background: t.color }}
          >
            <span className="leading-tight">{t.label}</span>
            {!compact && (
              <span className="mt-0.5 rounded-full bg-black/20 px-1.5 text-[10px] font-bold text-black/80">
                {t.items.length}
              </span>
            )}
          </div>
          <div className="flex flex-1 flex-wrap content-start gap-1.5 p-1.5">
            {(compact ? t.items.slice(0, 8) : t.items).map((it) => (
              <span
                key={it.id}
                title={it.label}
                className={`group relative block ${cell} shrink-0 overflow-hidden border border-white/12 bg-gradient-to-b from-white/10 to-black/60 transition-transform duration-150 ${
                  compact ? "" : "hover:z-10 hover:scale-105 hover:border-dbz-orange/60"
                }`}
              >
                {it.image ? (
                  <>
                    <img
                      src={assetUrl(it.image)}
                      alt={it.label}
                      loading="lazy"
                      className="h-full w-full object-cover object-top"
                    />
                    {!compact && (
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/95 via-black/70 to-transparent px-1 pb-0.5 pt-3 text-center text-[10px] font-semibold leading-tight text-white opacity-0 transition-opacity group-hover:opacity-100">
                        {it.label}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_top,rgba(243,132,24,.22),rgba(12,12,16,.9))] px-0.5 text-center">
                    <span className="font-saiyan text-xs leading-none text-dbz-amber/90">
                      {it.label.slice(0, 2).toUpperCase()}
                    </span>
                    {!compact && (
                      <span className="mt-0.5 line-clamp-2 text-[9px] font-semibold leading-tight text-white/80">
                        {it.label}
                      </span>
                    )}
                  </span>
                )}
              </span>
            ))}
            {compact && t.items.length > 8 && (
              <span className="flex h-10 items-center rounded-md border border-white/10 bg-white/5 px-2 text-[11px] font-bold text-white/60">
                +{t.items.length - 8}
              </span>
            )}
            {t.items.length === 0 && (
              <span className="self-center px-2 py-1 text-[11px] italic text-white/35">—</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
