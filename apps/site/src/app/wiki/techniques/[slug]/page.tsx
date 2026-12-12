import { hasEditorialDatabase } from "@/lib/prerender";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { WikiFicheVide } from "@/components/wiki/WikiFicheVide";
import { WikiSectionsReader } from "@/components/wiki/WikiSectionsReader";
import { WikiSources } from "@/components/wiki/WikiArticle";
import { buildWikiContentPanels } from "@/lib/wiki-panels";
import { getShenronTechnique, getShenronTechniques } from "@/lib/shenron";
import { assetUrl } from "@/lib/db-universe";
import { notFound } from "next/navigation";
import Link from "next/link";
import { GatedWrap } from "@/components/GatedLink";
import type { Metadata } from "next";
import {
  NOTE_PROVENANCE,
  estTypeDeJeu,
  libelleType,
} from "@aphrody/shenron-config/techniques-types";
import type { DefinedTerm, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { capParams } from "@/lib/prerender";
import { TechniqueArtworkPanel } from "@/components/wiki/TechniqueArtworkPanel";
import { resolveTechniqueArtwork } from "@/lib/technique-artwork";
import { getTechniqueDossier } from "@/lib/technique-dossier";
import { TechniqueCitationsSection } from "@/components/wiki/TechniqueCitationsSection";

export const revalidate = 3600;
export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  const list = await getShenronTechniques();
  // 825 fiches pour une rubrique tout juste ouverte : on prérend les plus
  // susceptibles d'être visitées, l'ISR fait le reste.
  return capParams(
    list.map((t) => ({ slug: t.slug })),
    300,
  );
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tech = await getShenronTechnique(slug);
  if (!tech) notFound();
  const description = tech.description ?? `Fiche détaillée de la technique ${tech.name}.`;
  const bestImage = resolveTechniqueArtwork(tech)?.image;
  return {
    title: `${tech.name} — Technique Dragon Ball`,
    description,
    ...ogMeta({
      title: `${tech.name} — DBFR`,
      description,
      image: bestImage ? assetUrl(bestImage) : undefined,
      canonical: `/wiki/techniques/${slug}`,
    }),
  };
}
export default async function TechniqueDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tech = await getShenronTechnique(slug);
  if (!tech) notFound();
  const artwork = resolveTechniqueArtwork(tech);

  const [contentPanels, dossier] = await Promise.all([
    buildWikiContentPanels({
      entityType: "technique",
      entityId: tech.id,
      article: tech.article,
      description: tech.description,
      fallbackHeading: "Description",
    }),
    getTechniqueDossier({
      id: tech.id,
      slug: tech.slug,
      name: tech.name,
      nameJa: tech.nameJa,
      nameRomaji: tech.nameRomaji,
      creatorId: tech.creatorId,
    }),
  ]);

  const { profile, databookExcerpts, variantUses, animeMentions, relatedTechniques } = dossier;
  const curatedCitations = profile?.citations ?? [];
  const variantQuotes = profile?.variantGuideQuotes ?? [];
  const totalCitationsCount =
    curatedCitations.length + variantQuotes.length + databookExcerpts.length;

  // Primary Japanese guide quote surfaced directly above explanations so no
  // technical description ever appears unsourced.
  const leadGuideCitation =
    curatedCitations.find((c) => c.tier === "databook") ?? curatedCitations[0] ?? null;
  const uniqueSources = (() => {
    const seen = new Set<string>();
    const out: Array<{ label: string; href?: string }> = [];
    for (const c of curatedCitations) {
      if (seen.has(c.sourceLabel)) continue;
      seen.add(c.sourceLabel);
      out.push({ label: c.sourceLabel, href: c.sourceHref });
    }
    for (const ex of databookExcerpts) {
      const label = `${ex.databookTitle}, pl. ${ex.pageNumber}`;
      if (seen.has(label)) continue;
      seen.add(label);
      out.push({ label, href: ex.href });
    }
    return out;
  })();

  if (totalCitationsCount > 0) {
    // Place original Japanese guide & anime citations FIRST so they are visible immediately.
    contentPanels.unshift({
      key: "databooks-et-anime",
      label: `Citations Guides & Animé (${totalCitationsCount})`,
      accent: "gold",
      origine: "db",
      node: (
        <TechniqueCitationsSection
          techniqueName={tech.name}
          citations={curatedCitations}
          variantQuotes={variantQuotes}
          databookExcerpts={databookExcerpts}
        />
      ),
    });
  }

  if (profile) {
    contentPanels.push({
      key: "analyse-technique",
      label: "Mécanique & Analyse sourcée",
      accent: "cyan",
      origine: "db",
      node: (
        <div className="space-y-5">
          {(profile.school || profile.segClassification) && (
            <div className="flex flex-wrap gap-2">
              {profile.school && (
                <span className="rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] text-cyan-200">
                  {profile.school}
                </span>
              )}
              {profile.segClassification && (
                <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-200">
                  {profile.segClassification}
                </span>
              )}
            </div>
          )}

          {leadGuideCitation && (
            <blockquote className="rounded-xl border border-amber-400/30 bg-amber-950/[0.18] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-amber-300">
                  Texte original japonais de référence
                </p>
                {leadGuideCitation.sourceHref ? (
                  <GatedWrap
                    href={leadGuideCitation.sourceHref}
                    className="font-mono text-[11px] text-dbz-blue-light hover:text-dbz-orange hover:underline"
                  >
                    {leadGuideCitation.sourceLabel} →
                  </GatedWrap>
                ) : (
                  <span className="font-mono text-[11px] text-white/60">
                    {leadGuideCitation.sourceLabel}
                  </span>
                )}
              </div>
              <p lang="ja" className="font-jp text-xs sm:text-sm leading-relaxed text-amber-100/95">
                「{leadGuideCitation.quoteJa}」
              </p>
              <p className="text-xs leading-relaxed text-white/80">
                {leadGuideCitation.translationFr}
              </p>
            </blockquote>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="space-y-2">
                <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-cyan-300">
                  Principe &amp; mécanique du ki
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-white/85">
                  {profile.mechanics}
                </p>
              </div>
              {uniqueSources[0] && (
                <p className="border-t border-white/10 pt-2 font-mono text-[10px] text-white/55">
                  Source :{" "}
                  {uniqueSources[0].href ? (
                    <GatedWrap
                      href={uniqueSources[0].href}
                      className="text-dbz-blue-light hover:underline"
                    >
                      {uniqueSources[0].label}
                    </GatedWrap>
                  ) : (
                    uniqueSources[0].label
                  )}
                </p>
              )}
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="space-y-2">
                <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-orange">
                  Posture &amp; exécution
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-white/85">
                  {profile.execution}
                </p>
              </div>
              {(uniqueSources[1] ?? uniqueSources[0]) && (
                <p className="border-t border-white/10 pt-2 font-mono text-[10px] text-white/55">
                  Source :{" "}
                  {(uniqueSources[1] ?? uniqueSources[0])!.href ? (
                    <GatedWrap
                      href={(uniqueSources[1] ?? uniqueSources[0])!.href!}
                      className="text-dbz-blue-light hover:underline"
                    >
                      {(uniqueSources[1] ?? uniqueSources[0])!.label}
                    </GatedWrap>
                  ) : (
                    (uniqueSources[1] ?? uniqueSources[0])!.label
                  )}
                </p>
              )}
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="space-y-2">
                <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-amber-300">
                  Forces, limites &amp; contreparties
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-white/85">
                  {profile.strengthsAndLimits}
                </p>
              </div>
              {(uniqueSources[2] ?? uniqueSources[0]) && (
                <p className="border-t border-white/10 pt-2 font-mono text-[10px] text-white/55">
                  Source :{" "}
                  {(uniqueSources[2] ?? uniqueSources[0])!.href ? (
                    <GatedWrap
                      href={(uniqueSources[2] ?? uniqueSources[0])!.href!}
                      className="text-dbz-blue-light hover:underline"
                    >
                      {(uniqueSources[2] ?? uniqueSources[0])!.label}
                    </GatedWrap>
                  ) : (
                    (uniqueSources[2] ?? uniqueSources[0])!.label
                  )}
                </p>
              )}
            </div>
          </div>

          {profile.notableVariants && profile.notableVariants.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-2">
              <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-white/55">
                Variantes notables recensées dans les databooks
              </p>
              <ul className="flex flex-wrap gap-2">
                {profile.notableVariants.map((variant) => (
                  <li
                    key={variant}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-white/85"
                  >
                    {variant}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {profile.evolutionTimeline && profile.evolutionTimeline.length > 0 && (
            <div className="rounded-xl border border-dbz-blue/25 bg-black/35 p-4 sm:p-5 space-y-3.5">
              <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-blue-light">
                Frise chronologique d’évolution ({profile.evolutionTimeline.length} jalons)
              </p>
              <ol className="relative space-y-3 border-l border-dbz-blue/35 pl-4">
                {profile.evolutionTimeline.map((step) => (
                  <li key={`${step.era}-${step.title}`} className="relative space-y-1">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border border-dbz-blue-light bg-dbz-bg"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-dbz-orange">
                        {step.era}
                      </span>
                      {step.animeOnly && (
                        <span className="rounded-full border border-fuchsia-400/35 bg-fuchsia-500/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-fuchsia-200">
                          ☆ Animé / Film
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-white">{step.title}</p>
                    <p className="text-xs leading-relaxed text-white/80">{step.detail}</p>
                    <p className="font-mono text-[10px] text-white/50">{step.sourceLabel}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {profile.knownCounters && profile.knownCounters.length > 0 && (
            <div className="rounded-xl border border-rose-500/25 bg-rose-950/[0.12] p-4 sm:p-5 space-y-3">
              <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-rose-300">
                Contres &amp; parades documentés ({profile.knownCounters.length})
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {profile.knownCounters.map((counter) => (
                  <div
                    key={counter.counterName}
                    className="rounded-lg border border-white/10 bg-black/35 p-3.5 space-y-1.5"
                  >
                    <p className="text-sm font-bold text-white">{counter.counterName}</p>
                    <p className="text-xs leading-relaxed text-white/80">{counter.howItWorks}</p>
                    {counter.sourceHref ? (
                      <GatedWrap
                        href={counter.sourceHref}
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-dbz-blue-light hover:text-dbz-orange hover:underline"
                      >
                        <span>{counter.sourceLabel}</span>
                        <span aria-hidden="true">→</span>
                      </GatedWrap>
                    ) : (
                      <p className="font-mono text-[10px] text-white/55">{counter.sourceLabel}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ),
    });
  }

  const practitioners = tech.practitioners ?? [];
  if (practitioners.length > 0 || variantUses.length > 0) {
    const countLabel = practitioners.length > 0 ? practitioners.length : variantUses.length;
    contentPanels.push({
      key: "pratiquants",
      label: `Pratiquants & Usages (${countLabel})`,
      accent: "green",
      origine: "db",
      node: (
        <div className="space-y-6">
          {practitioners.length > 0 && (
            <div className="space-y-3">
              <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-emerald-300">
                Personnages pratiquant {tech.name} ({practitioners.length})
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {practitioners.map((p) => (
                  <Link
                    key={p.id}
                    href={`/wiki/characters/${p.slug}`}
                    className="group flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 transition-colors hover:border-emerald-400/45 hover:bg-emerald-500/[0.06]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white group-hover:text-emerald-300">
                        {p.name}
                      </p>
                      {p.race && <p className="truncate text-xs text-white/55">{p.race}</p>}
                    </div>
                    <span className="text-xs text-white/40 group-hover:text-emerald-300">→</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {variantUses.length > 0 && (
            <div className="space-y-3">
              <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-blue-light">
                Utilisations sourcées par saga ({variantUses.length})
              </p>
              <div className="space-y-2.5">
                {variantUses.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href={`/wiki/characters/${u.characterSlug}#${u.variantSlug}`}
                          className="font-semibold text-dbz-orange hover:underline"
                        >
                          {u.characterName}
                        </Link>
                        <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-white/80">
                          {u.sagaName ?? u.variantLabel}
                        </span>
                      </div>
                      {u.sourceUrl ? (
                        <GatedWrap
                          href={u.sourceUrl}
                          className="font-mono text-[11px] text-dbz-blue-light hover:underline"
                        >
                          {u.sourceLabel} →
                        </GatedWrap>
                      ) : (
                        <span className="font-mono text-[11px] text-white/55">
                          {u.sourceLabel}
                        </span>
                      )}
                    </div>
                    {u.note && <p className="text-xs leading-relaxed text-white/75">{u.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ),
    });
  }

  // Ces repères ne sont pas déduits d'un moveset : ils ne sont renseignés que
  // lorsqu'une source éditoriale a pu les établir. Les rendre ici évite que la
  // fiche canonique reste vide lorsque l'entrée n'a pas encore de long article.
  const reperesCanoniques = techniqueCanonicalFacts(tech, animeMentions);
  if (reperesCanoniques) {
    contentPanels.push({
      key: "reperes-canoniques",
      label: "Repères & Apparitions",
      accent: "blue",
      origine: "db",
      node: reperesCanoniques,
    });
  }

  if (tech.battles && tech.battles.length > 0) {
    contentPanels.push({
      key: "combats-decisifs",
      label: `Combats Décisifs (${tech.battles.length})`,
      accent: "orange",
      origine: "db",
      node: (
        <div className="space-y-4">
          <p className="text-sm text-white/70">
            Affrontements majeurs où <strong className="text-orange-400">{tech.name}</strong> a été
            employé comme technique décisive :
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tech.battles.map((b) => (
              <GatedWrap
                key={b.slug}
                href="/wiki/events"
                className="block rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-all hover:border-orange-500/40 hover:bg-orange-500/[0.04] space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-orange-400">{b.series}</span>
                  {b.winnerName && (
                    <span className="text-emerald-400 font-medium">🏆 {b.winnerName}</span>
                  )}
                </div>
                <h4 className="font-bold text-white text-sm">{b.title}</h4>
                {b.climaxSummary && (
                  <p className="text-xs text-white/60 line-clamp-2">{b.climaxSummary}</p>
                )}
              </GatedWrap>
            ))}
          </div>
        </div>
      ),
    });
  }

  if (relatedTechniques.length > 0) {
    contentPanels.push({
      key: "techniques-liees",
      label: `Variantes & Lignée (${relatedTechniques.length})`,
      accent: "purple",
      origine: "db",
      node: (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {relatedTechniques.map((rt) => (
            <Link
              key={rt.id}
              href={`/wiki/techniques/${rt.slug}`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-dbz-purple/50 hover:bg-dbz-purple/[0.08]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white group-hover:text-purple-200">
                  {rt.name}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-white/55">
                  {rt.nameJa && <span lang="ja">{rt.nameJa}</span>}
                  <span>·</span>
                  <span>
                    {rt.relation === "family" ? "Même lignée" : "Même créateur"}
                  </span>
                </div>
              </div>
              <span className="text-xs text-white/40 group-hover:text-purple-200">→</span>
            </Link>
          ))}
        </div>
      ),
    });
  }

  const jsonLdData: WithContext<DefinedTerm> = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: tech.name,
    description: tech.description ?? profile?.mechanics ?? undefined,
    termCode: String(tech.id),
    inDefinedTermSet: `${SITE_URL}/wiki/techniques`,
  };
  return (
    <WikiDetailPage
      entity={tech.name}
      source="db_techniques"
      jsonLd={jsonLdData}
      crumbs={[{ label: "Techniques", href: "/wiki/techniques" }, { label: tech.name }]}
      edit={{
        table: "db_techniques",
        id: tech.id,
        indexHref: "/wiki/techniques",
        label: tech.name,
      }}
      header={
        <WikiEntityHeader
          name={tech.name}
          chips={
            <>
              <span className="font-scouter text-xs uppercase tracking-widest px-3 py-1 rounded bg-black/60 border border-dbz-blue/40 text-dbz-blue-light shadow-[2px_2px_0px_#000]">
                TECH #{tech.id}
              </span>
              <span className="font-saiyan text-xs uppercase tracking-widest px-3 py-1 rounded bg-dbz-orange/20 border border-dbz-orange/50 text-dbz-orange shadow-[2px_2px_0px_#000]">
                {libelleType(tech.type)}
              </span>
              {totalCitationsCount > 0 && (
                <span className="font-scouter text-xs uppercase tracking-widest px-3 py-1 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 shadow-[2px_2px_0px_#000]">
                  {totalCitationsCount} citation{totalCitationsCount > 1 ? "s" : ""} sourcées
                </span>
              )}
              {profile?.animeOnly && (
                <span className="font-scouter text-xs uppercase tracking-widest px-3 py-1 rounded bg-fuchsia-500/15 border border-fuchsia-400/40 text-fuchsia-200 shadow-[2px_2px_0px_#000]">
                  ☆ Animé / Film
                </span>
              )}
            </>
          }
        >
          {(tech.nameJa || tech.nameRomaji) && (
            <p className="text-sm sm:text-base text-white/65 font-medium">
              {tech.nameJa && (
                <span lang="ja" className="font-jp text-white/85">
                  {tech.nameJa}
                </span>
              )}
              {tech.nameJa && tech.nameRomaji && <span className="mx-2 text-white/35">·</span>}
              {tech.nameRomaji && <span className="italic">{tech.nameRomaji}</span>}
            </p>
          )}
          {tech.creatorName && (
            <p className="text-base sm:text-lg text-white/80 font-medium">
              Créateur / utilisateur :{" "}
              <Link
                href={
                  tech.creatorSlug
                    ? `/wiki/characters/${tech.creatorSlug}`
                    : tech.creatorId
                      ? `/wiki/characters/${tech.creatorId}`
                      : "#"
                }
                className="text-dbz-orange font-semibold underline-offset-4 hover:underline hover:text-dbz-yellow transition-colors"
              >
                {tech.creatorName}
              </Link>
            </p>
          )}
        </WikiEntityHeader>
      }
      aside={
        <>
          <div className="wiki-infobox">
            <div className="wiki-infobox-header">FICHE TECHNIQUE</div>
            <TechniqueArtworkPanel name={tech.name} artwork={artwork} />
            <table className="w-full text-left text-xs sm:text-sm">
              <tbody>
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">Nom</th>
                  <td className="wiki-infobox-value font-semibold text-white">{tech.name}</td>
                </tr>
                {tech.nameJa && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">Japonais</th>
                    <td className="wiki-infobox-value font-jp text-white/90" lang="ja">
                      {tech.nameJa}
                    </td>
                  </tr>
                )}
                {tech.nameRomaji && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">Romaji</th>
                    <td className="wiki-infobox-value italic text-white/75">{tech.nameRomaji}</td>
                  </tr>
                )}
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">Type</th>
                  <td className="wiki-infobox-value text-dbz-orange font-medium">
                    {libelleType(tech.type)}
                  </td>
                </tr>
                {profile?.school && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">École</th>
                    <td className="wiki-infobox-value text-white/85">{profile.school}</td>
                  </tr>
                )}
                {profile?.segClassification && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">Catégorie SEG</th>
                    <td className="wiki-infobox-value text-amber-200/90">
                      {profile.segClassification}
                    </td>
                  </tr>
                )}
                {tech.creatorName && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">Pratiquant</th>
                    <td className="wiki-infobox-value">
                      <Link
                        href={
                          tech.creatorSlug
                            ? `/wiki/characters/${tech.creatorSlug}`
                            : tech.creatorId
                              ? `/wiki/characters/${tech.creatorId}`
                              : "#"
                        }
                        className="text-dbz-orange hover:underline font-medium"
                      >
                        {tech.creatorName}
                      </Link>
                    </td>
                  </tr>
                )}
                {tech.debutChapter && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">1re app. Manga</th>
                    <td className="wiki-infobox-value">
                      <Link
                        href={`/wiki/manga/${tech.debutChapter.id}`}
                        className="text-dbz-blue-light hover:underline"
                      >
                        Chap. {tech.debutChapter.chapterNumber ?? tech.debutChapter.id}
                      </Link>
                    </td>
                  </tr>
                )}
                {tech.debutEpisode && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">1re app. Animé</th>
                    <td className="wiki-infobox-value">
                      <Link
                        href={`/wiki/episodes/${tech.debutEpisode.id}`}
                        className="text-cyan-300 hover:underline"
                      >
                        Ép. {tech.debutEpisode.numberInSeries ?? tech.debutEpisode.id}
                      </Link>
                    </td>
                  </tr>
                )}
                {practitioners.length > 0 && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">Utilisateurs</th>
                    <td className="wiki-infobox-value text-emerald-300 font-medium">
                      {practitioners.length} recensé{practitioners.length > 1 ? "s" : ""}
                    </td>
                  </tr>
                )}
                {totalCitationsCount > 0 && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">Citations</th>
                    <td className="wiki-infobox-value text-amber-300 font-medium">
                      {totalCitationsCount} source{totalCitationsCount > 1 ? "s" : ""}
                    </td>
                  </tr>
                )}
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">Identifiant</th>
                  <td className="wiki-infobox-value font-scouter text-white/70">#{tech.id}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {estTypeDeJeu(tech.type) && (
            <div className="wiki-content-card text-xs text-white/60 leading-relaxed space-y-2">
              <p className="font-saiyan text-dbz-yellow tracking-wider uppercase text-[11px]">
                Note canon / jeu vidéo
              </p>
              <p>{NOTE_PROVENANCE}</p>
            </div>
          )}
        </>
      }
    >
      {contentPanels.length > 1 ? (
        <div className="space-y-8">
          <WikiSectionsReader panels={contentPanels} />
          <WikiSources sources={tech.articleSources} />
        </div>
      ) : contentPanels.length === 1 ? (
        <div className="space-y-8">
          <div className="wiki-content-card">{contentPanels[0]!.node}</div>
          <WikiSources sources={tech.articleSources} />
        </div>
      ) : (
        <div className="wiki-content-card">
          <WikiFicheVide
            table="db_techniques"
            rowId={tech.id}
            label={tech.name}
            quoi="qui l'emploie, comment elle fonctionne et dans quelle planche elle apparaît"
          />
        </div>
      )}
    </WikiDetailPage>
  );
}

/**
 * Champs factuels issus des fiches sourcées (databooks/manga/animé), distincts
 * des catégories et des illustrations de jeu. Cette carte reste absente quand
 * il n'y a aucun fait vérifié à montrer : elle ne fabrique pas de canon par défaut.
 */
function techniqueCanonicalFacts(
  tech: Awaited<ReturnType<typeof getShenronTechnique>>,
  animeMentions: readonly {
    episodeId: number;
    series: string;
    numberInSeries: number | null;
    title: string;
    excerpt: string;
    href: string;
  }[],
) {
  if (!tech) return null;
  const linkedTransformations = (tech.relatedTransformations ?? []).filter((t) => t.hasArticle);
  const hasFacts =
    tech.nameJa ||
    tech.nameRomaji ||
    tech.debutChapter ||
    tech.debutEpisode ||
    linkedTransformations.length > 0 ||
    animeMentions.length > 0;
  if (!hasFacts) return null;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(tech.nameJa || tech.nameRomaji) && (
          <div className="rounded-xl border border-dbz-blue/25 bg-dbz-blue/[0.06] p-4">
            <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-blue-light">
              Nom japonais
            </p>
            <p className="mt-1 text-base font-semibold text-white font-jp" lang="ja">
              {tech.nameJa ?? "—"}
            </p>
            {tech.nameRomaji && <p className="mt-1 text-sm text-white/60">{tech.nameRomaji}</p>}
          </div>
        )}
        {tech.debutChapter && (
          <Link
            href={`/wiki/manga/${tech.debutChapter.id}`}
            className="group rounded-xl border border-dbz-blue/25 bg-dbz-blue/[0.06] p-4 transition-colors hover:border-dbz-blue/60 hover:bg-dbz-blue/[0.12]"
          >
            <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-blue-light">
              Première apparition manga
            </p>
            <p className="mt-1 text-base font-semibold text-white group-hover:text-dbz-blue-light">
              Chapitre {tech.debutChapter.chapterNumber ?? tech.debutChapter.id}
            </p>
            {tech.debutChapter.title && (
              <p className="mt-1 text-sm text-white/60">{tech.debutChapter.title}</p>
            )}
            <p className="mt-2 text-xs text-white/45">Lire le chapitre →</p>
          </Link>
        )}
        {tech.debutEpisode && (
          <Link
            href={`/wiki/episodes/${tech.debutEpisode.id}`}
            className="group rounded-xl border border-cyan-400/25 bg-cyan-500/[0.06] p-4 transition-colors hover:border-cyan-400/60 hover:bg-cyan-500/[0.12]"
          >
            <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-cyan-300">
              Première apparition animé
            </p>
            <p className="mt-1 text-base font-semibold text-white group-hover:text-cyan-300">
              Épisode {tech.debutEpisode.numberInSeries ?? tech.debutEpisode.id}
            </p>
            {tech.debutEpisode.title && (
              <p className="mt-1 text-sm text-white/60">{tech.debutEpisode.title}</p>
            )}
            <p className="mt-2 text-xs text-white/45">Voir l’épisode →</p>
          </Link>
        )}
      </div>

      {animeMentions.length > 0 && (
        <div className="space-y-2.5">
          <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-cyan-300">
            Épisodes de l’animé mentionnant {tech.name} ({animeMentions.length})
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {animeMentions.map((ep) => (
              <Link
                key={ep.episodeId}
                href={ep.href}
                className="group rounded-xl border border-white/10 bg-white/[0.025] p-3.5 space-y-1.5 transition-colors hover:border-cyan-400/45 hover:bg-cyan-500/[0.06]"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-cyan-300">{ep.series}</span>
                  {ep.numberInSeries != null && (
                    <span className="font-mono text-white/55">Ép. {ep.numberInSeries}</span>
                  )}
                </div>
                <p className="text-sm font-semibold text-white group-hover:text-cyan-200">
                  {ep.title}
                </p>
                {ep.excerpt && (
                  <p className="text-xs leading-relaxed text-white/65 line-clamp-2">{ep.excerpt}</p>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {linkedTransformations.length > 0 && (
        <div className="space-y-2.5">
          <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-orange">
            Transformations associées au créateur
          </p>
          <div className="flex flex-wrap gap-2">
            {linkedTransformations.map((tr) => (
              <Link
                key={tr.id}
                href={`/wiki/transformations/${tr.slug}`}
                className="rounded-lg border border-dbz-orange/30 bg-dbz-orange/10 px-3 py-1.5 text-xs font-medium text-dbz-orange transition-colors hover:bg-dbz-orange/20"
              >
                {tr.name} →
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
