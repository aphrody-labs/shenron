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
  seriesName: string;
  setName: string;
  rarity: string | null;
  editionShort: string;
  editionLabel: string;
  releaseDate: string | null;
  frontImageUrl: string | null;
  frontImageWidth: number | null;
  frontImageHeight: number | null;
  priceLabel: string | null;
};

export type CardGridLabels = {
  viewGrid: string;
  viewBinder: string;
  collectionAll: string;
  collectionOwned: string;
  collectionDuplicate: string;
  collectionWishlist: string;
  collectionProgress: string;
  collectionToggleAria: string;
  collectionEmptyFilter: string;
  front: string;
  rotatedBadge: string;
  binderPage: string;
};

function CardThumbnailArtwork({
  item,
  priority,
  frontLabel,
  rotatedBadge,
}: {
  item: CardGridItem;
  priority: boolean;
  frontLabel: string;
  rotatedBadge: string;
}) {
  const normalizedSrc = normalizeCardImageSrc(item.frontImageUrl);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    normalizedSrc ? "loading" : "error",
  );
  const [rotated, setRotated] = useState<boolean>(() =>
    isLandscapeDimensions(item.frontImageWidth, item.frontImageHeight),
  );
  const theme = getRarityTheme(item.rarity);

  useEffect(() => {
    if (!normalizedSrc) {
      setStatus("error");
      return;
    }
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) {
      setRotated(isLandscapeDimensions(img.naturalWidth, img.naturalHeight));
      setStatus("loaded");
      return;
    }
    setRotated(isLandscapeDimensions(item.frontImageWidth, item.frontImageHeight));
    setStatus("loading");
  }, [normalizedSrc, item.frontImageWidth, item.frontImageHeight]);

  if (!normalizedSrc || status === "error") {
    return (
      <div
        role="img"
        aria-label={`${item.displayName} — ${frontLabel}`}
        className={`relative grid h-full w-full place-items-center bg-gradient-to-br ${theme.placeholderGradient} p-3 text-center`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-lg border border-amber-400/25 bg-[radial-gradient(circle_at_50%_38%,rgba(249,115,22,0.22),transparent_70%)]"
        />
        <div className="relative z-[1] flex flex-col items-center gap-2 pb-10">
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
        alt={`${item.displayName} — ${frontLabel}`}
        width={item.frontImageWidth ?? undefined}
        height={item.frontImageHeight ?? undefined}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        data-rotated={rotated ? "true" : "false"}
        onLoad={(event) => {
          const el = event.currentTarget;
          if (el.naturalWidth > 0 && el.naturalHeight > 0) {
            setRotated(isLandscapeDimensions(el.naturalWidth, el.naturalHeight));
            setStatus("loaded");
          } else {
            setStatus("error");
          }
        }}
        onError={() => setStatus("error")}
        className={
          rotated
            ? `dbfr-card-img-rotated ${status === "loaded" ? "opacity-100" : "opacity-0"}`
            : `absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-500 ease-out group-hover:scale-[1.05] ${
                status === "loaded" ? "opacity-100" : "opacity-0"
              }`
        }
      />
      {rotated && status === "loaded" && (
        <span
          aria-hidden="true"
          title={rotatedBadge}
          className="pointer-events-none absolute right-1.5 bottom-[4.4rem] z-10 rounded bg-black/65 px-1 py-0.5 text-[9px] font-semibold tracking-wide text-amber-200/90 backdrop-blur-xs"
        >
          90°
        </span>
      )}
    </>
  );
}

function CardCatalogTile({
  item,
  index,
  status,
  onCycleStatus,
  labels,
}: {
  item: CardGridItem;
  index: number;
  status: CardCollectionStatus | undefined;
  onCycleStatus: (id: string) => void;
  labels: CardGridLabels;
}) {
  const theme = getRarityTheme(item.rarity);
  const articleRef = useRef<HTMLElement | null>(null);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLElement>) => {
    const el = articleRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 12;
    const ry = (px - 0.5) * 14;
    el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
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
          : "border-white/25 bg-black/65 text-white/80 opacity-0 group-hover:opacity-100 focus-visible:opacity-100";

  return (
    <article
      ref={articleRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ animationDelay: `${Math.min(index, 27) * 20}ms` }}
      className="dbfr-card-tile group relative min-w-0"
    >
      <div
        className={`dbfr-card-inner dbfr-card-sheen relative aspect-[59/86] w-full overflow-hidden rounded-xl border bg-slate-950 ${theme.border} ${theme.glow}`}
      >
        <Link
          href={`/wiki/cards/${encodeURIComponent(item.slug)}`}
          className="absolute inset-0 z-0 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-inset"
          aria-label={`${item.displayName} (${item.cardNumber})`}
        >
          <CardThumbnailArtwork
            item={item}
            priority={index < 21}
            frontLabel={labels.front}
            rotatedBadge={labels.rotatedBadge}
          />
          <div
            aria-hidden="true"
            className={`dbfr-card-holo pointer-events-none absolute inset-0 z-[2] ${
              theme.isPrism ? "dbfr-card-holo-prism" : ""
            }`}
          />

          {/* Top-left condensed badges: card number + rarity */}
          <div className="pointer-events-none absolute inset-x-1.5 top-1.5 z-10 flex items-start justify-between gap-1">
            <div className="flex flex-wrap items-center gap-1">
              <span className="rounded-md border border-white/20 bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white backdrop-blur-xs">
                {item.cardNumber}
              </span>
              {item.rarity && (
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold uppercase leading-none tracking-wider ${theme.badge}`}
                >
                  {item.rarity}
                </span>
              )}
            </div>
            <span className="mr-6 rounded-md border border-white/20 bg-black/70 px-1 py-0.5 text-[9px] font-bold uppercase leading-none text-amber-200/95 backdrop-blur-xs">
              {item.editionShort}
            </span>
          </div>

          {/* Bottom condensed overlay directly on the thumbnail */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-2 pt-8 pb-2">
            <h2 className="line-clamp-2 text-[12px] font-bold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-colors duration-200 group-hover:text-amber-300">
              {item.displayName}
            </h2>
            <p className="mt-0.5 line-clamp-1 text-[10px] font-medium text-white/75">
              {item.setName}
              {item.secondaryName ? ` · ${item.secondaryName}` : ""}
            </p>
            {item.priceLabel && (
              <p className="mt-1 inline-block rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-amber-300 backdrop-blur-xs">
                {item.priceLabel}
              </p>
            )}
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
      </div>
    </article>
  );
}

export function CardCatalogGridClient({
  items,
  labels,
}: {
  items: CardGridItem[];
  labels: CardGridLabels;
}) {
  const [viewMode, setViewMode] = useState<"grid" | "binder">("grid");
  const [collectionFilter, setCollectionFilter] = useState<"all" | CardCollectionStatus>("all");
  const [collection, setCollection] = useState<CardCollectionMap>({});

  useEffect(() => {
    setCollection(readCardCollection());
  }, []);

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

  const counts = useMemo(() => {
    let owned = 0;
    let duplicate = 0;
    let wishlist = 0;
    for (const item of items) {
      const st = collection[item.id];
      if (st === "owned") owned++;
      else if (st === "duplicate") duplicate++;
      else if (st === "wishlist") wishlist++;
    }
    return { owned, duplicate, wishlist, collected: owned + duplicate };
  }, [items, collection]);

  const visibleItems = useMemo(() => {
    if (collectionFilter === "all") return items;
    return items.filter((item) => collection[item.id] === collectionFilter);
  }, [items, collection, collectionFilter]);

  const progressPct = items.length > 0 ? Math.round((counts.collected / items.length) * 100) : 0;

  const binderPages = useMemo(() => {
    if (viewMode !== "binder") return [];
    const chunks: CardGridItem[][] = [];
    for (let i = 0; i < visibleItems.length; i += 9) {
      chunks.push(visibleItems.slice(i, i + 9));
    }
    return chunks;
  }, [viewMode, visibleItems]);

  return (
    <div className="space-y-4">
      {/* Collector Toolbar: view switcher + personal collection progress */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-gradient-to-r from-slate-950/90 via-card to-orange-950/30 px-3.5 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "all", label: labels.collectionAll, count: items.length },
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
          {/* Animated completion bar */}
          <div className="flex items-center gap-2 text-xs">
            <span className="font-medium text-muted-foreground">
              {labels.collectionProgress
                .replace("{owned}", String(counts.collected))
                .replace("{total}", String(items.length))}
            </span>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-muted/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 transition-[width] duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Grid 7 vs Binder 3x3 toggle */}
          <div className="inline-flex rounded-lg border border-border/80 bg-background/70 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === "grid"
                  ? "bg-gradient-to-r from-orange-500 to-amber-400 text-slate-950"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {labels.viewGrid}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("binder")}
              aria-pressed={viewMode === "binder"}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === "binder"
                  ? "bg-gradient-to-r from-sky-500 to-cyan-400 text-slate-950"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {labels.viewBinder}
            </button>
          </div>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <p className="rounded-xl border border-border bg-card/60 p-6 text-center text-sm text-muted-foreground">
          {labels.collectionEmptyFilter}
        </p>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
          {visibleItems.map((item, index) => (
            <CardCatalogTile
              key={item.id}
              item={item}
              index={index}
              status={collection[item.id]}
              onCycleStatus={handleCycleStatus}
              labels={labels}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {binderPages.map((pageItems, pageIndex) => (
            <section
              key={pageIndex}
              className="dbfr-binder-page rounded-2xl border border-amber-400/25 p-4 sm:p-6"
            >
              <div className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-amber-300/80">
                <span>{labels.binderPage.replace("{page}", String(pageIndex + 1))}</span>
                <span>{pageItems.length} / 9</span>
              </div>
              <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3.5 sm:grid-cols-3">
                {pageItems.map((item, idx) => (
                  <CardCatalogTile
                    key={item.id}
                    item={item}
                    index={idx}
                    status={collection[item.id]}
                    onCycleStatus={handleCycleStatus}
                    labels={labels}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
