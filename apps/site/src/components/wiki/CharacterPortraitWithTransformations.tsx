"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * Interactive character portrait with canonical "Scouter" form switcher.
 * Strictly renders real database appearances/transformations (never invents
 * power levels or forms), with touch-friendly 44px mobile form pills and
 * form-matched Ki aura styling.
 */
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Pencil, Plus, Sparkles } from "lucide-react";
import { ViewTransition } from "@aphrody/shenron-ui/layout/ViewTransition";
import { WikiImg } from "@/components/wiki/WikiImg";
import { useAdminEditMode } from "@/components/wiki/AdminInlineEditButton";
import { AdminQuickEditDrawer } from "@/components/wiki/AdminQuickEditDrawer";
import { useMe } from "@/lib/use-me";
import type { CuratedVariantSeed } from "@/lib/wiki-curated-variant-seed";

export interface PortraitAppearance {
  id: number;
  image: string;
  label: string;
}

export interface PortraitEditContext {
  characterId: number;
  variantId: number;
  variantTitle: string;
  variantSeed?: CuratedVariantSeed;
}

export interface PortraitCanonicalMeta {
  race?: string | null;
  saga?: string | null;
  officialPower?: string | null;
}

interface AuraPalette {
  border: string;
  glow: string;
  dot: string;
  badge: string;
}

const DEFAULT_AURA: AuraPalette = {
  border: "border-dbz-orange/45",
  glow: "from-dbz-orange/15 via-transparent to-dbz-gold/10",
  dot: "bg-dbz-orange",
  badge: "border-dbz-orange/40 bg-dbz-orange/15 text-amber-200",
};

function resolveFormAura(label: string | null | undefined): AuraPalette {
  if (!label) return DEFAULT_AURA;
  const s = label
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

  if (/\b(ultra instinct|migatte|instinct|sign|mui|tui)\b/.test(s)) {
    return {
      border: "border-slate-200/60",
      glow: "from-sky-300/20 via-transparent to-slate-100/15",
      dot: "bg-slate-200",
      badge: "border-slate-200/45 bg-slate-200/15 text-slate-100",
    };
  }
  if (/\b(blue|ssb|ssgss|evolution)\b/.test(s)) {
    return {
      border: "border-sky-400/60",
      glow: "from-sky-400/20 via-transparent to-cyan-300/12",
      dot: "bg-sky-400",
      badge: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    };
  }
  if (/\b(rose|ultra ego|hakai|majin|beast|ego|black)\b/.test(s)) {
    return {
      border: "border-fuchsia-400/60",
      glow: "from-fuchsia-500/20 via-transparent to-purple-400/14",
      dot: "bg-fuchsia-400",
      badge: "border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-200",
    };
  }
  if (/\b(god|ssg|kaioken|kaio-ken|ssj4|super saiyan 4|rouge|red)\b/.test(s)) {
    return {
      border: "border-rose-400/60",
      glow: "from-rose-500/20 via-transparent to-orange-500/12",
      dot: "bg-rose-400",
      badge: "border-rose-400/45 bg-rose-500/15 text-rose-200",
    };
  }
  if (/\b(legendary|legendaire|broly|namek|full power|broly|cell|emerald|vert)\b/.test(s)) {
    return {
      border: "border-emerald-400/60",
      glow: "from-emerald-400/20 via-transparent to-teal-300/12",
      dot: "bg-emerald-400",
      badge: "border-emerald-400/45 bg-emerald-500/15 text-emerald-200",
    };
  }
  if (/\b(super saiyan|ssj|golden|dore|gold|ss1|ss2|ss3)\b/.test(s)) {
    return {
      border: "border-amber-300/65",
      glow: "from-amber-400/22 via-transparent to-yellow-300/14",
      dot: "bg-amber-300",
      badge: "border-amber-300/50 bg-amber-400/15 text-amber-200",
    };
  }
  return DEFAULT_AURA;
}

