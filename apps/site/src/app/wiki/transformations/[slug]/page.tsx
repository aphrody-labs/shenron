import { hasEditorialDatabase } from "@/lib/prerender";
import { EntityParticipation } from "@/components/social/EntityParticipation";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import type { DefinedTerm, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import {
  WikiCanonicalFooter,
  type CanonicalFactEntry,
} from "@/components/wiki/WikiCanonicalFooter";
import { WikiDetailPage } from "@/components/wiki/WikiDetailPage";
import { WikiSectionsReader } from "@/components/wiki/WikiSectionsReader";
import { GatedWrap } from "@/components/GatedLink";
import { T } from "@/components/T";
import { PendingFormItem } from "./_pending-form";
import { TrackView } from "@/components/TrackView";
import { assetUrl } from "@/lib/db-universe";
import { getShenronTransformation, getTransformationsAvecArticle } from "@/lib/shenron";
import { ogMeta } from "@/lib/og";
import { buildWikiContentPanels } from "@/lib/wiki-panels";
import { resolveTransformationParam } from "@/lib/wiki-slugs";
import { WikiImg } from "@/components/wiki/WikiImg";
import { TransformationTelemetry } from "@/components/wiki/TransformationTelemetry";
import {
  formatTransformationDisplayName,
  getAuraTheme,
  getTransformationSupplement,
  inferTransformationAccent,
} from "@/lib/transformations-lore";

export const revalidate = 3600;

export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  const list = await getTransformationsAvecArticle();
  return list.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = resolveTransformationParam(slug);
  const t = await getShenronTransformation(resolved.id ?? resolved.canonicalSlug ?? slug);
  if (!t) notFound();
  const qui = t.character ? ` de ${t.character.name}` : "";
  const description = `La transformation ${t.name}${qui} : origine, apparence et effets, d'après le manga et les databooks.`;
  return {
    title: `${t.name} · Transformation Dragon Ball`,
    description,
    keywords: mergeKeywords(
      [t.name, t.character?.name, "transformation Dragon Ball", "Super Saiyan"],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
    ...ogMeta({
      title: `${t.name} · DBFR`,
      description,
      image: t.image ? assetUrl(t.image) : undefined,
      canonical: `/wiki/transformations/${t.slug}`,
    }),
  };
}

export default async function TransformationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resolved = resolveTransformationParam(slug);
  const t = await getShenronTransformation(resolved.id ?? resolved.canonicalSlug ?? slug);
  if (!t) notFound();

  if (resolved.isLegacyNumericId || resolved.isAlias || slug !== t.slug) {
    permanentRedirect(`/wiki/transformations/${t.slug}`);
  }

  const contentPanels = await buildWikiContentPanels({
    entityType: "transformation",
    entityId: t.id,
    article: t.article,
    articleTarget: { table: "db_transformations", rowId: t.id },
    fallbackHeading: "Présentation",
  });

  const canonicalFacts: CanonicalFactEntry[] = [];
  if (t.character) {
    canonicalFacts.push({
      key: "character",
      label: <T k="wiki.techniqueDetail.fieldCreator" />,
      value: t.character.name,
      href: `/wiki/characters/${t.character.slug}`,
    });
  }
  if (t.ki) {
    canonicalFacts.push({
      key: "ki",
      label: "Ki",
      value: t.ki,
    });
  }

  const displayName = formatTransformationDisplayName(t.name);
  const supplement = getTransformationSupplement(t.name);
  const aura = getAuraTheme(contentPanels[0]?.accent ?? inferTransformationAccent(t.name));
  const transformationLd: WithContext<DefinedTerm> = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: displayName,
    description: `La transformation ${t.name}${t.character ? ` de ${t.character.name}` : ""} : origine, apparence et effets dans l'univers Dragon Ball.`,
    url: `${SITE_URL}/wiki/transformations/${t.slug}`,
    image: t.image ? assetUrl(t.image) : undefined,
    termCode: String(t.id),
    inDefinedTermSet: `${SITE_URL}/wiki/transformations`,
  };

  return (
    <WikiDetailPage
      entity={displayName}
      source="db_transformations"
      jsonLd={transformationLd}
      tracker={
        <TrackView
          entityType="transformation"
          entityId={t.id}
          entityName={displayName}
          image={t.image}
        />
      }
      crumbs={[
        {
          label: "Transformations & Formes",
          display: <T k="categories.transformations.label" />,
          href: "/wiki/transformations",
        },
        { label: displayName },
      ]}
      edit={{
        table: "db_transformations",
        id: t.id,
        indexHref: "/wiki/transformations",
        label: displayName,
      }}
      header={null}
      aside={
        <>
          <div className={`wiki-infobox border ${aura.border} ${aura.glow} overflow-hidden`}>
            <div className="wiki-infobox-header">
              <T k="wiki.techniqueDetail.infoboxHeader" />
            </div>
            {t.image && (
              <div className="relative aspect-[3/4] w-full overflow-hidden border-b-2 border-black bg-black">
                <WikiImg
                  src={t.image}
                  alt={displayName}
                  sizes="(max-width: 1024px) 100vw, 380px"
                  className="object-cover object-top"
                  placeholderClassName="w-full h-full flex items-center justify-center bg-black"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black via-black/40 to-transparent"
                />
              </div>
            )}
            <table className="w-full text-left text-xs sm:text-sm">
              <tbody>
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">
                    <T k="wiki.techniqueDetail.fieldName" />
                  </th>
                  <td className="wiki-infobox-value font-semibold text-white">{t.name}</td>
                </tr>
                {t.character && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">
                      <T k="wiki.transformationDetail.fieldCharacter" />
                    </th>
                    <td className="wiki-infobox-value">
                      <GatedWrap
                        href={`/wiki/characters/${t.character.slug}`}
                        className="text-dbz-orange hover:underline font-medium"
                      >
                        {t.character.name}
                      </GatedWrap>
                    </td>
                  </tr>
                )}
                {t.ki && (
                  <tr className="wiki-infobox-row">
                    <th className="wiki-infobox-label">
                      <T k="wiki.transformationDetail.fieldKiRequired" />
                    </th>
                    <td className="wiki-infobox-value font-scouter text-dbz-orange font-bold">
                      {t.ki}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {t.voisines.length > 0 && (
            <div className={`wiki-content-card space-y-4 border ${aura.border}`}>
              <h3 className="font-saiyan text-sm uppercase tracking-wider text-white flex items-center gap-2">
                <span className={`w-1.5 h-3.5 ${aura.bar} inline-block rounded-full`} />
                <T k="wiki.transformationDetail.relatedForms" />
              </h3>
              <ul className="grid grid-cols-1 gap-2">
                {t.voisines.map((v) =>
                  v.aArticle ? (
                    <li key={v.id}>
                      <GatedWrap
                        href={`/wiki/transformations/${v.slug}`}
                        className="group flex items-center gap-3 rounded-xl border border-white/10 bg-black/50 p-2 text-xs font-medium text-white/90 transition-all hover:border-dbz-orange/60 hover:bg-black/80"
                      >
                        {v.image && (
                          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                            <WikiImg
                              src={v.image}
                              alt={v.name}
                              sizes="36px"
                              className="h-full w-full object-cover object-top"
                            />
                          </div>
                        )}
                        <span className="truncate group-hover:text-dbz-orange transition-colors">
                          {formatTransformationDisplayName(v.name)}
                        </span>
                      </GatedWrap>
                    </li>
                  ) : (
                    <PendingFormItem
                      key={v.id}
                      className="flex items-center gap-3 rounded-xl border border-white/5 bg-black/25 p-2 text-xs text-white/45"
                    >
                      {v.image && (
                        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/5 bg-zinc-900 opacity-60">
                          <WikiImg
                            src={v.image}
                            alt={v.name}
                            sizes="36px"
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                      )}
                      <span className="truncate">{formatTransformationDisplayName(v.name)}</span>
                    </PendingFormItem>
                  ),
                )}
              </ul>
            </div>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <TransformationTelemetry name={t.name} ki={t.ki} aura={aura} />

        {(() => {
          const supplementBlock = supplement ? (
            <div className="mt-6 border-t border-white/10 pt-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className={`h-6 w-1.5 rounded-full ${aura.bar} shrink-0`} />
                <div>
                  <h3 className="font-saiyan text-xl sm:text-2xl text-white tracking-wider">
                    {supplement.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-white/65 leading-relaxed">
                    {supplement.subtitle}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {supplement.items.map((item) => (
                  <article
                    key={item.name}
                    className="group overflow-hidden rounded-xl border border-white/10 bg-black/50 transition-colors hover:border-dbz-orange/50 flex flex-col"
                  >
                    {item.image && (
                      <div className="relative h-36 w-full overflow-hidden border-b border-white/10 bg-zinc-950">
                        <WikiImg
                          src={item.image}
                          alt={item.name}
                          sizes="(max-width: 768px) 100vw, 420px"
                          className="object-cover object-top transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                          <span className="rounded bg-black/75 border border-dbz-orange/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-orange backdrop-blur-sm">
                            {item.tag}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        {!item.image && (
                          <span className="inline-block rounded bg-dbz-orange/15 border border-dbz-orange/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-orange">
                            {item.tag}
                          </span>
                        )}

                        <div>
                          <h4 className="text-sm sm:text-base font-bold text-white">{item.name}</h4>
                          {item.nameJa && (
                            <p className="font-jp text-[11px] text-white/50">{item.nameJa}</p>
                          )}
                        </div>

                        {item.multiplier && (
                          <p className="font-scouter text-xs font-bold text-amber-300">
                            <T
                              k="wiki.transformationDetail.power"
                              values={{ value: item.multiplier }}
                            />
                          </p>
                        )}

                        <p className="text-xs leading-relaxed text-white/80">{item.summary}</p>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        {item.users && item.users.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {item.users.map((u) => (
                              <span
                                key={u}
                                className="rounded bg-white/8 px-2 py-0.5 text-[10px] font-medium text-white/80"
                              >
                                {u}
                              </span>
                            ))}
                          </div>
                        )}

                        <p className="pt-1.5 border-t border-white/10 text-[10px] text-white/50">
                          <T
                            k="wiki.transformationDetail.source"
                            values={{ source: item.source }}
                          />
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : null;

          let attached = false;
          const mergedPanels = contentPanels.map((panel) => {
            const isMeca =
              panel.key === "mecaniques" || panel.label.toLowerCase().includes("mécaniques");
            if (isMeca && supplementBlock && !attached) {
              attached = true;
              return {
                ...panel,
                node: (
                  <>
                    {panel.node}
                    {supplementBlock}
                  </>
                ),
              };
            }
            return panel;
          });

          return (
            <div className="[&_blockquote]:my-4 [&_blockquote]:rounded-r-xl [&_blockquote]:border-l-4 [&_blockquote]:border-dbz-orange/85 [&_blockquote]:bg-gradient-to-r [&_blockquote]:from-amber-500/[0.09] [&_blockquote]:via-white/[0.03] [&_blockquote]:to-transparent [&_blockquote]:px-5 [&_blockquote]:py-3.5 [&_blockquote]:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] [&_blockquote_p]:leading-relaxed [&_blockquote_p]:text-white/95 [&_blockquote_em]:font-jp [&_blockquote_em]:text-amber-200 [&_blockquote_em]:not-italic [&_a]:text-dbz-orange [&_a]:underline-offset-4 hover:[&_a]:underline">
              {mergedPanels.length > 1 ? (
                <WikiSectionsReader panels={mergedPanels} />
              ) : mergedPanels.length === 1 ? (
                mergedPanels[0]!.node
              ) : (
                <div className="wiki-content-card text-center py-12 text-sm italic text-white/50">
                  <T k="wiki.transformationDetail.noArticle" />
                </div>
              )}
              {!attached && supplementBlock && (
                <section className={`wiki-content-card mt-6 border ${aura.border}`}>
                  {supplementBlock}
                </section>
              )}
            </div>
          );
        })()}

        <WikiCanonicalFooter
          facts={canonicalFacts}
          sources={t.articleSources as never}
          article={t.article}
        />

        <EntityParticipation
          kind="wiki"
          table="db_transformations"
          id={t.id}
          path={`/wiki/transformations/${slug}`}
          label={t.name}
        />
      </div>
    </WikiDetailPage>
  );
}
