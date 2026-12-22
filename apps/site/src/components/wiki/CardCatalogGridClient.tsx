// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./card-catalog.css";
import {
  type CardCollectionMap,
  type CardCollectionStatus,
  cycleCollectionStatus,
  getRarityTheme,
  isLandscapeDimensions,
  isSquareDimensions,
  normalizeCardImageSrc,
  readCardCollection,
  writeCardCollection,
} from "./card-catalog-theme";

export type CardGridItem = {
  id: string;
  slug: string;
  cardNumber: string;
  displayName: string;
  secondaryName: string | null;
  japaneseName: string | null;
  seriesName: string;
  setName: string;
  rarity: string | null;
  editionShort: string;
  editionLabel: string;
  releaseDate: string | null;
  releaseYear: string | null;
  frontImageUrl: string | null;
  frontImageWidth: number | null;
  frontImageHeight: number | null;
  backImageUrl: string | null;
  priceLabel: string | null;
  priceObservedAt: string | null;
};

export type CardGridLabels = {
  viewBook: string;
  viewGrid: string;
  viewTable: string;
  collectionAll: string;
  collectionOwned: string;
  collectionDuplicate: string;
  collectionWishlist: string;
  collectionProgress: string;
  collectionToggleAria: string;
  collectionEmptyFilter: string;
  collectionExport: string;
  collectionImport: string;
  collectionDashboard: string;
  collectionCopyDiscord: string;
  collectionCopied: string;
  collectionGlobalSummary: string;
  loadingMoreCards: string;
  loadMoreButton: string;
  allCardsLoaded: string;
  front: string;
  back: string;
  flipCard: string;
  rotatedBadge: string;
  binderPage: string;
  bookSpreadStatus: string;
  bookTurnPrev: string;
  bookTurnNext: string;
  bookEmptySlot: string;
  bookChaptersLabel: string;
  bookFlipAllBack: string;
  bookFlipAllFront: string;
  bookJumpLabel: string;
  boosterOpenButton: string;
  boosterTitle: string;
  boosterSubtitle: string;
  boosterRevealAll: string;
  boosterDrawAgain: string;
  boosterAddAll: string;
  boosterAdded: string;
  boosterTapToReveal: string;
  boosterPackCount: string;
  quickView: string;
  openFullSheet: string;
  closeQuickView: string;
  auctionsComingSoonTitle: string;
  auctionsComingSoonNote: string;
  noEstimateShort: string;
  colNumber: string;
  colCard: string;
  colSet: string;
  colYear: string;
  colRarity: string;
  colPrice: string;
  colStatus: string;
  releaseDate: string;
  rarity: string;
  edition: string;
  estimate: string;
  rotateCard: string;
  editCardButton: string;
};

function CardThumbnailArtwork({
  item,
  priority,
  frontLabel,
  backLabel,
  showBack = false,
}: {
  item: CardGridItem;
  priority: boolean;
  frontLabel: string;
  backLabel?: string;
  showBack?: boolean;
}) {
  const activeUrl = showBack && item.backImageUrl ? item.backImageUrl : item.frontImageUrl;
  const normalizedSrc = normalizeCardImageSrc(activeUrl);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    normalizedSrc ? "loading" : "error",
  );
  const [naturalDims, setNaturalDims] = useState<{ w: number | null; h: number | null }>({
    w: item.frontImageWidth,
    h: item.frontImageHeight,
  });
  const theme = getRarityTheme(item.rarity);

  useEffect(() => {
    setNaturalDims({ w: item.frontImageWidth, h: item.frontImageHeight });
    if (!normalizedSrc) {
      setStatus("error");
      return;
    }
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) {
      setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });
      setStatus("loaded");
      return;
    }
    setStatus("loading");
  }, [normalizedSrc, item.frontImageWidth, item.frontImageHeight]);

  const isLandscape = isLandscapeDimensions(naturalDims.w, naturalDims.h);

  if (!normalizedSrc || status === "error") {
    return (
      <div
        role="img"
        aria-label={`${item.displayName} — ${frontLabel}`}
        className={`relative grid h-full w-full place-items-center bg-gradient-to-br ${theme.placeholderGradient} p-3 text-center`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-lg border border-amber-400/25 bg-[radial-gradient(circle_at_50%_40%,rgba(249,115,22,0.22),transparent_70%)]"
        />
        <div className="relative z-[1] flex flex-col items-center gap-2">
          <svg
            aria-hidden="true"
            viewBox="0 0 64 64"
            className="h-10 w-10 text-amber-400/80 transition-transform duration-300 group-hover:scale-110 group-hover:text-amber-300"
            fill="none"
          >
            <circle
              cx="32"
              cy="32"
              r="25"
              stroke="currentColor"
              strokeWidth="2.5"
              fill="currentColor"
              fillOpacity="0.1"
            />
            <path
              d="M20 24c3-5 8-8 14-8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeOpacity="0.6"
            />
            <polygon
              points="23,23 24.4,26.2 27.8,26.5 25.2,28.7 26,32 23,30.2 20,32 20.8,28.7 18.2,26.5 21.6,26.2"
              fill="#ef4444"
            />
            <polygon
              points="41,23 42.4,26.2 45.8,26.5 43.2,28.7 44,32 41,30.2 38,32 38.8,28.7 36.2,26.5 39.6,26.2"
              fill="#ef4444"
            />
            <polygon
              points="23,39 24.4,42.2 27.8,42.5 25.2,44.7 26,48 23,46.2 20,48 20.8,44.7 18.2,42.5 21.6,42.2"
              fill="#ef4444"
            />
            <polygon
              points="41,39 42.4,42.2 45.8,42.5 43.2,44.7 44,48 41,46.2 38,48 38.8,44.7 36.2,42.5 39.6,42.2"
              fill="#ef4444"
            />
          </svg>
          <span className="rounded-md border border-amber-400/40 bg-black/60 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-amber-100">
            #{item.cardNumber}
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
      {status === "loading" && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-slate-800 via-slate-900 to-slate-800"
        />
      )}
      <img
        ref={imgRef}
        src={normalizedSrc}
        alt={`${item.displayName} — ${showBack && backLabel ? backLabel : frontLabel}`}
        width={item.frontImageWidth ?? undefined}
        height={item.frontImageHeight ?? undefined}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        onLoad={(event) => {
          const el = event.currentTarget;
          if (el.naturalWidth > 0 && el.naturalHeight > 0) {
            setNaturalDims({ w: el.naturalWidth, h: el.naturalHeight });
            setStatus("loaded");
          } else {
            setStatus("error");
          }
        }}
        onError={() => setStatus("error")}
        className={
          isLandscape
            ? `dbfr-card-img-rotated z-[1] ${status === "loaded" ? "opacity-100" : "opacity-0"}`
            : `absolute inset-0 z-[1] h-full w-full object-cover object-center transition-[opacity,transform] duration-500 ease-out group-hover:scale-[1.02] ${
                status === "loaded" ? "opacity-100" : "opacity-0"
              }`
        }
      />
    </>
  );
}

