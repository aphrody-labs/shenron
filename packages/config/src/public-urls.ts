// SPDX-License-Identifier: Apache-2.0
/**
 * Single source of truth for Shenron's public origins: site, bot API and the
 * asset/CDN base. Both apps used to resolve these with their own
 * `process.env.X ?? "https://…"` copies and divergent variable names
 * (`SITE_PUBLIC_URL`, `API_PUBLIC_URL`, `NEXT_PUBLIC_SHENRON_ASSETS_URL`, …).
 *
 * Each origin has ONE canonical server variable (`SHENRON_PUBLIC_*`); the
 * historical names stay accepted as read fallbacks, first non-empty wins:
 *
 * | origin | canonical                   | read order                                                                                   |
 * | ------ | --------------------------- | -------------------------------------------------------------------------------------------- |
 * | site   | `SHENRON_PUBLIC_SITE_URL`   | `NEXT_PUBLIC_SITE_URL`, canonical, `SITE_PUBLIC_URL`, `BETTER_AUTH_URL`                    |
 * | api    | `SHENRON_PUBLIC_API_URL`    | `NEXT_PUBLIC_SHENRON_API_URL`, canonical, `API_PUBLIC_URL`, `SHENRON_API_URL`              |
 * | assets | `SHENRON_PUBLIC_ASSETS_URL` | `NEXT_PUBLIC_SHENRON_ASSETS_URL`, canonical, then the api origin                           |
 *
 * The `NEXT_PUBLIC_*` mirror is read first because it is the value Next bakes
 * into client bundles: server and client must resolve the same origin.
 *
 * The production values are owned by the shenron-infra service catalog; the
 * defaults below only keep a process without environment usable and are the
 * one place in the workspace allowed to spell them.
 *
 * Next.js only inlines `process.env.NEXT_PUBLIC_*` on literal access, so the
 * resolvers take an explicit env record instead of reading a global: client
 * code passes its literal `process.env.NEXT_PUBLIC_…` values.
 *
 * Runtime class: `pure` (no global access).
 */

export type PublicUrlEnv = Readonly<Record<string, string | undefined>>;

export const PUBLIC_URL_ENV = {
  site: ["NEXT_PUBLIC_SITE_URL", "SHENRON_PUBLIC_SITE_URL", "SITE_PUBLIC_URL", "BETTER_AUTH_URL"],
  media: [
    "NEXT_PUBLIC_MEDIA_URL",
    "SHENRON_PUBLIC_MEDIA_URL",
    "SHENRON_MEDIA_URL",
    "NEXT_PUBLIC_TV_URL",
    "SHENRON_PUBLIC_TV_URL",
    "SHENRON_TV_URL",
  ],
  tv: ["NEXT_PUBLIC_TV_URL", "SHENRON_PUBLIC_TV_URL", "SHENRON_TV_URL"],
  api: [
    "NEXT_PUBLIC_SHENRON_API_URL",
    "SHENRON_PUBLIC_API_URL",
    "API_PUBLIC_URL",
    "SHENRON_API_URL",
  ],
  assets: ["NEXT_PUBLIC_SHENRON_ASSETS_URL", "SHENRON_PUBLIC_ASSETS_URL"],
  /** Origin of the Bun host (`shenron-server`) serving `/api/auth/*` and `/api/public/*`. */
  host: ["SHENRON_HOST_URL"],
} as const satisfies Record<string, readonly string[]>;

/** Fallback origins used only when no variable is set. */
export const DEFAULT_PUBLIC_ORIGINS = {
  site: "https://dragonballfr.com",
  /** Canonical dedicated media domain (TV, episodes, movies, manga, databooks, music, gallery). */
  media: "https://dbmedia.fun",
  tv: "https://dbmedia.fun",
  legacyTv: "https://tv.dragonballfr.com",
  api: "https://bot.dragonballfr.com",
  /** Dedicated object-storage CDN for heavy assets (manga pages, wiki art, episode media). */
  cdn: "https://cdn.dbmedia.fun",
  legacyCdn: "https://cdn.dragonballfr.com",
} as const;

/**
 * Default invitation of the « Dragon Ball FR » Discord server (vanity
 * `dragonballfr`, guild 934894610545770506). Never `dbfr`: that code was
 * reassigned to another server and would send visitors elsewhere.
 */
