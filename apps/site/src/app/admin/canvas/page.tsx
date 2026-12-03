"use client";

import { LoadingText } from "@/components/LoadingText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  Alimentation,
  AlimentationCoupee,
  Chargement,
  Corbeille,
  Croix,
  Enregistrer,
  Illustration,
  Palette,
  Plus,
  Rafraichir,
  Telecharger,
} from "@aphrody/shenron-ui/icones";
import { type FormEvent, type ReactNode, useMemo, useState } from "react";
import { Sketch } from "@uiw/react-color";
import { api, proxyAsset } from "@/lib/admin-api";
import { botAsset } from "@/lib/bot-assets";
import { canvasPreviewParams, isCanvasMemberId } from "@/lib/canvas-preview";
import { UserSelect } from "@/components/admin/UserSelect";
import { CANVAS_PREVIEW_CACHE_MS, CanvasPreviewImage } from "@/components/admin/CanvasPreviewImage";

/** Example values shown as placeholders in the theme form (data, not language). */
const THEME_EXAMPLE = {
  id: "goku",
  name: "Goku",
  textShadow: "rgba(0,0,0,0.8)",
  bgFile: "assets/banners/banner-09.png",
} as const;

interface CanvasDef {
  id: string;
  name: string;
  description: string;
  url: string;
  params: string[];
}

interface DiscordMember {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
}

interface CardTheme {
  id: string;
  name: string;
  accent: string;
  aura: string;
  bgGrad1: string;
  bgGrad2: string;
  bgGrad3: string;
  bgFile: string | null;
  textShadow: string;
  overlayOpacity: number;
  tintStrength: number;
  gradientAngle: number;
  enabled: boolean;
}

interface AssetFile {
  path: string;
  url: string;
  name: string;
}

interface AssetListResponse {
  dir: string;
  dirs: string[];
  count: number;
  files: AssetFile[];
}

/** Asset folders with a translated label (`adminCanvas.assetDirs.*`); others show their name. */
const ASSET_DIRS = new Set(["banners", "backgrounds", "cards", "dbz", "ext", "sanctions", "wiki"]);

const PROFILE_THEMES = ["default", "goku", "vegeta", "kaio", "ssj", "blue", "rose", "ultra"];

/** Canvases with a translated description (`adminCanvas.descriptions.*`); others use the bot's. */
const DESCRIBED_CANVASES = new Set(["profile", "scan", "scouter", "fusion", "leaderboard"]);

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`font-saiyan text-sm uppercase tracking-wider px-4 py-2 -mb-px border-b-2 transition-colors ${
        active
          ? "border-dbz-orange text-dbz-orange"
          : "border-transparent text-white/50 hover:text-white/70"
      }`}
    >
      {children}
    </button>
  );
}

export default function CanvasPage() {
  const t = useTranslations("adminCanvas");
  const [tab, setTab] = useState<"preview" | "themes" | "gallery">("preview");

  const list = useQuery({
    queryKey: ["canvas", "list"],
    queryFn: () => api.get<{ canvases: CanvasDef[] }>("/canvas/list"),
  });

  const members = useQuery({
    queryKey: ["discord", "members"],
    queryFn: () => api.get<{ members: DiscordMember[] }>("/discord/members?limit=200"),
  });

  const [selected, setSelected] = useState("profile");

  const sampleUserId = useMemo(
    () => canvasPreviewParams("profile", members.data?.members ?? []).userId ?? "",
    [members.data],
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("title")}</h1>
        <p className="text-sm text-white/60 mb-1">{t("intro")}</p>
        <p className="text-xs text-white/50 uppercase tracking-widest">
          {t("renderNote", { seconds: CANVAS_PREVIEW_CACHE_MS / 1000 })}
        </p>
      </header>

      <div className="flex gap-2 border-b border-dbz-border">
        <TabBtn active={tab === "preview"} onClick={() => setTab("preview")}>
          {t("tabPreview")}
        </TabBtn>
        <TabBtn active={tab === "themes"} onClick={() => setTab("themes")}>
          {t("tabThemes")}
        </TabBtn>
        <TabBtn active={tab === "gallery"} onClick={() => setTab("gallery")}>
          {t("tabGallery")}
        </TabBtn>
      </div>

      {tab === "preview" && (
        <PreviewSection
          list={list.data?.canvases ?? []}
          isLoading={list.isLoading}
          isError={list.isError}
          members={members.data?.members ?? []}
          selected={selected}
          setSelected={setSelected}
        />
      )}
      {tab === "themes" && <ThemesSection sampleUserId={sampleUserId} />}
      {tab === "gallery" && <AssetGallery />}
    </div>
  );
}

