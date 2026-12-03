// SPDX-License-Identifier: Apache-2.0
import type { CrunchyrollSeriesMeta, CrunchyrollEpisodeMeta } from "./types";
import { CRUNCHYROLL_SERIES_BY_SHENRON } from "../crunchyroll-mapping";
import { readFileSync } from "node:fs";
import { importedCatalogue } from "./import-runtime";

// `audioLocale` / `subtitleLocales` are Crunchyroll catalogue data (the tracks the provider
// streams), not visitor-facing formats.
const CANONICAL_BEERUS_EPISODES: ReadonlyArray<
  CrunchyrollEpisodeMeta & { readonly aliases: readonly string[] }
> = [
  {
    id: "GE00389313JAJP",
    aliases: ["1", "875"],
    seriesId: "GT00389311",
    seasonId: "G6MG189QW",
    episodeNumber: 1,
    title: "Le dieu de la Destruction",
    slugTitle: "the-god-who-destroys",
    durationMs: 1397000,
    audioLocale: "ja-JP",
    subtitleLocales: ["fr-FR"], // provider track tag, not visitor-facing
    description:
      "Quatre ans après la défaite de Majin Buu, Goku travaille comme fermier mais aspire à s'entraîner. Beerus se réveille.",
    airDate: "2026-10-11T00:00:00Z",
    isPremiumOnly: false,
    watchUrl: "https://www.crunchyroll.com/fr/watch/GE00389313JAJP/the-god-who-destroys",
  },
  {
    id: "GE00389314JAJP",
    aliases: ["2", "876"],
    seriesId: "GT00389311",
    seasonId: "G6MG189QW",
    episodeNumber: 2,
    title: "Le dieu de la Destruction se rend sur la planète de Kaïo",
    slugTitle: "the-god-of-destruction-heads-to-the-planet-of-the-kai",
    durationMs: 1397000,
    audioLocale: "ja-JP",
    subtitleLocales: ["fr-FR"], // provider track tag, not visitor-facing
    description:
      "Beerus arrive sur la planète de Kaïo du Nord à la recherche du Super Saiyan divin et affronte Goku.",
    airDate: "2026-10-18T00:00:00Z",
    isPremiumOnly: false,
    watchUrl:
      "https://www.crunchyroll.com/fr/watch/GE00389314JAJP/the-god-of-destruction-heads-to-the-planet-of-the-kai",
  },
  {
    id: "GE00389315JAJP",
    aliases: ["3", "877"],
    seriesId: "GT00389311",
    seasonId: "G6MG189QW",
    episodeNumber: 3,
    title: "Le dieu de la Destruction se dirige vers la Terre",
    slugTitle: "the-god-of-destruction-heads-to-earth",
    durationMs: 1397000,
    audioLocale: "ja-JP",
    subtitleLocales: ["fr-FR"], // provider track tag, not visitor-facing
    description:
      "Après avoir vaincu Goku, Beerus et Whis se dirigent vers la Terre où Vegeta tente désespérément d'éviter la colère du dieu de la Destruction.",
    airDate: "2026-10-25T00:00:00Z",
    isPremiumOnly: false,
    watchUrl:
      "https://www.crunchyroll.com/fr/watch/GE00389315JAJP/the-god-of-destruction-heads-to-earth",
  },
  {
    id: "GE00389316JAJP",
    aliases: ["4", "878"],
    seriesId: "GT00389311",
    seasonId: "G6MG189QW",
    episodeNumber: 4,
    title: "Le dieu des Saiyans",
    slugTitle: "the-god-of-saiyans",
    durationMs: 1397000,
    audioLocale: "ja-JP",
    subtitleLocales: ["fr-FR"], // provider track tag, not visitor-facing
    description:
      "Shenron révèle le secret du rituel du Super Saiyan divin, qui nécessite l'énergie de cinq Saiyans au cœur pur.",
    airDate: "2026-11-01T00:00:00Z",
    isPremiumOnly: false,
    watchUrl: "https://www.crunchyroll.com/fr/watch/GE00389316JAJP/the-god-of-saiyans",
  },
  {
    id: "GE00389317JAJP",
    aliases: ["5", "879"],
    seriesId: "GT00389311",
    seasonId: "G6MG189QW",
    episodeNumber: 5,
    title: "Le dieu de la Destruction et Son Goku",
    slugTitle: "the-god-of-destruction-and-son-goku",
    durationMs: 1397000,
    audioLocale: "ja-JP",
    subtitleLocales: ["fr-FR"], // provider track tag, not visitor-facing
    description:
      "Grâce à l'aide de tous, Goku se transforme enfin en Super Saiyan divin. Le combat décisif pour l'avenir de la Terre oppose Goku à Beerus, le dieu de la Destruction.",
    airDate: "2026-11-08T00:00:00Z",
    isPremiumOnly: false,
    watchUrl:
      "https://www.crunchyroll.com/fr/watch/GE00389317JAJP/the-god-of-destruction-and-son-goku",
  },
  {
    // Read from the watch page JSON-LD on 2026-11-19; the page exposes no season id or locales.
    id: "GE00389318JAJP",
    aliases: ["6", "880"],
    seriesId: "GT00389311",
    episodeNumber: 6,
    title: "La Bataille des dieux",
    slugTitle: "battle-of-gods",
    durationMs: 1397773,
    description: 'Dans la "Bataille des dieux", Goku perd ses pouvoirs divins face à Beerus.',
    airDate: "2026-11-15T17:00:00Z",
    isPremiumOnly: false,
    watchUrl: "https://www.crunchyroll.com/fr/watch/GE00389318JAJP/battle-of-gods",
  },
];

