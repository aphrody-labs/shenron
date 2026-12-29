// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Brain,
  Check,
  Copy,
  Cpu,
  Dices,
  Download,
  Flame,
  FlipHorizontal2,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  AttackPreviewCanvas,
  type AttackDemoSelection,
} from "@/components/ryoki-arena/AttackPreviewCanvas";
import { CosmeticSpritePreview } from "@/components/ryoki-arena/CosmeticSpritePreview";
import { FaceSpritePreview } from "@/components/ryoki-arena/FaceSpritePreview";
import {
  BODY_STYLE_OPTIONS,
  FACE_STYLE_FRAMES,
  HUB_BG_URL,
  RIVAL_PORTRAITS,
  STANCE_STYLE_OPTIONS,
} from "@/lib/ryoki-arena/asset-manifest";
import {
  ASSIST_ALLIES,
  COLOR_PALETTE,
  COSMETIC_CATALOG,
  DEFAULT_APPEARANCE,
  DEFAULT_CUSTOM_AIS,
  DEFAULT_LOADOUT,
  DEFAULT_TRANSFORMATION,
  RARITY_COLORS,
  RARITY_LABELS,
  SKIN_PALETTE,
  SPECIAL_TECHNIQUES,
  ULTIMATE_TECHNIQUES,
  WEAPONS,
  WEAPON_ORDER,
} from "@/lib/ryoki-arena/catalog";
import {
  drawPixelFighter,
  preloadDragonPixelAssets,
  subscribeAssetLoad,
} from "@/lib/ryoki-arena/pixel-renderer";
import { AI_PERSONALITY_OPTIONS } from "@/lib/ryoki-arena/systems-v10";
import type {
  AiPersonality,
  AiRole,
  AssistId,
  CosmeticSlot,
  CustomAiFighterDef,
  FighterAnimState,
  SpecialTechId,
  UltimateTechId,
  WeaponId,
} from "@/lib/ryoki-arena/types";

interface AdminAiStudioTabProps {
  ais: CustomAiFighterDef[];
  onAisChange: (ais: CustomAiFighterDef[]) => void;
  onToast: (msg: string) => void;
}

type AiEditorTab = "stats" | "body" | "clothes" | "transform";

function cloneAi(ai: CustomAiFighterDef): CustomAiFighterDef {
  return {
    ...ai,
    appearance: { ...DEFAULT_APPEARANCE, ...ai.appearance },
    transformation: { ...DEFAULT_TRANSFORMATION, ...ai.transformation },
    loadout: { ...DEFAULT_LOADOUT, ...ai.loadout },
  };
}

function makeBlankAi(): CustomAiFighterDef {
  return {
    id: `ai_custom_${Date.now().toString().slice(-4)}`,
    name: "Guerrier IA",
    title: "Combattant Élite",
    role: "pvp_bot",
    aiLevel: 6,
    hp: 180,
    force: 3.5,
    speed: 4,
    ki: 35,
    weapon: "none",
    appearance: { ...DEFAULT_APPEARANCE, fighterName: "Guerrier IA" },
    transformation: { ...DEFAULT_TRANSFORMATION },
    loadout: { ...DEFAULT_LOADOUT },
    active: true,
  };
}

