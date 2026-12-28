// Keep the index loader scoped to the catalogue, not streamed detail routes.
import { Suspense } from "react";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { JsonLd } from "@/components/JsonLd";
import { SectionUnavailable } from "@/components/wiki/SectionUnavailable";
import { SITE_URL } from "@/lib/config";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T } from "@/components/T";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { SagasEventsHub, type ArcLite } from "@/components/wiki/SagasEventsHub";
import { mergeEnrichedBattles, mergeEnrichedTournaments } from "@/lib/sagas-battles-enrichment";
import { mergeSupplementalTimelineEvents } from "@/lib/timeline-chronology-data";
import { pageHero } from "@/lib/banner-config";

export const revalidate = 3600;

const SAGAS_TITLE = "Sagas, arcs & événements Dragon Ball";
const SAGAS_DESCRIPTION =
  "Toutes les sagas, arcs narratifs, combats d'anthologie, tournois martiaux et repères chronologiques de Dragon Ball, Z, Super, GT et Daima.";

export const metadata: Metadata = {
  title: SAGAS_TITLE,
  description: SAGAS_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "sagas Dragon Ball",
      "arcs Dragon Ball",
      "combats Dragon Ball",
      "tournois Dragon Ball",
      "chronologie Dragon Ball",
    ],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: SAGAS_TITLE,
    description: SAGAS_DESCRIPTION,
    canonical: "/wiki/sagas",
    type: "website",
  }),
};

export default async function SagasPage() {
  const [data, arcsData, battles, tournaments, timelineEvents, sagasHero, combatsHero] =
    await Promise.all([
      dbUniverse.sagas(),
      dbUniverse.arcs(),
      dbUniverse.battles().then((r) => r ?? []),
      dbUniverse.tournaments().then((r) => r ?? []),
      dbUniverse.timelineEvents().then((r) => r ?? []),
      pageHero("sagas"),
      pageHero("combats"),
    ]);

  if (!data || data.sagas.length === 0) {
    return <SectionUnavailable title={<T k="wiki.sagas.title" />} />;
  }

  const sagas = data.sagas;
  const arcs = (arcsData?.arcs ?? []) as ArcLite[];
  const enrichedBattles = mergeEnrichedBattles(battles, sagas, arcs);
  const enrichedTournaments = mergeEnrichedTournaments(tournaments);
  const enrichedTimelineEvents = mergeSupplementalTimelineEvents(timelineEvents);
  const totalEvents =
    enrichedBattles.length + enrichedTournaments.length + enrichedTimelineEvents.length;

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: SAGAS_TITLE,
    description: SAGAS_DESCRIPTION,
    url: `${SITE_URL}/wiki/sagas`,
    inLanguage: "fr",
  };

  return (
    <WikiIndexPage
      eyebrow={<T k="wiki.sagas.eyebrow" />}
      title={<T k="wiki.sagas.title" />}
      lead={
        <T
          k="wiki.sagas.lead"
          values={{ sagas: sagas.length, arcs: arcs.length, events: totalEvents }}
        />
      }
      image={sagasHero}
      imageAltKey="wiki.sagas.heroAlt"
      crumbs={[{ label: "Sagas & événements", display: <T k="wiki.sagas.title" /> }]}
      category="sagas"
      contributeKey="kit.contribute.what.saga"
    >
      <JsonLd data={collectionLd} />
      <Suspense
        fallback={
          <div className="p-8 text-center text-xs text-white/50">
            <T k="wiki.sagas.loadingIndex" />
          </div>
        }
      >
        <SagasEventsHub
          sagas={sagas}
          arcs={arcs}
          battles={enrichedBattles}
          tournaments={enrichedTournaments}
          timelineEvents={enrichedTimelineEvents}
          combatsHero={combatsHero}
        />
      </Suspense>
    </WikiIndexPage>
  );
}
