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
import { TechniqueArtworkPanel } from "@/components/wiki/TechniqueArtworkPanel";
import { resolveTechniqueArtwork } from "@/lib/technique-artwork";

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

  const contentPanels = await buildWikiContentPanels({
    entityType: "technique",
    entityId: tech.id,
    article: tech.article,
    description: tech.description,
    fallbackHeading: "Présentation",
    firstPanelExtra: embeddedBattles,
  });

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
    description: tech.description ?? undefined,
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
        </WikiEntityHeader>
      }
      aside={
        <>
          <div className="wiki-infobox">
            <div className="wiki-infobox-header">
              <T k="wiki.techniqueDetail.infoboxHeader" />
            </div>
            <TechniqueArtworkPanel
              name={tech.name}
              slug={tech.slug}
              type={tech.type}
              nameJa={tech.nameJa}
              artwork={artwork}
            />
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
        {contentPanels.length > 1 ? (
          <WikiSectionsReader panels={contentPanels} />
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
                  <Link
                    key={peer.id}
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
