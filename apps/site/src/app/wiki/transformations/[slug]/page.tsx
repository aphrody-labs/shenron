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
import { formatTransformationDisplayName, getAuraTheme } from "@/lib/transformations-lore";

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
  const aura = getAuraTheme(contentPanels[0]?.accent);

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
            className={`relative -mb-6 h-40 sm:h-52 w-full overflow-hidden rounded-2xl border ${aura.border} ${aura.glow}`}
          >
            <img
              src={assetUrl(t.image)}
              alt=""
              className="h-full w-full scale-110 object-cover object-center opacity-35 blur-md"
            />
            <div className={`absolute inset-0 bg-gradient-to-br ${aura.gradient}`} />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/65 to-transparent" />
            <div className={`absolute bottom-0 left-0 right-0 h-1 ${aura.bar} opacity-75`} />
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