export const DEFAULT_DISCORD_INVITE = "https://discord.gg/dragonballfr";

/** Origin of the local Next dev server, allowed by CORS outside production only. */
export const DEV_SITE_ORIGIN = "http://localhost:3000";

const trimSlash = (u: string): string => u.replace(/\/+$/, "");

function firstSet(env: PublicUrlEnv, names: readonly string[]): string | undefined {
  for (const name of names) {
    const value = env[name]?.trim();
    if (value && value !== "undefined" && value !== "null") return trimSlash(value);
  }
  return undefined;
}

/** Public site origin, without trailing slash. */
export function resolveSiteUrl(env: PublicUrlEnv): string {
  return firstSet(env, PUBLIC_URL_ENV.site) ?? DEFAULT_PUBLIC_ORIGINS.site;
}

/** Public media origin (`dbmedia.fun`), without trailing slash. */
export function resolveMediaUrl(env: PublicUrlEnv): string {
  return firstSet(env, PUBLIC_URL_ENV.media) ?? DEFAULT_PUBLIC_ORIGINS.media;
}

/** Public TV/media origin, without trailing slash. */
export function resolveTvUrl(env: PublicUrlEnv): string {
  return firstSet(env, PUBLIC_URL_ENV.tv) ?? DEFAULT_PUBLIC_ORIGINS.tv;
}

/** Origin of the Bun host when one is configured (opt-in: absent, no consumer switches to it). */
export function resolveHostUrl(env: PublicUrlEnv): string | undefined {
  return firstSet(env, PUBLIC_URL_ENV.host);
}

/** Origin serving `/api/auth/*`: the Bun host when configured, else the public site. */
export function resolveAuthUrl(env: PublicUrlEnv): string {
  return resolveHostUrl(env) ?? resolveSiteUrl(env);
}

/** Public bot API origin, without trailing slash. */
export function resolveApiUrl(env: PublicUrlEnv): string {
  return firstSet(env, PUBLIC_URL_ENV.api) ?? DEFAULT_PUBLIC_ORIGINS.api;
}

/** Base of the self-hosted assets (defaults to the api origin), without trailing slash. */
export function resolveAssetsUrl(env: PublicUrlEnv): string {
  return firstSet(env, PUBLIC_URL_ENV.assets) ?? resolveApiUrl(env);
}

/** Route legacy DBZ artwork to the public CDN while preserving its manifest path. */
export function canonicalDbzAssetUrl(
  source: string,
  assetsBase: string = DEFAULT_PUBLIC_ORIGINS.cdn,
  apiBase: string = DEFAULT_PUBLIC_ORIGINS.api,
  siteBase: string = DEFAULT_PUBLIC_ORIGINS.site,
): string | null {
  const value = source.trim();
  const relative = /^(?:\.\/|\/)?assets\/dbz\//.test(value);
  if (!relative && !URL.canParse(value)) return null;
  const url = relative
    ? new URL(`/${value.replace(/^(?:\.\/|\/)/, "")}`, DEFAULT_PUBLIC_ORIGINS.site)
    : new URL(value);
  if (url.username || url.password || !["http:", "https:"].includes(url.protocol)) return null;
  const origins = [
    DEFAULT_PUBLIC_ORIGINS.cdn,
    DEFAULT_PUBLIC_ORIGINS.legacyCdn,
    DEFAULT_PUBLIC_ORIGINS.api,
    DEFAULT_PUBLIC_ORIGINS.site,
    assetsBase,
    apiBase,
    siteBase,
  ].map(originOf);
  if (!relative && !origins.includes(url.origin)) return null;
  if (!url.pathname.startsWith("/assets/dbz/")) return null;
  const assets = originOf(assetsBase);
  const destination = [
    originOf(apiBase),
    originOf(siteBase),
    originOf(DEFAULT_PUBLIC_ORIGINS.legacyCdn),
  ].includes(assets)
    ? DEFAULT_PUBLIC_ORIGINS.cdn
    : assetsBase;
  return `${joinUrl(destination, url.pathname)}${url.search}${url.hash}`;
}

