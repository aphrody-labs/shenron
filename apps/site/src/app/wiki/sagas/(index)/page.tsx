// Keep the index loader scoped to the catalogue, not streamed detail routes.
import { Suspense } from "react";
import type { Metadata } from "next";
import { SectionUnavailable } from "@/components/wiki/SectionUnavailable";
import { dbUniverse } from "@/lib/db-universe";
import { T } from "@/components/T";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { SagasEventsHub, type ArcLite } from "@/components/wiki/SagasEventsHub";
import { mergeEnrichedBattles, mergeEnrichedTournaments } from "@/lib/sagas-battles-enrichment";
import { mergeSupplementalTimelineEvents } from "@/lib/timeline-chronology-data";
import { pageHero } from "@/lib/banner-config";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Sagas, arcs & événements Dragon Ball",
  description:
    "Toutes les sagas, arcs narratifs, combats d'anthologie, tournois martiaux et repères chronologiques de Dragon Ball, Z, Super, GT et Daima.",
  alternates: { canonical: "/wiki/sagas" },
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
      imageAlt="Bannière officielle Dragon Ball"
      crumbs={[{ label: "Sagas & événements", display: <T k="wiki.sagas.title" /> }]}
      category="sagas"
      contributeKey="kit.contribute.what.saga"
    >
      <Suspense
        fallback={
          <div className="p-8 text-center text-xs text-white/50">
            Chargement de l&apos;index Sagas &amp; Événements...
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
