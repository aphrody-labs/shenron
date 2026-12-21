// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./card-catalog.css";
import {
  type CardCollectionStatus,
  getRarityTheme,
  isLandscapeDimensions,
  isSquareDimensions,
  normalizeCardImageSrc,
  readCardCollection,
  writeCardCollection,
} from "./card-catalog-theme";

export type CardDetailShowcaseProps = {
  cardId: string;
  displayName: string;
  cardNumber: string;
  rarity: string | null;
  seriesName: string;
  setName: string;
  frontImageUrl: string | null;
  frontImageWidth: number | null;
  frontImageHeight: number | null;
  backImageUrl: string | null;
  labels: {
    front: string;
    back: string;
    flipCard: string;
    rotateCard: string;
    zoomCard: string;
    closeZoom: string;
    collectionOwned: string;
    collectionDuplicate: string;
    collectionWishlist: string;
    backPlaceholderNote: string;
  };
};

export function CardDetailShowcase({
  cardId,
  displayName,
  cardNumber,
  rarity,
  seriesName,
  setName,
  frontImageUrl,
  frontImageWidth,
  frontImageHeight,
  backImageUrl,
  labels,
}: CardDetailShowcaseProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frontSrc = normalizeCardImageSrc(frontImageUrl);
  const backSrc = normalizeCardImageSrc(backImageUrl);
  const [flipped, setFlipped] = useState(false);
  const [rotated, setRotated] = useState(() =>
    isLandscapeDimensions(frontImageWidth, frontImageHeight),
  );
  const [zoomed, setZoomed] = useState(false);
  const [frontError, setFrontError] = useState(false);
  const [backError, setBackError] = useState(false);
  const [collectionStatus, setCollectionStatus] = useState<CardCollectionStatus | undefined>(
    undefined,
  );
  const theme = getRarityTheme(rarity);

  useEffect(() => {
    const map = readCardCollection();
    setCollectionStatus(map[cardId]);
    setRotated(isLandscapeDimensions(frontImageWidth, frontImageHeight));
    setFlipped(false);
  }, [cardId, frontImageWidth, frontImageHeight]);

  const setStatus = useCallback(
    (nextStatus: CardCollectionStatus) => {
      const current = readCardCollection();
      if (current[cardId] === nextStatus) {
        delete current[cardId];
        writeCardCollection(current);
        setCollectionStatus(undefined);
      } else {
        current[cardId] = nextStatus;
        writeCardCollection(current);
        setCollectionStatus(nextStatus);
      }
    },
    [cardId],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (flipped) return;
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      el.style.setProperty("--rx", `${((0.5 - py) * 16).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${((px - 0.5) * 18).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    },
    [flipped],
  );

  const handlePointerLeave = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--mx", "50%");
    el.style.setProperty("--my", "50%");
  }, []);

  const activeZoomSrc = flipped && backSrc && !backError ? backSrc : frontSrc;
  const isSquare = isSquareDimensions(frontImageWidth, frontImageHeight);
  const hasRealBack = Boolean(backSrc && !backError);

  return (
    <div className="space-y-4">
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`dbfr-card-stage mx-auto w-full max-w-[360px] ${
          isSquare ? "aspect-square" : "aspect-[59/86]"
        }`}
      >
        <div data-flipped={flipped ? "true" : "false"} className="dbfr-card-flip-inner rounded-2xl">
          {/* Front Face */}
          <div
            className={`dbfr-card-face dbfr-card-sheen overflow-hidden rounded-2xl border-2 bg-slate-950 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)] ${theme.border}`}
          >
            {frontSrc && !frontError ? (
              <img
                src={frontSrc}
                alt={`${displayName} — ${labels.front}`}
                width={frontImageWidth ?? undefined}
                height={frontImageHeight ?? undefined}
                onError={() => setFrontError(true)}
                className={
                  rotated
                    ? "dbfr-card-img-rotated"
                    : "absolute inset-0 h-full w-full object-cover object-center"
                }
              />
            ) : (
              <div
                className={`grid h-full w-full place-items-center bg-gradient-to-br ${theme.placeholderGradient} p-6 text-center`}
              >
                <div className="space-y-3">
                  <p className="font-mono text-2xl font-black text-amber-300">#{cardNumber}</p>
                  <p className="text-sm font-semibold text-white/80">{displayName}</p>
                </div>
              </div>
            )}
            <div
              aria-hidden="true"
              className={`dbfr-card-holo pointer-events-none absolute inset-0 ${
                theme.isPrism ? "dbfr-card-holo-prism" : ""
              }`}
            />
          </div>

          {/* Back Face */}
          <div
            className={`dbfr-card-face dbfr-card-face-back overflow-hidden rounded-2xl border-2 bg-slate-950 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)] ${theme.border}`}
          >
            {backSrc && !backError ? (
              <img
                src={backSrc}
                alt={`${displayName} — ${labels.back}`}
                onError={() => setBackError(true)}
                className={
                  rotated
                    ? "dbfr-card-img-rotated"
                    : "absolute inset-0 h-full w-full object-cover object-center"
                }
              />
            ) : (
              <div className="relative flex h-full w-full flex-col items-center justify-between bg-gradient-to-br from-slate-950 via-orange-950/50 to-slate-950 p-6 text-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-3 rounded-xl border border-amber-400/35"
                />
                <div className="relative z-10 mt-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
                    {seriesName}
                  </p>
                  <p className="mt-1 text-xs text-white/70">{setName}</p>
                </div>
                <div className="relative z-10 flex flex-col items-center gap-3">
                  <div className="grid h-24 w-24 place-items-center rounded-full border-2 border-amber-400/60 bg-gradient-to-br from-orange-500/30 to-amber-400/10 shadow-[0_0_30px_rgba(249,115,22,0.35)]">
                    <span className="font-mono text-xl font-black text-amber-200">
                      #{cardNumber}
                    </span>
                  </div>
                  {rarity && (
                    <span
                      className={`rounded-md border px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-widest ${theme.badge}`}
                    >
                      {rarity}
                    </span>
                  )}
                </div>
                <p className="relative z-10 max-w-[24ch] text-xs leading-relaxed text-white/65">
                  {labels.backPlaceholderNote}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Viewer Controls */}
      <div className="mx-auto flex max-w-[360px] flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setFlipped((v) => !v)}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
            hasRealBack
              ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
          }`}
        >
          <span>↻</span>
          <span>
            {labels.flipCard} ({flipped ? labels.front : labels.back})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setRotated((v) => !v)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-amber-400/50"
        >
          <span>⟳</span>
          <span>{labels.rotateCard}</span>
        </button>
        {activeZoomSrc && (
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 transition-colors hover:bg-sky-500/25"
          >
            <span>⤢</span>
            <span>{labels.zoomCard}</span>
          </button>
        )}
      </div>

      {/* Personal Collection Status Buttons */}
      <div className="mx-auto grid max-w-[360px] grid-cols-3 gap-2">
        {(
          [
            {
              key: "owned",
              label: `✓ ${labels.collectionOwned}`,
              activeClass:
                "border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.28)]",
            },
            {
              key: "duplicate",
              label: `⇄ ${labels.collectionDuplicate}`,
              activeClass:
                "border-sky-400 bg-sky-500/20 text-sky-200 shadow-[0_0_14px_rgba(56,189,248,0.28)]",
            },
            {
              key: "wishlist",
              label: `★ ${labels.collectionWishlist}`,
              activeClass:
                "border-amber-400 bg-amber-500/20 text-amber-200 shadow-[0_0_14px_rgba(250,204,21,0.28)]",
            },
          ] as const
        ).map((item) => {
          const active = collectionStatus === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => setStatus(item.key)}
              className={`min-h-10 rounded-lg border px-2 text-xs font-bold transition-all ${
                active
                  ? item.activeClass
                  : "border-border bg-card/70 text-muted-foreground hover:border-amber-400/40 hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* HD Lightbox Modal */}
      {zoomed && activeZoomSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={displayName}
          onClick={() => setZoomed(false)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4 backdrop-blur-md"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[92vh] max-w-[92vw] flex-col items-center gap-3"
          >
            <img
              src={activeZoomSrc}
              alt={displayName}
              className={`max-h-[82vh] max-w-[90vw] rounded-xl border border-amber-400/40 object-contain shadow-2xl transition-transform ${
                rotated ? "rotate-90" : ""
              }`}
            />
            <button
              type="button"
              onClick={() => setZoomed(false)}
              className="rounded-lg border border-white/25 bg-black/80 px-4 py-2 text-xs font-bold text-white hover:border-amber-400"
            >
              {labels.closeZoom}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
