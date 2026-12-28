import type { Action, Graph, Organization, WebSite } from "schema-dts";
import { JsonLd as PortableJsonLd } from "@aphrody/shenron-ui/server";
import { DISCORD_INVITE, DOCS_ORIGIN, SITE_URL } from "@/lib/config";
import { DRAGON_BALL_CORE_KEYWORDS } from "@/lib/seo-keywords";
import { MEDIA_ORIGIN } from "@/lib/tv";

const ORGANIZATION_ID = `${SITE_URL}/#organization`;

/**
 * Site-wide linked JSON-LD graph (rendered on all pages via RootLayout):
 * - Organization (`#organization`) with ImageObject logo and cross-property sameAs
 * - WebSite (`dragonballfr.com/#website`) with SearchAction targeting `/wiki/search?q=`
 * - WebSite (`dbmedia.fun/#website`) for the dedicated media hub
 * Inert Server Component with zero client JS and no cookie/header reads so CDN caching stays intact.
 */
const organization: Organization = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "DBFR — Dragon Ball France",
  alternateName: ["DBFR", "Dragon Ball France", "dragonballfr.com", "DBMedia"],
  url: SITE_URL,
  logo: {
    "@type": "ImageObject",
    url: `${SITE_URL}/apple-touch-icon.png`,
    width: "180",
    height: "180",
  },
  description:
    "The French-language Dragon Ball encyclopedia and community: characters, sagas, planets, manga, anime, movies, databooks and canon, sourced from Akira Toriyama's manga and the official databooks.",
  knowsAbout: [
    "Dragon Ball",
    "Dragon Ball Z",
    "Dragon Ball GT",
    "Dragon Ball Super",
    "Dragon Ball Daima",
    "Akira Toriyama",
    "Dragon Ball manga",
    "Dragon Ball databooks",
    "Dragon Ball canon",
  ],
  sameAs: [
    MEDIA_ORIGIN,
    DOCS_ORIGIN,
    DISCORD_INVITE,
    "https://www.tiktok.com/@goku_dbfr",
    "https://github.com/aphrody-labs/shenron",
  ],
};

// `query-input` is a Google Sitelinks Search Box extension outside schema-dts typings.
const searchAction = {
  "@type": "SearchAction",
  target: {
    "@type": "EntryPoint",
    urlTemplate: `${SITE_URL}/wiki/search?q={search_term_string}`,
  },
  "query-input": "required name=search_term_string",
} as unknown as Action;

const primaryWebsite: WebSite = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "DBFR — Dragon Ball France",
  url: SITE_URL,
  description:
    "Dragon Ball wiki and encyclopedia: characters, transformations, techniques, sagas, timeline, manga chapters and official databooks, with a sourced canon verdict.",
  publisher: { "@id": ORGANIZATION_ID },
  inLanguage: ["fr", "en", "ja"],
  keywords: DRAGON_BALL_CORE_KEYWORDS.join(", "),
  about: {
    "@type": "CreativeWorkSeries",
    name: "Dragon Ball",
    alternateName: [
      "ドラゴンボール",
      "Dragon Ball Z",
      "Dragon Ball Super",
      "Dragon Ball Daima",
    ],
    sameAs: [
      "https://www.wikidata.org/wiki/Q2020",
      "https://www.wikidata.org/wiki/Q15051307",
      "https://fr.wikipedia.org/wiki/Dragon_Ball",
    ],
    creator: {
      "@type": "Person",
      name: "Akira Toriyama",
      alternateName: "鳥山明",
      sameAs: "https://www.wikidata.org/wiki/Q208582",
    },
  },
  potentialAction: searchAction,
};

const mediaWebsite: WebSite = {
  "@type": "WebSite",
  "@id": `${MEDIA_ORIGIN}/#website`,
  url: MEDIA_ORIGIN,
  name: "DBMedia — Dragon Ball TV, Manga & Databooks",
  description:
    "Dedicated Dragon Ball France media hub: animated episodes, movies, OVAs, editorial timeline, manga reader, official databooks, GIFs and music.",
  publisher: { "@id": ORGANIZATION_ID },
  inLanguage: ["fr", "en", "ja"],
  about: {
    "@type": "CreativeWorkSeries",
    name: "Dragon Ball",
    sameAs: [
      "https://www.wikidata.org/wiki/Q2020",
      "https://www.wikidata.org/wiki/Q15051307",
      "https://fr.wikipedia.org/wiki/Dragon_Ball",
    ],
  },
};

const siteGraph: Graph = {
  "@context": "https://schema.org",
  "@graph": [organization, primaryWebsite, mediaWebsite],
};

export function SiteJsonLd() {
  return <PortableJsonLd data={siteGraph as unknown as Record<string, unknown>} />;
}
