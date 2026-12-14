import { hasEditorialDatabase } from "@/lib/prerender";
import { EntityParticipation } from "@/components/social/EntityParticipation";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { GatedWrap } from "@/components/GatedLink";
import { TrackView } from "@/components/TrackView";
import { WikiArticle, WikiSources } from "@/components/wiki/WikiArticle";
import { assetUrl } from "@/lib/db-universe";
import { getShenronTransformation, getTransformationsAvecArticle } from "@/lib/shenron";
import { ogMeta } from "@/lib/og";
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
  const displayName = formatTransformationDisplayName(t.name);
  const qui = t.character ? ` de ${t.character.name}` : "";
  const description = `${displayName}${qui} : origine, grades, variations, apparence et effets d'après le manga et les databooks.`;
  return {
    title: `${displayName} — Transformation & Forme Dragon Ball`,
    description,
    ...ogMeta({
      title: `${displayName} — DBFR`,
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

  const displayName = formatTransformationDisplayName(t.name);
  const { canon } = classifyTransformation(t.name);
  const canonMeta = CANON_BADGE_META[canon];
  const supplement = getTransformationSupplement(t.name);

  return (
    <WikiDetailPage
      entity={displayName}
      source="db_transformations"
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
            <div className="wiki-infobox-header">FICHE TECHNIQUE</div>
            {t.image && (
              <div className="relative aspect-[3/4] w-full overflow-hidden border-b-2 border-black bg-black">
                <WikiImg
                  src={t.image}
                  alt={displayName}
                  sizes="(max-width: 1024px) 100vw, 380px"
                  className="object-cover object-top"
                  placeholderClassName="w-full h-full flex items-center justify-center bg-black"
                />
              </div>
            )}
            <table className="w-full text-left text-xs sm:text-sm">
              <tbody>
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">Nom</th>
                  <td className="wiki-infobox-value font-semibold text-white">{displayName}</td>
                </tr>
                <tr className="wiki-infobox-row">
                  <th className="wiki-infobox-label">Canonicité</th>
                  <td className="wiki-infobox-value text-white/90">{canonMeta.label}</td>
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
                        className="inline-flex rounded-md border-2 border-black bg-black/60 px-3 py-1.5 text-xs font-medium text-white/90 shadow-[2px_2px_0px_#000] transition-all hover:bg-dbz-orange hover:text-black"
                      >
                        {formatTransformationDisplayName(v.name)}
                      </GatedWrap>
                    </li>
                  ) : (
                    <li
                      key={v.id}
                      className="inline-flex rounded-md border border-white/10 px-3 py-1.5 text-xs text-white/40"
                      title="Cette forme n'a pas encore d'article"
                    >
                      {formatTransformationDisplayName(v.name)}
                    </li>
                  ),
                )}
              </ul>
            </div>
          )}
        </>
      }
    >
      {t.article && t.article.trim() ? (
        <div className="wiki-content-card">
          <WikiArticle article={t.article} heading="Description" accent="orange" />
        </div>
      ) : (
        <div className="wiki-content-card text-center py-12 text-sm italic text-white/50">
          Cette transformation n&apos;a pas encore d&apos;article encyclopédique rédigé.
        </div>
      )}

      {supplement && (
        <section className="wiki-content-card space-y-5">
          <div className="flex items-center gap-4">
            <div className="h-7 w-1.5 rounded-full bg-dbz-orange shrink-0" />
            <div>
              <h2 className="font-saiyan text-2xl sm:text-3xl text-white tracking-wider">
                {supplement.title}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-white/65 leading-relaxed">
                {supplement.subtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {supplement.items.map((item) => {
              const badge = CANON_BADGE_META[item.canon];
              return (
                <article
                  key={item.name}
                  className="group overflow-hidden rounded-xl border border-white/10 bg-black/50 transition-colors hover:border-dbz-orange/50 flex flex-col"
                >
                  {item.image && (
                    <div className="relative h-40 w-full overflow-hidden border-b border-white/10 bg-zinc-950">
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
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase backdrop-blur-sm ${badge.className}`}
                        >
                          {badge.shortLabel}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      {!item.image && (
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
                      )}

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

                      <p className="text-xs leading-relaxed text-white/80">{item.summary}</p>
                    </div>

                    <div className="space-y-2 pt-1">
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
                        Source : {item.source}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <WikiSources sources={t.articleSources as never} />
      <EntityParticipation
        kind="wiki"
        table="db_transformations"
        id={t.id}
        path={`/wiki/transformations/${slug}`}
        label={displayName}
      />
    </WikiDetailPage>
  );
}
