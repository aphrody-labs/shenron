// SPDX-License-Identifier: Apache-2.0
import { mangaLibraryImageUrl } from "./manga-library-image";

const WIKI_ASSET_RE =
  /^(?:https?:\/\/(?:(?:www|cdn)\.)?dragonballfr\.com)?(?:\/api\/wiki-assets\/|(?:\.\/|\/)?assets\/wiki\/)([a-z0-9-]{1,32}\/[^?#]+\.(?:png|jpe?g|webp|avif))(?:\?.*)?$/i;

const EXT_ASSET_RE =
  /^(?:https?:\/\/(?:(?:www|cdn)\.)?dragonballfr\.com)?(?:\/api\/ext-assets\/|(?:\.\/|\/)?assets\/ext\/)([a-z0-9_-]{1,64}\/[^?#]+\.(?:png|jpe?g|webp|avif))(?:\?.*)?$/i;

export type MangaThumbWidth = 160 | 360 | 720;

/**
 * Resolve manga volume cover thumbnails to edge-resized AVIF/WebP variants for heavy
 * `assets/wiki/*` and `assets/ext/*` covers, while preserving owned scan paths
 * (`/assets/manga/*` and `/assets/dragonballcn/*`) untouched.
 */
export function mangaCoverVariantUrl(path: string, width: MangaThumbWidth = 360): string {
  const base = mangaLibraryImageUrl(path);
  const wikiMatch = WIKI_ASSET_RE.exec(base);
  if (wikiMatch) {
    return `/api/wiki-assets/${wikiMatch[1]}?w=${width}`;
  }
  const extMatch = EXT_ASSET_RE.exec(base);
  if (extMatch) {
    return `/api/ext-assets/${extMatch[1]}?w=${width}`;
  }
  return base;
}

/**
 * Full-jacket Japanese scans (e.g. Kanzenban dust jackets where front cover sits on the left
 * half of a landscape image) should crop with `object-left` so the front cover is framed cleanly.
 */
export function isLandscapeJacketCover(series?: string | null, src?: string | null): boolean {
  if (series === "DBKZ") return true;
  if (src && /dragonball_jp_kanzenban/i.test(src)) return true;
  return false;
}
