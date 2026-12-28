import { T } from "@/components/T";
import { hasEditorialDatabase } from "@/lib/prerender";
import { EntityParticipation } from "@/components/social/EntityParticipation";
import { Fragment, Suspense } from "react";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import { WikiArticle } from "@/components/wiki/WikiArticle";
import { WikiEntitySections } from "@/components/wiki/WikiEntitySections";
import WikiRagArchives from "@/components/wiki/WikiRagArchives";
import { AggregateRatingBanner } from "@/components/ratings/EntityRating";
import { dbUniverse, assetUrl } from "@/lib/db-universe";
import { getAggregateSummary, getRatingSummaries } from "@/lib/ratings";
import { getShenronSagaCharacters } from "@/lib/shenron";
import { WikiImg } from "@/components/wiki/WikiImg";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { markdownToPlainText } from "@/lib/markdown-plain";
import Link from "next/link";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { GatedLink, GatedWrap } from "@/components/GatedLink";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { CreativeWork, WithContext } from "schema-dts";
import { bannerForSeries } from "@/lib/banner-config";
import { BackgroundImage } from "@/components/media/BackgroundImage";
import { VideoSourceSummary } from "@/components/episodes/VideoSourceSummary";
import { collectEpisodeSourceLinks, summarizeEpisodeSources } from "@/lib/episode-source-coverage";
import { VideoSourceLinks } from "@/components/episodes/VideoSourceLinks";
import { OfficialEpisodeSourceLinks } from "@/components/episodes/OfficialEpisodeSourceLinks";
import { getEpisodesCached } from "@/lib/episodes-shared";
import { getDictionary } from "@/lib/i18n";
import { mergeEnrichedBattles, mergeEnrichedTournaments } from "@/lib/sagas-battles-enrichment";
import type { ArcLite } from "@/components/wiki/SagasEventsHub";
import { SagaEpisodesNote } from "./_episodes-note";

export const revalidate = 3600;

export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  const r = await dbUniverse.sagas();
  return (r?.sagas ?? []).map((s) => ({ slug: s.slug }));
}

