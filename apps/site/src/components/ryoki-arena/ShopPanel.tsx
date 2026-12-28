// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { Coins, PlusCircle, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  COSMETIC_CATALOG,
  RARITY_COLORS,
  RARITY_LABELS,
} from "@/lib/ryoki-arena/catalog";
import type { RarityTier, RyokiProfile } from "@/lib/ryoki-arena/types";

interface ShopPanelProps {
  profile: RyokiProfile;
  onBuyCosmetic: (itemId: string) => Promise<void>;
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

export function ShopPanel({
  profile,
  onBuyCosmetic,
  onBuySkillPoint,
  onClose,
}: ShopPanelProps) {
  const t = useTranslations("ryokiArena");
  const [filter, setFilter] = useState<"all" | RarityTier>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
      setMessage("Objet achete et ajoute a ton inventaire !");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Achat impossible.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleBuySkillPoint() {
    setBusyId("skill_point");
    setMessage(null);
    try {
      await onBuySkillPoint();
      setMessage("+1 Point de Competence achete !");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Ryoki insuffisants.");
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

      {message && (
        <div className="mb-3 rounded border border-amber-400/70 bg-amber-950/60 px-3 py-2 text-center text-xs font-bold text-amber-200">
          {message}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                    {RARITY_LABELS[item.rarity]} · {item.slot}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs font-black text-amber-300">{`${item.price} ${t("ryoki")}`}</span>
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

      <div className="mt-5 flex justify-end">
        <button type="button" onClick={onClose} className="ra-btn-pill ra-btn-silver px-5 py-2 text-xs">
          {t("back")}
        </button>
      </div>
    </div>
  );
}
