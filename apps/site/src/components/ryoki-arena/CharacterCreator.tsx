// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Dices,
  Download,
  Flame,
  FlipHorizontal2,
  Palette,
  Play,
  RotateCcw,
  Save,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  User,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  BODY_STYLE_OPTIONS,
  FACE_STYLE_FRAMES,
  HUB_BG_URL,
  RIVAL_PORTRAITS,
  STANCE_STYLE_OPTIONS,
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
  renderFighterCardDataUrl,
  subscribeAssetLoad,
} from "@/lib/ryoki-arena/pixel-renderer";
import {
  BANNER_STYLE_OPTIONS,
  DASH_TRAIL_OPTIONS,
  EMOTE_OPTIONS,
  VOICE_TONE_OPTIONS,
  computeRankedTier,
} from "@/lib/ryoki-arena/systems-v10";
import type {
  AppearanceConfig,
  AssistId,
  BannerStyle,
  CosmeticSlot,
  DashTrailStyle,
  EmoteId,
  FighterAnimState,
  MovesetLoadout,
  RyokiProfile,
  SpecialTechId,
  TransformationConfig,
  UltimateTechId,
  VoiceTone,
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

type StudioTab = "body" | "clothes" | "transform" | "loadout";

export function CharacterCreator({
  profile,
  onSave,
  onTestInDojo,
  onOpenShop,
  onClose,
}: CharacterCreatorProps) {
  const t = useTranslations("ryokiArena");

  const slotGroups: Array<{
    groupLabel: string;
    slots: Array<{ slot: CosmeticSlot; label: string }>;
  }> = useMemo(
    () => [
      {
        groupLabel: t("creatorGroupHead"),
        slots: [
          { slot: "hair", label: t("slotHair") },
          { slot: "hat", label: t("slotHat") },
          { slot: "head", label: t("slotHead") },
          { slot: "mask", label: t("slotMask") },
        ],
      },
      {
        groupLabel: t("creatorGroupOutfit"),
        slots: [
          { slot: "top", label: t("slotTop") },
          { slot: "overtop", label: t("slotOvertop") },
          { slot: "overall", label: t("slotOverall") },
          { slot: "design", label: t("slotDesign") },
          { slot: "belt", label: t("slotBelt") },
          { slot: "bottom", label: t("slotBottom") },
          { slot: "boots", label: t("slotBoots") },
          { slot: "gloves", label: t("slotGloves") },
        ],
      },
      {
        groupLabel: t("creatorGroupEffects"),
        slots: [
          { slot: "back", label: t("slotBack") },
          { slot: "aura", label: t("slotAura") },
          { slot: "ki_color", label: t("slotKi") },
        ],
      },
    ],
    [t],
  );

  const previewPoses: Array<{ state: FighterAnimState; label: string }> = useMemo(
    () => [
      { state: "idle", label: t("poseIdle") },
      { state: "run", label: t("poseRun") },
      { state: "light", label: t("poseLight") },
      { state: "medium", label: t("poseMedium") },
      { state: "heavy", label: t("poseHeavy") },
      { state: "special", label: t("poseSpecial") },
      { state: "charge", label: t("poseCharge") },
    ],
    [t],
  );

  const [studioTab, setStudioTab] = useState<StudioTab>("clothes");
  const [slot, setSlot] = useState<CosmeticSlot>("hair");
  const [txSlot, setTxSlot] = useState<"hair" | "aura">("hair");
  const [previewTransformed, setPreviewTransformed] = useState(false);
  const [previewPose, setPreviewPose] = useState<FighterAnimState>("idle");
  const [previewFacing, setPreviewFacing] = useState<1 | -1>(1);
  const [appearance, setAppearance] = useState<AppearanceConfig>(profile.appearance);
  const [transformation, setTransformation] = useState<TransformationConfig>(
    profile.transformation,
  );
  const [clanTag, setClanTag] = useState<string>(profile.clanTag ?? "");
  const [loadout, setLoadout] = useState<MovesetLoadout>(profile.loadout);
  const [savedSlots, setSavedSlots] = useState<
    Array<{
      appearance: AppearanceConfig;
      transformation: TransformationConfig;
      loadout: MovesetLoadout;
    } | null>
  >([null, null, null]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [slotSearch, setSlotSearch] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(profile.v10?.favoriteCosmetics ?? []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const baseSet = useMemo(() => new Set(profile.baseCosmeticIds), [profile.baseCosmeticIds]);
  const ownedSet = useMemo(() => new Set(profile.ownedCosmetics), [profile.ownedCosmetics]);

  const activeSlot: CosmeticSlot = studioTab === "transform" ? txSlot : slot;
  const totalInSlot = useMemo(
    () => COSMETIC_CATALOG.filter((c) => c.slot === activeSlot).length,
    [activeSlot],
  );
  const ownedSlotItems = useMemo(
    () =>
      COSMETIC_CATALOG.filter(
        (c) => c.slot === activeSlot && (baseSet.has(c.id) || ownedSet.has(c.id)),
      ),
    [activeSlot, baseSet, ownedSet],
  );
  const slotItems = useMemo(() => {
    const q = slotSearch.trim().toLowerCase();
    return ownedSlotItems.filter((c) => {
      if (onlyFavorites && !favorites.includes(c.id)) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
    });
  }, [ownedSlotItems, slotSearch, onlyFavorites, favorites]);

  function exportFighterPng() {
    const tier = computeRankedTier(profile.v10?.eloRating ?? 1000);
    const banner =
      BANNER_STYLE_OPTIONS.find((b) => b.id === appearance.bannerStyle) ?? BANNER_STYLE_OPTIONS[0]!;
    const url = renderFighterCardDataUrl({
      username: appearance.fighterName || profile.username,
      clanTag,
      title: profile.equippedTitle || profile.stats.evolutionTitle,
      level: profile.level,
      prestige: profile.v10?.prestigeLevel ?? 0,
      elo: profile.v10?.eloRating ?? 1000,
      tierLabel: tier.label,
      tierColor: tier.color,
      pvpWins: profile.pvpWins,
      brKills: profile.brKills,
      bannerGradient: ["#0f172a", "#1e293b"],
      bannerBorder: banner.border,
      appearance,
      transformation,
      weapon: profile.equippedWeapon,
    });
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `dragon-pixel-${(appearance.fighterName || "fighter").toLowerCase()}.png`;
    a.click();
    setFeedback(t("v10CardExported"));
  }

  function toggleFav(itemId: string) {
    const next = favorites.includes(itemId)
      ? favorites.filter((x) => x !== itemId)
      : [...favorites, itemId];
    setFavorites(next);
    void fetch("/api/ryoki-arena/v10", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_favorite", itemId }),
    }).catch(() => undefined);
  }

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
          const elapsed = (now - start) / 1000;
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          if (bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "rgba(2, 6, 23, 0.48)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          } else {
            const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
            grad.addColorStop(0, "#0f172a");
            grad.addColorStop(1, "#020617");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          // Floor pedestal glow
          const ped = ctx.createRadialGradient(
            canvas.width / 2,
            canvas.height - 32,
            10,
            canvas.width / 2,
            canvas.height - 32,
            96,
          );
          ped.addColorStop(
            0,
            previewTransformed ? `${transformation.auraColor}55` : `${appearance.auraColor}44`,
          );
          ped.addColorStop(1, "rgba(2, 6, 23, 0)");
          ctx.fillStyle = ped;
          ctx.fillRect(0, canvas.height - 96, canvas.width, 96);

          drawPixelFighter(ctx, {
            x: canvas.width / 2,
            y: canvas.height - 34,
            facing: previewFacing,
            state: previewTransformed && previewPose === "idle" ? "charge" : previewPose,
            time: elapsed,
            scale: 3.35,
            appearance,
            transformation,
            transformed: previewTransformed,
            charging: previewTransformed || previewPose === "charge",
            weapon: profile.equippedWeapon,
            auraIntensity: previewTransformed ? 0.95 : 0.38,
            comboStep: Math.floor(elapsed * 2.5) % 3,
            attackProgress: (elapsed * 2.2) % 1,
          });
        }
      }
      raf = requestAnimationFrame(render);
    };
    const unsub = subscribeAssetLoad(() => undefined);
    raf = requestAnimationFrame(render);
    return () => {
      unsub();
      cancelAnimationFrame(raf);
    };
  }, [
    appearance,
    transformation,
    previewTransformed,
    previewPose,
    previewFacing,
    profile.equippedWeapon,
  ]);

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
    setAppearance({ ...DEFAULT_APPEARANCE, ...data.appearance });
    setTransformation(data.transformation);
    if (data.loadout) setLoadout(data.loadout);
    setFeedback(t("creatorPresetSlot", { n: idx + 1 }));
  }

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
      stanceStyle: pick([0, 1, 2, 3] as const),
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
    if (studioTab === "transform") {
      return txSlot === "aura" ? transformation.auraColor : transformation.hairColor;
    }
    switch (slot) {
      case "hair":
        return appearance.hairColor;
      case "hat":
        return appearance.hatColor;
      case "head":
        return appearance.headColor;
      case "mask":
        return appearance.maskColor;
      case "top":
        return appearance.topColor;
      case "overtop":
        return appearance.overtopColor;
      case "overall":
        return appearance.overallColor;
      case "design":
        return appearance.designColor;
      case "belt":
        return appearance.beltColor;
      case "bottom":
        return appearance.bottomColor;
      case "boots":
        return appearance.bootsColor;
      case "gloves":
        return appearance.glovesColor;
      case "back":
        return appearance.backColor;
      case "aura":
        return appearance.auraColor;
      default:
        return appearance.kiBlastColor;
    }
  }

  function applyColor(hex: string) {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
    if (studioTab === "transform") {
      if (txSlot === "aura") setTransformation((prev) => ({ ...prev, auraColor: hex }));
      else setTransformation((prev) => ({ ...prev, hairColor: hex }));
      return;
    }
    switch (slot) {
      case "hair":
        setAppearance((a) => ({ ...a, hairColor: hex }));
        break;
      case "hat":
        setAppearance((a) => ({ ...a, hatColor: hex }));
        break;
      case "head":
        setAppearance((a) => ({ ...a, headColor: hex }));
        break;
      case "mask":
        setAppearance((a) => ({ ...a, maskColor: hex }));
        break;
      case "top":
        setAppearance((a) => ({ ...a, topColor: hex }));
        break;
      case "overtop":
        setAppearance((a) => ({ ...a, overtopColor: hex }));
        break;
      case "overall":
        setAppearance((a) => ({ ...a, overallColor: hex }));
        break;
      case "design":
        setAppearance((a) => ({ ...a, designColor: hex }));
        break;
      case "belt":
        setAppearance((a) => ({ ...a, beltColor: hex }));
        break;
      case "bottom":
        setAppearance((a) => ({ ...a, bottomColor: hex }));
        break;
      case "boots":
        setAppearance((a) => ({ ...a, bootsColor: hex }));
        break;
      case "gloves":
        setAppearance((a) => ({ ...a, glovesColor: hex }));
        break;
      case "back":
        setAppearance((a) => ({ ...a, backColor: hex }));
        break;
      case "aura":
        setAppearance((a) => ({ ...a, auraColor: hex }));
        break;
      case "ki_color":
        setAppearance((a) => ({ ...a, kiBlastColor: hex }));
        break;
    }
  }

  function activeStyleForSlot(): string {
    if (studioTab === "transform") {
      return txSlot === "aura" ? transformation.auraStyle : transformation.hairStyle;
    }
    switch (slot) {
      case "hair":
        return appearance.hairStyle;
      case "hat":
        return appearance.hatStyle;
      case "head":
        return appearance.headStyle;
      case "mask":
        return appearance.maskStyle;
      case "top":
        return appearance.topStyle;
      case "overtop":
        return appearance.overtopStyle;
      case "overall":
        return appearance.overallStyle;
      case "design":
        return appearance.designStyle;
      case "belt":
        return appearance.beltStyle;
      case "bottom":
        return appearance.bottomStyle;
      case "boots":
        return appearance.bootsStyle;
      case "gloves":
        return appearance.glovesStyle;
      case "back":
        return appearance.backStyle;
      case "aura":
        return appearance.auraStyle;
      default:
        return appearance.kiBlastColor;
    }
  }

  function selectItem(itemId: string, styleKey: string) {
    const item = COSMETIC_CATALOG.find((c) => c.id === itemId);
    if (!item || (!baseSet.has(item.id) && !ownedSet.has(item.id))) return;
    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
    setFeedback(null);
    if (studioTab === "transform") {
      if (txSlot === "hair") setTransformation((prev) => ({ ...prev, hairStyle: styleKey }));
      if (txSlot === "aura") setTransformation((prev) => ({ ...prev, auraStyle: styleKey }));
      return;
    }
    switch (slot) {
      case "hair":
        setAppearance((a) => ({ ...a, hairStyle: styleKey }));
        break;
      case "hat":
        setAppearance((a) => ({ ...a, hatStyle: styleKey }));
        break;
      case "head":
        setAppearance((a) => ({ ...a, headStyle: styleKey }));
        break;
      case "mask":
        setAppearance((a) => ({ ...a, maskStyle: styleKey }));
        break;
      case "top":
        setAppearance((a) => ({ ...a, topStyle: styleKey }));
        break;
      case "overtop":
        setAppearance((a) => ({ ...a, overtopStyle: styleKey }));
        break;
      case "overall":
        setAppearance((a) => ({ ...a, overallStyle: styleKey }));
        break;
      case "design":
        setAppearance((a) => ({ ...a, designStyle: styleKey }));
        break;
      case "belt":
        setAppearance((a) => ({ ...a, beltStyle: styleKey }));
        break;
      case "bottom":
        setAppearance((a) => ({ ...a, bottomStyle: styleKey }));
        break;
      case "boots":
        setAppearance((a) => ({ ...a, bootsStyle: styleKey }));
        break;
      case "gloves":
        setAppearance((a) => ({ ...a, glovesStyle: styleKey }));
        break;
      case "back":
        setAppearance((a) => ({ ...a, backStyle: styleKey }));
        break;
      case "aura":
        setAppearance((a) => ({ ...a, auraStyle: styleKey }));
        break;
      case "ki_color":
        setAppearance((a) => ({ ...a, kiBlastColor: styleKey }));
        break;
    }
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
    <div className="rounded-2xl border-2 border-amber-400/75 bg-slate-950/95 p-4 shadow-2xl sm:p-6">
      {/* Studio Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="ra-gold-text text-xl font-black uppercase tracking-wide sm:text-2xl">
            {t("creatorTitle")}
          </h2>
          <p className="text-xs text-slate-300">{t("creatorSubtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportFighterPng}
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/60 bg-purple-950/60 px-3 py-1.5 text-xs font-black uppercase text-purple-200 hover:bg-purple-900"
          >
            <Download className="h-4 w-4" /> {t("v10ExportCardPng")}
          </button>
          <button
            type="button"
            onClick={randomizeBaseSkin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/60 bg-sky-950/60 px-3 py-1.5 text-xs font-black uppercase text-sky-200 hover:bg-sky-900"
          >
            <Dices className="h-4 w-4" /> {t("creatorRandomize")}
          </button>
          <button
            type="button"
            onClick={resetBaseSkin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-black uppercase text-slate-200 hover:border-amber-400"
          >
            <RotateCcw className="h-4 w-4" /> {t("creatorResetBase")}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="ra-btn-pill ra-btn-green inline-flex items-center gap-1.5 px-5 py-1.5 text-xs disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> {saving ? "..." : t("save")}
          </button>
        </div>
      </div>

      {/* Main 2-Column Ergonomic Layout: Sticky Live Preview Stage + Clean 4-Tab Editor */}
      <div className="grid gap-5 lg:grid-cols-[310px_1fr]">
        {/* Left: Giant Interactive Fighter Showcase */}
        <div className="flex flex-col rounded-2xl border-2 border-slate-800 bg-gradient-to-b from-slate-900/95 to-slate-950 p-4 lg:sticky lg:top-4 lg:self-start">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-black uppercase text-amber-300">
              {clanTag ? `[${clanTag}] ${appearance.fighterName}` : appearance.fighterName}
            </span>
            <button
              type="button"
              onClick={() => setPreviewFacing((f) => (f === 1 ? -1 : 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:border-sky-400"
            >
              <FlipHorizontal2 className="h-3 w-3" /> {t("shopFlipPreview")}
            </button>
          </div>

          <canvas
            ref={canvasRef}
            width={264}
            height={286}
            className="ra-pixel-canvas w-full rounded-xl border-2 border-amber-400/70 shadow-lg"
          />

          {/* Animation & Attack Frame Tester */}
          <div className="mt-3">
            <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
              {t("creatorPoseTestLabel")}
            </div>
            <div className="flex flex-wrap gap-1">
              {previewPoses.map((p) => (
                <button
                  key={p.state}
                  type="button"
                  onClick={() => {
                    setPreviewPose(p.state);
                  }}
                  className={`rounded-md border px-2 py-1 text-[10px] font-black uppercase transition ${
                    previewPose === p.state
                      ? "border-amber-300 bg-amber-400 text-slate-950"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-400"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPreviewTransformed((v) => !v);
              dragonPixelAudio.playSfx("transform", { volume: 0.45 });
            }}
            className={`ra-btn-pill mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs ${
              previewTransformed ? "ra-btn-gold" : "ra-btn-violet"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            {previewTransformed ? t("creatorPreviewTx") : t("creatorPreviewBase")}
          </button>

          {feedback && (
            <div className="mt-3 rounded-lg border border-emerald-400/70 bg-emerald-950/60 px-3 py-1.5 text-center text-xs font-bold text-emerald-200">
              {feedback}
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="ra-btn-pill ra-btn-gold flex w-full items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" /> {t("creatorSaveTestDojo")}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ra-btn-pill ra-btn-silver w-full py-2 text-xs"
            >
              {t("back")}
            </button>
          </div>
        </div>

        {/* Right: Clean 4-Step Studio Tabs */}
        <div className="flex flex-col space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                { id: "body", label: t("creatorTabBody"), icon: <User className="h-4 w-4" /> },
                { id: "clothes", label: t("creatorTabClothes"), icon: <Shirt className="h-4 w-4" /> },
                {
                  id: "transform",
                  label: t("creatorTabTransform"),
                  icon: <Sparkles className="h-4 w-4" />,
                },
                { id: "loadout", label: t("creatorTabLoadout"), icon: <Flame className="h-4 w-4" /> },
              ] as const
            ).map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => {
                  dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
                  setStudioTab(tb.id);
                  setSlotSearch("");
                  setPreviewTransformed(tb.id === "transform");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2.5 text-xs font-black uppercase transition ${
                  studioTab === tb.id
                    ? "border-amber-300 bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 shadow-lg"
                    : "border-slate-800 bg-slate-900/90 text-slate-200 hover:border-sky-400"
                }`}
              >
                {tb.icon}
                <span>{tb.label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: BODY PHYSIQUE, STANCE, FACE, SKIN & EYES */}
          {studioTab === "body" && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
              {/* Name & Clan Tag */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[11px] font-black uppercase text-sky-300">
                    {t("creatorNameLabel")}
                  </span>
                  <input
                    type="text"
                    maxLength={22}
                    value={appearance.fighterName}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, fighterName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-amber-400"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-black uppercase text-sky-300">
                    {t("creatorClanLabel")}
                  </span>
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
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-black uppercase text-amber-300 outline-none focus:border-amber-400"
                  />
                </label>
              </div>

              {/* 3 Real Body Physiques */}
              <div>
                <div className="mb-2 text-[11px] font-black uppercase text-amber-300">
                  {t("creatorBodyLabel")}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {BODY_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
                        setAppearance((a) => ({ ...a, bodyStyle: opt.id }));
                      }}
                      className={`rounded-xl border-2 p-3 text-left transition ${
                        appearance.bodyStyle === opt.id
                          ? "border-amber-400 bg-amber-950/45 shadow-md"
                          : "border-slate-800 bg-slate-950/80 hover:border-sky-400"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase text-white">{opt.label}</span>
                        {appearance.bodyStyle === opt.id && (
                          <Check className="h-4 w-4 text-amber-300" />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Real Standing Stances */}
              <div>
                <div className="mb-2 text-[11px] font-black uppercase text-sky-300">
                  {t("creatorStanceLabel")}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {STANCE_STYLE_OPTIONS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
                        setPreviewPose("idle");
                        setAppearance((a) => ({ ...a, stanceStyle: st.id }));
                      }}
                      className={`rounded-lg border-2 px-3 py-2 text-xs font-black uppercase transition ${
                        (appearance.stanceStyle ?? 0) === st.id
                          ? "border-lime-400 bg-lime-950/45 text-lime-200"
                          : "border-slate-800 bg-slate-950/80 text-slate-300 hover:border-sky-400"
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 34 Faces */}
              <div>
                <div className="mb-2 text-[11px] font-black uppercase text-sky-300">
                  {t("creatorFaceLabel")}
                </div>
                <div className="grid max-h-36 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-6">
                  {FACE_STYLE_FRAMES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                        setAppearance((a) => ({ ...a, faceStyle: f.id }));
                      }}
                      className={`truncate rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${
                        appearance.faceStyle === f.id
                          ? "border-amber-300 bg-amber-400 text-slate-950"
                          : "border-slate-800 bg-slate-950 text-slate-300 hover:border-sky-400"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skin Tone (24 swatches + custom picker) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-black uppercase text-sky-300">
                  <span>{t("creatorSkinLabel")}</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-amber-300">
                    <Palette className="h-3.5 w-3.5" />
                    <span>{t("creatorCustomColor")}</span>
                    <input
                      type="color"
                      value={appearance.skinColor}
                      onChange={(e) => setAppearance((a) => ({ ...a, skinColor: e.target.value }))}
                      className="h-5 w-7 cursor-pointer rounded border border-white/60 bg-transparent p-0"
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
                      className={`h-7 w-7 rounded-md border-2 transition hover:scale-110 ${
                        appearance.skinColor.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300 ring-2 ring-amber-300/60"
                          : "border-white/40"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Iris Color (48 swatches + custom picker) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-black uppercase text-sky-300">
                  <span>{t("creatorEyesLabel")}</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-amber-300">
                    <Palette className="h-3.5 w-3.5" />
                    <span>{t("creatorCustomColor")}</span>
                    <input
                      type="color"
                      value={appearance.irisColor}
                      onChange={(e) => setAppearance((a) => ({ ...a, irisColor: e.target.value }))}
                      className="h-5 w-7 cursor-pointer rounded border border-white/60 bg-transparent p-0"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorIrisAria", { hex })}
                      onClick={() => setAppearance((a) => ({ ...a, irisColor: hex }))}
                      className={`h-6 w-6 rounded border-2 transition hover:scale-110 ${
                        appearance.irisColor.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300"
                          : "border-white/40"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              {/* V10 Emotes, Voice Tone, Dash Trail, Battle Damage & Profile Banner (#13-#18) */}
              <div className="grid gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-amber-300">
                    {t("v10DashTrailLabel")}
                  </span>
                  <select
                    value={appearance.dashTrail ?? "none"}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, dashTrail: e.target.value as DashTrailStyle }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    {DASH_TRAIL_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] font-black uppercase text-sky-300">
                    {t("v10VoiceToneLabel")}
                  </span>
                  <select
                    value={appearance.voiceTone ?? "normal"}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, voiceTone: e.target.value as VoiceTone }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    {VOICE_TONE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] font-black uppercase text-purple-300">
                    {t("v10BannerStyleLabel")}
                  </span>
                  <select
                    value={appearance.bannerStyle ?? "classic"}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, bannerStyle: e.target.value as BannerStyle }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    {BANNER_STYLE_OPTIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] font-black uppercase text-emerald-300">
                    {t("v10VictoryEmoteLabel")}
                  </span>
                  <select
                    value={appearance.victoryEmote ?? "salute"}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, victoryEmote: e.target.value as EmoteId }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    {EMOTE_OPTIONS.map((em) => (
                      <option key={em.id} value={em.id}>
                        {em.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] font-black uppercase text-orange-300">
                    {t("v10TauntEmoteLabel")}
                  </span>
                  <select
                    value={appearance.tauntEmote ?? "flex"}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, tauntEmote: e.target.value as EmoteId }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    {EMOTE_OPTIONS.map((em) => (
                      <option key={em.id} value={em.id}>
                        {em.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-bold text-rose-200">
                  <input
                    type="checkbox"
                    checked={Boolean(appearance.battleDamageEnabled)}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, battleDamageEnabled: e.target.checked }))
                    }
                  />
                  <span>{t("v10BattleDamageLabel")}</span>
                </label>
              </div>
            </div>
          )}
          {studioTab === "clothes" && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
              {/* Grouped Slot Selector */}
              <div className="space-y-2.5">
                {slotGroups.map((g) => (
                  <div key={g.groupLabel} className="flex flex-wrap items-center gap-1.5">
                    <span className="min-w-[68px] text-[10px] font-black uppercase tracking-wider text-slate-400">
                      {g.groupLabel}
                    </span>
                    {g.slots.map((b) => (
                      <button
                        key={b.slot}
                        type="button"
                        onClick={() => {
                          dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                          setSlot(b.slot);
                          setSlotSearch("");
                        }}
                        className={`rounded-lg border-2 px-2.5 py-1 text-[11px] font-black uppercase transition ${
                          slot === b.slot
                            ? "border-amber-300 bg-amber-400 text-slate-950"
                            : "border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400"
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                ))}
              </div>

              {/* Inline Color Palette for Active Slot */}
              {slot !== "ki_color" && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-black uppercase text-sky-300">
                    <span className="flex items-center gap-1.5">
                      <Palette className="h-3.5 w-3.5 text-amber-300" />
                      {t("creatorTintLabel")}
                    </span>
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
                            ? "scale-110 border-amber-300 ring-2 ring-amber-300/60"
                            : "border-white/50"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Owned Counter + Favorites Toggle + Search + Shop Link */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs">
                <span className="font-bold text-sky-200">
                  {t("creatorOwnedCount", { owned: ownedSlotItems.length, total: totalInSlot })}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlyFavorites((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-black uppercase ${
                      onlyFavorites
                        ? "border-amber-300 bg-amber-400 text-slate-950"
                        : "border-slate-700 bg-slate-900 text-amber-200"
                    }`}
                  >
                    <Star className="h-3 w-3" /> {t("v10FavoritesFilter")}
                  </button>
                  {ownedSlotItems.length > 10 && (
                    <label className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1">
                      <Search className="h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={slotSearch}
                        onChange={(e) => setSlotSearch(e.target.value)}
                        placeholder={t("shopSearchPlaceholder")}
                        className="w-32 bg-transparent text-xs text-white outline-none"
                      />
                    </label>
                  )}
                  {ownedSlotItems.length < totalInSlot && (
                    <button
                      type="button"
                      onClick={onOpenShop}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-amber-200 hover:bg-amber-900"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" /> {t("creatorMoreInShop")}
                    </button>
                  )}
                </div>
              </div>

              {/* Owned Items Grid */}
              <div className="grid max-h-[360px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {slotItems.map((item) => {
                  const isBase = baseSet.has(item.id);
                  const active = activeStyleForSlot() === item.styleKey;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item.id, item.styleKey)}
                      className={`flex items-center justify-between rounded-xl border-2 p-2 text-left transition ${
                        active
                          ? "border-lime-400 bg-lime-950/45 shadow"
                          : "border-slate-800 bg-slate-950/90 hover:border-sky-400"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <CosmeticSpritePreview
                          slot={item.slot}
                          styleKey={item.styleKey}
                          primaryColor={
                            active && slot !== "ki_color" ? currentSlotColor() : item.previewColor
                          }
                          secondaryColor={item.secondaryColor}
                          size={48}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-black text-white">{item.name}</div>
                          <div
                            className="text-[10px] font-bold uppercase"
                            style={{
                              color: isBase ? RARITY_COLORS.base : RARITY_COLORS[item.rarity],
                            }}
                          >
                            {isBase ? RARITY_LABELS.base : RARITY_LABELS[item.rarity]}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          role="button"
                          tabIndex={0}
                          aria-label={t("v10FavoritesFilter")}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFav(item.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.stopPropagation();
                              toggleFav(item.id);
                            }
                          }}
                          className={`rounded p-1 ${
                            favorites.includes(item.id) ? "text-amber-300" : "text-slate-600 hover:text-amber-200"
                          }`}
                        >
                          <Star className="h-3.5 w-3.5" />
                        </span>
                        {active && <Check className="h-4 w-4 shrink-0 text-lime-400" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: TRANSFORMATION STUDIO */}
          {studioTab === "transform" && (
            <div className="space-y-4 rounded-2xl border border-purple-500/40 bg-slate-900/80 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[11px] font-black uppercase text-purple-300">
                    {t("creatorTransformName")}
                  </span>
                  <input
                    type="text"
                    maxLength={26}
                    value={transformation.name}
                    onChange={(e) =>
                      setTransformation((tr) => ({ ...tr, name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-purple-400/50 bg-slate-950 px-3 py-2 text-sm font-bold text-white"
                  />
                </label>

                <div className="space-y-2">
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
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTxSlot("hair")}
                  className={`rounded-lg border-2 px-3 py-1.5 text-xs font-black uppercase ${
                    txSlot === "hair"
                      ? "border-amber-300 bg-amber-400 text-slate-950"
                      : "border-slate-700 bg-slate-950 text-slate-200"
                  }`}
                >
                  {t("slotHair")}
                </button>
                <button
                  type="button"
                  onClick={() => setTxSlot("aura")}
                  className={`rounded-lg border-2 px-3 py-1.5 text-xs font-black uppercase ${
                    txSlot === "aura"
                      ? "border-amber-300 bg-amber-400 text-slate-950"
                      : "border-slate-700 bg-slate-950 text-slate-200"
                  }`}
                >
                  {t("slotAura")}
                </button>
              </div>

              {/* Transform Color Picker */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-black uppercase text-purple-200">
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
                      className={`h-6 w-6 rounded border-2 ${
                        currentSlotColor().toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300"
                          : "border-white/50"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid max-h-[280px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {slotItems.map((item) => {
                  const active = activeStyleForSlot() === item.styleKey;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item.id, item.styleKey)}
                      className={`flex items-center justify-between rounded-xl border-2 p-2 text-left transition ${
                        active
                          ? "border-purple-400 bg-purple-950/50"
                          : "border-slate-800 bg-slate-950/90 hover:border-purple-400"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <CosmeticSpritePreview
                          slot={item.slot}
                          styleKey={item.styleKey}
                          primaryColor={active ? currentSlotColor() : item.previewColor}
                          secondaryColor={item.secondaryColor}
                          size={44}
                        />
                        <div className="truncate text-xs font-black text-white">{item.name}</div>
                      </div>
                      {active && <Check className="h-4 w-4 shrink-0 text-purple-300" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: MOVESET LOADOUT & OUTFIT PRESETS */}
          {studioTab === "loadout" && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
              <div className="rounded-xl border border-purple-400/50 bg-purple-950/20 p-4">
                <div className="mb-3 flex items-center gap-1.5 text-xs font-black uppercase text-amber-300">
                  <Flame className="h-4 w-4 text-orange-400" />
                  {t("creatorLoadoutTitle")}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-[11px] font-bold text-sky-300">
                      {t("creatorSpecial1")}
                    </span>
                    <select
                      value={loadout.special1}
                      onChange={(e) =>
                        setLoadout((l) => ({ ...l, special1: e.target.value as SpecialTechId }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                    >
                      {SPECIAL_TECHNIQUES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {`${s.name} (${s.kiCost} ${t("ki")})`}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {SPECIAL_TECHNIQUES.find((s) => s.id === loadout.special1)?.desc}
                    </p>
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-bold text-sky-300">
                      {t("creatorSpecial2")}
                    </span>
                    <select
                      value={loadout.special2}
                      onChange={(e) =>
                        setLoadout((l) => ({ ...l, special2: e.target.value as SpecialTechId }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                    >
                      {SPECIAL_TECHNIQUES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {`${s.name} (${s.kiCost} ${t("ki")})`}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {SPECIAL_TECHNIQUES.find((s) => s.id === loadout.special2)?.desc}
                    </p>
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-bold text-amber-300">
                      {t("creatorUltimate")}
                    </span>
                    <select
                      value={loadout.ultimate}
                      onChange={(e) =>
                        setLoadout((l) => ({ ...l, ultimate: e.target.value as UltimateTechId }))
                      }
                      className="mt-1 w-full rounded-lg border border-amber-400/50 bg-slate-950 px-3 py-2 text-xs font-bold text-amber-200"
                    >
                      {ULTIMATE_TECHNIQUES.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {ULTIMATE_TECHNIQUES.find((u) => u.id === loadout.ultimate)?.desc}
                    </p>
                  </label>

                  <div>
                    <span className="text-[11px] font-bold text-emerald-300">
                      {t("creatorAssistAlly")}
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                      <img
                        src={
                          RIVAL_PORTRAITS[
                            ASSIST_ALLIES.find((a) => a.id === loadout.assistId)?.portraitKey ??
                              "neff"
                          ].icon
                        }
                        alt={loadout.assistId}
                        className="ra-pixel-canvas h-10 w-10 rounded-lg border border-emerald-400/60"
                      />
                      <select
                        value={loadout.assistId}
                        onChange={(e) =>
                          setLoadout((l) => ({ ...l, assistId: e.target.value as AssistId }))
                        }
                        className="flex-1 rounded-lg border border-emerald-400/50 bg-slate-950 px-3 py-2 text-xs font-bold text-emerald-200"
                      >
                        {ASSIST_ALLIES.map((a) => (
                          <option key={a.id} value={a.id}>
                            {`${a.name} — ${a.attackName}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 Saved Outfit Slots */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-4">
                <div className="mb-3 flex items-center gap-1.5 text-xs font-black uppercase text-sky-300">
                  <Bookmark className="h-4 w-4 text-amber-300" />
                  {t("creatorPresetsTitle")}
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[0, 1, 2].map((idx) => {
                    const slotData = savedSlots[idx];
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-800 bg-slate-900 p-3"
                      >
                        <div className="text-xs font-black text-white">
                          {slotData
                            ? slotData.appearance.fighterName
                            : t("creatorPresetSlot", { n: idx + 1 })}
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => saveOutfitSlot(idx)}
                            className="flex-1 rounded-md border border-amber-400/60 bg-amber-950/60 py-1 text-[10px] font-black uppercase text-amber-200 hover:bg-amber-900"
                          >
                            {t("creatorPresetSave")}
                          </button>
                          <button
                            type="button"
                            disabled={!slotData}
                            onClick={() => loadOutfitSlot(idx)}
                            className="flex-1 rounded-md border border-sky-400/60 bg-sky-950/60 py-1 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-900 disabled:opacity-35"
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
      </div>
    </div>
  );
}
