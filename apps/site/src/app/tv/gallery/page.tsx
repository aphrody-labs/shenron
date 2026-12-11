// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { TvGalleryView } from "@/components/tv/TvGalleryView";
import { SITE_URL } from "@/lib/config";
import { queryPublicGallery } from "@/lib/gallery-catalog";
import { ogMeta } from "@/lib/og";
import { tvCanonicalUrl } from "@/lib/tv";

export const dynamic = "force-dynamic";

const GALLERY_TITLE = "Galerie TV Dragon Ball — Images, Vidéos, SVG & Uploads";
const GALLERY_DESC =
  "Galerie publique Dragon Ball : portraits, frames, GIFs, vidéos, couvertures manga, databooks et SVG Toriyama avec recherche fuzzy et téléchargement.";

export const metadata: Metadata = {
  title: GALLERY_TITLE,
  description: GALLERY_DESC,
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
    isPartOf: { "@type": "WebSite" as const, name: "Dragon Ball France", url: SITE_URL },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org" as const,
    "@type": "BreadcrumbList" as const,
    itemListElement: [
      { "@type": "ListItem" as const, position: 1, name: "Dragon Ball France", item: SITE_URL },
      { "@type": "ListItem" as const, position: 2, name: "Shenron TV", item: tvCanonicalUrl("/") },
      { "@type": "ListItem" as const, position: 3, name: "Galerie", item: canonicalUrl },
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
