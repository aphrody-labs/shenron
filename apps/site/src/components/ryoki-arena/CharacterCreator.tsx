// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  COLOR_PALETTE,
  COSMETIC_CATALOG,
  RARITY_COLORS,
  RARITY_LABELS,
  SKIN_PALETTE,
} from "@/lib/ryoki-arena/catalog";
import { drawPixelFighter } from "@/lib/ryoki-arena/pixel-renderer";
import type {
  AppearanceConfig,
  CosmeticSlot,
  RyokiProfile,
  TransformationConfig,
} from "@/lib/ryoki-arena/types";

interface CharacterCreatorProps {
  profile: RyokiProfile;
  onSave: (appearance: AppearanceConfig, transformation: TransformationConfig) => Promise<void>;
  onClose: () => void;
}

const SLOT_BUTTONS: Array<{ slot: CosmeticSlot; label: string }> = [
  { slot: "hair", label: "Cheveux" },
  { slot: "mask", label: "Masque" },
  { slot: "top", label: "Haut / Armure" },
  { slot: "bottom", label: "Pantalon" },
  { slot: "boots", label: "Bottes" },
  { slot: "gloves", label: "Gants" },
  { slot: "aura", label: "Aura" },
  { slot: "ki_color", label: "Couleur Ki" },
];

