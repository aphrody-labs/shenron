// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { PageShell } from "@/components/kit";
import { T } from "@/components/T";
import { CatalogControls } from "@/components/catalog/CatalogControls";
import { CatalogCategoryCards } from "@/components/catalog/CatalogCards";
import { PublicOpenDataPanel } from "@/components/wiki/PublicOpenDataPanel";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { readCatalogSummary } from "@/lib/catalog-explorer";
import { getPublicDbCatalog } from "@/lib/public-db-catalog";
import { getDictionary } from "@/lib/i18n";
export const dynamic = "force-dynamic";
const CATALOG_TITLE = getDictionary("fr").catalog.title;
const CATALOG_DESCRIPTION = getDictionary("fr").catalog.description;
export const metadata: Metadata = {
  title: CATALOG_TITLE,
  description: CATALOG_DESCRIPTION,
  keywords: mergeKeywords(
    ["catalogue Dragon Ball", "archives Dragon Ball", "open data Dragon Ball"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: CATALOG_TITLE,
    description: CATALOG_DESCRIPTION,
    canonical: "/catalog",
    type: "website",
  }),
};
export default async function CatalogIndex() {
  const [summary, publicDb] = await Promise.all([readCatalogSummary(), getPublicDbCatalog()]);
  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: CATALOG_TITLE,
    description: CATALOG_DESCRIPTION,
    url: `${SITE_URL}/catalog`,
    inLanguage: "fr",
  };
  return (
    <PageShell rhythm="loose">
      <JsonLd data={collectionLd} />
      <h1 className="font-display text-3xl text-dbz-gold">
        <T k="catalog.title" />
      </h1>
      <p className="mt-3">
        <T k="catalog.description" />
      </p>
      <CatalogControls />
      <div className="mb-6 flex flex-wrap gap-3">
        <Link href="/catalog/assets" className="dbz-button inline-flex">
          <T k="catalog.assets" />
        </Link>
        <Link href="/assets" className="dbz-button inline-flex">
          <T k="assetsPage.eyebrow" />
        </Link>
        <Link href="/api/catalog/db" prefetch={false} className="dbz-button inline-flex">
          <T k="openData.links.publicDb" />
        </Link>
      </div>
      <CatalogCategoryCards categories={summary.categories} />
      <div className="mt-10">
        <PublicOpenDataPanel catalog={publicDb} />
      </div>
      <p className="mt-6 text-xs text-white/60">
        <T k="catalog.observed" values={{ time: summary.observedAt }} />
      </p>
    </PageShell>
  );
}
