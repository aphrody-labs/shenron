// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Check,
  Clock,
  Coins,
  Eye,
  Filter,
  Flame,
  FlipHorizontal2,
  Gift,
  PlusCircle,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { HUB_BG_URL, UI_ASSETS } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import {
  COSMETIC_CATALOG,
  RARITY_COLORS,
  RARITY_LABELS,
  effectiveCosmeticPrice,
} from "@/lib/ryoki-arena/catalog";
import {
  drawPixelFighter,
  preloadDragonPixelAssets,
  subscribeAssetLoad,
} from "@/lib/ryoki-arena/pixel-renderer";
import type {
  AppearanceConfig,
  CosmeticItem,
  CosmeticSlot,
  FighterAnimState,
  RarityTier,
  RyokiProfile,
} from "@/lib/ryoki-arena/types";
import { CosmeticSpritePreview } from "./CosmeticSpritePreview";

interface ShopPanelProps {
  profile: RyokiProfile;
  onBuyCosmetic: (itemId: string) => Promise<void>;
  onBuyDailyOffer: (offerId: string) => Promise<void>;
  onBuySkillPoint: () => Promise<void>;
  onEquipCosmetic: (item: CosmeticItem) => Promise<void>;
  onRedeemCode: (code: string) => Promise<string>;
  onClose: () => void;
}

interface TryOnItem {
  id: string;
  itemId?: string;
  name: string;
  slot: CosmeticSlot;
  styleKey: string;
  color: string;
  rarity: RarityTier;
}