export function CharacterPortraitWithTransformations({
  src,
  fallback,
  alt,
  appearances,
  appearanceLabel,
  officialLabel,
  viewTransitionName,
  editContext,
  canonicalMeta,
}: {
  src: string;
  fallback?: string | null;
  alt: string;
  appearances: PortraitAppearance[];
  appearanceLabel: string;
  officialLabel: string;
  viewTransitionName: string;
  editContext?: PortraitEditContext;
  canonicalMeta?: PortraitCanonicalMeta;
}) {
  const tUi = useTranslations("uiInline");
  const tScouter = useTranslations("scouterForms");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [liveOverride, setLiveOverride] = useState<{
    baseSrc: string;
    baseCount: number;
    src?: string;
    appearances?: PortraitAppearance[];
  } | null>(null);
  const [editTarget, setEditTarget] = useState<PortraitAppearance | "new" | "list" | null>(null);
  const me = useMe();
  const editMode = useAdminEditMode();
  const canEditForms = Boolean(me?.isAdmin && editMode && editContext);

  const overrideMatches =
    liveOverride !== null &&
    liveOverride.baseSrc === src &&
    liveOverride.baseCount === appearances.length;
  const liveSrc = overrideMatches && liveOverride.src ? liveOverride.src : src;
  const liveAppearances =
    overrideMatches && liveOverride.appearances ? liveOverride.appearances : appearances;

  useEffect(() => {
    if (!editContext) return;
    const onPortraitUpdated = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          characterId?: number;
          variantId?: number | null;
          image?: string;
          appearance?: PortraitAppearance;
        }>
      ).detail;
      if (!detail || detail.characterId !== editContext.characterId) return;
      setLiveOverride((prev) => {
        const currentSrc =
          prev && prev.baseSrc === src && prev.baseCount === appearances.length && prev.src
            ? prev.src
            : src;
        const currentApps =
          prev && prev.baseSrc === src && prev.baseCount === appearances.length && prev.appearances
            ? prev.appearances
            : appearances;
        let nextApps = currentApps;
        if (detail.appearance) {
          const nextApp = detail.appearance;
          const norm = (s: string) =>
            s
              .normalize("NFD")
              .replace(/\p{Diacritic}/gu, "")
              .toLowerCase()
              .trim();
          const idx = currentApps.findIndex(
            (item) => item.id === nextApp.id || norm(item.label) === norm(nextApp.label),
          );
          if (idx >= 0) {
            nextApps = [...currentApps];
            nextApps[idx] = nextApp;
          } else {
            nextApps = [...currentApps, nextApp];
          }
        }
        return {
          baseSrc: src,
          baseCount: appearances.length,
          src: detail.image ?? currentSrc,
          appearances: nextApps,
        };
      });
      if (detail.appearance) {
        setSelectedId(detail.appearance.id);
      }
    };
    window.addEventListener("shenron:character-portrait-updated", onPortraitUpdated);
    return () => {
      window.removeEventListener("shenron:character-portrait-updated", onPortraitUpdated);
    };
  }, [editContext, src, appearances]);

  const selected = liveAppearances.find((appearance) => appearance.id === selectedId) ?? null;
  const aura = resolveFormAura(selected?.label ?? null);
  const cleanPower = canonicalMeta?.officialPower?.trim() || null;

  return (
    <>
      <div className="wiki-infobox-header flex flex-wrap items-center justify-between gap-1.5">
        <span className="min-w-0 leading-tight">{selected?.label ?? officialLabel}</span>
        {liveAppearances.length > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-black/35 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/85">
            <Sparkles className="size-3 text-dbz-gold" aria-hidden />
            <span>{tScouter("formsCount", { count: liveAppearances.length + 1 })}</span>
          </span>
        )}
      </div>

      <div
        className={`group relative flex flex-col items-center justify-center overflow-hidden border-b-2 border-black bg-dbz-bg p-4 transition-colors duration-300 ${
          selected ? aura.border : ""
        }`}
      >
        <div aria-hidden className="halftone absolute inset-0 z-0 opacity-10" />
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-0 z-0 bg-gradient-to-br transition-opacity duration-300 ${aura.glow} ${
            selected ? "opacity-100" : "opacity-45"
          }`}
        />

        {/* Crisp Scouter viewfinder corners (pure CSS, zero blur) */}
        <span
          aria-hidden
          className="pointer-events-none absolute left-2.5 top-2.5 z-10 h-3 w-3 border-l-2 border-t-2 border-white/25"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute right-2.5 top-2.5 z-10 h-3 w-3 border-r-2 border-t-2 border-white/25"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 h-3 w-3 border-b-2 border-l-2 border-white/25"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 h-3 w-3 border-b-2 border-r-2 border-white/25"
        />

        {(selected || cleanPower) && (
          <div className="relative z-20 mb-2 flex w-full flex-wrap items-center justify-between gap-1.5">
            {selected ? (
              <span
                className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${aura.badge}`}
              >
                <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${aura.dot}`} />
                <span className="truncate">{selected.label}</span>
              </span>
            ) : (
              <span />
            )}
            {cleanPower && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-black/75 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                <span>{tScouter("officialPowerLabel")}</span>
                <span>{cleanPower}</span>
              </span>
            )}
          </div>
        )}

        <ViewTransition name={viewTransitionName} share="morph">
          <WikiImg
            src={selected?.image ?? liveSrc}
            fallback={selected ? null : fallback}
            alt={selected ? `${alt} — ${selected.label}` : alt}
            loading="eager"
            className="relative z-10 max-h-[260px] w-auto max-w-full object-contain drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            placeholderClassName="relative z-10 flex aspect-[3/4] max-h-[260px] w-full items-center justify-center overflow-hidden rounded bg-dbz-card"
          />
        </ViewTransition>

        {canEditForms && (
          <div className="pointer-events-auto absolute bottom-2 left-2 z-30 flex flex-wrap gap-1.5">
            {selected ? (
              <button
                type="button"
                onClick={() => setEditTarget(selected)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange bg-dbz-orange px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-black shadow-md transition-all hover:brightness-110"
              >
                <Pencil className="h-3 w-3 shrink-0" aria-hidden />
                <span>{tUi("modifier_cette_forme_2xeyfx4")}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditTarget(liveAppearances.length > 0 ? "list" : "new")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/70 bg-black/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-dbz-orange shadow-md transition-all hover:bg-dbz-orange hover:text-black"
              >
                <Pencil className="h-3 w-3 shrink-0" aria-hidden />
                <span>
                  {liveAppearances.length > 0
                    ? tUi("formes_du_portrait_1ygxwh6")
                    : tUi("photo_de_forme_10m0inu")}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {(liveAppearances.length > 0 || canEditForms) && (
        <fieldset
          aria-label={appearanceLabel}
          className="border-b-2 border-black bg-dbz-card/80 px-2.5 py-2"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/65">
              {tScouter("switcherHeading")}
            </span>
            {(canonicalMeta?.saga || canonicalMeta?.race) && (
              <span className="truncate text-[11px] text-white/50">
                {canonicalMeta.saga || canonicalMeta.race}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={selected === null}
              onClick={() => setSelectedId(null)}
              className={`inline-flex min-h-11 max-w-full min-w-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-yellow ${
                selected === null
                  ? "border-dbz-orange bg-dbz-orange/15 text-white"
                  : "border-white/15 bg-black/45 text-white/75 hover:border-white/40 hover:text-white"
              }`}
            >
              <span className="relative size-7 shrink-0 overflow-hidden rounded border border-white/20 bg-dbz-bg">
                <WikiImg
                  src={liveSrc}
                  fallback={fallback}
                  alt=""
                  sizes="28px"
                  loading="lazy"
                  className="h-full w-full object-cover object-top"
                  placeholderClassName="absolute inset-0 bg-dbz-card"
                />
              </span>
              <span className="min-w-0 text-left leading-tight">{tScouter("baseForm")}</span>
            </button>

            {liveAppearances.map((appearance) => {
              const isSelected = selected?.id === appearance.id;
              const pillAura = resolveFormAura(appearance.label);
              return (
                <div key={appearance.id} className="relative max-w-full min-w-0">
                  <button
                    type="button"
                    aria-label={appearance.label}
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedId((current) => (current === appearance.id ? null : appearance.id))
                    }
                    className={`inline-flex min-h-11 max-w-full min-w-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-yellow ${
                      isSelected
                        ? `${pillAura.border} bg-white/10 text-white`
                        : "border-white/15 bg-black/45 text-white/75 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    <span className="relative size-7 shrink-0 overflow-hidden rounded border border-white/20 bg-dbz-bg">
                      <WikiImg
                        src={appearance.image}
                        alt=""
                        sizes="28px"
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                        placeholderClassName="absolute inset-0 bg-dbz-card"
                      />
                    </span>
                    <span
                      aria-hidden
                      className={`size-1.5 shrink-0 rounded-full ${pillAura.dot}`}
                    />
                    <span className="min-w-0 text-left leading-tight">{appearance.label}</span>
                  </button>
                  {canEditForms && (
                    <button
                      type="button"
                      title={tUi("modifier_la_photo_p0_1502v23", { p0: appearance.label })}
                      aria-label={tUi("modifier_la_photo_p0_1502v23", { p0: appearance.label })}
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedId(appearance.id);
                        setEditTarget(appearance);
                      }}
                      className="absolute -right-1 -top-1 z-30 flex size-5 items-center justify-center rounded-full border border-black bg-dbz-orange text-black shadow transition-transform hover:scale-110"
                    >
                      <Pencil className="size-2.5" aria-hidden />
                    </button>
                  )}
                </div>
              );
            })}

            {canEditForms && (
              <button
                type="button"
                title={tUi("ajouter_une_photo_de_forme_1crlkip")}
                aria-label={tUi("ajouter_une_photo_de_forme_1crlkip")}
                onClick={() => setEditTarget("new")}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-dbz-orange/70 bg-black/65 text-dbz-orange transition-colors hover:border-dbz-orange hover:bg-dbz-orange hover:text-black"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            )}
          </div>
        </fieldset>
      )}

      {editTarget && editContext && (
        <AdminQuickEditDrawer
          table="db_character_variants"
          id={editContext.variantId}
          characterId={editContext.characterId}
          variantSeed={editContext.variantSeed}
          displayedAppearances={liveAppearances}
          initialAppearance={editTarget === "list" ? null : editTarget}
          title={tUi("formes_p0_1o26po3", { p0: editContext.variantTitle })}
          panel="variant-appearances"
          onClose={() => setEditTarget(null)}
        />
      )}
    </>
  );
}
