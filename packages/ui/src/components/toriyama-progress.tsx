/* oxlint-disable jsx-a11y/prefer-tag-over-role -- behavior-preserving legacy pattern, reviewed */
/**
 * ToriyamaProgress — Ki Energy & Battle Charge Progress Bar Primitive.
 * Features comic cell-shading, sparkling Ki aura gradient, and authentic ink borders.
 */

export interface ToriyamaProgressProps {
  value?: number;
  max?: number;
  variant?: "ki" | "scouter" | "majin" | "capsule";
  showLabel?: boolean;
  label?: string;
  className?: string;
}

const PROGRESS_STYLES = {
  ki: {
    bar: "bg-gradient-to-r from-[var(--color-toriyama-orange)] via-[var(--color-toriyama-gold)] to-white",
    glow: "shadow-[0_0_10px_rgba(255,215,0,0.6)]",
    text: "text-[var(--color-toriyama-gold)]",
  },
  scouter: {
    bar: "bg-[var(--color-toriyama-scouter-green)]",
    glow: "shadow-[0_0_10px_rgba(0,255,102,0.6)]",
    text: "text-[var(--color-toriyama-scouter-green)]",
  },
  majin: {
    bar: "bg-gradient-to-r from-[var(--color-aura-beast-outer)] via-[var(--color-aura-beast-spark)] to-white",
    glow: "shadow-[0_0_10px_rgba(247,37,133,0.6)]",
    text: "text-[var(--color-aura-beast-spark)]",
  },
  capsule: {
    bar: "bg-gradient-to-r from-[var(--color-toriyama-blue)] to-[var(--color-toriyama-capsule)]",
    glow: "shadow-[0_0_10px_rgba(0,180,216,0.6)]",
    text: "text-[var(--color-toriyama-capsule)]",
  },
};

export function ToriyamaProgress({
  value = 0,
  max = 100,
  variant = "ki",
  showLabel = true,
  label = "Charge de Ki",
  className = "",
}: ToriyamaProgressProps) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const clamped = Number.isFinite(value) ? Math.min(safeMax, Math.max(0, value)) : 0;
  const percentage = Math.round((clamped / safeMax) * 100);
  const style = PROGRESS_STYLES[variant] ?? PROGRESS_STYLES.ki;

  return (
    <div className={`flex flex-col gap-1.5 select-none ${className}`}>
      {showLabel && (
        <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider">
          <span className="text-[var(--color-muted-foreground)]">{label}</span>
          <span className={`font-mono font-black ${style.text}`}>{percentage}%</span>
        </div>
      )}
      <div
        className="w-full h-4 bg-dbz-card border-2 border-[var(--color-toriyama-ink)] shadow-[2px_2px_0px_var(--color-toriyama-ink)] p-0.5 overflow-hidden"
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
      >
        <div
          className={`h-full transition-all duration-300 ${style.bar} ${style.glow}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