/** Canonical origin for the verified content-addressed ADN assets on the former worker. */
export function canonicalLegacyCdnAssetUrl(source: string): string | null {
  if (!URL.canParse(source)) return null;
  const url = new URL(source);
  if (
    url.origin !== "https://shenron-cdn.aphrody-labs.workers.dev" ||
    url.username ||
    url.password ||
    !/^\/adn\/[a-f0-9]{64}\.png$/.test(url.pathname)
  )
    return null;
  return `${DEFAULT_PUBLIC_ORIGINS.cdn}${url.pathname}${url.search}${url.hash}`;
}

/** Joins `path` onto `base`, collapsing duplicate slashes at the seam. */
export function joinUrl(base: string, path = ""): string {
  const b = trimSlash(base);
  return path ? `${b}/${path.replace(/^\/+/, "")}` : b;
}

/** Origin (scheme + host) of a URL, or the input unchanged if unparsable. */
export function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

/**
 * Mirror host for a failed asset URL: by default mirrors between the canonical
 * CDN (`cdn.dbmedia.fun`) and the legacy CDN (`cdn.dragonballfr.com`), and maps
 * `bot.dragonballfr.com` to `cdn.dbmedia.fun`. When explicit `cdnOrigin` /
 * `apiOrigin` arguments are passed, swaps strictly between those two hosts.
 * Returns `null` when the URL is on none of the configured hosts.
 */
export function assetMirrorUrl(
  url: string,
  cdnOrigin: string = DEFAULT_PUBLIC_ORIGINS.cdn,
  apiOrigin: string = DEFAULT_PUBLIC_ORIGINS.legacyCdn,
): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const cdn = new URL(cdnOrigin).host;
  const api = new URL(apiOrigin).host;
  const botHost = new URL(DEFAULT_PUBLIC_ORIGINS.api).host;
  if (u.host === cdn) u.host = api;
  else if (u.host === api) u.host = cdn;
  else if (
    cdnOrigin === DEFAULT_PUBLIC_ORIGINS.cdn &&
    apiOrigin === DEFAULT_PUBLIC_ORIGINS.legacyCdn &&
    u.host === botHost
  ) {
    u.host = cdn;
  } else return null;
  return u.toString();
}

/** Discord's public media CDN (fixed by Discord, not deployment-specific). */
export const DISCORD_CDN = "https://cdn.discordapp.com";

/** A Discord snowflake: 64-bit integer written in base 10 (17 to 20 digits today). */
const DISCORD_SNOWFLAKE_RE = /^\d{15,21}$/;

/**
 * Index (0-5) of the default avatar Discord assigns to a user, or `null` when
 * the id is not a snowflake.
 *
 * Since the 2023 username migration the index is `(id >> 22) % 6` — the
 * timestamp part of the snowflake. The legacy `discriminator % 5` rule only
 * applies to accounts that still have a discriminator, which Shenron never
 * receives. `BigInt` is required: ids exceed `Number.MAX_SAFE_INTEGER`.
 */
export function discordDefaultAvatarIndex(userId: string | null | undefined): number | null {
  const id = userId?.trim();
  if (!id || !DISCORD_SNOWFLAKE_RE.test(id)) return null;
  return Number((BigInt(id) >> 22n) % 6n);
}

/**
 * URL of the member's default Discord avatar, or `null` when the id is not a
 * snowflake. A custom avatar URL embeds a hash that Discord invalidates as soon
 * as the member changes picture; the default avatar only depends on the id, so
 * it is the natural fallback.
 */
export function discordDefaultAvatarUrl(userId: string | null | undefined): string | null {
  const index = discordDefaultAvatarIndex(userId);
  return index === null ? null : discordEmbedAvatar(index);
}

/** Default Discord avatar (`embed/avatars/<0..5>.png`) for a user id; avatar 0 when it is not a snowflake. */
export function discordDefaultAvatar(userId: string): string {
  return discordDefaultAvatarUrl(userId) ?? discordEmbedAvatar(0);
}

/** Discord media hosts serving avatars, banners and signed attachments. */
export const DISCORD_MEDIA_HOSTS = ["cdn.discordapp.com", "media.discordapp.net"] as const;

/**
 * User id embedded in a Discord CDN avatar URL, or `null`.
 *
 * Handles user avatars (`/avatars/<user>/<hash>`) and per-guild avatars
 * (`/guilds/<guild>/users/<user>/avatars/<hash>`), on both CDN hosts.
 */
export function discordUserIdFromAvatarUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!(DISCORD_MEDIA_HOSTS as readonly string[]).includes(parsed.hostname)) return null;
  const match =
    /^\/avatars\/(\d+)\//.exec(parsed.pathname) ??
    /^\/guilds\/\d+\/users\/(\d+)\/avatars\//.exec(parsed.pathname);
  const id = match?.[1];
  return id && DISCORD_SNOWFLAKE_RE.test(id) ? id : null;
}

/** Structural subset of Next's `images.remotePatterns` entry (no `next` import here). */
export interface RemoteImagePattern {
  protocol: "https" | "http";
  hostname: string;
  pathname: string;
}

function patternFor(origin: string, pathname: string): RemoteImagePattern | null {
  try {
    const u = new URL(origin);
    const protocol = u.protocol === "http:" ? "http" : "https";
    const base = u.pathname.replace(/\/+$/, "");
    return { protocol, hostname: u.hostname, pathname: `${base}${pathname}` };
  } catch {
    return null;
  }
}

/**
 * `next/image` remote patterns for Shenron's own origins, derived from the same
 * resolution as {@link resolveApiUrl} / {@link resolveAssetsUrl} /
 * {@link resolveSiteUrl}, plus the CDN mirror and Discord media. Duplicates
 * (assets base == api origin) are removed.
 */
export function ownImageRemotePatterns(env: PublicUrlEnv): RemoteImagePattern[] {
  const api = resolveApiUrl(env);
  const site = resolveSiteUrl(env);
  const candidates = [
    patternFor("https://www.carddass.com", "/dbh/sdbh/**"),
    patternFor(DEFAULT_PUBLIC_ORIGINS.cdn, "/publications/nozawa-yamaguchi-sdbh-ja/objects/**"),
    patternFor(DEFAULT_PUBLIC_ORIGINS.cdn, "/assets/**"),
    patternFor(DEFAULT_PUBLIC_ORIGINS.cdn, "/dbz/**"),
    patternFor(DEFAULT_PUBLIC_ORIGINS.cdn, "/adn/*.png"),
    patternFor(
      DEFAULT_PUBLIC_ORIGINS.legacyCdn,
      "/publications/nozawa-yamaguchi-sdbh-ja/objects/**",
    ),
    patternFor(DEFAULT_PUBLIC_ORIGINS.legacyCdn, "/assets/**"),
    patternFor(DEFAULT_PUBLIC_ORIGINS.legacyCdn, "/dbz/**"),
    patternFor(DEFAULT_PUBLIC_ORIGINS.legacyCdn, "/adn/*.png"),
    patternFor(resolveAssetsUrl(env), "/assets/**"),
    patternFor(resolveAssetsUrl(env), "/dbz/**"),
    patternFor(api, "/db/**"),
    patternFor(api, "/assets/**"),
    // Full Color pages: stable URL answering a 302 to Discord's signed CDN. The former
    // `/couleur/` path stays: the page URLs already stored in the database use it.
    patternFor(api, "/api/public/manga/color/**"),
    patternFor(api, "/api/public/manga/couleur/**"),
    patternFor(site, "/db/**"),
    patternFor(site, "/assets/**"),
    ...DISCORD_MEDIA_HOSTS.map((h) => patternFor(`https://${h}`, "/**")),
  ];
  const seen = new Set<string>();
  const out: RemoteImagePattern[] = [];
  for (const p of candidates) {
    if (!p) continue;
    const key = `${p.protocol}://${p.hostname}${p.pathname}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

/**
 * Exhaustive single-source-of-truth list of all trusted CDN and media source hosts
 * shared by Next.js (`images.remotePatterns`) and the Discord bot (`apps/bot`).
 */
export const ALL_TRUSTED_MEDIA_HOSTS: readonly string[] = [
  "dragonballfr.com",
  "**.dragonballfr.com",
  "dbmedia.fun",
  "**.dbmedia.fun",
  "**.r2.dev",
  "**.r2.cloudflarestorage.com",
  "**.workers.dev",
  "imagedelivery.net",
  "cdn.discordapp.com",
  "media.discordapp.net",
  "dragon-ball-official.com",
  "**.dragon-ball-official.com",
  "dragonball-super.com",
  "**.dragonball-super.com",
  "**.carddass.com",
  "**.dbs-cardgame.com",
  "**.bandai-tcg.com",
  "**.bandainamcoent.eu",
  "**.bandainamcoent.com",
  "**.toei-anim.co.jp",
  "**.toei-animation.com",
  "**.shueisha.co.jp",
  "myanimelist.net",
  "**.myanimelist.net",
  "**.anilist.co",
  "**.tmdb.org",
  "**.kitsu.io",
  "**.kitsu.app",
  "**.jikan.moe",
  "**.kanzenshuu.com",
  "**.dragonballcn.com",
  "**.mangadex.org",
  "**.mangadex.network",
  "**.wikia.nocookie.net",
  "**.wikimedia.org",
  "**.steamstatic.com",
  "**.steamusercontent.com",
  "**.akamaihd.net",
  "img.youtube.com",
  "**.ytimg.com",
];

/** Ready-to-spread Next.js `images.remotePatterns` covering all Shenron CDNs and trusted media sources. */
export const ALL_TRUSTED_MEDIA_REMOTE_PATTERNS: readonly RemoteImagePattern[] = [
  ...ALL_TRUSTED_MEDIA_HOSTS.map((hostname) => ({
    protocol: "https" as const,
    hostname,
    pathname: "/**",
  })),
  { protocol: "http", hostname: "comic.dragonballcn.com", pathname: "/**" },
];

/**
 * Deduplicated union of env-derived origins and all trusted CDN/media sources,
 * guaranteed to stay under Next.js's 50 `images.remotePatterns` hard cap.
 */
export function allTrustedMediaRemotePatterns(env: PublicUrlEnv): RemoteImagePattern[] {
  const wildcardBases = new Set(
    ALL_TRUSTED_MEDIA_HOSTS.filter((h) => h.startsWith("**.")).map((h) => h.slice(2)),
  );
  const seen = new Set<string>();
  const out: RemoteImagePattern[] = [];
  const push = (p: RemoteImagePattern) => {
    const key = `${p.protocol}://${p.hostname}${p.pathname}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(p);
  };
  for (const p of ALL_TRUSTED_MEDIA_REMOTE_PATTERNS) push(p);
  for (const p of ownImageRemotePatterns(env)) {
    const coveredByWildcard =
      p.protocol === "https" && [...wildcardBases].some((suffix) => p.hostname.endsWith(suffix));
    if (!coveredByWildcard) push(p);
  }
  return out;
}

