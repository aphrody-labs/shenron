import type { VariantEvidence } from "@/db/bot-schema";

const WIKI_ARTWORK_HOSTS = new Set([
  "cdn.dbmedia.fun",
  "cdn.dragonballfr.com",
  "dragonballfr.com",
  "dragon-ball-official.com",
  "www.dragon-ball-official.com",
  "en.dragon-ball-official.com",
  "fr.dragon-ball-official.com",
  "jp.dragon-ball-official.com",
  "shonenjump.com",
  "www.shonenjump.com",
  "shueisha.co.jp",
  "www.shueisha.co.jp",
  "vjump.shueisha.co.jp",
  "toei-anim.co.jp",
  "www.toei-anim.co.jp",
  "lineup.toei.co.jp",
  "toei-animation.com",
  "www.toei-animation.com",
]);

const OWNED_WIKI_ARTWORK_HOSTS = new Set([
  "cdn.dbmedia.fun",
  "cdn.dragonballfr.com",
  "dragonballfr.com",
]);

const LOCAL_OWNED_ARTWORK_RE =
  /^\/(?:assets\/manga\/[a-zA-Z0-9/_.-]+\.(?:webp|png|jpg|jpeg)|dbz\/transformations\/[a-z0-9-]+\.(?:webp|png|jpg))$/;

export function safePrimaryUrl(value: string): string | null {
  if (LOCAL_OWNED_ARTWORK_RE.test(value)) return value;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.href !== value ||
      !WIKI_ARTWORK_HOSTS.has(url.hostname) ||
      /(?:^|\.)fandom\.com$/i.test(url.hostname)
    )
      return null;
    for (const key of url.searchParams.keys())
      if (/token|secret|auth|password|signature|credential|api.?key/i.test(key)) return null;
    if (
      OWNED_WIKI_ARTWORK_HOSTS.has(url.hostname) &&
      !/^\/assets\/(?:manga|dbz\/officiel-|wiki\/episodes\/|wiki\/variants\/)/.test(url.pathname)
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

const ADMIN_UPLOAD_RE =
  /^(?:\.?\/?assets\/wiki|\/api\/wiki-assets)\/[a-z0-9-]{1,32}\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:png|jpg|jpeg|webp|gif|avif)$/i;

export function verifiedCharacterVariantImage(
  image: string | null,
  evidence: VariantEvidence | null,
): string | null {
  if (image && ADMIN_UPLOAD_RE.test(image.trim())) {
    return image.trim();
  }
  const legacyArtwork = evidence as
    | (VariantEvidence & { imageArtwork?: { kind?: unknown } })
    | null;
  if (legacyArtwork?.imageArtwork?.kind === "generated") return null;
  const hasImageReference = (evidence?.editorialReferences ?? []).some(
    (reference) => reference.fields.includes("image") && safePrimaryUrl(reference.url) !== null,
  );
  return hasImageReference && image ? safePrimaryUrl(image) : null;
}
