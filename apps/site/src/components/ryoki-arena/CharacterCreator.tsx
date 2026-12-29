// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Check, Dices, Flame, Play, RotateCcw, Search, ShoppingBag, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  BODY_STYLE_OPTIONS,
  FACE_STYLE_FRAMES,
  HUB_BG_URL,
  RIVAL_PORTRAITS,
} from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import {
  ASSIST_ALLIES,
  COLOR_PALETTE,
  COSMETIC_CATALOG,
  DEFAULT_APPEARANCE,
  RARITY_COLORS,
  RARITY_LABELS,
  SKIN_PALETTE,
  SPECIAL_TECHNIQUES,
  ULTIMATE_TECHNIQUES,
} from "@/lib/ryoki-arena/catalog";
import {
  drawPixelFighter,
  preloadDragonPixelAssets,
  subscribeAssetLoad,
} from "@/lib/ryoki-arena/pixel-renderer";
import type {
  AppearanceConfig,
  AssistId,
  CosmeticSlot,
  FighterAnimState,
  MovesetLoadout,
  RyokiProfile,
  SpecialTechId,
  TransformationConfig,
  UltimateTechId,
} from "@/lib/ryoki-arena/types";
import { CosmeticSpritePreview } from "./CosmeticSpritePreview";

interface CharacterCreatorProps {
  profile: RyokiProfile;
  onSave: (
    appearance: AppearanceConfig,
    transformation: TransformationConfig,
    clanTag: string,
    loadout: MovesetLoadout,
  ) => Promise<void>;
  onTestInDojo: () => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export function CharacterCreator({
  profile,
  onSave,
  onTestInDojo,
  onOpenShop,
  onClose,
}: CharacterCreatorProps) {
  const t = useTranslations("ryokiArena");

  const slotButtons: Array<{ slot: CosmeticSlot; label: string }> = useMemo(
    () => [
      { slot: "hair", label: t("slotHair") },
      { slot: "mask", label: t("slotMask") },
      { slot: "top", label: t("slotTop") },
      { slot: "overtop", label: t("slotOvertop") },
      { slot: "belt", label: t("slotBelt") },
      { slot: "bottom", label: t("slotBottom") },
      { slot: "boots", label: t("slotBoots") },
      { slot: "gloves", label: t("slotGloves") },
      { slot: "back", label: t("slotBack") },
      { slot: "aura", label: t("slotAura") },
      { slot: "ki_color", label: t("slotKi") },
    ],
    [t],
  );

  const previewPoses: Array<{ state: FighterAnimState; label: string }> = useMemo(
    () => [
      { state: "idle", label: t("poseIdle") },
      { state: "run", label: t("poseRun") },
      { state: "charge", label: t("poseCharge") },
      { state: "light", label: t("poseLight") },
      { state: "medium", label: t("poseMedium") },
      { state: "special", label: t("poseSpecial") },
    ],
    [t],
  );
  const [tab, setTab] = useState<"base" | "transformation">("base");
  const [slot, setSlot] = useState<CosmeticSlot>("hair");
  const [previewTransformed, setPreviewTransformed] = useState(false);
  const [previewPose, setPreviewPose] = useState<FighterAnimState>("idle");
  const [appearance, setAppearance] = useState<AppearanceConfig>(profile.appearance);
  const [transformation, setTransformation] = useState<TransformationConfig>(
    profile.transformation,
  );
  const [clanTag, setClanTag] = useState<string>(profile.clanTag ?? "");
  const [loadout, setLoadout] = useState<MovesetLoadout>(profile.loadout);
  const [savedSlots, setSavedSlots] = useState<
    Array<{ appearance: AppearanceConfig; transformation: TransformationConfig; loadout: MovesetLoadout } | null>
  >([null, null, null]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [slotSearch, setSlotSearch] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const baseSet = useMemo(() => new Set(profile.baseCosmeticIds), [profile.baseCosmeticIds]);
  const ownedSet = useMemo(() => new Set(profile.ownedCosmetics), [profile.ownedCosmetics]);
  const totalInSlot = useMemo(
    () => COSMETIC_CATALOG.filter((c) => c.slot === slot).length,
    [slot],
  );
  const ownedSlotItems = useMemo(
    () =>
      COSMETIC_CATALOG.filter(
        (c) => c.slot === slot && (baseSet.has(c.id) || ownedSet.has(c.id)),
      ),
    [slot, baseSet, ownedSet],
  );
  const slotItems = useMemo(() => {
    const q = slotSearch.trim().toLowerCase();
    if (!q) return ownedSlotItems;
    return ownedSlotItems.filter(
      (c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q),
    );
  }, [ownedSlotItems, slotSearch]);

  useEffect(() => {
    preloadDragonPixelAssets();
    try {
      const raw = window.localStorage.getItem("dragon_pixel_outfit_slots_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === 3) {
          setSavedSlots(parsed);
        }
      }
    } catch {
      // ignore localStorage read error
    }
  }, []);

  function saveOutfitSlot(idx: number) {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
    const next = [...savedSlots];
    next[idx] = { appearance, transformation, loadout };
    setSavedSlots(next);
    try {
      window.localStorage.setItem("dragon_pixel_outfit_slots_v1", JSON.stringify(next));
    } catch {
      // ignore
    }
    setFeedback(`${t("creatorPresetSlot", { n: idx + 1 })} — ${t("save")}`);
  }

  function loadOutfitSlot(idx: number) {
    const data = savedSlots[idx];
    if (!data) return;
    dragonPixelAudio.playSfx("ui_select", { volume: 0.5 });
    setAppearance(data.appearance);
    setTransformation(data.transformation);
    if (data.loadout) setLoadout(data.loadout);
    setFeedback(t("creatorPresetSlot", { n: idx + 1 }));
  }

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
    const unsub = subscribeAssetLoad(() => {
      // RAF picks up loaded sprites on next frame
    });
    raf = requestAnimationFrame(render);
    return () => {
      unsub();
      cancelAnimationFrame(raf);
    };
  }, [appearance, transformation, previewTransformed, previewPose, profile.equippedWeapon]);

  function randomizeBaseSkin() {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.5 });
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
    const ownedFor = (s: CosmeticSlot) =>
      COSMETIC_CATALOG.filter((c) => c.slot === s && (baseSet.has(c.id) || ownedSet.has(c.id)));
    const hair = pick(ownedFor("hair"));
    const top = pick(ownedFor("top"));
    const overtop = pick(ownedFor("overtop"));
    const belt = pick(ownedFor("belt"));
    const bottom = pick(ownedFor("bottom"));
    const boots = pick(ownedFor("boots"));
    const gloves = pick(ownedFor("gloves"));
    const aura = pick(ownedFor("aura"));
    setAppearance((prev) => ({
      ...prev,
      bodyStyle: pick([0, 1, 2] as const),
      faceStyle: Math.floor(Math.random() * FACE_STYLE_FRAMES.length),
      skinColor: pick(SKIN_PALETTE),
      irisColor: pick(COLOR_PALETTE),
      hairStyle: hair?.styleKey ?? prev.hairStyle,
      hairColor: pick(COLOR_PALETTE),
      topStyle: top?.styleKey ?? prev.topStyle,
      topColor: pick(COLOR_PALETTE),
      overtopStyle: overtop?.styleKey ?? "auto",
      overtopColor: pick(COLOR_PALETTE),
      beltStyle: belt?.styleKey ?? "auto",
      beltColor: pick(COLOR_PALETTE),
      bottomStyle: bottom?.styleKey ?? prev.bottomStyle,
      bottomColor: pick(COLOR_PALETTE),
      bootsStyle: boots?.styleKey ?? prev.bootsStyle,
      bootsColor: pick(COLOR_PALETTE),
      glovesStyle: gloves?.styleKey ?? prev.glovesStyle,
      glovesColor: pick(COLOR_PALETTE),
      auraStyle: aura?.styleKey ?? prev.auraStyle,
      auraColor: pick(COLOR_PALETTE),
    }));
  }

  function resetBaseSkin() {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
    setAppearance((prev) => ({
      ...DEFAULT_APPEARANCE,
      fighterName: prev.fighterName,
    }));
  }

  function currentSlotColor(): string {
    if (tab === "transformation") {
      return slot === "aura" ? transformation.auraColor : transformation.hairColor;
    }
    if (slot === "hair") return appearance.hairColor;
    if (slot === "mask") return appearance.maskColor;
    if (slot === "top") return appearance.topColor;
    if (slot === "overtop") return appearance.overtopColor;
    if (slot === "belt") return appearance.beltColor;
    if (slot === "bottom") return appearance.bottomColor;
    if (slot === "boots") return appearance.bootsColor;
    if (slot === "gloves") return appearance.glovesColor;
    if (slot === "back") return appearance.backColor;
    if (slot === "aura") return appearance.auraColor;
    return appearance.kiBlastColor;
  }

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
    else if (slot === "overtop") setAppearance((a) => ({ ...a, overtopColor: hex }));
    else if (slot === "belt") setAppearance((a) => ({ ...a, beltColor: hex }));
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
    if (slot === "overtop") return appearance.overtopStyle;
    if (slot === "belt") return appearance.beltStyle;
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
    if (!baseSet.has(item.id) && !ownedSet.has(item.id)) {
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
    else if (slot === "overtop") setAppearance((a) => ({ ...a, overtopStyle: styleKey }));
    else if (slot === "belt") setAppearance((a) => ({ ...a, beltStyle: styleKey }));
    else if (slot === "bottom") setAppearance((a) => ({ ...a, bottomStyle: styleKey }));
    else if (slot === "boots") setAppearance((a) => ({ ...a, bootsStyle: styleKey }));
    else if (slot === "gloves") setAppearance((a) => ({ ...a, glovesStyle: styleKey }));
    else if (slot === "back") setAppearance((a) => ({ ...a, backStyle: styleKey }));
    else if (slot === "aura") setAppearance((a) => ({ ...a, auraStyle: styleKey }));
    else if (slot === "ki_color") setAppearance((a) => ({ ...a, kiBlastColor: styleKey }));
  }

  async function handleSave(andTestDojo = false) {
    setSaving(true);
    setFeedback(null);
    try {
      await onSave(appearance, transformation, clanTag, loadout);
      dragonPixelAudio.playSfx("buy", { volume: 0.65 });
      setFeedback(t("save"));
      if (andTestDojo) onTestInDojo();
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
        <div className="flex flex-wrap gap-2">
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

      {/* Free Fully Customizable Base Character Bar (no fixed races) */}
      {tab === "base" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-amber-400/60 bg-slate-950/85 px-3.5 py-2.5">
          <span className="text-[11px] font-black uppercase text-amber-300">
            {t("creatorBaseSkinTitle")}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={randomizeBaseSkin}
              className="inline-flex items-center gap-1 rounded border border-sky-400/60 bg-sky-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-900"
            >
              <Dices className="h-3.5 w-3.5" /> {t("creatorRandomize")}
            </button>
            <button
              type="button"
              onClick={resetBaseSkin}
              className="inline-flex items-center gap-1 rounded border border-slate-600 bg-slate-900 px-2.5 py-1 text-[10px] font-black uppercase text-slate-200 hover:border-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {t("creatorResetBase")}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[270px_1fr]">
        {/* Left: Live real-sprite stage preview + Base skin controls */}
        <div className="flex flex-col items-center rounded-xl border-2 border-sky-400/70 bg-slate-950/85 p-3">
          <canvas
            ref={canvasRef}
            width={224}
            height={256}
            className="ra-pixel-canvas w-full rounded-lg border-2 border-amber-400/70"
          />

          <div className="mt-2.5 flex flex-wrap justify-center gap-1">
            {previewPoses.map((p) => (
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

          {/* Fighter Name + Clan Tag / Transformation Name */}
          <div className="mt-3 w-full space-y-2">
            <div>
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

            {tab === "base" && (
              <div>
                <label className="text-[10px] font-bold uppercase text-sky-300">
                  {t("creatorClanLabel")}
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder={t("creatorClanPlaceholder")}
                  value={clanTag}
                  onChange={(e) =>
                    setClanTag(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9_-]/g, "")
                        .slice(0, 6),
                    )
                  }
                  className="mt-1 w-full rounded border border-sky-400/60 bg-slate-900 px-2.5 py-1.5 text-xs font-black uppercase text-amber-300"
                />
              </div>
            )}
          </div>

          {/* Base Skin: Body Morphology, Face Expression, Skin Tone & Eyes */}
          {tab === "base" && (
            <div className="mt-3 w-full space-y-2.5">
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase text-sky-300">
                  {t("creatorBodyLabel")}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {BODY_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                        setAppearance((a) => ({ ...a, bodyStyle: opt.id }));
                      }}
                      className={`rounded border px-1.5 py-1 text-[10px] font-black uppercase ${
                        appearance.bodyStyle === opt.id
                          ? "border-amber-300 bg-amber-400 text-slate-950"
                          : "border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold uppercase text-sky-300">
                  {t("creatorFaceLabel")}
                </div>
                <div className="grid max-h-28 grid-cols-3 gap-1 overflow-y-auto pr-1">
                  {FACE_STYLE_FRAMES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                        setAppearance((a) => ({ ...a, faceStyle: f.id }));
                      }}
                      className={`truncate rounded border px-1.5 py-1 text-[10px] font-bold ${
                        appearance.faceStyle === f.id
                          ? "border-amber-300 bg-amber-400 text-slate-950"
                          : "border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase text-sky-300">
                  <span>{t("creatorSkinLabel")}</span>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[9px] text-amber-300">
                    <span>{t("creatorCustomColor")}</span>
                    <input
                      type="color"
                      value={appearance.skinColor}
                      onChange={(e) => setAppearance((a) => ({ ...a, skinColor: e.target.value }))}
                      className="h-4 w-5 cursor-pointer rounded border border-white/50 bg-transparent p-0"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SKIN_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorSkinAria", { hex })}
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
                <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase text-sky-300">
                  <span>{t("creatorEyesLabel")}</span>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[9px] text-amber-300">
                    <span>{t("creatorCustomColor")}</span>
                    <input
                      type="color"
                      value={appearance.irisColor}
                      onChange={(e) => setAppearance((a) => ({ ...a, irisColor: e.target.value }))}
                      className="h-4 w-5 cursor-pointer rounded border border-white/50 bg-transparent p-0"
                    />
                  </label>
                </div>
                <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto pr-1">
                  {COLOR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorIrisAria", { hex })}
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

        {/* Right: Slot selector, real sprite items, tint palette, and Moveset Loadout */}
        <div className="flex flex-col justify-between rounded-xl border-2 border-sky-400/50 bg-slate-950/80 p-3.5">
          <div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {slotButtons.filter(
                (b) => tab === "base" || b.slot === "hair" || b.slot === "aura",
              ).map((b) => (
                <button
                  key={b.slot}
                  type="button"
                  onClick={() => {
                    setSlot(b.slot);
                    setSlotSearch("");
                  }}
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

            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-[11px]">
              <span className="font-bold text-sky-200">
                {t("creatorOwnedCount", { owned: ownedSlotItems.length, total: totalInSlot })}
              </span>
              <div className="flex items-center gap-2">
                {ownedSlotItems.length > 12 && (
                  <label className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-0.5">
                    <Search className="h-3 w-3 text-slate-400" />
                    <input
                      type="text"
                      value={slotSearch}
                      onChange={(e) => setSlotSearch(e.target.value)}
                      placeholder={t("shopSearchPlaceholder")}
                      className="w-28 bg-transparent text-[11px] text-white outline-none"
                    />
                  </label>
                )}
                {ownedSlotItems.length < totalInSlot && (
                  <button
                    type="button"
                    onClick={onOpenShop}
                    className="inline-flex items-center gap-1 rounded border border-amber-400/60 bg-amber-950/60 px-2 py-0.5 text-[10px] font-black uppercase text-amber-200 hover:bg-amber-900"
                  >
                    <ShoppingBag className="h-3 w-3" /> {t("creatorMoreInShop")}
                  </button>
                )}
              </div>
            </div>

            {feedback && (
              <div className="mb-3 rounded border border-amber-400/70 bg-amber-950/60 px-3 py-1.5 text-xs font-bold text-amber-200">
                {feedback}
              </div>
            )}

            <div className="grid max-h-[260px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {slotItems.map((item) => {
                const isBase = baseSet.has(item.id);
                const active = activeStyleForSlot() === item.styleKey;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectItem(item.id, item.styleKey)}
                    className={`flex items-center justify-between rounded-lg border-2 p-2 text-left transition ${
                      active
                        ? "border-lime-400 bg-lime-950/40"
                        : "border-slate-700 bg-slate-900/90 hover:border-sky-400"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CosmeticSpritePreview
                        slot={item.slot}
                        styleKey={item.styleKey}
                        primaryColor={item.previewColor}
                        secondaryColor={item.secondaryColor}
                        size={42}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-white">{item.name}</div>
                        <div
                          className="text-[10px] font-bold uppercase"
                          style={{ color: isBase ? RARITY_COLORS.base : RARITY_COLORS[item.rarity] }}
                        >
                          {isBase ? RARITY_LABELS.base : RARITY_LABELS[item.rarity]}
                        </div>
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-lime-400" />}
                  </button>
                );
              })}
            </div>

            {slot !== "ki_color" && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-black uppercase text-sky-300">
                  <span>{t("creatorTintLabel")}</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-amber-300">
                    <span>{t("creatorCustomColor")}</span>
                    <input
                      type="color"
                      value={currentSlotColor()}
                      onChange={(e) => applyColor(e.target.value)}
                      className="h-5 w-7 cursor-pointer rounded border border-white/60 bg-transparent p-0"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorColorAria", { hex })}
                      onClick={() => applyColor(hex)}
                      className={`h-6 w-6 rounded border-2 transition hover:scale-110 ${
                        currentSlotColor().toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300"
                          : "border-white/55"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Moveset Loadout: 2 Specials + 1 Ultimate + Z-Assist Ally */}
            {tab === "base" && (
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-purple-400/50 bg-purple-950/25 p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase text-amber-300">
                    <Flame className="h-3.5 w-3.5 text-orange-400" />
                    {t("creatorLoadoutTitle")}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="block">
                      <span className="text-[10px] font-bold text-sky-300">
                        {t("creatorSpecial1")}
                      </span>
                      <select
                        value={loadout.special1}
                        onChange={(e) =>
                          setLoadout((l) => ({ ...l, special1: e.target.value as SpecialTechId }))
                        }
                        className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                      >
                        {SPECIAL_TECHNIQUES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {`${s.name} (${s.kiCost} ${t("ki")})`}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[10px] text-slate-300">
                        {SPECIAL_TECHNIQUES.find((s) => s.id === loadout.special1)?.desc}
                      </p>
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-bold text-sky-300">
                        {t("creatorSpecial2")}
                      </span>
                      <select
                        value={loadout.special2}
                        onChange={(e) =>
                          setLoadout((l) => ({ ...l, special2: e.target.value as SpecialTechId }))
                        }
                        className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                      >
                        {SPECIAL_TECHNIQUES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {`${s.name} (${s.kiCost} ${t("ki")})`}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[10px] text-slate-300">
                        {SPECIAL_TECHNIQUES.find((s) => s.id === loadout.special2)?.desc}
                      </p>
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-bold text-amber-300">
                        {t("creatorUltimate")}
                      </span>
                      <select
                        value={loadout.ultimate}
                        onChange={(e) =>
                          setLoadout((l) => ({ ...l, ultimate: e.target.value as UltimateTechId }))
                        }
                        className="mt-1 w-full rounded border border-amber-400/60 bg-slate-900 px-2 py-1 text-xs font-bold text-amber-200"
                      >
                        {ULTIMATE_TECHNIQUES.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[10px] text-amber-200/80">
                        {ULTIMATE_TECHNIQUES.find((u) => u.id === loadout.ultimate)?.desc}
                      </p>
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-bold text-emerald-300">
                        {t("creatorAssistLabel")}
                      </span>
                      <div className="mt-1 flex items-center gap-1.5">
                        <img
                          src={RIVAL_PORTRAITS[loadout.assistId ?? "neff"].icon}
                          alt={loadout.assistId ?? "neff"}
                          className="ra-pixel-canvas h-7 w-7 shrink-0 rounded border border-emerald-400 object-cover"
                        />
                        <select
                          value={loadout.assistId ?? "neff"}
                          onChange={(e) =>
                            setLoadout((l) => ({ ...l, assistId: e.target.value as AssistId }))
                          }
                          className="w-full rounded border border-emerald-400/60 bg-slate-900 px-2 py-1 text-xs font-bold text-emerald-200"
                        >
                          {ASSIST_ALLIES.map((a) => (
                            <option key={a.id} value={a.id}>
                              {`${a.name} — ${a.attackName}`}
                            </option>
                          ))}
                        </select>
                      </div>
                      <p className="mt-1 text-[10px] text-emerald-200/80">
                        {ASSIST_ALLIES.find((a) => a.id === (loadout.assistId ?? "neff"))?.desc}
                      </p>
                    </label>
                  </div>
                </div>

                {/* 3 Local Saved Outfit Preset Slots */}
                <div className="rounded-xl border border-sky-400/40 bg-slate-900/80 p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase text-sky-300">
                    <Bookmark className="h-3.5 w-3.5 text-amber-300" />
                    {t("creatorPresetsTitle")}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {[0, 1, 2].map((idx) => {
                      const slotData = savedSlots[idx];
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-black text-white">
                              {t("creatorPresetSlot", { n: idx + 1 })}
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {slotData ? slotData.appearance.fighterName : t("creatorPresetEmpty")}
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => saveOutfitSlot(idx)}
                              className="rounded border border-amber-400/60 bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-900"
                            >
                              {t("creatorPresetSave")}
                            </button>
                            <button
                              type="button"
                              disabled={!slotData}
                              onClick={() => loadOutfitSlot(idx)}
                              className="rounded border border-sky-400/60 bg-sky-950/50 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-900 disabled:opacity-35"
                            >
                              {t("creatorPresetLoad")}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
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
              onClick={() => handleSave(true)}
              className="ra-btn-pill ra-btn-violet flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" /> {t("creatorTestDojo")}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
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
