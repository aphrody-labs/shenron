import { DragonBall } from "@aphrody/shenron-ui/toriyama";
import { T } from "@/components/T";
import type { VipTierLevel } from "@/lib/billing-catalog";

/**
 * Reusable VIP supporter badge rendered on profiles, the leaderboard, and tier lists.
 * Uses `<T>` so it stays safe inside both cached server components and client previews.
 */
export function VipBadge({
  tier,
  compact = false,
  className = "",
}: {
  tier: VipTierLevel;
  compact?: boolean;
  className?: string;
}) {
  const isAnnual = tier === "annual";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-bold tracking-wide ${
        isAnnual
          ? "border-dbz-yellow/70 bg-dbz-yellow/15 text-dbz-yellow"
          : "border-dbz-orange/65 bg-dbz-orange/15 text-dbz-orange"
      } ${compact ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs"} ${className}`}
    >
      <span aria-hidden className="inline-flex shrink-0 items-center">
        <DragonBall stars={isAnnual ? 7 : 4} size={compact ? 12 : 14} decorative />
      </span>
      <span>
        <T k={isAnnual ? "billing.vip.badgeAnnual" : "billing.vip.badgeMonthly"} />
      </span>
    </span>
  );
}
