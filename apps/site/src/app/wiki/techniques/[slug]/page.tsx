import { capParams, hasEditorialDatabase } from "@/lib/prerender";
import {
  WikiCanonicalFooter,
  type CanonicalFactEntry,
} from "@/components/wiki/WikiCanonicalFooter";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { WikiEmbeddedBattles } from "@/components/wiki/WikiEmbeddedBattles";
import { WikiImg } from "@/components/wiki/WikiImg";
import { WikiSectionsReader } from "@/components/wiki/WikiSectionsReader";
import { TechniqueVisualFallback, techniquePalette } from "@/components/wiki/TechniqueVisualCard";
import { buildWikiContentPanels } from "@/lib/wiki-panels";
import { getShenronTechnique, getShenronTechniques } from "@/lib/shenron";
import { assetUrl } from "@/lib/db-universe";
import { notFound } from "next/navigation";
import Link from "next/link";
import { GatedLink } from "@/components/GatedLink";
import { T } from "@/components/T";
import type { Metadata } from "next";
import {
  NOTE_PROVENANCE,
  estTypeDeJeu,
  libelleType,
} from "@aphrody/shenron-config/techniques-types";
import type { DefinedTerm, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { TechniqueArtworkPanel } from "@/components/wiki/TechniqueArtworkPanel";
import { resolveTechniqueArtwork } from "@/lib/technique-artwork";
import { getTechniqueDossier } from "@/lib/technique-dossier";
import { TechniqueCitationsSection } from "@/components/wiki/TechniqueCitationsSection";
import { AdminEditModeOnly, AdminInlineEditButton } from "@/components/wiki/AdminInlineEditButton";

export const revalidate = 3600;

export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  const list = await getShenronTechniques();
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
    title: `${tech.name} · Technique Dragon Ball`,
    description,
    keywords: mergeKeywords(
      [tech.name, tech.nameJa, tech.nameRomaji, tech.creatorName, "technique Dragon Ball"],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
    ...ogMeta({
      title: `${tech.name} · DBFR`,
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
  const [tech, allTechniques] = await Promise.all([
    getShenronTechnique(slug),
    getShenronTechniques(),
  ]);
  if (!tech) notFound();
  const artwork = resolveTechniqueArtwork(tech);
  const palette = techniquePalette(tech.type);

  const embeddedBattles =
    tech.battles && tech.battles.length > 0 ? (
      <WikiEmbeddedBattles battles={tech.battles} subjectName={tech.name} mode="entity" />
    ) : null;

  const [contentPanels, dossier] = await Promise.all([
    buildWikiContentPanels({
      entityType: "technique",
      entityId: tech.id,
      article: tech.article,
      description: tech.description,
      fallbackHeading: "Présentation",
      firstPanelExtra: embeddedBattles,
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

  const { profile, databookExcerpts, variantUses, animeMentions } = dossier;
  const curatedCitations = profile?.citations ?? [];
  const variantQuotes = profile?.variantGuideQuotes ?? [];
  const totalCitationsCount =
    curatedCitations.length + variantQuotes.length + databookExcerpts.length;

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
                  <T k="wiki.techniqueDetail.leadOriginalJa" />
                </p>
                {leadGuideCitation.sourceHref ? (
                  <Link
                    href={leadGuideCitation.sourceHref}
                    className="font-mono text-[11px] text-dbz-blue-light hover:text-dbz-orange hover:underline"
                  >
                    {leadGuideCitation.sourceLabel} →
                  </Link>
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
                  <T k="wiki.techniqueDetail.mechanicsHeading" />
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-white/85">
                  {profile.mechanics}
                </p>
              </div>
              {uniqueSources[0] && (
                <p className="border-t border-white/10 pt-2 font-mono text-[10px] text-white/55">
                  <T k="wiki.techniqueDetail.sourcePrefix" />{" "}
                  {uniqueSources[0].href ? (
                    <Link
                      href={uniqueSources[0].href}
                      className="text-dbz-blue-light hover:underline"
                    >
                      {uniqueSources[0].label}
                    </Link>
                  ) : (
                    uniqueSources[0].label
                  )}
                </p>
              )}
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="space-y-2">
                <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-orange">
                  <T k="wiki.techniqueDetail.postureHeading" />
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-white/85">
                  {profile.execution}
                </p>
              </div>
              {(uniqueSources[1] ?? uniqueSources[0]) && (
                <p className="border-t border-white/10 pt-2 font-mono text-[10px] text-white/55">
                  <T k="wiki.techniqueDetail.sourcePrefix" />{" "}
                  {(uniqueSources[1] ?? uniqueSources[0])!.href ? (
                    <Link
                      href={(uniqueSources[1] ?? uniqueSources[0])!.href!}
                      className="text-dbz-blue-light hover:underline"
                    >
                      {(uniqueSources[1] ?? uniqueSources[0])!.label}
                    </Link>
                  ) : (
                    (uniqueSources[1] ?? uniqueSources[0])!.label
                  )}
                </p>
              )}
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="space-y-2">
                <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-amber-300">
                  <T k="wiki.techniqueDetail.strengthsLimitsHeading" />
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-white/85">
                  {profile.strengthsAndLimits}
                </p>
              </div>
              {(uniqueSources[2] ?? uniqueSources[0]) && (
                <p className="border-t border-white/10 pt-2 font-mono text-[10px] text-white/55">
                  <T k="wiki.techniqueDetail.sourcePrefix" />{" "}
                  {(uniqueSources[2] ?? uniqueSources[0])!.href ? (
                    <Link
                      href={(uniqueSources[2] ?? uniqueSources[0])!.href!}
                      className="text-dbz-blue-light hover:underline"
                    >
                      {(uniqueSources[2] ?? uniqueSources[0])!.label}
                    </Link>
                  ) : (
                    (uniqueSources[2] ?? uniqueSources[0])!.label
                  )}
                </p>
              )}
            </div>
          </div>

          {profile.evolutionTimeline && profile.evolutionTimeline.length > 0 && (
            <div className="rounded-xl border border-dbz-blue/25 bg-black/35 p-4 sm:p-5 space-y-3.5">
              <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-blue-light">
                <T
                  k="wiki.techniqueDetail.evolutionTimelineHeading"
                  values={{ count: profile.evolutionTimeline.length }}
                />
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
                          <T k="wiki.techniqueDetail.animeOnlyBadge" />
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
                <T
                  k="wiki.techniqueDetail.knownCountersHeading"
                  values={{ count: profile.knownCounters.length }}
                />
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
                      <Link
                        href={counter.sourceHref}
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-dbz-blue-light hover:text-dbz-orange hover:underline"
                      >
                        <span>{counter.sourceLabel}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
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

  if (animeMentions.length > 0) {
    contentPanels.push({
      key: "episodes-anime",
      label: `Épisodes Animé (${animeMentions.length})`,
      accent: "blue",
      origine: "db",
      node: (
        <div className="wiki-content-card grid gap-3 md:grid-cols-2">
          {animeMentions.map((ep) => (
            <Link
              key={ep.episodeId}
              href={ep.href}
              className="group rounded-xl border border-white/10 bg-white/[0.025] p-3.5 space-y-1.5 transition-colors hover:border-cyan-400/45 hover:bg-cyan-500/[0.06]"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-cyan-300">{ep.series}</span>
                {ep.numberInSeries != null && (
                  <span className="font-mono text-white/55">
                    <T
                      k="wiki.techniqueDetail.episodeShort"
                      values={{ number: ep.numberInSeries }}
                    />
                  </span>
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
      ),
    });
  }

  if (contentPanels.length === 0) {
    const summaryParts: string[] = [
      `${tech.name} est répertoriée comme technique de catégorie « ${libelleType(tech.type)} » dans la base Dragon Ball FR.`,
    ];
    if (tech.nameJa || tech.nameRomaji) {
      const jp = [tech.nameJa, tech.nameRomaji].filter(Boolean).join(" · ");
      summaryParts.push(`Désignation japonaise : ${jp}.`);
    }
    if (tech.creatorName) {
      summaryParts.push(`Elle est associée à ${tech.creatorName}.`);
    }
    if (tech.debutChapter) {
      summaryParts.push(
        `Première apparition manga recensée : chapitre ${tech.debutChapter.chapterNumber ?? tech.debutChapter.id}${tech.debutChapter.title ? ` (« ${tech.debutChapter.title} »)` : ""}.`,
      );
    } else if (tech.debutEpisode) {
      summaryParts.push(
        `Première apparition animée recensée : épisode ${tech.debutEpisode.numberInSeries ?? tech.debutEpisode.id}${tech.debutEpisode.title ? ` (« ${tech.debutEpisode.title} »)` : ""}.`,
      );
    }
    if ((tech.practitioners?.length ?? 0) > 0) {
      summaryParts.push(
        `${tech.practitioners!.length} pratiquant${tech.practitioners!.length > 1 ? "s recensés" : " recensé"} dans l'encyclopédie.`,
      );
    }
    contentPanels.push({
      key: "presentation",
      label: "Présentation",
      accent: "orange",
      origine: "db",
      node: (
        <div className="wiki-content-card space-y-4">
          <p className="text-sm sm:text-base leading-relaxed text-white/85">
            {summaryParts.join(" ")}
          </p>
          {estTypeDeJeu(tech.type) && (
            <p className="rounded-lg border border-white/10 bg-black/30 p-3 text-xs leading-relaxed text-white/65">
              {NOTE_PROVENANCE}
            </p>
          )}
          {embeddedBattles}
        </div>
      ),
    });
  }

  const otherPractitioners = (tech.practitioners ?? []).filter((p) => p.id !== tech.creatorId);

  if (tech.creatorName || otherPractitioners.length > 0) {
    contentPanels.push({
      key: "practitioners",
      label: "Pratiquants & Maîtres",
      accent: "blue",
      origine: "db",
      node: (
        <div className="wiki-content-card space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tech.creatorName && (
              <Link
                href={
                  tech.creatorSlug
                    ? `/wiki/characters/${tech.creatorSlug}`
                    : tech.creatorId
                      ? `/wiki/characters/${tech.creatorId}`
                      : "#"
                }
                className={`flex items-center justify-between gap-3 rounded-xl border ${palette.border} ${palette.hoverBorder} bg-white/[0.03] p-3.5 transition-colors`}
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">{tech.creatorName}</p>
                  <p className="text-xs text-dbz-orange">
                    <T k="wikiAdminUi.creatorMainRef" />
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${palette.badge}`}
                >
                  <T k="wikiAdminUi.creator" />
                </span>
              </Link>
            )}
            {otherPractitioners.slice(0, 11).map((p) => (
              <GatedLink
                key={p.id}
                href={`/wiki/characters/${p.slug}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-dbz-orange/50 hover:bg-white/[0.06]"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white/90">{p.name}</p>
                  <p className="text-xs text-white/55">
                    <T k="wikiAdminUi.recordedPractitioner" />
                  </p>
                </div>
                <span className="text-xs text-white/40">↗</span>
              </GatedLink>
            ))}
          </div>
          {otherPractitioners.length > 11 && (
            <p className="text-xs text-white/55">
              <T
                k="wikiAdminUi.otherRecordedPractitioners"
                values={{ count: otherPractitioners.length - 11 }}
              />
            </p>
          )}
          {variantUses.length > 0 && (
            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <p className="font-scouter text-[10px] uppercase tracking-[0.16em] text-dbz-blue-light">
                <T
                  k="wiki.techniqueDetail.variantUsesHeading"
                  values={{ count: variantUses.length }}
                />
              </p>
              {variantUses.map((u) => (
                <div
                  key={u.id}
                  className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <GatedLink
                        href={`/wiki/characters/${u.characterSlug}#${u.variantSlug}`}
                        className="font-semibold text-dbz-orange hover:underline"
                      >
                        {u.characterName}
                      </GatedLink>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-white/80">
                        {u.sagaName ?? u.variantLabel}
                      </span>
                    </div>
                    {u.sourceUrl ? (
                      <Link
                        href={u.sourceUrl}
                        className="font-mono text-[11px] text-dbz-blue-light hover:underline"
                      >
                        {u.sourceLabel} →
                      </Link>
                    ) : (
                      <span className="font-mono text-[11px] text-white/55">{u.sourceLabel}</span>
                    )}
                  </div>
                  {u.note && <p className="text-xs text-white/75">{u.note}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    });
  }

  const relatedTechniques = allTechniques
    .filter((candidate) => candidate.id !== tech.id)
    .sort((a, b) => {
      const aCreator = tech.creatorId != null && a.creatorId === tech.creatorId ? 2 : 0;
      const bCreator = tech.creatorId != null && b.creatorId === tech.creatorId ? 2 : 0;
      const aType = tech.type && a.type === tech.type ? 1 : 0;
      const bType = tech.type && b.type === tech.type ? 1 : 0;
      return bCreator + bType - (aCreator + aType);
    })
    .filter(
      (candidate) =>
        (tech.creatorId != null && candidate.creatorId === tech.creatorId) ||
        (tech.type && candidate.type === tech.type),
    )
    .slice(0, 6);

  const visiblePractitioners = otherPractitioners.slice(0, 8);
  const extraPractitionerCount = Math.max(
    0,
    otherPractitioners.length - visiblePractitioners.length,
  );

  // `Repères canoniques` & `Sources` consolidés en pied de page (100 % internes à DBFR).
  const canonicalFacts: CanonicalFactEntry[] = [];
  if (tech.nameJa || tech.nameRomaji) {
    canonicalFacts.push({
      key: "name-ja",
      label: <T k="wiki.techniqueDetail.fieldJapaneseName" />,
      value: <span lang="ja">{tech.nameJa ?? tech.nameRomaji}</span>,
      subvalue: tech.nameJa && tech.nameRomaji ? tech.nameRomaji : undefined,
    });
  }
  if (tech.debutChapter) {
    canonicalFacts.push({
      key: "debut-chapter",
      label: <T k="wiki.techniqueDetail.fieldFirstAppearance" />,
      value: (
        <T
          k="wiki.techniqueDetail.chapterNumber"
          values={{ number: tech.debutChapter.chapterNumber ?? tech.debutChapter.id }}
        />
      ),
      subvalue: tech.debutChapter.title ?? undefined,
      href: `/wiki/manga/${tech.debutChapter.id}`,
    });
  } else if (tech.debutEpisode) {
    canonicalFacts.push({
      key: "debut-episode",
      label: <T k="wiki.techniqueDetail.fieldFirstAppearance" />,
      value: (
        <T
          k="wiki.techniqueDetail.episodeNumber"
          values={{ number: tech.debutEpisode.numberInSeries ?? tech.debutEpisode.id }}
        />
      ),
      subvalue: tech.debutEpisode.title ?? undefined,
      href: `/wiki/episodes/${tech.debutEpisode.id}`,
    });
  }
  if (tech.creatorName) {
    canonicalFacts.push({
      key: "creator",
      label: <T k="wiki.techniqueDetail.fieldCreator" />,
      value: tech.creatorName,
      href: tech.creatorSlug
        ? `/wiki/characters/${tech.creatorSlug}`
        : tech.creatorId
          ? `/wiki/characters/${tech.creatorId}`
          : null,
    });
  }

  const jsonLdData: WithContext<DefinedTerm> = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: tech.name,
    alternateName: [tech.nameJa, tech.nameRomaji].filter(Boolean) as string[],
    description: tech.description ?? undefined,
    url: `${SITE_URL}/wiki/techniques/${slug}`,
    image: artwork?.image ? assetUrl(artwork.image) : undefined,
    termCode: String(tech.id),
    inDefinedTermSet: `${SITE_URL}/wiki/techniques`,
  };

  return (
    <WikiDetailPage
      entity={tech.name}
      source="db_techniques"
      jsonLd={jsonLdData}
      crumbs={[
        {
          label: "Techniques",
          display: <T k="wiki.techniqueDetail.crumbTechniques" />,
          href: "/wiki/techniques",
        },
        { label: tech.name },
      ]}
      edit={{
        table: "db_techniques",
        id: tech.id,
        indexHref: "/wiki/techniques",
        label: tech.name,
      }}
      header={
        <WikiEntityHeader
          name={tech.name}
          nameJa={tech.nameJa}
          nameRomaji={tech.nameRomaji}
          chips={
            <>
              <span className="font-scouter text-xs uppercase tracking-widest px-3 py-1 rounded bg-black/60 border border-dbz-blue/40 text-dbz-blue-light shadow-[2px_2px_0px_#000]">
                <T k="wiki.techniqueDetail.techNumber" values={{ id: tech.id }} />
              </span>
              <span className="font-saiyan text-xs uppercase tracking-widest px-3 py-1 rounded bg-dbz-orange/20 border border-dbz-orange/50 text-dbz-orange shadow-[2px_2px_0px_#000]">
                {libelleType(tech.type)}
              </span>
              {totalCitationsCount > 0 && (
                <span className="font-scouter text-xs uppercase tracking-widest px-3 py-1 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 shadow-[2px_2px_0px_#000]">
                  <T
                    k={
                      totalCitationsCount > 1
                        ? "wiki.techniqueDetail.citationsBadgePlural"
                        : "wiki.techniqueDetail.citationsBadgeSingular"
                    }
                    values={{ count: totalCitationsCount }}
                  />
                </span>
              )}
              {profile?.animeOnly && (
                <span className="font-scouter text-xs uppercase tracking-widest px-3 py-1 rounded bg-fuchsia-500/15 border border-fuchsia-400/40 text-fuchsia-200 shadow-[2px_2px_0px_#000]">
                  <T k="wiki.techniqueDetail.animeOnlyBadge" />
                </span>
              )}
            </>
          }
        >
          {tech.creatorName && (
            <p className="text-base sm:text-lg text-white/80 font-medium">
              <T k="wiki.techniqueDetail.creatorOrUser" />{" "}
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
          <AdminEditModeOnly>
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dbz-orange/35 bg-dbz-orange/10 p-2.5">
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.identityAndNames"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Identité · ${tech.name}`,
                  fields: ["name", "nameJa", "nameRomaji", "slug"],
                }}
              />
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.typeAndCreator"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Classification · ${tech.name}`,
                  fields: ["type", "creatorId"],
                }}
              />
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.description"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Description · ${tech.name}`,
                  fields: ["description"],
                }}
              />
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.sectionsAndBlocks"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Rubriques · ${tech.name}`,
                  panel: "sections",
                }}
              />
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.fullArticle"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Article · ${tech.name}`,
                  fields: ["article"],
                }}
              />
            </div>
          </AdminEditModeOnly>
        </WikiEntityHeader>
      }
      aside={
        <>
          <div className="wiki-infobox">
            <div className="wiki-infobox-header flex items-center justify-between gap-2">
              <span>
                <T k="wiki.techniqueDetail.infoboxHeader" />
              </span>
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.data"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Données officielles · ${tech.name}`,
                  fields: [
                    "name",
                    "nameJa",
                    "nameRomaji",
                    "type",
                    "creatorId",
                    "debutChapterId",
                    "debutEpisodeId",
                  ],
                }}
              />
            </div>
            <div className="relative">
              <TechniqueArtworkPanel
                name={tech.name}
                slug={tech.slug}
                type={tech.type}
                nameJa={tech.nameJa}
                artwork={artwork}
              />
              <AdminEditModeOnly>
                <div className="absolute right-2 top-2 z-20">
                  <AdminInlineEditButton
                    href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                    labelKey="wikiAdminUi.imageAndCrop"
                    drawer={{
                      table: "db_techniques",
                      id: tech.id,
                      title: `Illustration & Miniature · ${tech.name}`,
                      fields: ["image"],
                    }}
                  />
                </div>
              </AdminEditModeOnly>
            </div>
            <table className="w-full text-left text-xs sm:text-sm">
              <tbody>
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">
                    <T k="wiki.techniqueDetail.fieldName" />
                  </th>
                  <td className="wiki-infobox-value font-semibold text-white">{tech.name}</td>
                </tr>
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">
                    <T k="wiki.techniqueDetail.fieldType" />
                  </th>
                  <td className="wiki-infobox-value text-dbz-orange font-medium">
                    {libelleType(tech.type)}
                  </td>
                </tr>
                {profile?.school && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">
                      <T k="wiki.techniqueDetail.fieldSchool" />
                    </th>
                    <td className="wiki-infobox-value text-white/85">{profile.school}</td>
                  </tr>
                )}
                {profile?.segClassification && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">
                      <T k="wiki.techniqueDetail.fieldSegCategory" />
                    </th>
                    <td className="wiki-infobox-value text-amber-200/90">
                      {profile.segClassification}
                    </td>
                  </tr>
                )}
                {totalCitationsCount > 0 && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">
                      <T k="wiki.techniqueDetail.fieldCitations" />
                    </th>
                    <td className="wiki-infobox-value text-amber-300 font-medium">
                      <T
                        k={
                          totalCitationsCount > 1
                            ? "wiki.techniqueDetail.sourceCountPlural"
                            : "wiki.techniqueDetail.sourceCountSingular"
                        }
                        values={{ count: totalCitationsCount }}
                      />
                    </td>
                  </tr>
                )}
                {tech.creatorName && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">
                      <T k="wiki.techniqueDetail.fieldCreator" />
                    </th>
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
                {visiblePractitioners.length > 0 && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">
                      <T k="wiki.techniqueDetail.fieldPractitioners" />
                    </th>
                    <td className="wiki-infobox-value leading-relaxed">
                      {visiblePractitioners.map((p, idx) => (
                        <span key={p.id}>
                          {idx > 0 && <span className="text-white/35"> · </span>}
                          <GatedLink
                            href={`/wiki/characters/${p.slug}`}
                            className="text-white/85 hover:text-dbz-orange hover:underline transition-colors"
                          >
                            {p.name}
                          </GatedLink>
                        </span>
                      ))}
                      {extraPractitionerCount > 0 && (
                        <span className="text-white/50 text-xs"> (+{extraPractitionerCount})</span>
                      )}
                    </td>
                  </tr>
                )}
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">
                    <T k="wiki.techniqueDetail.fieldIdentifier" />
                  </th>
                  <td className="wiki-infobox-value font-scouter text-white/70">#{tech.id}</td>
                </tr>
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">
                    <T k="wiki.locationDetail.fieldSourcesJump" />
                  </th>
                  <td className="wiki-infobox-value">
                    <a
                      href="#sources-canoniques"
                      className="font-mono text-xs text-dbz-blue-light hover:text-dbz-orange hover:underline transition-colors"
                    >
                      <T k="wiki.locationDetail.jumpToBottomSources" /> ↓
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {estTypeDeJeu(tech.type) && (
            <div className="wiki-content-card text-xs text-white/60 leading-relaxed space-y-2">
              <p className="font-saiyan text-dbz-yellow tracking-wider uppercase text-[11px]">
                <T k="wiki.techniqueDetail.gameCanonNoteHeading" />
              </p>
              <p>{NOTE_PROVENANCE}</p>
            </div>
          )}
        </>
      }
    >
      <div className="space-y-8">
        <AdminEditModeOnly>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dbz-orange/30 bg-black/40 px-4 py-2.5">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
              <T k="wiki.techniqueDetail.adminEditingHeading" />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.appearancesChapterEpisode"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Apparitions · ${tech.name}`,
                  fields: ["debutChapterId", "debutEpisodeId"],
                }}
              />
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.sectionsAndBlocks"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Sections · ${tech.name}`,
                  panel: "sections",
                }}
              />
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.allFields"
                drawer={{
                  table: "db_techniques",
                  id: tech.id,
                  title: `Édition complète · ${tech.name}`,
                  fields: [
                    "name",
                    "nameJa",
                    "nameRomaji",
                    "slug",
                    "type",
                    "creatorId",
                    "image",
                    "description",
                    "debutChapterId",
                    "debutEpisodeId",
                    "article",
                  ],
                }}
              />
              <AdminInlineEditButton
                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                labelKey="wikiAdminUi.openStudio"
              />
            </div>
          </div>
        </AdminEditModeOnly>
        {contentPanels.length > 1 ? (
          <WikiSectionsReader
            panels={contentPanels}
            editContext={{ table: "db_techniques", id: tech.id, label: tech.name }}
          />
        ) : (
          contentPanels[0]!.node
        )}

        {relatedTechniques.length > 0 && (
          <section className="space-y-4 border-t border-white/10 pt-6">
            <h2 className="font-saiyan text-lg uppercase tracking-wider text-dbz-orange">
              <T k="wikiAdminUi.relatedTechniquesVariants" />
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedTechniques.map((peer) => {
                const peerPalette = techniquePalette(peer.type);
                const peerArt = resolveTechniqueArtwork(peer);
                return (
                  <div key={peer.id} className="relative min-w-0">
                    <AdminEditModeOnly>
                      <div className="absolute right-2 top-2 z-20">
                        <AdminInlineEditButton
                          href={`/admin/wiki/studio/db_techniques/${peer.id}`}
                          labelKey="wikiAdminUi.editShort"
                          drawer={{
                            table: "db_techniques",
                            id: peer.id,
                            title: `Modifier · ${peer.name}`,
                            fields: [
                              "name",
                              "nameJa",
                              "nameRomaji",
                              "type",
                              "creatorId",
                              "image",
                              "description",
                              "article",
                            ],
                          }}
                        />
                      </div>
                    </AdminEditModeOnly>
                    <Link
                      href={`/wiki/techniques/${peer.slug}`}
                      className={`group flex items-center gap-3.5 rounded-xl border ${peerPalette.border} ${peerPalette.hoverBorder} bg-white/[0.03] p-3 transition-transform duration-300 hover:-translate-y-0.5 hover:bg-white/[0.06] motion-reduce:transition-none`}
                    >
                      <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black/40">
                        {peerArt ? (
                          <WikiImg
                            src={peerArt.image}
                            alt={peer.name}
                            sizes="56px"
                            className="object-contain"
                          />
                        ) : (
                          <TechniqueVisualFallback
                            name={peer.name}
                            nameJa={peer.nameJa}
                            slug={peer.slug}
                            type={peer.type}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="line-clamp-2 font-semibold text-sm text-white group-hover:text-dbz-orange transition-colors">
                          {peer.name}
                        </p>
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${peerPalette.badge}`}
                        >
                          {libelleType(peer.type)}
                        </span>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <WikiCanonicalFooter
          facts={canonicalFacts}
          sources={tech.articleSources}
          article={tech.article}
        />
      </div>
    </WikiDetailPage>
  );
}
