// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Brain, Cpu, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  BODY_STYLE_OPTIONS,
  FACE_STYLE_FRAMES,
  HUB_BG_URL,
  STANCE_STYLE_OPTIONS,
} from "@/lib/ryoki-arena/asset-manifest";
import {
  COSMETIC_CATALOG,
  DEFAULT_APPEARANCE,
  DEFAULT_CUSTOM_AIS,
  DEFAULT_LOADOUT,
  DEFAULT_TRANSFORMATION,
  SPECIAL_TECHNIQUES,
  ULTIMATE_TECHNIQUES,
  WEAPONS,
  WEAPON_ORDER,
} from "@/lib/ryoki-arena/catalog";
import { drawPixelFighter, preloadDragonPixelAssets } from "@/lib/ryoki-arena/pixel-renderer";
import type {
  AiRole,
  CustomAiFighterDef,
  SpecialTechId,
  UltimateTechId,
  WeaponId,
} from "@/lib/ryoki-arena/types";

interface AdminAiStudioTabProps {
  ais: CustomAiFighterDef[];
  onAisChange: (ais: CustomAiFighterDef[]) => void;
  onToast: (msg: string) => void;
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
  const [draft, setDraft] = useState<CustomAiFighterDef>(() => ({
    ...(ais[0] ?? DEFAULT_CUSTOM_AIS[0]!),
  }));
  const [previewTx, setPreviewTx] = useState(false);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const hairs = useMemo(() => COSMETIC_CATALOG.filter((c) => c.slot === "hair"), []);
  const tops = useMemo(() => COSMETIC_CATALOG.filter((c) => c.slot === "top"), []);
  const overtops = useMemo(() => COSMETIC_CATALOG.filter((c) => c.slot === "overtop"), []);
  const overalls = useMemo(() => COSMETIC_CATALOG.filter((c) => c.slot === "overall"), []);
  const bottoms = useMemo(() => COSMETIC_CATALOG.filter((c) => c.slot === "bottom"), []);
  const backs = useMemo(() => COSMETIC_CATALOG.filter((c) => c.slot === "back"), []);
  const auras = useMemo(() => COSMETIC_CATALOG.filter((c) => c.slot === "aura"), []);