export function CharacterCreator({ profile, onSave, onClose }: CharacterCreatorProps) {
  const t = useTranslations("ryokiArena");
  const [tab, setTab] = useState<"base" | "transformation">("base");
  const [slot, setSlot] = useState<CosmeticSlot>("hair");
  const [previewTransformed, setPreviewTransformed] = useState(false);
  const [appearance, setAppearance] = useState<AppearanceConfig>(profile.appearance);
  const [transformation, setTransformation] = useState<TransformationConfig>(profile.transformation);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const ownedSet = useMemo(() => new Set(profile.ownedCosmetics), [profile.ownedCosmetics]);
  const slotItems = useMemo(
    () => COSMETIC_CATALOG.filter((c) => c.slot === slot),
    [slot],
  );

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
          grad.addColorStop(0, "#1e3a8a");
          grad.addColorStop(1, "#0f172a");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          drawPixelFighter(ctx, {
            x: canvas.width / 2,
            y: canvas.height - 28,
            facing: 1,
            state: previewTransformed ? "charge" : "idle",
            time: (now - start) / 1000,
            scale: 2.8,
            appearance,
            transformation,
            transformed: previewTransformed,
            charging: previewTransformed,
            weapon: profile.equippedWeapon,
            auraIntensity: previewTransformed ? 0.95 : 0.25,
          });
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [appearance, transformation, previewTransformed, profile.equippedWeapon]);

  function applyColor(hex: string) {
    if (tab === "transformation") {
      if (slot === "aura") setTransformation((prev) => ({ ...prev, auraColor: hex }));
      else setTransformation((prev) => ({ ...prev, hairColor: hex }));
      return;
    }
    if (slot === "hair") setAppearance((a) => ({ ...a, hairColor: hex }));
    else if (slot === "mask") setAppearance((a) => ({ ...a, maskColor: hex }));
    else if (slot === "top") setAppearance((a) => ({ ...a, topColor: hex }));
    else if (slot === "bottom") setAppearance((a) => ({ ...a, bottomColor: hex }));
    else if (slot === "boots") setAppearance((a) => ({ ...a, bootsColor: hex }));
    else if (slot === "gloves") setAppearance((a) => ({ ...a, glovesColor: hex }));
    else if (slot === "aura") setAppearance((a) => ({ ...a, auraColor: hex }));
    else if (slot === "ki_color") setAppearance((a) => ({ ...a, kiBlastColor: hex }));
  }

  function activeStyleForSlot(): string {
    if (tab === "transformation") {
      if (slot === "hair") return transformation.hairStyle;
      if (slot === "aura") return transformation.auraStyle;
      return "";
    }
    if (slot === "hair") return appearance.hairStyle;
    if (slot === "mask") return appearance.maskStyle;
    if (slot === "top") return appearance.topStyle;
    if (slot === "bottom") return appearance.bottomStyle;
    if (slot === "boots") return appearance.bootsStyle;
    if (slot === "gloves") return appearance.glovesStyle;
    if (slot === "aura") return appearance.auraStyle;
    return appearance.kiBlastColor;
  }

  function selectItem(itemId: string, styleKey: string) {
    const item = COSMETIC_CATALOG.find((c) => c.id === itemId);
    if (!item) return;
    if (item.rarity !== "base" && !ownedSet.has(item.id)) {
      setFeedback(`Achete "${item.name}" dans la Boutique (${item.price} Ryoki).`);
      return;
    }
    setFeedback(null);
    if (tab === "transformation") {
      if (slot === "hair") setTransformation((prev) => ({ ...prev, hairStyle: styleKey }));
      if (slot === "aura") setTransformation((prev) => ({ ...prev, auraStyle: styleKey }));
      return;
    }
    if (slot === "hair") setAppearance((a) => ({ ...a, hairStyle: styleKey }));
    else if (slot === "mask") setAppearance((a) => ({ ...a, maskStyle: styleKey }));
    else if (slot === "top") setAppearance((a) => ({ ...a, topStyle: styleKey }));
    else if (slot === "bottom") setAppearance((a) => ({ ...a, bottomStyle: styleKey }));
    else if (slot === "boots") setAppearance((a) => ({ ...a, bootsStyle: styleKey }));
    else if (slot === "gloves") setAppearance((a) => ({ ...a, glovesStyle: styleKey }));
    else if (slot === "aura") setAppearance((a) => ({ ...a, auraStyle: styleKey }));
    else if (slot === "ki_color") setAppearance((a) => ({ ...a, kiBlastColor: styleKey }));
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      await onSave(appearance, transformation);
      setFeedback("Personnage sauvegarde !");
    } catch {
      setFeedback("Erreur lors de la sauvegarde.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ra-wotu-studio rounded-xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ra-gold-text text-xl font-black uppercase sm:text-2xl">
            {t("creatorTitle")}
          </h2>
          <p className="text-xs text-sky-200">
            {t("creatorSubtitle")}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("base");
              setPreviewTransformed(false);
            }}
            className={`ra-btn-pill px-4 py-1.5 text-xs ${
              tab === "base" ? "ra-btn-green" : "ra-btn-silver"
            }`}
          >
            {t("creatorBase")}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("transformation");
              setPreviewTransformed(true);
              setSlot("hair");
            }}
            className={`ra-btn-pill flex items-center gap-1 px-4 py-1.5 text-xs ${
              tab === "transformation" ? "ra-btn-gold" : "ra-btn-silver"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t("creatorTransform")}
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[200px_1fr_220px]">
        {/* Left: Palette */}
        <div className="rounded-lg border-2 border-sky-400/50 bg-slate-950/60 p-3">
          <div className="mb-2 text-[11px] font-bold uppercase text-sky-300">
            {`${t("creatorPalette")} (${slot})`}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {COLOR_PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={t("creatorColorAria", { hex })}
                onClick={() => applyColor(hex)}
                className="h-7 w-full rounded border-2 border-white/40 transition hover:scale-105"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          <div className="mt-4 mb-2 text-[11px] font-bold uppercase text-sky-300">
            {t("creatorSkinIris")}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {SKIN_PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={t("creatorSkinAria", { hex })}
                onClick={() => setAppearance((a) => ({ ...a, skinColor: hex }))}
                className="h-6 rounded border border-white/40"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <div className="mt-2 grid grid-cols-5 gap-1">
            {["#0f172a", "#14b8a6", "#ef4444", "#facc15", "#a855f7"].map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={t("creatorIrisAria", { hex })}
                onClick={() =>
                  tab === "transformation"
                    ? setTransformation((prev) => ({ ...prev, irisColor: hex }))
                    : setAppearance((a) => ({ ...a, irisColor: hex }))
                }
                className="h-5 rounded-full border border-white/60"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* Center: Live Preview */}
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-white/60 bg-slate-950/50 p-4">
          <canvas
            ref={canvasRef}
            width={240}
            height={250}
            className="ra-pixel-canvas rounded border-2 border-sky-400"
          />
          <div className="mt-3 flex w-full max-w-xs flex-col gap-2">
            {tab === "base" ? (
              <input
                type="text"
                maxLength={22}
                value={appearance.fighterName}
                onChange={(e) => setAppearance((a) => ({ ...a, fighterName: e.target.value }))}
                placeholder={t("creatorNamePlaceholder")}
                className="w-full rounded border-2 border-sky-400 bg-slate-900 px-3 py-1.5 text-center text-sm font-bold text-white"
              />
            ) : (
              <>
                <input
                  type="text"
                  maxLength={26}
                  value={transformation.name}
                  onChange={(e) => setTransformation((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder={t("creatorTxPlaceholder")}
                  className="w-full rounded border-2 border-amber-400 bg-slate-900 px-3 py-1.5 text-center text-sm font-bold text-amber-200"
                />
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="flex flex-col text-sky-200">
                    {t("creatorPower")} {transformation.powerMultiplier}
                    <input
                      type="range"
                      min={1.15}
                      max={1.8}
                      step={0.05}
                      value={transformation.powerMultiplier}
                      onChange={(e) =>
                        setTransformation((prev) => ({
                          ...prev,
                          powerMultiplier: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="flex flex-col text-sky-200">
                    {t("creatorSpeed")} {transformation.speedMultiplier}
                    <input
                      type="range"
                      min={1.05}
                      max={1.4}
                      step={0.05}
                      value={transformation.speedMultiplier}
                      onChange={(e) =>
                        setTransformation((prev) => ({
                          ...prev,
                          speedMultiplier: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => setPreviewTransformed((v) => !v)}
              className="rounded border border-amber-400/70 bg-amber-500/20 px-3 py-1 text-[11px] font-bold uppercase text-amber-200"
            >
              {previewTransformed ? t("creatorPreviewTx") : t("creatorPreviewBase")}
            </button>
          </div>
        </div>

        {/* Right: Category selectors */}
        <div className="flex flex-col gap-2">
          {(tab === "transformation"
            ? SLOT_BUTTONS.filter((s) => s.slot === "hair" || s.slot === "aura")
            : SLOT_BUTTONS
          ).map((btn) => (
            <button
              key={btn.slot}
              type="button"
              onClick={() => setSlot(btn.slot)}
              className={`ra-btn-pill px-3 py-2 text-xs ${
                slot === btn.slot ? "ra-btn-green" : "ra-btn-silver"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom strip: styles */}
      <div className="mt-4 rounded-lg border-2 border-sky-400/50 bg-slate-950/70 p-3">
        <div className="mb-2 text-[11px] font-bold uppercase text-sky-300">
          {`${t("creatorModels")} (${slotItems.length})`}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {slotItems.map((item) => {
            const owned = item.rarity === "base" || ownedSet.has(item.id);
            const active = activeStyleForSlot() === item.styleKey;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectItem(item.id, item.styleKey)}
                className={`relative flex min-w-[120px] flex-col items-center rounded-lg border-2 p-2 text-center transition ${
                  active
                    ? "border-lime-400 bg-lime-950/60"
                    : owned
                      ? "border-sky-400/60 bg-slate-900 hover:border-white"
                      : "border-slate-700 bg-slate-950/80 opacity-65"
                }`}
              >
                <div
                  className="mb-1.5 h-7 w-7 rounded border border-white/60"
                  style={{ backgroundColor: item.previewColor }}
                />
                <div className="text-[11px] font-bold leading-tight text-white">{item.name}</div>
                <div
                  className="mt-0.5 text-[10px] font-bold uppercase"
                  style={{ color: RARITY_COLORS[item.rarity] }}
                >
                  {RARITY_LABELS[item.rarity]}
                  {!owned ? ` (${item.price})` : ""}
                </div>
                {active && (
                  <span className="mt-1 inline-flex items-center gap-0.5 rounded bg-lime-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                    <Check className="h-2.5 w-2.5" /> {t("inUse")}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="mt-3 rounded border border-amber-400/60 bg-amber-950/60 px-3 py-1.5 text-center text-xs font-bold text-amber-200">
          {feedback}
        </div>
      )}

      <div className="mt-4 flex items-center justify-end gap-3">
        <button type="button" onClick={onClose} className="ra-btn-pill ra-btn-silver px-5 py-2 text-xs">
          {t("back")}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="ra-btn-pill ra-btn-green px-6 py-2 text-xs disabled:opacity-60"
        >
          {saving ? t("saving") : t("save")}
        </button>
      </div>
    </div>
  );
}
