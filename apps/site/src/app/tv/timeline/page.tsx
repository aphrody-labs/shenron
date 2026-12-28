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
import { DRAGON_BALL_MEDIA_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { MEDIA_ORIGIN, rewriteLegacyTvHref, tvCanonicalUrl } from "@/lib/tv";
import { JsonLd } from "@/components/JsonLd";
import { ChronologieTabs } from "@/components/wiki/ChronologieTabs";
import { TvTimelineView } from "@/components/tv/TvTimelineView";
import type { BreadcrumbList, ItemList, WithContext } from "schema-dts";

export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: "Chronologie universelle — DBFR TV" },
  description:
    "La chronologie complète de Dragon Ball : épisodes, films, OAV et manga (DB, DBZ, GT, Super, Daima) réunis sur une seule frise sur DBFR TV.",
  keywords: mergeKeywords(
    [
      "chronologie Dragon Ball",
      "ordre visionnage Dragon Ball",
      "ordre de visionnage Dragon Ball",
      "arcs Dragon Ball",
      "sagas Dragon Ball",
      "canon Dragon Ball",
    ],
    DRAGON_BALL_MEDIA_KEYWORDS,
  ),
  ...ogMeta({
    title: "Chronologie universelle Dragon Ball — DBFR TV",
    description: "Tous les épisodes, films et tomes du manga Dragon Ball sur une frise unique.",
    type: "website",
    canonical: tvCanonicalUrl("/timeline"),
  }),
};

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
          Object.assign({}, item, { href: rewriteLegacyTvHref(item.href) }),
        )
      : [];

  const breadcrumbJsonLd: WithContext<BreadcrumbList> = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "DBFR TV", item: MEDIA_ORIGIN },
      { "@type": "ListItem", position: 2, name: "Chronologie", item: tvCanonicalUrl("/timeline") },
    ],
  };

  if (items.length === 0) {
    return (
      <>
        <JsonLd data={breadcrumbJsonLd} />
        <TvTimelineView empty episodesCount={0} moviesCount={0} ageEventsCount={0} />
      </>
    );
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
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem" as const,
      position: i + 1,
      name: it.title,
      url: it.href.startsWith("http") ? it.href : tvCanonicalUrl(it.href.replace(/^\/tv/, "")),
    })),
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <TvTimelineView
        empty={false}
        episodesCount={episodes}
        moviesCount={movies}
        ageEventsCount={ageEvents.length}
        tabsSlot={
          <ChronologieTabs
            mediaItems={items}
            ageEvents={ageEvents}
            sagas={atlas.sagas}
            arcs={atlas.arcs}
          />
        }
      />
    </>
  );
}
