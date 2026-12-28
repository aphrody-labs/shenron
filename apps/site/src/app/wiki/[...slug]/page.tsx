import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { DomainBar } from "@/components/kit/DomainBar";
import { T } from "@/components/T";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import { SITE_URL } from "@/lib/config";
import { db } from "@/lib/db";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { isCurrentUserAdmin } from "@/lib/session";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { Article, WithContext } from "schema-dts";
import Image from "next/image";
import { getFormatter, getTranslations } from "next-intl/server";

/** Extrait lisible du corps markdown, pour la balise description. */
function extrait(body: string, max = 160): string {
  const nu = body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_`|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return nu.length > max ? `${nu.slice(0, max - 1).trimEnd()}…` : nu;
}

// Chaque page wiki éditoriale portait le titre générique du site : ni résultat
// de recherche exploitable, ni aperçu de partage distinct sur Discord.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await db.query.wikiPages.findFirst({
    where: (p, { eq }) => eq(p.slug, slug[slug.length - 1]!),
    columns: { title: true, body: true, slug: true, visible: true },
    with: { category: { with: { parent: true } } },
  });
  // Metadata resolves before the stream (`wiki/loading.tsx` flushes a 200 otherwise):
  // an unknown slug — `/wiki/bardock.mp4` included — must answer a real 404.
  if (
    !page?.visible ||
    !page.category.visible ||
    (page.category.parent && !page.category.parent.visible)
  )
    notFound();
  const description = extrait(page.body) || `${page.title} — article du wiki Dragon Ball France.`;
  return {
    title: page.title,
    // Pas de champ résumé sur `WikiPage` : on dérive un extrait du corps
    // (markdown débarrassé de sa syntaxe la plus bruyante).
    description,
    keywords: mergeKeywords(
      [page.title, page.category.name, page.category.parent?.name],
      DRAGON_BALL_WIKI_KEYWORDS,
    ),
    // La canonique suit le SLUG, jamais le chemin demandé. La recherche ne
    // retient que le dernier segment : `/wiki/n-importe-quoi/toriyama` servait
    // donc la même page que `/wiki/toriyama` en se déclarant canonique à SA
    // propre URL — une famille infinie de doublons indexables, fabricable
    // depuis l'extérieur. Le sitemap, lui, n'a jamais publié qu'un segment.
    ...ogMeta({
      title: page.title,
      description,
      canonical: `/wiki/${page.slug}`,
      type: "article",
    }),
  };
}

export default async function WikiPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const pageSlug = slug[slug.length - 1];

  const page = await db.query.wikiPages.findFirst({
    where: (p, { eq }) => eq(p.slug, pageSlug),
    with: { category: { with: { parent: true } } },
  });

  if (
    !page?.visible ||
    !page.category.visible ||
    (page.category.parent && !page.category.parent.visible)
  )
    notFound();

  const [isAdmin, format, r] = await Promise.all([
    isCurrentUserAdmin(),
    getFormatter(),
    getTranslations("wikiPublic.reader"),
  ]);

  const url = `${SITE_URL}/wiki/${page.slug}`;
  const articleLd: WithContext<Article> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: page.title,
    description: extrait(page.body) || `${page.title} — article du wiki Dragon Ball France.`,
    dateModified: new Date(page.updatedAt).toISOString(),
    inLanguage: "fr",
    author: { "@type": "Organization", name: "Dragon Ball France" },
    publisher: {
      "@type": "Organization",
      name: "Dragon Ball France",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/favicon-96.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };

  return (
    <div className="wiki-container">
      <JsonLd data={articleLd} />
      <DomainBar domain="wiki" />
      <Breadcrumbs
        className="mb-8"
        items={[
          { label: "Wiki", display: <T k="wiki.breadcrumb" />, href: "/wiki" },
          ...(page.category.parent ? [{ label: page.category.parent.name }] : []),
          { label: page.category.name },
        ]}
      />
      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 overflow-hidden">
        <Image
          src="/dbz/kinto-un.svg"
          alt=""
          aria-hidden
          width={240}
          height={135}
          className="pointer-events-none absolute right-0 top-1/2 hidden -translate-y-1/2 opacity-[0.1] md:block"
        />
        <h1 className="font-saiyan text-4xl sm:text-5xl md:text-6xl font-bold tracking-wider text-white drop-shadow-[0_4px_16px_rgba(255,107,0,0.35)]">
          {page.title}
        </h1>
        {isAdmin && (
          <Link
            href={`/admin/wiki/page/${page.id}`}
            className="shrink-0 inline-flex items-center gap-2 rounded border-2 border-black bg-dbz-orange/20 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-dbz-orange shadow-[2px_2px_0px_black] hover:bg-dbz-orange hover:text-black transition-all"
          >
            {r("editPage")}
          </Link>
        )}
      </div>
      <div className="wiki-content-card">
        <div className="prose prose-invert max-w-none wiki-content">
          <WikiMarkdown body={page.body} />
        </div>
      </div>
      <div className="mt-16 pt-8 border-t border-dbz-border text-xs text-gray-500">
        {r("lastUpdated", { date: format.dateTime(new Date(page.updatedAt), "short") })}
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
