// SPDX-License-Identifier: Apache-2.0
import { WikiImg } from "@/components/wiki/WikiImg";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import { GatedWrap } from "@/components/GatedLink";
import type {
  CharacterFicheBattle,
  CharacterFicheBioArc,
  CharacterFicheCapabilityItem,
  CharacterFicheDifference,
  CharacterFicheSource,
  CharacterTheme,
} from "@/lib/character-fiches-enrichment";
import { BookOpen, ChevronDown, Shield, Sparkles, Swords } from "lucide-react";

export function CharacterOverviewPanel({
  summary,
  battles,
  theme,
  headings,
}: {
  summary: string;
  battles: readonly CharacterFicheBattle[];
  theme: CharacterTheme;
  headings: {
    overview: string;
    decisiveBattles: string;
  };
}) {
  return (
    <section className="space-y-6 rounded-2xl border border-white/10 bg-black/30 p-5 sm:p-6">
      <header className="space-y-2 border-b border-white/10 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] ${theme.badgeClass}`}
          >
            <Sparkles className="size-3" aria-hidden="true" />
            {theme.factionLabel}
          </span>
        </div>
        <h2 className={`font-saiyan text-2xl tracking-wide sm:text-3xl ${theme.titleAccentClass}`}>
          {headings.overview}
        </h2>
      </header>

      {summary.trim().length > 0 && (
        <div className="prose-wiki text-sm leading-relaxed text-white/85 sm:text-base">
          <WikiMarkdown body={summary} />
        </div>
      )}

      {battles.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-[0.14em] text-dbz-red">
            <Swords className="size-4" aria-hidden="true" />
            {headings.decisiveBattles}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {battles.map((b, idx) => (
              <article
                key={`${b.title}-${idx}`}
                className="flex flex-col justify-between rounded-xl border border-dbz-red/25 bg-dbz-red/[0.04] p-4"
              >
                <div className="space-y-1.5">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-dbz-red">
                    {b.series} · {b.opponent}
                  </p>
                  <h4 className="font-display text-sm font-bold text-white">{b.title}</h4>
                  <p className="text-xs leading-relaxed text-white/75">{b.summary}</p>
                </div>
                <p className="mt-3 border-t border-white/10 pt-2 text-[11px] font-semibold text-white/85">
                  {b.outcome}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function CharacterBiographyAccordion({
  arcs,
  heading,
  theme,
}: {
  arcs: readonly CharacterFicheBioArc[];
  heading: string;
  theme: CharacterTheme;
}) {
  if (arcs.length === 0) return null;
  const useAccordions = arcs.length > 1;

  return (
    <section className="space-y-4">
      <h2 className={`font-saiyan text-2xl tracking-wide sm:text-3xl ${theme.titleAccentClass}`}>
        {heading}
      </h2>
      <div className="space-y-3">
        {arcs.map((arc, idx) =>
          useAccordions ? (
            <details
              key={`${arc.arc}-${idx}`}
              open={idx === 0}
              className="group rounded-xl border border-white/10 bg-white/[0.02] open:border-dbz-orange/35 open:bg-black/30"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-left font-display text-sm font-bold text-white transition-colors hover:text-dbz-orange sm:px-5 sm:text-base">
                <span className="flex flex-wrap items-center gap-2">
                  <span>{arc.arc}</span>
                  {arc.era && (
                    <span className="rounded-full border border-white/15 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-normal text-white/65">
                      {arc.era}
                    </span>
                  )}
                </span>
                <ChevronDown
                  className="size-4 shrink-0 text-white/50 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="border-t border-white/10 px-4 py-4 text-sm leading-relaxed text-white/80 sm:px-5">
                <WikiMarkdown body={arc.summary} />
              </div>
            </details>
          ) : (
            <div
              key={`${arc.arc}-${idx}`}
              className="rounded-xl border border-white/10 bg-black/25 p-4 sm:p-5"
            >
              {arc.arc && (
                <h3 className="mb-2 font-display text-base font-bold text-white">{arc.arc}</h3>
              )}
              <div className="text-sm leading-relaxed text-white/80">
                <WikiMarkdown body={arc.summary} />
              </div>
            </div>
          ),
        )}
      </div>
    </section>
  );
}

export function CharacterCapabilitiesPanel({
  techniques,
  transformations,
  equipment,
  traits,
  labels,
}: {
  techniques: readonly CharacterFicheCapabilityItem[];
  transformations: readonly CharacterFicheCapabilityItem[];
  equipment: readonly string[];
  traits: readonly string[];
  labels: {
    heading: string;
    techniques: string;
    transformations: string;
    equipment: string;
    traits: string;
    nameFr: string;
    nameJa: string;
    description: string;
  };
}) {
  if (
    techniques.length === 0 &&
    transformations.length === 0 &&
    equipment.length === 0 &&
    traits.length === 0
  ) {
    return null;
  }

  return (
    <section className="space-y-6 rounded-2xl border border-dbz-purple/25 bg-black/30 p-5 sm:p-6">
      <h2 className="font-saiyan text-2xl tracking-wide text-dbz-purple sm:text-3xl">
        {labels.heading}
      </h2>

      {transformations.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-dbz-gold">
            {labels.transformations}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {transformations.map((tr, idx) => (
              <div
                key={`${tr.nameFr}-${idx}`}
                className="rounded-xl border border-dbz-gold/25 bg-dbz-gold/[0.04] p-3.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white">{tr.nameFr}</span>
                  {tr.nameJa && (
                    <span lang="ja" className="font-jp text-xs text-dbz-gold">
                      {tr.nameJa}
                    </span>
                  )}
                </div>
                {tr.description && (
                  <p className="mt-1.5 text-xs leading-relaxed text-white/75">{tr.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {techniques.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-dbz-purple">
            {labels.techniques}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead className="bg-white/[0.04] font-mono text-[11px] uppercase tracking-wider text-white/65">
                <tr>
                  <th className="px-3.5 py-2.5">{labels.nameFr}</th>
                  <th className="px-3.5 py-2.5">{labels.nameJa}</th>
                  <th className="px-3.5 py-2.5">{labels.description}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {techniques.map((t, idx) => (
                  <tr key={`${t.nameFr}-${idx}`} className="hover:bg-white/[0.02]">
                    <td className="px-3.5 py-2.5 font-semibold text-white">{t.nameFr}</td>
                    <td lang="ja" className="px-3.5 py-2.5 font-jp text-dbz-orange">
                      {t.nameJa || "—"}
                    </td>
                    <td className="px-3.5 py-2.5 text-white/75">{t.description || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(equipment.length > 0 || traits.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {equipment.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-dbz-cyan">
                <Shield className="size-3.5" aria-hidden="true" />
                {labels.equipment}
              </h3>
              <ul className="list-disc space-y-1 pl-4 text-xs text-white/80">
                {equipment.map((eq, i) => (
                  <li key={i}>{eq}</li>
                ))}
              </ul>
            </div>
          )}
          {traits.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-dbz-orange">
                {labels.traits}
              </h3>
              <ul className="list-disc space-y-1 pl-4 text-xs text-white/80">
                {traits.map((tr, i) => (
                  <li key={i}>{tr}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const DIFF_BADGES: Record<CharacterFicheDifference["category"], { label: string; cls: string }> = {
  "manga-vs-anime": {
    label: "Manga / Anime",
    cls: "border-emerald-400/35 bg-emerald-500/10 text-emerald-300",
  },
  guide: {
    label: "Guide / Databook",
    cls: "border-amber-400/35 bg-amber-500/10 text-amber-300",
  },
  interview: {
    label: "Interview Toriyama",
    cls: "border-cyan-400/35 bg-cyan-500/10 text-cyan-300",
  },
  "anime-exclusive": {
    label: "Exclusif Anime",
    cls: "border-purple-400/35 bg-purple-500/10 text-purple-300",
  },
};

export function CharacterDifferencesGuidesPanel({
  items,
  heading,
}: {
  items: readonly CharacterFicheDifference[];
  heading: string;
}) {
  if (items.length === 0) return null;

  return (
    <section className="space-y-4 rounded-2xl border border-dbz-gold/25 bg-black/30 p-5 sm:p-6">
      <h2 className="font-saiyan text-2xl tracking-wide text-dbz-gold sm:text-3xl">{heading}</h2>
      <div className="grid gap-3">
        {items.map((item, idx) => {
          const badge = DIFF_BADGES[item.category];
          return (
            <article
              key={`${item.title}-${idx}`}
              className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-white">{item.title}</h3>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${badge.cls}`}
                >
                  {badge.label}
                </span>
              </div>
              <div className="text-xs leading-relaxed text-white/80 sm:text-sm">
                <WikiMarkdown body={item.detail} />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function CharacterCompactGallery({
  images,
  heading,
}: {
  images: ReadonlyArray<{ src: string; alt: string; caption: string; source: string }>;
  heading: string;
}) {
  if (images.length === 0) return null;

  return (
    <section className="space-y-4">
      <h2 className="font-saiyan text-2xl tracking-wide text-dbz-cyan sm:text-3xl">{heading}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((img, idx) => (
          <figure
            key={`${img.src}-${idx}`}
            className="overflow-hidden rounded-xl border border-white/10 bg-black/40"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/60">
              <WikiImg
                src={img.src}
                alt={img.alt}
                className="h-full w-full object-cover object-top"
                loading="lazy"
              />
            </div>
            <figcaption className="space-y-0.5 p-2.5 text-[11px]">
              <p className="truncate font-semibold text-white/90">{img.caption}</p>
              <p className="truncate font-mono text-[10px] text-white/50">{img.source}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function CharacterSourcesFooter({
  sources,
  heading,
}: {
  sources: readonly CharacterFicheSource[];
  heading: string;
}) {
  if (sources.length === 0) return null;

  return (
    <footer
      id="sources-et-references"
      className="space-y-3 rounded-2xl border border-white/12 bg-black/40 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2 font-saiyan text-xl tracking-wide text-white sm:text-2xl">
        <BookOpen className="size-4 text-dbz-gold" aria-hidden="true" />
        {heading}
      </h2>
      <ol className="space-y-1.5 text-xs text-white/75 sm:text-sm">
        {sources.map((s) => (
          <li key={s.n} className="flex items-baseline gap-2">
            <span className="shrink-0 font-mono text-[11px] font-bold text-dbz-gold">[{s.n}]</span>
            {s.url && s.url.startsWith("/") ? (
              <GatedWrap href={s.url} className="hover:text-dbz-orange hover:underline">
                <span>{s.label}</span>
              </GatedWrap>
            ) : (
              <span>{s.label}</span>
            )}
          </li>
        ))}
      </ol>
    </footer>
  );
}