function formatUtcCountdown(): string {
  const now = new Date();
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  const diff = Math.max(0, Math.floor((midnight - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, "0");
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function applyTryOnToAppearance(base: AppearanceConfig, item: TryOnItem | null): AppearanceConfig {
  if (!item) return base;
  const next = { ...base };
  switch (item.slot) {
    case "hair":
      next.hairStyle = item.styleKey;
      next.hairColor = item.color;
      break;
    case "hat":
      next.hatStyle = item.styleKey;
      next.hatColor = item.color;
      break;
    case "head":
      next.headStyle = item.styleKey;
      next.headColor = item.color;
      break;
    case "mask":
      next.maskStyle = item.styleKey;
      next.maskColor = item.color;
      break;
    case "top":
      next.topStyle = item.styleKey;
      next.topColor = item.color;
      break;
    case "overtop":
      next.overtopStyle = item.styleKey;
      next.overtopColor = item.color;
      break;
    case "overall":
      next.overallStyle = item.styleKey;
      next.overallColor = item.color;
      break;
    case "design":
      next.designStyle = item.styleKey;
      next.designColor = item.color;
      break;
    case "belt":
      next.beltStyle = item.styleKey;
      next.beltColor = item.color;
      break;
    case "bottom":
      next.bottomStyle = item.styleKey;
      next.bottomColor = item.color;
      break;
    case "boots":
      next.bootsStyle = item.styleKey;
      next.bootsColor = item.color;
      break;
    case "gloves":
      next.glovesStyle = item.styleKey;
      next.glovesColor = item.color;
      break;
    case "back":
      next.backStyle = item.styleKey;
      next.backColor = item.color;
      break;
    case "aura":
      next.auraStyle = item.styleKey;
      next.auraColor = item.color;
      break;
    case "ki_color":
      next.kiBlastColor = item.styleKey;
      break;
  }
  return next;
}

function applyFittingRoomToAppearance(
  base: AppearanceConfig,
  items: readonly TryOnItem[],
): AppearanceConfig {
  let cur = base;
  for (const it of items) {
    cur = applyTryOnToAppearance(cur, it);
  }
  return cur;
}

export function ShopPanel({
  profile,
  onBuyCosmetic,
  onBuyDailyOffer,
  onBuySkillPoint,
  onEquipCosmetic,
  onRedeemCode,
  onClose,
}: ShopPanelProps) {
  const t = useTranslations("ryokiArena");
  const [tab, setTab] = useState<"daily" | "catalog">("daily");
  const [filter, setFilter] = useState<"all" | RarityTier>("all");
  const [slotFilter, setSlotFilter] = useState<"all" | CosmeticSlot>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(48);
  const [onlyUnowned, setOnlyUnowned] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(() => formatUtcCountdown());
  const [tryOn, setTryOn] = useState<TryOnItem | null>(null);
  const [fittingStack, setFittingStack] = useState<TryOnItem[]>([]);
  const [previewPose, setPreviewPose] = useState<FighterAnimState>("idle");
  const [previewFacing, setPreviewFacing] = useState<1 | -1>(1);
  const stageRef = useRef<HTMLCanvasElement | null>(null);

  function addToFittingRoom(item: TryOnItem | null) {
    setTryOn(item);
    if (!item) {
      setFittingStack([]);
      return;
    }
    setFittingStack((prev) => [...prev.filter((x) => x.slot !== item.slot), item]);
  }

  const slotLabel = useMemo(
    (): Record<CosmeticSlot, string> => ({
      hair: t("slotHair"),
      hat: t("slotHat"),
      head: t("slotHead"),
      mask: t("slotMask"),
      top: t("slotTop"),
      overtop: t("slotOvertop"),
      overall: t("slotOverall"),
      design: t("slotDesign"),
      belt: t("slotBelt"),
      bottom: t("slotBottom"),
      boots: t("slotBoots"),
      gloves: t("slotGloves"),
      back: t("slotBack"),
      aura: t("slotAura"),
      ki_color: t("slotKi"),
    }),
    [t],
  );

  const rarityFilters: Array<{ id: "all" | RarityTier; label: string }> = useMemo(
    () => [
      { id: "all", label: t("shopFilterAll") },
      { id: "commun", label: t("shopFilterCommun") },
      { id: "rare", label: t("shopFilterRare") },
      { id: "ultra_rare", label: t("shopFilterUltra") },
      { id: "legendaire", label: t("shopFilterLegendaire") },
      { id: "tori_kyo", label: t("shopFilterToriKyo") },
    ],
    [t],
  );

  const stagePoses: Array<{ state: FighterAnimState; label: string }> = useMemo(
    () => [
      { state: "idle", label: t("poseIdle") },
      { state: "run", label: t("poseRun") },
      { state: "charge", label: t("poseCharge") },
      { state: "light", label: t("poseLight") },
    ],
    [t],
  );

  useEffect(() => {
    preloadDragonPixelAssets();
    const id = window.setInterval(() => setCountdown(formatUtcCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const previewAppearance = useMemo(
    () =>
      fittingStack.length > 0
        ? applyFittingRoomToAppearance(profile.appearance, fittingStack)
        : applyTryOnToAppearance(profile.appearance, tryOn),
    [profile.appearance, tryOn, fittingStack],
  );

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const bgImg = new Image();
    bgImg.src = HUB_BG_URL;

    const render = (now: number) => {
      const canvas = stageRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          if (bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "rgba(8, 12, 26, 0.45)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          } else {
            ctx.fillStyle = "#0f172a";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          const isAuraPreview = tryOn?.slot === "aura" || tryOn?.slot === "ki_color";
          drawPixelFighter(ctx, {
            x: canvas.width / 2,
            y: canvas.height - 24,
            facing: previewFacing,
            state: isAuraPreview ? "charge" : previewPose,
            time: (now - start) / 1000,
            scale: 2.75,
            appearance: previewAppearance,
            transformation: profile.transformation,
            transformed: false,
            charging: isAuraPreview || previewPose === "charge",
            weapon: profile.equippedWeapon,
            auraIntensity: isAuraPreview ? 0.95 : 0.35,
            showKiOrb: tryOn?.slot === "ki_color",
          });
        }
      }
      raf = requestAnimationFrame(render);
    };
    const unsub = subscribeAssetLoad(() => {
      // RAF loop picks up loaded sprites automatically
    });
    raf = requestAnimationFrame(render);
    return () => {
      unsub();
      cancelAnimationFrame(raf);
    };
  }, [
    previewAppearance,
    profile.transformation,
    profile.equippedWeapon,
    tryOn?.slot,
    previewPose,
    previewFacing,
  ]);

  const baseSet = useMemo(() => new Set(profile.baseCosmeticIds), [profile.baseCosmeticIds]);
  const ownedSet = useMemo(() => new Set(profile.ownedCosmetics), [profile.ownedCosmetics]);
  const totalPaidCount = useMemo(
    () => COSMETIC_CATALOG.filter((item) => !baseSet.has(item.id)).length,
    [baseSet],
  );
  const items = useMemo(() => {
    const fold = (s: string) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    const q = fold(searchQuery.trim());
    return COSMETIC_CATALOG.filter((item) => {
      if (baseSet.has(item.id)) return false;
      if (filter !== "all" && item.rarity !== filter) return false;
      if (slotFilter !== "all" && item.slot !== slotFilter) return false;
      if (onlyUnowned && ownedSet.has(item.id)) return false;
      if (q && !fold(item.name).includes(q) && !fold(item.id).includes(q)) {
        return false;
      }
      return true;
    });
  }, [baseSet, filter, slotFilter, onlyUnowned, ownedSet, searchQuery]);

  async function handleRedeemPromo(e: React.FormEvent) {
    e.preventDefault();
    if (busyId !== null) return;
    const clean = promoCodeInput.trim();
    if (!clean) return;
    setBusyId("promo_code");
    setMessage(null);
    try {
      const summary = await onRedeemCode(clean);
      dragonPixelAudio.playSfx("level_up", { volume: 0.8 });
      setPromoCodeInput("");
      setMessage(summary);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyId(null);
    }
  }

  async function handleBuy(item: CosmeticItem) {
    if (busyId !== null) return;
    setBusyId(item.id);
    setMessage(null);
    try {
      await onBuyCosmetic(item.id);
      dragonPixelAudio.playSfx("buy", { volume: 0.75 });
      setMessage(`${item.name} — ${t("owned")}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyId(null);
    }
  }

  async function handleEquip(item: CosmeticItem) {
    setBusyId(`equip_${item.id}`);
    setMessage(null);
    try {
      await onEquipCosmetic(item);
      dragonPixelAudio.playSfx("ui_select", { volume: 0.6 });
      setMessage(t("shopEquippedToast", { name: item.name }));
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

  const tryOnCatalogItem = useMemo(
    () => (tryOn?.itemId ? COSMETIC_CATALOG.find((c) => c.id === tryOn.itemId) : undefined),
    [tryOn?.itemId],
  );
  const canEquipTryOn = Boolean(tryOnCatalogItem && ownedSet.has(tryOnCatalogItem.id));

  return (
    <div className="ra-studio-shell rounded-3xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-6 w-6 text-amber-400" />
          <h2 className="ra-gold-text text-xl font-black uppercase sm:text-2xl">
            {t("shopTitle")}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-emerald-400/50 bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-black uppercase text-emerald-300">
            {profile.zeniLinkedToBot ? t("zeniSyncedBadge") : t("zeniLocalBadge")}
          </span>
          <div className="ra-tex-slot-gold flex items-center gap-2 px-3 py-1 text-sm font-black text-amber-300">
            <img
              src={UI_ASSETS.iconZeni}
              alt={t("zeni")}
              className="ra-pixel-canvas h-5 w-5 object-contain"
            />
            {`${profile.zeni} ${t("zeni")}`}
          </div>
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
            <Tag className="h-4 w-4" /> {t("shopCatalogTab", { count: totalPaidCount })}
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

      {/* Gift / Promo Code Redemption Bar */}
      <form
        onSubmit={handleRedeemPromo}
        className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-purple-400/60 bg-gradient-to-r from-purple-950/60 via-slate-950 to-sky-950/60 px-3.5 py-2.5"
      >
        <div className="flex items-center gap-2 text-xs font-black uppercase text-purple-200">
          <Gift className="h-4 w-4 text-amber-300" />
          <span>{t("redeemTitle")}</span>
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <input
            type="text"
            maxLength={32}
            value={promoCodeInput}
            onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
            placeholder={t("redeemPlaceholder")}
            className="min-w-[170px] rounded-lg border border-purple-400/60 bg-slate-900 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-amber-200 outline-none focus:border-amber-300"
          />
          <button
            type="submit"
            disabled={busyId !== null || promoCodeInput.trim().length < 3}
            className="ra-btn-pill ra-btn-gold px-4 py-1.5 text-[11px] disabled:opacity-45"
          >
            {busyId === "promo_code" ? "..." : t("redeemBtn")}
          </button>
        </div>
      </form>

      {/* Main layout: Left sticky Live Try-On Fitting Room + Right visual shop items */}
      <div className="grid gap-4 lg:grid-cols-[248px_1fr]">
        {/* Live Fitting Room */}
        <div className="flex flex-col items-center rounded-xl border-2 border-sky-400/70 bg-slate-950/90 p-3 text-center lg:sticky lg:top-4 lg:self-start">
          <div className="mb-2 flex w-full items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-black uppercase text-amber-300">
              <Eye className="h-4 w-4 text-sky-300" />
              {t("shopTryOnTitle")}
            </span>
            <button
              type="button"
              onClick={() => setPreviewFacing((f) => (f === 1 ? -1 : 1))}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:border-sky-400"
            >
              <FlipHorizontal2 className="h-3 w-3" /> {t("shopFlipPreview")}
            </button>
          </div>

          <canvas
            ref={stageRef}
            width={208}
            height={224}
            className="ra-pixel-canvas w-full rounded-lg border-2 border-amber-400/70"
          />

          <div className="mt-2 flex flex-wrap justify-center gap-1">
            {stagePoses.map((p) => (
              <button
                key={p.state}
                type="button"
                onClick={() => setPreviewPose(p.state)}
                className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase ${
                  previewPose === p.state
                    ? "border-amber-300 bg-amber-400 text-slate-950"
                    : "border-slate-700 bg-slate-900 text-slate-300"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {tryOn ? (
            <div className="mt-2.5 w-full rounded-lg border border-amber-400/50 bg-slate-900 p-2">
              <div className="text-xs font-black text-white">{tryOn.name}</div>
              <div
                className="text-[10px] font-bold uppercase"
                style={{ color: RARITY_COLORS[tryOn.rarity] }}
              >
                {`${RARITY_LABELS[tryOn.rarity]} · ${slotLabel[tryOn.slot]}`}
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                {canEquipTryOn && tryOnCatalogItem && (
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => handleEquip(tryOnCatalogItem)}
                    className="ra-btn-pill ra-btn-green inline-flex items-center gap-1 px-2.5 py-1 text-[10px]"
                  >
                    <Check className="h-3 w-3" /> {t("shopEquipNow")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => addToFittingRoom(null)}
                  className="inline-flex items-center gap-1 rounded border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:border-amber-400"
                >
                  <RotateCcw className="h-3 w-3" /> {t("shopTryOnReset")}
                </button>
              </div>
              {fittingStack.length > 1 && (
                <div className="mt-1.5 text-[10px] font-bold text-sky-300">
                  {t("v10FittingRoomCount", { count: fittingStack.length })}
                </div>
              )}
            </div>
          ) : (
            <p className="mt-2.5 text-[11px] text-slate-300">{t("shopTryOnHint")}</p>
          )}
        </div>

        {/* Right: Daily Offers or Full Catalog */}
        <div>
          {tab === "daily" ? (
            <div>
              <div className="mb-3 rounded-lg border-2 border-amber-400/60 bg-gradient-to-r from-amber-950/60 via-slate-950 to-purple-950/60 px-4 py-2.5 text-xs text-amber-100">
                <strong className="uppercase text-amber-300">
                  {t("shopDailyBannerTitle", { date: profile.dailyShopDate })}
                </strong>{" "}
                {t("shopDailyBannerDesc")}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {profile.dailyShopOffers.map((offer) => {
                  const canAfford = profile.zeni >= offer.price;
                  const isTrying = tryOn?.id === offer.offerId;
                  const catItem = offer.itemId
                    ? COSMETIC_CATALOG.find((c) => c.id === offer.itemId)
                    : undefined;
                  return (
                    <div
                      key={offer.offerId}
                      onMouseEnter={() => {
                        if (offer.kind === "cosmetic" && offer.previewSlot && offer.previewStyleKey) {
                          addToFittingRoom({
                            id: offer.offerId,
                            itemId: offer.itemId,
                            name: offer.title,
                            slot: offer.previewSlot,
                            styleKey: offer.previewStyleKey,
                            color: offer.previewColor,
                            rarity: offer.rarity,
                          });
                        }
                      }}
                      className={`relative flex flex-col justify-between rounded-xl border-2 bg-slate-900/95 p-3.5 transition ${
                        isTrying ? "border-sky-400 shadow-lg shadow-sky-900/40" : "border-amber-400/70"
                      }`}
                    >
                      <span className="absolute -top-2.5 right-3 rounded-full border border-rose-300 bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white shadow">
                        {`-${offer.discountPct}%`}
                      </span>
                      <div className="flex items-center gap-3">
                        {offer.kind === "cosmetic" && offer.previewSlot && offer.previewStyleKey ? (
                          <CosmeticSpritePreview
                            slot={offer.previewSlot}
                            styleKey={offer.previewStyleKey}
                            primaryColor={offer.previewColor}
                            secondaryColor={offer.secondaryColor}
                            size={68}
                          />
                        ) : (
                          <div
                            className="flex h-[68px] w-[68px] shrink-0 flex-col items-center justify-center rounded-lg border-2 border-white/75 text-white shadow-inner"
                            style={{
                              background: offer.secondaryColor
                                ? `linear-gradient(135deg, ${offer.previewColor}, ${offer.secondaryColor})`
                                : offer.previewColor,
                            }}
                          >
                            {offer.kind === "skill_point_pack" ? (
                              <Zap className="h-7 w-7 text-amber-200" />
                            ) : (
                              <Award className="h-7 w-7 text-amber-200" />
                            )}
                            <span className="mt-0.5 text-[9px] font-black uppercase">
                              {offer.kind === "skill_point_pack"
                                ? t("shopPackSp")
                                : t("shopPackPass")}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black text-white">{offer.title}</div>
                          <div
                            className="text-[11px] font-bold uppercase"
                            style={{ color: RARITY_COLORS[offer.rarity] }}
                          >
                            {offer.kind === "cosmetic" && offer.previewSlot
                              ? `${RARITY_LABELS[offer.rarity]} · ${slotLabel[offer.previewSlot]}`
                              : offer.subtitle}
                          </div>
                          {offer.kind === "cosmetic" && offer.previewSlot && offer.previewStyleKey && (
                            <button
                              type="button"
                              onClick={() => {
                                dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                                addToFittingRoom({
                                  id: offer.offerId,
                                  itemId: offer.itemId,
                                  name: offer.title,
                                  slot: offer.previewSlot!,
                                  styleKey: offer.previewStyleKey!,
                                  color: offer.previewColor,
                                  rarity: offer.rarity,
                                });
                              }}
                              className="mt-1.5 inline-flex items-center gap-1 rounded border border-sky-400/60 bg-sky-950/60 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-900"
                            >
                              <Eye className="h-3 w-3" />
                              {isTrying ? t("shopTryActive") : t("shopTryBtn")}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2.5">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-bold text-slate-500 line-through">
                            {offer.originalPrice}
                          </span>
                          <span className="text-sm font-black text-amber-300">
                            {`${offer.price} ${t("zeni")}`}
                          </span>
                        </div>
                        {offer.purchased ? (
                          <div className="flex items-center gap-1.5">
                            {catItem && ownedSet.has(catItem.id) && (
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() => handleEquip(catItem)}
                                className="rounded border border-sky-400/60 bg-sky-950/70 px-2 py-1 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-900"
                              >
                                {t("shopEquipNow")}
                              </button>
                            )}
                            <span className="rounded bg-emerald-600/30 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-300">
                              {t("owned")}
                            </span>
                          </div>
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
              {/* Buy skill point with Zeni */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-emerald-400/70 bg-emerald-950/40 p-3">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-black uppercase text-emerald-300">
                    <Sparkles className="h-4 w-4" />
                    {t("shopBuySpTitle")}
                  </div>
                  <div className="text-xs text-slate-200">
                    {`${t("shopBuySpCurrent")} ${profile.skillPoints} | ${t("shopBuySpHint")}`}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId !== null || profile.zeni < profile.nextSkillPointCost}
                  onClick={handleBuySkillPoint}
                  className="ra-btn-pill ra-btn-green flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
                >
                  <PlusCircle className="h-4 w-4" />
                  {`${profile.nextSkillPointCost} ${t("zeni")}`}
                </button>
              </div>

              {/* Rarity filter tabs */}
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {rarityFilters.map((f) => (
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

              {/* Slot filter + Search + Only unowned toggle */}
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200">
                  <Filter className="h-3.5 w-3.5 text-sky-300" />
                  <select
                    value={slotFilter}
                    onChange={(e) => {
                      setSlotFilter(e.target.value as "all" | CosmeticSlot);
                      setVisibleCount(48);
                    }}
                    className="bg-transparent text-xs font-bold text-white outline-none"
                  >
                    <option value="all" className="bg-slate-900">
                      {t("slotAll")}
                    </option>
                    {(Object.keys(slotLabel) as CosmeticSlot[]).map((s) => (
                      <option key={s} value={s} className="bg-slate-900">
                        {slotLabel[s]}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setVisibleCount(48);
                    }}
                    placeholder={t("shopSearchPlaceholder")}
                    className="w-36 bg-transparent text-xs text-white outline-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setOnlyUnowned((v) => !v)}
                  className={`rounded-lg border px-3 py-1 text-[11px] font-black uppercase transition ${
                    onlyUnowned
                      ? "border-emerald-400 bg-emerald-950/70 text-emerald-300"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400"
                  }`}
                >
                  {t("shopOnlyUnowned")}
                </button>
              </div>

              {items.length === 0 ? (
                <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-8 text-center text-xs text-slate-400">
                  {t("shopEmptyFilter")}
                </div>
              ) : (
                <>
                  <div className="grid max-h-[480px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                    {items.slice(0, visibleCount).map((item) => {
                      const owned = ownedSet.has(item.id);
                      const basePrice = effectiveCosmeticPrice(item, baseSet);
                      const isFlashSale = Boolean(
                        profile.liveConfig?.flashSaleItemIds?.includes(item.id) && basePrice > 0,
                      );
                      const flashPct = profile.liveConfig?.flashSaleDiscountPct ?? 30;
                      const price = isFlashSale
                        ? Math.max(10, Math.round((basePrice * (100 - flashPct)) / 100))
                        : basePrice;
                      const canAfford = profile.zeni >= price;
                      const isTrying =
                        tryOn?.id === item.id || fittingStack.some((f) => f.id === item.id);
                      return (
                        <div
                          key={item.id}
                          onMouseEnter={() =>
                            setTryOn({
                              id: item.id,
                              itemId: item.id,
                              name: item.name,
                              slot: item.slot,
                              styleKey: item.styleKey,
                              color: item.previewColor,
                              rarity: item.rarity,
                            })
                          }
                          className={`ra-card-interactive relative flex flex-col justify-between p-2.5 transition ${
                            isTrying
                              ? "ra-tex-tab-active"
                              : item.rarity === "legendaire" || item.rarity === "tori_kyo"
                                ? "ra-tex-prize-gold"
                                : "ra-tex-slot"
                          }`}
                        >
                          {isFlashSale && (
                            <span className="absolute -top-2 right-2 rounded-full border border-pink-300 bg-pink-600 px-2 py-0.5 text-[9px] font-black text-white shadow">
                              {`-${flashPct}%`}
                            </span>
                          )}
                          <div className="flex items-center gap-3">
                            <CosmeticSpritePreview
                              slot={item.slot}
                              styleKey={item.styleKey}
                              primaryColor={item.previewColor}
                              secondaryColor={item.secondaryColor}
                              size={64}
                            />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-black text-white">
                                {item.name}
                              </div>
                              <div
                                className="text-[11px] font-bold uppercase"
                                style={{ color: RARITY_COLORS[item.rarity] }}
                              >
                                {`${RARITY_LABELS[item.rarity]} · ${slotLabel[item.slot]}`}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                                  addToFittingRoom({
                                    id: item.id,
                                    itemId: item.id,
                                    name: item.name,
                                    slot: item.slot,
                                    styleKey: item.styleKey,
                                    color: item.previewColor,
                                    rarity: item.rarity,
                                  });
                                }}
                                className="mt-1 inline-flex items-center gap-1 rounded border border-sky-400/60 bg-sky-950/60 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-900"
                              >
                                <Eye className="h-3 w-3" />
                                {isTrying ? t("shopTryActive") : t("shopTryBtn")}
                              </button>
                            </div>
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2">
                            <span className="text-xs font-black text-amber-300">
                              {`${price} ${t("zeni")}`}
                            </span>
                            {owned ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyId !== null}
                                  onClick={() => handleEquip(item)}
                                  className="rounded border border-sky-400/60 bg-sky-950/70 px-2 py-1 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-900"
                                >
                                  {t("shopEquipNow")}
                                </button>
                                <span className="rounded bg-emerald-600/30 px-2 py-1 text-[10px] font-black uppercase text-emerald-300">
                                  {t("owned")}
                                </span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId !== null || !canAfford}
                                onClick={() => handleBuy(item)}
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
                  {visibleCount < items.length && (
                    <div className="mt-3 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((n) => n + 48)}
                        className="ra-btn-pill ra-btn-silver px-5 py-1.5 text-xs"
                      >
                        {t("shopLoadMore", { shown: visibleCount, total: items.length })}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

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
