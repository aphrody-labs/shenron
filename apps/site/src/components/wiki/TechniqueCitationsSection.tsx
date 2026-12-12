// SPDX-License-Identifier: Apache-2.0
import { GatedWrap } from "@/components/GatedLink";
import { BookOpen, CheckCircle2, Film, ScrollText } from "lucide-react";
import type {
  DatabookTechniqueExcerpt,
  TechniqueCitationItem,
  TechniqueCitationTier,
} from "@/lib/technique-citations";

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

export function TechniqueCitationsSection({
  techniqueName,
  citations,
  databookExcerpts,
}: {
  techniqueName: string;
  citations: readonly TechniqueCitationItem[];
  databookExcerpts: readonly DatabookTechniqueExcerpt[];
}) {
  if (citations.length === 0 && databookExcerpts.length === 0) return null;

  const databookCuratedCount = citations.filter((c) => c.tier === "databook").length;
  const animeCuratedCount = citations.filter(
    (c) => c.tier === "anime" || c.tier === "supervised",
  ).length;
  const mangaCuratedCount = citations.filter((c) => c.tier === "canon").length;

  return (
    <div className="space-y-6">
      {citations.length > 0 && (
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
              {databookCuratedCount > 0 && (
                <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                  {databookCuratedCount} databook{databookCuratedCount > 1 ? "s" : ""}
                </span>
              )}
              {animeCuratedCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                  <Film className="size-2.5" aria-hidden="true" />
                  {animeCuratedCount} transcription{animeCuratedCount > 1 ? "s" : ""} animé
                </span>
              )}
              {mangaCuratedCount > 0 && (
                <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
                  {mangaCuratedCount} manga
                </span>
              )}
            </div>
            <h3 className="font-saiyan text-xl uppercase tracking-wide text-white sm:text-2xl">
              Ce que disent les Databooks &amp; l’Animé sur {techniqueName}
            </h3>
            <p className="max-w-3xl text-xs leading-relaxed text-white/75 sm:text-sm">
              Extraits exacts issus des encyclopédies officielles japonaises (<em>Daizenshuu 7</em>,{" "}
              <em>Chōzenshū 4</em>, <em>Super Exciting Guide</em>), des transcriptions de l’animé et
              du manga original, accompagnés de leur version japonaise et de liens vers les planches
              du site.
            </p>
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
      )}

      {databookExcerpts.length > 0 && (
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
              Extraits automatiquement relevés dans les transcriptions et traductions des ouvrages
              numérisés du site qui mentionnent <strong className="text-white">{techniqueName}</strong>.
            </p>
          </header>

          <div className="space-y-3">
            {databookExcerpts.map((ex) => (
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
                  <GatedWrap
                    href={ex.href}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light hover:text-dbz-orange hover:underline"
                  >
                    <span>Lire la planche</span>
                    <span aria-hidden="true">→</span>
                  </GatedWrap>
                </div>

                {ex.heading && (
                  <p className="text-xs font-semibold text-amber-200/85">{ex.heading}</p>
                )}

                <div className="grid gap-3 md:grid-cols-2">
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
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
