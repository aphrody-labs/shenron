"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Pencil, Plus } from "lucide-react";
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

export function CharacterPortraitWithTransformations({
  src,
  fallback,
  alt,
  appearances,
  appearanceLabel,
  officialLabel,
  viewTransitionName,
  editContext,
}: {
  src: string;
  fallback?: string | null;
  alt: string;
  appearances: PortraitAppearance[];
  appearanceLabel: string;
  officialLabel: string;
  viewTransitionName: string;
  editContext?: PortraitEditContext;
}) {
  const tUi = useTranslations("uiInline");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [liveSrc, setLiveSrc] = useState<string>(src);
  const [liveAppearances, setLiveAppearances] = useState<PortraitAppearance[]>(appearances);
  const [editTarget, setEditTarget] = useState<PortraitAppearance | "new" | "list" | null>(null);
  const me = useMe();
  const editMode = useAdminEditMode();
  const canEditForms = Boolean(me?.isAdmin && editMode && editContext);

  useEffect(() => {
    setLiveSrc(src);
  }, [src]);

  useEffect(() => {
    setLiveAppearances(appearances);
  }, [appearances]);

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
      if (detail.image) {
        setLiveSrc(detail.image);
      }
      if (detail.appearance) {
        const nextApp = detail.appearance;
        const norm = (s: string) =>
          s
            .normalize("NFD")
            .replace(/\p{Diacritic}/gu, "")
            .toLowerCase()
            .trim();
        setLiveAppearances((prev) => {
          const idx = prev.findIndex(
            (item) => item.id === nextApp.id || norm(item.label) === norm(nextApp.label),
          );
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = nextApp;
            return copy;
          }
          return [...prev, nextApp];
        });
        setSelectedId(nextApp.id);
      }
    };
    window.addEventListener("shenron:character-portrait-updated", onPortraitUpdated);
    return () => {
      window.removeEventListener("shenron:character-portrait-updated", onPortraitUpdated);
    };
  }, [editContext]);

  const selected = liveAppearances.find((appearance) => appearance.id === selectedId);

  return (
    <>
      <div className="wiki-infobox-header">{selected?.label ?? officialLabel}</div>
      <div className="group relative flex items-center justify-center overflow-hidden border-b-2 border-black bg-dbz-bg p-4">
        <div aria-hidden className="halftone absolute inset-0 z-0 opacity-10" />
        <ViewTransition name={viewTransitionName} share="morph">
          <WikiImg
            src={selected?.image ?? liveSrc}
            fallback={selected ? null : fallback}
            alt={selected ? `${alt} — ${selected.label}` : alt}
            loading="eager"
            className="relative z-10 max-h-[260px] max-w-full w-auto object-contain drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] transition-transform duration-500 group-hover:scale-105"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/70 bg-black/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-dbz-orange shadow-md backdrop-blur-sm transition-all hover:bg-dbz-orange hover:text-black"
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

        {(liveAppearances.length > 0 || canEditForms) && (
          <fieldset
            aria-label={appearanceLabel}
            className="pointer-events-none absolute inset-0 z-20 min-w-0"
          >
            <div className="pointer-events-auto absolute bottom-2 right-2 flex max-h-[calc(100%-1rem)] flex-col gap-1.5 overflow-y-auto">
              {liveAppearances.map((appearance) => (
                <div key={appearance.id} className="relative">
                  <button
                    type="button"
                    aria-label={appearance.label}
                    aria-pressed={selected?.id === appearance.id}
                    onClick={() =>
                      setSelectedId((current) => (current === appearance.id ? null : appearance.id))
                    }
                    className={`group/appearance relative size-10 shrink-0 overflow-hidden rounded-lg border-2 bg-black/75 p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-yellow ${selected?.id === appearance.id ? "border-dbz-orange" : "border-white/50 hover:border-white"}`}
                  >
                    <WikiImg
                      src={appearance.image}
                      alt=""
                      sizes="40px"
                      loading="lazy"
                      className="object-cover transition-transform group-hover/appearance:scale-110"
                      placeholderClassName="absolute inset-0 flex items-center justify-center rounded-md bg-dbz-card"
                    />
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
                      className="absolute -left-1.5 -top-1.5 z-30 flex size-5 items-center justify-center rounded-full border border-black bg-dbz-orange text-black shadow transition-transform hover:scale-110"
                    >
                      <Pencil className="size-2.5" aria-hidden />
                    </button>
                  )}
                </div>
              ))}
              {canEditForms && (
                <button
                  type="button"
                  title={tUi("ajouter_une_photo_de_forme_1crlkip")}
                  aria-label={tUi("ajouter_une_photo_de_forme_1crlkip")}
                  onClick={() => setEditTarget("new")}
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-dbz-orange/70 bg-black/75 text-dbz-orange transition-colors hover:border-dbz-orange hover:bg-dbz-orange hover:text-black"
                >
                  <Plus className="size-4" aria-hidden />
                </button>
              )}
            </div>
          </fieldset>
        )}
      </div>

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