export function AdminAiStudioTab({ ais, onAisChange, onToast }: AdminAiStudioTabProps) {
  const t = useTranslations("ryokiArena");
  const [draft, setDraft] = useState<CustomAiFighterDef>(() =>
    cloneAi(ais[0] ?? DEFAULT_CUSTOM_AIS[0]!),
  );
  const [editorTab, setEditorTab] = useState<AiEditorTab>("clothes");
  const [slot, setSlot] = useState<CosmeticSlot>("hair");
  const [txSlot, setTxSlot] = useState<"hair" | "aura">("hair");
  const [slotSearch, setSlotSearch] = useState("");
  const [previewTx, setPreviewTx] = useState(false);
  const [previewPose, setPreviewPose] = useState<FighterAnimState>("idle");
  const [previewFacing, setPreviewFacing] = useState<1 | -1>(1);
  const [demoAttack, setDemoAttack] = useState<AttackDemoSelection>(() => ({
    kind: "special",
    id: (ais[0] ?? DEFAULT_CUSTOM_AIS[0]!).loadout.special1,
  }));
  const [clonePlayerInput, setClonePlayerInput] = useState("");
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  async function handleClonePlayerAsBoss() {
    if (!clonePlayerInput.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clone_player_as_boss", username: clonePlayerInput }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        ai?: CustomAiFighterDef;
        ais?: CustomAiFighterDef[];
      };
      if (!res.ok || !data.ok || !data.ais) throw new Error("clone_failed");
      onAisChange(data.ais);
      if (data.ai) setDraft(cloneAi(data.ai));
      setClonePlayerInput("");
      onToast(t("v10AdminClonedBoss", { user: clonePlayerInput }));
    } catch {
      onToast(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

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

  const activeSlot: CosmeticSlot = editorTab === "transform" ? txSlot : slot;

  const slotItems = useMemo(() => {
    const all = COSMETIC_CATALOG.filter((c) => c.slot === activeSlot).sort((a, b) => {
      const aEmpty = a.styleKey === "none" || a.styleKey === "bald" ? 0 : 1;
      const bEmpty = b.styleKey === "none" || b.styleKey === "bald" ? 0 : 1;
      return aEmpty - bEmpty;
    });
    const q = slotSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q),
    );
  }, [activeSlot, slotSearch]);

  function isSlotEquipped(s: CosmeticSlot): boolean {
    switch (s) {
      case "hair":
        return draft.appearance.hairStyle !== "bald" && draft.appearance.hairStyle !== "none";
      case "hat":
        return draft.appearance.hatStyle !== "none";
      case "head":
        return draft.appearance.headStyle !== "none";
      case "mask":
        return draft.appearance.maskStyle !== "none";
      case "top":
        return draft.appearance.topStyle !== "none";
      case "overtop":
        return draft.appearance.overtopStyle !== "none";
      case "overall":
        return draft.appearance.overallStyle !== "none";
      case "design":
        return draft.appearance.designStyle !== "none";
      case "belt":
        return draft.appearance.beltStyle !== "none";
      case "bottom":
        return draft.appearance.bottomStyle !== "none";
      case "boots":
        return draft.appearance.bootsStyle !== "none";
      case "gloves":
        return draft.appearance.glovesStyle !== "none";
      case "back":
        return draft.appearance.backStyle !== "none";
      default:
        return false;
    }
  }

  function clearCurrentSlot() {
    if (slot === "aura" || slot === "ki_color") return;
    selectItem(slot === "hair" ? "bald" : "none");
  }

  useEffect(() => {
    preloadDragonPixelAssets();
  }, []);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const bgImg = new Image();
    bgImg.src = HUB_BG_URL;
    const previewingAura =
      (editorTab === "clothes" && slot === "aura") ||
      (editorTab === "transform" && txSlot === "aura");
    const previewingKi = editorTab === "clothes" && slot === "ki_color";
    const render = (now: number) => {
      const c = canvasRef.current;
      if (c) {
        const ctx = c.getContext("2d");
        if (ctx) {
          const elapsed = (now - start) / 1000;
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, c.width, c.height);
          if (bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.drawImage(bgImg, 0, 0, c.width, c.height);
            ctx.fillStyle = "rgba(2, 6, 23, 0.5)";
            ctx.fillRect(0, 0, c.width, c.height);
          } else {
            const grad = ctx.createLinearGradient(0, 0, 0, c.height);
            grad.addColorStop(0, "#0f172a");
            grad.addColorStop(1, "#020617");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, c.width, c.height);
          }
          const ped = ctx.createRadialGradient(
            c.width / 2,
            c.height - 32,
            10,
            c.width / 2,
            c.height - 32,
            96,
          );
          ped.addColorStop(
            0,
            previewTx
              ? `${draft.transformation.auraColor}55`
              : `${draft.appearance.auraColor}44`,
          );
          ped.addColorStop(1, "rgba(2, 6, 23, 0)");
          ctx.fillStyle = ped;
          ctx.fillRect(0, c.height - 96, c.width, 96);

          drawPixelFighter(ctx, {
            x: c.width / 2,
            y: c.height - 34,
            facing: previewFacing,
            state: previewTx && previewPose === "idle" ? "charge" : previewPose,
            time: elapsed,
            scale: 3.35,
            appearance: draft.appearance,
            transformation: draft.transformation,
            transformed: previewTx,
            charging: previewTx || previewPose === "charge" || previewingAura,
            weapon: draft.weapon,
            auraIntensity: previewTx || previewingAura ? 0.95 : 0.42,
            showKiOrb: previewingKi,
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
  }, [draft, previewTx, previewPose, previewFacing, editorTab, slot, txSlot]);

  function currentSlotColor(): string {
    if (editorTab === "transform") {
      return txSlot === "aura" ? draft.transformation.auraColor : draft.transformation.hairColor;
    }
    switch (slot) {
      case "hair":
        return draft.appearance.hairColor;
      case "hat":
        return draft.appearance.hatColor;
      case "head":
        return draft.appearance.headColor;
      case "mask":
        return draft.appearance.maskColor;
      case "top":
        return draft.appearance.topColor;
      case "overtop":
        return draft.appearance.overtopColor;
      case "overall":
        return draft.appearance.overallColor;
      case "design":
        return draft.appearance.designColor;
      case "belt":
        return draft.appearance.beltColor;
      case "bottom":
        return draft.appearance.bottomColor;
      case "boots":
        return draft.appearance.bootsColor;
      case "gloves":
        return draft.appearance.glovesColor;
      case "back":
        return draft.appearance.backColor;
      case "aura":
        return draft.appearance.auraColor;
      default:
        return draft.appearance.kiBlastColor;
    }
  }

  function applyColor(hex: string) {
    if (editorTab === "transform") {
      setDraft((d) => ({
        ...d,
        transformation:
          txSlot === "aura"
            ? { ...d.transformation, auraColor: hex }
            : { ...d.transformation, hairColor: hex },
      }));
      return;
    }
    setDraft((d) => {
      const a = { ...d.appearance };
      switch (slot) {
        case "hair":
          a.hairColor = hex;
          break;
        case "hat":
          a.hatColor = hex;
          break;
        case "head":
          a.headColor = hex;
          break;
        case "mask":
          a.maskColor = hex;
          break;
        case "top":
          a.topColor = hex;
          break;
        case "overtop":
          a.overtopColor = hex;
          break;
        case "overall":
          a.overallColor = hex;
          break;
        case "design":
          a.designColor = hex;
          break;
        case "belt":
          a.beltColor = hex;
          break;
        case "bottom":
          a.bottomColor = hex;
          break;
        case "boots":
          a.bootsColor = hex;
          break;
        case "gloves":
          a.glovesColor = hex;
          break;
        case "back":
          a.backColor = hex;
          break;
        case "aura":
          a.auraColor = hex;
          break;
        case "ki_color":
          a.kiBlastColor = hex;
          break;
      }
      return { ...d, appearance: a };
    });
  }

  function activeStyleForSlot(): string {
    if (editorTab === "transform") {
      return txSlot === "aura" ? draft.transformation.auraStyle : draft.transformation.hairStyle;
    }
    switch (slot) {
      case "hair":
        return draft.appearance.hairStyle;
      case "hat":
        return draft.appearance.hatStyle;
      case "head":
        return draft.appearance.headStyle;
      case "mask":
        return draft.appearance.maskStyle;
      case "top":
        return draft.appearance.topStyle;
      case "overtop":
        return draft.appearance.overtopStyle;
      case "overall":
        return draft.appearance.overallStyle;
      case "design":
        return draft.appearance.designStyle;
      case "belt":
        return draft.appearance.beltStyle;
      case "bottom":
        return draft.appearance.bottomStyle;
      case "boots":
        return draft.appearance.bootsStyle;
      case "gloves":
        return draft.appearance.glovesStyle;
      case "back":
        return draft.appearance.backStyle;
      case "aura":
        return draft.appearance.auraStyle;
      default:
        return draft.appearance.kiBlastColor;
    }
  }

  function selectItem(styleKey: string) {
    if (editorTab === "transform") {
      setDraft((d) => ({
        ...d,
        transformation:
          txSlot === "aura"
            ? { ...d.transformation, auraStyle: styleKey }
            : { ...d.transformation, hairStyle: styleKey },
      }));
      return;
    }
    setDraft((d) => {
      const a = { ...d.appearance };
      switch (slot) {
        case "hair":
          a.hairStyle = styleKey;
          break;
        case "hat":
          a.hatStyle = styleKey;
          break;
        case "head":
          a.headStyle = styleKey;
          break;
        case "mask":
          a.maskStyle = styleKey;
          break;
        case "top":
          a.topStyle = styleKey;
          break;
        case "overtop":
          a.overtopStyle = styleKey;
          break;
        case "overall":
          a.overallStyle = styleKey;
          break;
        case "design":
          a.designStyle = styleKey;
          break;
        case "belt":
          a.beltStyle = styleKey;
          break;
        case "bottom":
          a.bottomStyle = styleKey;
          break;
        case "boots":
          a.bootsStyle = styleKey;
          break;
        case "gloves":
          a.glovesStyle = styleKey;
          break;
        case "back":
          a.backStyle = styleKey;
          break;
        case "aura":
          a.auraStyle = styleKey;
          break;
        case "ki_color":
          a.kiBlastColor = styleKey;
          break;
      }
      return { ...d, appearance: a };
    });
  }

  function randomizeAppearance() {
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
    const pickSlot = (s: CosmeticSlot) => pick(COSMETIC_CATALOG.filter((c) => c.slot === s));
    setDraft((d) => ({
      ...d,
      appearance: {
        ...d.appearance,
        bodyStyle: pick([0, 1, 2] as const),
        stanceStyle: pick([0, 1, 2, 3] as const),
        faceStyle: Math.floor(Math.random() * FACE_STYLE_FRAMES.length),
        skinColor: pick(SKIN_PALETTE),
        irisColor: pick(COLOR_PALETTE),
        hairStyle: pickSlot("hair")?.styleKey ?? d.appearance.hairStyle,
        hairColor: pick(COLOR_PALETTE),
        hatStyle: Math.random() < 0.25 ? (pickSlot("hat")?.styleKey ?? "none") : "none",
        hatColor: pick(COLOR_PALETTE),
        headStyle: Math.random() < 0.2 ? (pickSlot("head")?.styleKey ?? "none") : "none",
        headColor: pick(COLOR_PALETTE),
        maskStyle: Math.random() < 0.25 ? (pickSlot("mask")?.styleKey ?? "none") : "none",
        maskColor: pick(COLOR_PALETTE),
        topStyle: pickSlot("top")?.styleKey ?? d.appearance.topStyle,
        topColor: pick(COLOR_PALETTE),
        overtopStyle: Math.random() < 0.45 ? (pickSlot("overtop")?.styleKey ?? "none") : "none",
        overtopColor: pick(COLOR_PALETTE),
        overallStyle: "none",
        overallColor: pick(COLOR_PALETTE),
        designStyle: "none",
        designColor: pick(COLOR_PALETTE),
        beltStyle: pickSlot("belt")?.styleKey ?? "none",
        beltColor: pick(COLOR_PALETTE),
        bottomStyle: pickSlot("bottom")?.styleKey ?? d.appearance.bottomStyle,
        bottomColor: pick(COLOR_PALETTE),
        bootsStyle: pickSlot("boots")?.styleKey ?? d.appearance.bootsStyle,
        bootsColor: pick(COLOR_PALETTE),
        glovesStyle: pickSlot("gloves")?.styleKey ?? d.appearance.glovesStyle,
        glovesColor: pick(COLOR_PALETTE),
        backStyle: Math.random() < 0.4 ? (pickSlot("back")?.styleKey ?? "none") : "none",
        backColor: pick(COLOR_PALETTE),
        auraStyle: pickSlot("aura")?.styleKey ?? d.appearance.auraStyle,
        auraColor: pick(COLOR_PALETTE),
        kiBlastColor: pick(COLOR_PALETTE),
      },
    }));
  }

  function resetBlankAppearance() {
    setDraft((d) => ({
      ...d,
      appearance: {
        ...DEFAULT_APPEARANCE,
        fighterName: d.name,
      },
    }));
  }

  async function handleSaveAi() {
    setBusy(true);
    try {
      const payload: CustomAiFighterDef = {
        ...draft,
        appearance: { ...draft.appearance, fighterName: draft.name },
      };
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_ai", ai: payload }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        ai?: CustomAiFighterDef;
        ais?: CustomAiFighterDef[];
      };
      if (!res.ok || !data.ok || !data.ais) throw new Error("save_failed");
      onAisChange(data.ais);
      if (data.ai) setDraft(cloneAi(data.ai));
      onToast(t("adminDpAiSaved", { name: draft.name }));
    } catch {
      onToast(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAi() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_ai", id: draft.id }),
      });
      const data = (await res.json()) as { ok?: boolean; customAis?: CustomAiFighterDef[] };
      if (!res.ok || !data.ok || !data.customAis) throw new Error("delete_failed");
      onAisChange(data.customAis);
      setDraft(data.customAis[0] ? cloneAi(data.customAis[0]) : makeBlankAi());
      onToast(t("adminDpAiDeleted", { name: draft.name }));
    } catch {
      onToast(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  const iqLabel =
    draft.aiLevel >= 9
      ? t("adminDpIqUltra")
      : draft.aiLevel >= 7
        ? t("adminDpIqMaster")
        : draft.aiLevel >= 4
          ? t("adminDpIqTactical")
          : t("adminDpIqNovice");

  return (
    <div className="ra-wotu-studio space-y-5 rounded-2xl p-4 sm:p-6">
      {/* Top Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-lg font-black uppercase sm:text-xl">
            <Cpu className="h-5 w-5 text-amber-300" />
            {t("adminDpAiTitle")}
          </h2>
          <p className="text-xs text-sky-200">{t("adminDpAiDesc")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setDraft((d) => ({
                ...cloneAi(d),
                id: `${d.id}_copy_${Date.now().toString().slice(-3)}`,
                name: `${d.name} II`,
              }))
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200"
          >
            <Copy className="h-3.5 w-3.5" /> {t("v10DupAiBtn")}
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(JSON.stringify(draft, null, 2));
              onToast(t("v10AdminJsonCopied"));
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-amber-200"
          >
            <Download className="h-3.5 w-3.5" /> {t("v10ExportJsonBtn")}
          </button>
          <button
            type="button"
            onClick={() => {
              const raw = window.prompt(t("v10AdminImportPrompt"));
              if (!raw) return;
              try {
                const parsed = JSON.parse(raw) as CustomAiFighterDef;
                if (parsed?.name) {
                  setDraft(cloneAi(parsed));
                  onToast(t("v10AdminJsonImported"));
                }
              } catch {
                onToast(t("errorGeneric"));
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-sky-200"
          >
            <Upload className="h-3.5 w-3.5" /> {t("v10ImportJsonBtn")}
          </button>
          <button
            type="button"
            onClick={() => setDraft(makeBlankAi())}
            className="ra-btn-pill ra-btn-violet inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            {t("adminDpAiNew")}
          </button>
          <button
            type="button"
            onClick={randomizeAppearance}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/60 bg-sky-950/60 px-3 py-1.5 text-xs font-black uppercase text-sky-200 hover:bg-sky-900"
          >
            <Dices className="h-4 w-4" />
            {t("creatorRandomize")}
          </button>
          <button
            type="button"
            onClick={resetBlankAppearance}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-black uppercase text-slate-200 hover:border-amber-400"
          >
            <RotateCcw className="h-4 w-4" />
            {t("creatorResetBase")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSaveAi()}
            className="ra-btn-pill ra-btn-green inline-flex items-center gap-1.5 px-5 py-1.5 text-xs disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {busy ? "..." : t("adminDpAiSave")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDeleteAi()}
            className="inline-flex items-center gap-1 rounded-full border border-rose-500/70 bg-rose-950/70 px-3.5 py-1.5 text-xs font-black uppercase text-rose-200 hover:bg-rose-900 disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t("adminDpAiDelete")}
          </button>
        </div>
      </div>

      {/* Horizontal AI Roster Selector Strip */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/85 p-3">
        <div className="text-[11px] font-black uppercase text-amber-300">
          {t("adminDpAiListCount", { count: ais.length })}
        </div>
        <div className="flex flex-wrap gap-2">
          {ais.map((ai) => (
            <button
              key={ai.id}
              type="button"
              onClick={() => setDraft(cloneAi(ai))}
              className={`rounded-xl border-2 px-3 py-2 text-left transition ${
                draft.id === ai.id
                  ? "border-amber-400 bg-amber-950/50 shadow"
                  : "border-slate-800 bg-slate-900/90 hover:border-sky-400"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-white">{ai.name}</span>
                <span className="rounded bg-purple-600/35 px-1.5 py-0.5 text-[9px] font-black uppercase text-purple-200">
                  {t("adminDpAiIqShort", { level: ai.aiLevel })}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] font-bold text-sky-300">{ai.title}</div>
              <div className="mt-0.5 text-[9px] font-bold text-slate-400">
                {t("adminDpAiStatsSummary", {
                  hp: ai.hp,
                  force: ai.force,
                  speed: ai.speed,
                  ki: ai.ki,
                })}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Full Character-Creator 2-Column Layout: Sticky Live Stage + 4-Tab Visual Editor */}
      <div className="grid gap-5 lg:grid-cols-[310px_1fr]">
        {/* Left: Giant Interactive Fighter Showcase */}
        <div className="flex flex-col rounded-2xl border-2 border-slate-800 bg-gradient-to-b from-slate-900/95 to-slate-950 p-4 lg:sticky lg:top-4 lg:self-start">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="truncate text-xs font-black uppercase text-amber-300">
              {draft.name}
            </span>
            <button
              type="button"
              onClick={() => setPreviewFacing((f) => (f === 1 ? -1 : 1))}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:border-sky-400"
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
                  onClick={() => setPreviewPose(p.state)}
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
            onClick={() => setPreviewTx((v) => !v)}
            className={`ra-btn-pill mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs ${
              previewTx ? "ra-btn-gold" : "ra-btn-violet"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            {previewTx ? t("creatorPreviewTx") : t("creatorPreviewBase")}
          </button>

          {/* Tactical Intelligence Slider */}
          <div className="mt-4 w-full rounded-xl border border-purple-400/50 bg-purple-950/30 p-3">
            <div className="flex items-center justify-between text-xs font-black text-purple-200">
              <span className="flex items-center gap-1">
                <Brain className="h-4 w-4 text-amber-300" />
                {t("adminDpAiIqLabel")}
              </span>
              <span className="text-amber-300">
                {t("adminDpAiIqRatio", { level: draft.aiLevel })}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={draft.aiLevel}
              onChange={(e) => setDraft((d) => ({ ...d, aiLevel: Number(e.target.value) }))}
              className="mt-2 w-full"
            />
            <div className="mt-1 text-center text-[11px] font-black uppercase text-emerald-300">
              {iqLabel}
            </div>
          </div>

          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-200">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))}
            />
            <span>{t("adminDpAiActiveLabel")}</span>
          </label>
        </div>

        {/* Right: Clean 4-Tab Editor matching CharacterCreator */}
        <div className="flex flex-col space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                {
                  id: "stats",
                  label: t("adminDpAiTabStats"),
                  icon: <Flame className="h-4 w-4" />,
                },
                { id: "body", label: t("creatorTabBody"), icon: <User className="h-4 w-4" /> },
                {
                  id: "clothes",
                  label: t("creatorTabClothes"),
                  icon: <Shirt className="h-4 w-4" />,
                },
                {
                  id: "transform",
                  label: t("creatorTabTransform"),
                  icon: <Sparkles className="h-4 w-4" />,
                },
              ] as const
            ).map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => {
                  setEditorTab(tb.id);
                  setSlotSearch("");
                  setPreviewTx(tb.id === "transform");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2.5 text-xs font-black uppercase transition ${
                  editorTab === tb.id
                    ? "border-amber-300 bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 shadow-lg"
                    : "border-slate-800 bg-slate-900/90 text-slate-200 hover:border-sky-400"
                }`}
              >
                {tb.icon}
                <span>{tb.label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: IDENTITY, STATS, WEAPON & MOVESET */}
          {editorTab === "stats" && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-amber-300">
                    {t("adminDpAiNameLabel")}
                  </span>
                  <input
                    type="text"
                    maxLength={24}
                    value={draft.name}
                    onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-sky-300">
                    {t("adminDpAiTitleLabel")}
                  </span>
                  <input
                    type="text"
                    maxLength={32}
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-purple-300">
                    {t("adminDpAiRoleLabel")}
                  </span>
                  <select
                    value={draft.role}
                    onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value as AiRole }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="pvp_bot">{t("adminDpRolePvp")}</option>
                    <option value="br_bot">{t("adminDpRoleBr")}</option>
                    <option value="boss">{t("adminDpRoleBoss")}</option>
                    <option value="rival">{t("adminDpRoleRival")}</option>
                    <option value="ally">{t("v10AdminRoleAlly")}</option>
                  </select>
                </label>
              </div>

              {/* V10 AI Personality (#31), Dialogues (#39) & Clone Real Player as Boss (#90) */}
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-emerald-300">
                    {t("v10AiPersonalityLabel")}
                  </span>
                  <select
                    value={draft.personality ?? "aggressive"}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, personality: e.target.value as AiPersonality }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                  >
                    {AI_PERSONALITY_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-amber-300">
                    {t("v10AiIntroLineLabel")}
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.introDialogue ?? ""}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, introDialogue: e.target.value || undefined }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-purple-300">
                    {t("v10AiTransformLineLabel")}
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.transformDialogue ?? ""}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, transformDialogue: e.target.value || undefined }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/20 p-3">
                <UserPlus className="h-4 w-4 text-rose-300" />
                <input
                  type="text"
                  value={clonePlayerInput}
                  onChange={(e) => setClonePlayerInput(e.target.value)}
                  placeholder={t("v10ClonePlayerPlaceholder")}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={busy || !clonePlayerInput.trim()}
                  onClick={() => void handleClonePlayerAsBoss()}
                  className="ra-btn-pill ra-btn-gold px-4 py-1.5 text-xs disabled:opacity-40"
                >
                  {t("v10ClonePlayerBtn")}
                </button>
              </div>

              {/* Combat Stats */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-emerald-300">
                    {t("hp")}
                  </span>
                  <input
                    type="number"
                    min={60}
                    max={2500}
                    step={10}
                    value={draft.hp}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, hp: Number(e.target.value) || 150 }))
                    }
                    className="mt-1 w-full rounded-lg border border-emerald-500/40 bg-slate-950 px-3 py-2 font-bold text-emerald-200"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-orange-300">
                    {t("force")}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    step={0.25}
                    value={draft.force}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, force: Number(e.target.value) || 3 }))
                    }
                    className="mt-1 w-full rounded-lg border border-orange-500/40 bg-slate-950 px-3 py-2 font-bold text-orange-200"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-sky-300">
                    {t("speed")}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={draft.speed}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, speed: Number(e.target.value) || 3 }))
                    }
                    className="mt-1 w-full rounded-lg border border-sky-500/40 bg-slate-950 px-3 py-2 font-bold text-sky-200"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-amber-300">
                    {t("ki")}
                  </span>
                  <input
                    type="number"
                    min={10}
                    max={200}
                    step={5}
                    value={draft.ki}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, ki: Number(e.target.value) || 30 }))
                    }
                    className="mt-1 w-full rounded-lg border border-amber-500/40 bg-slate-950 px-3 py-2 font-bold text-amber-200"
                  />
                </label>
              </div>

              {/* Weapon & Full Moveset Loadout + Live Attack Demo */}
              <div className="space-y-3 rounded-xl border border-purple-400/40 bg-purple-950/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase text-amber-300">
                    <Flame className="h-4 w-4 text-orange-400" />
                    {t("creatorLoadoutTitle")}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setDemoAttack({ kind: "special", id: draft.loadout.special1 })}
                      className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase ${
                        demoAttack.kind === "special" && demoAttack.id === draft.loadout.special1
                          ? "border-amber-300 bg-amber-400 text-slate-950"
                          : "border-slate-700 bg-slate-950 text-sky-200"
                      }`}
                    >
                      {t("creatorSpecial1")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoAttack({ kind: "special", id: draft.loadout.special2 })}
                      className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase ${
                        demoAttack.kind === "special" && demoAttack.id === draft.loadout.special2
                          ? "border-amber-300 bg-amber-400 text-slate-950"
                          : "border-slate-700 bg-slate-950 text-sky-200"
                      }`}
                    >
                      {t("creatorSpecial2")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoAttack({ kind: "ultimate", id: draft.loadout.ultimate })}
                      className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase ${
                        demoAttack.kind === "ultimate"
                          ? "border-amber-300 bg-amber-400 text-slate-950"
                          : "border-slate-700 bg-slate-950 text-amber-200"
                      }`}
                    >
                      {t("creatorUltimate")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoAttack({ kind: "assist", id: draft.loadout.assistId })}
                      className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase ${
                        demoAttack.kind === "assist"
                          ? "border-amber-300 bg-amber-400 text-slate-950"
                          : "border-slate-700 bg-slate-950 text-emerald-200"
                      }`}
                    >
                      {t("creatorAssistAlly")}
                    </button>
                  </div>
                </div>

                <AttackPreviewCanvas
                  selection={demoAttack}
                  appearance={draft.appearance}
                  transformation={draft.transformation}
                  weapon={draft.weapon}
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-[11px] font-bold text-slate-300">
                      {t("adminDpAiWeapon")}
                    </span>
                    <select
                      value={draft.weapon}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, weapon: e.target.value as WeaponId }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                    >
                      <option value="none">{t("skillsNoWeapon")}</option>
                      {WEAPON_ORDER.map((w) => (
                        <option key={w} value={w}>
                          {`${WEAPONS[w].shortName} (+${WEAPONS[w].damageBonus} · ${t("weaponRangeLabel", { px: WEAPONS[w].range })})`}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div>
                    <span className="text-[11px] font-bold text-emerald-300">
                      {t("creatorAssistAlly")}
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                      <img
                        src={
                          RIVAL_PORTRAITS[
                            ASSIST_ALLIES.find((a) => a.id === draft.loadout.assistId)
                              ?.portraitKey ?? "neff"
                          ].icon
                        }
                        alt={draft.loadout.assistId}
                        className="ra-pixel-canvas h-9 w-9 rounded-lg border border-emerald-400/60"
                      />
                      <select
                        value={draft.loadout.assistId}
                        onChange={(e) => {
                          const nextId = e.target.value as AssistId;
                          setDraft((d) => ({
                            ...d,
                            loadout: { ...d.loadout, assistId: nextId },
                          }));
                          setDemoAttack({ kind: "assist", id: nextId });
                        }}
                        className="flex-1 rounded-lg border border-emerald-400/50 bg-slate-950 px-3 py-2 text-xs font-bold text-emerald-200"
                      >
                        {ASSIST_ALLIES.map((a) => (
                          <option key={a.id} value={a.id}>
                            {`${a.name} — ${a.attackName}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {ASSIST_ALLIES.find((a) => a.id === draft.loadout.assistId)?.desc}
                    </p>
                  </div>

                  <label className="block">
                    <span className="text-[11px] font-bold text-sky-300">
                      {t("creatorSpecial1")}
                    </span>
                    <select
                      value={draft.loadout.special1}
                      onChange={(e) => {
                        const nextId = e.target.value as SpecialTechId;
                        setDraft((d) => ({
                          ...d,
                          loadout: { ...d.loadout, special1: nextId },
                        }));
                        setDemoAttack({ kind: "special", id: nextId });
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                    >
                      {SPECIAL_TECHNIQUES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {`${s.name} (${s.kiCost} ${t("ki")} · ${s.effectTag})`}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {SPECIAL_TECHNIQUES.find((s) => s.id === draft.loadout.special1)?.effectDetail}
                    </p>
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-bold text-sky-300">
                      {t("creatorSpecial2")}
                    </span>
                    <select
                      value={draft.loadout.special2}
                      onChange={(e) => {
                        const nextId = e.target.value as SpecialTechId;
                        setDraft((d) => ({
                          ...d,
                          loadout: { ...d.loadout, special2: nextId },
                        }));
                        setDemoAttack({ kind: "special", id: nextId });
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                    >
                      {SPECIAL_TECHNIQUES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {`${s.name} (${s.kiCost} ${t("ki")} · ${s.effectTag})`}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {SPECIAL_TECHNIQUES.find((s) => s.id === draft.loadout.special2)?.effectDetail}
                    </p>
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="text-[11px] font-bold text-amber-300">
                      {t("creatorUltimate")}
                    </span>
                    <select
                      value={draft.loadout.ultimate}
                      onChange={(e) => {
                        const nextId = e.target.value as UltimateTechId;
                        setDraft((d) => ({
                          ...d,
                          loadout: { ...d.loadout, ultimate: nextId },
                        }));
                        setDemoAttack({ kind: "ultimate", id: nextId });
                      }}
                      className="mt-1 w-full rounded-lg border border-amber-400/50 bg-slate-950 px-3 py-2 text-xs font-bold text-amber-200"
                    >
                      {ULTIMATE_TECHNIQUES.map((u) => (
                        <option key={u.id} value={u.id}>
                          {`${u.name} (${u.damageLabel} · ${u.effectTag})`}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {ULTIMATE_TECHNIQUES.find((u) => u.id === draft.loadout.ultimate)?.effectDetail}
                    </p>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BODY PHYSIQUE, STANCE, FACE, SKIN & EYES (IDENTICAL TO PLAYER CREATOR) */}
          {editorTab === "body" && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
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
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          appearance: { ...d.appearance, bodyStyle: opt.id },
                        }))
                      }
                      className={`rounded-xl border-2 p-3 text-left transition ${
                        draft.appearance.bodyStyle === opt.id
                          ? "border-amber-400 bg-amber-950/45 shadow-md"
                          : "border-slate-800 bg-slate-950/80 hover:border-sky-400"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase text-white">
                          {opt.label}
                        </span>
                        {draft.appearance.bodyStyle === opt.id && (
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
                        setPreviewPose("idle");
                        setDraft((d) => ({
                          ...d,
                          appearance: { ...d.appearance, stanceStyle: st.id },
                        }));
                      }}
                      className={`rounded-lg border-2 px-3 py-2 text-xs font-black uppercase transition ${
                        (draft.appearance.stanceStyle ?? 0) === st.id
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
                <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                  {FACE_STYLE_FRAMES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          appearance: { ...d.appearance, faceStyle: f.id },
                        }))
                      }
                      className={`flex items-center gap-2 rounded-xl border-2 p-1.5 text-left transition ${
                        draft.appearance.faceStyle === f.id
                          ? "border-amber-300 bg-amber-400/20 text-amber-200 shadow"
                          : "border-slate-800 bg-slate-950 text-slate-300 hover:border-sky-400"
                      }`}
                    >
                      <FaceSpritePreview
                        faceId={f.id}
                        skinColor={draft.appearance.skinColor}
                        irisColor={draft.appearance.irisColor}
                        size={42}
                      />
                      <span className="truncate text-[11px] font-bold">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Skin Tone (24 swatches + custom color picker) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-black uppercase text-sky-300">
                  <span>{t("creatorSkinLabel")}</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-amber-300">
                    <Palette className="h-3.5 w-3.5" />
                    <span>{t("creatorCustomColor")}</span>
                    <input
                      type="color"
                      value={draft.appearance.skinColor}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          appearance: { ...d.appearance, skinColor: e.target.value },
                        }))
                      }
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
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          appearance: { ...d.appearance, skinColor: hex },
                        }))
                      }
                      className={`h-7 w-7 rounded-md border-2 transition hover:scale-110 ${
                        draft.appearance.skinColor.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300 ring-2 ring-amber-300/60"
                          : "border-white/40"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Eye Color (48 swatches + custom color picker) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-black uppercase text-sky-300">
                  <span>{t("creatorEyesLabel")}</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-amber-300">
                    <Palette className="h-3.5 w-3.5" />
                    <span>{t("creatorCustomColor")}</span>
                    <input
                      type="color"
                      value={draft.appearance.irisColor}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          appearance: { ...d.appearance, irisColor: e.target.value },
                        }))
                      }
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
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          appearance: { ...d.appearance, irisColor: hex },
                        }))
                      }
                      className={`h-6 w-6 rounded border-2 transition hover:scale-110 ${
                        draft.appearance.irisColor.toLowerCase() === hex.toLowerCase()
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

          {/* TAB 3: FULL 15-SLOT VISUAL WARDROBE WITH SPRITE CARDS & 48 COLORS */}
          {editorTab === "clothes" && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
              {/* Grouped 15-Slot Selector */}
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

              {/* Inline 48-Swatch Color Palette + Free Color Picker */}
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

              {/* Counter + Clear + Search Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs">
                <span className="font-bold text-sky-200">
                  {t("adminDpAiCatalogCount", { count: slotItems.length })}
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
                  <label className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1">
                    <Search className="h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={slotSearch}
                      onChange={(e) => setSlotSearch(e.target.value)}
                      placeholder={t("shopSearchPlaceholder")}
                      className="w-36 bg-transparent text-xs text-white outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Full Visual Sprite Grid */}
              <div className="grid max-h-[380px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {slotItems.map((item) => {
                  const active =
                    activeStyleForSlot().toLowerCase() === item.styleKey.toLowerCase();
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item.styleKey)}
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
                            style={{ color: RARITY_COLORS[item.rarity] }}
                          >
                            {RARITY_LABELS[item.rarity]}
                          </div>
                        </div>
                      </div>
                      {active && <Check className="h-4 w-4 shrink-0 text-lime-400" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: TRANSFORMATION STUDIO */}
          {editorTab === "transform" && (
            <div className="space-y-4 rounded-2xl border border-purple-500/40 bg-slate-900/80 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[11px] font-black uppercase text-purple-300">
                    {t("creatorTransformName")}
                  </span>
                  <input
                    type="text"
                    maxLength={26}
                    value={draft.transformation.name}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        transformation: { ...d.transformation, name: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-purple-400/50 bg-slate-950 px-3 py-2 text-sm font-bold text-white"
                  />
                </label>

                <div className="space-y-2">
                  <label className="block">
                    <span className="text-[10px] font-bold uppercase text-amber-300">
                      {t("creatorPowerVal", {
                        val: draft.transformation.powerMultiplier.toFixed(2),
                      })}
                    </span>
                    <input
                      type="range"
                      min={1.15}
                      max={1.8}
                      step={0.05}
                      value={draft.transformation.powerMultiplier}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          transformation: {
                            ...d.transformation,
                            powerMultiplier: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold uppercase text-sky-300">
                      {t("creatorSpeedVal", {
                        val: draft.transformation.speedMultiplier.toFixed(2),
                      })}
                    </span>
                    <input
                      type="range"
                      min={1.05}
                      max={1.4}
                      step={0.05}
                      value={draft.transformation.speedMultiplier}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          transformation: {
                            ...d.transformation,
                            speedMultiplier: Number(e.target.value),
                          },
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
                      value={draft.transformation.irisColor}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          transformation: { ...d.transformation, irisColor: e.target.value },
                        }))
                      }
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
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          transformation: { ...d.transformation, irisColor: hex },
                        }))
                      }
                      className={`h-6 w-6 rounded border-2 ${
                        draft.transformation.irisColor.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-amber-300"
                          : "border-white/50"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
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
                <label className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={slotSearch}
                    onChange={(e) => setSlotSearch(e.target.value)}
                    placeholder={t("shopSearchPlaceholder")}
                    className="w-36 bg-transparent text-xs text-white outline-none"
                  />
                </label>
              </div>

              {/* Transform Color Palette */}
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

              <div className="grid max-h-[300px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {slotItems.map((item) => {
                  const active =
                    activeStyleForSlot().toLowerCase() === item.styleKey.toLowerCase();
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item.styleKey)}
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
        </div>
      </div>
    </div>
  );
}
