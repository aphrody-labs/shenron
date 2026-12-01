import type { Metadata } from "next";
import Link from "next/link";
import { JournalIndex, journalPageCount, journalHref } from "./_journal";
import { pageHero } from "@/lib/banner-config";

// Aucun `searchParams` lu ici : la page 1 est PRÉRENDUE et cachée par le CDN.
// La pagination vit sous `/news/page/[n]` (cf. `_journal.tsx`).
export const revalidate = 60;

export const metadata: Metadata = {
  title: "News — actualités Dragon Ball",
  description:
    "Sorties anime, chapitres du manga, films, événements et analyses. Les actualités Dragon Ball de la communauté francophone.",
  // `alternates.types` n'est pas rendu par vinext : son résolveur d'URL de métadonnées appelle
  // `url.startsWith("./")` sur le descripteur `{ url, title }` au lieu de son champ `url`, ce qui
  // lève `TypeError: url.startsWith is not a function` au milieu du rendu serveur. Le flux React
  // ne se termine alors jamais et Workers annule la requête au bout de 10 s (HTTP 500). Le lien
  // alternatif RSS est donc posé explicitement dans la page, comme l'est déjà `rel="next"`.
  alternates: { canonical: "/news" },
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
  return (
    <>
      <link
        rel="alternate"
        type={RSS_ALTERNATE.type}
        href={RSS_ALTERNATE.href}
        title={RSS_ALTERNATE.title}
      />
      {pages > 1 && <link rel="next" href={journalHref(2)} />}
      <JournalIndex
        page={1}
        banner={banner}
        intro={
          <p className="flex flex-col gap-2 rounded-lg border border-dbz-orange/25 bg-dbz-orange/[0.06] px-4 py-3 text-sm text-white/70 sm:flex-row sm:items-center sm:justify-between">
            <span>Les actus officielles Dragon Ball sont importées avec leur lien canonique.</span>
            <Link
              href="/sources/dragon-ball"
              className="inline-flex min-h-11 shrink-0 items-center rounded-sm font-semibold text-dbz-orange hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere"
            >
              Voir les sources
            </Link>
          </p>
        }
      />
    </>
  );
}
