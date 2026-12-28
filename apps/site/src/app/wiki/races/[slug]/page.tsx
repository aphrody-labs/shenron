import { hasEditorialDatabase } from "@/lib/prerender";
import { EntityParticipation } from "@/components/social/EntityParticipation";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import { WikiArticle } from "@/components/wiki/WikiArticle";
import { WikiEntitySections } from "@/components/wiki/WikiEntitySections";
import { WikiFicheVide } from "@/components/wiki/WikiFicheVide";
import { getShenronRace, getShenronRaces } from "@/lib/shenron";
import { assetUrl } from "@/lib/db-universe";
import { notFound } from "next/navigation";
import { WikiDetailPage, WikiEntityHeader } from "@/components/wiki/WikiDetailPage";
import { GatedWrap } from "@/components/GatedLink";
import { RaceMembersGrid } from "@/components/wiki/RaceMembersGrid";
import { getRaceLoreMeta, RACE_CATEGORY_KEYS } from "@/lib/races-lore";
import type { Metadata } from "next";
import type { DefinedTerm, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { markdownToPlainText } from "@/lib/markdown-plain";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T } from "@/components/T";

export const revalidate = 3600;

export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  if (process.env.SHENRON_BUILD_LOW_MEMORY === "1") return [];
  const list = await getShenronRaces();
  return list.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const race = await getShenronRace(slug);
  if (!race) notFound();
  // Cf. `@/lib/og` : sans `ogMeta`, la fiche n'émettait aucun `og:image`.
  // `db_races` ne porte pas d'illustration — on laisse `image` vide, ce qui
  // fait pointer explicitement la carte de marque au lieu de rien.
  const description =
    markdownToPlainText(race.description, { max: 160 }) ||
    `Détails de la race ${race.name} dans l'univers Dragon Ball.`;
  return {
    title: `${race.name} — Race Dragon Ball`,
    description,
    keywords: mergeKeywords(
      [race.name, race.nameJa, "race Dragon Ball", "peuples Dragon Ball"],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
    ...ogMeta({
      title: `${race.name} — Race Dragon Ball`,
      description,
      canonical: `/wiki/races/${slug}`,
    }),
  };
}

/**
 * Les variantes sont ÉCRITES EN ENTIER dans chaque thème (`barre`, `survol`).
 * Tailwind scanne le source : une classe composée à l'exécution
 * (`hover:${theme.text}`, `theme.text.replace("text-", "bg-")`) n'apparaît
 * nulle part littéralement, donc la règle n'est jamais générée — le filet
 * d'accent du panneau restait transparent et le survol du lien de la planète
 * d'origine ne changeait pas de couleur.
 */
const defaultTheme = {
  text: "text-amber-400",
  barre: "bg-amber-400",
  survol: "hover:text-amber-400",
  border: "border-amber-500/30",
  glow: "shadow-[0_0_40px_rgba(245,158,11,0.1)]",
  accentBg: "bg-amber-500/10",
  accentBorder: "border-amber-500/20",
};