export type DiscordImageSize = 16 | 32 | 64 | 128 | 256 | 512 | 1024 | 2048 | 4096;

/** Public guild icon, retaining animated Discord hashes. */
export function discordGuildIcon(
  guildId: string,
  hash: string | null | undefined,
  opts: { size?: DiscordImageSize; fmt?: DiscordStaticFormat } = {},
): string | null {
  if (!hash) return null;
  return `${DISCORD_CDN}/icons/${guildId}/${hash}.${hash.startsWith("a_") ? "gif" : (opts.fmt ?? "webp")}?size=${opts.size ?? 256}`;
}
export type DiscordStaticFormat = "webp" | "png" | "jpg";

/** URL of a Discord user avatar (`a_` hashes are animated → gif), or the default avatar. */
export function discordUserAvatar(
  userId: string,
  hash: string | null | undefined,
  opts: { size?: DiscordImageSize; fmt?: DiscordStaticFormat } = {},
): string {
  if (!hash) return discordDefaultAvatar(userId);
  const ext = hash.startsWith("a_") ? "gif" : (opts.fmt ?? "webp");
  return `${DISCORD_CDN}/avatars/${userId}/${hash}.${ext}?size=${opts.size ?? 256}`;
}

/** URL of a Discord user banner, or `null` without a hash. */
export function discordUserBanner(
  userId: string,
  hash: string | null | undefined,
  opts: { size?: DiscordImageSize; fmt?: DiscordStaticFormat } = {},
): string | null {
  if (!hash) return null;
  const ext = hash.startsWith("a_") ? "gif" : (opts.fmt ?? "webp");
  return `${DISCORD_CDN}/banners/${userId}/${hash}.${ext}?size=${opts.size ?? 1024}`;
}

/** Discord's fixed default avatar by index (`embed/avatars/<index>.png`). */
export function discordEmbedAvatar(index: number): string {
  return `${DISCORD_CDN}/embed/avatars/${index}.png`;
}
