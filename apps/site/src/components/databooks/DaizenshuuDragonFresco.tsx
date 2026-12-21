// SPDX-License-Identifier: Apache-2.0
"use client";

/**
 * Interactive 2D Shenron fresco for Daizenshuu 1-7 + Bonus volumes (Carddass 1-2 & Supplemental).
 *
 * Uses exact Daizenshuu cover proportions (20:29) and normalized book-unit coordinates (x, y, z)
 * so the 7 main covers can be arranged freely in 2D via drag-and-drop with magnetic edge snapping,
 * translucent alignment overlay, z-ordering, keyboard nudging, and JSON import/export (client-side
 * localStorage persistence only; zero database writes).
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BringToFront,
  Check,
  Copy,
  Eye,
  Magnet,
  Maximize2,
  Move,
  RotateCcw,
  SendToBack,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import { DragonBall } from "@aphrody/shenron-ui/toriyama";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { databookVariantUrl } from "@/lib/databook-media";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

export interface DaizenshuuFrescoItem {
  id: number;
  title: string;
  titleJa: string | null;
  cover: string | null;
  pageCount: number;
  publishedAt: number | null;
}

type FrescoPreset = "dragon3" | "dragon2" | "panorama" | "custom";

export interface VolumePlacement {
  /** Horizontal position in cover-width units (1 = 1 full cover width). */
  x: number;
  /** Vertical position in cover-height units (1 = 1 full cover height). */
  y: number;
  /** Stacking order when covers overlap slightly. */
  z: number;
}

interface FrescoLayoutV2 {
  preset: FrescoPreset;
  vols: Record<number, VolumePlacement>;
}

const STORAGE_KEY = "dbfr_daizenshuu_fresco_v2";
const BOOK_W = 20;
const BOOK_H = 29;
const BOOK_ASPECT = BOOK_W / BOOK_H;
const SNAP_THRESHOLD = 0.14;

/** 3-row Shenron puzzle: [4][5] above [2][3], [1][2][3] center, [6][7] below [3]. */
const PRESET_DRAGON_3: Record<number, VolumePlacement> = {
  1: { x: 0, y: 1, z: 1 },
  2: { x: 1, y: 1, z: 2 },
  3: { x: 2, y: 1, z: 3 },
  4: { x: 1, y: 0, z: 4 },
  5: { x: 2, y: 0, z: 5 },
  6: { x: 2, y: 2, z: 6 },
  7: { x: 3, y: 2, z: 7 },
};

/** 2-row Shenron layout: [4][5] above [3][6], [1][2][3][6][7] along bottom. */
const PRESET_DRAGON_2: Record<number, VolumePlacement> = {
  1: { x: 0, y: 1, z: 1 },
  2: { x: 1, y: 1, z: 2 },
  3: { x: 2, y: 1, z: 3 },
  4: { x: 2, y: 0, z: 4 },
  5: { x: 3, y: 0, z: 5 },
  6: { x: 3, y: 1, z: 6 },
  7: { x: 4, y: 1, z: 7 },
};

/** Classic 1-row horizontal panorama 1 -> 7. */
const PRESET_PANORAMA: Record<number, VolumePlacement> = {
  1: { x: 0, y: 0, z: 1 },
  2: { x: 1, y: 0, z: 2 },
  3: { x: 2, y: 0, z: 3 },
  4: { x: 3, y: 0, z: 4 },
  5: { x: 4, y: 0, z: 5 },
  6: { x: 5, y: 0, z: 6 },
  7: { x: 6, y: 0, z: 7 },
};

const DEFAULT_LAYOUT: FrescoLayoutV2 = {
  preset: "dragon3",
  vols: PRESET_DRAGON_3,
};

export function extractDaizenshuuVolumeNumber(item: {
  title: string;
  titleJa?: string | null;
}): number | null {
  const full = `${item.title} ${item.titleJa ?? ""}`;
  if (/supplemental|extra|carddass|補巻|別巻/i.test(full)) return null;
  const match = /(?:daizenshuu|大全集)\s*([1-7])\b/i.exec(full);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isInteger(n) && n >= 1 && n <= 7 ? n : null;
}

export function extractChozenshuVolumeNumber(item: {
  title: string;
  titleJa?: string | null;
}): number | null {
  const full = `${item.title} ${item.titleJa ?? ""}`;
  const match = /(?:ch[oō]zensh[uū]|超全集)\s*([1-4])\b/i.exec(full);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isInteger(n) && n >= 1 && n <= 4 ? n : null;
}

