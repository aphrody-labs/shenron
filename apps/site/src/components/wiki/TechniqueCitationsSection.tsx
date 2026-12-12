"use client";
// SPDX-License-Identifier: Apache-2.0
import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, Film, ScrollText, Sparkles } from "lucide-react";
import { assetUrl } from "@/lib/assets";
import type {
  DatabookTechniqueExcerpt,
  TechniqueCitationItem,
  TechniqueCitationTier,
  TechniqueVariantGuideQuote,
} from "@/lib/technique-citations";

type CitationFilter = "all" | "databook" | "variants" | "anime" | "canon" | "corpus";

const TIER_STYLES: Record<
  TechniqueCitationTier,
  {
    badge: string;
    card: string;
    quote: string;
    label: string;
  }
> = {
  databook: {
    badge: "border-amber-400/35 bg-amber-500/10 text-amber-300",
    card: "border-amber-500/25 bg-amber-950/[0.14]",
    quote: "text-amber-200/95",
    label: "Databook Officiel",
  },
  anime: {
    badge: "border-cyan-400/35 bg-cyan-500/10 text-cyan-300",
    card: "border-cyan-500/25 bg-cyan-950/[0.14]",
    quote: "text-cyan-200/95",
    label: "Transcription Animé",
  },
  canon: {
    badge: "border-emerald-400/35 bg-emerald-500/10 text-emerald-300",
    card: "border-emerald-500/25 bg-emerald-950/[0.15]",
    quote: "text-emerald-200/95",
    label: "Manga Original",
  },
  supervised: {
    badge: "border-blue-400/35 bg-blue-500/10 text-blue-300",
    card: "border-blue-500/25 bg-blue-950/[0.15]",
    quote: "text-blue-200/95",
    label: "Œuvre Supervisée",
  },
};

function resolvePlateImageSrc(image: string | null): string | null {
  if (!image) return null;
  const trimmed = image.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return assetUrl(trimmed);
}

