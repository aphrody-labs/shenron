// SPDX-License-Identifier: Apache-2.0
"use client";

/**
 * Fresque Shenron des Daizenshuu (1 → 7) + Volumes bonus (Carddass 1–2 & Supplément).
 *
 * Les 7 tomes principaux forment la fresque dorée de Shenron dessinée par Akira Toriyama ;
 * les deux Carddass Perfect File (Part 1 + Part 2) forment leur propre dragon sur la droite,
 * accompagnés du volume Supplémentaire (TV Animation Part 3). Un outil d'ajustement intégré
 * permet d'affiner librement les décalages, l'espacement ou les préréglages et d'exporter
 * la configuration en JSON (persistance locale uniquement, zéro écriture en base).
 */
import { useMemo, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  RotateCcw,
  SlidersHorizontal,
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

type FrescoPreset = "panorama" | "wave" | "two-rows";

interface VolumeOffset {
  x: number;
  y: number;
}

interface FrescoConfig {
  preset: FrescoPreset;
  gap: number;
  offsets: Record<number, VolumeOffset>;
}

const STORAGE_KEY = "dbfr_daizenshuu_fresco_v1";

const DEFAULT_CONFIG: FrescoConfig = {
  preset: "panorama",
  gap: 0,
  offsets: {},
};

const WAVE_OFFSETS: Record<number, VolumeOffset> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: 10 },
  3: { x: 0, y: 18 },
  4: { x: 0, y: -16 },
  5: { x: 0, y: -22 },
  6: { x: 0, y: 10 },
  7: { x: 0, y: 4 },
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

const frescoListeners = new Set<() => void>();
let cachedRawConfig: string | null | undefined;
let cachedParsedConfig: FrescoConfig = DEFAULT_CONFIG;

function subscribeFrescoConfig(listener: () => void): () => void {
  frescoListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      frescoListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      cachedRawConfig = undefined;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    frescoListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getFrescoConfigSnapshot(): FrescoConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawConfig) return cachedParsedConfig;
    cachedRawConfig = raw;
    cachedParsedConfig = parseSavedConfig(raw);
    return cachedParsedConfig;
  } catch {
    return DEFAULT_CONFIG;
  }
}

function getServerFrescoConfigSnapshot(): FrescoConfig {
  return DEFAULT_CONFIG;
}

