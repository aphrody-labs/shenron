// SPDX-License-Identifier: Apache-2.0
import { DEFAULT_PUBLIC_ORIGINS } from "@aphrody/shenron-config/public-urls";
import { retainedMangaCdnImageUrl } from "./manga-cdn-contract";
import { readerAssetUrl } from "./reader-assets";
import { API_ORIGIN, CDN_ORIGIN, SITE_URL } from "./config";

/** Editorial reads retain fresh same-origin assets; verified CDN projections keep their published scans. */
export function mangaReaderAssetUrl(url: string, sourceKind?: "cdn" | "editorial"): string {
  return (
    (sourceKind === "cdn" ? retainedMangaCdnImageUrl(url) : null) ??
    readerAssetUrl(url, [
      CDN_ORIGIN,
      DEFAULT_PUBLIC_ORIGINS.legacyCdn,
      DEFAULT_PUBLIC_ORIGINS.media,
      API_ORIGIN,
      SITE_URL,
    ])
  );
}