const SERIES_LABELS: Record<string, string> = {
  DB: "Dragon Ball",
  DBZ: "Dragon Ball Z",
  DBGT: "Dragon Ball GT",
  DBS: "Dragon Ball Super",
  DB_DAIMA: "Dragon Ball Daima",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await dbUniverse.saga(slug);
  if (!data) notFound();
  // La description est du markdown (`**tomes 20 à 24**`, `*Dragon Ball Z*`) : la page la
  // rend avec `WikiMarkdown`, la balise meta et le JSON-LD n'en veulent que le texte.
  const seriesLabel = SERIES_LABELS[data.series] ?? data.series;
  const description =
    markdownToPlainText(data.description, { max: 160 }) || `Saga ${data.name} de ${seriesLabel}.`;
  return {
    title: `${data.name} — Saga Dragon Ball`,
    description,
    keywords: mergeKeywords(
      [data.name, data.name_ja, seriesLabel, "saga Dragon Ball"],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
    ...ogMeta({
      title: `${data.name} — DBFR`,
      description,
      image: data.image ? assetUrl(data.image) : undefined,
      canonical: `/wiki/sagas/${slug}`,
    }),
  };
}

export default async function SagaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await dbUniverse.saga(slug);
  if (!data) notFound();
  const saga = data;
  const arcs = data.arcs ?? [];
  const linkedVideoCatalog = saga.episodeSeries
    ? await getEpisodesCached(saga.episodeSeries, 1000, 0).catch(() => null)
    : null;
  const sagaEpisodeIds = new Set(saga.episodes.map((episode) => episode.id));
  const linkedVideoEpisodes = (linkedVideoCatalog?.episodes ?? []).filter((episode) =>
    sagaEpisodeIds.has(episode.id),
  );
  const coverage = summarizeEpisodeSources(linkedVideoEpisodes);
  const seriesLabel = SERIES_LABELS[saga.series] ?? saga.series;
  const episodeNumbers = data.episodes.map((episode) => episode.number_in_series);
  const heroFrame =
    data.episodeSeries && episodeNumbers.length
      ? await bannerForSeries(data.episodeSeries, {
          episodeStart: Math.min(...episodeNumbers),
          episodeEnd: Math.max(...episodeNumbers),
        })
      : "";
  const arcIds = arcs.map((a) => String(a.id));
  // `personnages` : lecture inverse de bot.db_character_variants — qui a été
  // relevé dans cette saga. Lancé avec les notes, jamais après : les trois
  // requêtes sont indépendantes de la saga déjà chargée.
  const [sagaAvg, arcRatings, personnages, allSagasData, allArcsData, rawBattles, rawTournaments] =
    await Promise.all([
      getAggregateSummary("arc", arcIds),
      getRatingSummaries("arc", arcIds),
      getShenronSagaCharacters(saga.id),
      dbUniverse.sagas().catch(() => null),
      dbUniverse.arcs().catch(() => null),
      dbUniverse.battles().catch(() => []),
      dbUniverse.tournaments().catch(() => []),
    ]);

  const enrichedBattles = mergeEnrichedBattles(
    rawBattles ?? [],
    allSagasData?.sagas ?? [],
    (allArcsData?.arcs ?? []) as ArcLite[],
  );
  const sagaBattles = enrichedBattles.filter((b) => b.saga_id === saga.id);
  const sagaTournaments = mergeEnrichedTournaments(rawTournaments ?? []).filter(
    (t) =>
      t.saga?.toLowerCase() === saga.slug.toLowerCase() ||
      t.saga?.toLowerCase() === saga.name.toLowerCase(),
  );

  const jsonLdData: WithContext<CreativeWork> = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: saga.name,
    alternateName: saga.name_ja ?? undefined,
    url: `${SITE_URL}/wiki/sagas/${slug}`,
    image: saga.image ? assetUrl(saga.image) : undefined,
    description: markdownToPlainText(saga.description, { max: 300 }) || undefined,
    inLanguage: "fr",
    isPartOf: {
      "@type": "CreativeWorkSeries",
      name: seriesLabel,
    },
  };

  return (
    <WikiDetailPage
      entity={saga.name}
      source="db_sagas"
      jsonLd={jsonLdData}
      crumbs={[
        {
          label: "Sagas & arcs",
          display: <T k="wiki.sagaDetail.breadcrumb" />,
          href: "/wiki/sagas",
        },
        { label: saga.name },
      ]}
      edit={{ table: "db_sagas", id: saga.id, indexHref: "/wiki/sagas", label: saga.name }}
      header={
        <WikiEntityHeader
          name={saga.name}
          nameJa={saga.name_ja}
          chips={
            <span className="font-saiyan text-xs tracking-[0.2em] uppercase text-dbz-orange">
              {seriesLabel} · <T k="wiki.sagaDetail.sagaNumber" values={{ n: saga.order_idx }} />
            </span>
          }
        >
          <div className="relative isolate space-y-6 pt-2">
            {heroFrame ? (
              <div className="absolute inset-x-0 top-0 -z-10 h-48 overflow-hidden rounded-lg">
                <BackgroundImage src={heroFrame} overlay="full" priority />
              </div>
            ) : null}
            {saga.description && (
              <div className="wiki-content-card max-w-4xl text-left mt-6">
                <div className="prose prose-invert max-w-none wiki-content">
                  <WikiMarkdown body={saga.description} />
                </div>
              </div>
            )}

            <div className="mt-6 w-full max-w-xl">
              <AggregateRatingBanner average={sagaAvg.average} count={sagaAvg.count} />
            </div>
          </div>
        </WikiEntityHeader>
      }
    >
      {saga.article && (
        <div className="wiki-content-card mb-16">
          <WikiArticle article={saga.article} sources={saga.article_sources} />
        </div>
      )}

      <section className="mb-10" aria-label={getDictionary().mediaPlayback.sourceSagaLabel}>
        {linkedVideoCatalog && saga.episodes.length > 0 ? (
          <VideoSourceSummary players={[]} coverage={coverage} />
        ) : !linkedVideoCatalog ? (
          <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-white/75">
            <T k="mediaPlayback.sourceCatalogUnavailable" />
          </p>
        ) : (
          <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-white/75">
            <T k="mediaPlayback.sourceSagaUnlinked" />
          </p>
        )}
      </section>
      {linkedVideoEpisodes.length > 0 ? (
        <section className="mb-10" aria-label={getDictionary().mediaPlayback.sourceSagaLabel}>
          <VideoSourceLinks links={collectEpisodeSourceLinks(linkedVideoEpisodes)} />
        </section>
      ) : null}
      {saga.episodeSeries === "SDBH" ? (
        <OfficialEpisodeSourceLinks episodes={saga.episodes} />
      ) : null}

      <div className="mb-20">
        <WikiEntitySections entityType="saga" entityId={saga.id} />
      </div>

      {(sagaBattles.length > 0 || sagaTournaments.length > 0) && (
        <section className="mb-20" aria-labelledby="saga-battles-heading">
          <div className="flex items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-6 flex-1">
              <h2
                id="saga-battles-heading"
                className="font-saiyan text-3xl text-white uppercase tracking-widest"
              >
                <T
                  k="wiki.sagaDetail.battlesTitle"
                  values={{ count: sagaBattles.length + sagaTournaments.length }}
                />
              </h2>
              <div className="h-px flex-1 bg-gradient-to-r from-white/20 to-transparent" />
            </div>
            <Link
              href={`/wiki/sagas?view=events&saga=${saga.slug}`}
              className="text-xs font-semibold text-dbz-orange hover:text-white transition-colors shrink-0"
            >
              <T k="wiki.sagaDetail.exploreIndex" />
            </Link>
          </div>

          {sagaTournaments.length > 0 && (
            <div className="mb-6 grid gap-4 md:grid-cols-2">
              {sagaTournaments.map((t) => (
                <div
                  key={t.slug}
                  className="dbz-panel p-5 border-l-4 border-l-amber-400 bg-amber-950/15"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-amber-300 font-bold">
                    <span>
                      <T k="wiki.sagaDetail.tournament" />
                    </span>
                    <span>
                      <T k={t.canon ? "wiki.sagaDetail.canon" : "wiki.sagaDetail.nonCanon"} />
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-white">{t.name}</h3>
                  {t.name_ja && <p className="font-jp text-xs text-white/45">{t.name_ja}</p>}
                  {t.rules_summary && (
                    <p className="mt-2 text-xs leading-relaxed text-white/70">{t.rules_summary}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-white/60">
                    {t.winner_name && (
                      <span>
                        <T k="wiki.sagaDetail.winner" />{" "}
                        <strong className="text-amber-300">{t.winner_name}</strong>
                      </span>
                    )}
                    {t.location && (
                      <span>
                        <T k="wiki.sagaDetail.location" values={{ location: t.location }} />
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {sagaBattles.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {sagaBattles.map((b) => (
                <article
                  key={b.slug}
                  className="dbz-panel p-5 flex flex-col justify-between hover:border-dbz-orange/40 transition-colors"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider">
                      <span className={b.canon ? "text-emerald-400" : "text-purple-300"}>
                        <T k={b.canon ? "wiki.sagaDetail.canon" : "wiki.sagaDetail.nonCanon"} />
                      </span>
                      <span className="text-white/45">
                        {(
                          [
                            b.manga_volume_start
                              ? {
                                  k: "wiki.sagaDetail.refVolume",
                                  values: { n: b.manga_volume_start },
                                }
                              : null,
                            b.manga_chapter_start
                              ? b.manga_chapter_end && b.manga_chapter_end !== b.manga_chapter_start
                                ? {
                                    k: "wiki.sagaDetail.refChapters",
                                    values: {
                                      from: b.manga_chapter_start,
                                      to: b.manga_chapter_end,
                                    },
                                  }
                                : {
                                    k: "wiki.sagaDetail.refChapter",
                                    values: { n: b.manga_chapter_start },
                                  }
                              : null,
                            b.episode_start
                              ? b.episode_end && b.episode_end !== b.episode_start
                                ? {
                                    k: "wiki.sagaDetail.refEpisodes",
                                    values: { from: b.episode_start, to: b.episode_end },
                                  }
                                : {
                                    k: "wiki.sagaDetail.refEpisode",
                                    values: { n: b.episode_start },
                                  }
                              : null,
                          ] as ({ k: string; values: Record<string, number> } | null)[]
                        )
                          .filter((ref) => ref !== null)
                          .map((ref, i) => (
                            <Fragment key={ref.k}>
                              {i > 0 ? " · " : null}
                              <T k={ref.k} values={ref.values} />
                            </Fragment>
                          ))}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-bold text-white">
                      {b.title}
                    </h3>
                    {b.title_ja && <p className="font-jp text-xs text-white/45">{b.title_ja}</p>}
                    {b.climax_summary && (
                      <p className="mt-2 text-xs leading-relaxed text-white/70">
                        {b.climax_summary}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55">
                    {b.winner_name && (
                      <span>
                        <T k="wiki.sagaDetail.outcome" />{" "}
                        <strong className="text-dbz-orange">{b.winner_name}</strong>
                      </span>
                    )}
                    {b.location && <span>{b.location}</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {arcs.length > 0 && (
        <section className="mb-20">
          <div className="flex items-center gap-6 mb-10">
            <h2 className="font-saiyan text-3xl text-white uppercase tracking-widest">
              <T k="wiki.sagaDetail.arcsTitle" values={{ count: arcs.length }} />
            </h2>
            <div className="h-px flex-1 bg-gradient-to-r from-white/20 to-transparent" />
          </div>

          <div className="grid gap-4">
            {arcs.map((a, idx) => (
              <GatedWrap
                key={a.id}
                href={`/wiki/arcs/${a.slug}`}
                className="dbz-panel p-6 hover:bg-white/5 transition-all group reveal-up"
                style={{ animationDelay: `${0.1 + idx * 0.05}s` }}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="scouter-text text-xs text-dbz-orange mb-2">
                      <T k="wiki.sagaDetail.arcSequence" values={{ n: a.order_idx }} />
                    </p>
                    <h3 className="font-display font-bold text-xl text-white group-hover:text-dbz-orange transition-colors">
                      {a.name}
                    </h3>
                    {a.name_ja && <p className="font-jp text-sm text-white/50 mt-1">{a.name_ja}</p>}
                    {(() => {
                      const r = arcRatings.get(String(a.id));
                      if (!r || r.count <= 0) return null;
                      return (
                        <p className="mt-2 text-[12px] font-display font-semibold text-dbz-orange">
                          ★ {r.average.toFixed(1)}/10{" "}
                          <span className="text-white/50 font-normal">({r.count})</span>
                        </p>
                      );
                    })()}
                  </div>
                  <span className="text-dbz-orange opacity-0 group-hover:opacity-100 transition-opacity text-2xl">
                    →
                  </span>
                </div>
              </GatedWrap>
            ))}
          </div>
        </section>
      )}

      {personnages.length > 0 && (
        <section className="mb-20">
          <div className="flex items-center gap-6 mb-6">
            <h2 className="font-saiyan text-3xl text-white uppercase tracking-widest">
              <T k="wiki.sagaDetail.charactersTitle" values={{ count: personnages.length }} />
            </h2>
            <div className="h-px flex-1 bg-gradient-to-r from-white/20 to-transparent" />
          </div>
          {/* Ce que la liste dit exactement — le relevé porte sur le TEXTE du
					    manga : un personnage mort peut y être nommé pendant des tomes.
					    L'annoncer vaut mieux que de laisser lire « qui combat ici ». */}
          <p className="mb-8 max-w-3xl text-sm text-white/50">
            <T k="wiki.sagaDetail.charactersNote" />
          </p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {personnages.map((p) => (
              <GatedWrap
                key={p.characterId}
                href={`/wiki/characters/${p.slug || p.characterId}`}
                className="dbz-panel group flex flex-col items-center p-3 transition-transform duration-300 hover:scale-105"
              >
                <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-lg border border-dbz-border bg-dbz-bg p-1">
                  <div aria-hidden className="halftone absolute inset-0 opacity-10" />
                  <WikiImg
                    src={p.image}
                    alt={p.name}
                    sizes="(min-width: 1280px) 160px, (min-width: 768px) 22vw, 45vw"
                    loading="lazy"
                    className="relative z-10 h-full w-full object-contain transition-transform duration-500 group-hover:scale-110"
                    placeholderClassName="relative z-10 flex h-full w-full items-center justify-center rounded"
                  />
                </div>
                <p className="text-center text-xs font-bold uppercase tracking-wider text-white transition-colors group-hover:text-dbz-orange">
                  {p.name}
                </p>
                {(p.planches || p.synopsis) && (
                  <p className="mt-1 text-[10px] tabular-nums uppercase tracking-widest text-white/40">
                    {p.planches ? (
                      <T k="wiki.sagaDetail.characterPlates" values={{ count: p.planches }} />
                    ) : null}
                    {p.planches && p.synopsis ? " · " : null}
                    {p.synopsis ? (
                      <T k="wiki.sagaDetail.characterSynopses" values={{ count: p.synopsis }} />
                    ) : null}
                  </p>
                )}
              </GatedWrap>
            ))}
          </div>
        </section>
      )}

      {/*
			  Épisodes de la saga — MESURÉS sur ses bornes, pas lus dans une colonne.

			  `db_episodes.arc_id` est nul sur 790 des 826 épisodes, et rien ne relie
			  un épisode à une saga en base. Les bornes `episode_start`/`episode_end`,
			  elles, existent sur 25 sagas et couvrent 659 épisodes. Les 8 sagas sans
			  borne (films, OAV, arcs manga-only de Super) n'affichent donc rien —
			  c'est voulu : une liste approximative se lirait comme un relevé.
			*/}
      {saga.episodes.length > 0 && (
        <section className="mb-16">
          <div className="mb-8 flex items-center gap-6">
            <h2 className="font-saiyan text-3xl text-white uppercase tracking-widest">
              <T k="wiki.sagaDetail.episodesTitle" values={{ count: saga.episodes.length }} />
            </h2>
            <div className="h-px flex-1 bg-gradient-to-r from-white/20 to-transparent" />
          </div>
          <p className="mb-6 max-w-2xl text-[13px] leading-relaxed text-white/45">
            <SagaEpisodesNote
              series={seriesLabel}
              first={saga.episodes[0]!.number_in_series}
              last={saga.episodes.at(-1)!.number_in_series}
            />
          </p>
          <div className="flex flex-wrap gap-2">
            {saga.episodes.map((ep) => (
              <Link
                key={ep.id}
                href={`/wiki/episodes/${ep.id}`}
                title={ep.title}
                className="inline-flex min-h-11 items-center rounded-full border border-white/[0.12] bg-white/[0.04] px-4 py-2.5 text-[13px] font-display font-semibold text-white/70 transition-colors hover:border-dbz-orange/60 hover:text-white"
              >
                {ep.number_in_series === null ? (
                  <T k="mediaPlayback.numberUnverified" />
                ) : (
                  `#${ep.number_in_series}`
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="dbz-panel p-10 border-t-4 border-t-dbz-orange bg-dbz-card/30">
        <h2 className="font-saiyan text-3xl text-white mb-6 tracking-widest">
          <T k="wiki.sagaDetail.exploration" />
        </h2>
        <div className="flex flex-wrap gap-4">
          <Link href={`/wiki/episodes/series/${saga.series}`} className="dbz-button">
            <T k="wiki.sagaDetail.seeEpisodes" />
          </Link>
          <GatedLink href="/wiki/characters" className="dbz-button-ghost">
            <T k="wiki.sagaDetail.characters" />
          </GatedLink>
        </div>
      </section>

      {/* Passages liés du RAG (sourcés). Îlot Suspense : la requête RAG stream
			    indépendamment et ne bloque jamais le rendu de la saga. */}
      <Suspense fallback={null}>
        <WikiRagArchives query={saga.name} limit={4} />
      </Suspense>
      <EntityParticipation
        kind="wiki"
        table="db_sagas"
        id={saga.id}
        path={`/wiki/sagas/${slug}`}
        label={saga.name}
      />
    </WikiDetailPage>
  );
}