function CardCatalogTile({
  item,
  index,
  status,
  forceShowBack,
  isAdmin,
  onCycleStatus,
  onOpenQuickView,
  labels,
}: {
  item: CardGridItem;
  index: number;
  status: CardCollectionStatus | undefined;
  forceShowBack?: boolean;
  isAdmin?: boolean;
  onCycleStatus: (id: string) => void;
  onOpenQuickView: (index: number) => void;
  labels: CardGridLabels;
}) {
  const theme = getRarityTheme(item.rarity);
  const articleRef = useRef<HTMLElement | null>(null);
  const [showBack, setShowBack] = useState(false);
  const isSquare = isSquareDimensions(item.frontImageWidth, item.frontImageHeight);
  const hasBack = Boolean(item.backImageUrl);

  useEffect(() => {
    if (forceShowBack !== undefined) {
      setShowBack(forceShowBack && hasBack);
    }
  }, [forceShowBack, hasBack]);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLElement>) => {
    const el = articleRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    el.style.setProperty("--rx", `${((0.5 - py) * 10).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${((px - 0.5) * 12).toFixed(2)}deg`);
    el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = articleRef.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--mx", "50%");
    el.style.setProperty("--my", "50%");
  }, []);

  const statusSymbol =
    status === "owned" ? "✓" : status === "duplicate" ? "⇄" : status === "wishlist" ? "★" : "+";
  const statusClasses =
    status === "owned"
      ? "border-emerald-300/80 bg-emerald-500/90 text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.55)]"
      : status === "duplicate"
        ? "border-sky-300/80 bg-sky-500/90 text-slate-950 shadow-[0_0_10px_rgba(56,189,248,0.55)]"
        : status === "wishlist"
          ? "border-amber-300/80 bg-amber-400/95 text-slate-950 shadow-[0_0_10px_rgba(250,204,21,0.55)]"
          : "border-white/25 bg-black/75 text-white/85 opacity-0 group-hover:opacity-100 focus-visible:opacity-100";

  return (
    <article
      ref={articleRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ animationDelay: `${Math.min(index, 27) * 18}ms` }}
      className="dbfr-card-tile group relative min-w-0"
    >
      <div
        className={`dbfr-card-inner dbfr-card-sheen dbfr-album-sleeve relative flex flex-col overflow-hidden rounded-xl border bg-slate-950 ${theme.border} ${theme.glow}`}
      >
        <Link
          href={`/wiki/cards/${encodeURIComponent(item.slug)}`}
          prefetch={false}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-inset"
          aria-label={`${item.displayName} (${item.cardNumber})`}
        >
          {/* Full uncropped card artwork frame (adapts to 1:1 square for Seal Wafers, 59:86 otherwise) */}
          <div
            className={`relative w-full overflow-hidden bg-slate-950 ${
              isSquare ? "aspect-square" : "aspect-[59/86]"
            }`}
          >
            <CardThumbnailArtwork
              item={item}
              priority={index < 21}
              frontLabel={labels.front}
              backLabel={labels.back}
              showBack={showBack}
            />
            <div
              aria-hidden="true"
              className={`dbfr-card-holo pointer-events-none absolute inset-0 z-[2] ${
                theme.isPrism ? "dbfr-card-holo-prism" : ""
              }`}
            />

            {/* Minimal top corner pills so artwork stays 100% unobstructed */}
            <div className="pointer-events-none absolute inset-x-1.5 top-1.5 z-10 flex items-start justify-between gap-1">
              <div className="flex flex-wrap items-center gap-1">
                <span className="rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white backdrop-blur-xs">
                  {item.cardNumber}
                </span>
                {item.rarity && (
                  <span
                    className={`rounded border px-1 py-0.5 text-[9px] font-extrabold uppercase leading-none tracking-wider ${theme.badge}`}
                  >
                    {item.rarity}
                  </span>
                )}
              </div>
              <span className="mr-6 rounded bg-black/75 px-1 py-0.5 text-[9px] font-bold uppercase leading-none text-amber-200/95 backdrop-blur-xs">
                {item.editionShort}
              </span>
            </div>
          </div>

          {/* Uniform fixed-height caption bar below the artwork (never covers the card) */}
          <div className="flex h-[46px] flex-col justify-center border-t border-white/10 bg-slate-950/98 px-2 py-1">
            <div className="flex items-center justify-between gap-1">
              <h2 className="truncate text-[11px] font-bold leading-tight text-white transition-colors duration-200 group-hover:text-amber-300">
                {item.displayName}
              </h2>
              {item.releaseYear && (
                <span className="shrink-0 font-mono text-[9px] font-bold text-amber-300/90">
                  {item.releaseYear}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] text-white/65">
              <span className="truncate">{item.setName}</span>
              {item.priceLabel && (
                <span className="shrink-0 rounded bg-amber-400/20 px-1 py-0.2 text-[9px] font-bold text-amber-300">
                  {item.priceLabel}
                </span>
              )}
            </div>
          </div>
        </Link>

        {/* Quick collection tracker toggle */}
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onCycleStatus(item.id);
          }}
          aria-label={labels.collectionToggleAria}
          className={`absolute top-1.5 right-1.5 z-20 grid h-5 w-5 place-items-center rounded-md border text-[11px] font-black leading-none transition-all duration-200 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${statusClasses}`}
        >
          {statusSymbol}
        </button>

        {/* Quick View modal trigger */}
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onOpenQuickView(index);
          }}
          aria-label={`${labels.quickView} — ${item.displayName}`}
          title={labels.quickView}
          className="absolute top-8 right-1.5 z-20 grid h-5 w-5 place-items-center rounded-md border border-white/25 bg-black/80 text-[10px] font-bold text-white/90 opacity-0 backdrop-blur-xs transition-all duration-200 hover:scale-110 hover:border-amber-400 hover:text-amber-300 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          +
        </button>

        {/* Admin inline edit shortcut */}
        {isAdmin && (
          <Link
            href={`/wiki/cards/${encodeURIComponent(item.slug)}?edit=1`}
            prefetch={false}
            onClick={(event) => event.stopPropagation()}
            aria-label={`${labels.editCardButton} — ${item.displayName}`}
            title={labels.editCardButton}
            className="absolute top-14 right-1.5 z-20 grid h-5 w-5 place-items-center rounded-md border border-amber-400/70 bg-amber-500/90 text-[10px] font-black text-slate-950 opacity-0 transition-all duration-200 hover:scale-110 group-hover:opacity-100 focus-visible:opacity-100"
          >
            ✎
          </Link>
        )}

        {/* Recto/Verso instant flip toggle when back artwork is archived */}
        {hasBack && (
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setShowBack((v) => !v);
            }}
            aria-pressed={showBack}
            aria-label={`${labels.flipCard} — ${item.displayName}`}
            title={`${labels.flipCard} (${showBack ? labels.front : labels.back})`}
            className={`absolute bottom-[52px] right-1.5 z-20 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-extrabold leading-none backdrop-blur-xs transition-all duration-200 ${
              showBack
                ? "border-emerald-300 bg-emerald-500/90 text-slate-950"
                : "border-emerald-400/50 bg-black/80 text-emerald-300 hover:border-emerald-300"
            }`}
          >
            ↻ {showBack ? labels.front : labels.back}
          </button>
        )}
      </div>
    </article>
  );
}

