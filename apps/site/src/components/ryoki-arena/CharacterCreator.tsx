// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { HUB_BG_URL } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import {
  COLOR_PALETTE,
  COSMETIC_CATALOG,
  RARITY_COLORS,
  RARITY_LABELS,
  SKIN_PALETTE,
} from "@/lib/ryoki-arena/catalog";
import { drawPixelFighter, preloadDragonPixelAssets } from "@/lib/ryoki-arena/pixel-renderer";
import type {
  AppearanceConfig,
  CosmeticSlot,
  FighterAnimState,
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
  { slot: "back", label: "Dos / Cape / Ailes" },
  { slot: "aura", label: "Aura" },
  { slot: "ki_color", label: "Couleur Ki" },
];

const PREVIEW_POSES: Array<{ state: FighterAnimState; label: string }> = [
  { state: "idle", label: "Garde" },
  { state: "run", label: "Course" },
  { state: "charge", label: "Charge" },
  { state: "light", label: "Poing" },
  { state: "medium", label: "Pied" },
  { state: "special", label: "Ki" },
];

export function CharacterCreator({ profile, onSave, onClose }: CharacterCreatorProps) {
  const t = useTranslations("ryokiArena");
  const [tab, setTab] = useState<"base" | "transformation">("base");
  const [slot, setSlot] = useState<CosmeticSlot>("hair");
  const [previewTransformed, setPreviewTransformed] = useState(false);
  const [previewPose, setPreviewPose] = useState<FighterAnimState>("idle");
  const [appearance, setAppearance] = useState<AppearanceConfig>(profile.appearance);
  const [transformation, setTransformation] = useState<TransformationConfig>(
    profile.transformation,
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const ownedSet = useMemo(() => new Set(profile.ownedCosmetics), [profile.ownedCosmetics]);
  const slotItems = useMemo(() => COSMETIC_CATALOG.filter((c) => c.slot === slot), [slot]);

  useEffect(() => {
    preloadDragonPixelAssets();
  }, []);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const bgImg = new Image();
    bgImg.src = HUB_BG_URL;

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          if (bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "rgba(8, 12, 26, 0.42)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          } else {
            const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
            grad.addColorStop(0, "#1e3a8a");
            grad.addColorStop(1, "#0f172a");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          drawPixelFighter(ctx, {
            x: canvas.width / 2,
            y: canvas.height - 28,
            facing: 1,
            state: previewTransformed ? "charge" : previewPose,
            time: (now - start) / 1000,
            scale: 3.0,
            appearance,
            transformation,
            transformed: previewTransformed,
            charging: previewTransformed || previewPose === "charge",
            weapon: profile.equippedWeapon,
            auraIntensity: previewTransformed ? 0.95 : 0.35,
          });
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [appearance, transformation, previewTransformed, previewPose, profile.equippedWeapon]);

  function applyColor(hex: string) {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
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
    else if (slot === "back") setAppearance((a) => ({ ...a, backColor: hex }));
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
    if (slot === "back") return appearance.backStyle;
    if (slot === "aura") return appearance.auraStyle;
    return appearance.kiBlastColor;
  }

  function selectItem(itemId: string, styleKey: string) {
    const item = COSMETIC_CATALOG.find((c) => c.id === itemId);
    if (!item) return;
    if (item.rarity !== "base" && !ownedSet.has(item.id)) {
      setFeedback(`${item.name} (${item.price} ${t("ryoki")})`);
      return;
    }
    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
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
    else if (slot === "back") setAppearance((a) => ({ ...a, backStyle: styleKey }));
    else if (slot === "aura") setAppearance((a) => ({ ...a, auraStyle: styleKey }));
    else if (slot === "ki_color") setAppearance((a) => ({ ...a, kiBlastColor: styleKey }));
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      await onSave(appearance, transformation);
      dragonPixelAudio.playSfx("buy", { volume: 0.65 });
      setFeedback(t("save"));
    } catch {
      setFeedback(t("errorGeneric"));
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
          <p className="text-xs text-sky-200">{t("creatorSubtitle")}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("base");
              setPreviewTransformed(false);
            }}
            className={`ra-btn-pill px-4 py-1.5 text-xs ${
              tab === "base" ? "ra-btn-gold" : "ra-btn-silver"
            }`}
          >
            {t("creatorBaseForm")}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("transformation");
              setSlot("hair");
              setPreviewTransformed(true);
              dragonPixelAudio.playSfx("transform", { volume: 0.55 });
            }}
            className={`ra-btn-pill flex items-center gap-1 px-4 py-1.5 text-xs ${
              tab === "transformation" ? "ra-btn-violet" : "ra-btn-silver"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> {t("creatorTransformForm")}
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        {/* Left: Live real-sprite stage preview */}
        <div className="flex flex-col items-center rounded-xl border-2 border-sky-400/70 bg-slate-950/85 p-3">
          <canvas
            ref={canvasRef}
            width={224}
            height={256}
            className="ra-pixel-canvas w-full rounded-lg border-2 border-amber-400/70"
          />

          <div className="mt-2.5 flex flex-wrap justify-center gap-1">
            {PREVIEW_POSES.map((p) => (
              <button
                key={p.state}
                type="button"
                onClick={() => {
                  setPreviewTransformed(false);
                  setPreviewPose(p.state);
                }}
                className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase ${
                  !previewTransformed && previewPose === p.state
                    ? "border-amber-300 bg-amber-400 text-slate-950"
                    : "border-slate-700 bg-slate-900 text-slate-300"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setPreviewTransformed((v) => !v);
              dragonPixelAudio.playSfx("transform", { volume: 0.45 });
            }}
            className="ra-btn-pill ra-btn-violet mt-2.5 w-full py-1.5 text-[11px]"
          >
            {previewTransformed ? t("creatorPreviewTx") : t("creatorPreviewBase")}
          </button>

          {/* Fighter Name / Transformation Name */}
          <div className="mt-3 w-full">
            <label className="text-[10px] font-bold uppercase text-sky-300">
              {tab === "base" ? t("creatorNameLabel") : t("creatorTransformName")}
            </label>
            <input
              type="text"
              maxLength={tab === "base" ? 22 : 26}
              value={tab === "base" ? appearance.fighterName : transformation.name}
              onChange={(e) => {
                if (tab === "base") {
                  setAppearance((a) => ({ ...a, fighterName: e.target.value }));
                } else {
                  setTransformation((tr) => ({ ...tr, name: e.target.value }));
                }
              }}
              className="mt-1 w-full rounded border border-sky-400/60 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
            />
          </div>

          {/* Skin & Eyes */}
          {tab === "base" && (
            <div className="mt-3 w-full space-y-2">
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase text-sky-300">
                  {t("creatorSkinLabel")}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SKIN_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorSkinAria")}
                      onClick={() => setAppearance((a) => ({ ...a, skinColor: hex }))}
                      className={`h-6 w-6 rounded border-2 ${
                        appearance.skinColor === hex
                          ? "scale-110 border-amber-300"
                          : "border-white/40"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase text-sky-300">
                  {t("creatorEyesLabel")}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PALETTE.slice(0, 10).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorIrisAria")}
                      onClick={() => setAppearance((a) => ({ ...a, irisColor: hex }))}
                      className={`h-5 w-5 rounded border-2 ${
                        appearance.irisColor === hex
                          ? "scale-110 border-amber-300"
                          : "border-white/40"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "transformation" && (
            <div className="mt-3 w-full space-y-2 text-xs text-slate-200">
              <label className="block">
                <span className="text-[10px] font-bold uppercase text-amber-300">
                  {t("creatorPowerVal", { val: transformation.powerMultiplier.toFixed(2) })}
                </span>
                <input
                  type="range"
                  min={1.15}
                  max={1.8}
                  step={0.05}
                  value={transformation.powerMultiplier}
                  onChange={(e) =>
                    setTransformation((tr) => ({
                      ...tr,
                      powerMultiplier: Number(e.target.value),
                    }))
                  }
                  className="w-full"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold uppercase text-sky-300">
                  {t("creatorSpeedVal", { val: transformation.speedMultiplier.toFixed(2) })}
                </span>
                <input
                  type="range"
                  min={1.05}
                  max={1.4}
                  step={0.05}
                  value={transformation.speedMultiplier}
                  onChange={(e) =>
                    setTransformation((tr) => ({
                      ...tr,
                      speedMultiplier: Number(e.target.value),
                    }))
                  }
                  className="w-full"
                />
              </label>
            </div>
          )}
        </div>

        {/* Right: Slot selector, styles, and color palette */}
        <div className="flex flex-col justify-between rounded-xl border-2 border-sky-400/50 bg-slate-950/80 p-3.5">
          <div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {SLOT_BUTTONS.filter(
                (b) => tab === "base" || b.slot === "hair" || b.slot === "aura",
              ).map((b) => (
                <button
                  key={b.slot}
                  type="button"
                  onClick={() => setSlot(b.slot)}
                  className={`rounded-lg border-2 px-2.5 py-1 text-[11px] font-black uppercase ${
                    slot === b.slot
                      ? "border-amber-300 bg-amber-400 text-slate-950"
                      : "border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {feedback && (
              <div className="mb-3 rounded border border-amber-400/70 bg-amber-950/60 px-3 py-1.5 text-xs font-bold text-amber-200">
                {feedback}
              </div>
            )}

            <div className="grid max-h-[260px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {slotItems.map((item) => {
                const owned = item.rarity === "base" || ownedSet.has(item.id);
                const active = activeStyleForSlot() === item.styleKey;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectItem(item.id, item.styleKey)}
                    className={`flex items-center justify-between rounded-lg border-2 p-2.5 text-left transition ${
                      active
                        ? "border-lime-400 bg-lime-950/40"
                        : owned
                          ? "border-slate-700 bg-slate-900/90 hover:border-sky-400"
                          : "border-slate-800 bg-slate-950/80 opacity-65 hover:border-amber-400"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-6 w-6 shrink-0 rounded border border-white/60"
                        style={{
                          background: item.secondaryColor
                            ? `linear-gradient(135deg, ${item.previewColor} 50%, ${item.secondaryColor} 50%)`
                            : item.previewColor,
                        }}
                      />
                      <div>
                        <div className="text-xs font-black text-white">{item.name}</div>
                        <div
                          className="text-[10px] font-bold uppercase"
                          style={{ color: RARITY_COLORS[item.rarity] }}
                        >
                          {owned ? RARITY_LABELS[item.rarity] : `${item.price} ${t("ryoki")}`}
                        </div>
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 text-lime-400" />}
                  </button>
                );
              })}
            </div>

            {slot !== "ki_color" && (
              <div className="mt-4">
                <div className="mb-1.5 text-[11px] font-black uppercase text-sky-300">
                  {t("creatorTintLabel")}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorColorAria")}
                      onClick={() => applyColor(hex)}
                      className="h-7 w-7 rounded border-2 border-white/60 transition hover:scale-110"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="ra-btn-pill ra-btn-silver px-5 py-2 text-xs"
            >
              {t("back")}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="ra-btn-pill ra-btn-green px-6 py-2 text-xs disabled:opacity-50"
            >
              {saving ? t("saving") : t("save")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
