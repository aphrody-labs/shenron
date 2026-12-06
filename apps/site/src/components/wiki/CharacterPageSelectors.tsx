"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CharacterVariant } from "@/lib/shenron";

type CharacterChoice = {
  id: number;
  name: string;
  slug: string;
  label?: string | null;
  isMain?: boolean;
  series?: string;
  seriesGroup?: string;
};

const SUMMARY_VERSION_SLUG = "goku-summary";

/** Selects a character timeline, then a saga-specific state in that timeline. */
export function CharacterPageSelectors({
  character,
  versions,
  previewChoices,
  variants,
  labels,
  selectedTimelineSlug,
  selectedSagaSlug,
  preview = false,
}: {
  character: CharacterChoice;
  versions: CharacterChoice[];
  previewChoices: CharacterChoice[];
  variants: CharacterVariant[];
  labels: {
    version: string;
    saga: string;
    main: string;
    loading: string;
  };
  selectedTimelineSlug: string;
  selectedSagaSlug: string | null;
  preview?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendingTimelineSlug, setPendingTimelineSlug] = useState<string | null>(null);
  useEffect(() => {
    if (pendingTimelineSlug && pendingTimelineSlug === selectedTimelineSlug) {
      setPendingTimelineSlug(null);
    }
  }, [pendingTimelineSlug, selectedTimelineSlug]);
  const useShowcaseChoices = preview;
  const timelineTransitionPending =
    useShowcaseChoices &&
    pendingTimelineSlug !== null &&
    pendingTimelineSlug !== selectedTimelineSlug;
  const choiceSet = useShowcaseChoices
    ? previewChoices
    : versions.length > 0
      ? versions
      : [character];
  const choices = [...new Map(choiceSet.map((choice) => [choice.id, choice])).values()];
  const orderedChoices = choices;
  const defaultSagaSlug = variants[0]?.slug ?? "";
  if (orderedChoices.length <= 1 && variants.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3 border-t border-white/10 p-4">
      {orderedChoices.length > 0 && (
        <label className="block space-y-1.5">
          <span className="wiki-infobox-label">{labels.version}</span>
          <select
            value={
              pendingTimelineSlug ??
              (selectedTimelineSlug ||
                (useShowcaseChoices
                  ? (previewChoices[0]?.slug ?? character.slug)
                  : (orderedChoices[0]?.slug ?? character.slug)))
            }
            aria-label={labels.version}
            onChange={(event) => {
              const target = orderedChoices.find(
                (version) => version.slug === event.currentTarget.value,
              );
              if (!target) return;
              if (target.seriesGroup) {
                const query = new URLSearchParams({ timeline: target.seriesGroup });
                router.replace(`${pathname}?${query}`, { scroll: false });
              } else if (target.slug === SUMMARY_VERSION_SLUG) {
                if (useShowcaseChoices) setPendingTimelineSlug(target.slug);
                router.replace(`${pathname}?timeline=${SUMMARY_VERSION_SLUG}`, { scroll: false });
              } else if (useShowcaseChoices) {
                setPendingTimelineSlug(target.slug);
                const query = new URLSearchParams({ timeline: target.slug });
                router.replace(`${pathname}?${query}`, { scroll: false });
              } else if (target.slug !== selectedTimelineSlug) {
                router.push(`/wiki/characters/${target.slug}`);
              }
            }}
            className="min-h-11 w-full rounded-lg border border-white/15 bg-dbz-bg px-3 text-base text-white focus-visible:outline-2 focus-visible:outline-dbz-orange sm:text-sm"
          >
            {orderedChoices.map((version) => (
              <option key={version.id} value={version.slug}>
                {version.label || version.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {variants.length === 1 && (
        <div className="space-y-1.5" aria-live="polite">
          <span className="wiki-infobox-label">{labels.saga}</span>
          <p className="min-h-11 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-3 text-sm text-white/80">
            {timelineTransitionPending
              ? labels.loading
              : variants[0]!.sagaSeries
                ? `${variants[0]!.sagaSeries} · ${variants[0]!.sagaName}`
                : variants[0]!.sagaName}
          </p>
        </div>
      )}
      {variants.length > 1 && (
        <label className="block space-y-1.5">
          <span className="wiki-infobox-label flex items-center justify-between gap-2">
            {labels.saga}
            {timelineTransitionPending && (
              <span role="status" className="text-[10px] normal-case tracking-normal text-white/50">
                {labels.loading}
              </span>
            )}
          </span>
          <select
            value={selectedSagaSlug ?? defaultSagaSlug}
            aria-label={labels.saga}
            disabled={timelineTransitionPending}
            aria-busy={timelineTransitionPending}
            onChange={(event) => {
              const next = event.currentTarget.value;
              const query = new URLSearchParams();
              const hasSeriesGroup = orderedChoices.some(
                (v) => v.seriesGroup && v.slug === selectedTimelineSlug,
              );
              if (useShowcaseChoices || hasSeriesGroup || selectedTimelineSlug.startsWith("goku-"))
                query.set(
                  "timeline",
                  selectedTimelineSlug || (previewChoices[0]?.slug ?? character.slug),
                );
              query.set("saga", next);
              router.replace(`${pathname}?${query.toString()}`, { scroll: false });
            }}
            className="min-h-11 w-full rounded-lg border border-white/15 bg-dbz-bg px-3 text-base text-white focus-visible:outline-2 focus-visible:outline-dbz-orange sm:text-sm"
          >
            {variants.map((variant) => (
              <option key={variant.id} value={variant.slug}>
                {variant.sagaSeries && !selectedTimelineSlug.startsWith("goku-")
                  ? `${variant.sagaSeries} · ${variant.sagaName}`
                  : variant.sagaName}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
