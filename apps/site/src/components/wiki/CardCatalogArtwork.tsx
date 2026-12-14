"use client";

import { useEffect, useRef, useState } from "react";

export function normalizeCardImageSrc(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) return trimmed;
  return `/${trimmed.replace(/^\.\//, "")}`;
}

export function CardCatalogArtwork({
  src,
  alt,
  cardNumber,
  rarity,
  width,
  height,
  priority = false,
  accentGradient = "from-[var(--brand-orange)]/20 via-transparent to-[var(--brand-gold)]/15",
}: {
  src?: string | null;
  alt: string;
  cardNumber: string;
  rarity?: string | null;
  width?: number | null;
  height?: number | null;
  priority?: boolean;
  accentGradient?: string;
}) {
  const normalizedSrc = normalizeCardImageSrc(src);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    normalizedSrc ? "loading" : "error",
  );

  useEffect(() => {
    if (!normalizedSrc) {
      setStatus("error");
      return;
    }
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) {
      setStatus("loaded");
      return;
    }
    setStatus("loading");
  }, [normalizedSrc]);

  const aspectRatio = width && height ? `${width} / ${height}` : "3 / 4";

  return (
    <div
      className="relative w-full overflow-hidden border-b border-border/70 bg-background"
      style={{ aspectRatio }}
    >
      {normalizedSrc && status !== "error" ? (
        <>
          {status === "loading" && (
            <div
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-gradient-to-br from-muted/60 via-card to-muted/30 motion-reduce:animate-none"
            />
          )}
          <img
            ref={imgRef}
            src={normalizedSrc}
            alt={alt}
            width={width ?? undefined}
            height={height ?? undefined}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            onLoad={(event) => {
              setStatus(event.currentTarget.naturalWidth > 0 ? "loaded" : "error");
            }}
            onError={() => {
              setStatus("error");
            }}
            className={`absolute inset-0 h-full w-full object-contain transition-[opacity,transform] duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
              status === "loaded" ? "opacity-100" : "opacity-0"
            }`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-tr from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full motion-reduce:hidden"
          />
        </>
      ) : (
        <div
          role="img"
          aria-label={alt}
          className={`relative grid h-full w-full place-items-center bg-gradient-to-br ${accentGradient} p-4 text-center`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 rounded-lg border border-[var(--brand-gold)]/25 bg-[radial-gradient(circle_at_50%_38%,color-mix(in_srgb,var(--brand-orange)_16%,transparent),transparent_72%)] transition-colors duration-300 group-hover:border-[var(--brand-gold)]/55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-tr from-transparent via-white/10 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full motion-reduce:hidden"
          />
          <div className="relative z-[1] flex flex-col items-center gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              className="h-11 w-11 text-[var(--brand-orange)]/75 transition-transform duration-300 group-hover:scale-110 group-hover:text-[var(--brand-gold)] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              fill="none"
            >
              <circle
                cx="32"
                cy="32"
                r="26"
                stroke="currentColor"
                strokeWidth="2.5"
                fill="currentColor"
                fillOpacity="0.08"
              />
              <path
                d="M20 24c3-5 8-8 14-8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeOpacity="0.55"
              />
              <polygon
                points="23,23 24.4,26.2 27.8,26.5 25.2,28.7 26,32 23,30.2 20,32 20.8,28.7 18.2,26.5 21.6,26.2"
                fill="var(--brand-red)"
                fillOpacity="0.8"
              />
              <polygon
                points="41,23 42.4,26.2 45.8,26.5 43.2,28.7 44,32 41,30.2 38,32 38.8,28.7 36.2,26.5 39.6,26.2"
                fill="var(--brand-red)"
                fillOpacity="0.8"
              />
              <polygon
                points="23,39 24.4,42.2 27.8,42.5 25.2,44.7 26,48 23,46.2 20,48 20.8,44.7 18.2,42.5 21.6,42.2"
                fill="var(--brand-red)"
                fillOpacity="0.8"
              />
              <polygon
                points="41,39 42.4,42.2 45.8,42.5 43.2,44.7 44,48 41,46.2 38,48 38.8,44.7 36.2,42.5 39.6,42.2"
                fill="var(--brand-red)"
                fillOpacity="0.8"
              />
            </svg>
            <span className="rounded-md border border-[var(--brand-gold)]/35 bg-card/90 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-foreground shadow-xs">
              {cardNumber}
            </span>
            {rarity && (
              <span className="rounded-full border border-[var(--brand-orange)]/40 bg-[var(--brand-orange)]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[var(--brand-gold)]">
                {rarity}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
