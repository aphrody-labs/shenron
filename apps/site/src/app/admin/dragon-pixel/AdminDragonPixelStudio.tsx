// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Coins,
  Cpu,
  Dices,
  ExternalLink,
  Gift,
  Layers,
  Map as MapIcon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { HUB_BG_URL } from "@/lib/ryoki-arena/asset-manifest";
import {
  COSMETIC_BY_ID,
  COSMETIC_CATALOG,
  DEFAULT_BASE_COSMETIC_IDS,
  RARITY_COLORS,
  RARITY_LABELS,
  effectiveCosmeticPrice,
} from "@/lib/ryoki-arena/catalog";
import { preloadDragonPixelAssets } from "@/lib/ryoki-arena/pixel-renderer";
import type {
  ArenaMapDef,
  CosmeticSlot,
  CustomAiFighterDef,
  DragonPixelPromoCode,
} from "@/lib/ryoki-arena/types";
import { CosmeticSpritePreview } from "@/components/ryoki-arena/CosmeticSpritePreview";
import { AdminAiStudioTab } from "./AdminAiStudioTab";
import { AdminLiveOpsTab } from "./AdminLiveOpsTab";
import { AdminMapEditorTab } from "./AdminMapEditorTab";
import "@/components/ryoki-arena/ryoki-arena.css";

interface AdminDragonPixelStudioProps {
  initialBaseIds: string[];
  initialPromoCodes: DragonPixelPromoCode[];
  initialMaps: ArenaMapDef[];
  initialAis: CustomAiFighterDef[];
}

const ALL_SLOTS: readonly CosmeticSlot[] = [
  "hair",
  "hat",
  "head",
  "mask",
  "top",
  "overtop",
  "overall",
  "design",
  "belt",
  "bottom",
  "boots",
  "gloves",
  "back",
  "aura",
  "ki_color",
];

function randomPromoCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "DP-";
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)] ?? "X";
  }
  return out;
}

