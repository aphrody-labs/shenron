import type { Metadata } from "next";
import { SITE_URL } from "@/lib/config";
import { mergeKeywords } from "@/lib/seo-keywords";

const MEDIA_ORIGIN_PREFIX = "https://dbmedia.fun";

/**
 * Reusable Open Graph + Twitter Card metadata helper.
 * `image` must be an ABSOLUTE URL (e.g. `assetUrl(...)` returns absolute URLs).
 * Without an image, explicitly points to the generated 1200x630 brand card
 * (`app/opengraph-image.tsx`), because setting `openGraph` on a page replaces
 * the inherited layout object rather than merging images.
 */
export function ogMeta({
  title,
  description,
  image,
  video,
  type = "article",
  canonical,
  keywords,
  publishedTime,
  modifiedTime,
  authors,
  section,
  tags,
}: {
  title: string;
  description?: string;
  image?: string | null;
  video?: string | null;
  type?: "article" | "website" | "video.episode" | "video.movie";
  /** Self-referencing canonical URL (relative path resolved against `metadataBase`, or absolute URL). */
  canonical?: string;
  keywords?: readonly string[];
  publishedTime?: string;
  modifiedTime?: string;
  authors?: readonly string[];
  section?: string;
  tags?: readonly string[];
}): Pick<Metadata, "openGraph" | "twitter" | "alternates" | "other" | "keywords"> {
  const fallback = `${SITE_URL}/opengraph-image`;
  const hasCustomImage = Boolean(image);
  const src = image ?? fallback;
  const images = {
    images: [
      hasCustomImage
        ? { url: src, alt: title }
        : { url: fallback, alt: title, width: 1200, height: 630, type: "image/png" },
    ],
  };
  const twitterImages = { images: [src] };
  const isVideo = Boolean(video && (type === "video.episode" || type === "video.movie"));
  const videoEntries =
    isVideo && video
      ? {
          videos: [
            {
              url: video,
              secureUrl: video,
              type: "video/mp4",
              width: 1920,
              height: 1080,
            },
          ],
        }
      : {};
  const twitterPlayer =
    isVideo && video
      ? {
          player: {
            url: video,
            width: 1920,
            height: 1080,
            streamUrl: video,
          },
        }
      : {};

  const fullCanonical = canonical
    ? /^https?:\/\//i.test(canonical)
      ? canonical
      : `${SITE_URL}${canonical.startsWith("/") ? "" : "/"}${canonical}`
    : SITE_URL;
  const siteName = canonical?.startsWith(MEDIA_ORIGIN_PREFIX)
    ? "DBMedia — Dragon Ball France"
    : "Dragon Ball FR · Shenron";
  const mergedKeywords = keywords?.length ? mergeKeywords(keywords) : undefined;
  const articleEntries =
    type === "article"
      ? {
          ...(publishedTime ? { publishedTime } : {}),
          ...(modifiedTime ? { modifiedTime } : {}),
          ...(authors?.length ? { authors: [...authors] } : {}),
          ...(section ? { section } : {}),
          ...(tags?.length ? { tags: [...tags] } : {}),
        }
      : {};

  return {
    ...(mergedKeywords?.length ? { keywords: mergedKeywords } : {}),
    alternates: {
      ...(canonical ? { canonical } : {}),
      types: {
        "application/json+oembed": `${SITE_URL}/api/oembed?url=${encodeURIComponent(fullCanonical)}&format=json`,
      },
    },
    openGraph: {
      siteName,
      locale: "fr_FR",
      alternateLocale: ["ja_JP", "en_US"],
      title,
      description,
      type: type === "video.episode" || type === "video.movie" ? "video.other" : type,
      ...(canonical ? { url: canonical } : {}),
      ...articleEntries,
      ...images,
      ...videoEntries,
    },
    twitter: {
      card: isVideo ? "player" : "summary_large_image",
      site: "@dragonballfr",
      creator: "@dragonballfr",
      title,
      description,
      ...twitterImages,
      ...twitterPlayer,
    },
    other: {
      "theme-color": "#e65100",
      ...(isVideo && video
        ? {
            "og:video:type": "video/mp4",
            "og:video:width": "1920",
            "og:video:height": "1080",
          }
        : {}),
    },
  };
}
