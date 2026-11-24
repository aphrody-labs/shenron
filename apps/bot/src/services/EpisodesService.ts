// SPDX-License-Identifier: Apache-2.0
import { inject, singleton } from "tsyringe";
import type { BotEpisodeDetail } from "@aphrody/shenron-api/bot-client";
import { latestOfficialCrunchyrollWatchOffer } from "@aphrody/shenron-api/contract";
import { BackendClient } from "~/lib/backend-client";
import { logger } from "~/lib/logger";

export interface LecteurEpisode {
  readonly lang?: "vf" | "vostfr" | null;
  readonly name?: string | null;
  readonly provider?: string | null;
  readonly embedUrl?: string | null;
}

export interface EpisodeComplet {
  readonly id: number;
  readonly series: string;
  readonly numero: number | null;
  readonly titre: string | null;
  readonly titreJa: string | null;
  readonly dateDiffusion: number | null;
  readonly synopsis: string | null;
  readonly image: string | null;
  readonly players: readonly LecteurEpisode[];
  readonly officialWatchUrl: string | null;
  readonly officialLanguages: readonly ("vf" | "vostfr")[];
}

const TTL_MS = 60_000;
const TAILLE_CACHE = 500;

function nombre(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

@singleton()
export class EpisodesService {
  private readonly cache = new Map<number, { at: number; episode: EpisodeComplet | null }>();

  constructor(@inject(BackendClient) private readonly backend: BackendClient) {}

  private normalise(raw: BotEpisodeDetail): EpisodeComplet {
    const rec = raw as unknown as Record<string, unknown>;
    const rawPlayers = rec.players ?? raw.sources ?? [];
    const players: LecteurEpisode[] = Array.isArray(rawPlayers)
      ? rawPlayers
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
          .map((p) => ({
            lang: (p.lang === "vf" || p.lang === "vostfr" ? p.lang : null) as
              | "vf"
              | "vostfr"
              | null,
            name:
              typeof p.name === "string" ? p.name : typeof p.label === "string" ? p.label : null,
            provider: typeof p.provider === "string" ? p.provider : null,
            embedUrl:
              typeof p.embedUrl === "string"
                ? p.embedUrl
                : typeof p.url === "string"
                  ? p.url
                  : null,
          }))
      : [];
    const officialOffer = latestOfficialCrunchyrollWatchOffer(rec.availability);
    const officialWatchUrl = officialOffer?.url ?? raw.officialSourceUrl ?? null;
    const officialLanguages = officialOffer
      ? (["vf", "vostfr"] as const).filter((language) => officialOffer.languages.includes(language))
      : [];

    return {
      id: nombre(raw.id) ?? 0,
      series: raw.series,
      numero:
        raw.numberInSeries ??
        nombre(
          (rec.number_in_series as string | number | undefined) ??
            (rec.number as string | number | undefined),
        ),
      titre:
        raw.title ??
        (rec.titleFr as string | null | undefined) ??
        (rec.titleEn as string | null | undefined) ??
        null,
      titreJa: raw.titleJa ?? (rec.title_ja as string | null | undefined) ?? null,
      dateDiffusion: raw.airDate ?? nombre(rec.air_date as string | number | undefined),
      synopsis: raw.synopsis ?? null,
      image: raw.image ?? (rec.thumbnailUrl as string | null | undefined) ?? null,
      players,
      officialWatchUrl,
      officialLanguages,
    };
  }

  async parId(id: number): Promise<EpisodeComplet | null> {
    const enCache = this.cache.get(id);
    if (enCache && Date.now() - enCache.at < TTL_MS) return enCache.episode;

    try {
      const raw = await this.backend.episodes.get(id);
      const episode = raw ? this.normalise(raw) : null;
      if (this.cache.size >= TAILLE_CACHE) this.cache.clear();
      this.cache.set(id, { at: Date.now(), episode });
      return episode;
    } catch (e) {
      logger.warn({ err: e, id }, "[episodes] backend episode fetch failed");
      return enCache?.episode ?? null;
    }
  }
}