function parseSavedConfig(raw: string | null): FrescoConfig {
  if (!raw) return DEFAULT_CONFIG;
  try {
    const parsed = JSON.parse(raw) as Partial<FrescoConfig>;
    const preset: FrescoPreset =
      parsed.preset === "wave" || parsed.preset === "two-rows" ? parsed.preset : "panorama";
    const gap =
      typeof parsed.gap === "number" && Number.isFinite(parsed.gap)
        ? Math.max(0, Math.min(16, Math.round(parsed.gap)))
        : 0;
    const offsets: Record<number, VolumeOffset> = {};
    if (parsed.offsets && typeof parsed.offsets === "object") {
      for (const [k, v] of Object.entries(parsed.offsets)) {
        const id = Number(k);
        if (
          Number.isFinite(id) &&
          v &&
          typeof v.x === "number" &&
          typeof v.y === "number" &&
          Number.isFinite(v.x) &&
          Number.isFinite(v.y)
        ) {
          offsets[id] = {
            x: Math.max(-48, Math.min(48, Math.round(v.x))),
            y: Math.max(-48, Math.min(48, Math.round(v.y))),
          };
        }
      }
    }
    return { preset, gap, offsets };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function warmCoverHiRes(cover: string | null) {
  if (!cover) return;
  const hi = databookVariantUrl(cover, 720);
  if (!hi) return;
  const img = new window.Image();
  img.src = hi;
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
  const [composerOpen, setComposerOpen] = useState(false);
  const config = useSyncExternalStore(
    subscribeFrescoConfig,
    getFrescoConfigSnapshot,
    getServerFrescoConfigSnapshot,
  );
  const [copied, setCopied] = useState(false);

  const persist = (next: FrescoConfig) => {
    const serialized = JSON.stringify(next);
    cachedRawConfig = serialized;
    cachedParsedConfig = next;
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

  const applyPreset = (preset: FrescoPreset) => {
    persist({
      preset,
      gap: preset === "two-rows" ? 4 : 0,
      offsets: {},
    });
  };

  const nudge = (id: number, dx: number, dy: number) => {
    const current = config.offsets[id] ?? { x: 0, y: 0 };
    persist({
      ...config,
      offsets: {
        ...config.offsets,
        [id]: {
          x: Math.max(-48, Math.min(48, current.x + dx)),
          y: Math.max(-48, Math.min(48, current.y + dy)),
        },
      },
    });
  };

  const copyConfig = () => {
    try {
      void navigator.clipboard?.writeText(JSON.stringify(config, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked.
    }
  };

  const offsetFor = (id: number, vol?: number): VolumeOffset => {
    const custom = config.offsets[id];
    const base = config.preset === "wave" && vol ? (WAVE_OFFSETS[vol] ?? { x: 0, y: 0 }) : { x: 0, y: 0 };
    return {
      x: base.x + (custom?.x ?? 0),
      y: base.y + (custom?.y ?? 0),
    };
  };

  const renderTile = (
    item: DaizenshuuFrescoItem,
    opts: { vol?: number; badge: string; trimBorder?: boolean; tileWidthClass: string },
  ) => {
    const off = offsetFor(item.id, opts.vol);
    const hasOffset = off.x !== 0 || off.y !== 0;
    const coverSrc = item.cover ? (databookVariantUrl(item.cover, 720) ?? item.cover) : null;
    return (
      <div
        key={item.id}
        className={`relative min-w-0 transition-transform duration-200 ${opts.tileWidthClass}`}
        style={hasOffset ? { transform: `translate3d(${off.x}px, ${off.y}px, 0)` } : undefined}
      >
        <ClientGatedWrap
          access={access}
          href={`/wiki/databooks/${item.id}`}
          transitionTypes={["nav-forward"]}
          onMouseEnter={() => warmCoverHiRes(item.cover)}
          onTouchStart={() => warmCoverHiRes(item.cover)}
          aria-label={t("cardLabel", { category: "Daizenshuu", title: item.title })}
          className="group relative block aspect-[2/3] w-full overflow-hidden bg-white outline-none focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-dbz-orange"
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
          {/* Numéro de tome + pages discrets en haut à droite pour préserver le dessin doré de Shenron */}
          <div className="pointer-events-none absolute top-1 right-1 z-10 flex items-center gap-1">
            {item.pageCount > 0 && (
              <span className="rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-dbz-yellow">
                {text("bookPages", { count: item.pageCount })}
              </span>
            )}
          </div>
          {/* Infobulle au survol / focus */}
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

        {composerOpen && (
          <div className="mt-1 flex items-center justify-center gap-0.5 rounded-lg border border-white/15 bg-black/80 p-0.5">
            <button
              type="button"
              onClick={() => nudge(item.id, -4, 0)}
              aria-label={t("daizenshuuMoveLeft", { number: opts.vol ?? item.id })}
              className="rounded p-1 text-white/75 hover:bg-dbz-orange/25 hover:text-dbz-orange"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => nudge(item.id, 0, -4)}
              aria-label={t("daizenshuuMoveUp", { number: opts.vol ?? item.id })}
              className="rounded p-1 text-white/75 hover:bg-dbz-orange/25 hover:text-dbz-orange"
            >
              <ArrowUp className="h-3 w-3" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => nudge(item.id, 0, 4)}
              aria-label={t("daizenshuuMoveDown", { number: opts.vol ?? item.id })}
              className="rounded p-1 text-white/75 hover:bg-dbz-orange/25 hover:text-dbz-orange"
            >
              <ArrowDown className="h-3 w-3" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => nudge(item.id, 4, 0)}
              aria-label={t("daizenshuuMoveRight", { number: opts.vol ?? item.id })}
              className="rounded p-1 text-white/75 hover:bg-dbz-orange/25 hover:text-dbz-orange"
            >
              <ArrowRight className="h-3 w-3" aria-hidden />
            </button>
          </div>
        )}
      </div>
    );
  };

  const topRowTwoRows = mainVolumes.filter((v) => v.vol === 4 || v.vol === 5);
  const bottomRowTwoRows = [1, 2, 3, 6, 7]
    .map((n) => mainVolumes.find((v) => v.vol === n))
    .filter((v): v is { vol: number; item: DaizenshuuFrescoItem } => Boolean(v));

  return (
    <section
      aria-label={t("daizenshuuFrescoTitle")}
      className="relative overflow-hidden rounded-2xl border border-dbz-orange/40 bg-gradient-to-br from-[#231506]/95 via-dbz-card/95 to-[#120d18]/95 p-3 shadow-xl shadow-black/40 sm:p-4"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-dbz-orange via-dbz-yellow to-transparent"
      />

      {/* En-tête de la fresque + bouton outil d'ajustement */}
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
          onClick={() => setComposerOpen((v) => !v)}
          aria-expanded={composerOpen}
          className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
            composerOpen
              ? "border-dbz-orange bg-dbz-orange text-black"
              : "border-white/15 bg-black/40 text-white/80 hover:border-dbz-orange/60 hover:text-white"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          <span>{composerOpen ? t("daizenshuuComposerClose") : t("daizenshuuComposerToggle")}</span>
        </button>
      </div>

      {/* Atelier d'ajustement de la fresque (optionnel, dépliable) */}
      {composerOpen && (
        <div className="mb-3 space-y-2 rounded-xl border border-dbz-orange/30 bg-black/45 p-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["panorama", t("daizenshuuPresetPanorama")],
                ["wave", t("daizenshuuPresetWave")],
                ["two-rows", t("daizenshuuPresetTwoRows")],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                aria-pressed={config.preset === key}
                className={`min-h-8 rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                  config.preset === key
                    ? "border-dbz-orange bg-dbz-orange/20 text-dbz-yellow"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/30"
                }`}
              >
                {label}
              </button>
            ))}

            <label className="ml-auto flex items-center gap-2 text-white/75">
              <span>{t("daizenshuuGapLabel")}</span>
              <input
                type="range"
                min={0}
                max={12}
                step={2}
                value={config.gap}
                onChange={(e) => persist({ ...config, gap: Number(e.target.value) })}
                className="w-20 accent-dbz-orange"
              />
              <span className="w-8 text-right tabular-nums text-dbz-yellow">{config.gap} px</span>
            </label>

            <button
              type="button"
              onClick={copyConfig}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 font-semibold text-white/85 hover:border-dbz-yellow/60 hover:text-dbz-yellow"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? t("daizenshuuCopiedConfig") : t("daizenshuuCopyConfig")}</span>
            </button>

            <button
              type="button"
              onClick={() => persist(DEFAULT_CONFIG)}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 font-semibold text-white/75 hover:border-dbz-orange/60 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              <span>{t("daizenshuuResetLayout")}</span>
            </button>
          </div>
          <p className="text-[11px] text-white/55">{t("daizenshuuComposerHelp")}</p>
        </div>
      )}

      {/* Scène principale : Fresque Shenron 1 → 7 à gauche + Volumes bonus à droite */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end">
        {/* 1. Les 7 Daizenshuu principaux formant Shenron */}
        <div className="min-w-0 xl:flex-[7]">
          <div className="overflow-x-auto pb-1 lg:overflow-visible [scrollbar-width:thin]">
            {config.preset === "two-rows" ? (
              <div className="inline-flex min-w-full flex-col items-center rounded-xl border border-dbz-orange/35 bg-white p-2 shadow-inner">
                <div
                  className="flex justify-center"
                  style={{ gap: `${config.gap}px`, marginLeft: "20%" }}
                >
                  {topRowTwoRows.map(({ vol, item }) =>
                    renderTile(item, {
                      vol,
                      badge: t("daizenshuuVolumeBadge", { number: vol }),
                      tileWidthClass: "w-[116px] shrink-0 sm:w-[132px]",
                    }),
                  )}
                </div>
                <div className="flex justify-center" style={{ gap: `${config.gap}px` }}>
                  {bottomRowTwoRows.map(({ vol, item }) =>
                    renderTile(item, {
                      vol,
                      badge: t("daizenshuuVolumeBadge", { number: vol }),
                      tileWidthClass: "w-[116px] shrink-0 sm:w-[132px]",
                    }),
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`flex w-max items-center rounded-xl border border-dbz-orange/40 bg-white shadow-inner lg:grid lg:w-full lg:grid-cols-7 ${
                  composerOpen
                    ? "overflow-visible px-1 py-4"
                    : config.preset === "wave"
                      ? "overflow-hidden px-1 py-6"
                      : "overflow-hidden p-0"
                }`}
                style={{ gap: `${config.gap}px` }}
              >
                {mainVolumes.map(({ vol, item }) =>
                  renderTile(item, {
                    vol,
                    badge: t("daizenshuuVolumeBadge", { number: vol }),
                    tileWidthClass: "w-[116px] shrink-0 lg:w-full lg:shrink",
                  }),
                )}
              </div>
            )}
          </div>
          {/* Légende des tomes sous la fresque */}
          <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] font-semibold text-white/60">
            <span className="text-dbz-orange">1 → 7</span>
            <span className="tabular-nums">
              {t("collectionWorksCount", { count: mainVolumes.length })}
            </span>
          </div>
        </div>

        {/* 2. Volumes bonus sur le côté : Carddass 1 & 2 (leur propre dragon!) + Supplément */}
        {(carddassPair.length > 0 || supplemental.length > 0 || otherBonus.length > 0) && (
          <div className="min-w-0 xl:flex-[3] xl:border-l xl:border-white/10 xl:pl-4">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-dbz-yellow">
              <span>{t("daizenshuuBonusTitle")}</span>
              <span className="text-white/50">
                {t("daizenshuuBonusCarddass")} · {t("daizenshuuBonusSup")}
              </span>
            </div>
            <div className="flex flex-wrap items-end gap-2.5 xl:grid xl:grid-cols-3">
              {/* Paire Carddass Perfect File 1 + 2 soudée bord à bord -> forme leur Shenron */}
              {carddassPair.length > 0 && (
                <div
                  className={`flex rounded-xl border border-dbz-yellow/45 bg-white shadow-inner xl:col-span-2 xl:grid xl:grid-cols-2 ${
                    composerOpen ? "overflow-visible p-1" : "overflow-hidden"
                  }`}
                  style={{ gap: `${config.gap}px` }}
                >
                  {carddassPair.map((item, idx) =>
                    renderTile(item, {
                      badge: t("daizenshuuBonusCarddass"),
                      trimBorder: idx === 1,
                      tileWidthClass: "w-[116px] shrink-0 sm:w-[128px] xl:w-full xl:shrink",
                    }),
                  )}
                </div>
              )}

              {/* Volume Supplémentaire (TV Animation Part 3 — Shenron de face) */}
              {supplemental.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border border-dbz-orange/45 bg-white shadow-inner xl:col-span-1 ${
                    composerOpen ? "overflow-visible p-1" : "overflow-hidden"
                  }`}
                >
                  {renderTile(item, {
                    badge: t("daizenshuuBonusSup"),
                    tileWidthClass: "w-[116px] shrink-0 sm:w-[128px] xl:w-full xl:shrink",
                  })}
                </div>
              ))}

              {otherBonus.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border border-white/20 bg-white shadow-inner xl:col-span-1 ${
                    composerOpen ? "overflow-visible p-1" : "overflow-hidden"
                  }`}
                >
                  {renderTile(item, {
                    badge: t("daizenshuuBonusTitle"),
                    tileWidthClass: "w-[116px] shrink-0 sm:w-[128px] xl:w-full xl:shrink",
                  })}
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] font-semibold text-white/55">
              <span>{t("daizenshuuBonusCarddass")}</span>
              <span>{t("daizenshuuBonusSup")}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
