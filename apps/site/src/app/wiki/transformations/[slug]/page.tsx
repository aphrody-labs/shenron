import { hasEditorialDatabase } from "@/lib/prerender";
import { EntityParticipation } from "@/components/social/EntityParticipation";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import {
  WikiCanonicalFooter,
  type CanonicalFactEntry,
} from "@/components/wiki/WikiCanonicalFooter";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { WikiSectionsReader } from "@/components/wiki/WikiSectionsReader";
import { GatedWrap } from "@/components/GatedLink";
import { T } from "@/components/T";
import { TrackView } from "@/components/TrackView";
import { assetUrl } from "@/lib/db-universe";
import { getShenronTransformation, getTransformationsAvecArticle } from "@/lib/shenron";
import { ogMeta } from "@/lib/og";
import { buildWikiContentPanels } from "@/lib/wiki-panels";
import { resolveTransformationParam } from "@/lib/wiki-slugs";
import { WikiImg } from "@/components/wiki/WikiImg";
import {
  CANON_BADGE_META,
  classifyTransformation,
  formatTransformationDisplayName,
  getTransformationSupplement,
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
  const { canon } = classifyTransformation(t.name);
  const canonMeta = CANON_BADGE_META[canon];
  const supplement = getTransformationSupplement(t.name);

  return (
    <WikiDetailPage
      entity={displayName}
      source="db_transformations"
      image={t.image}
      imageAlt={displayName}
      tracker={
        <TrackView
          entityType="transformation"
          entityId={t.id}
          entityName={displayName}
          image={t.image}
        />
      }
      crumbs={[
        { label: "Transformations & Formes", href: "/wiki/transformations" },
        { label: displayName },
      ]}
      edit={{
        table: "db_transformations",
        id: t.id,
        indexHref: "/wiki/transformations",
        label: displayName,
      }}
      header={
        <WikiEntityHeader
          name={displayName}
          chips={
            <span
              className={`inline-flex items-center rounded border px-2.5 py-1 font-saiyan text-xs tracking-[0.18em] uppercase ${canonMeta.className}`}
            >
              {canonMeta.label}
            </span>
          }
        >
          {t.character && (
            <p className="text-base sm:text-lg text-white/80 font-medium">
              Forme de{" "}
              <GatedWrap
                href={`/wiki/characters/${t.character.slug}`}
                className="text-dbz-orange font-semibold underline-offset-4 hover:underline hover:text-dbz-yellow transition-colors"
              >
                {t.character.name}
              </GatedWrap>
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
            {t.image && (
              <div className="relative aspect-[3/4] w-full overflow-hidden border-b-2 border-black bg-black">
                <WikiImg
                  src={t.image}
                  alt={t.name}
                  sizes="(max-width: 1024px) 100vw, 380px"
                  className="object-cover object-top"
                  placeholderClassName="w-full h-full flex items-center justify-center bg-black"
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
                    <th className="wiki-infobox-label">Personnage</th>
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
                    <th className="wiki-infobox-label">Ki Requis</th>
                    <td className="wiki-infobox-value font-scouter text-dbz-orange font-bold">
                      {t.ki}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {t.voisines.length > 0 && (
            <div className="wiki-content-card space-y-4">
              <h3 className="font-saiyan text-sm uppercase tracking-wider text-dbz-orange flex items-center gap-2">
                <span className="w-1.5 h-3 bg-dbz-orange inline-block" />
                Formes associées
              </h3>
              <ul className="flex flex-wrap gap-2">
                {t.voisines.map((v) =>
                  v.aArticle ? (
                    <li key={v.id}>
                      <GatedWrap
                        href={`/wiki/transformations/${v.slug}`}
                        className="inline-flex rounded-md border-2 border-black bg-black/60 px-3 py-1.5 text-xs font-medium text-white/90 shadow-[2px_2px_0px_black] transition-all hover:bg-dbz-orange hover:text-black"
                      >
                        {v.name}
                      </GatedWrap>
                    </li>
                  ) : (
                    <li
                      key={v.id}
                      className="inline-flex rounded-md border border-white/10 px-3 py-1.5 text-xs text-white/40"
                      title="Cette forme n'a pas encore d'article"
                    >
                      {v.name}
                    </li>
                  ),
                )}
              </ul>
            </div>
          )}
        </>
      }
    >
      <div className="space-y-8">
        {contentPanels.length > 1 ? (
          <WikiSectionsReader panels={contentPanels} />
        ) : contentPanels.length === 1 ? (
          contentPanels[0]!.node
        ) : (
          <div className="wiki-content-card text-center py-12 text-sm italic text-white/50">
            Cette transformation n&apos;a pas encore d&apos;article encyclopédique rédigé.
          </div>
        )}

        <WikiCanonicalFooter
          facts={canonicalFacts}
          sources={t.articleSources as never}
          article={t.article}
        />

        {supplement && (
          <section className="wiki-content-card space-y-5">
            <div>
              <h2 className="font-saiyan text-2xl text-white tracking-wider">{supplement.title}</h2>
              <p className="mt-1 text-xs text-white/65 leading-relaxed">{supplement.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {supplement.items.map((item) => {
                const badge = CANON_BADGE_META[item.canon];
                return (
                  <article
                    key={item.name}
                    className="rounded-xl border border-white/10 bg-black/40 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded bg-dbz-orange/15 border border-dbz-orange/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-orange">
                        {item.tag}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${badge.className}`}
                      >
                        {badge.shortLabel}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-white">{item.name}</h3>
                      {item.nameJa && (
                        <p className="font-jp text-[11px] text-white/50">{item.nameJa}</p>
                      )}
                    </div>

                    {item.multiplier && (
                      <p className="font-scouter text-xs font-bold text-amber-300">
                        Puissance : {item.multiplier}
                      </p>
                    )}

                    <p className="text-xs leading-relaxed text-white/75">{item.summary}</p>

                    {item.users && item.users.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {item.users.map((u) => (
                          <span
                            key={u}
                            className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-white/75"
                          >
                            {u}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="pt-1 border-t border-white/5 text-[10px] text-white/45">
                      Source : {item.source}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        )}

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
