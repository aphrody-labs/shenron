// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { TvGalleryView } from "@/components/tv/TvGalleryView";
import { queryPublicGallery } from "@/lib/gallery-catalog";
import { ogMeta } from "@/lib/og";
import { tvCanonicalUrl } from "@/lib/tv";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Galerie TV Dragon Ball — Images, Vidéos, SVG & Uploads",
  description:
    "Explorez la galerie publique Dragon Ball (portraits, frames, GIFs, vidéos, couvertures manga, databooks, SVG Toriyama et uploads communautaires) avec recherche intelligente fuzzy, tri complet et téléchargement direct.",
  ...ogMeta({
    title: "Galerie TV Dragon Ball — Images, Vidéos, SVG & Uploads",
    description:
      "Recherche intelligente fuzzy, tri complet, téléchargement direct et upload public sur le CDN Dragon Ball France.",
    type: "website",
    canonical: tvCanonicalUrl("/gallery"),
  }),
};

export default async function TvGalleryPage() {
  const initialData = await queryPublicGallery({ limit: 48, sort: "newest" });
  return <TvGalleryView initialData={initialData} />;
}