function CardQuickViewModal({
  items,
  activeIndex,
  collection,
  isAdmin,
  onCycleStatus,
  onNavigate,
  onClose,
  labels,
}: {
  items: CardGridItem[];
  activeIndex: number;
  collection: CardCollectionMap;
  isAdmin: boolean;
  onCycleStatus: (id: string) => void;
  onNavigate: (nextIndex: number) => void;
  onClose: () => void;
  labels: CardGridLabels;
}) {
  const item = items[activeIndex];
  const [rotated, setRotated] = useState(() =>
    item ? isLandscapeDimensions(item.frontImageWidth, item.frontImageHeight) : false,
  );
  const [showBack, setShowBack] = useState(false);

  useEffect(() => {
    if (!item) return;
    setRotated(isLandscapeDimensions(item.frontImageWidth, item.frontImageHeight));
    setShowBack(false);
  }, [item]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft" && activeIndex > 0) onNavigate(activeIndex - 1);
      else if (event.key === "ArrowRight" && activeIndex < items.length - 1)
        onNavigate(activeIndex + 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, items.length, onClose, onNavigate]);

  if (!item) return null;
  const theme = getRarityTheme(item.rarity);
  const status = collection[item.id];
  const isSquare = isSquareDimensions(item.frontImageWidth, item.frontImageHeight);
  const activeImg = showBack && item.backImageUrl ? item.backImageUrl : item.frontImageUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.displayName}
      onClick={onClose}
      className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-3 backdrop-blur-md sm:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative grid w-full max-w-3xl gap-5 overflow-hidden rounded-2xl border border-amber-400/40 bg-slate-950/98 p-4 shadow-2xl sm:grid-cols-[240px_minmax(0,1fr)] sm:p-6"
      >
        <div className="space-y-2.5">
          <div
            className={`relative mx-auto w-full max-w-[240px] overflow-hidden rounded-xl border-2 bg-slate-950 ${
              isSquare ? "aspect-square" : "aspect-[59/86]"
            } ${theme.border}`}
          >
            {activeImg ? (
              <img
                src={activeImg}
                alt={`${item.displayName} — ${showBack ? labels.back : labels.front}`}
                onLoad={(event) => {
                  if (item.frontImageWidth == null && item.frontImageHeight == null) {
                    const el = event.currentTarget;
                    if (isLandscapeDimensions(el.naturalWidth, el.naturalHeight)) {
                      setRotated(true);
                    }
                  }
                }}
                className={
                  rotated
                    ? "dbfr-card-img-rotated"
                    : "absolute inset-0 h-full w-full object-cover object-center"
                }
              />
            ) : (
              <div className="grid h-full w-full place-items-center font-mono text-xl font-black text-amber-300">
                #{item.cardNumber}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {item.backImageUrl && (
              <button
                type="button"
                onClick={() => setShowBack((v) => !v)}
                className="rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
              >
                ↻ {showBack ? labels.front : labels.back}
              </button>
            )}
            <button
              type="button"
              onClick={() => setRotated((v) => !v)}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/85 hover:border-amber-400/60"
            >
              ⟳ {labels.rotateCard}
            </button>
            <button
              type="button"
              onClick={() => onCycleStatus(item.id)}
              className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
            >
              {status === "owned"
                ? `✓ ${labels.collectionOwned}`
                : status === "duplicate"
                  ? `⇄ ${labels.collectionDuplicate}`
                  : status === "wishlist"
                    ? `★ ${labels.collectionWishlist}`
                    : `+ ${labels.collectionOwned}`}
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
                  {item.seriesName} · {item.setName}
                </p>
                <h3 className="mt-1 text-lg font-extrabold text-white">{item.displayName}</h3>
                {item.secondaryName && (
                  <p className="text-xs text-white/65">{item.secondaryName}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={labels.closeQuickView}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/80 hover:border-amber-400"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/80">
                  {labels.estimate}
                </p>
                <p className="mt-0.5 text-xs font-extrabold text-amber-300">
                  {item.priceLabel ?? labels.noEstimateShort}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                  {labels.releaseDate}
                </p>
                <p className="mt-0.5 text-xs font-bold text-white">
                  {item.releaseDate ?? item.releaseYear ?? "—"}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                  {labels.rarity}
                </p>
                <p className="mt-0.5 text-xs font-bold text-white">
                  #{item.cardNumber}
                  {item.rarity ? ` · ${item.rarity}` : ""}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                  {labels.edition}
                </p>
                <p className="mt-0.5 text-xs font-bold text-white">{item.editionLabel}</p>
              </div>
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-transparent px-3 py-2">
              <p className="text-[11px] font-bold text-amber-300">
                {labels.auctionsComingSoonTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-white/65">{labels.auctionsComingSoonNote}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => onNavigate(activeIndex - 1)}
                className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-35 hover:border-amber-400"
              >
                ←
              </button>
              <span className="font-mono text-[11px] text-white/60">
                {activeIndex + 1} / {items.length}
              </span>
              <button
                type="button"
                disabled={activeIndex >= items.length - 1}
                onClick={() => onNavigate(activeIndex + 1)}
                className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-35 hover:border-amber-400"
              >
                →
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <Link
                  href={`/wiki/cards/${encodeURIComponent(item.slug)}?edit=1`}
                  prefetch={false}
                  className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  ✎ {labels.editCardButton}
                </Link>
              )}
              <Link
                href={`/wiki/cards/${encodeURIComponent(item.slug)}`}
                prefetch={false}
                className="rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:brightness-110"
              >
                {labels.openFullSheet} →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AlbumLeaf({
  pageItems,
  pageNumber,
  startGlobalIndex,
  side,
  collection,
  forceShowBack,
  isAdmin,
  onCycleStatus,
  onOpenQuickView,
  labels,
}: {
  pageItems: CardGridItem[];
  pageNumber: number;
  startGlobalIndex: number;
  side: "left" | "right";
  collection: CardCollectionMap;
  forceShowBack?: boolean;
  isAdmin?: boolean;
  onCycleStatus: (id: string) => void;
  onOpenQuickView: (index: number) => void;
  labels: CardGridLabels;
}) {
  const first = pageItems[0];
  const chapterHeading = first ? `${first.seriesName} — ${first.setName}` : "";
  const emptyCount = Math.max(0, 9 - pageItems.length);

  return (
    <div
      className={`flex flex-col justify-between rounded-xl border border-amber-400/20 p-3 sm:p-4 ${
        side === "left" ? "dbfr-album-leaf-left" : "dbfr-album-leaf-right"
      }`}
    >
      {/* Book page chapter header */}
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-amber-400/20 pb-2">
        <p className="truncate text-[11px] font-bold uppercase tracking-wider text-amber-300/90">
          {chapterHeading || labels.binderPage.replace("{page}", String(pageNumber))}
        </p>
        <span className="shrink-0 font-mono text-[10px] font-semibold text-white/55">
          {pageItems.length} / 9
        </span>
      </div>

      {/* 3x3 translucent collector sleeves */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {pageItems.map((item, idx) => (
          <CardCatalogTile
            key={item.id}
            item={item}
            index={startGlobalIndex + idx}
            status={collection[item.id]}
            forceShowBack={forceShowBack}
            isAdmin={isAdmin}
            onCycleStatus={onCycleStatus}
            onOpenQuickView={onOpenQuickView}
            labels={labels}
          />
        ))}
        {Array.from({ length: emptyCount }, (_, idx) => (
          <div
            key={`empty-${idx}`}
            aria-hidden="true"
            className="hidden flex-col overflow-hidden rounded-xl border border-dashed border-white/10 bg-white/[0.02] sm:flex"
          >
            <div className="grid aspect-[59/86] place-items-center text-[10px] font-semibold uppercase tracking-widest text-white/20">
              {labels.bookEmptySlot}
            </div>
            <div className="h-[46px] border-t border-white/5" />
          </div>
        ))}
      </div>

      {/* Book page footer number */}
      <div
        className={`mt-3 flex items-center border-t border-white/10 pt-2 text-[11px] font-mono text-amber-200/70 ${
          side === "left" ? "justify-start" : "justify-end"
        }`}
      >
        <span>{labels.binderPage.replace("{page}", String(pageNumber))}</span>
      </div>
    </div>
  );
}

function pickWeightedBooster(candidates: CardGridItem[]): CardGridItem[] {
  const illustrated = candidates.filter((item) => Boolean(item.frontImageUrl));
  const pool = illustrated.length >= 3 ? illustrated : candidates;
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
  };
  const chase = shuffle(
    pool.filter((card) => {
      const theme = getRarityTheme(card.rarity);
      return theme.isPrism || theme.tier !== "classic";
    }),
  );
  const standard = shuffle(
    pool.filter((card) => {
      const theme = getRarityTheme(card.rarity);
      return !theme.isPrism && theme.tier === "classic";
    }),
  );
  const picked: CardGridItem[] = [];
  const seen = new Set<string>();
  const takeFrom = (list: CardGridItem[], count: number) => {
    for (const card of list) {
      if (picked.length >= 3 || count <= 0) break;
      if (seen.has(card.id)) continue;
      seen.add(card.id);
      picked.push(card);
      count--;
    }
  };
  takeFrom(standard, 2);
  takeFrom(chase, 1);
  takeFrom(standard, 3 - picked.length);
  takeFrom(chase, 3 - picked.length);
  return picked.slice(0, Math.min(3, pool.length));
}

function CardBoosterModal({
  items,
  catalogQuery,
  pageCount,
  activeSeriesName,
  onAddOwned,
  onClose,
  labels,
}: {
  items: CardGridItem[];
  catalogQuery?: CardCatalogQueryContext;
  pageCount: number;
  activeSeriesName?: string;
  onAddOwned: (ids: string[]) => void;
  onClose: () => void;
  labels: CardGridLabels;
}) {
  const [pack, setPack] = useState<CardGridItem[]>(() => pickWeightedBooster(items));
  const [revealed, setRevealed] = useState<boolean[]>([false, false, false]);
  const [added, setAdded] = useState(false);
  const [packNumber, setPackNumber] = useState(1);
  const [drawing, setDrawing] = useState(false);
  const revealedRef = useRef(false);
  revealedRef.current = revealed.some(Boolean);

  const fetchSeriesBooster = useCallback(
    async (onlyIfUnrevealed: boolean) => {
      if (!catalogQuery || pageCount <= 1) {
        if (!onlyIfUnrevealed) setPack(pickWeightedBooster(items));
        return;
      }
      setDrawing(true);
      try {
        const randomPage = 1 + Math.floor(Math.random() * pageCount);
        const sp = new URLSearchParams();
        sp.set("page", String(randomPage));
        sp.set("locale", catalogQuery.locale || "fr");
        for (const [k, v] of Object.entries(catalogQuery)) {
          if (k === "locale" || !v) continue;
          sp.set(k, v);
        }
        const res = await fetch(`/api/cards/catalog?${sp.toString()}`);
        if (!res.ok) {
          if (!onlyIfUnrevealed) setPack(pickWeightedBooster(items));
          return;
        }
        const data = (await res.json()) as { items?: CardGridItem[] };
        const fetched = data.items ?? [];
        if (onlyIfUnrevealed && revealedRef.current) return;
        setPack(pickWeightedBooster(fetched.length >= 3 ? fetched : items));
      } catch {
        if (!onlyIfUnrevealed) setPack(pickWeightedBooster(items));
      } finally {
        setDrawing(false);
      }
    },
    [catalogQuery, pageCount, items],
  );

  useEffect(() => {
    if (catalogQuery && pageCount > 1) {
      void fetchSeriesBooster(true);
    }
  }, [catalogQuery, pageCount, fetchSeriesBooster]);

  const handleRedraw = () => {
    setPackNumber((n) => n + 1);
    setRevealed([false, false, false]);
    setAdded(false);
    void fetchSeriesBooster(false);
  };

  const allRevealed = pack.every((_, idx) => revealed[idx]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels.boosterTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 grid place-items-center bg-black/88 p-4 backdrop-blur-md"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-3xl rounded-3xl border border-amber-400/45 bg-gradient-to-b from-slate-950 via-slate-950 to-orange-950/35 p-5 shadow-2xl sm:p-7"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold text-amber-300">
                {activeSeriesName
                  ? `${labels.boosterTitle} · ${activeSeriesName}`
                  : labels.boosterTitle}
              </h3>
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200">
                {labels.boosterPackCount.replace("{count}", String(packNumber))}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-white/70">{labels.boosterSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.closeQuickView}
            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/80 hover:border-amber-400"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {pack.map((card, idx) => {
            const isOpen = Boolean(revealed[idx]);
            const theme = getRarityTheme(card.rarity);
            const isSquare = isSquareDimensions(card.frontImageWidth, card.frontImageHeight);
            const isLandscape = isLandscapeDimensions(card.frontImageWidth, card.frontImageHeight);
            return (
              <div
                key={`${card.id}-${idx}-${packNumber}`}
                className="flex flex-col items-center gap-2"
              >
                <button
                  type="button"
                  disabled={drawing}
                  onClick={() =>
                    setRevealed((prev) => prev.map((val, i) => (i === idx ? true : val)))
                  }
                  className={`dbfr-card-stage relative w-full max-w-[210px] rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSquare ? "aspect-square" : "aspect-[59/86]"
                  }`}
                >
                  <div
                    data-flipped={isOpen ? "true" : "false"}
                    className="dbfr-card-flip-inner rounded-xl"
                  >
                    {/* Sealed Booster Card Back */}
                    <div className="dbfr-card-face dbfr-card-sheen grid place-items-center overflow-hidden rounded-xl border-2 border-amber-400/60 bg-gradient-to-br from-orange-600/35 via-slate-950 to-amber-500/30 p-4 text-center shadow-[0_0_24px_rgba(249,115,22,0.35)]">
                      <div className="space-y-2">
                        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border-2 border-amber-300/70 bg-amber-400/20 text-xl font-black text-amber-300">
                          ★
                        </div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                          {labels.boosterTapToReveal}
                        </p>
                      </div>
                    </div>

                    {/* Revealed Real Catalog Card */}
                    <div
                      className={`dbfr-card-face dbfr-card-face-back overflow-hidden rounded-xl border-2 bg-slate-950 ${theme.border}`}
                    >
                      {card.frontImageUrl ? (
                        <img
                          src={card.frontImageUrl}
                          alt={card.displayName}
                          className={
                            isLandscape
                              ? "dbfr-card-img-rotated z-[1]"
                              : "absolute inset-0 z-[1] h-full w-full object-cover object-center"
                          }
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center font-mono text-lg font-black text-amber-300">
                          #{card.cardNumber}
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="dbfr-card-holo dbfr-card-holo-prism pointer-events-none absolute inset-0 z-[2]"
                      />
                    </div>
                  </div>
                </button>
                {isOpen && (
                  <Link
                    href={`/wiki/cards/${encodeURIComponent(card.slug)}`}
                    prefetch={false}
                    className="max-w-[210px] truncate text-xs font-bold text-white hover:text-amber-300"
                  >
                    #{card.cardNumber} · {card.displayName}
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <div className="flex flex-wrap gap-2">
            {!allRevealed && (
              <button
                type="button"
                disabled={drawing}
                onClick={() => setRevealed(pack.map(() => true))}
                className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-45"
              >
                {labels.boosterRevealAll}
              </button>
            )}
            <button
              type="button"
              disabled={drawing}
              onClick={handleRedraw}
              className="rounded-xl border border-sky-400/45 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45"
            >
              ↻ {labels.boosterDrawAgain}
            </button>
          </div>
          <button
            type="button"
            disabled={!allRevealed || added}
            onClick={() => {
              onAddOwned(pack.map((c) => c.id));
              setAdded(true);
            }}
            className="rounded-xl bg-gradient-to-r from-orange-500 to-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:brightness-110 disabled:opacity-45"
          >
            {added ? `✓ ${labels.boosterAdded}` : `+ ${labels.boosterAddAll}`}
          </button>
        </div>
      </div>
    </div>
  );
}

export type CardCatalogQueryContext = {
  locale: string;
  search?: string;
  series?: string;
  set?: string;
  rarity?: string;
  rarityGroup?: string;
  language?: string;
  region?: string;
  year?: string;
  era?: string;
  images?: string;
  backs?: string;
  priced?: string;
  sort?: string;
};

const VIEW_MODE_STORAGE_KEY = "dbfr-card-view-mode-v1";

export function CardCatalogGridClient({
  items,
  bookTheme = "classic",
  chapterSets = [],
  activeSetId,
  activeSeriesId,
  activeSeriesName,
  initialPage = 1,
  pageCount = 1,
  totalMatches,
  catalogTotal,
  catalogQuery,
  labels,
}: {
  items: CardGridItem[];
  bookTheme?: "classic" | "carddass-fr" | "heroes" | "seal-wafer";
  chapterSets?: Array<{ id: string; name: string }>;
  activeSetId?: string;
  activeSeriesId?: string;
  activeSeriesName?: string;
  initialPage?: number;
  pageCount?: number;
  totalMatches?: number;
  catalogTotal?: number;
  catalogQuery?: CardCatalogQueryContext;
  labels: CardGridLabels;
}) {
  const [viewMode, setViewMode] = useState<"book" | "grid" | "table">("book");
  const [collectionFilter, setCollectionFilter] = useState<"all" | CardCollectionStatus>("all");
  const [collection, setCollection] = useState<CardCollectionMap>({});
  const [isAdmin, setIsAdmin] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [copiedDiscord, setCopiedDiscord] = useState(false);
  const [quickViewIndex, setQuickViewIndex] = useState<number | null>(null);
  const [boosterOpen, setBoosterOpen] = useState(false);
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [spreadFlipped, setSpreadFlipped] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpValue, setJumpValue] = useState("");
  const [turnDirection, setTurnDirection] = useState<"next" | "prev">("next");
  const [loadedItems, setLoadedItems] = useState<CardGridItem[]>(items);
  const [loadedMaxPage, setLoadedMaxPage] = useState<number>(initialPage);
  const [loadingMore, setLoadingMore] = useState(false);
  const fetchInFlightRef = useRef(false);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  // Sync loadedItems when server props change (new filter/series/set/page navigation).
  const querySignature = useMemo(
    () => JSON.stringify([initialPage, catalogQuery, items[0]?.id ?? "", items.length]),
    [initialPage, catalogQuery, items],
  );
  useEffect(() => {
    setLoadedItems(items);
    setLoadedMaxPage(initialPage);
    setSpreadIndex(0);
    setLoadingMore(false);
    fetchInFlightRef.current = false;
  }, [querySignature, items, initialPage]);

  useEffect(() => {
    setCollection(readCardCollection());
    try {
      const savedMode = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (savedMode === "book" || savedMode === "grid" || savedMode === "table") {
        setViewMode(savedMode);
      }
    } catch {
      // Ignore storage access errors.
    }
    let active = true;
    fetch("/api/me", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { isAdmin?: boolean } | null) => {
        if (active && data?.isAdmin) setIsAdmin(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSetViewMode = useCallback((nextMode: "book" | "grid" | "table") => {
    setViewMode(nextMode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage quota errors.
    }
  }, []);

  const hasMorePages = Boolean(catalogQuery) && loadedMaxPage < pageCount;
  const effectiveTotalMatches = totalMatches ?? loadedItems.length;

  const loadNextPage = useCallback(async (): Promise<number> => {
    if (!catalogQuery || loadedMaxPage >= pageCount || fetchInFlightRef.current) return 0;
    fetchInFlightRef.current = true;
    setLoadingMore(true);
    const nextPage = loadedMaxPage + 1;
    try {
      const sp = new URLSearchParams();
      sp.set("page", String(nextPage));
      sp.set("locale", catalogQuery.locale || "fr");
      for (const [k, v] of Object.entries(catalogQuery)) {
        if (k === "locale" || !v) continue;
        sp.set(k, v);
      }
      const res = await fetch(`/api/cards/catalog?${sp.toString()}`);
      if (!res.ok) return 0;
      const data = (await res.json()) as { items?: CardGridItem[]; page?: number };
      const incoming = data.items ?? [];
      if (incoming.length > 0) {
        setLoadedItems((prev) => {
          const seen = new Set(prev.map((c) => c.id));
          const merged = [...prev];
          for (const card of incoming) {
            if (!seen.has(card.id)) {
              seen.add(card.id);
              merged.push(card);
            }
          }
          return merged;
        });
      }
      setLoadedMaxPage(data.page ?? nextPage);
      return incoming.length;
    } catch {
      return 0;
    } finally {
      fetchInFlightRef.current = false;
      setLoadingMore(false);
    }
  }, [catalogQuery, loadedMaxPage, pageCount]);

  const handleCycleStatus = useCallback((cardId: string) => {
    setCollection((previous) => {
      const nextStatus = cycleCollectionStatus(previous[cardId]);
      const next = { ...previous };
      if (nextStatus) {
        next[cardId] = nextStatus;
      } else {
        delete next[cardId];
      }
      writeCardCollection(next);
      return next;
    });
  }, []);

  const handleAddOwnedBatch = useCallback((cardIds: string[]) => {
    setCollection((previous) => {
      const next = { ...previous };
      for (const id of cardIds) {
        if (!next[id]) next[id] = "owned";
      }
      writeCardCollection(next);
      return next;
    });
  }, []);

  const counts = useMemo(() => {
    let owned = 0;
    let duplicate = 0;
    let wishlist = 0;
    for (const item of loadedItems) {
      const st = collection[item.id];
      if (st === "owned") owned++;
      else if (st === "duplicate") duplicate++;
      else if (st === "wishlist") wishlist++;
    }
    return { owned, duplicate, wishlist, collected: owned + duplicate };
  }, [loadedItems, collection]);

  const globalCounts = useMemo(() => {
    let owned = 0;
    let duplicate = 0;
    let wishlist = 0;
    for (const st of Object.values(collection)) {
      if (st === "owned") owned++;
      else if (st === "duplicate") duplicate++;
      else if (st === "wishlist") wishlist++;
    }
    return { owned, duplicate, wishlist, collected: owned + duplicate };
  }, [collection]);

  const globalTotal = catalogTotal ?? effectiveTotalMatches;
  const globalPct =
    globalTotal > 0 ? Math.min(100, Math.round((globalCounts.collected / globalTotal) * 100)) : 0;

  const visibleItems = useMemo(() => {
    if (collectionFilter === "all") return loadedItems;
    return loadedItems.filter((item) => collection[item.id] === collectionFilter);
  }, [loadedItems, collection, collectionFilter]);

  const progressPct =
    loadedItems.length > 0 ? Math.round((counts.collected / loadedItems.length) * 100) : 0;

  // Group into 18-card double-page spreads (9 left + 9 right).
  const spreads = useMemo(() => {
    const chunks: Array<{ left: CardGridItem[]; right: CardGridItem[]; startIdx: number }> = [];
    for (let i = 0; i < visibleItems.length; i += 18) {
      chunks.push({
        left: visibleItems.slice(i, i + 9),
        right: visibleItems.slice(i + 9, i + 18),
        startIdx: i,
      });
    }
    return chunks;
  }, [visibleItems]);

  const estimatedTotalSpreads =
    collectionFilter === "all" && hasMorePages
      ? Math.max(spreads.length, Math.ceil((effectiveTotalMatches - (initialPage - 1) * 49) / 18))
      : spreads.length;

  useEffect(() => {
    if (spreads.length > 0 && spreadIndex >= spreads.length) setSpreadIndex(0);
    setSpreadFlipped(false);
    setJumpOpen(false);
  }, [spreads.length, spreadIndex]);

  // Proactive background pre-fetch when approaching the last loaded spread in Book mode
  // so clicking "Tourner la page" feels instantaneous and avoids artificial 13-card half-spreads.
  useEffect(() => {
    if (
      viewMode === "book" &&
      collectionFilter === "all" &&
      hasMorePages &&
      !loadingMore &&
      spreadIndex >= Math.max(0, spreads.length - 2)
    ) {
      void loadNextPage();
    }
  }, [
    viewMode,
    collectionFilter,
    hasMorePages,
    loadingMore,
    spreadIndex,
    spreads.length,
    loadNextPage,
  ]);

  // Seamless infinite scroll in Grid and Table modes via IntersectionObserver.
  useEffect(() => {
    if (viewMode === "book" || collectionFilter !== "all" || !hasMorePages) return;
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void loadNextPage();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [viewMode, collectionFilter, hasMorePages, loadNextPage]);

  const goSpread = useCallback(
    (next: number) => {
      if (next < 0 || next >= spreads.length || next === spreadIndex) return;
      setTurnDirection(next > spreadIndex ? "next" : "prev");
      setSpreadIndex(next);
    },
    [spreadIndex, spreads.length],
  );

  const turnNextSpread = useCallback(async () => {
    if (spreadIndex + 1 < spreads.length) {
      setTurnDirection("next");
      setSpreadIndex((prev) => prev + 1);
      return;
    }
    if (hasMorePages && collectionFilter === "all") {
      const added = await loadNextPage();
      if (added > 0) {
        setTurnDirection("next");
        setSpreadIndex((prev) => prev + 1);
      }
    }
  }, [spreadIndex, spreads.length, hasMorePages, collectionFilter, loadNextPage]);

  // Keyboard left/right turns album pages continuously when Book mode is open and Quick View is closed.
  useEffect(() => {
    if (viewMode !== "book" || quickViewIndex !== null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft" && spreadIndex > 0) goSpread(spreadIndex - 1);
      else if (
        event.key === "ArrowRight" &&
        (spreadIndex < spreads.length - 1 || (hasMorePages && collectionFilter === "all"))
      ) {
        void turnNextSpread();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    viewMode,
    quickViewIndex,
    spreadIndex,
    spreads.length,
    hasMorePages,
    collectionFilter,
    goSpread,
    turnNextSpread,
  ]);

  const handleExportCollection = useCallback(() => {
    const payload = JSON.stringify(collection, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dbfr-card-collection.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [collection]);

  const handleImportCollection = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    file
      .text()
      .then((text) => {
        const parsed = JSON.parse(text) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
        setCollection((prev) => {
          const merged: CardCollectionMap = { ...prev };
          for (const [key, value] of Object.entries(parsed)) {
            if (value === "owned" || value === "duplicate" || value === "wishlist") {
              merged[key] = value;
            }
          }
          writeCardCollection(merged);
          return merged;
        });
      })
      .catch(() => {
        // Ignore invalid JSON imports.
      })
      .finally(() => {
        event.target.value = "";
      });
  }, []);

  const handleCopyDiscordSummary = useCallback(() => {
    const summary = labels.collectionGlobalSummary
      .replace("{owned}", String(globalCounts.owned))
      .replace("{duplicates}", String(globalCounts.duplicate))
      .replace("{wishlist}", String(globalCounts.wishlist))
      .replace("{total}", String(globalTotal));
    const text = `**${labels.collectionDashboard} — dragonballfr.com/wiki/cards**\n${summary} (${globalPct} %)`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text).then(() => {
        setCopiedDiscord(true);
        setTimeout(() => setCopiedDiscord(false), 2400);
      });
    }
  }, [
    labels.collectionDashboard,
    labels.collectionGlobalSummary,
    globalCounts,
    globalTotal,
    globalPct,
  ]);

  const handleJumpSpread = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      const targetOneBased = Number.parseInt(jumpValue, 10);
      if (!Number.isFinite(targetOneBased) || targetOneBased < 1) return;
      const clamped = Math.min(estimatedTotalSpreads, targetOneBased);
      const targetIdx = clamped - 1;
      setJumpOpen(false);
      setJumpValue("");
      if (targetIdx < spreads.length) {
        goSpread(targetIdx);
        return;
      }
      if (catalogQuery) {
        const targetPage = Math.max(
          1,
          Math.min(pageCount, Math.ceil(((initialPage - 1) * 49 + targetIdx * 18 + 1) / 49)),
        );
        const sp = new URLSearchParams();
        for (const [k, v] of Object.entries(catalogQuery)) {
          if (k === "locale" || !v) continue;
          sp.set(k, v);
        }
        if (targetPage > 1) sp.set("page", String(targetPage));
        window.location.href = sp.toString() ? `/wiki/cards?${sp.toString()}` : "/wiki/cards";
      }
    },
    [
      jumpValue,
      estimatedTotalSpreads,
      spreads.length,
      goSpread,
      catalogQuery,
      pageCount,
      initialPage,
    ],
  );

  const currentSpread = spreads[spreadIndex] ?? spreads[0];
  const spreadHasBacks = Boolean(
    currentSpread &&
    [...currentSpread.left, ...currentSpread.right].some((c) => Boolean(c.backImageUrl)),
  );

  return (
    <div className="space-y-4">
      {/* Collector Toolbar: collection tabs + progress + 3 view modes (Book, Grid x7, Table) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-gradient-to-r from-slate-950/90 via-card to-orange-950/30 px-3.5 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "all", label: labels.collectionAll, count: loadedItems.length },
              { key: "owned", label: `✓ ${labels.collectionOwned}`, count: counts.owned },
              {
                key: "duplicate",
                label: `⇄ ${labels.collectionDuplicate}`,
                count: counts.duplicate,
              },
              { key: "wishlist", label: `★ ${labels.collectionWishlist}`, count: counts.wishlist },
            ] as const
          ).map((tab) => {
            const active = collectionFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCollectionFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  active
                    ? "border-amber-400/80 bg-gradient-to-r from-orange-500 to-amber-400 text-slate-950 shadow-[0_0_14px_rgba(249,115,22,0.4)]"
                    : "border-border/70 bg-background/60 text-muted-foreground hover:border-amber-400/50 hover:text-foreground"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    active ? "bg-black/20 text-slate-950" : "bg-muted text-foreground/80"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {loadedItems.length >= 3 && (
            <button
              type="button"
              onClick={() => setBoosterOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/60 bg-gradient-to-r from-orange-500/25 via-amber-400/25 to-yellow-400/20 px-2.5 py-1 text-xs font-extrabold text-amber-200 transition-all hover:border-amber-300 hover:brightness-110"
            >
              <span>{labels.boosterOpenButton}</span>
            </button>
          )}
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              aria-expanded={dashboardOpen}
              onClick={() => setDashboardOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                dashboardOpen
                  ? "border-amber-400 bg-amber-400/20 text-amber-200"
                  : "border-border/70 bg-background/60 text-muted-foreground hover:border-amber-400/50 hover:text-foreground"
              }`}
            >
              <span>{labels.collectionDashboard}</span>
              <span className="rounded-full bg-amber-400/20 px-1.5 py-0.2 font-mono text-[10px] font-extrabold text-amber-300">
                {globalCounts.collected}
              </span>
            </button>
            <span className="hidden font-medium text-muted-foreground md:inline">
              {labels.collectionProgress
                .replace("{owned}", String(counts.collected))
                .replace("{total}", String(loadedItems.length))}
            </span>
            <div className="hidden h-2 w-20 overflow-hidden rounded-full bg-muted/70 md:block">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 transition-[width] duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-border/80 bg-background/70 p-0.5">
            {(
              [
                {
                  key: "book",
                  label: labels.viewBook,
                  activeBg: "from-amber-400 to-yellow-300",
                },
                { key: "grid", label: labels.viewGrid, activeBg: "from-orange-500 to-amber-400" },
                {
                  key: "table",
                  label: labels.viewTable,
                  activeBg: "from-emerald-500 to-teal-400",
                },
              ] as const
            ).map((mode) => (
              <button
                key={mode.key}
                type="button"
                onClick={() => handleSetViewMode(mode.key)}
                aria-pressed={viewMode === mode.key}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === mode.key
                    ? `bg-gradient-to-r ${mode.activeBg} text-slate-950`
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Collapsible Global Collection Dashboard */}
      {dashboardOpen && (
        <section className="rounded-2xl border border-amber-400/35 bg-slate-950/90 px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-bold text-amber-200">
                {labels.collectionGlobalSummary
                  .replace("{owned}", String(globalCounts.owned))
                  .replace("{duplicates}", String(globalCounts.duplicate))
                  .replace("{wishlist}", String(globalCounts.wishlist))
                  .replace("{total}", String(globalTotal))}
              </p>
              <div className="flex items-center gap-2">
                <div className="h-2 w-48 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 transition-[width] duration-500"
                    style={{ width: `${globalPct}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] font-bold text-amber-300">{globalPct}%</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyDiscordSummary}
                className="rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-3 py-1.5 text-xs font-bold text-indigo-200 transition-colors hover:bg-indigo-500/30"
              >
                {copiedDiscord ? `✓ ${labels.collectionCopied}` : labels.collectionCopyDiscord}
              </button>
              <button
                type="button"
                onClick={handleExportCollection}
                className="rounded-lg border border-border/70 bg-background/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-amber-400/50 hover:text-foreground"
              >
                {labels.collectionExport}
              </button>
              <label className="cursor-pointer rounded-lg border border-border/70 bg-background/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-amber-400/50 hover:text-foreground">
                <span>{labels.collectionImport}</span>
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleImportCollection}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </section>
      )}

      {visibleItems.length === 0 ? (
        <p className="rounded-xl border border-border bg-card/60 p-6 text-center text-sm text-muted-foreground">
          {labels.collectionEmptyFilter}
        </p>
      ) : viewMode === "book" && currentSpread ? (
        /* Open Collector Book — Series-Themed Double-Page Binder Spread with Chapter Bookmarks & Touch Swipe */
        <section
          data-theme={bookTheme}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            if (touchStartX.current === null) return;
            const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (
              delta < -50 &&
              (spreadIndex < spreads.length - 1 || (hasMorePages && collectionFilter === "all"))
            ) {
              void turnNextSpread();
            } else if (delta > 50 && spreadIndex > 0) {
              goSpread(spreadIndex - 1);
            }
          }}
          className="dbfr-album-cover rounded-3xl border border-amber-400/35 p-3 sm:p-5"
        >
          {/* Chapter Bookmark Tabs along top edge of the Collector Book */}
          {chapterSets.length > 1 && (
            <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1.5">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-amber-200/70">
                {labels.bookChaptersLabel}
              </span>
              {chapterSets.map((chapter) => {
                const active = activeSetId === chapter.id;
                const params = new URLSearchParams();
                if (activeSeriesId) params.set("series", activeSeriesId);
                params.set("set", chapter.id);
                params.set("sort", "setOrder");
                return (
                  <Link
                    key={chapter.id}
                    href={`/wiki/cards?${params.toString()}`}
                    prefetch={false}
                    className={`shrink-0 rounded-t-lg border border-b-0 px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? "border-amber-300 bg-amber-400 text-slate-950"
                        : "border-amber-400/25 bg-black/45 text-amber-100/80 hover:border-amber-300/60 hover:text-amber-200"
                    }`}
                  >
                    {chapter.name}
                  </Link>
                );
              })}
            </div>
          )}
          {/* Book top navigation bar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1">
            <button
              type="button"
              disabled={spreadIndex <= 0}
              onClick={() => goSpread(spreadIndex - 1)}
              className="inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-amber-400/35 bg-black/50 px-3 text-xs font-bold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-500/15 disabled:opacity-35"
            >
              ← {labels.bookTurnPrev}
            </button>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {jumpOpen ? (
                <form onSubmit={handleJumpSpread} className="inline-flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={estimatedTotalSpreads}
                    value={jumpValue}
                    onChange={(event) => setJumpValue(event.target.value)}
                    placeholder={String(spreadIndex + 1)}
                    aria-label={labels.bookJumpLabel}
                    className="h-8 w-16 rounded-lg border border-amber-400/60 bg-black/70 px-2 text-center font-mono text-xs font-bold text-amber-200 outline-none"
                  />
                  <button
                    type="submit"
                    aria-label={labels.bookJumpLabel}
                    className="h-8 rounded-lg border border-amber-400/60 bg-amber-400/20 px-2 text-xs font-bold text-amber-200 hover:bg-amber-400/30"
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() => setJumpOpen(false)}
                    aria-label={labels.closeQuickView}
                    className="h-8 rounded-lg border border-white/15 bg-black/50 px-2 text-xs font-bold text-white/70 hover:text-white"
                  >
                    ✕
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setJumpValue(String(spreadIndex + 1));
                    setJumpOpen(true);
                  }}
                  title={labels.bookJumpLabel}
                  className="whitespace-nowrap rounded-lg border border-amber-400/25 bg-black/40 px-2.5 py-1 text-xs font-bold text-amber-200/95 transition-colors hover:border-amber-300 hover:bg-amber-500/15"
                >
                  {labels.bookSpreadStatus
                    .replace("{current}", String(spreadIndex + 1))
                    .replace("{total}", String(estimatedTotalSpreads))}
                </button>
              )}
              {spreadHasBacks && (
                <button
                  type="button"
                  aria-pressed={spreadFlipped}
                  onClick={() => setSpreadFlipped((v) => !v)}
                  className={`inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold transition-colors ${
                    spreadFlipped
                      ? "border-emerald-300 bg-emerald-500/90 text-slate-950"
                      : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                  }`}
                >
                  ↻ {spreadFlipped ? labels.bookFlipAllFront : labels.bookFlipAllBack}
                </button>
              )}
              {loadingMore && (
                <span className="text-[11px] font-medium text-amber-300/80">
                  {labels.loadingMoreCards}
                </span>
              )}
              {spreads.length > 1 && (
                <div className="hidden items-center gap-1 sm:flex">
                  {spreads
                    .map((_, i) => i)
                    .slice(
                      Math.max(0, Math.min(spreadIndex - 3, spreads.length - 7)),
                      Math.max(7, Math.min(spreadIndex + 4, spreads.length)),
                    )
                    .map((i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => goSpread(i)}
                        aria-label={`${i + 1}`}
                        className={`h-2.5 rounded-full transition-all ${
                          i === spreadIndex
                            ? "w-6 bg-amber-400"
                            : "w-2.5 bg-white/20 hover:bg-amber-300/60"
                        }`}
                      />
                    ))}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={
                loadingMore ||
                (spreadIndex >= spreads.length - 1 && !(hasMorePages && collectionFilter === "all"))
              }
              onClick={() => void turnNextSpread()}
              className="inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-amber-400/35 bg-black/50 px-3 text-xs font-bold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-500/15 disabled:opacity-35"
            >
              {loadingMore ? labels.loadingMoreCards : `${labels.bookTurnNext} →`}
            </button>
          </div>

          {/* Open Book Double-Page Spread + Center Metal Rings Spine + Floating Edge Turn Arrows */}
          <div className="relative">
            {spreadIndex > 0 && (
              <button
                type="button"
                onClick={() => goSpread(spreadIndex - 1)}
                aria-label={labels.bookTurnPrev}
                title={labels.bookTurnPrev}
                className="absolute top-1/2 -left-4 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-amber-400/50 bg-slate-950/90 text-base font-black text-amber-300 shadow-[0_8px_24px_rgba(0,0,0,0.75)] backdrop-blur-sm transition-all hover:scale-110 hover:border-amber-300 hover:bg-amber-400 hover:text-slate-950 xl:grid"
              >
                ←
              </button>
            )}
            {(spreadIndex < spreads.length - 1 || (hasMorePages && collectionFilter === "all")) && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void turnNextSpread()}
                aria-label={labels.bookTurnNext}
                title={labels.bookTurnNext}
                className="absolute top-1/2 -right-4 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-amber-400/50 bg-slate-950/90 text-base font-black text-amber-300 shadow-[0_8px_24px_rgba(0,0,0,0.75)] backdrop-blur-sm transition-all hover:scale-110 hover:border-amber-300 hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40 xl:grid"
              >
                →
              </button>
            )}

            <div
              key={`${spreadIndex}-${turnDirection}`}
              className={`grid gap-3 lg:grid-cols-[minmax(0,1fr)_26px_minmax(0,1fr)] lg:gap-0 ${
                turnDirection === "next" ? "dbfr-album-spread-next" : "dbfr-album-spread-prev"
              }`}
            >
              <AlbumLeaf
                pageItems={currentSpread.left}
                pageNumber={spreadIndex * 2 + 1}
                startGlobalIndex={currentSpread.startIdx}
                side="left"
                collection={collection}
                forceShowBack={spreadFlipped}
                isAdmin={isAdmin}
                onCycleStatus={handleCycleStatus}
                onOpenQuickView={setQuickViewIndex}
                labels={labels}
              />

              {/* Center Binder Spine with 4 Metallic Gold Rings */}
              <div
                aria-hidden="true"
                className="dbfr-album-spine hidden flex-col items-center justify-around rounded-sm py-12 lg:flex"
              >
                {[0, 1, 2, 3].map((ring) => (
                  <span
                    key={ring}
                    className="dbfr-album-ring h-3.5 w-7 rounded-full border border-amber-950/60"
                  />
                ))}
              </div>

              <AlbumLeaf
                pageItems={currentSpread.right}
                pageNumber={spreadIndex * 2 + 2}
                startGlobalIndex={currentSpread.startIdx + 9}
                side="right"
                collection={collection}
                forceShowBack={spreadFlipped}
                isAdmin={isAdmin}
                onCycleStatus={handleCycleStatus}
                onOpenQuickView={setQuickViewIndex}
                labels={labels}
              />
            </div>
          </div>

          {/* Book bottom navigation bar so readers can turn pages without scrolling back up */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
            <button
              type="button"
              disabled={spreadIndex <= 0}
              onClick={() => goSpread(spreadIndex - 1)}
              className="inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-amber-400/35 bg-black/50 px-3 text-xs font-bold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-500/15 disabled:opacity-35"
            >
              ← {labels.bookTurnPrev}
            </button>
            <span className="text-xs font-bold text-amber-200/85">
              {labels.bookSpreadStatus
                .replace("{current}", String(spreadIndex + 1))
                .replace("{total}", String(estimatedTotalSpreads))}
            </span>
            <button
              type="button"
              disabled={
                loadingMore ||
                (spreadIndex >= spreads.length - 1 && !(hasMorePages && collectionFilter === "all"))
              }
              onClick={() => void turnNextSpread()}
              className="inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-amber-400/35 bg-black/50 px-3 text-xs font-bold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-500/15 disabled:opacity-35"
            >
              {loadingMore ? labels.loadingMoreCards : `${labels.bookTurnNext} →`}
            </button>
          </div>
        </section>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
          {visibleItems.map((item, index) => (
            <CardCatalogTile
              key={item.id}
              item={item}
              index={index}
              status={collection[item.id]}
              isAdmin={isAdmin}
              onCycleStatus={handleCycleStatus}
              onOpenQuickView={setQuickViewIndex}
              labels={labels}
            />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-amber-500/25 bg-card/90 shadow-sm">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border/80 bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="px-3 py-2.5">{labels.colNumber}</th>
                <th className="px-3 py-2.5">{labels.colCard}</th>
                <th className="px-3 py-2.5">{labels.colSet}</th>
                <th className="px-3 py-2.5">{labels.colYear}</th>
                <th className="px-3 py-2.5">{labels.colRarity}</th>
                <th className="px-3 py-2.5">{labels.colPrice}</th>
                <th className="px-3 py-2.5 text-right">{labels.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {visibleItems.map((item, index) => {
                const theme = getRarityTheme(item.rarity);
                const status = collection[item.id];
                return (
                  <tr key={item.id} className="transition-colors hover:bg-amber-500/[0.06]">
                    <td className="px-3 py-2 font-mono font-bold text-amber-300">
                      #{item.cardNumber}
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        href={`/wiki/cards/${encodeURIComponent(item.slug)}`}
                        prefetch={false}
                        className="flex items-center gap-2.5 font-bold text-foreground hover:text-amber-300"
                      >
                        <div className="relative h-11 w-8 shrink-0 overflow-hidden rounded border border-white/15 bg-slate-950">
                          {item.frontImageUrl ? (
                            <img
                              src={item.frontImageUrl}
                              alt={item.displayName}
                              loading="lazy"
                              className={
                                isLandscapeDimensions(item.frontImageWidth, item.frontImageHeight)
                                  ? "dbfr-card-img-rotated"
                                  : "h-full w-full object-cover object-center"
                              }
                            />
                          ) : (
                            <span className="grid h-full w-full place-items-center font-mono text-[8px] text-amber-300">
                              {item.cardNumber}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bold">{item.displayName}</p>
                          {item.secondaryName && (
                            <p className="truncate text-[11px] font-normal text-muted-foreground">
                              {item.secondaryName}
                            </p>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      <p className="font-medium text-foreground/90">{item.setName}</p>
                      <p className="text-[11px]">
                        {item.seriesName} · {item.editionShort}
                      </p>
                    </td>
                    <td className="px-3 py-2 font-mono text-foreground/90">
                      {item.releaseYear ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      {item.rarity ? (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${theme.badge}`}
                        >
                          {item.rarity}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {item.priceLabel ? (
                        <span className="rounded bg-amber-400/20 px-2 py-0.5 font-bold text-amber-300">
                          {item.priceLabel}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">{labels.noEstimateShort}</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {isAdmin && (
                          <Link
                            href={`/wiki/cards/${encodeURIComponent(item.slug)}?edit=1`}
                            prefetch={false}
                            aria-label={`${labels.editCardButton} — ${item.displayName}`}
                            title={labels.editCardButton}
                            className="rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
                          >
                            ✎
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => setQuickViewIndex(index)}
                          className="rounded-md border border-border px-2 py-1 text-[11px] font-semibold hover:border-amber-400"
                          title={labels.quickView}
                        >
                          {labels.quickView}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCycleStatus(item.id)}
                          className="rounded-md border border-amber-400/40 bg-amber-500/10 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20"
                        >
                          {status === "owned"
                            ? "✓"
                            : status === "duplicate"
                              ? "⇄"
                              : status === "wishlist"
                                ? "★"
                                : "+"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Infinite scroll sentinel & manual load-more fallback for Grid & Table views */}
      {viewMode !== "book" && collectionFilter === "all" && (
        <div ref={loadMoreSentinelRef} className="flex flex-col items-center gap-2 pt-3">
          {hasMorePages ? (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void loadNextPage()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 px-5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/25 disabled:opacity-50"
            >
              {loadingMore
                ? labels.loadingMoreCards
                : labels.loadMoreButton.replace(
                    "{remaining}",
                    String(Math.max(0, effectiveTotalMatches - loadedItems.length)),
                  )}
            </button>
          ) : (
            loadedItems.length > items.length && (
              <p className="text-xs font-medium text-muted-foreground">
                {labels.allCardsLoaded.replace("{total}", String(loadedItems.length))}
              </p>
            )
          )}
        </div>
      )}

      {quickViewIndex !== null && (
        <CardQuickViewModal
          items={visibleItems}
          activeIndex={quickViewIndex}
          collection={collection}
          isAdmin={isAdmin}
          onCycleStatus={handleCycleStatus}
          onNavigate={(nextIdx) => {
            setQuickViewIndex(nextIdx);
            if (hasMorePages && collectionFilter === "all" && nextIdx >= visibleItems.length - 3) {
              void loadNextPage();
            }
          }}
          onClose={() => setQuickViewIndex(null)}
          labels={labels}
        />
      )}

      {boosterOpen && (
        <CardBoosterModal
          items={loadedItems}
          catalogQuery={catalogQuery}
          pageCount={pageCount}
          activeSeriesName={activeSeriesName}
          onAddOwned={handleAddOwnedBatch}
          onClose={() => setBoosterOpen(false)}
          labels={labels}
        />
      )}
    </div>
  );
}
