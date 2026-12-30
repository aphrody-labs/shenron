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
  Trash2,
  User,
  X,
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
  auraElementalEffectInfo,
} from "@/lib/ryoki-arena/catalog";
import {
  drawKiBlastSprite,
  drawPixelFighter,
  drawVfxSprite,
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
  OutfitPreset,
  RyokiProfile,
  SpecialTechId,
  TransformationConfig,
  UltimateTechId,
  VoiceTone,
} from "@/lib/ryoki-arena/types";
import { AttackPreviewCanvas, type AttackDemoSelection } from "./AttackPreviewCanvas";
import { CosmeticSpritePreview } from "./CosmeticSpritePreview";
import { FaceSpritePreview } from "./FaceSpritePreview";

interface CharacterCreatorProps {
  profile: RyokiProfile;
  onSave: (
    appearance: AppearanceConfig,
    transformation: TransformationConfig,
    clanTag: string,
    loadout: MovesetLoadout,
  ) => Promise<void>;
  onProfileUpdate?: (next: RyokiProfile) => void;
  onTestInDojo: () => void;
  onOpenShop: () => void;
  onClose: () => void;
}

type StudioTab = "body" | "clothes" | "transform" | "loadout";

export function CharacterCreator({
  profile,
  onSave,
  onProfileUpdate,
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

  const previewPoses: Array<{ state: FighterAnimState; label: string; desc: string }> = useMemo(
    () => [
      { state: "idle", label: t("poseIdle"), desc: t("poseDescIdle") },
      { state: "run", label: t("poseRun"), desc: t("poseDescRun") },
      { state: "light", label: t("poseLight"), desc: t("poseDescLight") },
      { state: "medium", label: t("poseMedium"), desc: t("poseDescMedium") },
      { state: "heavy", label: t("poseHeavy"), desc: t("poseDescHeavy") },
      { state: "special", label: t("poseSpecial"), desc: t("poseDescSpecial") },
      { state: "charge", label: t("poseCharge"), desc: t("poseDescCharge") },
    ],
    [t],
  );

  const [studioTab, setStudioTab] = useState<StudioTab>("clothes");
  const [slot, setSlot] = useState<CosmeticSlot>("hair");
  const [txSlot, setTxSlot] = useState<"hair" | "aura">("hair");
  const [txStageIdx, setTxStageIdx] = useState<0 | 1 | 2>(0);
  const [demoAttack, setDemoAttack] = useState<AttackDemoSelection>(() => ({
    kind: "special",
    id: profile.loadout.special1,
  }));
  const [previewTransformed, setPreviewTransformed] = useState(false);
  const [previewPose, setPreviewPose] = useState<FighterAnimState>("idle");
  const [previewFacing, setPreviewFacing] = useState<1 | -1>(1);
  const [appearance, setAppearance] = useState<AppearanceConfig>(profile.appearance);
  const [transformation, setTransformation] = useState<TransformationConfig>(
    profile.transformation,
  );
  const [extraStages, setExtraStages] = useState<[TransformationConfig, TransformationConfig]>(
    () => {
      const stages = profile.v10?.multiTransformStages ?? [];
      const s2: TransformationConfig = stages[1] ?? {
        ...profile.transformation,
        name: `${profile.transformation.name} II`,
        powerMultiplier: Math.min(1.8, Number((profile.transformation.powerMultiplier + 0.15).toFixed(2))),
        speedMultiplier: Math.min(1.4, Number((profile.transformation.speedMultiplier + 0.05).toFixed(2))),
      };
      const s3: TransformationConfig = stages[2] ?? {
        ...profile.transformation,
        name: `${profile.transformation.name} III`,
        auraColor: "#38bdf8",
        hairColor: "#38bdf8",
        irisColor: "#38bdf8",
        powerMultiplier: 1.8,
        speedMultiplier: 1.35,
      };
      return [s2, s3];
    },
  );
  const [clanTag, setClanTag] = useState<string>(profile.clanTag ?? "");
  const [loadout, setLoadout] = useState<MovesetLoadout>(profile.loadout);
  const [savedSlots, setSavedSlots] = useState<Array<OutfitPreset | null>>(() => {
    const server = profile.v10?.outfitPresets ?? [];
    return Array.from({ length: 6 }, (_, i) => server[i] ?? null);
  });
  const [buildPresets, setBuildPresets] = useState<
    Array<{
      name: string;
      appearance: AppearanceConfig;
      transformation: TransformationConfig;
      loadout: MovesetLoadout;
    } | null>
  >(() => {
    if (typeof window === "undefined") return [null, null, null, null, null];
    try {
      const raw = window.localStorage.getItem("dragon_pixel_build_presets_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return Array.from({ length: 5 }, (_, i) => parsed[i] ?? null);
        }
      }
    } catch {
      // ignore storage errors
    }
    return [null, null, null, null, null];
  });
  const [activePresetIdx, setActivePresetIdx] = useState<number>(0);

  function saveBuildPreset(idx: number) {
    const next = [...buildPresets];
    next[idx] = {
      name: appearance.fighterName || `#${idx + 1}`,
      appearance: { ...appearance },
      transformation: { ...transformation },
      loadout: { ...loadout },
    };
    setBuildPresets(next);
    setActivePresetIdx(idx);
    try {
      window.localStorage.setItem("dragon_pixel_build_presets_v1", JSON.stringify(next));
    } catch {
      // ignore
    }
    dragonPixelAudio.playSfx("ui_select", { volume: 0.55 });
    setFeedback(t("creatorQuickBuildSaved", { slot: idx + 1 }));
  }

  function loadBuildPreset(idx: number) {
    const pr = buildPresets[idx];
    if (!pr) return;
    setAppearance({ ...pr.appearance });
    setTransformation({ ...pr.transformation });
    setLoadout({ ...pr.loadout });
    setActivePresetIdx(idx);
    dragonPixelAudio.playSfx("ui_select", { volume: 0.55 });
    setFeedback(t("creatorQuickBuildLoaded", { slot: idx + 1 }));
  }
  const [saving, setSaving] = useState(false);
  const [savingStages, setSavingStages] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [slotSearch, setSlotSearch] = useState("");
  const [showAllColors, setShowAllColors] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(profile.v10?.favoriteCosmetics ?? []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const visiblePalette = useMemo(
    () => (showAllColors ? COLOR_PALETTE : COLOR_PALETTE.slice(0, 16)),
    [showAllColors],
  );

  const hasUnsavedChanges = useMemo(
    () =>
      JSON.stringify(appearance) !== JSON.stringify(profile.appearance) ||
      JSON.stringify(transformation) !== JSON.stringify(profile.transformation) ||
      clanTag !== (profile.clanTag ?? "") ||
      JSON.stringify(loadout) !== JSON.stringify(profile.loadout),
    [appearance, transformation, clanTag, loadout, profile],
  );

  const equippedWearableCount = useMemo(() => {
    const wearable: CosmeticSlot[] = [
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
    ];
    let n = 0;
    for (const s of wearable) {
      if (s === "hair") {
        if (appearance.hairStyle !== "bald" && appearance.hairStyle !== "none") n += 1;
      } else if (
        (s === "hat" && appearance.hatStyle !== "none") ||
        (s === "head" && appearance.headStyle !== "none") ||
        (s === "mask" && appearance.maskStyle !== "none") ||
        (s === "top" && appearance.topStyle !== "none") ||
        (s === "overtop" && appearance.overtopStyle !== "none") ||
        (s === "overall" && appearance.overallStyle !== "none") ||
        (s === "design" && appearance.designStyle !== "none") ||
        (s === "belt" && appearance.beltStyle !== "none") ||
        (s === "bottom" && appearance.bottomStyle !== "none") ||
        (s === "boots" && appearance.bootsStyle !== "none") ||
        (s === "gloves" && appearance.glovesStyle !== "none") ||
        (s === "back" && appearance.backStyle !== "none")
      ) {
        n += 1;
      }
    }
    return n;
  }, [appearance]);

  const activeTransformation: TransformationConfig =
    txStageIdx === 0 ? transformation : extraStages[txStageIdx - 1]!;

  function updateActiveTransformation(
    updater: (prev: TransformationConfig) => TransformationConfig,
  ) {
    if (txStageIdx === 0) {
      setTransformation(updater);
    } else {
      setExtraStages((prev) => {
        const next: [TransformationConfig, TransformationConfig] = [prev[0], prev[1]];
        next[txStageIdx - 1] = updater(prev[txStageIdx - 1]!);
        return next;
      });
    }
  }

  const baseSet = useMemo(() => new Set(profile.baseCosmeticIds), [profile.baseCosmeticIds]);
  const ownedSet = useMemo(() => new Set(profile.ownedCosmetics), [profile.ownedCosmetics]);

  const activeSlot: CosmeticSlot = studioTab === "transform" ? txSlot : slot;
  const totalInSlot = useMemo(
    () => COSMETIC_CATALOG.filter((c) => c.slot === activeSlot).length,
    [activeSlot],
  );
  const ownedSlotItems = useMemo(() => {
    const raw = COSMETIC_CATALOG.filter(
      (c) => c.slot === activeSlot && (baseSet.has(c.id) || ownedSet.has(c.id)),
    );
    return [...raw].sort((a, b) => {
      const aEmpty = a.styleKey === "none" || a.styleKey === "bald" ? 0 : 1;
      const bEmpty = b.styleKey === "none" || b.styleKey === "bald" ? 0 : 1;
      return aEmpty - bEmpty;
    });
  }, [activeSlot, baseSet, ownedSet]);
  const slotItems = useMemo(() => {
    const q = slotSearch.trim().toLowerCase();
    return ownedSlotItems.filter((c) => {
      if (studioTab === "clothes" && onlyFavorites && !favorites.includes(c.id)) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
    });
  }, [ownedSlotItems, slotSearch, onlyFavorites, favorites, studioTab]);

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
    const server = profile.v10?.outfitPresets ?? [];
    const hasServer = server.some(Boolean);
    if (hasServer) {
      setSavedSlots(Array.from({ length: 6 }, (_, i) => server[i] ?? null));
      return;
    }
    try {
      const raw = window.localStorage.getItem("dragon_pixel_outfit_slots_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedSlots(
            Array.from({ length: 6 }, (_, i) => {
              const legacy = parsed[i];
              if (!legacy?.appearance) return null;
              return {
                slot: i,
                label: String(legacy.appearance.fighterName || `Tenue ${i + 1}`).slice(0, 22),
                appearance: legacy.appearance,
                transformation: legacy.transformation ?? profile.transformation,
                loadout: legacy.loadout ?? profile.loadout,
              } satisfies OutfitPreset;
            }),
          );
        }
      }
    } catch {
      // ignore localStorage read error
    }
  }, [profile.v10?.outfitPresets]);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const bgImg = new Image();
    bgImg.src = HUB_BG_URL;
    const previewingAura =
      (studioTab === "clothes" && slot === "aura") ||
      (studioTab === "transform" && txSlot === "aura");
    const previewingKi = studioTab === "clothes" && slot === "ki_color";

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
            previewTransformed
              ? `${activeTransformation.auraColor}55`
              : `${appearance.auraColor}44`,
          );
          ped.addColorStop(1, "rgba(2, 6, 23, 0)");
          ctx.fillStyle = ped;
          ctx.fillRect(0, canvas.height - 96, canvas.width, 96);

          const atkProg = (elapsed * 2.2) % 1;
          drawPixelFighter(ctx, {
            x: canvas.width / 2,
            y: canvas.height - 34,
            facing: previewFacing,
            state: previewTransformed && previewPose === "idle" ? "charge" : previewPose,
            time: elapsed,
            scale: 3.35,
            appearance,
            transformation: activeTransformation,
            transformed: previewTransformed,
            charging: previewTransformed || previewPose === "charge" || previewingAura,
            weapon: profile.equippedWeapon,
            auraIntensity: previewTransformed || previewingAura ? 0.95 : 0.38,
            showKiOrb: previewingKi,
            comboStep: Math.floor(elapsed * 2.5) % 3,
            attackProgress: atkProg,
          });

          // Live attack VFX overlay when testing Special or Heavy attack poses
          if (previewPose === "special" && atkProg > 0.25) {
            const travel = (atkProg - 0.25) / 0.75;
            const bx = canvas.width / 2 + previewFacing * (42 + travel * 78);
            const by = canvas.height - 104;
            drawKiBlastSprite(
              ctx,
              bx,
              by,
              previewFacing * 680,
              0,
              previewTransformed ? activeTransformation.auraColor : appearance.kiBlastColor,
              15,
              "blast",
              elapsed,
            );
          } else if ((previewPose === "heavy" || previewPose === "medium") && atkProg > 0.42 && atkProg < 0.88) {
            drawVfxSprite(
              ctx,
              previewPose === "heavy" ? "explosion" : "hit",
              canvas.width / 2 + previewFacing * 56,
              canvas.height - 108,
              (atkProg - 0.42) / 0.46,
              previewPose === "heavy" ? 0.65 : 0.85,
              previewFacing,
            );
          }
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
    activeTransformation,
    previewTransformed,
    previewPose,
    previewFacing,
    profile.equippedWeapon,
    studioTab,
    slot,
    txSlot,
  ]);

  async function saveOutfitSlot(idx: number) {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
    const preset: OutfitPreset = {
      slot: idx,
      label: (appearance.fighterName || `Tenue ${idx + 1}`).slice(0, 22),
      appearance,
      transformation,
      loadout,
    };
    const next = [...savedSlots];
    next[idx] = preset;
    setSavedSlots(next);
    try {
      const res = await fetch("/api/ryoki-arena/v10", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_outfit_preset", slot: idx, preset }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; profile?: RyokiProfile };
      if (data.ok && data.profile) onProfileUpdate?.(data.profile);
    } catch {
      // keep optimistic slot in UI
    }
    setFeedback(`${t("creatorPresetSlot", { n: idx + 1 })} — ${t("save")}`);
  }

  async function deleteOutfitSlot(idx: number) {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
    const next = [...savedSlots];
    next[idx] = null;
    setSavedSlots(next);
    try {
      const res = await fetch("/api/ryoki-arena/v10", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_outfit_preset", slot: idx, preset: null }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; profile?: RyokiProfile };
      if (data.ok && data.profile) onProfileUpdate?.(data.profile);
    } catch {
      // ignore
    }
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

  async function saveMultiStages() {
    setSavingStages(true);
    setFeedback(null);
    try {
      const stages: TransformationConfig[] = [transformation, extraStages[0], extraStages[1]];
      const res = await fetch("/api/ryoki-arena/v10", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_multi_transform", stages }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; profile?: RyokiProfile };
      if (!res.ok || !data.ok) throw new Error("save_stages_failed");
      if (data.profile) onProfileUpdate?.(data.profile);
      dragonPixelAudio.playSfx("buy", { volume: 0.55 });
      setFeedback(t("creatorStagesSaved"));
    } catch {
      setFeedback(t("errorGeneric"));
    } finally {
      setSavingStages(false);
    }
  }

  function randomizeBaseSkin() {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.5 });
    const pick = <T,>(arr: readonly T[]): T | undefined =>
      arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : undefined;
    const ownedFor = (s: CosmeticSlot) =>
      COSMETIC_CATALOG.filter((c) => c.slot === s && (baseSet.has(c.id) || ownedSet.has(c.id)));
    const pickPreferReal = (s: CosmeticSlot, optionalChance = 1) => {
      const all = ownedFor(s);
      const nonEmpty = all.filter((c) => c.styleKey !== "none" && c.styleKey !== "bald");
      if (nonEmpty.length > 0 && Math.random() < optionalChance) {
        return pick(nonEmpty)?.styleKey ?? "none";
      }
      return s === "hair" ? "bald" : "none";
    };
    const aura = pick(ownedFor("aura"));
    const ki = pick(ownedFor("ki_color"));
    setAppearance((prev) => ({
      ...prev,
      bodyStyle: pick([0, 1, 2] as const) ?? 0,
      stanceStyle: pick([0, 1, 2, 3] as const) ?? 0,
      faceStyle: Math.floor(Math.random() * FACE_STYLE_FRAMES.length),
      skinColor: pick(SKIN_PALETTE) ?? prev.skinColor,
      irisColor: pick(COLOR_PALETTE) ?? prev.irisColor,
      hairStyle: pickPreferReal("hair", 0.9),
      hairColor: pick(COLOR_PALETTE) ?? prev.hairColor,
      hatStyle: pickPreferReal("hat", 0.2),
      hatColor: pick(COLOR_PALETTE) ?? prev.hatColor,
      headStyle: pickPreferReal("head", 0.2),
      headColor: pick(COLOR_PALETTE) ?? prev.headColor,
      maskStyle: pickPreferReal("mask", 0.2),
      maskColor: pick(COLOR_PALETTE) ?? prev.maskColor,
      topStyle: pickPreferReal("top", 0.9),
      topColor: pick(COLOR_PALETTE) ?? prev.topColor,
      overtopStyle: pickPreferReal("overtop", 0.45),
      overtopColor: pick(COLOR_PALETTE) ?? prev.overtopColor,
      overallStyle: "none",
      overallColor: pick(COLOR_PALETTE) ?? prev.overallColor,
      designStyle: pickPreferReal("design", 0.25),
      designColor: pick(COLOR_PALETTE) ?? prev.designColor,
      beltStyle: pickPreferReal("belt", 0.65),
      beltColor: pick(COLOR_PALETTE) ?? prev.beltColor,
      bottomStyle: pickPreferReal("bottom", 0.95),
      bottomColor: pick(COLOR_PALETTE) ?? prev.bottomColor,
      bootsStyle: pickPreferReal("boots", 0.9),
      bootsColor: pick(COLOR_PALETTE) ?? prev.bootsColor,
      glovesStyle: pickPreferReal("gloves", 0.75),
      glovesColor: pick(COLOR_PALETTE) ?? prev.glovesColor,
      backStyle: pickPreferReal("back", 0.35),
      backColor: pick(COLOR_PALETTE) ?? prev.backColor,
      auraStyle: aura?.styleKey ?? prev.auraStyle,
      auraColor: pick(COLOR_PALETTE) ?? prev.auraColor,
      kiBlastColor: ki?.styleKey ?? prev.kiBlastColor,
    }));
  }

  function isSlotEquipped(s: CosmeticSlot): boolean {
    switch (s) {
      case "hair":
        return appearance.hairStyle !== "bald" && appearance.hairStyle !== "none";
      case "hat":
        return appearance.hatStyle !== "none";
      case "head":
        return appearance.headStyle !== "none";
      case "mask":
        return appearance.maskStyle !== "none";
      case "top":
        return appearance.topStyle !== "none";
      case "overtop":
        return appearance.overtopStyle !== "none";
      case "overall":
        return appearance.overallStyle !== "none";
      case "design":
        return appearance.designStyle !== "none";
      case "belt":
        return appearance.beltStyle !== "none";
      case "bottom":
        return appearance.bottomStyle !== "none";
      case "boots":
        return appearance.bootsStyle !== "none";
      case "gloves":
        return appearance.glovesStyle !== "none";
      case "back":
        return appearance.backStyle !== "none";
      default:
        return false;
    }
  }

  function clearCurrentSlot() {
    if (slot === "aura" || slot === "ki_color") return;
    dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
    const emptyKey = slot === "hair" ? "bald" : "none";
    setAppearance((a) => {
      switch (slot) {
        case "hair":
          return { ...a, hairStyle: emptyKey };
        case "hat":
          return { ...a, hatStyle: emptyKey };
        case "head":
          return { ...a, headStyle: emptyKey };
        case "mask":
          return { ...a, maskStyle: emptyKey };
        case "top":
          return { ...a, topStyle: emptyKey };
        case "overtop":
          return { ...a, overtopStyle: emptyKey };
        case "overall":
          return { ...a, overallStyle: emptyKey };
        case "design":
          return { ...a, designStyle: emptyKey };
        case "belt":
          return { ...a, beltStyle: emptyKey };
        case "bottom":
          return { ...a, bottomStyle: emptyKey };
        case "boots":
          return { ...a, bootsStyle: emptyKey };
        case "gloves":
          return { ...a, glovesStyle: emptyKey };
        case "back":
          return { ...a, backStyle: emptyKey };
        default:
          return a;
      }
    });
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
      return txSlot === "aura" ? activeTransformation.auraColor : activeTransformation.hairColor;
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
      if (txSlot === "aura") updateActiveTransformation((prev) => ({ ...prev, auraColor: hex }));
      else updateActiveTransformation((prev) => ({ ...prev, hairColor: hex }));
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
      return txSlot === "aura" ? activeTransformation.auraStyle : activeTransformation.hairStyle;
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
      if (txSlot === "hair") updateActiveTransformation((prev) => ({ ...prev, hairStyle: styleKey }));
      if (txSlot === "aura") updateActiveTransformation((prev) => ({ ...prev, auraStyle: styleKey }));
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
    <div className="ra-studio-shell rounded-3xl p-4 sm:p-6">
      {/* Studio Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="ra-gold-text text-xl font-black uppercase tracking-wide sm:text-2xl">
              {t("creatorTitle")}
            </h2>
            {hasUnsavedChanges && (
              <span className="animate-pulse rounded-full border border-amber-400/70 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-200">
                {t("creatorUnsavedBadge")}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-300">{t("creatorSubtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportFighterPng}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/50 bg-purple-950/50 px-3 py-1.5 text-xs font-bold uppercase text-purple-200 transition hover:border-purple-300 hover:bg-purple-900/70"
          >
            <Download className="h-3.5 w-3.5" /> {t("v10ExportCardPng")}
          </button>
          <button
            type="button"
            onClick={randomizeBaseSkin}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-950/50 px-3 py-1.5 text-xs font-bold uppercase text-sky-200 transition hover:border-sky-300 hover:bg-sky-900/70"
          >
            <Dices className="h-3.5 w-3.5" /> {t("creatorRandomize")}
          </button>
          <button
            type="button"
            onClick={resetBaseSkin}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-bold uppercase text-slate-200 transition hover:border-amber-400"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {t("creatorResetBase")}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className={`ra-btn-pill ra-btn-green inline-flex items-center gap-1.5 px-5 py-1.5 text-xs disabled:opacity-50 ${
              hasUnsavedChanges ? "ring-2 ring-lime-300/80 ring-offset-2 ring-offset-slate-950" : ""
            }`}
          >
            <Save className="h-4 w-4" /> {saving ? "..." : t("save")}
          </button>
        </div>
      </div>

      {/* Main 2-Column Ergonomic Layout: Sticky Live Preview Stage + Clean 4-Step Editor */}
      <div className="grid gap-5 lg:grid-cols-[316px_1fr]">
        {/* Left: Giant Interactive Fighter Showcase */}
        <div className="ra-tex-panel-blue flex flex-col p-3.5 shadow-xl lg:sticky lg:top-4 lg:self-start">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="truncate text-sm font-black uppercase tracking-wide text-amber-300">
              {clanTag ? `[${clanTag}] ${appearance.fighterName}` : appearance.fighterName}
            </span>
            <button
              type="button"
              onClick={() => setPreviewFacing((f) => (f === 1 ? -1 : 1))}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-slate-200 transition hover:border-sky-400"
            >
              <FlipHorizontal2 className="h-3 w-3" /> {t("shopFlipPreview")}
            </button>
          </div>

          <canvas
            ref={canvasRef}
            width={264}
            height={286}
            className="ra-pixel-canvas w-full rounded-xl border border-amber-400/60 shadow-inner shadow-black/70"
          />

          {/* Compact Fighter Summary Strip */}
          <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[10px]">
            <div className="rounded-lg border border-slate-800 bg-slate-900/85 px-1.5 py-1">
              <div className="font-bold text-slate-300">
                {(BODY_STYLE_OPTIONS[appearance.bodyStyle] ?? BODY_STYLE_OPTIONS[0]!).label}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/85 px-1.5 py-1">
              <div className="font-bold text-sky-300">
                {(STANCE_STYLE_OPTIONS[appearance.stanceStyle ?? 0] ?? STANCE_STYLE_OPTIONS[0]!).label}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/85 px-1.5 py-1">
              <div className="font-black text-lime-300">
                {t("creatorEquippedCount", { count: equippedWearableCount })}
              </div>
            </div>
          </div>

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
            <p className="mt-1.5 rounded-lg border border-slate-800 bg-slate-950/85 px-2.5 py-1.5 text-[10px] leading-snug text-sky-200">
              {previewPoses.find((p) => p.state === previewPose)?.desc}
            </p>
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

          {/* 5-Slot Complete Fighter Build Presets (Appearance + Transformation + Moveset) */}
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/85 p-2">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-black uppercase text-amber-300">
              <span>{t("creatorQuickBuildsTitle")}</span>
              <button
                type="button"
                onClick={() => saveBuildPreset(activePresetIdx)}
                className="rounded border border-emerald-400/60 bg-emerald-950/60 px-2 py-0.5 text-[9px] font-black text-emerald-200 hover:bg-emerald-900"
              >
                {t("creatorQuickBuildSave", { slot: activePresetIdx + 1 })}
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {buildPresets.map((pr, idx) => (
                <button
                  key={`preset-slot-${idx}`}
                  type="button"
                  onClick={() => {
                    setActivePresetIdx(idx);
                    if (pr) loadBuildPreset(idx);
                  }}
                  className={`truncate rounded border px-1 py-1 text-center text-[10px] font-black transition ${
                    activePresetIdx === idx
                      ? "border-amber-300 bg-amber-400 text-slate-950"
                      : pr
                        ? "border-sky-400/50 bg-sky-950/60 text-sky-200 hover:border-amber-300"
                        : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500"
                  }`}
                  title={pr?.name ?? `#${idx + 1}`}
                >
                  {`#${idx + 1}`}
                </button>
              ))}
            </div>
          </div>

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
                {
                  id: "body",
                  step: "1",
                  label: t("creatorTabBody"),
                  sub: t("creatorTabBodySub"),
                  icon: <User className="h-4 w-4" />,
                },
                {
                  id: "clothes",
                  step: "2",
                  label: t("creatorTabClothes"),
                  sub: t("creatorTabClothesSub"),
                  icon: <Shirt className="h-4 w-4" />,
                },
                {
                  id: "transform",
                  step: "3",
                  label: t("creatorTabTransform"),
                  sub: t("creatorTabTransformSub"),
                  icon: <Sparkles className="h-4 w-4" />,
                },
                {
                  id: "loadout",
                  step: "4",
                  label: t("creatorTabLoadout"),
                  sub: t("creatorTabLoadoutSub"),
                  icon: <Flame className="h-4 w-4" />,
                },
              ] as const
            ).map((tb) => {
              const active = studioTab === tb.id;
              return (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => {
                    dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
                    setStudioTab(tb.id);
                    setSlotSearch("");
                    setPreviewTransformed(tb.id === "transform");
                  }}
                  className={`ra-card-interactive flex flex-col items-start gap-0.5 px-3 py-2 text-left transition ${
                    active
                      ? "ra-tex-slot-active text-amber-200 shadow-lg"
                      : "ra-tex-panel text-slate-200"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase">
                      {tb.icon}
                      <span>{tb.label}</span>
                    </div>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${
                        active ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {tb.step}
                    </span>
                  </div>
                  <span
                    className={`truncate text-[10px] font-semibold ${
                      active ? "text-amber-100/90" : "text-slate-400"
                    }`}
                  >
                    {tb.sub}
                  </span>
                </button>
              );
            })}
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

              {/* 28 Verified Visual Faces */}
              <div>
                <div className="mb-2 text-[11px] font-black uppercase text-sky-300">
                  {t("creatorFaceLabel")}
                </div>
                <div className="ra-scroll grid max-h-60 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                  {FACE_STYLE_FRAMES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                        setAppearance((a) => ({ ...a, faceStyle: f.id }));
                      }}
                      className={`flex items-center gap-2 rounded-xl border-2 p-1.5 text-left transition ${
                        appearance.faceStyle === f.id
                          ? "border-amber-300 bg-amber-400/20 text-amber-200 shadow"
                          : "border-slate-800 bg-slate-950 text-slate-300 hover:border-sky-400"
                      }`}
                    >
                      <FaceSpritePreview
                        faceId={f.id}
                        skinColor={appearance.skinColor}
                        irisColor={appearance.irisColor}
                        size={42}
                      />
                      <span className="truncate text-[11px] font-bold">{f.label}</span>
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
                <div className="flex flex-wrap items-center gap-1.5">
                  {visiblePalette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorIrisAria", { hex })}
                      onClick={() => setAppearance((a) => ({ ...a, irisColor: hex }))}
                      className={`h-6 w-6 rounded-md border-2 transition hover:scale-110 ${
                        appearance.irisColor.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300 ring-2 ring-amber-300/60"
                          : "border-white/35"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowAllColors((v) => !v)}
                    className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-sky-300 hover:border-sky-400"
                  >
                    {showAllColors ? t("creatorLessColors") : t("creatorShowAllColors")}
                  </button>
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
                    {g.slots.map((b) => {
                      const equipped = isSlotEquipped(b.slot);
                      return (
                        <button
                          key={b.slot}
                          type="button"
                          onClick={() => {
                            dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                            setSlot(b.slot);
                            setSlotSearch("");
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 text-[11px] font-black uppercase transition ${
                            slot === b.slot
                              ? "border-amber-300 bg-amber-400 text-slate-950"
                              : "border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400"
                          }`}
                        >
                          {equipped && (
                            <span
                              className={`h-2 w-2 rounded-full ${
                                slot === b.slot ? "bg-slate-950" : "bg-lime-400"
                              }`}
                            />
                          )}
                          <span>{b.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Active Slot Status Banner + Compact Color Palette */}
              {(() => {
                const curStyle = activeStyleForSlot();
                const curItem = ownedSlotItems.find(
                  (c) => c.styleKey.toLowerCase() === curStyle.toLowerCase(),
                );
                return (
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <CosmeticSpritePreview
                          slot={slot}
                          styleKey={curStyle}
                          primaryColor={curItem?.previewColor ?? "#ffffff"}
                          size={40}
                        />
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {t("creatorActiveSlotItem")}
                          </div>
                          <div className="flex items-center gap-2 text-xs font-black text-white">
                            <span>{curItem?.name ?? curStyle}</span>
                            {slot !== "ki_color" && (
                              <span
                                className="inline-block h-3.5 w-3.5 rounded-full border border-white/60"
                                style={{ backgroundColor: currentSlotColor() }}
                              />
                            )}
                          </div>
                        </div>
                      </div>

                      {slot !== "ki_color" && (
                        <div className="flex items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-amber-300 hover:border-amber-400">
                            <Palette className="h-3.5 w-3.5" />
                            <span>{t("creatorCustomColor")}</span>
                            <input
                              type="color"
                              value={currentSlotColor()}
                              onChange={(e) => applyColor(e.target.value)}
                              className="h-4 w-6 cursor-pointer rounded border border-white/60 bg-transparent p-0"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setShowAllColors((v) => !v)}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-sky-300 hover:border-sky-400"
                          >
                            {showAllColors ? t("creatorLessColors") : t("creatorShowAllColors")}
                          </button>
                        </div>
                      )}
                    </div>

                    {slot !== "ki_color" && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-2.5">
                        {visiblePalette.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={t("creatorColorAria", { hex })}
                            onClick={() => applyColor(hex)}
                            className={`h-6 w-6 rounded-md border-2 transition hover:scale-110 ${
                              currentSlotColor().toLowerCase() === hex.toLowerCase()
                                ? "scale-110 border-amber-300 ring-2 ring-amber-300/60"
                                : "border-white/35"
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Owned Counter + Favorites Toggle + Search + Shop Link */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs">
                <span className="font-bold text-sky-200">
                  {t("creatorOwnedCount", { owned: ownedSlotItems.length, total: totalInSlot })}
                </span>
                <div className="flex items-center gap-2">
                  {isSlotEquipped(slot) && (
                    <button
                      type="button"
                      onClick={clearCurrentSlot}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-500/60 bg-rose-950/60 px-2 py-1 text-[10px] font-black uppercase text-rose-200 hover:bg-rose-900"
                    >
                      <X className="h-3 w-3" /> {t("creatorClearSlot")}
                    </button>
                  )}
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
              <div className="ra-scroll grid max-h-[390px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {slotItems.map((item) => {
                  const isBase = baseSet.has(item.id);
                  const active =
                    activeStyleForSlot().toLowerCase() === item.styleKey.toLowerCase();
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item.id, item.styleKey)}
                      className={`ra-card-interactive flex items-center justify-between p-2 text-left transition ${
                        active
                          ? "ra-tex-slot-active shadow-md"
                          : "ra-tex-slot"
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
                          size={54}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-black text-white">{item.name}</div>
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className="text-[10px] font-bold uppercase"
                              style={{
                                color: isBase ? RARITY_COLORS.base : RARITY_COLORS[item.rarity],
                              }}
                            >
                              {isBase ? RARITY_LABELS.base : RARITY_LABELS[item.rarity]}
                            </span>
                            {item.slot === "aura" && (() => {
                              const st = auraElementalEffectInfo(item.styleKey);
                              return (
                                <span
                                  className="rounded px-1 py-0.5 text-[8px] font-black uppercase text-slate-950"
                                  style={{ backgroundColor: st.color }}
                                >
                                  {st.label}
                                </span>
                              );
                            })()}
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

          {/* TAB 3: TRANSFORMATION STUDIO (WITH MULTI-STAGE 1-3 & EYE COLOR) */}
          {studioTab === "transform" && (
            <div className="space-y-4 rounded-2xl border border-purple-500/40 bg-slate-900/80 p-4">
              {/* Multi-Stage Transformation Selector (Stades 1-3) */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-400/40 bg-purple-950/30 p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase text-purple-200">
                    {t("creatorMultiStageTitle")}
                  </span>
                  {([0, 1, 2] as const).map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                        setTxStageIdx(idx);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase ${
                        txStageIdx === idx
                          ? "border-amber-300 bg-amber-400 text-slate-950"
                          : "border-purple-400/40 bg-slate-950 text-purple-200 hover:border-amber-300"
                      }`}
                    >
                      {t("creatorStageSlot", { n: idx + 1 })}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={savingStages}
                  onClick={() => void saveMultiStages()}
                  className="inline-flex items-center gap-1 rounded-lg border border-purple-300/70 bg-purple-600/80 px-3 py-1 text-[10px] font-black uppercase text-white hover:bg-purple-500 disabled:opacity-50"
                >
                  <Save className="h-3 w-3" /> {savingStages ? "..." : t("creatorSaveStagesBtn")}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[11px] font-black uppercase text-purple-300">
                    {t("creatorTransformName")}
                  </span>
                  <input
                    type="text"
                    maxLength={26}
                    value={activeTransformation.name}
                    onChange={(e) =>
                      updateActiveTransformation((tr) => ({ ...tr, name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-purple-400/50 bg-slate-950 px-3 py-2 text-sm font-bold text-white"
                  />
                </label>

                <div className="space-y-2">
                  <label className="block">
                    <span className="text-[10px] font-bold uppercase text-amber-300">
                      {t("creatorPowerVal", {
                        val: activeTransformation.powerMultiplier.toFixed(2),
                      })}
                    </span>
                    <input
                      type="range"
                      min={1.15}
                      max={1.8}
                      step={0.05}
                      value={activeTransformation.powerMultiplier}
                      onChange={(e) =>
                        updateActiveTransformation((tr) => ({
                          ...tr,
                          powerMultiplier: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold uppercase text-sky-300">
                      {t("creatorSpeedVal", {
                        val: activeTransformation.speedMultiplier.toFixed(2),
                      })}
                    </span>
                    <input
                      type="range"
                      min={1.05}
                      max={1.4}
                      step={0.05}
                      value={activeTransformation.speedMultiplier}
                      onChange={(e) =>
                        updateActiveTransformation((tr) => ({
                          ...tr,
                          speedMultiplier: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                </div>
              </div>

              {/* Transformation Eye Color Picker */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-black uppercase text-sky-300">
                  <span>{t("creatorTxEyesLabel")}</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-amber-300">
                    <span>{t("creatorCustomColor")}</span>
                    <input
                      type="color"
                      value={activeTransformation.irisColor}
                      onChange={(e) =>
                        updateActiveTransformation((tr) => ({ ...tr, irisColor: e.target.value }))
                      }
                      className="h-5 w-7 cursor-pointer rounded border border-white/60 bg-transparent p-0"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {visiblePalette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorIrisAria", { hex })}
                      onClick={() =>
                        updateActiveTransformation((tr) => ({ ...tr, irisColor: hex }))
                      }
                      className={`h-6 w-6 rounded-md border-2 ${
                        activeTransformation.irisColor.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300 ring-2 ring-amber-300/60"
                          : "border-white/35"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowAllColors((v) => !v)}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-sky-300 hover:border-sky-400"
                  >
                    {showAllColors ? t("creatorLessColors") : t("creatorShowAllColors")}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTxSlot("hair");
                      setSlotSearch("");
                    }}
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
                    onClick={() => {
                      setTxSlot("aura");
                      setSlotSearch("");
                    }}
                    className={`rounded-lg border-2 px-3 py-1.5 text-xs font-black uppercase ${
                      txSlot === "aura"
                        ? "border-amber-300 bg-amber-400 text-slate-950"
                        : "border-slate-700 bg-slate-950 text-slate-200"
                    }`}
                  >
                    {t("slotAura")}
                  </button>
                </div>
                {ownedSlotItems.length > 8 && (
                  <label className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1">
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
                <div className="flex flex-wrap items-center gap-1.5">
                  {visiblePalette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t("creatorColorAria", { hex })}
                      onClick={() => applyColor(hex)}
                      className={`h-6 w-6 rounded-md border-2 ${
                        currentSlotColor().toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300 ring-2 ring-amber-300/60"
                          : "border-white/35"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="ra-scroll grid max-h-[300px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {slotItems.map((item) => {
                  const active =
                    activeStyleForSlot().toLowerCase() === item.styleKey.toLowerCase();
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

          {/* TAB 4: MOVESET LOADOUT (LIVE VISUAL ATTACK EXAMPLES & EFFECT EXPLANATIONS) & OUTFIT PRESETS */}
          {studioTab === "loadout" && (() => {
            const elemInfo = auraElementalEffectInfo(appearance.auraStyle);
            const demoSpec =
              demoAttack.kind === "special"
                ? SPECIAL_TECHNIQUES.find((s) => s.id === demoAttack.id) ?? SPECIAL_TECHNIQUES[0]!
                : null;
            const demoUlt =
              demoAttack.kind === "ultimate"
                ? ULTIMATE_TECHNIQUES.find((u) => u.id === demoAttack.id) ?? ULTIMATE_TECHNIQUES[0]!
                : null;
            const demoAlly =
              demoAttack.kind === "assist"
                ? ASSIST_ALLIES.find((a) => a.id === demoAttack.id) ?? ASSIST_ALLIES[0]!
                : null;
            const demoAllyTech = demoAlly
              ? SPECIAL_TECHNIQUES.find((s) => s.id === demoAlly.tech) ?? SPECIAL_TECHNIQUES[0]!
              : null;

            return (
              <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                {/* Live Animated Attack Example & Detailed Effect Breakdown */}
                <div className="rounded-xl border-2 border-amber-400/55 bg-slate-950/90 p-3.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-black uppercase text-amber-300">
                      <Flame className="h-4 w-4 text-orange-400" />
                      <span>
                        {demoSpec
                          ? demoSpec.name
                          : demoUlt
                            ? demoUlt.name
                            : demoAlly
                              ? `${demoAlly.name} — ${demoAlly.attackName}`
                              : t("creatorLoadoutTitle")}
                      </span>
                    </div>
                    <span className="rounded-full border border-sky-400/60 bg-sky-950/70 px-2.5 py-0.5 text-[10px] font-black uppercase text-sky-200">
                      {t("attackDemoLiveBadge")}
                    </span>
                  </div>

                  <AttackPreviewCanvas
                    selection={demoAttack}
                    appearance={appearance}
                    transformation={transformation}
                    weapon={profile.equippedWeapon}
                  />

                  {/* Structured Stats & Effect Explanation */}
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2">
                      <div className="text-[9px] font-black uppercase text-slate-400">
                        {t("attackStatKi")}
                      </div>
                      <div className="mt-0.5 text-xs font-black text-amber-300">
                        {demoSpec
                          ? `${demoSpec.kiCost} ${t("ki")}`
                          : demoUlt
                            ? demoUlt.kiCostLabel
                            : `${demoAllyTech?.kiCost ?? 8} ${t("ki")}`}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2">
                      <div className="text-[9px] font-black uppercase text-slate-400">
                        {t("attackStatDamage")}
                      </div>
                      <div className="mt-0.5 text-xs font-black text-orange-300">
                        {demoSpec
                          ? demoSpec.damageLabel
                          : demoUlt
                            ? demoUlt.damageLabel
                            : demoAllyTech?.damageLabel}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2">
                      <div className="text-[9px] font-black uppercase text-slate-400">
                        {t("attackStatSpeed")}
                      </div>
                      <div className="mt-0.5 text-xs font-black text-sky-300">
                        {demoSpec
                          ? `${demoSpec.speedLabel} · ${demoSpec.rangeLabel}`
                          : demoUlt
                            ? demoUlt.speedLabel
                            : demoAllyTech?.speedLabel}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2">
                      <div className="text-[9px] font-black uppercase text-slate-400">
                        {t("attackStatEffect")}
                      </div>
                      <div className="mt-0.5 text-xs font-black text-rose-300">
                        {demoSpec
                          ? demoSpec.effectTag
                          : demoUlt
                            ? demoUlt.effectTag
                            : demoAllyTech?.effectTag}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-[11px] leading-relaxed">
                    <p className="font-semibold text-slate-100">
                      {demoSpec
                        ? demoSpec.effectDetail
                        : demoUlt
                          ? demoUlt.effectDetail
                          : demoAlly?.desc}
                    </p>
                    <p className="text-sky-300">
                      <span className="font-black uppercase text-amber-300">
                        {`${t("attackTipLabel")} : `}
                      </span>
                      {demoSpec
                        ? demoSpec.tacticalTip
                        : demoUlt
                          ? demoUlt.tacticalTip
                          : demoAllyTech?.tacticalTip}
                    </p>
                  </div>

                  {/* Active Aura Elemental Status Callout */}
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
                    <span className="font-black uppercase text-slate-400">
                      {t("attackAuraStatusTitle")}
                    </span>
                    <span
                      className="rounded px-2 py-0.5 text-[10px] font-black uppercase text-slate-950"
                      style={{ backgroundColor: elemInfo.color }}
                    >
                      {elemInfo.label}
                    </span>
                    <span className="text-slate-300">{elemInfo.effectText}</span>
                  </div>
                </div>

                {/* Interactive Special 1 & Special 2 Visual Cards */}
                <div className="grid gap-4 lg:grid-cols-2">
                  {(
                    [
                      { key: "special1", label: t("creatorSpecial1"), val: loadout.special1 },
                      { key: "special2", label: t("creatorSpecial2"), val: loadout.special2 },
                    ] as const
                  ).map((slotDef) => (
                    <div
                      key={slotDef.key}
                      className="rounded-xl border border-sky-400/35 bg-slate-950/70 p-3"
                    >
                      <div className="mb-2 text-xs font-black uppercase text-sky-300">
                        {slotDef.label}
                      </div>
                      <div className="grid gap-2">
                        {SPECIAL_TECHNIQUES.map((s) => {
                          const selected = slotDef.val === s.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
                                setLoadout((l) => ({ ...l, [slotDef.key]: s.id }));
                                setDemoAttack({ kind: "special", id: s.id });
                              }}
                              onMouseEnter={() => setDemoAttack({ kind: "special", id: s.id })}
                              className={`rounded-xl border-2 p-2.5 text-left transition ${
                                selected
                                  ? "border-lime-400 bg-lime-950/35 shadow"
                                  : "border-slate-800 bg-slate-900/90 hover:border-sky-400"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-white">{s.name}</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                                    {`${s.kiCost} ${t("ki")}`}
                                  </span>
                                  {selected && <Check className="h-3.5 w-3.5 text-lime-400" />}
                                </div>
                              </div>
                              <div className="mt-1 flex flex-wrap gap-1">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950"
                                  style={{ backgroundColor: s.accent }}
                                >
                                  {s.effectTag}
                                </span>
                                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-200">
                                  {s.damageLabel}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] leading-snug text-slate-300">
                                {s.desc}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Interactive Ultimate Visual Cards */}
                <div className="rounded-xl border border-amber-400/40 bg-slate-950/70 p-3">
                  <div className="mb-2 text-xs font-black uppercase text-amber-300">
                    {t("creatorUltimate")}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {ULTIMATE_TECHNIQUES.map((u) => {
                      const selected = loadout.ultimate === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                            setLoadout((l) => ({ ...l, ultimate: u.id }));
                            setDemoAttack({ kind: "ultimate", id: u.id });
                          }}
                          onMouseEnter={() => setDemoAttack({ kind: "ultimate", id: u.id })}
                          className={`flex flex-col justify-between rounded-xl border-2 p-2.5 text-left transition ${
                            selected
                              ? "border-amber-300 bg-amber-950/45 shadow"
                              : "border-slate-800 bg-slate-900/90 hover:border-amber-400"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-black text-amber-200">{u.name}</span>
                              {selected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                            </div>
                            <span
                              className="mt-1 inline-block rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950"
                              style={{ backgroundColor: u.accent }}
                            >
                              {u.effectTag}
                            </span>
                            <p className="mt-1 text-[11px] leading-snug text-slate-300">{u.desc}</p>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-orange-300">
                            <span>{u.damageLabel}</span>
                            <span className="text-sky-300">{u.speedLabel}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Z-Assist Ally Cards */}
                <div className="rounded-xl border border-emerald-400/40 bg-slate-950/70 p-3">
                  <div className="mb-2 text-xs font-black uppercase text-emerald-300">
                    {t("creatorAssistAlly")}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {ASSIST_ALLIES.map((a) => {
                      const selected = loadout.assistId === a.id;
                      const linkedTech = SPECIAL_TECHNIQUES.find((s) => s.id === a.tech);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                            setLoadout((l) => ({ ...l, assistId: a.id }));
                            setDemoAttack({ kind: "assist", id: a.id });
                          }}
                          onMouseEnter={() => setDemoAttack({ kind: "assist", id: a.id })}
                          className={`flex items-start gap-2.5 rounded-xl border-2 p-2.5 text-left transition ${
                            selected
                              ? "border-emerald-400 bg-emerald-950/40 shadow"
                              : "border-slate-800 bg-slate-900/90 hover:border-emerald-400"
                          }`}
                        >
                          <img
                            src={RIVAL_PORTRAITS[a.portraitKey].icon}
                            alt={a.name}
                            className="ra-pixel-canvas h-11 w-11 shrink-0 rounded-lg border border-emerald-400/60"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-black text-white">
                                {a.name}
                              </span>
                              {selected && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              )}
                            </div>
                            <div className="text-[10px] font-bold text-emerald-300">
                              {a.attackName}
                            </div>
                            {linkedTech && (
                              <span
                                className="mt-1 inline-block rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950"
                                style={{ backgroundColor: linkedTech.accent }}
                              >
                                {linkedTech.effectTag}
                              </span>
                            )}
                            <p className="mt-1 text-[10px] leading-snug text-slate-400">{a.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 6 Server-Synced Outfit Preset Slots */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-4">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-black uppercase text-sky-300">
                  <Bookmark className="h-4 w-4 text-amber-300" />
                  {t("creatorPresetsTitle")}
                </div>
                <p className="mb-3 text-[11px] text-slate-400">{t("creatorPresetsSynced")}</p>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const slotData = savedSlots[idx];
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-800 bg-slate-900 p-3"
                      >
                        <div className="truncate text-xs font-black text-white">
                          {slotData
                            ? slotData.label || slotData.appearance.fighterName
                            : t("creatorPresetSlot", { n: idx + 1 })}
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void saveOutfitSlot(idx)}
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
                          {slotData && (
                            <button
                              type="button"
                              aria-label={t("creatorPresetDelete")}
                              onClick={() => void deleteOutfitSlot(idx)}
                              className="rounded-md border border-rose-500/60 bg-rose-950/60 px-2 py-1 text-[10px] font-black text-rose-200 hover:bg-rose-900"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