function classifyDaizenshuuBonus(item: DaizenshuuFrescoItem): "card1" | "card2" | "sup" | "other" {
  const full = `${item.title} ${item.titleJa ?? ""}`;
  if (/carddass/i.test(full) && /(?:part\s*1|1\b)/i.test(full)) return "card1";
  if (/carddass/i.test(full) && /(?:part\s*2|2\b)/i.test(full)) return "card2";
  if (/supplemental|tv\s+animation\s+part\s*3|補巻/i.test(full)) return "sup";
  return "other";
}

function roundCoord(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function normalizeVols(vols: Record<number, VolumePlacement>): Record<number, VolumePlacement> {
  const entries = Object.entries(vols);
  if (entries.length === 0) return PRESET_DRAGON_3;
  let minX = Infinity;
  let minY = Infinity;
  for (const [, p] of entries) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
  }
  const out: Record<number, VolumePlacement> = {};
  for (const [k, p] of entries) {
    out[Number(k)] = {
      x: roundCoord(p.x - minX),
      y: roundCoord(p.y - minY),
      z: p.z,
    };
  }
  return out;
}

function parseLayoutJson(raw: string | null): FrescoLayoutV2 | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FrescoLayoutV2> & Record<string, unknown>;
    const rawVols =
      parsed.vols && typeof parsed.vols === "object"
        ? (parsed.vols as Record<string, Partial<VolumePlacement>>)
        : (parsed as Record<string, Partial<VolumePlacement>>);
    const vols: Record<number, VolumePlacement> = {};
    let validCount = 0;
    for (let v = 1; v <= 7; v++) {
      const candidate = rawVols[String(v)];
      if (
        candidate &&
        typeof candidate.x === "number" &&
        typeof candidate.y === "number" &&
        Number.isFinite(candidate.x) &&
        Number.isFinite(candidate.y)
      ) {
        vols[v] = {
          x: roundCoord(Math.max(-6, Math.min(12, candidate.x))),
          y: roundCoord(Math.max(-6, Math.min(12, candidate.y))),
          z:
            typeof candidate.z === "number" && Number.isFinite(candidate.z)
              ? Math.max(1, Math.min(50, Math.round(candidate.z)))
              : v,
        };
        validCount++;
      } else {
        vols[v] = PRESET_DRAGON_3[v]!;
      }
    }
    if (validCount === 0) return null;
    const preset: FrescoPreset =
      parsed.preset === "dragon3" ||
      parsed.preset === "dragon2" ||
      parsed.preset === "panorama" ||
      parsed.preset === "custom"
        ? parsed.preset
        : "custom";
    return { preset, vols };
  } catch {
    return null;
  }
}

const frescoListeners = new Set<() => void>();
let cachedRawLayout: string | null | undefined;
let cachedParsedLayout: FrescoLayoutV2 = DEFAULT_LAYOUT;

function subscribeFrescoLayout(listener: () => void): () => void {
  frescoListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      frescoListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      cachedRawLayout = undefined;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    frescoListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getFrescoLayoutSnapshot(): FrescoLayoutV2 {
  if (typeof window === "undefined") return DEFAULT_LAYOUT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawLayout) return cachedParsedLayout;
    cachedRawLayout = raw;
    cachedParsedLayout = parseLayoutJson(raw) ?? DEFAULT_LAYOUT;
    return cachedParsedLayout;
  } catch {
    return DEFAULT_LAYOUT;
  }
}

function getServerFrescoLayoutSnapshot(): FrescoLayoutV2 {
  return DEFAULT_LAYOUT;
}

function warmCoverHiRes(cover: string | null) {
  if (!cover) return;
  const hi = databookVariantUrl(cover, 720);
  if (!hi) return;
  const img = new window.Image();
  img.src = hi;
}

interface DragState {
  vol: number;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  canvasW: number;
  canvasH: number;
  viewCols: number;
  viewRows: number;
  minX: number;
  minY: number;
}

