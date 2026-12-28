// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/kit";
import { T } from "@/components/T";
import { CatalogControls } from "@/components/catalog/CatalogControls";
import { CatalogRecordContent } from "@/components/catalog/CatalogRecordContent";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { clampTitle } from "@/lib/seo-title";
import { readCatalogDetail } from "@/lib/catalog-explorer";
import { catalogHref } from "@/lib/catalog-explorer-contract";
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; id: string }>;
}): Promise<Metadata> {
  const { category, id } = await params;
  const item = await readCatalogDetail(category, id);
  if (!item) return { title: "Fiche introuvable" };
  const title = clampTitle(item.title, " — Catalogue Dragon Ball");
  const description =
    item.description?.trim() || `${item.title} — Notice publique du catalogue Dragon Ball FR.`;
  const image = item.image && /^https?:\/\//i.test(item.image) ? item.image : undefined;
  return {
    title,
    description,
    keywords: mergeKeywords(
      [item.title, category, "catalogue Dragon Ball"],
      DRAGON_BALL_CORE_KEYWORDS,
    ),
    ...ogMeta({
      title: item.title,
      description,
      image,
      canonical: `/catalog/${category}/${id}`,
      type: "article",
    }),
  };
}
export default async function CatalogRecord({
  params,
}: {
  params: Promise<{ category: string; id: string }>;
}) {
  const { category, id } = await params;
  const item = await readCatalogDetail(category, id);
  if (!item) notFound();
  return (
    <PageShell rhythm="loose">
      <article className="mx-auto min-w-0 max-w-4xl">
        <Link href={catalogHref(category)} className="text-dbz-gold">
          <T k={`catalog.categories.${category}`} />
        </Link>
        <h1 className="mt-5 break-words font-display text-3xl">{item.title}</h1>
        <CatalogControls />
        <CatalogRecordContent item={item} />
      </article>
    </PageShell>
  );
}
