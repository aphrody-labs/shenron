/**
 * Helpers d'assets/URL **client-safe** (aucune dépendance server-only).
 *
 * Isolés de `shenron.ts` / `db-universe.ts` (désormais server-only car ils
 * tapent PostgreSQL via Drizzle) : ces fonctions sont importées par des Client
 * Components (jeu 2048, carte profil, admin DB). Les y laisser ferait fuiter
 * `postgres`/`drizzle` dans le bundle client.
 */
import {
  DEFAULT_PUBLIC_ORIGINS,
  canonicalDbzAssetUrl,
  canonicalLegacyCdnAssetUrl,
} from "@aphrody/shenron-config/public-urls";
import { API_URL, ASSET_BASE, SITE_URL } from "@/lib/config";

const CDN_ORIGIN = DEFAULT_PUBLIC_ORIGINS.cdn;

/** Catalogued artwork has one public owner; preserve foreign URLs and local reader paths. */
function wikiArtworkUrl(value: string): string | null {
  const relative = value.replace(/^\.\//, "/").replace(/^assets\//, "/assets/");
  let parsed: URL;
  try {
    parsed = new URL(relative, SITE_URL);
    const ownedOrigins = [
      SITE_URL,
      ASSET_BASE,
      API_URL,
      CDN_ORIGIN,
      "https://cdn.dbmedia.fun",
      "https://cdn.dragonballfr.com",
      "https://dbmedia.fun",
      "https://dragonballfr.com",
      DEFAULT_PUBLIC_ORIGINS.site,
      DEFAULT_PUBLIC_ORIGINS.api,
    ].map((base) => new URL(base).origin);
    if (!ownedOrigins.includes(parsed.origin) || parsed.username || parsed.password) return null;
  } catch {
    return null;
  }
  if (!/^\/assets\/(?:wiki|ext)\//.test(parsed.pathname)) return null;
  const uploaded =
    /^\/assets\/wiki\/[a-z0-9-]{1,32}\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:png|jpg|webp|gif)$/.test(
      parsed.pathname,
    );
  if (uploaded) {
    return `${SITE_URL}/api/wiki-assets/${parsed.pathname.slice("/assets/wiki/".length)}${parsed.search}${parsed.hash}`;
  }
  return `${CDN_ORIGIN}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Normalise un chemin d'asset DB (`./assets/...` ou `assets/...`) en URL
 * absolue servie par son propriétaire public. Les URL étrangères restent inchangées.
 */
export function assetUrl(path: string | null | undefined): string {
  const value = path?.trim();
  if (!value) return "";
  const artwork = wikiArtworkUrl(value);
  if (artwork) return artwork;
  const legacyCdn = canonicalLegacyCdnAssetUrl(value);
  if (legacyCdn) return legacyCdn;
  const dbz = canonicalDbzAssetUrl(value, ASSET_BASE, API_URL, SITE_URL);
  if (dbz) return dbz;
  if (/^https?:\/\//i.test(value)) return value;
  // Un chemin qui commence par « / » (et non « ./ ») est DÉJÀ une URL de ce
  // site — `/wiki/taopaipai.poster.webp`, servi par `public/`. Le préfixer de
  // l'hôte du bot produisait `https://bot.dragonballfr.com/wiki/…`, hors des
  // `remotePatterns` de `next.config.ts` (qui n'ouvrent que `/db/**` et
  // `/assets/**`) : `next/image` lève à la construction du src, et c'est la
  // PAGE ENTIÈRE qui tombe sur sa frontière d'erreur. L'accueil ne le montrait
  // qu'un tirage sur deux, les clips de fond étant piochés au hasard.
  // Vérifié en base avant d'ouvrir ce cas : aucune des 16 colonnes d'image du
  // schéma `bot` ne contient de valeur commençant par « / ».
  if (value.startsWith("/")) return value;
  const clean = value.replace(/^\.?\/*/, "");
  // Remaining bot-owned namespaces keep their configured origin.
  return `${ASSET_BASE}/${clean}`;
}

/**
 * Playlist maître du proxy HLS, TOUJOURS sur l'hôte du bot.
 *
 * Le proxy vit sur le bot parce que les flux résolus sont liés à l'IP qui les a
 * résolus. Les pages l'appelaient via `assetUrl("/api/hls/…")` — mais un chemin
 * qui commence par « / » est rendu tel quel (cf. ci-dessus), donc relatif au
 * SITE : `dragonballfr.com/api/hls/154/master.m3u8` répondait 404 (mesuré le
 * 2026-09-13), pendant que le même chemin sur le bot servait la playlist.
 *
 * @param id    identifiant du proxy : `<id épisode>` ou `movie-<id film>`
 * @param lang  variante audio ; `vostfr` = audio japonais
 */
export function hlsMasterUrl(id: string | number, lang?: "vf" | "vostfr"): string {
  return `${API_URL}/api/hls/${id}/master.m3u8${lang ? `?lang=${lang}` : ""}`;
}

/**
 * URL de la carte profil PNG générée par le canvas du bot (8 thèmes).
 */
export function getProfileCardUrl(discordId: string, theme?: string): string {
  const q = theme ? `?theme=${encodeURIComponent(theme)}` : "";
  return `/api/profile-card/${encodeURIComponent(discordId)}${q}`;
}
