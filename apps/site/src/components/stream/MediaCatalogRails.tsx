/* oxlint-disable react/no-object-type-as-default-prop -- reviewed: legacy patterns, behavior preserved */
import { useTranslations } from "next-intl";
import { EpisodeCard } from "@/components/stream/EpisodeCard";
import { PosterCard } from "@/components/stream/PosterCard";
import { StreamRow } from "@/components/stream/StreamRow";
import { yearOf } from "@/lib/epoch";
import type { readMediaCatalog } from "@/lib/media-catalog";
import { isPathPublic, type AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

export type MediaCatalog = Awaited<ReturnType<typeof readMediaCatalog>>;

const SERIES_LABELS: Record<string, string> = {
  DB: "Dragon Ball",
  DBZ: "Dragon Ball Z",
  DBZ_KAI: "Dragon Ball Z Kai",
  DBGT: "Dragon Ball GT",
  DBS: "Dragon Ball Super",
  DB_DAIMA: "Dragon Ball Daima",
};

export function languageBadges(players: { lang?: "vf" | "vostfr" | "vost" }[] | null): {
  hasVf: boolean;
  hasVostfr: boolean;
  hasVost: boolean;
} {
  const safe = Array.isArray(players) ? players : [];
  return {
    hasVf: safe.some((player) => player.lang === "vf"),
    hasVostfr: safe.some((player) => player.lang === "vostfr"),
    hasVost: safe.some((player) => player.lang === "vost"),
  };
}

export function seriesLabel(series: string): string {
  return SERIES_LABELS[series] ?? series;
}

/** Rails média partagés par l'accueil public et l'espace membre. */
export function MediaCatalogRails({
  catalog,
  access,
  eagerEpisodes = false,
  headingLevel = 2,
  visible = { episodes: true, movies: true, manga: true, databooks: true },
}: {
  catalog: MediaCatalog;
  access: AccessSnapshot | null;
  eagerEpisodes?: boolean;
  /** Transmis aux rails : 3 quand la page titre déjà la section en `<h2>`. */
  headingLevel?: 2 | 3;
  visible?: Partial<Record<keyof MediaCatalog, boolean>>;
}) {
  const t = useTranslations("home.bestof");
  const tRails = useTranslations("stream.rails");
  const tMedia = useTranslations("mediaPlayback");
  return (
    <>
      {visible.episodes !== false &&
        (!access || isPathPublic("/wiki/episodes", access)) &&
        catalog.episodes.length > 0 && (
          <StreamRow
            title={t("episodes.title")}
            seeAllHref="/wiki/episodes"
            headingLevel={headingLevel}
          >
            {catalog.episodes.map((episode, index) => {
              const languages = languageBadges(episode.players);
              return (
                <EpisodeCard
                  key={episode.id}
                  href={`/wiki/episodes/${episode.id}`}
                  number={episode.number}
                  title={
                    episode.title || t("episodeNumber", { number: episode.number ?? episode.id })
                  }
                  titleJa={episode.titleJa}
                  image={episode.image}
                  year={yearOf(episode.airDate)}
                  hasVf={languages.hasVf}
                  hasVostfr={languages.hasVostfr}
                  hasVost={languages.hasVost}
                  eager={eagerEpisodes && index < 3}
                />
              );
            })}
          </StreamRow>
        )}
      {visible.movies !== false &&
        (!access || isPathPublic("/wiki/movies", access)) &&
        catalog.movies.length > 0 && (
          <StreamRow title={tRails("movies")} seeAllHref="/wiki/movies" headingLevel={headingLevel}>
            {catalog.movies.map((movie) => {
              const languages = languageBadges(movie.players);
              return (
                <PosterCard
                  key={movie.id}
                  href={`/wiki/movies/${movie.slug}`}
                  title={movie.title}
                  titleJa={movie.titleJa}
                  poster={movie.poster}
                  year={yearOf(movie.releaseDate)}
                  meta={
                    movie.duration ? tMedia("durationMinutes", { minutes: movie.duration }) : null
                  }
                  hasVf={languages.hasVf}
                  hasVostfr={languages.hasVostfr}
                  hasVost={languages.hasVost}
                  badge={t("badgeMovie")}
                />
              );
            })}
          </StreamRow>
        )}
      {visible.manga !== false &&
        (!access || isPathPublic("/wiki/manga", access)) &&
        catalog.manga.length > 0 && (
          <StreamRow title={tRails("manga")} seeAllHref="/wiki/manga" headingLevel={headingLevel}>
            {catalog.manga.map((volume) => (
              <PosterCard
                key={volume.id}
                href={`/wiki/manga/volume/${volume.id}`}
                title={volume.title || t("volumeNumber", { number: volume.number ?? volume.id })}
                titleJa={volume.titleJa}
                poster={volume.cover}
                year={yearOf(volume.publishedAt)}
                meta={seriesLabel(volume.series)}
                badge={
                  volume.number != null
                    ? t("volumeNumber", { number: volume.number })
                    : t("badgeManga")
                }
                action="read"
              />
            ))}
          </StreamRow>
        )}
      {visible.databooks !== false &&
        (!access || isPathPublic("/wiki/databooks", access)) &&
        catalog.databooks.length > 0 && (
          <StreamRow
            title={tRails("databooks")}
            seeAllHref="/wiki/databooks"
            headingLevel={headingLevel}
          >
            {catalog.databooks.map((book) => (
              <PosterCard
                key={book.id}
                href={`/wiki/databooks/${book.id}`}
                title={book.title}
                titleJa={book.titleJa}
                poster={book.cover}
                year={yearOf(book.publishedAt)}
                meta={book.category}
                badge={book.kind === "interview" ? t("badgeInterview") : t("badgeDatabook")}
                action="read"
              />
            ))}
          </StreamRow>
        )}
    </>
  );
}
