import { inject, singleton } from "tsyringe";
import { BackendClient, type BackendEpisode } from "~/lib/backend-client";
import { logger } from "~/lib/logger";
import { latestOfficialCrunchyrollWatchOffer } from "@aphrody/shenron-api/contract";
import type { ShenronEpisodeRow } from "@aphrody/shenron-media/crunchyroll-mapping";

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

  private normalise(raw: BackendEpisode): EpisodeComplet {
    const rawPlayers = (raw as Record<string, unknown>).players ?? raw.sources ?? [];
    const players: LecteurEpisode[] = Array.isArray(rawPlayers)
      ? rawPlayers
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
          .map((p) => ({
            lang: (p.lang === "vf" || p.lang === "vostfr" ? p.lang : null) as "vf" | "vostfr" | null,
            name: typeof p.name === "string" ? p.name : typeof p.label === "string" ? p.label : null,
            provider: typeof p.provider === "string" ? p.provider : null,
            embedUrl:
              typeof p.embedUrl === "string"
                ? p.embedUrl
                : typeof p.url === "string"
                  ? p.url
                  : null,
          }))
      : [];
    const officialOffer = latestOfficialCrunchyrollWatchOffer(
      (raw as Record<string, unknown>).availability,
    );
    const officialWatchUrl = officialOffer?.url ?? null;
    const officialLanguages = officialOffer
      ? (["vf", "vostfr"] as const).filter((language) => officialOffer.languages.includes(language))
      : [];
    const rec = raw as Record<string, unknown>;
    return {
      id: nombre(raw.id) ?? 0,
      series: raw.series,
      numero: nombre((rec.number_in_series as string | number | undefined) ?? raw.number),
      titre: (rec.title as string | null | undefined) ?? raw.titleFr ?? raw.titleEn ?? null,
      titreJa: (rec.title_ja as string | null | undefined) ?? raw.titleJa ?? null,
      dateDiffusion: nombre((rec.air_date as string | number | undefined) ?? raw.airDate),
      synopsis: raw.synopsis ?? null,
      image: (rec.image as string | null | undefined) ?? raw.thumbnailUrl ?? null,
      players,
      officialWatchUrl,
      officialLanguages,
    };
  }

  async parSerie(series: string): Promise<ShenronEpisodeRow[] | null> {
    try {
      const res = await this.backend.episodes.list({ series, limit: 1000 });
      const items = res.episodes ?? res.items ?? [];
      return items.map((ep) => {
        const rec = ep as Record<string, unknown>;
        return {
          id: ep.id,
          series: ep.series,
          number_in_series:
            nombre((rec.number_in_series as string | number | undefined) ?? ep.number) ?? 0,
          title: (rec.title as string | null | undefined) ?? ep.titleFr ?? ep.titleEn ?? null,
          availability: rec.availability ?? null,
        } as unknown as ShenronEpisodeRow;
      });
    } catch (e) {
      logger.warn({ err: e, series }, "[episodes] backend series fetch failed");
      return null;
    }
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
