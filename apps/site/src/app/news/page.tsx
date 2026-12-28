import type { Metadata } from "next";
import type { Blog, WithContext } from "schema-dts";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_NEWS_KEYWORDS } from "@/lib/seo-keywords";
import { JournalIndex, journalPageCount, journalHref } from "./_journal";
import { pageHero } from "@/lib/banner-config";

// Aucun `searchParams` lu ici : la page 1 est PRÉRENDUE et cachée par le CDN.
// La pagination vit sous `/news/page/[n]` (cf. `_journal.tsx`).
export const revalidate = 60;

const NEWS_TITLE = "News — actualités Dragon Ball";
const NEWS_DESCRIPTION =
  "Sorties anime, chapitres du manga, films, événements et analyses. Les actualités Dragon Ball de la communauté francophone.";

export const metadata: Metadata = {
  title: NEWS_TITLE,
  description: NEWS_DESCRIPTION,
  keywords: [...DRAGON_BALL_NEWS_KEYWORDS],
  // `alternates.types` n'est pas rendu par vinext : son résolveur d'URL de métadonnées appelle
  // `url.startsWith("./")` sur le descripteur `{ url, title }` au lieu de son champ `url`, ce qui
  // lève `TypeError: url.startsWith is not a function` au milieu du rendu serveur. Le flux React
  // ne se termine alors jamais et Workers annule la requête au bout de 10 s (HTTP 500). Le lien
  // alternatif RSS est donc posé explicitement dans la page, comme l'est déjà `rel="next"`.
  ...ogMeta({
    title: NEWS_TITLE,
    description: NEWS_DESCRIPTION,
    canonical: "/news",
    type: "website",
  }),
};

/** Flux RSS de la rubrique, déclaré en `<link>` plutôt que par `alternates.types`. */
const RSS_ALTERNATE = {
  href: "/news/rss.xml",
  title: "News & Actualités — DBFR",
  type: "application/rss+xml",
} as const;

export default async function ActualitesPage() {
  // `rel="next"` en <head> : indique explicitement à un crawler que la série
  // continue, sans qu'il ait à découvrir le lien dans le corps de page.
  const [pages, banner] = await Promise.all([
    journalPageCount().catch(() => 1),
    pageHero("news").catch(() => null),
  ]);
  const blogLd: WithContext<Blog> = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: NEWS_TITLE,
    description: NEWS_DESCRIPTION,
    url: `${SITE_URL}/news`,
    inLanguage: "fr",
    publisher: {
      "@type": "Organization",
      name: "Dragon Ball France",
      url: SITE_URL,
    },
  };
  return (
    <>
      <JsonLd data={blogLd} />
      <link
        rel="alternate"
        type={RSS_ALTERNATE.type}
        href={RSS_ALTERNATE.href}
        title={RSS_ALTERNATE.title}
      />
      {pages > 1 && <link rel="next" href={journalHref(2)} />}
      <JournalIndex page={1} banner={banner} />
    </>
  );
}