export function AdminDragonPixelStudio({
  initialBaseIds,
  initialPromoCodes,
  initialMaps,
  initialAis,
}: AdminDragonPixelStudioProps) {
  const t = useTranslations("ryokiArena");
  const [tab, setTab] = useState<"base" | "maps" | "ais" | "codes" | "liveops">("base");
  const [maps, setMaps] = useState<ArenaMapDef[]>(initialMaps);
  const [ais, setAis] = useState<CustomAiFighterDef[]>(initialAis);

  // Base items state
  const [baseIds, setBaseIds] = useState<string[]>(initialBaseIds);
  const [baseSlot, setBaseSlot] = useState<"all" | CosmeticSlot>("hair");
  const [baseStatusFilter, setBaseStatusFilter] = useState<"all" | "base" | "shop">("all");
  const [baseSearch, setBaseSearch] = useState("");
  const [baseVisible, setBaseVisible] = useState(60);
  const [savingBase, setSavingBase] = useState(false);

  // Promo codes state
  const [promoCodes, setPromoCodes] = useState<DragonPixelPromoCode[]>(initialPromoCodes);
  const [codeInput, setCodeInput] = useState("");
  const [labelInput, setLabelInput] = useState("");
  const [rewardZeni, setRewardZeni] = useState(500);
  const [rewardSp, setRewardSp] = useState(0);
  const [rewardPassXp, setRewardPassXp] = useState(0);
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [selectedCosmetics, setSelectedCosmetics] = useState<string[]>([]);
  const [pickerSlot, setPickerSlot] = useState<CosmeticSlot>("hair");
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerVisible, setPickerVisible] = useState(36);
  const [busyCode, setBusyCode] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    preloadDragonPixelAssets();
  }, []);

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

  const baseSet = useMemo(() => new Set(baseIds), [baseIds]);
  const selectedCosmeticSet = useMemo(() => new Set(selectedCosmetics), [selectedCosmetics]);

  const filteredBaseItems = useMemo(() => {
    const q = baseSearch.trim().toLowerCase();
    return COSMETIC_CATALOG.filter((item) => {
      if (baseSlot !== "all" && item.slot !== baseSlot) return false;
      const isBase = baseSet.has(item.id);
      if (baseStatusFilter === "base" && !isBase) return false;
      if (baseStatusFilter === "shop" && isBase) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [baseSlot, baseStatusFilter, baseSearch, baseSet]);

  const pickerItems = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return COSMETIC_CATALOG.filter((item) => {
      if (item.slot !== pickerSlot) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [pickerSlot, pickerSearch]);

  function toggleBaseItem(id: string) {
    setBaseIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function setSlotAllBase(makeBase: boolean) {
    const targets = filteredBaseItems.map((i) => i.id);
    setBaseIds((prev) => {
      const next = new Set(prev);
      for (const id of targets) {
        if (makeBase) next.add(id);
        else next.delete(id);
      }
      return [...next];
    });
  }

  async function saveBaseItems() {
    setSavingBase(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_base_items", ids: baseIds }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        baseCosmeticIds?: string[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.baseCosmeticIds) {
        throw new Error(data.error ?? "save_failed");
      }
      setBaseIds(data.baseCosmeticIds);
      setToast(t("adminDpBaseSaved", { count: data.baseCosmeticIds.length }));
    } catch {
      setToast(t("errorGeneric"));
    } finally {
      setSavingBase(false);
    }
  }

  async function handleCreateCode(e: React.FormEvent) {
    e.preventDefault();
    setBusyCode(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_code",
          code: codeInput,
          label: labelInput,
          rewardZeni,
          rewardSkillPoints: rewardSp,
          rewardPassXp,
          rewardCosmetics: selectedCosmetics,
          maxUses: maxUses.trim() ? Number(maxUses) : null,
          expiresAt: expiresAt.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        promo?: DragonPixelPromoCode;
        promoCodes?: DragonPixelPromoCode[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "create_failed");
      }
      if (data.promoCodes) setPromoCodes(data.promoCodes);
      setToast(t("adminDpCodeCreated", { code: data.promo?.code ?? codeInput }));
      setCodeInput("");
      setLabelInput("");
      setSelectedCosmetics([]);
    } catch {
      setToast(t("adminDpCodeError"));
    } finally {
      setBusyCode(false);
    }
  }

  async function handleToggleCode(code: string, active: boolean) {
    setBusyCode(true);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_code", code, active }),
      });
      const data = (await res.json()) as { ok?: boolean; promoCodes?: DragonPixelPromoCode[] };
      if (data.ok && data.promoCodes) setPromoCodes(data.promoCodes);
    } finally {
      setBusyCode(false);
    }
  }

  async function handleDeleteCode(code: string) {
    setBusyCode(true);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_code", code }),
      });
      const data = (await res.json()) as { ok?: boolean; promoCodes?: DragonPixelPromoCode[] };
      if (data.ok && data.promoCodes) {
        setPromoCodes(data.promoCodes);
        setToast(t("adminDpCodeDeleted", { code }));
      }
    } finally {
      setBusyCode(false);
    }
  }

  return (
    <div className="ra-root space-y-5">
      {/* Game-styled Hero Header */}
      <div
        className="ra-gold-frame relative overflow-hidden rounded-2xl p-5 sm:p-6"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.82) 0%, rgba(2,6,23,0.94) 100%), url("${HUB_BG_URL}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-950/75 px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-200">
              <Sparkles className="h-3.5 w-3.5" />
              {t("adminDpBadge")}
            </div>
            <h1 className="ra-gold-text mt-1.5 text-2xl font-black uppercase tracking-wider sm:text-3xl">
              {t("adminDpTitle")}
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-sky-200 sm:text-sm">
              {t("adminDpSubtitle", {
                total: COSMETIC_CATALOG.length,
                baseCount: baseIds.length,
                codesCount: promoCodes.length,
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/dragon-pixel"
              className="ra-btn-pill ra-btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <ExternalLink className="h-4 w-4" />
              {t("adminDpOpenGame")}
            </a>
          </div>
        </div>

        {/* Studio Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("base")}
            className={`ra-btn-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs ${
              tab === "base" ? "ra-btn-green" : "ra-btn-silver"
            }`}
          >
            <Layers className="h-4 w-4" />
            {t("adminDpTabBase", { count: baseIds.length })}
          </button>
          <button
            type="button"
            onClick={() => setTab("maps")}
            className={`ra-btn-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs ${
              tab === "maps" ? "ra-btn-gold" : "ra-btn-silver"
            }`}
          >
            <MapIcon className="h-4 w-4" />
            {t("adminDpTabMaps", { count: maps.length })}
          </button>
          <button
            type="button"
            onClick={() => setTab("ais")}
            className={`ra-btn-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs ${
              tab === "ais" ? "ra-btn-gold" : "ra-btn-silver"
            }`}
          >
            <Cpu className="h-4 w-4" />
            {t("adminDpTabAis", { count: ais.length })}
          </button>
          <button
            type="button"
            onClick={() => setTab("codes")}
            className={`ra-btn-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs ${
              tab === "codes" ? "ra-btn-violet" : "ra-btn-silver"
            }`}
          >
            <Gift className="h-4 w-4" />
            {t("adminDpTabCodes", { count: promoCodes.length })}
          </button>
          <button
            type="button"
            onClick={() => setTab("liveops")}
            className={`ra-btn-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs ${
              tab === "liveops" ? "ra-btn-gold" : "ra-btn-silver"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            {t("v10AdminTabLiveOps")}
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border-2 border-amber-400 bg-amber-950/80 px-4 py-2.5 text-xs font-bold text-amber-100">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-black uppercase text-amber-200"
          >
            {t("okBtn")}
          </button>
        </div>
      )}

      {/* TAB 1: BASE ITEMS CONFIGURATOR */}
      {tab === "base" && (
        <div className="ra-wotu-studio rounded-2xl p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="ra-gold-text text-lg font-black uppercase sm:text-xl">
                {t("adminDpBaseTitle")}
              </h2>
              <p className="text-xs text-sky-200">{t("adminDpBaseDesc")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setBaseIds([...DEFAULT_BASE_COSMETIC_IDS])}
                className="ra-btn-pill ra-btn-silver inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("adminDpResetDefaults")}
              </button>
              <button
                type="button"
                disabled={savingBase}
                onClick={() => void saveBaseItems()}
                className="ra-btn-pill ra-btn-green inline-flex items-center gap-1.5 px-5 py-1.5 text-xs disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {savingBase ? "..." : t("adminDpSaveBase")}
              </button>
            </div>
          </div>

          {/* Slot Tabs */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setBaseSlot("all");
                setBaseVisible(60);
              }}
              className={`rounded-lg border-2 px-2.5 py-1 text-[11px] font-black uppercase ${
                baseSlot === "all"
                  ? "border-amber-300 bg-amber-400 text-slate-950"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400"
              }`}
            >
              {t("slotAll")}
            </button>
            {ALL_SLOTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setBaseSlot(s);
                  setBaseVisible(60);
                }}
                className={`rounded-lg border-2 px-2.5 py-1 text-[11px] font-black uppercase ${
                  baseSlot === s
                    ? "border-amber-300 bg-amber-400 text-slate-950"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400"
                }`}
              >
                {slotLabel[s]}
              </button>
            ))}
          </div>

          {/* Search + Status Filter + Bulk Slot Actions */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/40 bg-slate-950/85 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={baseSearch}
                  onChange={(e) => {
                    setBaseSearch(e.target.value);
                    setBaseVisible(60);
                  }}
                  placeholder={t("shopSearchPlaceholder")}
                  className="w-40 bg-transparent text-xs text-white outline-none"
                />
              </label>

              {(["all", "base", "shop"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBaseStatusFilter(st)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-black uppercase ${
                    baseStatusFilter === st
                      ? "border-emerald-400 bg-emerald-950/70 text-emerald-200"
                      : "border-slate-700 bg-slate-900 text-slate-300"
                  }`}
                >
                  {st === "all"
                    ? t("shopFilterAll")
                    : st === "base"
                      ? t("adminDpFilterBase")
                      : t("adminDpFilterShop")}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSlotAllBase(true)}
                className="rounded-lg border border-emerald-400/60 bg-emerald-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-200 hover:bg-emerald-900"
              >
                {t("adminDpMarkVisibleBase")}
              </button>
              <button
                type="button"
                onClick={() => setSlotAllBase(false)}
                className="rounded-lg border border-amber-400/60 bg-amber-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-amber-200 hover:bg-amber-900"
              >
                {t("adminDpMarkVisibleShop")}
              </button>
            </div>
          </div>

          {/* Visual Sprite Grid */}
          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filteredBaseItems.slice(0, baseVisible).map((item) => {
              const isBase = baseSet.has(item.id);
              const shopPrice = effectiveCosmeticPrice(item, new Set());
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleBaseItem(item.id)}
                  className={`flex items-center gap-2.5 rounded-xl border-2 p-2.5 text-left transition ${
                    isBase
                      ? "border-emerald-400 bg-emerald-950/45 shadow-md shadow-emerald-950/50"
                      : "border-slate-700 bg-slate-950/85 hover:border-amber-400"
                  }`}
                >
                  <CosmeticSpritePreview
                    slot={item.slot}
                    styleKey={item.styleKey}
                    primaryColor={item.previewColor}
                    secondaryColor={item.secondaryColor}
                    size={54}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-black text-white">{item.name}</div>
                    <div
                      className="text-[10px] font-bold uppercase"
                      style={{ color: RARITY_COLORS[item.rarity] }}
                    >
                      {`${slotLabel[item.slot]} · ${RARITY_LABELS[item.rarity]}`}
                    </div>
                    <div className="mt-1 flex items-center gap-1">
                      {isBase ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-black uppercase text-emerald-300">
                          <Check className="h-3 w-3" /> {t("adminDpStatusBase")}
                        </span>
                      ) : (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-300">
                          {`${shopPrice} ${t("zeni")}`}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {baseVisible < filteredBaseItems.length && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setBaseVisible((n) => n + 60)}
                className="ra-btn-pill ra-btn-silver px-5 py-1.5 text-xs"
              >
                {t("shopLoadMore", { shown: baseVisible, total: filteredBaseItems.length })}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VISUAL MAP EDITOR */}
      {tab === "liveops" && <AdminLiveOpsTab onToast={setToast} />}

      {tab === "maps" && (
        <AdminMapEditorTab maps={maps} onMapsChange={setMaps} onToast={setToast} />
      )}

      {/* TAB 3: AI FIGHTER & BOSS STUDIO */}
      {tab === "ais" && (
        <AdminAiStudioTab ais={ais} onAisChange={setAis} onToast={setToast} />
      )}

      {/* TAB 4: PROMO / GIFT CODES MANAGER */}
      {tab === "codes" && (
        <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
          {/* Left: Create Code Studio */}
          <form
            onSubmit={handleCreateCode}
            className="ra-wotu-studio space-y-4 rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="ra-gold-text flex items-center gap-2 text-lg font-black uppercase">
                <Plus className="h-5 w-5 text-amber-300" />
                {t("adminDpCreateCodeTitle")}
              </h2>
              <button
                type="button"
                onClick={() => setCodeInput(randomPromoCode())}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/60 bg-sky-950/70 px-2.5 py-1 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-900"
              >
                <Dices className="h-3.5 w-3.5" />
                {t("adminDpGenerateCode")}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[10px] font-black uppercase text-amber-300">
                  {t("adminDpCodeLabel")}
                </span>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={codeInput}
                  onChange={(e) =>
                    setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
                  }
                  placeholder={t("redeemPlaceholder")}
                  className="mt-1 w-full rounded-lg border border-sky-400/60 bg-slate-950 px-3 py-2 text-xs font-black uppercase tracking-wider text-amber-200"
                />
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase text-sky-300">
                  {t("adminDpDescLabel")}
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={labelInput}
                  onChange={(e) => setLabelInput(e.target.value)}
                  placeholder={t("adminDpDescPlaceholder")}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </label>
            </div>

            {/* Numeric Rewards */}
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-[10px] font-black uppercase text-amber-300">
                  {t("adminDpRewardZeni")}
                </span>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={rewardZeni}
                  onChange={(e) => setRewardZeni(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-lg border border-amber-400/50 bg-slate-950 px-3 py-1.5 text-xs font-bold text-amber-200"
                />
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase text-emerald-300">
                  {t("adminDpRewardSp")}
                </span>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={rewardSp}
                  onChange={(e) => setRewardSp(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-lg border border-emerald-400/50 bg-slate-950 px-3 py-1.5 text-xs font-bold text-emerald-200"
                />
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase text-purple-300">
                  {t("adminDpRewardPassXp")}
                </span>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={rewardPassXp}
                  onChange={(e) => setRewardPassXp(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-lg border border-purple-400/50 bg-slate-950 px-3 py-1.5 text-xs font-bold text-purple-200"
                />
              </label>
            </div>

            {/* Limits */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[10px] font-black uppercase text-slate-300">
                  {t("adminDpMaxUses")}
                </span>
                <input
                  type="number"
                  min={1}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder={t("adminDpUnlimited")}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                />
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase text-slate-300">
                  {t("adminDpExpiresAt")}
                </span>
                <input
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                />
              </label>
            </div>

            {/* Visual Cosmetic Reward Picker */}
            <div className="rounded-xl border border-sky-400/40 bg-slate-950/85 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase text-sky-300">
                  {t("adminDpRewardCosmetics", { count: selectedCosmetics.length })}
                </span>
                <label className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5">
                  <Search className="h-3 w-3 text-slate-400" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => {
                      setPickerSearch(e.target.value);
                      setPickerVisible(36);
                    }}
                    placeholder={t("shopSearchPlaceholder")}
                    className="w-28 bg-transparent text-[11px] text-white outline-none"
                  />
                </label>
              </div>

              {selectedCosmetics.length > 0 && (
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {selectedCosmetics.map((id) => {
                    const item = COSMETIC_BY_ID.get(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          setSelectedCosmetics((prev) => prev.filter((x) => x !== id))
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-rose-950"
                      >
                        <span>{item?.name ?? id}</span>
                        <X className="h-3 w-3" />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mb-2 flex flex-wrap gap-1">
                {ALL_SLOTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setPickerSlot(s);
                      setPickerVisible(36);
                    }}
                    className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase ${
                      pickerSlot === s
                        ? "border-amber-300 bg-amber-400 text-slate-950"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {slotLabel[s]}
                  </button>
                ))}
              </div>

              <div className="grid max-h-[240px] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {pickerItems.slice(0, pickerVisible).map((item) => {
                  const picked = selectedCosmeticSet.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setSelectedCosmetics((prev) =>
                          prev.includes(item.id)
                            ? prev.filter((x) => x !== item.id)
                            : [...prev, item.id],
                        )
                      }
                      className={`flex items-center gap-2 rounded-lg border p-1.5 text-left transition ${
                        picked
                          ? "border-lime-400 bg-lime-950/50"
                          : "border-slate-800 bg-slate-900/90 hover:border-sky-400"
                      }`}
                    >
                      <CosmeticSpritePreview
                        slot={item.slot}
                        styleKey={item.styleKey}
                        primaryColor={item.previewColor}
                        secondaryColor={item.secondaryColor}
                        size={36}
                      />
                      <span className="truncate text-[11px] font-bold text-white">{item.name}</span>
                    </button>
                  );
                })}
              </div>

              {pickerVisible < pickerItems.length && (
                <div className="mt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setPickerVisible((n) => n + 36)}
                    className="rounded border border-slate-600 bg-slate-900 px-3 py-0.5 text-[10px] font-bold text-slate-200 hover:border-amber-400"
                  >
                    {t("shopLoadMore", { shown: pickerVisible, total: pickerItems.length })}
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={busyCode || codeInput.trim().length < 3}
              className="ra-btn-pill ra-btn-gold flex w-full items-center justify-center gap-2 py-2.5 text-xs disabled:opacity-50"
            >
              <Gift className="h-4 w-4" />
              {busyCode ? "..." : t("adminDpSubmitCode")}
            </button>
          </form>

          {/* Right: Existing Codes List */}
          <div className="ra-gold-frame rounded-2xl p-4 sm:p-5">
            <h2 className="ra-gold-text mb-3 text-lg font-black uppercase">
              {t("adminDpExistingCodes", { count: promoCodes.length })}
            </h2>

            {promoCodes.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-8 text-center text-xs text-slate-400">
                {t("adminDpNoCodes")}
              </div>
            ) : (
              <div className="max-h-[680px] space-y-2.5 overflow-y-auto pr-1">
                {promoCodes.map((c) => (
                  <div
                    key={c.code}
                    className={`rounded-xl border-2 p-3 ${
                      c.active
                        ? "border-amber-400/70 bg-slate-950/90"
                        : "border-slate-800 bg-slate-950/50 opacity-65"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-sm font-black tracking-wider text-amber-300">
                          {c.code}
                        </span>
                        {c.label && (
                          <div className="text-[11px] text-slate-300">{c.label}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyCode}
                          onClick={() => void handleToggleCode(c.code, !c.active)}
                          className="inline-flex items-center gap-1 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-amber-400"
                        >
                          {c.active ? (
                            <Pause className="h-3 w-3 text-amber-300" />
                          ) : (
                            <Play className="h-3 w-3 text-emerald-300" />
                          )}
                          {c.active ? t("adminDpPauseCode") : t("adminDpResumeCode")}
                        </button>
                        <button
                          type="button"
                          disabled={busyCode}
                          onClick={() => void handleDeleteCode(c.code)}
                          className="inline-flex items-center gap-1 rounded border border-rose-500/60 bg-rose-950/60 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-900"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-black">
                      {c.rewardZeni > 0 && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-amber-300">
                          <Coins className="h-3 w-3" /> {`+${c.rewardZeni} ${t("zeni")}`}
                        </span>
                      )}
                      {c.rewardSkillPoints > 0 && (
                        <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                          {`+${c.rewardSkillPoints} ${t("adminDpRewardSp")}`}
                        </span>
                      )}
                      {c.rewardPassXp > 0 && (
                        <span className="rounded bg-purple-500/20 px-2 py-0.5 text-purple-300">
                          {`+${c.rewardPassXp} ${t("adminDpRewardPassXp")}`}
                        </span>
                      )}
                      {c.rewardCosmetics.map((cid) => (
                        <span
                          key={cid}
                          className="rounded bg-sky-500/20 px-2 py-0.5 text-sky-200"
                        >
                          {COSMETIC_BY_ID.get(cid)?.name ?? cid}
                        </span>
                      ))}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-1.5 text-[10px] text-slate-400">
                      <span>
                        {t("adminDpUsesCount", {
                          used: c.usesCount,
                          max: c.maxUses !== null ? String(c.maxUses) : "∞",
                        })}
                      </span>
                      {c.expiresAt && (
                        <span>
                          {t("adminDpExpiresBadge", {
                            date: new Date(c.expiresAt).toLocaleDateString(),
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
