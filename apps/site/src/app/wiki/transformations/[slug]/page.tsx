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
  formatTransformationDisplayName,
  getAuraTheme,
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
  const aura = getAuraTheme(contentPanels[0]?.accent ?? inferTransformationAccent(t.name));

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
      lead={
        t.image ? (
          <div
            aria-hidden="true"
            className={`relative -mb-6 h-48 sm:h-60 w-full overflow-hidden rounded-2xl border ${aura.border} ${aura.glow}`}
          >
            <img
              src={assetUrl(t.image)}
              alt=""
              className="h-full w-full scale-125 object-cover object-center opacity-45 blur-xl"
            />
            <div className={`absolute inset-0 bg-gradient-to-br ${aura.gradient}`} />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-transparent to-black/80" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
            <div className="absolute inset-y-0 right-6 hidden sm:flex items-center">
              <div
                className={`relative h-36 w-28 overflow-hidden rounded-xl border ${aura.border} ${aura.glow} bg-black/60`}
              >
                <img
                  src={assetUrl(t.image)}
                  alt=""
                  className="h-full w-full object-cover object-top opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              </div>
            </div>
            <div className={`absolute bottom-0 left-0 right-0 h-1 ${aura.bar} opacity-85`} />
          </div>
        ) : undefined
      }
      header={
        <WikiEntityHeader
          name={displayName}
          chips={
            <span
              className={`inline-flex items-center rounded border px-2.5 py-1 font-saiyan text-xs tracking-[0.18em] uppercase ${aura.chip}`}
            >
              TRANSFORMATION &amp; FORME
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
            <div className={`wiki-content-card space-y-4 border ${aura.border}`}>
              <h3 className="font-saiyan text-sm uppercase tracking-wider text-white flex items-center gap-2">
                <span className={`w-1.5 h-3.5 ${aura.bar} inline-block rounded-full`} />
                Formes associées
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
                    <li
                      key={v.id}
                      className="flex items-center gap-3 rounded-xl border border-white/5 bg-black/25 p-2 text-xs text-white/45"
                      title="Cette forme n'a pas encore d'article"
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
