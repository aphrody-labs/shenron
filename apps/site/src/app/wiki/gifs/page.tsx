// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { ImageGallery, WithContext } from "schema-dts";
import { PageShell } from "@/components/kit";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { T } from "@/components/T";
import { GifLibrary } from "@/components/gifs/GifLibrary";
import { readGifCatalog } from "@/lib/gif-catalog";
import { gifPage, gifQuery } from "@/lib/gif-catalog-contract";
import { getDictionary } from "@/lib/i18n";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_MEDIA_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { mediaCanonicalUrl } from "@/lib/tv";

export const dynamic = "force-dynamic";

const gifDict = getDictionary("fr").gifLibrary;

export const metadata: Metadata = {
  title: gifDict.title,
  description: gifDict.description,
  keywords: mergeKeywords(
    [
      "GIFs Dragon Ball",
      "Goku GIF",
      "Vegeta GIF",
      "Kamehameha GIF",
      "Super Saiyan GIF",
      "GIFs animés Dragon Ball",
    ],
    DRAGON_BALL_MEDIA_KEYWORDS,
  ),
  ...ogMeta({
    title: gifDict.title,
    description: gifDict.description,
    type: "website",
    canonical: mediaCanonicalUrl("/gifs"),
  }),
};

export default async function GifIndexPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const input = {
    page: Array.isArray(params.page) ? params.page[0] : params.page,
    q: Array.isArray(params.q) ? params.q[0] : params.q,
    revision: Array.isArray(params.revision) ? params.revision[0] : params.revision,
  };
  let data = gifPage(null, gifQuery({ q: input.q }));
  let error = false;
  try {
    data = await readGifCatalog(input);
  } catch {
    error = true;
  }
  const galleryJsonLd: WithContext<ImageGallery> = {
    "@context": "https://schema.org",
    "@type": "ImageGallery",
    name: gifDict.title,
    description: gifDict.description,
    url: mediaCanonicalUrl("/gifs"),
    inLanguage: "fr",
  };
  return (
    <PageShell rhythm="loose">
      <JsonLd data={galleryJsonLd} />
      <Breadcrumbs items={[{ label: "GIFs", display: <T k="gifLibrary.title" /> }]} />
      <h1 className="font-display text-3xl text-dbz-gold">
        <T k="gifLibrary.title" />
      </h1>
      <p className="my-4 max-w-2xl text-os/80">
        <T k="gifLibrary.description" />
      </p>
      <GifLibrary data={data} error={error} />
    </PageShell>
  );
}
