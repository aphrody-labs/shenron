/**
 * config — **source unique** des URL/endpoints du site (client-safe).
 *
 * Avant : la base de l'API bot (`https://bot.dragonballfr.com`), l'invitation
 * Discord (`https://discord.gg/dbfr`) et l'URL du site étaient recopiées en dur
 * dans ~25 fichiers, chacun avec sa propre résolution `process.env.X ?? "…"`.
 * Une migration de domaine devait alors toucher 25 endroits. Désormais tout
 * passe par ce module — un seul `process.env` lu, une seule valeur par défaut.
 *
 * Universel (importable par RSC, route handlers ET Client Components) : on lit
 * `process.env` directement (pas `@/lib/env`, dont le proxy `@t3-oss` jette sur
 * accès à une var *server* depuis le client). Résolution **public d'abord** :
 *  - `NEXT_PUBLIC_*` est inliné dans le bundle client par Next, donc disponible
 *    partout ;
 *  - la var *server* (non publique) sert de repli côté serveur uniquement
 *    (vaut `undefined` côté client → on tombe sur la valeur par défaut).
 *
 * C'est la SEULE exception autorisée à la règle « pas de `process.env` hors
 * `env.ts` » : ce fichier EST la centralisation que cette règle vise.
 */

import {
  DEFAULT_DISCORD_INVITE,
  DEFAULT_PUBLIC_ORIGINS,
  joinUrl,
  originOf,
  resolveApiUrl,
  resolveAssetsUrl,
  resolveMediaUrl,
  resolveSiteUrl,
  resolveTvUrl,
} from "@aphrody/shenron-config/public-urls";
import { resolveBotApiServerUrl } from "@aphrody/shenron-config/services";

/**
 * Accès littéraux (Next n'inline `NEXT_PUBLIC_*` que sous cette forme) ; la
 * précédence et les noms historiques vivent dans `@aphrody/shenron-config/public-urls`.
 */
const PUBLIC_ENV = {
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL,
  NEXT_PUBLIC_TV_URL: process.env.NEXT_PUBLIC_TV_URL,
  NEXT_PUBLIC_SHENRON_API_URL: process.env.NEXT_PUBLIC_SHENRON_API_URL,
  NEXT_PUBLIC_SHENRON_ASSETS_URL: process.env.NEXT_PUBLIC_SHENRON_ASSETS_URL,
  SHENRON_PUBLIC_SITE_URL: process.env.SHENRON_PUBLIC_SITE_URL,
  SHENRON_PUBLIC_MEDIA_URL: process.env.SHENRON_PUBLIC_MEDIA_URL,
  SHENRON_PUBLIC_TV_URL: process.env.SHENRON_PUBLIC_TV_URL,
  SHENRON_PUBLIC_API_URL: process.env.SHENRON_PUBLIC_API_URL,
  SHENRON_PUBLIC_ASSETS_URL: process.env.SHENRON_PUBLIC_ASSETS_URL,
  SHENRON_API_URL: process.env.SHENRON_API_URL,
  SHENRON_MEDIA_URL: process.env.SHENRON_MEDIA_URL,
  SHENRON_TV_URL: process.env.SHENRON_TV_URL,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
};

/** Hôte canonique du bot (API REST + assets + SSE + canvas). */
export const BOT_HOST: string = DEFAULT_PUBLIC_ORIGINS.api;
/** Domaine canonique du site. */
export const SITE_HOST: string = DEFAULT_PUBLIC_ORIGINS.site;

/**
 * Base de l'API du bot Shenron (runtime, RAG, proxies admin/user, uploads).
 * Sans slash final.
 */
export const API_URL = resolveApiUrl(PUBLIC_ENV);

/**
 * Base des assets self-hostés par le bot (images wiki, banners, cartes canvas).
 * Même hôte que l'API par défaut ; un CDN dédié peut être posé via
 * `NEXT_PUBLIC_SHENRON_ASSETS_URL`.
 */
export const ASSET_BASE = resolveAssetsUrl(PUBLIC_ENV);

/**
 * Origine seule (schéma + hôte) de `ASSET_BASE`, pour les indices de connexion
 * (`<link rel="preconnect">`). Un preconnect doit porter une ORIGINE, pas une
 * URL avec chemin — sinon le navigateur l'ignore silencieusement.
 */
export const ASSET_ORIGIN = originOf(ASSET_BASE);

/** Origine de l'API bot (indices de connexion, repli d'assets). */
export const API_ORIGIN = originOf(API_URL);

/**
 * Préfixe des fichiers statiques (`assetPrefix` de next.config : `NEXT_PUBLIC_CDN_URL`), sans
 * slash final : le CDN en production, vide en développement. Une URL racine (`/fonts/…`) d'une
 * feuille servie sous ce préfixe se résout sur le même hôte : les préchargements le reprennent.
 */
export const STATIC_PREFIX = (process.env.NEXT_PUBLIC_CDN_URL ?? "").trim().replace(/\/+$/, "");

/** Canonical object-storage CDN origin (`https://cdn.dbmedia.fun`). */
export const CDN_ORIGIN: string = DEFAULT_PUBLIC_ORIGINS.cdn;

/** Backwards-compatible legacy CDN alias (`https://cdn.dragonballfr.com`). */
export const LEGACY_CDN_ORIGIN: string = DEFAULT_PUBLIC_ORIGINS.legacyCdn;

/** Origine de la documentation publique (`https://docs.dragonballfr.com`). */
export const DOCS_ORIGIN: string = (
  process.env.NEXT_PUBLIC_DOCS_URL ??
  process.env.SHENRON_DOCS_URL ??
  "https://docs.dragonballfr.com"
)
  .trim()
  .replace(/\/+$/, "");

/** URL publique du site (OG, liens absolus, metadataBase). Sans slash final. */
export const SITE_URL = resolveSiteUrl(PUBLIC_ENV);

/** Canonical public Media Hub origin (`https://dbmedia.fun`). Sans slash final. */
export const MEDIA_URL = resolveMediaUrl(PUBLIC_ENV);

/** Alias kept for TV callers (`https://dbmedia.fun`). Sans slash final. */
export const TV_URL = resolveTvUrl(PUBLIC_ENV);

/** Invitation Discord du serveur DBFR. */
export const DISCORD_INVITE = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL ?? DEFAULT_DISCORD_INVITE;

/** WebSocket URL for Dragon Crystal Arena online lobby & PvP. */
export const ARENA_WS_URL = (process.env.NEXT_PUBLIC_ARENA_WS_URL ?? "").trim();

/** Construit une URL absolue sur l'API bot : `apiUrl("api/public/stats")`. */
export function apiUrl(path = ""): string {
  return joinUrl(API_URL, path);
}

/**
 * Base de l'API du bot pour les appels **serveur** (client admin
 * `@/lib/bot-admin`, cockpit IA `@/lib/ia-cockpit-server`). Sans slash final.
 * `BOT_INTERNAL_URL` d'abord, sinon la même résolution que {@link API_URL} :
 * `resolveBotApiServerUrl` de `@aphrody/shenron-config/services`.
 */
export function botApiBaseUrl(env: Record<string, string | undefined> = process.env): string {
  return resolveBotApiServerUrl(env);
}
