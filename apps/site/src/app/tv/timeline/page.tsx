// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { applyChronology } from "@aphrody/shenron-config/chronology";
import {
  getChronologyConfig,
  getTimelineAtlas,
  getTimelineEvents,
  getTimelineItems,
} from "@/lib/chronology-config";
import { ogMeta } from "@/lib/og";
import { JsonLd } from "@/components/JsonLd";
import { ChronologyAtlas } from "@/components/wiki/ChronologyAtlas";
import { ChronologieTabs } from "@/components/wiki/ChronologieTabs";
import { TvTimelineView } from "@/components/tv/TvTimelineView";
import type { ItemList, WithContext } from "schema-dts";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Chronologie universelle — Shenron TV",
  description:
    "La chronologie complète de Dragon Ball : épisodes, films, OAV et manga (DB, DBZ, GT, Super, Daima) réunis sur une seule frise sur Shenron TV.",
  ...ogMeta({
    title: "Chronologie universelle Dragon Ball — Shenron TV",
    description: "Tous les épisodes, films et tomes du manga Dragon Ball sur une frise unique.",
    type: "website",
    canonical: "https://tv.dragonballfr.com/timeline",
  }),
};

function rewriteTimelineHref(href: string): string {
  if (href.startsWith("/wiki/episodes/")) {
    return `/tv/watch/${href.slice("/wiki/episodes/".length)}`;
  }
  if (href.startsWith("/wiki/movies/")) {
    return `/tv/movies/${href.slice("/wiki/movies/".length)}`;
  }
  return href;
}

export default async function TvTimelinePage() {
  const [raw, config, ageEvents, atlas] = await Promise.all([
    getTimelineItems().catch(() => []),
    getChronologyConfig(),
    getTimelineEvents().catch(() => []),
    getTimelineAtlas().catch(() => ({ sagas: [], arcs: [], databooks: [] })),
  ]);

  const items =
    raw && raw.length > 0
      ? applyChronology(raw, config).map((item) =>
          Object.assign({}, item, { href: rewriteTimelineHref(item.href) }),
        )
      : [];

  if (items.length === 0) {
    return <TvTimelineView empty episodesCount={0} moviesCount={0} ageEventsCount={0} />;
  }

  const episodes = items.filter((i) => i.kind === "episode").length;
  const movies = items.filter((i) => i.kind === "movie").length;

  const jsonLd: WithContext<ItemList> = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Chronologie universelle Dragon Ball — Shenron TV",
    description: "Ordre officiel de visionnage et de lecture : épisodes, films et manga.",
    numberOfItems: items.length,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    itemListElement: items.slice(0, 200).map((it, i) => ({
      "@type": "ListItem" as const,
      position: i + 1,
      name: it.title,
      url: it.href.startsWith("http")
        ? it.href
        : `https://tv.dragonballfr.com${it.href.replace(/^\/tv/, "")}`,
    })),
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <TvTimelineView
        empty={false}
        episodesCount={episodes}
        moviesCount={movies}
        ageEventsCount={ageEvents.length}
        atlasSlot={
          <ChronologyAtlas
            episodes={episodes}
            movies={movies}
            sagas={atlas.sagas}
            arcs={atlas.arcs}
            databooks={atlas.databooks}
          />
        }
        tabsSlot={<ChronologieTabs mediaItems={items} ageEvents={ageEvents} />}
      />
    </>
  );
}