  useEffect(() => {
    preloadDragonPixelAssets();
  }, []);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const bgImg = new Image();
    bgImg.src = HUB_BG_URL;
    const render = (now: number) => {
      const c = canvasRef.current;
      if (c) {
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, c.width, c.height);
          if (bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.drawImage(bgImg, 0, 0, c.width, c.height);
            ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
            ctx.fillRect(0, 0, c.width, c.height);
          }
          drawPixelFighter(ctx, {
            x: c.width / 2,
            y: c.height - 26,
            facing: 1,
            state: previewTx ? "charge" : "idle",
            time: (now - start) / 1000,
            scale: 3.1,
            appearance: draft.appearance,
            transformation: draft.transformation,
            transformed: previewTx,
            charging: previewTx,
            weapon: draft.weapon,
            auraIntensity: previewTx ? 0.95 : 0.45,
          });
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [draft, previewTx]);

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
      if (data.ai) setDraft(data.ai);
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
      setDraft(data.customAis[0] ?? makeBlankAi());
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-lg font-black uppercase sm:text-xl">
            <Cpu className="h-5 w-5 text-amber-300" />
            {t("adminDpAiTitle")}
          </h2>
          <p className="text-xs text-sky-200">{t("adminDpAiDesc")}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDraft(makeBlankAi())}
            className="ra-btn-pill ra-btn-violet inline-flex items-center gap-1.5 px-4 py-1.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            {t("adminDpAiNew")}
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

      <div className="grid gap-5 lg:grid-cols-[240px_250px_1fr]">
        {/* Left: AI Roster List */}
        <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/90 p-3">
          <div className="text-[11px] font-black uppercase text-amber-300">
            {t("adminDpAiListCount", { count: ais.length })}
          </div>
          <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
            {ais.map((ai) => (
              <button
                key={ai.id}
                type="button"
                onClick={() => setDraft({ ...ai })}
                className={`w-full rounded-xl border-2 p-2.5 text-left transition ${
                  draft.id === ai.id
                    ? "border-amber-400 bg-amber-950/45"
                    : "border-slate-800 bg-slate-900/90 hover:border-sky-400"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-black text-white">{ai.name}</span>
                  <span className="rounded bg-purple-600/30 px-1.5 py-0.5 text-[9px] font-black uppercase text-purple-200">
                    {t("adminDpAiIqShort", { level: ai.aiLevel })}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] font-bold text-sky-300">{ai.title}</div>
                <div className="mt-1 text-[9px] font-bold text-slate-400">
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

        {/* Center: Live Preview Canvas + Intelligence Gauge */}
        <div className="flex flex-col items-center rounded-xl border border-sky-400/50 bg-slate-950/90 p-3.5">
          <canvas
            ref={canvasRef}
            width={220}
            height={250}
            className="ra-pixel-canvas w-full rounded-lg border-2 border-amber-400/70"
          />
          <button
            type="button"
            onClick={() => setPreviewTx((v) => !v)}
            className="ra-btn-pill ra-btn-violet mt-2.5 flex w-full items-center justify-center gap-1.5 py-1.5 text-[11px]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {previewTx ? t("creatorPreviewTx") : t("creatorPreviewBase")}
          </button>

          {/* Tactical Intelligence Slider */}
          <div className="mt-4 w-full rounded-xl border border-purple-400/50 bg-purple-950/30 p-3">
            <div className="flex items-center justify-between text-xs font-black text-purple-200">
              <span className="flex items-center gap-1">
                <Brain className="h-4 w-4 text-amber-300" />
                {t("adminDpAiIqLabel")}
              </span>
              <span className="text-amber-300">{`${draft.aiLevel} / 10`}</span>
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

        {/* Right: Identity, Stats, Loadout & Appearance */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/90 p-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-amber-300">
                {t("adminDpAiNameLabel")}
              </span>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("adminDpAiTitleLabel")}
              </span>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-purple-300">
                {t("adminDpAiRoleLabel")}
              </span>
              <select
                value={draft.role}
                onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value as AiRole }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
              >
                <option value="pvp_bot">{t("adminDpRolePvp")}</option>
                <option value="br_bot">{t("adminDpRoleBr")}</option>
                <option value="boss">{t("adminDpRoleBoss")}</option>
                <option value="rival">{t("adminDpRoleRival")}</option>
              </select>
            </label>
          </div>

          {/* Stats Editor */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-emerald-300">{t("hp")}</span>
              <input
                type="number"
                min={60}
                max={2500}
                step={10}
                value={draft.hp}
                onChange={(e) => setDraft((d) => ({ ...d, hp: Number(e.target.value) || 150 }))}
                className="mt-1 w-full rounded border border-emerald-500/40 bg-slate-900 px-2.5 py-1.5 font-bold text-emerald-200"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-orange-300">{t("force")}</span>
              <input
                type="number"
                min={1}
                max={25}
                step={0.25}
                value={draft.force}
                onChange={(e) => setDraft((d) => ({ ...d, force: Number(e.target.value) || 3 }))}
                className="mt-1 w-full rounded border border-orange-500/40 bg-slate-900 px-2.5 py-1.5 font-bold text-orange-200"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">{t("speed")}</span>
              <input
                type="number"
                min={1}
                max={15}
                value={draft.speed}
                onChange={(e) => setDraft((d) => ({ ...d, speed: Number(e.target.value) || 3 }))}
                className="mt-1 w-full rounded border border-sky-500/40 bg-slate-900 px-2.5 py-1.5 font-bold text-sky-200"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-amber-300">{t("ki")}</span>
              <input
                type="number"
                min={10}
                max={200}
                step={5}
                value={draft.ki}
                onChange={(e) => setDraft((d) => ({ ...d, ki: Number(e.target.value) || 30 }))}
                className="mt-1 w-full rounded border border-amber-500/40 bg-slate-900 px-2.5 py-1.5 font-bold text-amber-200"
              />
            </label>
          </div>

          {/* Weapon & Loadout */}
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-slate-300">
                {t("adminDpAiWeapon")}
              </span>
              <select
                value={draft.weapon}
                onChange={(e) => setDraft((d) => ({ ...d, weapon: e.target.value as WeaponId }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white"
              >
                <option value="none">{t("skillsNoWeapon")}</option>
                {WEAPON_ORDER.map((w) => (
                  <option key={w} value={w}>
                    {WEAPONS[w].shortName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("creatorSpecial1")}
              </span>
              <select
                value={draft.loadout.special1}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    loadout: { ...d.loadout, special1: e.target.value as SpecialTechId },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white"
              >
                {SPECIAL_TECHNIQUES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("creatorSpecial2")}
              </span>
              <select
                value={draft.loadout.special2}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    loadout: { ...d.loadout, special2: e.target.value as SpecialTechId },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white"
              >
                {SPECIAL_TECHNIQUES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-amber-300">
                {t("creatorUltimate")}
              </span>
              <select
                value={draft.loadout.ultimate}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    loadout: { ...d.loadout, ultimate: e.target.value as UltimateTechId },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-amber-200"
              >
                {ULTIMATE_TECHNIQUES.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Physique, Stance, Face & Outfit Customization */}
          <div className="grid gap-3 border-t border-slate-800 pt-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-amber-300">
                {t("creatorBodyLabel")}
              </span>
              <select
                value={draft.appearance.bodyStyle}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    appearance: { ...d.appearance, bodyStyle: Number(e.target.value) as 0 | 1 | 2 },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white"
              >
                {BODY_STYLE_OPTIONS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("creatorStanceLabel")}
              </span>
              <select
                value={draft.appearance.stanceStyle ?? 0}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    appearance: {
                      ...d.appearance,
                      stanceStyle: Number(e.target.value) as 0 | 1 | 2 | 3,
                    },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white"
              >
                {STANCE_STYLE_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("creatorFaceLabel")}
              </span>
              <select
                value={draft.appearance.faceStyle}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    appearance: { ...d.appearance, faceStyle: Number(e.target.value) },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white"
              >
                {FACE_STYLE_FRAMES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                label: t("slotHair"),
                items: hairs,
                style: draft.appearance.hairStyle,
                color: draft.appearance.hairColor,
                setStyle: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, hairStyle: v } })),
                setColor: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, hairColor: v } })),
              },
              {
                label: t("slotTop"),
                items: tops,
                style: draft.appearance.topStyle,
                color: draft.appearance.topColor,
                setStyle: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, topStyle: v } })),
                setColor: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, topColor: v } })),
              },
              {
                label: t("slotOvertop"),
                items: overtops,
                style: draft.appearance.overtopStyle,
                color: draft.appearance.overtopColor,
                setStyle: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, overtopStyle: v } })),
                setColor: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, overtopColor: v } })),
              },
              {
                label: t("slotOverall"),
                items: overalls,
                style: draft.appearance.overallStyle,
                color: draft.appearance.overallColor,
                setStyle: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, overallStyle: v } })),
                setColor: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, overallColor: v } })),
              },
              {
                label: t("slotBottom"),
                items: bottoms,
                style: draft.appearance.bottomStyle,
                color: draft.appearance.bottomColor,
                setStyle: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, bottomStyle: v } })),
                setColor: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, bottomColor: v } })),
              },
              {
                label: t("slotBack"),
                items: backs,
                style: draft.appearance.backStyle,
                color: draft.appearance.backColor,
                setStyle: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, backStyle: v } })),
                setColor: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, backColor: v } })),
              },
              {
                label: t("slotAura"),
                items: auras,
                style: draft.appearance.auraStyle,
                color: draft.appearance.auraColor,
                setStyle: (v: string) =>
                  setDraft((d) => ({ ...d, appearance: { ...d.appearance, auraStyle: v } })),
                setColor: (v: string) =>
                  setDraft((d) => ({
                    ...d,
                    appearance: { ...d.appearance, auraColor: v, kiBlastColor: v },
                  })),
              },
            ].map((row) => (
              <div key={row.label} className="rounded-lg border border-slate-800 bg-slate-900 p-2">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-300">
                    {row.label}
                  </span>
                  <input
                    type="color"
                    value={row.color}
                    onChange={(e) => row.setColor(e.target.value)}
                    className="h-4 w-6 cursor-pointer rounded bg-transparent"
                  />
                </div>
                <select
                  value={row.style}
                  onChange={(e) => row.setStyle(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-white"
                >
                  {row.items.map((it) => (
                    <option key={it.id} value={it.styleKey}>
                      {it.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
