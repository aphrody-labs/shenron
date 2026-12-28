// SPDX-License-Identifier: Apache-2.0
import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { BreadcrumbList, WebApplication, WithContext } from "schema-dts";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { JsonLd } from "@/components/JsonLd";
import { PageShell } from "@/components/kit";
import { LensWorkbench } from "@/components/lens/LensWorkbench";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_MEDIA_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { MEDIA_ORIGIN, mediaCanonicalUrl } from "@/lib/tv";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("lens");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    keywords: mergeKeywords(
      [
        "recherche visuelle Dragon Ball",
        "trouver épisode Dragon Ball par image",
        "Dragon Ball Lens",
        "identifier scène Dragon Ball",
        "recherche par image manga Dragon Ball",
      ],
      DRAGON_BALL_MEDIA_KEYWORDS,
    ),
    ...ogMeta({
      title: t("metaTitle"),
      description: t("metaDescription"),
      type: "website",
      canonical: mediaCanonicalUrl("/lens"),
    }),
  };
}

export default async function LensPage() {
  const t = await getTranslations("lens");
  const canonicalUrl = mediaCanonicalUrl("/lens");
  const appJsonLd: WithContext<WebApplication> = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: t("metaTitle"),
    description: t("metaDescription"),
    url: canonicalUrl,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "All",
    inLanguage: "fr",
    isAccessibleForFree: true,
  };
  const breadcrumbJsonLd: WithContext<BreadcrumbList> = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "DBMedia", item: MEDIA_ORIGIN },
      { "@type": "ListItem", position: 2, name: t("pageTitle"), item: canonicalUrl },
    ],
  };

  return (
    <PageShell width="default" rhythm="tight">
      <JsonLd data={appJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <PageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} />
      <Suspense fallback={null}>
        <LensWorkbench />
      </Suspense>
    </PageShell>
  );
}