export function TechniqueCitationsSection({
  techniqueName,
  citations,
  variantQuotes = [],
  databookExcerpts,
}: {
  techniqueName: string;
  citations: readonly TechniqueCitationItem[];
  variantQuotes?: readonly TechniqueVariantGuideQuote[];
  databookExcerpts: readonly DatabookTechniqueExcerpt[];
}) {
  const [filter, setFilter] = useState<CitationFilter>("all");

  const counts = useMemo(() => {
    const databook = citations.filter((c) => c.tier === "databook").length;
    const variants = variantQuotes.length;
    const anime = citations.filter((c) => c.tier === "anime" || c.tier === "supervised").length;
    const canon = citations.filter((c) => c.tier === "canon").length;
    const corpus = databookExcerpts.length;
    return {
      all: citations.length + variants + corpus,
      databook,
      variants,
      anime,
      canon,
      corpus,
    };
  }, [citations, variantQuotes, databookExcerpts]);

  const visibleCitations = useMemo(() => {
    if (filter === "corpus" || filter === "variants") return [];
    if (filter === "all") return citations;
    if (filter === "anime") {
      return citations.filter((c) => c.tier === "anime" || c.tier === "supervised");
    }
    return citations.filter((c) => c.tier === filter);
  }, [citations, filter]);

  const showVariants = (filter === "all" || filter === "variants") && variantQuotes.length > 0;
  const showCorpus = (filter === "all" || filter === "corpus") && databookExcerpts.length > 0;

  if (citations.length === 0 && variantQuotes.length === 0 && databookExcerpts.length === 0) {
    return null;
  }

  const filterButtons: Array<{ key: CitationFilter; label: string; count: number }> = [
    { key: "all", label: "Tout", count: counts.all },
    ...(counts.databook > 0
      ? [{ key: "databook" as const, label: "Databooks", count: counts.databook }]
      : []),
    ...(counts.variants > 0
      ? [{ key: "variants" as const, label: "Variantes (Guides)", count: counts.variants }]
      : []),
    ...(counts.anime > 0 ? [{ key: "anime" as const, label: "Animé", count: counts.anime }] : []),
    ...(counts.canon > 0 ? [{ key: "canon" as const, label: "Manga", count: counts.canon }] : []),
    ...(counts.corpus > 0
      ? [{ key: "corpus" as const, label: "Planches DBFR", count: counts.corpus }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {filterButtons.length > 2 && (
        <div
          role="tablist"
          aria-label="Filtrer les citations par source"
          className="flex flex-wrap items-center gap-2"
        >
          {filterButtons.map((btn) => {
            const active = filter === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(btn.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                  active
                    ? "border-dbz-orange bg-dbz-orange text-black shadow-[0_0_12px_rgba(231,130,32,0.28)]"
                    : "border-white/15 bg-white/[0.03] text-white/75 hover:border-dbz-orange/55 hover:text-white"
                }`}
              >
                <span>{btn.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    active ? "bg-black/20 text-black" : "bg-white/10 text-white/65"
                  }`}
                >
                  {btn.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {visibleCitations.length > 0 && (
        <section
          id="citations-primaires-technique"
          className="space-y-5 rounded-2xl border border-amber-500/25 bg-black/35 p-5 sm:p-6"
        >
          <header className="space-y-2.5 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                <BookOpen className="size-3" aria-hidden="true" />
                Citations vérifiées · VO Japonaise &amp; Traduction
              </span>
              {counts.databook > 0 && (
                <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                  {counts.databook} databook{counts.databook > 1 ? "s" : ""}
                </span>
              )}
              {counts.anime > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                  <Film className="size-2.5" aria-hidden="true" />
                  {counts.anime} transcription{counts.anime > 1 ? "s" : ""} animé
                </span>
              )}
              {counts.canon > 0 && (
                <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
                  {counts.canon} manga
                </span>
              )}
            </div>
            <h3 className="font-saiyan text-xl uppercase tracking-wide text-white sm:text-2xl">
              Ce que disent les Databooks &amp; l’Animé sur {techniqueName}
            </h3>
            <p className="max-w-3xl text-xs leading-relaxed text-white/75 sm:text-sm">
              Extraits exacts issus des encyclopédies officielles japonaises (<em>Daizenshuu 7</em>,{" "}
              <em>Chōzenshū 4</em>, <em>Super Exciting Guide</em>), des transcriptions de l’animé et
              du manga original. La marque <strong>☆</strong> reprend la convention de{" "}
              <em>Daizenshuu 7</em> pour les éléments propres à l’animé ou aux films.
            </p>
          </header>

          <div className="grid gap-4 lg:grid-cols-2">
            {visibleCitations.map((item) => {
              const style = TIER_STYLES[item.tier];
              return (
                <article
                  key={item.key}
                  className={`flex flex-col justify-between space-y-2.5 rounded-xl border p-4 ${style.card}`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-white">{item.title}</h4>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.animeOnly && (
                          <span
                            title="Élément propre à l'animé ou aux films (convention ☆ Daizenshuu 7)"
                            className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/35 bg-fuchsia-500/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-fuchsia-200"
                          >
                            <Sparkles className="size-2.5" aria-hidden="true" />☆ Animé / Film
                          </span>
                        )}
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${style.badge}`}
                        >
                          {style.label}
                        </span>
                      </div>
                    </div>
                    {item.speaker && (
                      <p className="font-mono text-[11px] text-cyan-200/80">{item.speaker}</p>
                    )}
                    <p
                      lang="ja"
                      className={`rounded-lg border border-white/10 bg-black/45 px-3 py-2 font-jp text-xs leading-relaxed ${style.quote}`}
                    >
                      「{item.quoteJa}」
                    </p>
                    {item.romaji && (
                      <p className="font-mono text-[11px] italic text-white/50">{item.romaji}</p>
                    )}
                    <p className="text-xs leading-relaxed text-white/85">{item.translationFr}</p>
                  </div>
                  <div className="pt-1">
                    {item.sourceHref ? (
                      <Link
                        href={item.sourceHref}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
                      >
                        <span>{item.sourceLabel}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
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
      )}

      {showVariants && (
        <section
          id="citations-variantes-guides"
          className="space-y-4 rounded-2xl border border-purple-500/25 bg-purple-950/[0.12] p-5 sm:p-6"
        >
          <header className="space-y-1.5 border-b border-white/10 pb-3.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/35 bg-purple-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-purple-200">
              <BookOpen className="size-3" aria-hidden="true" />
              Textes exacts des guides · {variantQuotes.length} variante
              {variantQuotes.length > 1 ? "s" : ""}
            </span>
            <h3 className="font-saiyan text-lg uppercase tracking-wide text-white sm:text-xl">
              Citations officielles des variantes de {techniqueName}
            </h3>
            <p className="text-xs text-white/70">
              Notices japonaises et traductions exactes issues des dictionnaires des techniques (
              <em>Daizenshuu 7</em>, <em>Chōzenshū 4</em>, <em>Super Exciting Guide</em>) pour
              chaque variante dérivée.
            </p>
          </header>

          <div className="grid gap-4 lg:grid-cols-2">
            {variantQuotes.map((v) => (
              <article
                key={v.key}
                className="flex flex-col justify-between space-y-2.5 rounded-xl border border-purple-400/20 bg-black/35 p-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white">{v.variantName}</h4>
                      <p lang="ja" className="font-jp text-xs text-purple-200/80">
                        {v.variantNameJa}
                      </p>
                    </div>
                    {v.animeOnly && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/35 bg-fuchsia-500/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-fuchsia-200">
                        <Sparkles className="size-2.5" aria-hidden="true" />☆ Animé / Film
                      </span>
                    )}
                  </div>
                  <p
                    lang="ja"
                    className="rounded-lg border border-white/10 bg-black/45 px-3 py-2 font-jp text-xs leading-relaxed text-amber-200/95"
                  >
                    「{v.quoteJa}」
                  </p>
                  <p className="text-xs leading-relaxed text-white/85">{v.translationFr}</p>
                </div>
                <div className="pt-1">
                  {v.sourceHref ? (
                    <Link
                      href={v.sourceHref}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light transition-colors hover:text-dbz-orange hover:underline"
                    >
                      <span>{v.sourceLabel}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ) : (
                    <span className="inline-block font-mono text-[11px] text-white/55">
                      {v.sourceLabel}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {showCorpus && (
        <section
          id="extraits-corpus-databooks"
          className="space-y-4 rounded-2xl border border-dbz-blue/25 bg-black/30 p-5 sm:p-6"
        >
          <header className="space-y-1.5 border-b border-white/10 pb-3.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dbz-blue/35 bg-dbz-blue/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-dbz-blue-light">
              <ScrollText className="size-3" aria-hidden="true" />
              Indexation directe du corpus · {databookExcerpts.length} planche
              {databookExcerpts.length > 1 ? "s" : ""}
            </span>
            <h3 className="font-saiyan text-lg uppercase tracking-wide text-white sm:text-xl">
              Passages relevés dans les Databooks de Dragon Ball FR
            </h3>
            <p className="text-xs text-white/70">
              Extraits automatiquement relevés dans les transcriptions, traductions et planches
              numérisées du site qui mentionnent{" "}
              <strong className="text-white">{techniqueName}</strong>.
            </p>
          </header>

          <div className="space-y-3">
            {databookExcerpts.map((ex) => {
              const plateThumb = resolvePlateImageSrc(ex.image);
              return (
                <article
                  key={ex.key}
                  className="rounded-xl border border-white/10 bg-white/[0.025] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{ex.databookTitle}</span>
                      <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/80">
                        Planche {ex.pageNumber}
                      </span>
                      {ex.isDictionary && (
                        <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-300">
                          Dictionnaire 技事典
                        </span>
                      )}
                      {ex.verified && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                          <CheckCircle2 className="size-2.5" aria-hidden="true" />
                          Vérifiée
                        </span>
                      )}
                    </div>
                    <Link
                      href={ex.href}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light hover:text-dbz-orange hover:underline"
                    >
                      <span>Lire la planche</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>

                  {ex.heading && (
                    <p className="text-xs font-semibold text-amber-200/85">{ex.heading}</p>
                  )}

                  <div className="flex flex-col gap-3 sm:flex-row">
                    {plateThumb && (
                      <Link
                        href={ex.href}
                        className="group relative block h-36 w-28 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-black/60 transition-colors hover:border-dbz-orange/70"
                        title={`Ouvrir la planche ${ex.pageNumber} de ${ex.databookTitle}`}
                      >
                        <img
                          src={plateThumb}
                          alt={`${ex.databookTitle} — Planche ${ex.pageNumber}`}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-black/75 px-1.5 py-0.5 text-center font-mono text-[9px] text-white/90">
                          p. {ex.pageNumber}
                        </span>
                      </Link>
                    )}

                    <div className="grid flex-1 gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-white/10 bg-black/45 p-3">
                        <p className="mb-1 font-scouter text-[9px] uppercase tracking-[0.16em] text-white/45">
                          Texte japonais (Transcription)
                        </p>
                        <p lang="ja" className="font-jp text-xs leading-relaxed text-amber-100/90">
                          {ex.quoteJa}
                        </p>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                        <p className="mb-1 font-scouter text-[9px] uppercase tracking-[0.16em] text-white/45">
                          Traduction française
                        </p>
                        <p className="text-xs leading-relaxed text-white/85">
                          {ex.translationFr ??
                            "Traduction française en cours de relecture — consultez la planche originale ci-dessus."}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
