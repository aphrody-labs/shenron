/**
 * Politique publique des médias de databooks.
 *
 * DragonballCN est une source publique du corpus Dragon Ball. Les planches
 * distantes sous `comic.dragonballcn.com/list/**` sont donc exposables comme
 * médias du wiki, sous réserve de la validation générale des URL.
 */
import { reviewedSourceMediaUrl } from "./reviewed-source-media";

export function isPublicDatabookImage(raw: string | null | undefined): boolean {
  const value = raw?.trim();
  if (!value) return false;

  if (!/^https?:\/\//i.test(value)) {
    // Les assets historiques sont relatifs. Les autres schémas et les URL
    // protocol-relative ne doivent jamais atteindre `next/image`.
    return !/^[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith("//");
  }

  return URL.canParse(value);
}

/** Référence normalisée à exposer au navigateur, ou `null` si elle est muette. */
export function publicDatabookImage(raw: string | null | undefined): string | null {
  if (!isPublicDatabookImage(raw)) return null;
  const source = raw!.trim();
  return reviewedSourceMediaUrl(source) ?? source;
}

const WIKI_ASSET_PATH_RE =
  /^(?:https?:\/\/(?:(?:www|cdn)\.)?(?:dragonballfr\.com|dbmedia\.fun))?(?:\/api\/wiki-assets\/|(?:\.\/|\/)?assets\/wiki\/)([a-z0-9-]{1,32}\/[^?#]+\.(?:png|jpe?g|webp|avif))(?:\?.*)?$/i;

export type DatabookImageWidth = 160 | 360 | 720 | 1400;

/**
 * Resolve a databook image to an edge-resized WebP variant (`/api/wiki-assets/<rel>?w=...`)
 * so 5–19 MB archive scans load in ~25–300 KB without touching the underlying DB paths.
 * Pass `null` for `width` to get the untouched full-resolution scan directly on the CDN.
 */
export function databookVariantUrl(
  raw: string | null | undefined,
  width: DatabookImageWidth | null,
): string | null {
  const normalized = publicDatabookImage(raw);
  if (!normalized) return null;
  const match = WIKI_ASSET_PATH_RE.exec(normalized);
  if (!match) return normalized;
  const rel = match[1]!;
  if (width === null) {
    return `https://cdn.dbmedia.fun/assets/wiki/${rel}`;
  }
  return `/api/wiki-assets/${rel}?w=${width}`;
}