function PreviewSection({
  list,
  isLoading,
  isError,
  members,
  selected,
  setSelected,
}: {
  list: CanvasDef[];
  isLoading: boolean;
  isError: boolean;
  members: DiscordMember[];
  selected: string;
  setSelected: (id: string) => void;
}) {
  const t = useTranslations("adminCanvas");
  if (isLoading)
    return (
      <div className="dbz-panel p-8 text-center">
        <p className="font-saiyan text-dbz-orange text-xl mb-2">
          <LoadingText />
        </p>
        <p className="text-sm text-white/50">{t("listLoading")}</p>
      </div>
    );

  if (isError)
    return (
      <div className="dbz-panel p-8 text-center border-l-4 border-red-500">
        <p className="font-saiyan text-red-400 text-xl mb-2">{t("errorTitle")}</p>
        <p className="text-sm text-white/50">{t("listError")}</p>
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="dbz-panel p-4">
        <p className="text-xs text-white/50 uppercase tracking-widest mb-3">{t("chooseType")}</p>
        <div className="flex flex-wrap gap-2">
          {list.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelected(c.id)}
              className={`dbz-button !text-sm !py-1.5 !px-4 ${selected === c.id ? "" : "opacity-50 hover:opacity-80"}`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {list
        .filter((c) => c.id === selected)
        .map((c) => (
          <CanvasPreview key={c.id} def={c} members={members} />
        ))}
    </div>
  );
}

// ── Édition des thèmes de carte ──────────────────────────────────────────────

const EMPTY_THEME: CardTheme = {
  id: "",
  name: "",
  accent: "#F3E603",
  aura: "#D67711",
  bgGrad1: "#550000",
  bgGrad2: "#D67711",
  bgGrad3: "#1a0a00",
  bgFile: null,
  textShadow: "rgba(0,0,0,0.8)",
  overlayOpacity: 0.78,
  tintStrength: 0.08,
  gradientAngle: 135,
  enabled: true,
};

// Palette DBZ pour les presets des color pickers.
const DBZ_PRESETS = [
  "#F3E603",
  "#F85B1A",
  "#2955DC",
  "#FA0011",
  "#FFD700",
  "#00E5FF",
  "#FF4FB0",
  "#E5E9F0",
  "#9013FE",
  "#22c55e",
  "#000000",
  "#FFFFFF",
];

function ThemesSection({ sampleUserId }: { sampleUserId: string }) {
  const t = useTranslations("adminCanvas");
  const qc = useQueryClient();
  const [editing, setEditing] = useState<CardTheme | null>(null);
  const [creating, setCreating] = useState(false);

  const themes = useQuery({
    queryKey: ["card-themes"],
    queryFn: () => api.get<{ rows: CardTheme[] }>("/card-themes"),
  });

  const rows = themes.data?.rows ?? [];

  const closeEditor = () => {
    setEditing(null);
    setCreating(false);
  };
  const onSaved = () => {
    qc.invalidateQueries({ queryKey: ["card-themes"] });
    closeEditor();
  };

  return (
    <div className="space-y-4">
      <div className="dbz-panel p-4 flex items-center gap-3">
        <Palette className="h-5 w-5 text-dbz-orange" />
        <div className="flex-1">
          <p className="font-saiyan text-dbz-yellow text-sm uppercase">{t("themesHeading")}</p>
          <p className="text-xs text-white/50">{t("themesIntro")}</p>
        </div>
        <button
          type="button"
          className="dbz-button !text-xs !py-1.5 !px-3 flex items-center gap-1.5"
          onClick={() => setCreating(true)}
        >
          <Plus className="h-3 w-3" /> {t("newTheme")}
        </button>
      </div>

      {themes.isLoading && (
        <div className="flex items-center gap-2 text-white/50 text-sm">
          <Chargement className="h-4 w-4 animate-spin" /> {t("themesLoading")}
        </div>
      )}
      {themes.isError && (
        <div className="dbz-panel p-4 border-l-4 border-red-500 text-sm text-white/50">
          {t("themesError")}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => (
          <ThemeCard
            key={row.id}
            theme={row}
            sampleUserId={sampleUserId}
            onEdit={() => setEditing(row)}
          />
        ))}
        {!themes.isLoading && rows.length === 0 && (
          <div className="dbz-panel p-6 col-span-full text-center text-sm text-white/50">
            {t("themesEmpty")}
          </div>
        )}
      </div>

      {(editing || creating) && (
        <ThemeEditor
          theme={editing}
          sampleUserId={sampleUserId}
          onClose={closeEditor}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}

function ThemeCard({
  theme,
  sampleUserId,
  onEdit,
}: {
  theme: CardTheme;
  sampleUserId: string;
  onEdit: () => void;
}) {
  const t = useTranslations("adminCanvas");
  const previewUrl = sampleUserId
    ? proxyAsset(`/canvas/profile/${sampleUserId}?theme=${encodeURIComponent(theme.id)}`)
    : "";

  return (
    <div className={`dbz-panel p-3 space-y-2 ${theme.enabled ? "" : "opacity-50"}`}>
      <div className="flex items-center gap-2">
        <span className="font-saiyan text-dbz-yellow text-sm uppercase truncate">{theme.name}</span>
        {!theme.enabled && (
          <span className="text-[10px] uppercase text-red-400 border border-red-500/40 rounded px-1">
            {t("hidden")}
          </span>
        )}
        <code className="ml-auto text-[10px] text-white/50">{theme.id}</code>
      </div>
      <div className="flex gap-1">
        {Object.entries({
          accent: theme.accent,
          aura: theme.aura,
          bgGrad1: theme.bgGrad1,
          bgGrad2: theme.bgGrad2,
          bgGrad3: theme.bgGrad3,
        }).map(([key, c]) => (
          <span
            key={key}
            className="h-4 flex-1 rounded-sm border border-black/30"
            style={{ background: c }}
            title={c}
          />
        ))}
      </div>
      {previewUrl && (
        <CanvasPreviewImage
          src={previewUrl}
          alt={theme.name}
          profile
          className="w-full rounded border border-dbz-border"
        />
      )}
      <button
        type="button"
        className="dbz-button-ghost !text-xs !py-1 !px-3 w-full"
        onClick={onEdit}
      >
        {t("edit")}
      </button>
    </div>
  );
}

/** Pastille couleur + popover Sketch (@uiw/react-color) : saturation, teinte,
 *  champs HEX/RGB, presets DBZ + eyedropper natif. Stocke du hex 6 digits. */
function SwatchPicker({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const valid = /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000";

  return (
    <div>
      {label && (
        <label className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1">
          {label}
        </label>
      )}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-2 border-2 border-dbz-border bg-dbz-bg p-1.5 hover:border-dbz-orange transition-colors"
        >
          <span
            className="h-6 w-6 shrink-0 rounded border border-black/40"
            style={{ background: valid }}
          />
          <code className="text-xs font-mono text-white/70">{value}</code>
        </button>
        {open && (
          <>
            <button
              type="button"
              aria-label={tCommon("close")}
              className="fixed inset-0 z-40 cursor-default"
              onClick={() => setOpen(false)}
            />
            <div className="absolute left-0 top-full z-50 mt-1">
              <Sketch
                color={valid}
                disableAlpha
                presetColors={DBZ_PRESETS}
                onChange={(c: { hex: string }) => onChange(c.hex)}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Éditeur de dégradé 3 stops : barre d'aperçu CSS orientée par l'angle +
 *  3 pastilles éditables + slider d'angle. Reflète exactement le rendu carte. */
function GradientBar({
  stops,
  angle,
  onStop,
  onAngle,
}: {
  stops: [string, string, string];
  angle: number;
  onStop: (i: 0 | 1 | 2, v: string) => void;
  onAngle: (deg: number) => void;
}) {
  const t = useTranslations("adminCanvas");
  return (
    <div className="space-y-2">
      <div
        className="h-10 w-full rounded border-2 border-dbz-border"
        style={{
          background: `linear-gradient(${angle}deg, ${stops[0]} 0%, ${stops[1]} 50%, ${stops[2]} 100%)`,
        }}
      />
      <div className="grid grid-cols-3 gap-2">
        <SwatchPicker value={stops[0]} onChange={(v) => onStop(0, v)} />
        <SwatchPicker value={stops[1]} onChange={(v) => onStop(1, v)} />
        <SwatchPicker value={stops[2]} onChange={(v) => onStop(2, v)} />
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-widest text-dbz-blue-light">
          {t("angle", { angle })}
        </span>
        <input
          type="range"
          min={0}
          max={360}
          value={angle}
          onChange={(e) => onAngle(Number(e.target.value))}
          className="flex-1 accent-dbz-orange"
        />
      </div>
      <p className="text-[10px] text-white/50">{t("gradientNote")}</p>
    </div>
  );
}

/** Slider 0-1 (ou plage custom) avec label et valeur, pour overlay/teinte. */
function RangeField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
}) {
  return (
    <div>
      <label className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1">
        <span>{label}</span>
        <span className="text-dbz-yellow">{format ? format(value) : value}</span>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-dbz-orange"
      />
      {hint && <p className="mt-0.5 text-[10px] text-white/50">{hint}</p>}
    </div>
  );
}

function ThemeEditor({
  theme,
  sampleUserId,
  onClose,
  onSaved,
}: {
  theme: CardTheme | null;
  sampleUserId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("adminCanvas");
  const tCommon = useTranslations("common");
  const isCreate = !theme;
  const [draft, setDraft] = useState<CardTheme>(theme ?? EMPTY_THEME);
  const [error, setError] = useState<string | null>(null);
  const [bust, setBust] = useState(0);
  const [picker, setPicker] = useState(false);

  const set = (patch: Partial<CardTheme>) => setDraft({ ...draft, ...patch });

  const save = useMutation({
    mutationFn: async (payload: CardTheme) => {
      if (isCreate) return api.post("/card-themes", payload);
      return api.put(`/card-themes/${encodeURIComponent(payload.id)}`, payload);
    },
    onSuccess: () => {
      // La carte rendue lit la DB : on rafraîchit l'aperçu après écriture.
      setBust((b) => b + 1);
      onSaved();
    },
    onError: (err) => setError((err as Error).message),
  });

  const del = useMutation({
    mutationFn: () => api.delete(`/card-themes/${encodeURIComponent(draft.id)}`),
    onSuccess: onSaved,
    onError: (err) => setError((err as Error).message),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!draft.id || !draft.name) {
      setError(t("requiredFields"));
      return;
    }
    if (!/^[a-z0-9_-]+$/.test(draft.id)) {
      setError(t("invalidSlug"));
      return;
    }
    save.mutate(draft);
  };

  const previewUrl =
    sampleUserId && !isCreate
      ? proxyAsset(
          `/canvas/profile/${sampleUserId}?theme=${encodeURIComponent(draft.id)}&_=${bust}`,
        )
      : "";

  return (
    <>
      {picker && (
        <AssetPickerModal
          onPick={(path) => set({ bgFile: path })}
          onClose={() => setPicker(false)}
        />
      )}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur">
        <form
          onSubmit={submit}
          className="dbz-panel w-full max-w-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto"
        >
          <div className="flex items-center gap-2">
            <h3 className="font-saiyan text-dbz-orange text-lg uppercase">
              {isCreate ? t("newTheme") : t("editTheme", { name: draft.name })}
            </h3>
            <button
              aria-label={tCommon("close")}
              type="button"
              onClick={onClose}
              className="ml-auto dbz-button-ghost !px-2 !py-1"
            >
              <Croix className="h-4 w-4" />
            </button>
          </div>

          {error && (
            <div className="rounded border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-400">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="page-identifiant-slug"
                className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1"
              >
                {t("slug")}
              </label>
              <input
                id="page-identifiant-slug"
                className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-xs font-mono disabled:opacity-50"
                value={draft.id}
                disabled={!isCreate}
                onChange={(e) => set({ id: e.target.value })}
                placeholder={THEME_EXAMPLE.id}
              />
            </div>
            <div>
              <label
                htmlFor="page-nom-affiche"
                className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1"
              >
                {t("displayName")}
              </label>
              <input
                id="page-nom-affiche"
                className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-sm"
                value={draft.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder={THEME_EXAMPLE.name}
              />
            </div>

            <SwatchPicker
              label={t("accent")}
              value={draft.accent}
              onChange={(v) => set({ accent: v })}
            />
            <SwatchPicker label={t("aura")} value={draft.aura} onChange={(v) => set({ aura: v })} />

            <div>
              <span className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1">
                {t("visibility")}
              </span>
              <button
                type="button"
                onClick={() => set({ enabled: !draft.enabled })}
                className={`w-full flex items-center justify-center gap-1.5 p-2 text-sm border-2 ${
                  draft.enabled
                    ? "border-dbz-orange text-dbz-orange"
                    : "border-dbz-border text-white/50"
                }`}
              >
                {draft.enabled ? (
                  <>
                    <Alimentation className="h-3 w-3" /> {t("active")}
                  </>
                ) : (
                  <>
                    <AlimentationCoupee className="h-3 w-3" /> {t("hidden")}
                  </>
                )}
              </button>
            </div>

            <div>
              <label
                htmlFor="page-ombre-de-texte-rgba"
                className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1"
              >
                {t("textShadow")}
              </label>
              <input
                id="page-ombre-de-texte-rgba"
                className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-xs font-mono"
                value={draft.textShadow}
                onChange={(e) => set({ textShadow: e.target.value })}
                placeholder={THEME_EXAMPLE.textShadow}
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1">
                {t("gradient")}
              </span>
              <GradientBar
                stops={[draft.bgGrad1, draft.bgGrad2, draft.bgGrad3]}
                angle={draft.gradientAngle}
                onStop={(i, v) =>
                  set(i === 0 ? { bgGrad1: v } : i === 1 ? { bgGrad2: v } : { bgGrad3: v })
                }
                onAngle={(deg) => set({ gradientAngle: deg })}
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1">
                {t("backgroundImage")}
                <span className="ml-1 normal-case text-white/50">{t("backgroundImageHint")}</span>
              </span>
              <div className="flex gap-1.5">
                <input
                  className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-xs font-mono"
                  value={draft.bgFile ?? ""}
                  onChange={(e) => set({ bgFile: e.target.value || null })}
                  placeholder={THEME_EXAMPLE.bgFile}
                />
                <button
                  type="button"
                  onClick={() => setPicker(true)}
                  className="dbz-button-ghost !text-xs !py-1 !px-3 shrink-0 flex items-center gap-1.5"
                >
                  <Illustration className="h-3 w-3" /> {t("browse")}
                </button>
                {draft.bgFile && (
                  <button
                    type="button"
                    onClick={() => set({ bgFile: null })}
                    className="dbz-button-ghost !text-xs !py-1 !px-2 shrink-0 !text-red-400"
                    title={t("removeBackground")}
                  >
                    <Croix className="h-3 w-3" />
                  </button>
                )}
              </div>
              {draft.bgFile && (
                <img
                  src={botAsset(draft.bgFile)}
                  alt={t("selectedBackground")}
                  className="mt-2 h-20 w-full rounded border border-dbz-border object-cover"
                />
              )}
            </div>

            {/* Réglages fins du rendu (n'ont d'effet qu'avec une image de fond) */}
            <RangeField
              label={t("overlay")}
              value={draft.overlayOpacity}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => set({ overlayOpacity: v })}
              format={(v) => `${Math.round(v * 100)}%`}
              hint={t("overlayHint")}
            />
            <RangeField
              label={t("tint")}
              value={draft.tintStrength}
              min={0}
              max={0.4}
              step={0.01}
              onChange={(v) => set({ tintStrength: v })}
              format={(v) => `${Math.round(v * 100)}%`}
              hint={t("tintHint")}
            />
          </div>

          {/* Aperçu live (reflète l'état enregistré) */}
          {previewUrl ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] text-white/50 uppercase tracking-widest">
                  {t("savedPreview")}
                </p>
                <button
                  type="button"
                  onClick={() => setBust((b) => b + 1)}
                  className="dbz-button-ghost !text-[10px] !py-0.5 !px-2 flex items-center gap-1"
                >
                  <Rafraichir className="h-3 w-3" /> {t("refresh")}
                </button>
              </div>
              <CanvasPreviewImage
                src={previewUrl}
                alt={draft.name}
                profile
                className="w-full rounded border border-dbz-border"
              />
              <p className="mt-1 text-[10px] text-white/50">{t("saveToPreview")}</p>
            </div>
          ) : (
            isCreate && <p className="text-[10px] text-white/50">{t("previewAfterCreate")}</p>
          )}

          <div className="flex items-center gap-2 border-t border-dbz-border pt-3">
            <button
              type="submit"
              disabled={save.isPending}
              className="dbz-button !text-xs !py-1.5 !px-4 flex items-center gap-1.5"
            >
              <Enregistrer className="h-3 w-3" />
              {save.isPending ? t("saving") : isCreate ? t("createTheme") : tCommon("save")}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="dbz-button-ghost !text-xs !py-1.5 !px-4"
            >
              {tCommon("cancel")}
            </button>
            {!isCreate && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(t("confirmDelete", { name: draft.name }))) del.mutate();
                }}
                disabled={del.isPending}
                className="ml-auto dbz-button-ghost !text-xs !py-1.5 !px-3 flex items-center gap-1.5 !text-red-400"
              >
                <Corbeille className="h-3 w-3" /> {t("delete")}
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  );
}

// ── Galerie d'assets ─────────────────────────────────────────────────────────

/**
 * Grille d'images d'un dossier d'assets du bot. Mode picker si `onPick` fourni
 * (clic = sélection), sinon clic = copie du chemin relatif. Images chargées en
 * direct depuis le bot (botAsset → bot.dragonballfr.com/assets/, public, sans auth).
 */
function AssetGrid({ dir, onPick }: { dir: string; onPick?: (path: string) => void }) {
  const t = useTranslations("adminCanvas");
  const [copied, setCopied] = useState<string | null>(null);

  const assets = useQuery({
    queryKey: ["assets", dir],
    queryFn: () => api.get<AssetListResponse>(`/assets/list?dir=${encodeURIComponent(dir)}`),
  });

  const files = assets.data?.files ?? [];

  const handleClick = (path: string) => {
    if (onPick) {
      onPick(path);
      return;
    }
    navigator.clipboard?.writeText(path).then(
      () => {
        setCopied(path);
        setTimeout(() => setCopied(null), 1500);
        return undefined;
      },
      () => {},
    );
  };

  if (assets.isLoading)
    return (
      <div className="flex items-center gap-2 text-white/50 text-sm">
        <Chargement className="h-4 w-4 animate-spin" /> {t("imagesLoading")}
      </div>
    );
  if (assets.isError)
    return (
      <div className="dbz-panel p-4 border-l-4 border-red-500 text-sm text-white/50">
        {t("imagesError")}
      </div>
    );
  if (files.length === 0)
    return (
      <div className="dbz-panel p-6 text-center text-sm text-white/50">{t("imagesEmpty")}</div>
    );

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {files.map((f) => (
        <button
          key={f.path}
          type="button"
          onClick={() => handleClick(f.path)}
          title={onPick ? t("pickImage", { name: f.name }) : t("copyPath", { path: f.path })}
          className="group relative overflow-hidden rounded border border-dbz-border bg-black/30 text-left hover:border-dbz-orange transition-colors"
        >
          <img
            src={botAsset(f.path)}
            alt={f.name}
            className="aspect-video w-full object-cover"
            loading="lazy"
          />
          <div className="p-1.5">
            <code className="block truncate text-[10px] text-white/50">{f.name}</code>
          </div>
          {copied === f.path && (
            <span className="absolute inset-x-0 top-0 bg-emerald-600/90 text-center text-[10px] py-0.5 text-white">
              {t("pathCopied")}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function AssetGallery({ onPick }: { onPick?: (path: string) => void }) {
  const t = useTranslations("adminCanvas");
  const [dir, setDir] = useState(onPick ? "banners" : "banners");

  const list = useQuery({
    queryKey: ["assets", dir],
    queryFn: () => api.get<AssetListResponse>(`/assets/list?dir=${encodeURIComponent(dir)}`),
  });
  const dirs = list.data?.dirs ?? [...ASSET_DIRS];

  return (
    <div className="space-y-4">
      <div className="dbz-panel p-3 flex flex-wrap items-center gap-2">
        {dirs.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDir(d)}
            className={`dbz-button !text-xs !py-1 !px-3 ${dir === d ? "" : "opacity-50 hover:opacity-80"}`}
          >
            {ASSET_DIRS.has(d) ? t(`assetDirs.${d}`) : d}
            {list.data && dir === d ? ` (${list.data.count})` : ""}
          </button>
        ))}
        {!onPick && <span className="ml-auto text-[10px] text-white/50">{t("clickToCopy")}</span>}
      </div>
      <AssetGrid dir={dir} onPick={onPick} />
    </div>
  );
}

function AssetPickerModal({
  onPick,
  onClose,
}: {
  onPick: (path: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("adminCanvas");
  const tCommon = useTranslations("common");
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur">
      <div className="dbz-panel w-full max-w-4xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-2">
          <h3 className="font-saiyan text-dbz-orange text-lg uppercase">{t("chooseBackground")}</h3>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto dbz-button-ghost !px-2 !py-1"
            aria-label={tCommon("close")}
          >
            <Croix className="h-4 w-4" />
          </button>
        </div>
        <AssetGallery
          onPick={(path) => {
            onPick(path);
            onClose();
          }}
        />
      </div>
    </div>
  );
}

function CanvasPreview({ def, members }: { def: CanvasDef; members: DiscordMember[] }) {
  const t = useTranslations("adminCanvas");
  const [overrides, setParams] = useState<Record<string, string>>({});
  const params = useMemo(
    () => canvasPreviewParams(def.id, members, overrides),
    [def.id, members, overrides],
  );
  const [bust, setBust] = useState(0);

  const url = useMemo(() => buildUrl(def, params, bust), [def, params, bust]);
  const isValid = paramsValid(def, params);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Panneau paramètres */}
      <div className="dbz-panel p-5 space-y-4 lg:col-span-1">
        <div>
          <h3 className="font-saiyan text-dbz-yellow text-base uppercase mb-0.5">{def.name}</h3>
          <p className="text-xs text-white/50">
            {DESCRIBED_CANVASES.has(def.id) ? t(`descriptions.${def.id}`) : def.description}
          </p>
        </div>

        {def.id === "profile" && (
          <>
            <MemberField
              label={t("member")}
              value={params.userId ?? ""}
              onChange={(v) => setParams({ ...overrides, userId: v })}
            />
            <div>
              <label
                htmlFor="page-theme-de-carte"
                className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1"
              >
                {t("cardTheme")}
              </label>
              <select
                id="page-theme-de-carte"
                className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-sm"
                value={params.theme ?? "default"}
                onChange={(e) => setParams({ ...overrides, theme: e.target.value })}
              >
                {PROFILE_THEMES.map((themeId) => (
                  <option key={themeId} value={themeId}>
                    {themeId.charAt(0).toUpperCase() + themeId.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        {def.id === "scan" && (
          <MemberField
            label={t("memberToScan")}
            value={params.userId ?? ""}
            onChange={(v) => setParams({ ...overrides, userId: v })}
          />
        )}

        {def.id === "scouter" && (
          <>
            <MemberField
              label={t("scouterTarget")}
              value={params.userId ?? ""}
              onChange={(v) => setParams({ ...overrides, userId: v })}
            />
            <div>
              <label
                htmlFor="page-type-de-scouter"
                className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1"
              >
                {t("scouterType")}
              </label>
              <select
                id="page-type-de-scouter"
                className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-sm"
                value={params.type ?? "gay"}
                onChange={(e) => setParams({ ...overrides, type: e.target.value })}
              >
                <option value="gay">{t("scouterGay")}</option>
                <option value="raciste">{t("scouterRacist")}</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1">
                {t("percentage", { pct: params.pct ?? "50" })}
              </label>
              <input
                type="range"
                min="0"
                max="101"
                className="w-full accent-dbz-orange"
                value={params.pct ?? "50"}
                onChange={(e) => setParams({ ...overrides, pct: e.target.value })}
              />
            </div>
          </>
        )}

        {def.id === "fusion" && (
          <>
            <MemberField
              label={t("memberA")}
              value={params.a ?? ""}
              onChange={(v) => setParams({ ...overrides, a: v })}
            />
            <MemberField
              label={t("memberB")}
              value={params.b ?? ""}
              onChange={(v) => setParams({ ...overrides, b: v })}
            />
            <div>
              <label
                htmlFor="page-etat-de-la-fusion"
                className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1"
              >
                {t("fusionState")}
              </label>
              <select
                id="page-etat-de-la-fusion"
                className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-sm"
                value={params.state ?? "success"}
                onChange={(e) => setParams({ ...overrides, state: e.target.value })}
              >
                <option value="propose">{t("fusionPropose")}</option>
                <option value="success">{t("fusionSuccess")}</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="page-nom-de-fusion"
                className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1"
              >
                {t("fusionName")}
              </label>
              <input
                id="page-nom-de-fusion"
                className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-sm"
                value={params.name ?? ""}
                onChange={(e) => setParams({ ...overrides, name: e.target.value })}
                placeholder={t("fusionNamePlaceholder")}
              />
            </div>
          </>
        )}

        {def.id === "leaderboard" && (
          <>
            <div>
              <label
                htmlFor="page-classement"
                className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1"
              >
                {t("leaderboard")}
              </label>
              <select
                id="page-classement"
                className="w-full bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange p-2 text-sm"
                value={params.metric ?? "xp"}
                onChange={(e) => setParams({ ...overrides, metric: e.target.value })}
              >
                <option value="xp">{t("metricXp")}</option>
                <option value="zeni">{t("metricZeni")}</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1">
                {t("playerCount", { count: params.limit ?? "10" })}
              </label>
              <input
                type="range"
                min="3"
                max="20"
                className="w-full accent-dbz-orange"
                value={params.limit ?? "10"}
                onChange={(e) => setParams({ ...overrides, limit: e.target.value })}
              />
            </div>
          </>
        )}

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => setBust(bust + 1)}
            className="dbz-button !text-xs !py-1.5 !px-3 flex items-center gap-1.5"
          >
            <Rafraichir className="h-3 w-3" />
            {t("regenerate")}
          </button>
          {isValid && (
            <a
              href={url}
              download={`${def.id}.png`}
              className="dbz-button-ghost !text-xs !py-1.5 !px-3 flex items-center gap-1.5"
            >
              <Telecharger className="h-3 w-3" />
              {t("download")}
            </a>
          )}
        </div>
      </div>

      {/* Aperçu visuel */}
      <div className="dbz-panel p-5 lg:col-span-2">
        <h3 className="font-saiyan text-dbz-blue-light text-base uppercase mb-3">{t("preview")}</h3>
        <div className="flex items-center justify-center rounded border border-dbz-border bg-black/30 p-4 min-h-[200px]">
          {isValid ? (
            <CanvasPreviewImage src={url} alt={def.name} profile={def.id === "profile"} />
          ) : (
            <p className="text-sm text-white/50 text-center">{t("fillParams")}</p>
          )}
        </div>
        {isValid && (
          <div className="mt-3">
            <p className="text-[10px] text-white/50 uppercase tracking-widest mb-1">
              {t("generatedUrl")}
            </p>
            <code className="block break-all rounded bg-black/40 p-2 text-[10px] text-white/50 border border-dbz-border">
              {url}
            </code>
          </div>
        )}
      </div>
    </div>
  );
}

function MemberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const t = useTranslations("adminCanvas");
  return (
    <div>
      <label className="block text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light mb-1">
        {label}
      </label>
      <UserSelect value={value} onChange={onChange} placeholder={t("searchMember")} />
    </div>
  );
}

function paramsValid(def: CanvasDef, params: Record<string, string>): boolean {
  if (def.id === "profile" || def.id === "scan" || def.id === "scouter")
    return isCanvasMemberId(params.userId);
  if (def.id === "fusion") return isCanvasMemberId(params.a) && isCanvasMemberId(params.b);
  if (def.id === "leaderboard") return true;
  return false;
}

function buildUrl(def: CanvasDef, params: Record<string, string>, bust: number): string {
  const sp = new URLSearchParams();
  let path = "";
  switch (def.id) {
    case "profile":
      path = `/canvas/profile/${params.userId ?? ""}`;
      if (params.theme) sp.set("theme", params.theme);
      break;
    case "scan":
      path = `/canvas/scan/${params.userId ?? ""}`;
      break;
    case "scouter":
      path = `/canvas/scouter/${params.userId ?? ""}`;
      if (params.type) sp.set("type", params.type);
      if (params.pct) sp.set("pct", params.pct);
      break;
    case "fusion":
      path = "/canvas/fusion";
      sp.set("a", params.a ?? "");
      sp.set("b", params.b ?? "");
      if (params.state) sp.set("state", params.state);
      if (params.name) sp.set("name", params.name);
      break;
    case "leaderboard":
      path = "/canvas/leaderboard";
      if (params.metric) sp.set("metric", params.metric);
      if (params.limit) sp.set("limit", params.limit);
      break;
  }
  if (bust) sp.set("_", String(bust));
  const qs = sp.toString();
  const base = proxyAsset(path);
  return qs ? `${base}?${qs}` : base;
}
