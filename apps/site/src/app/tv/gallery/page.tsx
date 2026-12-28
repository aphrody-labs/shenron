// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { TvGalleryView } from "@/components/tv/TvGalleryView";
import { queryPublicGallery } from "@/lib/gallery-catalog";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_MEDIA_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { MEDIA_ORIGIN, tvCanonicalUrl } from "@/lib/tv";

export const dynamic = "force-dynamic";

const GALLERY_TITLE = "Galerie Dragon Ball — DBFR TV";
const GALLERY_DESC =
  "Galerie publique Dragon Ball : portraits, frames, GIFs, vidéos, couvertures manga, databooks et SVG Toriyama avec recherche fuzzy et téléchargement.";

export const metadata: Metadata = {
  title: { absolute: GALLERY_TITLE },
  description: GALLERY_DESC,
  robots: { index: false, follow: false },
  keywords: mergeKeywords(
    [
      "galerie Dragon Ball",
      "frames Dragon Ball",
      "illustrations Dragon Ball",
      "GIFs Dragon Ball",
      "Akira Toriyama",
    ],
    DRAGON_BALL_MEDIA_KEYWORDS,
  ),
  ...ogMeta({
    title: GALLERY_TITLE,
    description: GALLERY_DESC,
    type: "website",
    canonical: tvCanonicalUrl("/gallery"),
  }),
};

export default async function TvGalleryPage() {
  const initialData = await queryPublicGallery({ limit: 48, sort: "newest" });
  const canonicalUrl = tvCanonicalUrl("/gallery");
  const gallerySchema = {
    "@context": "https://schema.org" as const,
    "@type": "ImageGallery" as const,
    name: GALLERY_TITLE,
    description: GALLERY_DESC,
    url: canonicalUrl,
    inLanguage: "fr",
    isPartOf: { "@type": "WebSite" as const, name: "DBMedia · Dragon Ball France", url: MEDIA_ORIGIN },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org" as const,
    "@type": "BreadcrumbList" as const,
    itemListElement: [
      { "@type": "ListItem" as const, position: 1, name: "DBFR TV", item: MEDIA_ORIGIN },
      { "@type": "ListItem" as const, position: 2, name: "Galerie", item: canonicalUrl },
    ],
  };
  return (
    <>
      <JsonLd data={gallerySchema} />
      <JsonLd data={breadcrumbSchema} />
      <TvGalleryView initialData={initialData} />
    </>
  );
}