function stripAliases({
  aliases: _aliases,
  ...episode
}: CrunchyrollEpisodeMeta & { readonly aliases: readonly string[] }): CrunchyrollEpisodeMeta {
  return episode;
}

const BEARER_TOKEN = /^[A-Za-z0-9._~+/-]+=*$/;

function validBearer(value: unknown): value is string {
  return typeof value === "string" && BEARER_TOKEN.test(value);
}

function usableCookie(value: unknown, now: number): boolean {
  if (!value || typeof value !== "object") return false;
  const cookie = value as Record<string, unknown>;
  if (
    typeof cookie.name !== "string" ||
    !cookie.name ||
    typeof cookie.value !== "string" ||
    !cookie.value
  )
    return false;
  let domain: string;
  if (typeof cookie.domain === "string") domain = cookie.domain.toLowerCase().replace(/^\./, "");
  else if (typeof cookie.url === "string") {
    try {
      const url = new URL(cookie.url);
      if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
      domain = url.hostname;
    } catch {
      return false;
    }
  } else return false;
  if (domain !== "crunchyroll.com" && !domain.endsWith(".crunchyroll.com")) return false;
  const expiry = cookie.expirationDate !== undefined ? cookie.expirationDate : cookie.expires;
  return (
    expiry === undefined ||
    expiry === -1 ||
    (typeof expiry === "number" && Number.isFinite(expiry) && expiry * 1000 > now)
  );
}

export interface CrunchyrollAuthOptions {
  token?: string;
  cookiesFile?: string;
  tokenFile?: string;
  accountId?: string;
}

export class CrunchyrollClient {
  private bearerToken?: string;
  private bearerExpiresAt?: number;
  private cookiesFile?: string;
  private tokenFile?: string;
  private accountId?: string;

  constructor(options: CrunchyrollAuthOptions = {}) {
    this.accountId = options.accountId || process.env.BUN_VIDEO_CRUNCHYROLL_ACCOUNT_ID;
    this.tokenFile = options.tokenFile || process.env.CRUNCHYROLL_TOKEN_FILE;
    this.cookiesFile = options.cookiesFile || process.env.CRUNCHYROLL_COOKIES_FILE;

    const configuredToken =
      options.token ??
      process.env.BUN_VIDEO_CRUNCHYROLL_ACCESS_TOKEN ??
      process.env.CRUNCHYROLL_BEARER_TOKEN;
    if (configuredToken !== undefined) {
      this.bearerToken = validBearer(configuredToken) ? configuredToken : undefined;
    } else if (this.tokenFile) {
      try {
        const text = readFileSync(this.tokenFile, "utf8").trim();
        let session: unknown;
        try {
          session = JSON.parse(text);
        } catch {
          if (validBearer(text)) this.bearerToken = text;
          return;
        }
        if (!session || typeof session !== "object" || Array.isArray(session)) return;
        const data = session as Record<string, unknown>;
        if (
          !validBearer(data.accessToken) ||
          typeof data.expiresAt !== "number" ||
          !Number.isFinite(data.expiresAt) ||
          data.expiresAt <= Date.now()
        )
          return;
        this.bearerToken = data.accessToken;
        this.bearerExpiresAt = data.expiresAt;
        if (!this.accountId && typeof data.accountId === "string" && data.accountId.trim()) {
          this.accountId = data.accountId;
        }
      } catch {
        // Invalid or unavailable private session files provide no bearer credentials.
      }
    }
  }

