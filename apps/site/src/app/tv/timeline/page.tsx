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
import type { BreadcrumbList, FAQPage, ItemList, WithContext } from "schema-dts";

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

  const faqJsonLd: WithContext<FAQPage> = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: "fr",
    mainEntity: [
      {
        "@type": "Question",
        name: "Dans quel ordre regarder Dragon Ball ?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "L'ordre principal recommandé est : Dragon Ball (153 épisodes), puis Dragon Ball Z (291 épisodes) ou Dragon Ball Z Kai (version remasterisée plus fidèle au manga), puis Dragon Ball Daima (situé après l'arc Majin Boo), puis Dragon Ball Super (131 épisodes) et les films supervisés Dragon Ball Super: Broly et Dragon Ball Super: Super Hero.",
        },
      },
      {
        "@type": "Question",
        name: "Faut-il regarder Dragon Ball Z ou Dragon Ball Z Kai ?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Les deux séries racontent la même histoire issue du manga d'Akira Toriyama. Dragon Ball Z est la diffusion originale de 1989 avec des épisodes hors-série (fillers). Dragon Ball Z Kai retire la majorité des longueurs et suit le rythme du manga.",
        },
      },
      {
        "@type": "Question",
        name: "Dragon Ball GT est-il canon ?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Non. Dragon Ball GT est une suite animée produite par Toei Animation en 1996 sans scénario original d'Akira Toriyama dans le manga. Elle se déroule dans une continuité alternative distincte de Dragon Ball Super.",
        },
      },
      {
        "@type": "Question",
        name: "Où se situe Dragon Ball Daima dans la chronologie ?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Dragon Ball Daima (supervisé par Akira Toriyama) se situe chronologiquement après la défaite de Majin Boo dans le manga original Dragon Ball.",
        },
      },
    ],
  };

  if (items.length === 0) {
    return (
      <>
        <JsonLd data={breadcrumbJsonLd} />
        <JsonLd data={faqJsonLd} />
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
      <JsonLd data={faqJsonLd} />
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