export function DaizenshuuDragonFresco({
  items,
  access,
}: {
  items: DaizenshuuFrescoItem[];
  access?: AccessSnapshot | null;
}) {
  const t = useTranslations("wiki.databooks.grid");
  const text = useTranslations("wikiMediaCatalogue");
  const layout = useSyncExternalStore(
    subscribeFrescoLayout,
    getFrescoLayoutSnapshot,
    getServerFrescoLayoutSnapshot,
  );

  const [studioOpen, setStudioOpen] = useState(false);
  const [selectedVol, setSelectedVol] = useState<number>(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [ghostMode, setGhostMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importDraft, setImportDraft] = useState("");
  const [importError, setImportError] = useState(false);
  const [dragPreview, setDragPreview] = useState<{ vol: number; x: number; y: number } | null>(
    null,
  );
  const [snapGuides, setSnapGuides] = useState<{ x?: number; y?: number }>({});

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const persist = (next: FrescoLayoutV2) => {
    const serialized = JSON.stringify(next);
    cachedRawLayout = serialized;
    cachedParsedLayout = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Storage unavailable in private mode.
    }
    for (const listener of frescoListeners) {
      listener();
    }
  };

  const { mainVolumes, carddassPair, supplemental, otherBonus } = useMemo(() => {
    const main: Array<{ vol: number; item: DaizenshuuFrescoItem }> = [];
    const card: Array<{ order: number; item: DaizenshuuFrescoItem }> = [];
    const sup: DaizenshuuFrescoItem[] = [];
    const extra: DaizenshuuFrescoItem[] = [];

    for (const item of items) {
      const vol = extractDaizenshuuVolumeNumber(item);
      if (vol !== null) {
        main.push({ vol, item });
      } else {
        const kind = classifyDaizenshuuBonus(item);
        if (kind === "card1") card.push({ order: 1, item });
        else if (kind === "card2") card.push({ order: 2, item });
        else if (kind === "sup") sup.push(item);
        else extra.push(item);
      }
    }

    main.sort((a, b) => a.vol - b.vol);
    card.sort((a, b) => a.order - b.order);
    return {
      mainVolumes: main,
      carddassPair: card.map((c) => c.item),
      supplemental: sup,
      otherBonus: extra,
    };
  }, [items]);

  const effectivePos = (vol: number): VolumePlacement => {
    const base = layout.vols[vol] ?? PRESET_DRAGON_3[vol] ?? { x: vol - 1, y: 0, z: vol };
    if (dragPreview && dragPreview.vol === vol) {
      return { x: dragPreview.x, y: dragPreview.y, z: base.z };
    }
    return base;
  };

  // Compute tight view bounding box (or generous workspace bounds in Studio mode).
  const bounds = useMemo(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const { vol } of mainVolumes) {
      const p = layout.vols[vol] ?? PRESET_DRAGON_3[vol] ?? { x: vol - 1, y: 0, z: vol };
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x + 1 > maxX) maxX = p.x + 1;
      if (p.y + 1 > maxY) maxY = p.y + 1;
    }
    if (!Number.isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = 4;
      maxY = 3;
    }
    if (!studioOpen) {
      const cols = Math.max(1, maxX - minX);
      const rows = Math.max(1, maxY - minY);
      return { minX, minY, cols, rows };
    }
    const padX = 0.55;
    const padY = 0.4;
    const rawCols = maxX - minX + padX * 2;
    const rawRows = maxY - minY + padY * 2;
    const cols = Math.max(5.2, rawCols);
    const rows = Math.max(3.6, rawRows);
    const extraX = (cols - (maxX - minX)) / 2;
    const extraY = (rows - (maxY - minY)) / 2;
    return {
      minX: minX - extraX,
      minY: minY - extraY,
      cols,
      rows,
    };
  }, [layout.vols, mainVolumes, studioOpen]);

  const canvasAspect = (bounds.cols * BOOK_ASPECT) / bounds.rows;
  // Generous display size so the 7 Daizenshuu covers & golden Shenron artwork stand out clearly.
  const viewMaxWidthPx = studioOpen
    ? 920
    : layout.preset === "panorama"
      ? undefined
      : Math.round(640 * canvasAspect);

  const applyPreset = (preset: "dragon3" | "dragon2" | "panorama") => {
    const vols =
      preset === "dragon3"
        ? PRESET_DRAGON_3
        : preset === "dragon2"
          ? PRESET_DRAGON_2
          : PRESET_PANORAMA;
    persist({ preset, vols });
  };

  const updateVolume = (vol: number, patch: Partial<VolumePlacement>) => {
    const current = layout.vols[vol] ?? PRESET_DRAGON_3[vol] ?? { x: vol - 1, y: 0, z: vol };
    persist({
      preset: "custom",
      vols: {
        ...layout.vols,
        [vol]: {
          x: roundCoord(patch.x ?? current.x),
          y: roundCoord(patch.y ?? current.y),
          z: patch.z ?? current.z,
        },
      },
    });
  };

  const nudgeSelected = (dx: number, dy: number) => {
    const current = layout.vols[selectedVol] ?? PRESET_DRAGON_3[selectedVol];
    if (!current) return;
    updateVolume(selectedVol, { x: current.x + dx, y: current.y + dy });
  };

  const adjustZ = (direction: "front" | "back") => {
    const zValues = Object.values(layout.vols).map((v) => v.z);
    const maxZ = Math.max(7, ...zValues);
    const minZ = Math.min(1, ...zValues);
    updateVolume(selectedVol, {
      z: direction === "front" ? Math.min(50, maxZ + 1) : Math.max(1, minZ - 1),
    });
  };

  const fitAndNormalize = () => {
    persist({
      preset: layout.preset,
      vols: normalizeVols(layout.vols),
    });
  };

  const copyConfig = () => {
    const clean: FrescoLayoutV2 = {
      preset: layout.preset,
      vols: normalizeVols(layout.vols),
    };
    try {
      void navigator.clipboard?.writeText(JSON.stringify(clean, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked.
    }
  };

  const applyImportedConfig = () => {
    const parsed = parseLayoutJson(importDraft.trim());
    if (!parsed) {
      setImportError(true);
      return;
    }
    setImportError(false);
    persist({ preset: "custom", vols: normalizeVols(parsed.vols) });
    setImportOpen(false);
    setImportDraft("");
  };

  const computeSnappedPosition = (
    vol: number,
    rawX: number,
    rawY: number,
    allowSnap: boolean,
  ): { x: number; y: number; guideX?: number; guideY?: number } => {
    if (!allowSnap) return { x: roundCoord(rawX), y: roundCoord(rawY) };

    let bestX = rawX;
    let bestDx = SNAP_THRESHOLD;
    let guideX: number | undefined;

    let bestY = rawY;
    let bestDy = SNAP_THRESHOLD;
    let guideY: number | undefined;

    for (const { vol: otherVol } of mainVolumes) {
      if (otherVol === vol) continue;
      const o = layout.vols[otherVol] ?? PRESET_DRAGON_3[otherVol];
      if (!o) continue;

      const xTargets: Array<{ target: number; guide: number }> = [
        { target: o.x + 1, guide: o.x + 1 },
        { target: o.x - 1, guide: o.x },
        { target: o.x, guide: o.x },
      ];
      for (const c of xTargets) {
        const dist = Math.abs(rawX - c.target);
        if (dist < bestDx) {
          bestDx = dist;
          bestX = c.target;
          guideX = c.guide;
        }
      }

      const yTargets: Array<{ target: number; guide: number }> = [
        { target: o.y + 1, guide: o.y + 1 },
        { target: o.y - 1, guide: o.y },
        { target: o.y, guide: o.y },
      ];
      for (const c of yTargets) {
        const dist = Math.abs(rawY - c.target);
        if (dist < bestDy) {
          bestDy = dist;
          bestY = c.target;
          guideY = c.guide;
        }
      }
    }

    return {
      x: roundCoord(bestX),
      y: roundCoord(bestY),
      guideX,
      guideY,
    };
  };

  const handleTilePointerDown = (vol: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (!studioOpen) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedVol(vol);

    const pos = layout.vols[vol] ?? PRESET_DRAGON_3[vol] ?? { x: vol - 1, y: 0, z: vol };
    dragRef.current = {
      vol,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      canvasW: rect.width,
      canvasH: rect.height,
      viewCols: bounds.cols,
      viewRows: bounds.rows,
      minX: bounds.minX,
      minY: bounds.minY,
    };
    setDragPreview({ vol, x: pos.x, y: pos.y });
  };

  const handleTilePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dxUnits = ((e.clientX - drag.startClientX) / drag.canvasW) * drag.viewCols;
    const dyUnits = ((e.clientY - drag.startClientY) / drag.canvasH) * drag.viewRows;
    const rawX = Math.max(
      drag.minX - 0.15,
      Math.min(drag.minX + drag.viewCols - 0.85, drag.origX + dxUnits),
    );
    const rawY = Math.max(
      drag.minY - 0.15,
      Math.min(drag.minY + drag.viewRows - 0.85, drag.origY + dyUnits),
    );
    const snapped = computeSnappedPosition(drag.vol, rawX, rawY, snapEnabled && !e.shiftKey);
    setDragPreview({ vol: drag.vol, x: snapped.x, y: snapped.y });
    setSnapGuides({ x: snapped.guideX, y: snapped.guideY });
  };

  const handleTilePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalPos = dragPreview;
    dragRef.current = null;
    setDragPreview(null);
    setSnapGuides({});
    if (finalPos && finalPos.vol === drag.vol) {
      if (finalPos.x !== drag.origX || finalPos.y !== drag.origY) {
        updateVolume(drag.vol, { x: finalPos.x, y: finalPos.y });
      }
    }
  };

  useEffect(() => {
    if (!studioOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) return;
      const step = e.shiftKey ? 0.005 : 0.025;
      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowLeft") dx = -step;
      else if (e.key === "ArrowRight") dx = step;
      else if (e.key === "ArrowUp") dy = -step;
      else if (e.key === "ArrowDown") dy = step;
      else return;
      e.preventDefault();
      const current = layout.vols[selectedVol] ?? PRESET_DRAGON_3[selectedVol];
      if (!current) return;
      const next: FrescoLayoutV2 = {
        preset: "custom",
        vols: {
          ...layout.vols,
          [selectedVol]: {
            x: roundCoord(current.x + dx),
            y: roundCoord(current.y + dy),
            z: current.z,
          },
        },
      };
      const serialized = JSON.stringify(next);
      cachedRawLayout = serialized;
      cachedParsedLayout = next;
      try {
        window.localStorage.setItem(STORAGE_KEY, serialized);
      } catch {
        // Storage unavailable in private mode.
      }
      for (const listener of frescoListeners) {
        listener();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [studioOpen, selectedVol, layout.vols]);

  const renderBonusTile = (
    item: DaizenshuuFrescoItem,
    opts: { badge: string; trimBorder?: boolean; tileWidthClass: string },
  ) => {
    const coverSrc = item.cover ? (databookVariantUrl(item.cover, 720) ?? item.cover) : null;
    return (
      <div key={item.id} className={`relative min-w-0 ${opts.tileWidthClass}`}>
        <ClientGatedWrap
          access={access}
          href={`/wiki/databooks/${item.id}`}
          transitionTypes={["nav-forward"]}
          onMouseEnter={() => warmCoverHiRes(item.cover)}
          onTouchStart={() => warmCoverHiRes(item.cover)}
          aria-label={t("cardLabel", { category: "Daizenshuu", title: item.title })}
          className="group relative block aspect-[20/29] w-full overflow-hidden bg-white outline-none focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-dbz-orange"
        >
          {coverSrc && (
            <img
              src={coverSrc}
              alt={item.title}
              loading="eager"
              decoding="async"
              className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                opts.trimBorder ? "scale-[1.025]" : ""
              }`}
            />
          )}
          {item.pageCount > 0 && (
            <span className="pointer-events-none absolute top-1 right-1 z-10 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-dbz-yellow">
              {text("bookPages", { count: item.pageCount })}
            </span>
          )}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-1.5 pt-6 pb-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
            style={{
              background:
                "linear-gradient(to top, rgba(4, 5, 10, 0.94) 0%, rgba(4, 5, 10, 0.72) 60%, rgba(4, 5, 10, 0) 100%)",
            }}
          >
            <p className="text-[9px] font-bold text-dbz-orange">{opts.badge}</p>
            <p className="line-clamp-2 text-[10px] font-semibold leading-tight text-white">
              {item.title}
            </p>
          </div>
        </ClientGatedWrap>
      </div>
    );
  };

  return (
    <section
      aria-label={t("daizenshuuFrescoTitle")}
      className="relative overflow-hidden rounded-2xl border border-dbz-orange/25 bg-transparent px-2 py-3 sm:px-4 sm:py-4"
    >
      {/* Subtle golden Shenron radial aura on transparent backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 55% at 38% 52%, rgba(249, 115, 22, 0.12) 0%, rgba(250, 204, 21, 0.04) 45%, transparent 75%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-dbz-orange/60 to-transparent"
      />

      {/* Header bar + Arrange dragon Studio toggle */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <DragonBall etoiles={7} taille={20} decorative />
          <h2 className="font-display text-sm font-bold text-white sm:text-base">
            {t("daizenshuuFrescoTitle")}
          </h2>
          <span className="hidden text-xs text-white/55 md:inline">
            {t("daizenshuuFrescoHint")}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setStudioOpen((v) => !v)}
          aria-expanded={studioOpen}
          className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
            studioOpen
              ? "border-dbz-orange bg-dbz-orange text-black"
              : "border-dbz-orange/50 bg-dbz-orange/15 text-dbz-yellow hover:bg-dbz-orange hover:text-black"
          }`}
        >
          {studioOpen ? (
            <Check className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          )}
          <span>{studioOpen ? t("daizenshuuComposerClose") : t("daizenshuuComposerToggle")}</span>
        </button>
      </div>

      {/* Interactive 2D Dragon Studio Toolbar */}
      {studioOpen && (
        <div className="mb-3 space-y-2 rounded-xl border border-dbz-orange/35 bg-black/55 p-2.5 text-xs">
          {/* Row 1: Presets + Snap + Translucent + Fit + Copy/Import + Reset */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["dragon3", t("daizenshuuPresetDragon3")],
                ["dragon2", t("daizenshuuPresetTwoRows")],
                ["panorama", t("daizenshuuPresetPanorama")],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                aria-pressed={layout.preset === key}
                className={`min-h-8 rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                  layout.preset === key
                    ? "border-dbz-orange bg-dbz-orange/25 text-dbz-yellow"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/30"
                }`}
              >
                {label}
              </button>
            ))}

            <span className="mx-0.5 hidden h-5 w-px bg-white/15 sm:inline-block" aria-hidden />

            <button
              type="button"
              onClick={() => setSnapEnabled((v) => !v)}
              aria-pressed={snapEnabled}
              className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2 py-1 font-semibold transition-colors ${
                snapEnabled
                  ? "border-dbz-yellow/60 bg-dbz-yellow/15 text-dbz-yellow"
                  : "border-white/15 bg-white/[0.04] text-white/70 hover:border-white/30"
              }`}
            >
              <Magnet className="h-3.5 w-3.5" aria-hidden />
              <span>{snapEnabled ? t("daizenshuuSnapOn") : t("daizenshuuSnapOff")}</span>
            </button>

            <button
              type="button"
              onClick={() => setGhostMode((v) => !v)}
              aria-pressed={ghostMode}
              className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2 py-1 font-semibold transition-colors ${
                ghostMode
                  ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                  : "border-white/15 bg-white/[0.04] text-white/70 hover:border-white/30"
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden />
              <span>{t("daizenshuuGhostLabel")}</span>
            </button>

            <button
              type="button"
              onClick={fitAndNormalize}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2 py-1 font-semibold text-white/80 hover:border-white/35"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden />
              <span>{t("daizenshuuFitCanvas")}</span>
            </button>

            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={copyConfig}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 font-semibold text-white/85 hover:border-dbz-yellow/60 hover:text-dbz-yellow"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? t("daizenshuuCopiedConfig") : t("daizenshuuCopyConfig")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setImportOpen((v) => !v);
                  setImportError(false);
                }}
                aria-expanded={importOpen}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 font-semibold text-white/85 hover:border-dbz-orange/60 hover:text-white"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden />
                <span>{t("daizenshuuImportConfig")}</span>
              </button>

              <button
                type="button"
                onClick={() => persist(DEFAULT_LAYOUT)}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 font-semibold text-white/75 hover:border-dbz-orange/60 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                <span>{t("daizenshuuResetLayout")}</span>
              </button>
            </div>
          </div>

          {/* Row 2: Selected volume selector + fine nudge arrows + Z-order */}
          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2">
            <div className="flex items-center gap-1">
              {mainVolumes.map(({ vol }) => (
                <button
                  key={vol}
                  type="button"
                  onClick={() => setSelectedVol(vol)}
                  aria-pressed={selectedVol === vol}
                  className={`h-7 w-7 rounded-md border text-xs font-bold tabular-nums transition-colors ${
                    selectedVol === vol
                      ? "border-dbz-orange bg-dbz-orange text-black"
                      : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/35"
                  }`}
                >
                  {vol}
                </button>
              ))}
            </div>

            <span className="text-[11px] font-semibold text-dbz-yellow">
              {t("daizenshuuSelectedLabel", { number: selectedVol })}
            </span>

            <div className="flex items-center gap-0.5 rounded-lg border border-white/15 bg-black/50 p-0.5">
              <button
                type="button"
                onClick={() => nudgeSelected(-0.025, 0)}
                aria-label={t("daizenshuuMoveLeft", { number: selectedVol })}
                className="rounded p-1 text-white/80 hover:bg-dbz-orange/25 hover:text-dbz-orange"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(0, -0.025)}
                aria-label={t("daizenshuuMoveUp", { number: selectedVol })}
                className="rounded p-1 text-white/80 hover:bg-dbz-orange/25 hover:text-dbz-orange"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(0, 0.025)}
                aria-label={t("daizenshuuMoveDown", { number: selectedVol })}
                className="rounded p-1 text-white/80 hover:bg-dbz-orange/25 hover:text-dbz-orange"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(0.025, 0)}
                aria-label={t("daizenshuuMoveRight", { number: selectedVol })}
                className="rounded p-1 text-white/80 hover:bg-dbz-orange/25 hover:text-dbz-orange"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => adjustZ("front")}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-white/15 bg-white/[0.04] px-2 text-[11px] font-semibold text-white/80 hover:border-dbz-orange/60"
              >
                <BringToFront className="h-3 w-3" aria-hidden />
                <span>{t("daizenshuuBringFront")}</span>
              </button>
              <button
                type="button"
                onClick={() => adjustZ("back")}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-white/15 bg-white/[0.04] px-2 text-[11px] font-semibold text-white/80 hover:border-dbz-orange/60"
              >
                <SendToBack className="h-3 w-3" aria-hidden />
                <span>{t("daizenshuuSendBack")}</span>
              </button>
            </div>

            <span className="ml-auto hidden items-center gap-1 text-[11px] text-white/55 lg:inline-flex">
              <Move className="h-3 w-3 text-dbz-orange" aria-hidden />
              <span>{t("daizenshuuDragHint")}</span>
            </span>
          </div>

          <p className="text-[11px] text-white/55 lg:hidden">{t("daizenshuuDragHint")}</p>

          {/* Optional JSON import box */}
          {importOpen && (
            <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2 sm:flex-row sm:items-start">
              <textarea
                rows={2}
                value={importDraft}
                onChange={(e) => {
                  setImportDraft(e.target.value);
                  setImportError(false);
                }}
                placeholder={t("daizenshuuImportPlaceholder")}
                className="w-full flex-1 rounded-lg border border-white/15 bg-black/70 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-white/35 focus:border-dbz-orange focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={applyImportedConfig}
                  className="min-h-8 rounded-lg bg-dbz-orange px-3 py-1 text-xs font-bold text-black hover:bg-dbz-yellow"
                >
                  {t("daizenshuuImportApply")}
                </button>
                {importError && (
                  <span className="text-[11px] font-semibold text-red-400">
                    {t("daizenshuuImportError")}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Stage: 2D Shenron Canvas on transparent backdrop (left) + Bonus Volumes (right) */}
      <div className="relative z-10 flex flex-col gap-6 xl:flex-row xl:items-center">
        {/* 1. The 7 main Daizenshuu assembled in 2D */}
        <div className="min-w-0 xl:flex-[7]">
          <div
            className={`flex justify-center rounded-xl transition-colors ${
              studioOpen
                ? "border border-dashed border-dbz-orange/45 bg-black/30 p-2 sm:p-3"
                : "bg-transparent p-1 sm:p-2"
            }`}
          >
            <div
              ref={canvasRef}
              aria-label={t("daizenshuuCanvasAria")}
              className="relative w-full select-none"
              style={{
                aspectRatio: String(canvasAspect),
                maxWidth: viewMaxWidthPx ? `${viewMaxWidthPx}px` : undefined,
                filter: studioOpen
                  ? undefined
                  : "drop-shadow(0 18px 34px rgba(0, 0, 0, 0.72)) drop-shadow(0 0 26px rgba(249, 115, 22, 0.16))",
                backgroundImage: studioOpen
                  ? "radial-gradient(rgba(250, 204, 21, 0.24) 1px, transparent 1px)"
                  : undefined,
                backgroundSize: studioOpen ? "20px 20px" : undefined,
              }}
            >
              {/* Magnetic snap guide lines while dragging */}
              {studioOpen && snapGuides.x !== undefined && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 z-50 w-px border-l border-dashed border-dbz-orange"
                  style={{ left: `${((snapGuides.x - bounds.minX) / bounds.cols) * 100}%` }}
                />
              )}
              {studioOpen && snapGuides.y !== undefined && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 z-50 h-px border-t border-dashed border-dbz-orange"
                  style={{ top: `${((snapGuides.y - bounds.minY) / bounds.rows) * 100}%` }}
                />
              )}

              {mainVolumes.map(({ vol, item }) => {
                const pos = effectivePos(vol);
                const leftPct = ((pos.x - bounds.minX) / bounds.cols) * 100;
                const topPct = ((pos.y - bounds.minY) / bounds.rows) * 100;
                const widthPct = (1 / bounds.cols) * 100;
                const heightPct = (1 / bounds.rows) * 100;
                const isDragging = dragPreview?.vol === vol;
                const isSelected = studioOpen && selectedVol === vol;
                const coverSrc = item.cover
                  ? (databookVariantUrl(item.cover, 720) ?? item.cover)
                  : null;

                const tileStyle: React.CSSProperties = {
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  zIndex: isDragging ? 40 : isSelected ? Math.max(pos.z, 25) : pos.z,
                  opacity: studioOpen && ghostMode && isSelected ? 0.72 : 1,
                };

                if (studioOpen) {
                  return (
                    <div
                      key={item.id}
                      onPointerDown={(e) => handleTilePointerDown(vol, e)}
                      onPointerMove={handleTilePointerMove}
                      onPointerUp={handleTilePointerUp}
                      onPointerCancel={handleTilePointerUp}
                      style={tileStyle}
                      className={`absolute touch-none bg-white transition-shadow ${
                        isDragging
                          ? "cursor-grabbing shadow-2xl ring-2 ring-dbz-orange"
                          : isSelected
                            ? "cursor-grab shadow-lg ring-2 ring-dbz-orange"
                            : "cursor-grab hover:ring-1 hover:ring-dbz-orange/70"
                      }`}
                    >
                      {coverSrc && (
                        <img
                          src={coverSrc}
                          alt={item.title}
                          draggable={false}
                          loading="eager"
                          decoding="async"
                          className="pointer-events-none h-full w-full object-fill"
                        />
                      )}
                      <span className="pointer-events-none absolute top-1 left-1 rounded bg-dbz-orange px-1.5 py-0.5 text-[10px] font-black text-black shadow">
                        {vol}
                      </span>
                    </div>
                  );
                }

                return (
                  <div key={item.id} style={tileStyle} className="absolute bg-white">
                    <ClientGatedWrap
                      access={access}
                      href={`/wiki/databooks/${item.id}`}
                      transitionTypes={["nav-forward"]}
                      onMouseEnter={() => warmCoverHiRes(item.cover)}
                      onTouchStart={() => warmCoverHiRes(item.cover)}
                      aria-label={t("cardLabel", { category: "Daizenshuu", title: item.title })}
                      className="group relative block h-full w-full overflow-hidden outline-none focus-visible:z-30 focus-visible:ring-2 focus-visible:ring-dbz-orange"
                    >
                      {coverSrc && (
                        <img
                          src={coverSrc}
                          alt={item.title}
                          loading="eager"
                          decoding="async"
                          className="h-full w-full object-fill transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      )}
                      {item.pageCount > 0 && (
                        <span className="pointer-events-none absolute top-1 right-1 z-10 rounded bg-black/80 px-1 py-0.5 text-[9px] font-bold tabular-nums text-dbz-yellow">
                          {text("bookPages", { count: item.pageCount })}
                        </span>
                      )}
                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-1.5 pt-5 pb-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                        style={{
                          background:
                            "linear-gradient(to top, rgba(4, 5, 10, 0.94) 0%, rgba(4, 5, 10, 0.72) 60%, rgba(4, 5, 10, 0) 100%)",
                        }}
                      >
                        <p className="text-[9px] font-bold text-dbz-orange">
                          {t("daizenshuuVolumeBadge", { number: vol })}
                        </p>
                        <p className="line-clamp-2 text-[10px] font-semibold leading-tight text-white">
                          {item.title}
                        </p>
                      </div>
                    </ClientGatedWrap>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] font-semibold text-white/60">
            <span className="text-dbz-orange">1 → 7</span>
            <span className="tabular-nums">
              {t("collectionWorksCount", { count: mainVolumes.length })}
            </span>
          </div>
        </div>

        {/* 2. Bonus volumes on the right: Carddass 1 & 2 (their own dragon) + Supplemental */}
        {(carddassPair.length > 0 || supplemental.length > 0 || otherBonus.length > 0) && (
          <div className="min-w-0 xl:flex-[3] xl:border-l xl:border-white/10 xl:pl-6">
            <div className="mb-2.5 flex items-center justify-between gap-2 text-xs font-bold text-dbz-yellow">
              <span>{t("daizenshuuBonusTitle")}</span>
              <span className="text-[11px] font-medium text-white/50">
                {t("daizenshuuBonusCarddass")} · {t("daizenshuuBonusSup")}
              </span>
            </div>
            <div className="flex flex-wrap items-end gap-4 xl:flex-col xl:items-center">
              {carddassPair.length > 0 && (
                <div className="w-full max-w-[330px]">
                  <div
                    className="grid grid-cols-2 overflow-hidden rounded-lg"
                    style={{
                      filter:
                        "drop-shadow(0 14px 26px rgba(0, 0, 0, 0.65)) drop-shadow(0 0 18px rgba(250, 204, 21, 0.14))",
                    }}
                  >
                    {carddassPair.map((item, idx) =>
                      renderBonusTile(item, {
                        badge: t("daizenshuuBonusCarddass"),
                        trimBorder: idx === 1,
                        tileWidthClass: "w-full",
                      }),
                    )}
                  </div>
                  <p className="mt-1.5 text-center text-[11px] font-semibold text-white/60">
                    {t("daizenshuuBonusCarddass")}
                  </p>
                </div>
              )}

              {supplemental.map((item) => (
                <div key={item.id} className="w-[155px] sm:w-[168px]">
                  <div
                    className="overflow-hidden rounded-lg"
                    style={{
                      filter: "drop-shadow(0 14px 26px rgba(0, 0, 0, 0.65))",
                    }}
                  >
                    {renderBonusTile(item, {
                      badge: t("daizenshuuBonusSup"),
                      tileWidthClass: "w-full",
                    })}
                  </div>
                  <p className="mt-1.5 text-center text-[11px] font-semibold text-white/60">
                    {t("daizenshuuBonusSup")}
                  </p>
                </div>
              ))}

              {otherBonus.map((item) => (
                <div key={item.id} className="w-[155px] sm:w-[168px]">
                  <div
                    className="overflow-hidden rounded-lg"
                    style={{
                      filter: "drop-shadow(0 14px 26px rgba(0, 0, 0, 0.65))",
                    }}
                  >
                    {renderBonusTile(item, {
                      badge: t("daizenshuuBonusTitle"),
                      tileWidthClass: "w-full",
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