const colorThemes: Record<string, typeof defaultTheme> = {
  saiyan: {
    text: "text-dbz-orange",
    barre: "bg-dbz-orange",
    survol: "hover:text-dbz-orange",
    border: "border-dbz-orange/30",
    glow: "shadow-[0_0_40px_rgba(255,178,0,0.12)]",
    accentBg: "bg-dbz-orange/10",
    accentBorder: "border-dbz-orange/20",
  },
  human: {
    text: "text-zinc-300",
    barre: "bg-zinc-300",
    survol: "hover:text-zinc-300",
    border: "border-zinc-500/30",
    glow: "shadow-[0_0_40px_rgba(250,250,250,0.08)]",
    accentBg: "bg-zinc-500/10",
    accentBorder: "border-zinc-500/20",
  },
  namekian: {
    text: "text-emerald-400",
    barre: "bg-emerald-400",
    survol: "hover:text-emerald-400",
    border: "border-emerald-500/30",
    glow: "shadow-[0_0_40px_rgba(16,185,129,0.12)]",
    accentBg: "bg-emerald-500/10",
    accentBorder: "border-emerald-500/20",
  },
  "frieza-race": {
    text: "text-purple-400",
    barre: "bg-purple-400",
    survol: "hover:text-purple-400",
    border: "border-purple-500/30",
    glow: "shadow-[0_0_40px_rgba(168,85,247,0.12)]",
    accentBg: "bg-purple-500/10",
    accentBorder: "border-purple-500/20",
  },
  android: {
    text: "text-cyan-400",
    barre: "bg-cyan-400",
    survol: "hover:text-cyan-400",
    border: "border-cyan-500/30",
    glow: "shadow-[0_0_40px_rgba(6,182,212,0.12)]",
    accentBg: "bg-cyan-500/10",
    accentBorder: "border-cyan-500/20",
  },
  majin: {
    text: "text-pink-400",
    barre: "bg-pink-400",
    survol: "hover:text-pink-400",
    border: "border-pink-500/30",
    glow: "shadow-[0_0_40px_rgba(244,63,94,0.12)]",
    accentBg: "bg-pink-500/10",
    accentBorder: "border-pink-500/20",
  },
  "god-of-destruction": {
    text: "text-violet-400",
    barre: "bg-violet-400",
    survol: "hover:text-violet-400",
    border: "border-violet-600/30",
    glow: "shadow-[0_0_40px_rgba(139,92,246,0.12)]",
    accentBg: "bg-violet-600/10",
    accentBorder: "border-violet-600/20",
  },
  angel: {
    text: "text-sky-300",
    barre: "bg-sky-300",
    survol: "hover:text-sky-300",
    border: "border-sky-300/30",
    glow: "shadow-[0_0_40px_rgba(125,211,252,0.12)]",
    accentBg: "bg-sky-300/10",
    accentBorder: "border-sky-300/20",
  },
  kaioshin: {
    text: "text-indigo-300",
    barre: "bg-indigo-300",
    survol: "hover:text-indigo-300",
    border: "border-indigo-400/30",
    glow: "shadow-[0_0_40px_rgba(129,140,248,0.12)]",
    accentBg: "bg-indigo-400/10",
    accentBorder: "border-indigo-400/20",
  },
  demon: {
    text: "text-red-500",
    barre: "bg-red-500",
    survol: "hover:text-red-500",
    border: "border-red-600/30",
    glow: "shadow-[0_0_40px_rgba(239,68,68,0.12)]",
    accentBg: "bg-red-600/10",
    accentBorder: "border-red-600/20",
  },
};

