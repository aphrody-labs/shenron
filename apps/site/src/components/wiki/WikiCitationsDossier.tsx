// SPDX-License-Identifier: Apache-2.0
import { GatedWrap } from "@/components/GatedLink";
import { BookOpen } from "lucide-react";

export type CitationTier = "canon" | "supervised" | "databook" | "derived";
export type CitationBucket = "history" | "relations" | "powers" | "additional";

export interface WikiCitationItem {
  key: string;
  title: string;
  quoteJa: string;
  romaji?: string;
  translationFr: string;
  tier: CitationTier;
  bucket: CitationBucket;
  sourceLabel: string;
  sourceHref?: string;
}

const TIER_STYLES: Record<
  CitationTier,
  {
    badge: string;
    card: string;
    quote: string;
    label: string;
  }
> = {
  canon: {
    badge: "border-emerald-400/35 bg-emerald-500/10 text-emerald-300",
    card: "border-emerald-500/25 bg-emerald-950/[0.15]",
    quote: "text-emerald-200/95",
    label: "Canon Absolu · Manga",
  },
  supervised: {
    badge: "border-cyan-400/35 bg-cyan-500/10 text-cyan-300",
    card: "border-cyan-500/25 bg-cyan-950/[0.15]",
    quote: "text-cyan-200/95",
    label: "Canon Supervisé",
  },
  databook: {
    badge: "border-amber-400/35 bg-amber-500/10 text-amber-300",
    card: "border-amber-500/25 bg-amber-950/[0.12]",
    quote: "text-amber-200/95",
    label: "Databook Officiel",
  },
  derived: {
    badge: "border-dbz-purple/40 bg-dbz-purple/10 text-dbz-purple",
    card: "border-dbz-purple/25 bg-dbz-purple/[0.08]",
    quote: "text-purple-200/95",
    label: "Média Dérivé",
  },
};

export function WikiCitationsDossier({
  id = "citations-originales",
  heading = "Citations originales & sources primaires",
  kicker = "Dossier sourcé · Version originale japonaise",
  lead = "Extraits originaux vérifiés (manga, databooks officiels et œuvres supervisées) accompagnés de leur traduction française et de liens directs vers les archives du site.",
  citations,
}: {
  id?: string;
  heading?: string;
  kicker?: string;
  lead?: string;
  citations: readonly WikiCitationItem[];
}) {
  if (citations.length === 0) return null;

  return (
    <section
      id={id}
      className="space-y-5 rounded-2xl border border-emerald-500/25 bg-black/35 p-5 sm:p-6"
    >
      <header className="space-y-2 border-b border-white/10 pb-4">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">
          <BookOpen className="size-3" aria-hidden="true" />
          {kicker}
        </span>
        <h3 className="font-saiyan text-xl uppercase tracking-wide text-white sm:text-2xl">
          {heading}
        </h3>
        <p className="max-w-3xl text-xs leading-relaxed text-white/75 sm:text-sm">{lead}</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        {citations.map((item) => {
          const style = TIER_STYLES[item.tier];
          return (
            <article
              key={item.key}
              className={`flex flex-col justify-between space-y-2.5 rounded-xl border p-4 ${style.card}`}
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-white">{item.title}</h4>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${style.badge}`}
                  >
                    {style.label}
                  </span>
                </div>
                <p
                  lang="ja"
                  className={`rounded-lg border border-white/10 bg-black/45 px-3 py-2 font-jp text-xs leading-relaxed ${style.quote}`}
                >
                  「{item.quoteJa}」
                </p>
                {item.romaji && (
                  <p className="font-mono text-[11px] italic text-white/50">{item.romaji}</p>
                )}
                <p className="text-xs leading-relaxed text-white/80">{item.translationFr}</p>
              </div>
              <div className="pt-1">
                {item.sourceHref ? (
                  <GatedWrap
                    href={item.sourceHref}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
                  >
                    <span>{item.sourceLabel}</span>
                    <span aria-hidden="true">→</span>
                  </GatedWrap>
                ) : (
                  <span className="inline-block font-mono text-[11px] text-white/55">
                    {item.sourceLabel}
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