  /** Reports locally configured credentials; provider authentication requires a network check. */
  isAuthenticated(): boolean {
    return !!(this.getBearerToken() || this.hasCookies());
  }

  hasCookies(): boolean {
    if (!this.cookiesFile) return false;
    try {
      const cookies: unknown = JSON.parse(readFileSync(this.cookiesFile, "utf8"));
      return Array.isArray(cookies) && cookies.some((cookie) => usableCookie(cookie, Date.now()));
    } catch {
      return false;
    }
  }

  getBearerToken(): string | undefined {
    if (this.bearerExpiresAt !== undefined && this.bearerExpiresAt <= Date.now()) return undefined;
    return this.bearerToken;
  }

  getAccountId(): string | undefined {
    return this.accountId;
  }

  /**
   * Resolves known official series data
   */
  async getKnownSeries(seriesKey: string): Promise<CrunchyrollSeriesMeta | null> {
    const seriesId = CRUNCHYROLL_SERIES_BY_SHENRON[seriesKey] || seriesKey;
    if (seriesId === "GT00389311") {
      return {
        id: "GT00389311",
        title: "Dragon Ball Super: Beerus",
        slugTitle: "dragon-ball-super-beerus",
        description:
          "Après la défaite de Majin Buu, Goku et ses compagnons coulent des jours paisibles jusqu'au réveil du Dieu de la Destruction, Beerus.",
        episodeCount: 14,
        seasonCount: 1,
        imageUrl:
          "https://www.crunchyroll.com/imgsrv/display/thumbnail/1200x675/catalog/crunchyroll/beerus.jpg",
      };
    }
    return null;
  }

  /**
   * Returns metadata for known canonical episodes
   */
  async getEpisode(episodeId: string): Promise<CrunchyrollEpisodeMeta | null> {
    const imported = (await importedCatalogue())?.episodes.find(
      (episode) => episode.id === episodeId,
    );
    if (imported) return imported;
    const canonical = CANONICAL_BEERUS_EPISODES.find(
      (episode) => episode.id === episodeId || episode.aliases.includes(episodeId),
    );
    return canonical ? stripAliases(canonical) : null;
  }

  /**
   * Public / Authenticated Search across Dragon Ball series and episodes
   */
  async search(query: string): Promise<Array<CrunchyrollSeriesMeta | CrunchyrollEpisodeMeta>> {
    const q = query.toLowerCase();
    const results: Array<CrunchyrollSeriesMeta | CrunchyrollEpisodeMeta> = [];
    for (const episode of (await importedCatalogue())?.episodes ?? []) {
      if (
        [episode.id, episode.title, episode.description ?? ""].some((value) =>
          value.toLowerCase().includes(q),
        ) ||
        q.includes("beerus") ||
        q.includes("dragon ball")
      )
        results.push(episode);
    }

    const matchesSeries = q.includes("beerus") || q.includes("super") || q.includes("dragon ball");
    if (matchesSeries) {
      const series = await this.getKnownSeries("DBS_BEERUS");
      if (series) results.push(series);
    }

    for (const canonical of CANONICAL_BEERUS_EPISODES) {
      const episode = stripAliases(canonical);
      if (
        matchesSeries ||
        [episode.id, episode.title, episode.slugTitle ?? "", episode.description ?? ""].some(
          (value) => value.toLowerCase().includes(q),
        )
      ) {
        if (!results.some((result) => result.id === episode.id)) results.push(episode);
      }
    }
    return results;
  }
}
