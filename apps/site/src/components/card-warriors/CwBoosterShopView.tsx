// SPDX-License-Identifier: Apache-2.0
"use client";

import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DragonBall } from "@aphrody/shenron-ui/toriyama";
import { cwAudio } from "@/lib/card-warriors/audio";
import { CARD_BY_ID, cardFullUrl, cardThumbUrl, rarityMeta } from "@/lib/card-warriors/catalog";
import { getPackEligiblePool, PACK_BY_ID } from "@/lib/card-warriors/packs";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import type {
  CwCard,
  DynamicPackQuote,
  OwnedCardRecord,
  PackDefinition,
  PackId,
  PackSize,
  SeasonInfo,
  ZeniMarketIndex,
} from "@/lib/card-warriors/types";
import { CwBoosterOpeningModal } from "./CwBoosterOpeningModal";
import { CwCardQuickInspect } from "./CwCardQuickInspect";
import { CwCardVisual } from "./CwCardVisual";
import { CwInfoGuideModal } from "./CwInfoGuideModal";
import { CwZeniMarketChart } from "./CwZeniMarketChart";

interface CwBoosterShopViewProps {
  authenticated: boolean;
  zeni: number;
  boosterTickets?: number;
  pityState?: Record<string, { leg: number; sup: number }>;
  season: SeasonInfo;
  zeniIndex: ZeniMarketIndex;
  quotes: DynamicPackQuote[];
  inventory: OwnedCardRecord[];
  sealedPacks: Record<PackId, { quantity: number; lockedQuantity: number }>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const SEVEN_STARS = [1, 2, 3, 4, 5, 6, 7] as const;

function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(250, 204, 21, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function IllustratedPackThumb({
  pack,
  spLabel,
  allLabel,
  onHoverCard,
  onTapCard,
}: {
  pack: PackDefinition;
  spLabel: string;
  allLabel: string;
  onHoverCard?: (card: CwCard | null) => void;
  onTapCard?: (card: CwCard) => void;
}) {
  return (
    <div
      className="cw-pack-thumb flex shrink-0 flex-col items-center justify-between p-2"
      style={{
        background: `linear-gradient(155deg, ${pack.accentColor} 0%, #172033 55%, #080c16 100%)`,
      }}
    >
      <div className="cw-pack-crimp-top" />
      <div className="cw-pack-crimp-bot" />
      <span className="relative z-10 mt-2 rounded bg-slate-950/90 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-amber-300">
        {pack.code}
      </span>

      <div className="relative z-10 flex items-center justify-center">
        {pack.coverCardIds.map((cid, idx) => {
          const cObj = CARD_BY_ID.get(cid);
          return (
            <img
              key={cid}
              src={cardThumbUrl(cid)}
              alt=""
              loading="lazy"
              onMouseEnter={() => cObj && onHoverCard?.(cObj)}
              onMouseLeave={() => onHoverCard?.(null)}
              onClick={(e) => {
                if (cObj && onTapCard) {
                  e.stopPropagation();
                  onTapCard(cObj);
                }
              }}
              className={`h-16 w-11 cursor-pointer rounded border border-black object-cover shadow-md transition hover:scale-110 ${
                idx === 0
                  ? "-mr-4 -rotate-12 opacity-85"
                  : idx === 2
                    ? "-ml-4 rotate-12 opacity-85"
                    : "z-10 scale-110 ring-1 ring-amber-300"
              }`}
            />
          );
        })}
      </div>

      <span
        className="relative z-10 mb-2 rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950"
        style={{ backgroundColor: pack.accentColor }}
      >
        {pack.spFocus
          ? spLabel
          : pack.themeFilter
            ? pack.code
            : pack.setFilter
              ? pack.setFilter.join("/")
              : allLabel}
      </span>
    </div>
  );
}

export function CwBoosterShopView({
  authenticated,
  zeni,
  boosterTickets = 0,
  pityState = {},
  season,
  zeniIndex,
  quotes,
  inventory,
  sealedPacks,
  onRefresh,
  onNotify,
}: CwBoosterShopViewProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [sizeByPack, setSizeByPack] = useState<Partial<Record<PackId, PackSize>>>({});
  const [countdownText, setCountdownText] = useState("");
  const [inspectPoolPack, setInspectPoolPack] = useState<PackDefinition | null>(null);
  const [poolRarityFilter, setPoolRarityFilter] = useState<string>("all");
  const [poolMissingOnly, setPoolMissingOnly] = useState(false);
  const [focusCardIds, setFocusCardIds] = useState<number[]>([]);
  const [pullFeed, setPullFeed] = useState<
    { id: string; username: string; cardId: number; rarity: number; isFoil: boolean }[]
  >([]);

  useEffect(() => {
    let active = true;
    void fetch("/api/card-warriors/packs", { cache: "no-store" })
      .then((r) => r.json())
      .then(
        (d: {
          ok?: boolean;
          focusCardIds?: number[];
          pullFeed?: {
            id: string;
            username: string;
            cardId: number;
            rarity: number;
            isFoil: boolean;
          }[];
        }) => {
          if (!active || !d.ok) return;
          if (Array.isArray(d.focusCardIds)) setFocusCardIds(d.focusCardIds);
          if (Array.isArray(d.pullFeed)) setPullFeed(d.pullFeed);
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [zeni]);
  const [hoverCard, setHoverCard] = useState<CwCard | null>(null);
  const [pinnedCard, setPinnedCard] = useState<CwCard | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [showMarketChart, setShowMarketChart] = useState(false);

  const ownedQtyMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of inventory) m.set(r.cardId, r.quantity);
    return m;
  }, [inventory]);

  const [openingSession, setOpeningSession] = useState<{
    pack: PackDefinition;
    packSize: PackSize;
    reopenPrice: number | null;
    pulls: { card: CwCard; isNew: boolean; foil?: boolean }[];
  } | null>(null);

  const ownedSet = useMemo(() => new Set(inventory.map((r) => r.cardId)), [inventory]);

  const activeQuotes = useMemo(() => quotes.filter((q) => q.availableThisSeason), [quotes]);
  const vaultedQuotes = useMemo(() => quotes.filter((q) => !q.availableThisSeason), [quotes]);

  // Auto-advance the featured Gacha Banner carousel every 6 seconds
  useEffect(() => {
    if (carouselPaused || activeQuotes.length <= 1) return;
    const id = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % activeQuotes.length);
    }, 6000);
    return () => clearInterval(id);
  }, [carouselPaused, activeQuotes.length]);

  const safeBannerIdx = activeQuotes.length > 0 ? bannerIndex % activeQuotes.length : 0;
  const featuredQuote = activeQuotes[safeBannerIdx] ?? quotes[0] ?? null;

  // Live weekly season countdown
  useEffect(() => {
    const update = () => {
      const remMs = Math.max(0, new Date(season.endsAt).getTime() - Date.now());
      const days = Math.floor(remMs / 86_400_000);
      const hours = Math.floor((remMs % 86_400_000) / 3_600_000);
      const mins = Math.floor((remMs % 3_600_000) / 60_000);
      setCountdownText(t("seasonCountdown", { days, hours, mins }));
    };
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, [season.endsAt, t]);

  const selectedSizeOf = (packId: PackId): PackSize => sizeByPack[packId] ?? 5;

  const handleBuy = async (
    quote: DynamicPackQuote,
    openImmediately: boolean,
    forcedSize?: PackSize,
  ) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    const packSize = forcedSize ?? selectedSizeOf(quote.id);
    setBusyPackId(`${quote.id}:${openImmediately ? "open" : "keep"}`);
    try {
      const res = await fetch("/api/card-warriors/packs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "buy",
          packId: quote.id,
          packSize,
          quantity: 1,
          openImmediately,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        pulledCards?: { card: CwCard; isNew: boolean }[];
      };
      if (!data.ok) {
        onNotify(
          data.error === "insufficient_zeni"
            ? t("errInsufficientZeni")
            : data.error === "pack_out_of_season"
              ? t("errPackOutOfSeason")
              : t("errPackActionFailed"),
          true,
        );
        return;
      }
      if (openImmediately && data.pulledCards) {
        setOpeningSession({
          pack: quote.definition,
          packSize,
          reopenPrice: quote.sizePrices[packSize],
          pulls: data.pulledCards,
        });
      } else {
        cwAudio.playCard();
        onNotify(t("packStoredSealedSuccess"));
      }
      await onRefresh();
    } finally {
      setBusyPackId(null);
    }
  };

  const handleOpenSealed = async (packId: PackId) => {
    const def = PACK_BY_ID.get(packId);
    if (!def) return;
    setBusyPackId(`sealed:${packId}`);
    try {
      const res = await fetch("/api/card-warriors/packs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "open_sealed", packId }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        pulledCards?: { card: CwCard; isNew: boolean; foil?: boolean }[];
      };
      if (!data.ok || !data.pulledCards) {
        onNotify(t("errPackActionFailed"), true);
        return;
      }
      setOpeningSession({
        pack: def,
        packSize: 5,
        reopenPrice: null,
        pulls: data.pulledCards,
      });
      await onRefresh();
    } finally {
      setBusyPackId(null);
    }
  };

  const handleUseTicket = async (packId: PackId) => {
    const def = PACK_BY_ID.get(packId);
    if (!def) return;
    setBusyPackId(`ticket:${packId}`);
    try {
      const res = await fetch("/api/card-warriors/packs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "use_ticket", packId }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        pulledCards?: { card: CwCard; isNew: boolean; foil?: boolean }[];
      };
      if (!data.ok || !data.pulledCards) {
        onNotify(t("errPackActionFailed"), true);
        return;
      }
      setOpeningSession({ pack: def, packSize: 5, reopenPrice: null, pulls: data.pulledCards });
      await onRefresh();
    } finally {
      setBusyPackId(null);
    }
  };

  const handleBuyBundle = async (packId: PackId) => {
    setBusyPackId(`bundle:${packId}`);
    try {
      const res = await fetch("/api/card-warriors/packs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "buy_bundle_5p1", packId }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        onNotify(
          data.error === "bundle_already_claimed"
            ? t("shopExtras.bundleClaimedErr")
            : data.error === "insufficient_zeni"
              ? t("errInsufficientZeni")
              : t("errPackActionFailed"),
          true,
        );
        return;
      }
      cwAudio.playVictory();
      onNotify(t("shopExtras.bundleSuccessToast"));
      await onRefresh();
    } finally {
      setBusyPackId(null);
    }
  };

  const ownedSealedList = quotes.filter((q) => {
    const entry = sealedPacks[q.id];
    return entry && entry.quantity - entry.lockedQuantity > 0;
  });

  const inspectedPoolCards = useMemo(() => {
    if (!inspectPoolPack) return [];
    const all = getPackEligiblePool(inspectPoolPack, season).toSorted(
      (a, b) => b.rarity - a.rarity || a.cost - b.cost || a.id - b.id,
    );
    if (poolRarityFilter === "all") return all;
    return all.filter((c) => String(c.rarity) === poolRarityFilter);
  }, [inspectPoolPack, season, poolRarityFilter]);

  return (
    <div className="space-y-5 overflow-x-clip">
      {/* ANIMATED MOBILE GACHA HERO BANNER CAROUSEL */}
      {featuredQuote && (
        <section
          className="cw-gacha-hero p-4 sm:p-6"
          onMouseEnter={() => setCarouselPaused(true)}
          onMouseLeave={() => setCarouselPaused(false)}
          onFocus={() => setCarouselPaused(true)}
          onBlur={() => setCarouselPaused(false)}
        >
          <div className="cw-gacha-rays" />

          <div className="relative z-10 grid grid-cols-1 items-center gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]">
            {/* Left: Season Info, Featured Pack Headline, Format Switcher & Glossy Invoke CTA */}
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="cw-badge-lime px-3 py-0.5 text-[11px] uppercase">
                  {t("seasonBadge", { num: season.seasonNumber })}
                </span>
                <span className="cw-badge-gold px-2.5 py-0.5 text-[11px]">{countdownText}</span>
                {featuredQuote.flashDiscount && (
                  <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-black uppercase text-white shadow">
                    {t("flashPromoBadge")}
                  </span>
                )}
              </div>

              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                  {t("gachaFeaturedBannerKicker", {
                    theme: t(`seasonTheme.${season.themeKey}.title`),
                  })}
                </p>
                <h2 className="cw-comic-title mt-0.5 text-3xl text-white sm:text-4xl">
                  {t(`packs.${featuredQuote.id}.name`)}
                </h2>
                <p className="mt-1 max-w-xl text-xs text-slate-200 sm:text-sm">
                  {t(`packs.${featuredQuote.id}.desc`)}
                </p>
              </div>

              {/* Rate Pills */}
              <div className="flex flex-wrap gap-1.5 text-[11px] font-black">
                <span className="rounded-full border border-[#a6a3cf]/50 bg-slate-950/80 px-2.5 py-0.5 text-[#a6a3cf]">
                  {`${t("rarity.1")} ${featuredQuote.definition.standardRates.normal}%`}
                </span>
                <span className="rounded-full border border-[#e5a076]/50 bg-slate-950/80 px-2.5 py-0.5 text-[#e5a076]">
                  {`${t("rarity.2")} ${featuredQuote.definition.standardRates.rare}%`}
                </span>
                <span className="rounded-full border border-[#9ee8ff]/50 bg-slate-950/80 px-2.5 py-0.5 text-[#9ee8ff]">
                  {`${t("rarity.3")} ${featuredQuote.definition.standardRates.superRare}%`}
                </span>
                <span className="rounded-full border border-[#f2d63a]/70 bg-amber-950/60 px-2.5 py-0.5 text-[#f2d63a]">
                  {`${t("rarity.4")} ${featuredQuote.definition.standardRates.legendary}%`}
                </span>
              </div>

              {/* Wallet + Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busyPackId !== null}
                  onClick={() => handleBuy(featuredQuote, true, 10)}
                  className="cw-gacha-invoke-btn px-5 py-2.5 text-xs sm:text-sm"
                >
                  {t("gachaInvokeMultiBtn", {
                    price: featuredQuote.sizePrices[10].toLocaleString(locale),
                  })}
                </button>
                <button
                  type="button"
                  disabled={busyPackId !== null}
                  onClick={() => handleBuy(featuredQuote, true, 5)}
                  className="cw-btn-sky px-4 py-2.5 text-xs"
                >
                  {t("gachaInvokeFiveBtn", {
                    price: featuredQuote.sizePrices[5].toLocaleString(locale),
                  })}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cwAudio.playClick();
                    setPoolRarityFilter("all");
                    setInspectPoolPack(featuredQuote.definition);
                  }}
                  className="cw-btn-ghost px-3.5 py-2.5 text-xs"
                >
                  {t("btnViewPackCards", { count: featuredQuote.poolCount })}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <div className="rounded-xl border border-amber-400/50 bg-slate-950/90 px-3.5 py-1.5">
                    <span className="mr-2 text-[10px] font-bold uppercase text-slate-400">
                      {t("yourZeniLabel")}
                    </span>
                    <span className="text-sm font-black text-amber-300">
                      {t("zeniAmount", { amount: zeni.toLocaleString(locale) })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    className="cw-btn-ghost px-3 py-1.5 text-[11px]"
                  >
                    {t("btnGuideInfo")}
                  </button>
                </div>

                {/* Carousel Navigation Controls */}
                {activeQuotes.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={t("prevPage")}
                      onClick={() => {
                        cwAudio.playClick();
                        setBannerIndex(
                          (prev) => (prev - 1 + activeQuotes.length) % activeQuotes.length,
                        );
                      }}
                      className="cw-btn-ghost h-8 w-8 rounded-full p-0 text-xs"
                    >
                      {"‹"}
                    </button>
                    <div className="flex items-center gap-1">
                      {activeQuotes.map((q, idx) => (
                        <button
                          key={`dot-${q.id}`}
                          type="button"
                          aria-label={t(`packs.${q.id}.name`)}
                          onClick={() => {
                            cwAudio.playClick();
                            setBannerIndex(idx);
                          }}
                          className={`cw-gacha-dot ${idx === safeBannerIdx ? "cw-gacha-dot-active" : ""}`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      aria-label={t("nextPage")}
                      onClick={() => {
                        cwAudio.playClick();
                        setBannerIndex((prev) => (prev + 1) % activeQuotes.length);
                      }}
                      className="cw-btn-ghost h-8 w-8 rounded-full p-0 text-xs"
                    >
                      {"›"}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right: 7 Orbiting Dragon Balls + Floating Official Card Artworks */}
            <div className="cw-gacha-orbit-stage">
              <div className="cw-gacha-orbit-ring" aria-hidden="true">
                {SEVEN_STARS.map((stars, idx) => {
                  const angle = (idx * 360) / SEVEN_STARS.length;
                  return (
                    <div
                      key={stars}
                      className="cw-gacha-orbit-ball"
                      style={{
                        transform: `rotate(${angle}deg) translate(124px) rotate(${-angle}deg) translate(-11px, -11px)`,
                      }}
                    >
                      <DragonBall stars={stars} size={22} decorative />
                    </div>
                  );
                })}
              </div>

              <div className="cw-gacha-hero-art-wrap">
                {featuredQuote.definition.coverCardIds.map((cid, idx) => {
                  const cObj = CARD_BY_ID.get(cid);
                  const isMain = idx === 1;
                  return (
                    <img
                      key={`${featuredQuote.id}-hero-${cid}`}
                      src={isMain ? cardFullUrl(cid) : cardThumbUrl(cid)}
                      alt=""
                      onMouseEnter={() => cObj && setHoverCard(cObj)}
                      onMouseLeave={() => setHoverCard(null)}
                      onClick={() => cObj && setPinnedCard(cObj)}
                      className={
                        isMain
                          ? "cw-gacha-hero-card-main cursor-pointer"
                          : `cw-gacha-hero-card-side cursor-pointer ${
                              idx === 0 ? "-mr-8 -rotate-12" : "-ml-8 rotate-12"
                            }`
                      }
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Collapsible Live Zeni Booster Market Chart (keeps the Booster Showcase front & center!) */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => {
            cwAudio.playClick();
            setShowMarketChart((v) => !v);
          }}
          className="cw-panel-card flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:border-amber-400/50"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="cw-badge-gold px-2 py-0.5 text-[10px] uppercase">
              {t("shopMarketToggleBadge")}
            </span>
            <span className="text-xs font-black text-white">
              {t("shopMarketIndexSummary", {
                value: zeniIndex.currentIndex.toLocaleString(locale),
                pct:
                  zeniIndex.change24hPct > 0
                    ? `+${zeniIndex.change24hPct}`
                    : `${zeniIndex.change24hPct}`,
              })}
            </span>
          </div>
          <span className="text-[11px] font-black text-sky-300">
            {showMarketChart ? t("shopMarketHideBtn") : t("shopMarketShowBtn")}
          </span>
        </button>
        {showMarketChart && <CwZeniMarketChart zeniIndex={zeniIndex} quotes={quotes} />}
      </div>

      {/* Sealed Packs Inventory Banner */}
      {authenticated && ownedSealedList.length > 0 && (
        <div className="rounded-2xl border-2 border-lime-400/50 bg-slate-900/90 p-4">
          <h3 className="cw-comic-title text-xl text-lime-300">{t("sealedInventoryTitle")}</h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ownedSealedList.map((q) => {
              const avail =
                (sealedPacks[q.id]?.quantity ?? 0) - (sealedPacks[q.id]?.lockedQuantity ?? 0);
              return (
                <div
                  key={`sealed-${q.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-slate-950/80 p-3"
                >
                  <div>
                    <div className="text-xs font-black text-white">{t(`packs.${q.id}.name`)}</div>
                    <div className="text-[11px] font-bold text-lime-300">
                      {t("sealedAvailableCount", { count: avail })}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyPackId !== null}
                    onClick={() => handleOpenSealed(q.id)}
                    className="cw-btn-lime px-3 py-1.5 text-xs"
                  >
                    {t("btnOpenNow")}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Weekly Season Gacha Summon Banners Grid */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="cw-comic-title text-xl text-amber-300">
            {t("gachaActiveBannersTitle", { count: activeQuotes.length })}
          </h3>
          <span className="text-[11px] font-bold text-slate-300">
            {t("seasonVaultNotice", { vaulted: season.vaultedCardIds.length })}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {activeQuotes.map((quote) => {
            const def = quote.definition;
            const packSize = selectedSizeOf(quote.id);
            const displayPrice = quote.sizePrices[packSize];
            const rates = def.standardRates;
            const guar = def.guaranteedLastRates;
            const deltaLabel = quote.deltaPct > 0 ? `+${quote.deltaPct}%` : `${quote.deltaPct}%`;
            const cardVars = {
              "--pack-accent": def.accentColor,
              "--pack-accent-soft": hexWithAlpha(def.accentColor, 0.28),
            } as CSSProperties;

            return (
              <div
                key={quote.id}
                style={cardVars}
                className="cw-gacha-pack-card flex flex-col justify-between p-4"
              >
                <div className="relative z-10 flex flex-col gap-4 sm:flex-row">
                  {/* Gacha Banner Art Showcase */}
                  <div className="flex flex-col items-center gap-2 sm:w-[144px]">
                    <div className="cw-gacha-banner-art flex h-[176px] w-full items-center justify-center p-2">
                      <IllustratedPackThumb
                        pack={def}
                        spLabel={t("spBadge")}
                        allLabel={t("allSetsShort")}
                        onHoverCard={setHoverCard}
                        onTapCard={(c) => setPinnedCard(c)}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        cwAudio.playClick();
                        setPoolRarityFilter("all");
                        setInspectPoolPack(def);
                      }}
                      className="cw-btn-ghost w-full px-2 py-1 text-[10px]"
                    >
                      {t("btnViewPackCards", { count: quote.poolCount })}
                    </button>
                  </div>

                  {/* Pack Details, Format Pills (1 / 5 / 10), Dynamic Price & Drop Rates */}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded px-2 py-0.5 text-[10px] font-black text-slate-950"
                          style={{ backgroundColor: def.accentColor }}
                        >
                          {def.code}
                        </span>
                        {quote.flashDiscount && (
                          <span className="rounded bg-rose-500 px-2 py-0.5 text-[10px] font-black uppercase text-white">
                            {t("flashPromoBadge")}
                          </span>
                        )}
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-black ${
                          quote.deltaPct < 0
                            ? "bg-emerald-500/20 text-emerald-300"
                            : quote.deltaPct > 0
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {deltaLabel}
                      </span>
                    </div>

                    <div>
                      <h3 className="cw-comic-title text-xl text-white">
                        {t(`packs.${quote.id}.name`)}
                      </h3>
                      <p className="text-xs text-slate-300">{t(`packs.${quote.id}.desc`)}</p>
                    </div>

                    {/* Format Selector: 1 Card / Pack 5 / Pack 10 */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {([1, 5, 10] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            cwAudio.playClick();
                            setSizeByPack((prev) => ({ ...prev, [quote.id]: sz }));
                          }}
                          className={`cw-gacha-size-pill py-1.5 text-[11px] ${
                            packSize === sz ? "cw-gacha-size-pill-active" : ""
                          }`}
                        >
                          {t(`packSizeOption.${sz}`)}
                        </button>
                      ))}
                    </div>

                    {/* Live Dynamic Price */}
                    <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-amber-400/25 bg-slate-950/90 px-3 py-2">
                      <span className="text-xl font-black text-amber-300">
                        {t("zeniAmount", { amount: displayPrice.toLocaleString(locale) })}
                      </span>
                      <span className="text-[11px] font-bold text-slate-400">
                        {t(`packSizeHint.${packSize}`)}
                      </span>
                    </div>

                    {/* Drop Rates Visual Bar + Summary */}
                    <div className="space-y-1.5 rounded-xl border border-white/10 bg-slate-950/75 p-2.5 text-[10px]">
                      <div className="font-black uppercase text-slate-300">
                        {t("dropRatesStandard", { count: packSize })}
                      </div>
                      <div className="cw-gacha-odds-bar" aria-hidden="true">
                        <div style={{ width: `${rates.normal}%`, backgroundColor: "#a6a3cf" }} />
                        <div style={{ width: `${rates.rare}%`, backgroundColor: "#e5a076" }} />
                        <div style={{ width: `${rates.superRare}%`, backgroundColor: "#9ee8ff" }} />
                        <div style={{ width: `${rates.legendary}%`, backgroundColor: "#f2d63a" }} />
                      </div>
                      <div className="grid grid-cols-4 gap-1 text-center font-bold">
                        <span className="rounded bg-slate-800/90 py-0.5 text-[#a6a3cf]">{`${rates.normal}%`}</span>
                        <span className="rounded bg-slate-800/90 py-0.5 text-[#e5a076]">{`${rates.rare}%`}</span>
                        <span className="rounded bg-slate-800/90 py-0.5 text-[#9ee8ff]">{`${rates.superRare}%`}</span>
                        <span className="rounded bg-amber-500/20 py-0.5 text-[#f2d63a]">{`${rates.legendary}%`}</span>
                      </div>
                      {guar && packSize >= 5 && (
                        <div className="grid grid-cols-4 gap-1 pt-0.5 text-center font-bold">
                          <span className="rounded bg-slate-800/60 py-0.5 text-slate-500">{`${guar.normal}%`}</span>
                          <span className="rounded bg-slate-800/90 py-0.5 text-[#e5a076]">{`${guar.rare}%`}</span>
                          <span className="rounded bg-slate-800/90 py-0.5 text-[#9ee8ff]">{`${guar.superRare}%`}</span>
                          <span className="rounded bg-amber-500/25 py-0.5 text-[#f2d63a]">{`${guar.legendary}%`}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Pity Progress Strip */}
                {(() => {
                  const pt = pityState[quote.id] ?? { leg: 0, sup: 0 };
                  return (
                    <div className="relative z-10 mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-amber-400/20 bg-slate-950/70 px-2.5 py-1 text-[10px] font-bold">
                      <span className="text-amber-300">
                        {t("shopExtras.pityLeg", { left: Math.max(1, 10 - pt.leg) })}
                      </span>
                      <span className="text-fuchsia-300">
                        {t("shopExtras.pitySup", { left: Math.max(1, 30 - pt.sup) })}
                      </span>
                    </div>
                  );
                })()}

                {/* Glossy Invoke vs Keep Sealed + Ticket / Bundle 5+1 */}
                <div className="relative z-10 mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={busyPackId !== null}
                    onClick={() => handleBuy(quote, true)}
                    className="cw-gacha-invoke-btn py-2.5 text-xs"
                  >
                    {t("btnBuyAndOpen")}
                  </button>
                  <button
                    type="button"
                    disabled={busyPackId !== null}
                    onClick={() => handleBuy(quote, false, 5)}
                    className="cw-btn-ghost py-2.5 text-xs"
                  >
                    {t("btnBuySealed")}
                  </button>
                </div>
                <div className="relative z-10 mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busyPackId !== null || !authenticated}
                    onClick={() => void handleBuyBundle(quote.id)}
                    className="cw-btn-sky flex-1 py-1 text-[10px]"
                  >
                    {t("shopExtras.bundle5p1Btn")}
                  </button>
                  {boosterTickets > 0 && (
                    <button
                      type="button"
                      disabled={busyPackId !== null}
                      onClick={() => void handleUseTicket(quote.id)}
                      className="cw-btn-lime flex-1 py-1 text-[10px]"
                    >
                      {t("shopExtras.useTicketBtn", { count: boosterTickets })}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weekly Focus Banner (x2 Rate) + Hall of Fame Server Pulls */}
      {(focusCardIds.length > 0 || pullFeed.length > 0) && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {focusCardIds.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-950/50 via-slate-950 to-fuchsia-950/40 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black uppercase text-amber-300">
                  {t("shopExtras.focusTitle")}
                </span>
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-black uppercase text-slate-950">
                  {t("shopExtras.focusBadge")}
                </span>
              </div>
              <div className="flex flex-wrap justify-around gap-2">
                {focusCardIds.map((cid) => {
                  const fc = CARD_BY_ID.get(cid);
                  if (!fc) return null;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setPinnedCard(fc)}
                      className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-2 py-1.5 text-left hover:border-amber-400"
                    >
                      <img
                        src={cardThumbUrl(fc.id)}
                        alt=""
                        className="h-10 w-8 rounded object-cover"
                      />
                      <span className="max-w-[110px] truncate text-[10px] font-black text-white">
                        {translateCardName(fc.name, locale)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {pullFeed.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-fuchsia-400/35 bg-slate-950/85 p-3.5">
              <div className="text-xs font-black uppercase text-fuchsia-300">
                {t("shopExtras.hofTitle")}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                {pullFeed.slice(0, 6).map((hit) => {
                  const hc = CARD_BY_ID.get(hit.cardId);
                  return (
                    <div
                      key={hit.id}
                      className="flex items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-slate-900/80 px-2 py-1"
                    >
                      <span className="truncate font-bold text-slate-200">{hit.username}</span>
                      <span className="shrink-0 truncate font-black text-amber-300">
                        {hc ? translateCardName(hc.name, locale) : `#${hit.cardId}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Vaulted / Out-of-Season Boosters Section (Creates Weekly Scarcity) */}
      {vaultedQuotes.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-950/75 p-4">
          <div>
            <h3 className="cw-comic-title text-lg text-slate-300">{t("vaultedPacksTitle")}</h3>
            <p className="text-xs text-slate-400">{t("vaultedPacksSubtitle")}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {vaultedQuotes.map((q) => (
              <div
                key={`vault-${q.id}`}
                className="cw-shop-vault-card flex items-center gap-3 p-3 opacity-85"
              >
                <IllustratedPackThumb
                  pack={q.definition}
                  spLabel={t("spBadge")}
                  allLabel={t("allSetsShort")}
                  onHoverCard={setHoverCard}
                  onTapCard={(c) => setPinnedCard(c)}
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-black uppercase text-slate-300">
                    {t("vaultedBadge")}
                  </span>
                  <div className="truncate text-sm font-black text-white">
                    {t(`packs.${q.id}.name`)}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPoolRarityFilter("all");
                      setInspectPoolPack(q.definition);
                    }}
                    className="cw-btn-ghost px-2.5 py-1 text-[10px]"
                  >
                    {t("btnViewPackCards", { count: q.poolCount })}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pack Pool Inspector Modal ("Voir les cartes contenues") */}
      {inspectPoolPack && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
          onClick={() => setInspectPoolPack(null)}
        >
          <div
            className="cw-inspector-panel flex max-h-[90vh] w-full max-w-5xl flex-col p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
              <div>
                <h3 className="cw-comic-title text-2xl text-amber-300">
                  {t("packPoolModalTitle", { name: t(`packs.${inspectPoolPack.id}.name`) })}
                </h3>
                <p className="text-xs text-slate-300">
                  {t("packPoolModalSubtitle", {
                    count: inspectedPoolCards.length,
                    season: season.seasonNumber,
                  })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="cw-btn-sky px-2.5 py-1 text-xs"
                >
                  {t("btnGuideInfo")}
                </button>
                <button
                  type="button"
                  onClick={() => setPoolMissingOnly((v) => !v)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    poolMissingOnly ? "cw-btn-lime" : "cw-btn-ghost"
                  }`}
                >
                  {t("shopExtras.missingOnlyBtn")}
                </button>
                <span className="rounded bg-slate-900 px-2 py-1 text-[10px] font-black text-sky-300">
                  {t("shopExtras.poolOwnedProgress", {
                    owned: inspectedPoolCards.filter((c) => ownedSet.has(c.id)).length,
                    total: inspectedPoolCards.length,
                  })}
                </span>
                {(["all", "5", "4", "3", "2", "1"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPoolRarityFilter(r)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                      poolRarityFilter === r ? "cw-btn-gold" : "cw-btn-ghost"
                    }`}
                  >
                    {r === "all" ? t("filterAllRarities") : t(`rarity.${r}`)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setInspectPoolPack(null)}
                  className="cw-btn-ghost px-3 py-1 text-xs"
                >
                  {t("close")}
                </button>
              </div>
            </div>

            <div className="mt-4 grid flex-1 grid-cols-2 place-items-center gap-3 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-6">
              {inspectedPoolCards
                .filter((card) => !poolMissingOnly || !ownedSet.has(card.id))
                .map((card) => {
                  const rm = rarityMeta(card.rarity);
                  const owned = ownedSet.has(card.id);
                  return (
                    <div
                      key={card.id}
                      className="flex flex-col items-center gap-1"
                      onMouseEnter={() => setHoverCard(card)}
                      onMouseLeave={() => setHoverCard(null)}
                    >
                      <CwCardVisual
                        card={card}
                        size="sm"
                        badgeText={owned ? t("poolOwnedBadge") : null}
                        onClick={() => setPinnedCard(card)}
                      />
                      <span className="max-w-[96px] truncate text-[11px] font-bold text-white">
                        {translateCardName(card.name, locale)}
                      </span>
                      <span className="text-[10px] font-black" style={{ color: rm.color }}>
                        {t(`rarity.${card.rarity}`)}
                      </span>
                    </div>
                  );
                })}
            </div>
            <p className="mt-2 text-center text-[11px] font-bold text-sky-300">
              {t("hoverCardPreviewHint")}
            </p>
          </div>
        </div>
      )}

      {/* Hover / Touch Tactical Card Quick-Inspect Popover */}
      <CwCardQuickInspect
        card={pinnedCard ?? hoverCard}
        ownedQty={
          (pinnedCard ?? hoverCard) ? (ownedQtyMap.get((pinnedCard ?? hoverCard)!.id) ?? 0) : 0
        }
        pinned={pinnedCard !== null}
        onClose={() => setPinnedCard(null)}
      />

      {/* Effects & Colored Symbols Guide Modal */}
      <CwInfoGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Enhanced Booster Opening Theatre with Rarity Pillar & Spam Reopen Button */}
      {openingSession && (
        <CwBoosterOpeningModal
          pack={openingSession.pack}
          packSize={openingSession.packSize}
          reopenPrice={openingSession.reopenPrice}
          currentZeni={zeni}
          pulls={openingSession.pulls}
          reopening={busyPackId !== null}
          onReopen={
            openingSession.reopenPrice !== null
              ? async () => {
                  const q = quotes.find((x) => x.id === openingSession.pack.id);
                  if (q) await handleBuy(q, true, openingSession.packSize);
                }
              : undefined
          }
          onClose={() => setOpeningSession(null)}
        />
      )}
    </div>
  );
}
