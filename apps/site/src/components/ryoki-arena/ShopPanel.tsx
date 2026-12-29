// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, Coins, Flame, PlusCircle, ShoppingBag, Tag } from "lucide-react";
import { useTranslations } from "next-intl";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import { COSMETIC_CATALOG, RARITY_COLORS, RARITY_LABELS } from "@/lib/ryoki-arena/catalog";
import type { RarityTier, RyokiProfile } from "@/lib/ryoki-arena/types";

interface ShopPanelProps {
  profile: RyokiProfile;
  onBuyCosmetic: (itemId: string) => Promise<void>;
  onBuyDailyOffer: (offerId: string) => Promise<void>;
  onBuySkillPoint: () => Promise<void>;
  onClose: () => void;
}

const RARITY_FILTERS: Array<{ id: "all" | RarityTier; label: string }> = [
  { id: "all", label: "Tous" },
  { id: "commun", label: "Commun (50)" },
  { id: "rare", label: "Rare (100)" },
  { id: "ultra_rare", label: "Ultra Rare (500)" },
  { id: "legendaire", label: "Legendaire (1 000)" },
  { id: "tori_kyo", label: "Tori-Kyo (10 000)" },
];

function formatUtcCountdown(): string {
  const now = new Date();
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  const diff = Math.max(0, Math.floor((midnight - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, "0");
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function ShopPanel({
  profile,
  onBuyCosmetic,
  onBuyDailyOffer,
  onBuySkillPoint,
  onClose,
}: ShopPanelProps) {
  const t = useTranslations("ryokiArena");
  const [tab, setTab] = useState<"daily" | "catalog">("daily");
  const [filter, setFilter] = useState<"all" | RarityTier>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(() => formatUtcCountdown());

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(formatUtcCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const ownedSet = useMemo(() => new Set(profile.ownedCosmetics), [profile.ownedCosmetics]);
  const items = useMemo(
    () =>
      COSMETIC_CATALOG.filter((item) => {
        if (item.rarity === "base") return false;
        if (filter === "all") return true;
        return item.rarity === filter;
      }),
    [filter],
  );

  async function handleBuy(itemId: string) {
    setBusyId(itemId);
    setMessage(null);
    try {
      await onBuyCosmetic(itemId);
      dragonPixelAudio.playSfx("buy", { volume: 0.75 });
      setMessage(t("owned"));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyId(null);
    }
  }

  async function handleBuyDaily(offerId: string, title: string) {
    setBusyId(offerId);
    setMessage(null);
    try {
      await onBuyDailyOffer(offerId);
      dragonPixelAudio.playSfx("buy", { volume: 0.8 });
      setMessage(`${title} — ${t("owned")}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyId(null);
    }
  }

  async function handleBuySkillPoint() {
    setBusyId("skill_point");
    setMessage(null);
    try {
      await onBuySkillPoint();
      dragonPixelAudio.playSfx("buy", { volume: 0.75 });
      setMessage(t("shopBuySpTitle"));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="ra-gold-frame rounded-xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-6 w-6 text-amber-400" />
          <h2 className="ra-gold-text text-xl font-black uppercase sm:text-2xl">
            {t("shopTitle")}
          </h2>
        </div>
        <div className="flex items-center gap-2 rounded-full border-2 border-amber-400 bg-slate-950 px-4 py-1 text-sm font-black text-amber-300">
          <Coins className="h-4 w-4" />
          {`${profile.ryoki} ${t("ryoki")}`}
        </div>
      </div>

      {/* Mode Switch: Daily Shop vs Full Catalog */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
              setTab("daily");
            }}
            className={`ra-btn-pill flex items-center gap-1.5 px-4 py-1.5 text-xs ${
              tab === "daily" ? "ra-btn-gold" : "ra-btn-silver"
            }`}
          >
            <Flame className="h-4 w-4" /> {t("shopDailyTab")}
          </button>
          <button
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
              setTab("catalog");
            }}
            className={`ra-btn-pill flex items-center gap-1.5 px-4 py-1.5 text-xs ${
              tab === "catalog" ? "ra-btn-violet" : "ra-btn-silver"
            }`}
          >
            <Tag className="h-4 w-4" /> {t("shopCatalogTab", { count: items.length })}
          </button>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-sky-400/50 bg-slate-950/90 px-3 py-1 text-[11px] font-bold text-sky-300">
          <Clock className="h-3.5 w-3.5" />
          {t("shopNextReset", { countdown })}
        </div>
      </div>

      {message && (
        <div className="mb-3 rounded border border-amber-400/70 bg-amber-950/60 px-3 py-2 text-center text-xs font-bold text-amber-200">
          {message}
        </div>
      )}

      {tab === "daily" ? (
        <div>
          <div className="mb-3 rounded-lg border-2 border-amber-400/60 bg-gradient-to-r from-amber-950/60 via-slate-950 to-purple-950/60 px-4 py-2.5 text-xs text-amber-100">
            <strong className="uppercase text-amber-300">
              {t("shopDailyBannerTitle", { date: profile.dailyShopDate })}
            </strong>{" "}
            {t("shopDailyBannerDesc")}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {profile.dailyShopOffers.map((offer) => {
              const canAfford = profile.ryoki >= offer.price;
              return (
                <div
                  key={offer.offerId}
                  className="relative flex flex-col justify-between rounded-xl border-2 border-amber-400/70 bg-slate-900/95 p-3.5"
                >
                  <span className="absolute -top-2.5 right-3 rounded-full border border-rose-300 bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white shadow">
                    {`-${offer.discountPct}%`}
                  </span>
                  <div className="flex items-center gap-3">
                    <div
                      className="h-12 w-12 shrink-0 rounded-lg border-2 border-white/75 shadow-inner"
                      style={{
                        background: offer.secondaryColor
                          ? `linear-gradient(135deg, ${offer.previewColor} 50%, ${offer.secondaryColor} 50%)`
                          : offer.previewColor,
                      }}
                    />
                    <div>
                      <div className="text-sm font-black text-white">{offer.title}</div>
                      <div
                        className="text-[11px] font-bold uppercase"
                        style={{ color: RARITY_COLORS[offer.rarity] }}
                      >
                        {offer.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-bold text-slate-500 line-through">
                        {offer.originalPrice}
                      </span>
                      <span className="text-sm font-black text-amber-300">
                        {`${offer.price} ${t("ryoki")}`}
                      </span>
                    </div>
                    {offer.purchased ? (
                      <span className="rounded bg-emerald-600/30 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-300">
                        {t("owned")}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId !== null || !canAfford}
                        onClick={() => handleBuyDaily(offer.offerId, offer.title)}
                        className="ra-btn-pill ra-btn-green px-3.5 py-1 text-[11px] disabled:opacity-40"
                      >
                        {busyId === offer.offerId ? "..." : t("buy")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div>
          {/* Buy skill point with Ryoki */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-emerald-400/70 bg-emerald-950/40 p-3">
            <div>
              <div className="text-sm font-black uppercase text-emerald-300">
                {t("shopBuySpTitle")}
              </div>
              <div className="text-xs text-slate-200">
                {`${t("shopBuySpCurrent")} ${profile.skillPoints} | ${t("shopBuySpHint")}`}
              </div>
            </div>
            <button
              type="button"
              disabled={busyId !== null || profile.ryoki < profile.nextSkillPointCost}
              onClick={handleBuySkillPoint}
              className="ra-btn-pill ra-btn-green flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
            >
              <PlusCircle className="h-4 w-4" />
              {`${profile.nextSkillPointCost} ${t("ryoki")}`}
            </button>
          </div>

          {/* Rarity filter tabs */}
          <div className="mb-4 flex flex-wrap gap-2">
            {RARITY_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`ra-btn-pill px-3 py-1 text-[11px] ${
                  filter === f.id ? "ra-btn-gold" : "ra-btn-silver"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid max-h-[460px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const owned = ownedSet.has(item.id);
              const canAfford = profile.ryoki >= item.price;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-lg border-2 border-amber-400/50 bg-slate-900/90 p-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="h-12 w-12 shrink-0 rounded border-2 border-white/70 shadow-inner"
                      style={{
                        background: item.secondaryColor
                          ? `linear-gradient(135deg, ${item.previewColor} 50%, ${item.secondaryColor} 50%)`
                          : item.previewColor,
                      }}
                    />
                    <div>
                      <div className="text-sm font-black text-white">{item.name}</div>
                      <div
                        className="text-[11px] font-bold uppercase"
                        style={{ color: RARITY_COLORS[item.rarity] }}
                      >
                        {`${RARITY_LABELS[item.rarity]} · ${item.slot}`}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs font-black text-amber-300">
                      {`${item.price} ${t("ryoki")}`}
                    </span>
                    {owned ? (
                      <span className="rounded bg-emerald-600/30 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-300">
                        {t("owned")}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId !== null || !canAfford}
                        onClick={() => handleBuy(item.id)}
                        className="ra-btn-pill ra-btn-green px-3 py-1 text-[11px] disabled:opacity-40"
                      >
                        {busyId === item.id ? "..." : t("buy")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
            onClose();
          }}
          className="ra-btn-pill ra-btn-silver px-5 py-2 text-xs"
        >
          {t("back")}
        </button>
      </div>
    </div>
  );
}
