// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CARD_BY_ID, cardThumbUrl, rarityMeta } from "@/lib/card-warriors/catalog";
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
  season: SeasonInfo;
  zeniIndex: ZeniMarketIndex;
  quotes: DynamicPackQuote[];
  inventory: OwnedCardRecord[];
  sealedPacks: Record<PackId, { quantity: number; lockedQuantity: number }>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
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
      className="cw-pack-thumb flex flex-col items-center justify-between p-2"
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
              className={`h-16 w-11 cursor-pointer rounded border border-black object-cover shadow-md transition hover:scale-115 ${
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
  const [hoverCard, setHoverCard] = useState<CwCard | null>(null);
  const [pinnedCard, setPinnedCard] = useState<CwCard | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const ownedQtyMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of inventory) m.set(r.cardId, r.quantity);
    return m;
  }, [inventory]);

  const [openingSession, setOpeningSession] = useState<{
    pack: PackDefinition;
    packSize: PackSize;
    reopenPrice: number | null;
    pulls: { card: CwCard; isNew: boolean }[];
  } | null>(null);

  const ownedSet = useMemo(() => new Set(inventory.map((r) => r.cardId)), [inventory]);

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
        pulledCards?: { card: CwCard; isNew: boolean }[];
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

  const activeQuotes = quotes.filter((q) => q.availableThisSeason);
  const vaultedQuotes = quotes.filter((q) => !q.availableThisSeason);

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
    <div className="space-y-5">
      {/* Weekly Season Banner */}
      <div className="cw-panel-accent flex flex-wrap items-center justify-between gap-4 p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="cw-badge-lime px-3 py-0.5 text-[11px] uppercase">
              {t("seasonBadge", { num: season.seasonNumber })}
            </span>
            <span className="cw-badge-gold px-2.5 py-0.5 text-[11px]">{countdownText}</span>
          </div>
          <h2 className="cw-comic-title mt-1.5 text-2xl text-amber-300">
            {t(`seasonTheme.${season.themeKey}.title`)}
          </h2>
          <p className="text-xs text-slate-300">
            {t("seasonVaultNotice", { vaulted: season.vaultedCardIds.length })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="cw-btn-sky px-3.5 py-2 text-xs"
          >
            {t("btnGuideInfo")}
          </button>
          <div className="rounded-xl border border-amber-400/50 bg-slate-950 px-4 py-2 text-right">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {t("yourZeniLabel")}
            </div>
            <div className="text-xl font-black text-amber-300">
              {t("zeniAmount", { amount: zeni.toLocaleString(locale) })}
            </div>
          </div>
        </div>
      </div>

      {/* Bitcoin-Style Live Zeni Booster Market Chart */}
      <CwZeniMarketChart zeniIndex={zeniIndex} quotes={quotes} />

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

      {/* Active Weekly Season Boosters Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {activeQuotes.map((quote) => {
          const def = quote.definition;
          const packSize = selectedSizeOf(quote.id);
          const displayPrice = quote.sizePrices[packSize];
          const rates = def.standardRates;
          const guar = def.guaranteedLastRates;
          const deltaLabel = quote.deltaPct > 0 ? `+${quote.deltaPct}%` : `${quote.deltaPct}%`;

          return (
            <div
              key={quote.id}
              className="cw-panel-card flex flex-col justify-between p-4"
              style={{ borderTopColor: def.accentColor, borderTopWidth: 4 }}
            >
              <div className="flex flex-col gap-4 sm:flex-row">
                {/* Illustrated 3D Foil Pack Thumbnail */}
                <div className="flex flex-col items-center gap-2">
                  <IllustratedPackThumb
                    pack={def}
                    spLabel={t("spBadge")}
                    allLabel={t("allSetsShort")}
                    onHoverCard={setHoverCard}
                    onTapCard={(c) => setPinnedCard(c)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPoolRarityFilter("all");
                      setInspectPoolPack(def);
                    }}
                    className="cw-btn-ghost w-full px-2 py-1 text-[10px]"
                  >
                    {t("btnViewPackCards", { count: quote.poolCount })}
                  </button>
                </div>

                {/* Pack Details, Format Switcher (1 / 5 / 10), Price & Drop Rates */}
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950"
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
                    <h3 className="text-lg font-black text-white">{t(`packs.${quote.id}.name`)}</h3>
                    <p className="text-xs text-slate-300">{t(`packs.${quote.id}.desc`)}</p>
                  </div>

                  {/* Format Selector: 1 Card / Pack 5 / Pack 10 */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {([1, 5, 10] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSizeByPack((prev) => ({ ...prev, [quote.id]: sz }))}
                        className={`rounded-lg py-1.5 text-[11px] font-black ${
                          packSize === sz ? "cw-btn-gold" : "cw-btn-ghost"
                        }`}
                      >
                        {t(`packSizeOption.${sz}`)}
                      </button>
                    ))}
                  </div>

                  {/* Live Dynamic Price */}
                  <div className="flex items-baseline justify-between rounded-xl bg-slate-950/90 px-3 py-2">
                    <span className="text-xl font-black text-amber-300">
                      {t("zeniAmount", { amount: displayPrice.toLocaleString(locale) })}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">
                      {t(`packSizeHint.${packSize}`)}
                    </span>
                  </div>

                  {/* Drop Rates Summary */}
                  <div className="space-y-1 rounded-xl border border-white/10 bg-slate-950/60 p-2 text-[10px]">
                    <div className="font-black uppercase text-slate-300">
                      {t("dropRatesStandard", { count: packSize })}
                    </div>
                    <div className="grid grid-cols-4 gap-1 text-center font-bold">
                      <span className="rounded bg-slate-800 py-0.5 text-[#a6a3cf]">{`${rates.normal}%`}</span>
                      <span className="rounded bg-slate-800 py-0.5 text-[#e5a076]">{`${rates.rare}%`}</span>
                      <span className="rounded bg-slate-800 py-0.5 text-[#9ee8ff]">{`${rates.superRare}%`}</span>
                      <span className="rounded bg-slate-800 py-0.5 text-[#f2d63a]">{`${rates.legendary}%`}</span>
                    </div>
                    {guar && packSize >= 5 && (
                      <div className="grid grid-cols-4 gap-1 pt-0.5 text-center font-bold">
                        <span className="rounded bg-slate-800/70 py-0.5 text-slate-500">{`${guar.normal}%`}</span>
                        <span className="rounded bg-slate-800 py-0.5 text-[#e5a076]">{`${guar.rare}%`}</span>
                        <span className="rounded bg-slate-800 py-0.5 text-[#9ee8ff]">{`${guar.superRare}%`}</span>
                        <span className="rounded bg-slate-800 py-0.5 text-[#f2d63a]">{`${guar.legendary}%`}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Buy & Open vs Keep Sealed */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busyPackId !== null}
                  onClick={() => handleBuy(quote, true)}
                  className="cw-btn-gold py-2.5 text-xs"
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
            </div>
          );
        })}
      </div>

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
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/70 p-3 opacity-75"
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
                {(["all", "4", "3", "2", "1"] as const).map((r) => (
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
              {inspectedPoolCards.map((card) => {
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

      {/* Enhanced Booster Opening Theatre with Spam Reopen Button */}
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