export default async function RaceDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const race = await getShenronRace(slug);

  if (!race) notFound();

  const theme = colorThemes[slug] || defaultTheme;
  const representative = race.characters.find((character) => character.image);
  const raceLd: WithContext<DefinedTerm> = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: race.name,
    alternateName: race.nameJa ?? undefined,
    description: markdownToPlainText(race.description, { max: 300 }) || undefined,
    url: `${SITE_URL}/wiki/races/${slug}`,
    inDefinedTermSet: `${SITE_URL}/wiki/races`,
  };

  return (
    <WikiDetailPage
      entity={race.name}
      source="db_races"
      jsonLd={raceLd}
      image={representative?.image}
      imageAlt={representative?.name}
      imageCaption={
        representative && (
          <T k="wikiCatalogue.representativeArtwork" values={{ name: representative.name }} />
        )
      }
      crumbs={[
        {
          label: "Races & peuples",
          display: <T k="wiki.racesHub.crumb" />,
          href: "/wiki/races",
        },
        { label: race.name },
      ]}
      edit={{ table: "db_races", id: race.id, indexHref: "/wiki/races", label: race.name }}
      header={
        <WikiEntityHeader
          name={race.name}
          nameJa={race.nameJa}
          chips={
            <span className={`font-saiyan text-xs tracking-[0.2em] uppercase ${theme.text}`}>
              <T k="wiki.raceDetail.biologicalClassification" />
            </span>
          }
        />
      }
      aside={
        <>
          {race.homePlanet && (
            <div
              className={`dbz-panel p-6 border ${theme.border} ${theme.glow} flex flex-col items-center text-center space-y-4`}
            >
              <p className={`text-xs font-bold ${theme.text} tracking-[0.18em] uppercase`}>
                <T k="wiki.raceDetail.homeWorld" />
              </p>

              {race.homePlanet.image && (
                <div className="relative w-28 h-28 overflow-hidden bg-black/40 rounded-full flex items-center justify-center p-3 border border-white/5">
                  <img
                    src={assetUrl(race.homePlanet.image)}
                    width={88}
                    height={88}
                    loading="lazy"
                    decoding="async"
                    alt={race.homePlanet.name}
                    className="w-full h-full object-contain drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]"
                  />
                </div>
              )}

              <h3 className="text-2xl font-saiyan tracking-widest text-white">
                <GatedWrap href="/wiki/locations" className={`${theme.survol} transition-colors`}>
                  {race.homePlanet.name}
                </GatedWrap>
              </h3>

              {race.homePlanet.description && (
                <p className="text-sm leading-relaxed text-white/70">
                  {race.homePlanet.description}
                </p>
              )}
            </div>
          )}

          {(() => {
            const lore = getRaceLoreMeta(slug);
            return (
              <div className={`dbz-panel p-6 border ${theme.border} space-y-4`}>
                <div>
                  <p className={`text-xs font-bold ${theme.text} tracking-[0.18em] uppercase`}>
                    <T k={`wiki.races.categories.${RACE_CATEGORY_KEYS[lore.category]}`} />
                  </p>
                  <h3 className="font-saiyan text-xl text-white tracking-wider mt-1">
                    <T k="wiki.raceDetail.traitsBiology" />
                  </h3>
                </div>
                <ul className="space-y-2 text-xs text-white/80">
                  {lore.traits.map((trait) => (
                    <li key={trait} className="flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${theme.barre} shrink-0`} />
                      <span>{trait}</span>
                    </li>
                  ))}
                </ul>

                {lore.relatedTransformations && lore.relatedTransformations.length > 0 && (
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                      <T k="wiki.raceDetail.relatedTransformations" />
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {lore.relatedTransformations.map((tr) =>
                        tr.slug ? (
                          <GatedWrap
                            key={tr.label}
                            href={`/wiki/transformations/${tr.slug}`}
                            className="rounded-md border border-white/15 bg-black/50 px-2.5 py-1 text-[11px] font-medium text-white/85 hover:border-dbz-orange hover:text-dbz-orange transition-colors"
                          >
                            {tr.label}
                          </GatedWrap>
                        ) : (
                          <span
                            key={tr.label}
                            className="rounded-md border border-white/10 bg-black/30 px-2.5 py-1 text-[11px] text-white/65"
                          >
                            {tr.label}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </>
      }
    >
      {race.article ? (
        <WikiArticle article={race.article} sources={race.articleSources} />
      ) : !race.description ? (
        <WikiFicheVide table="db_races" rowId={race.id} label={race.name} what="race" />
      ) : (
        <div
          className={`dbz-panel relative overflow-hidden p-5 sm:p-8 ${theme.border} ${theme.glow}`}
        >
          <div className={`absolute top-0 left-0 w-1.5 h-full ${theme.barre}`} />
          <div className="prose prose-invert max-w-none wiki-content">
            <WikiMarkdown body={race.description} />
          </div>
        </div>
      )}
      {race.characters && race.characters.length > 0 && (
        <RaceMembersGrid
          members={race.characters.map((c) => ({
            id: c.id,
            slug: c.slug,
            name: c.name,
            imageUrl: assetUrl(c.image),
          }))}
        />
      )}

      <WikiEntitySections entityType="race" entityId={race.id} />
      <EntityParticipation
        kind="wiki"
        table="db_races"
        id={race.id}
        path={`/wiki/races/${slug}`}
        label={race.name}
      />
    </WikiDetailPage>
  );
}
