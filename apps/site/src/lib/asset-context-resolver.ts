// SPDX-License-Identifier: Apache-2.0
/**
 * Server-side context-linked asset resolver.
 * Resolves any Dragon Ball entity (character, episode, manga, databook, movie, saga,
 * soundtrack, item, dragon, game, free-text query, or reverse image `src` URL) into a
 * unified `AssetContextBundle` linking every image, video, SVG, and audio asset to its
 * structured data and provenance.
 */
import "server-only";
import { and, eq, ilike } from "drizzle-orm";
import type {
  AssetContextBundle,
  AssetKind,
  AssetProvenanceContext,
  ContextEntityType,
  EntityContextData,
  LinkedAsset,
} from "@aphrody/shenron-ui/toriyama-svg/compose";
import { resolveApprovedMediaUrl } from "@aphrody/shenron-ui/toriyama-svg/render";
import { db } from "@/lib/db";
import {
  botCharacters,
  botDatabooks,
  botDragons,
  botEpisodes,
  botItems,
  botMangaVolumes,
  botMovies,
  botSoundtracks,
} from "@/db/bot-schema";
import { assetUrl } from "@/lib/assets";
import { ASSET_ORIGIN, CDN_ORIGIN, SITE_URL } from "@/lib/config";
import { dbUniverse } from "@/lib/db-universe";
import { episodeMp4Source } from "@/lib/episode-playback";
import { plancheApi } from "@/lib/manga-api";

const ALLOWED_MEDIA_HOSTS = new Set(
  [ASSET_ORIGIN, CDN_ORIGIN, SITE_URL]
    .map((origin) => {
      try {
        return new URL(origin).hostname;
      } catch {
        return "";
      }
    })
    .filter(Boolean),
);

export interface AssetContextQuery {
  type?: string | null;
  id?: string | null;
  slug?: string | null;
  q?: string | null;
  src?: string | null;
  chapter?: string | null;
  page?: string | null;
}

function guessMime(url: string, fallback: string): string {
  const lower = url.toLowerCase().split("?")[0] ?? "";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".avif")) return "image/avif";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".m3u8")) return "application/vnd.apple.mpegurl";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".ogg") || lower.endsWith(".opus")) return "audio/ogg";
  if (lower.endsWith(".wav")) return "audio/wav";
  return fallback;
}

function makeCropUrl(imageUrl: string): string {
  return `${SITE_URL}/api/assets/crop?src=${encodeURIComponent(imageUrl)}&x=0&y=0&w=1&h=1`;
}

function makeRenderUrls(querySuffix: string): AssetContextBundle["render"] {
  const base = `${SITE_URL}/api/assets/compose?${querySuffix}`;
  return {
    cardSvg: `${base}&layout=card&theme=nuit`,
    posterSvg: `${base}&layout=poster&theme=nuit`,
    sheetSvg: `${base}&layout=sheet&theme=nuit`,
    embedCardSvg: `${base}&layout=card&theme=nuit&embed=1`,
  };
}

function buildBundle(
  entity: EntityContextData,
  rawAssets: LinkedAsset[],
  querySuffix: string,
): AssetContextBundle {
  const seen = new Set<string>();
  const all = rawAssets.filter((a) => {
    const key = `${a.kind}:${a.url}`;
    if (!a.url || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const byKind: Record<AssetKind, LinkedAsset[]> = {
    image: [],
    video: [],
    svg: [],
    audio: [],
  };
  for (const asset of all) {
    byKind[asset.kind].push(asset);
  }

  return {
    entity,
    assets: {
      all,
      byKind,
      counts: {
        image: byKind.image.length,
        video: byKind.video.length,
        svg: byKind.svg.length,
        audio: byKind.audio.length,
        total: all.length,
      },
    },
    render: makeRenderUrls(querySuffix),
  };
}

function defaultToriyamaSvgs(ctx: AssetProvenanceContext, stars = 4): LinkedAsset[] {
  return [
    {
      id: `svg-sphere-${stars}`,
      kind: "svg",
      role: "emblem",
      label: `Dragon Ball (${stars} stars) — Toriyama SVG`,
      url: `${SITE_URL}/api/assets/toriyama-svg/dragon-ball?stars=${stars}&size=512`,
      mimeType: "image/svg+xml",
      source: "toriyama-svg",
      context: ctx,
    },
    {
      id: "svg-wordmark",
      kind: "svg",
      role: "wordmark",
      label: "Dragon Ball Wordmark — Toriyama SVG",
      url: `${SITE_URL}/api/assets/toriyama-svg/wordmark`,
      mimeType: "image/svg+xml",
      source: "toriyama-svg",
      context: ctx,
    },
  ];
}

async function seriesAudioAssets(
  series: string | null | undefined,
  ctx: AssetProvenanceContext,
): Promise<LinkedAsset[]> {
  if (!series) return [];
  try {
    const tracks = await db
      .select({
        id: botSoundtracks.id,
        slug: botSoundtracks.slug,
        title: botSoundtracks.title,
        artist: botSoundtracks.artist,
        trackType: botSoundtracks.trackType,
        releaseYear: botSoundtracks.releaseYear,
      })
      .from(botSoundtracks)
      .where(and(eq(botSoundtracks.visible, true), ilike(botSoundtracks.series, `%${series}%`)))
      .limit(3);

    return tracks.map((t) => ({
      id: `audio-ost-${t.id}`,
      kind: "audio" as const,
      role: t.trackType || "soundtrack",
      label: `${t.title}${t.artist ? ` — ${t.artist}` : ""}`,
      url: `${SITE_URL}/api/assets/context?type=soundtrack&slug=${encodeURIComponent(t.slug)}`,
      mimeType: "application/json",
      source: "soundtracks",
      context: ctx,
      meta: {
        slug: t.slug,
        artist: t.artist ?? null,
        trackType: t.trackType ?? null,
        releaseYear: t.releaseYear ?? null,
      },
    }));
  } catch {
    return [];
  }
}

async function resolveCharacter(slugOrId: string): Promise<AssetContextBundle | null> {
  const numericId = /^[1-9]\d*$/.test(slugOrId) ? Number(slugOrId) : null;
  const [row] = await db
    .select()
    .from(botCharacters)
    .where(
      and(
        eq(botCharacters.visible, true),
        numericId ? eq(botCharacters.id, numericId) : eq(botCharacters.slug, slugOrId),
      ),
    )
    .limit(1);

  if (!row) return null;

  const charSlug = row.slug || String(row.id);
  const querySuffix = `type=character&slug=${encodeURIComponent(charSlug)}`;
  const webUrl = `${SITE_URL}/wiki/characters/${encodeURIComponent(charSlug)}`;
  const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
  const ctx: AssetProvenanceContext = {
    entityType: "character",
    entityId: charSlug,
    title: row.name,
    subtitle: row.race ?? null,
    canon: "manga-canon",
    webUrl,
    apiUrl,
  };

  const assets: LinkedAsset[] = [];
  const portraitUrl = assetUrl(row.image);
  if (portraitUrl) {
    assets.push({
      id: `char-portrait-${row.id}`,
      kind: "image",
      role: "portrait",
      label: `${row.name} — portrait`,
      url: portraitUrl,
      mimeType: guessMime(portraitUrl, "image/webp"),
      source: "wiki",
      context: ctx,
      cropUrl: makeCropUrl(portraitUrl),
      composeUrl: `${SITE_URL}/api/assets/compose?${querySuffix}&layout=card`,
    });
  }

  if (row.debutEpisodeId) {
    assets.push(
      {
        id: `char-debut-frame-${row.debutEpisodeId}`,
        kind: "image",
        role: "debut_frame",
        label: `${row.name} — debut episode #${row.debutEpisodeId} frame`,
        url: `${SITE_URL}/api/assets/episode-clip?episode=${row.debutEpisodeId}&kind=frame`,
        mimeType: "image/jpeg",
        source: "tv",
        context: ctx,
      },
      {
        id: `char-debut-video-${row.debutEpisodeId}`,
        kind: "video",
        role: "debut_episode",
        label: `${row.name} — debut episode #${row.debutEpisodeId} stream`,
        url: `${SITE_URL}/api/assets/episode-clip?episode=${row.debutEpisodeId}&kind=video`,
        mimeType: "video/mp4",
        source: "tv",
        context: ctx,
      },
    );
  }

  if (row.debutChapterId) {
    const planche = await plancheApi(row.debutChapterId, 1).catch(() => null);
    if (planche?.image) {
      const pageUrl = assetUrl(planche.image) || planche.image;
      assets.push({
        id: `char-debut-manga-${row.debutChapterId}`,
        kind: "image",
        role: "debut_manga_page",
        label: `${row.name} — debut chapter #${row.debutChapterId} p.1`,
        url: pageUrl,
        mimeType: guessMime(pageUrl, "image/webp"),
        source: "manga",
        context: ctx,
        cropUrl: `${SITE_URL}/api/assets/crop?chapter=${row.debutChapterId}&page=1&x=0&y=0&w=1&h=1`,
      });
    }
  }

  assets.push(...defaultToriyamaSvgs(ctx, 4));
  assets.push(...(await seriesAudioAssets("Dragon Ball", ctx)));

  const facts: Array<{ label: string; value: string }> = [];
  if (row.race) facts.push({ label: "Race", value: row.race });
  if (row.ki) facts.push({ label: "Ki", value: row.ki });
  if (row.debutEpisodeId) facts.push({ label: "Debut Ep", value: `#${row.debutEpisodeId}` });
  if (row.debutChapterId) facts.push({ label: "Debut Ch", value: `#${row.debutChapterId}` });

  const entity: EntityContextData = {
    type: "character",
    id: String(row.id),
    slug: row.slug,
    title: row.name,
    titleJa: row.nameJa ?? null,
    subtitle: [row.race, row.ki].filter(Boolean).join(" · ") || null,
    description: row.description ?? null,
    series: "Dragon Ball",
    saga: null,
    canon: "manga-canon",
    tags: [row.race, row.ki].filter((v): v is string => Boolean(v)),
    facts,
    webUrl,
    apiUrl,
  };

  return buildBundle(entity, assets, querySuffix);
}

async function resolveEpisode(rawIdOrSlug: string): Promise<AssetContextBundle | null> {
  const episode = await dbUniverse.episodeBySlugOrId(rawIdOrSlug);
  if (!episode) return null;

  const epNum = episode.number_in_series ?? episode.id;
  const querySuffix = `type=episode&id=${episode.id}`;
  const webUrl = `${SITE_URL}/episodes/${episode.id}`;
  const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
  const ctx: AssetProvenanceContext = {
    entityType: "episode",
    entityId: String(episode.id),
    title: episode.title,
    subtitle: `${episode.series} #${epNum}`,
    series: episode.series,
    webUrl,
    apiUrl,
  };

  const assets: LinkedAsset[] = [];
  const thumb = assetUrl(episode.image);
  if (thumb) {
    assets.push({
      id: `ep-thumb-${episode.id}`,
      kind: "image",
      role: "thumbnail",
      label: `${episode.series} Ep.${epNum} — thumbnail`,
      url: thumb,
      mimeType: guessMime(thumb, "image/webp"),
      source: "tv",
      context: ctx,
      cropUrl: makeCropUrl(thumb),
    });
  }

  assets.push(
    {
      id: `ep-frame-${episode.id}`,
      kind: "image",
      role: "frame",
      label: `${episode.series} Ep.${epNum} — extracted frame`,
      url: `${SITE_URL}/api/assets/episode-clip?episode=${episode.id}&kind=frame`,
      mimeType: "image/jpeg",
      source: "tv",
      context: ctx,
    },
    {
      id: `ep-gif-${episode.id}`,
      kind: "image",
      role: "gif",
      label: `${episode.series} Ep.${epNum} — animated GIF clip`,
      url: `${SITE_URL}/api/assets/episode-clip?episode=${episode.id}&kind=gif&duration=3&fps=10`,
      mimeType: "image/gif",
      source: "tv",
      context: ctx,
    },
  );

  const mp4 = episodeMp4Source(episode);
  assets.push({
    id: `ep-video-${episode.id}`,
    kind: "video",
    role: "stream",
    label: `${episode.series} Ep.${epNum} — MP4 Range stream`,
    url: `${SITE_URL}/api/assets/episode-clip?episode=${episode.id}&kind=video`,
    mimeType: "video/mp4",
    source: "tv",
    context: ctx,
    meta: { hasDirectMp4: Boolean(mp4?.href) },
  });

  assets.push(...defaultToriyamaSvgs(ctx, 4));
  assets.push(...(await seriesAudioAssets(episode.series, ctx)));

  const facts: Array<{ label: string; value: string }> = [
    { label: "Series", value: episode.series },
    { label: "Episode", value: `#${epNum}` },
  ];
  if (episode.air_date) facts.push({ label: "Air Date", value: String(episode.air_date) });
  if (episode.duration_sec) {
    facts.push({ label: "Duration", value: `${Math.round(episode.duration_sec / 60)} min` });
  }

  const entity: EntityContextData = {
    type: "episode",
    id: String(episode.id),
    slug: String(episode.id),
    title: episode.title,
    titleJa: episode.title_ja ?? null,
    subtitle: `${episode.series} · Episode ${epNum}`,
    description: episode.synopsis ?? null,
    series: episode.series,
    saga: null,
    canon: "anime",
    tags: [episode.series, "episode"],
    facts,
    webUrl,
    apiUrl,
  };

  return buildBundle(entity, assets, querySuffix);
}

async function resolveManga(
  rawId: string,
  pageRaw?: string | null,
): Promise<AssetContextBundle | null> {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) return null;

  const vol = await dbUniverse.mangaVolume(id);
  if (vol) {
    const querySuffix = `type=manga&id=${vol.id}`;
    const webUrl = `${SITE_URL}/manga/${vol.id}`;
    const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
    const ctx: AssetProvenanceContext = {
      entityType: "manga",
      entityId: String(vol.id),
      title: vol.title || `${vol.series} Vol.${vol.volume_number}`,
      series: vol.series,
      canon: "manga-canon",
      webUrl,
      apiUrl,
    };

    const assets: LinkedAsset[] = [];
    const cover = assetUrl(vol.cover);
    if (cover) {
      assets.push({
        id: `manga-cover-${vol.id}`,
        kind: "image",
        role: "cover",
        label: `${vol.series} Vol.${vol.volume_number} — cover`,
        url: cover,
        mimeType: guessMime(cover, "image/webp"),
        source: "manga",
        context: ctx,
        cropUrl: makeCropUrl(cover),
      });
    }

    const firstChapter = vol.chapters?.[0];
    if (firstChapter) {
      const pageNum = pageRaw && /^[1-9]\d*$/.test(pageRaw) ? Number(pageRaw) : 1;
      const planche = await plancheApi(firstChapter.id, pageNum).catch(() => null);
      if (planche?.image) {
        const pageUrl = assetUrl(planche.image) || planche.image;
        assets.push({
          id: `manga-page-${firstChapter.id}-${pageNum}`,
          kind: "image",
          role: "manga_page",
          label: `Chapter #${firstChapter.id} p.${pageNum}`,
          url: pageUrl,
          mimeType: guessMime(pageUrl, "image/webp"),
          source: "manga",
          context: ctx,
          cropUrl: `${SITE_URL}/api/assets/crop?chapter=${firstChapter.id}&page=${pageNum}&x=0&y=0&w=1&h=1`,
        });
      }
    }

    assets.push(...defaultToriyamaSvgs(ctx, 4));

    const facts: Array<{ label: string; value: string }> = [
      { label: "Series", value: vol.series },
      { label: "Volume", value: `#${vol.volume_number}` },
    ];
    if (vol.published_at) facts.push({ label: "Published", value: String(vol.published_at) });
    if (vol.chapters?.length) facts.push({ label: "Chapters", value: String(vol.chapters.length) });

    const entity: EntityContextData = {
      type: "manga",
      id: String(vol.id),
      slug: String(vol.id),
      title: vol.title || `${vol.series} Volume ${vol.volume_number}`,
      titleJa: vol.title_ja ?? null,
      subtitle: `${vol.series} · Volume ${vol.volume_number}`,
      description: vol.isbn ? `ISBN ${vol.isbn}` : null,
      series: vol.series,
      saga: null,
      canon: "manga-canon",
      tags: [vol.series, "manga"],
      facts,
      webUrl,
      apiUrl,
    };

    return buildBundle(entity, assets, querySuffix);
  }

  return null;
}

async function resolveDatabook(rawId: string): Promise<AssetContextBundle | null> {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const book = await dbUniverse.databook(id);
  if (!book) return null;

  const querySuffix = `type=databook&id=${book.id}`;
  const webUrl = `${SITE_URL}/databooks/${book.id}`;
  const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
  const ctx: AssetProvenanceContext = {
    entityType: "databook",
    entityId: String(book.id),
    title: book.title,
    series: "Dragon Ball",
    webUrl,
    apiUrl,
  };

  const assets: LinkedAsset[] = [];
  const cover = assetUrl(book.cover);
  if (cover) {
    assets.push({
      id: `databook-cover-${book.id}`,
      kind: "image",
      role: "cover",
      label: `${book.title} — cover`,
      url: cover,
      mimeType: guessMime(cover, "image/webp"),
      source: "databook",
      context: ctx,
      cropUrl: makeCropUrl(cover),
    });
  }
  assets.push(...defaultToriyamaSvgs(ctx, 4));

  const facts: Array<{ label: string; value: string }> = [
    { label: "Kind", value: book.kind || "databook" },
  ];
  if (book.author) facts.push({ label: "Author", value: book.author });
  if (book.published_at) facts.push({ label: "Published", value: String(book.published_at) });
  if (book.pages?.length) facts.push({ label: "Pages", value: String(book.pages.length) });

  const entity: EntityContextData = {
    type: "databook",
    id: String(book.id),
    slug: String(book.id),
    title: book.title,
    titleJa: book.title_ja ?? null,
    subtitle: [book.kind, book.author].filter(Boolean).join(" · ") || null,
    description: book.description ?? null,
    series: "Dragon Ball",
    saga: null,
    canon: "official-databook",
    tags: [book.kind || "databook"],
    facts,
    webUrl,
    apiUrl,
  };

  return buildBundle(entity, assets, querySuffix);
}

async function resolveSoundtrack(slug: string): Promise<AssetContextBundle | null> {
  const ost = await dbUniverse.soundtrackBySlug(slug);
  if (!ost) return null;

  const querySuffix = `type=soundtrack&slug=${encodeURIComponent(ost.slug)}`;
  const webUrl = `${SITE_URL}/wiki/soundtracks/${encodeURIComponent(ost.slug)}`;
  const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
  const ctx: AssetProvenanceContext = {
    entityType: "soundtrack",
    entityId: ost.slug,
    title: ost.title,
    series: ost.series ?? "Dragon Ball",
    webUrl,
    apiUrl,
  };

  const assets: LinkedAsset[] = [
    {
      id: `ost-${ost.id}`,
      kind: "audio",
      role: ost.track_type || "soundtrack",
      label: `${ost.title}${ost.artist ? ` — ${ost.artist}` : ""}`,
      url: apiUrl,
      mimeType: "application/json",
      source: "soundtracks",
      context: ctx,
      meta: {
        artist: ost.artist ?? null,
        composer: ost.composer ?? null,
        lyricist: ost.lyricist ?? null,
        releaseYear: ost.release_year ?? null,
        episodesRange: ost.episodes_range ?? null,
      },
    },
    ...defaultToriyamaSvgs(ctx, 4),
  ];

  const facts: Array<{ label: string; value: string }> = [];
  if (ost.artist) facts.push({ label: "Artist", value: ost.artist });
  if (ost.composer) facts.push({ label: "Composer", value: ost.composer });
  if (ost.track_type) facts.push({ label: "Type", value: ost.track_type });
  if (ost.release_year) facts.push({ label: "Year", value: String(ost.release_year) });

  const entity: EntityContextData = {
    type: "soundtrack",
    id: String(ost.id),
    slug: ost.slug,
    title: ost.title,
    titleJa: ost.title_ja ?? null,
    subtitle: [ost.track_type, ost.artist].filter(Boolean).join(" · ") || null,
    description: ost.description ?? null,
    series: ost.series ?? "Dragon Ball",
    saga: null,
    canon: "official-ost",
    tags: [ost.track_type || "ost", ost.series || "Dragon Ball"],
    facts,
    webUrl,
    apiUrl,
  };

  return buildBundle(entity, assets, querySuffix);
}

async function resolveBySourceUrl(rawSrc: string): Promise<AssetContextBundle | null> {
  const approved = resolveApprovedMediaUrl(rawSrc, {
    siteOrigin: SITE_URL,
    cdnOrigin: CDN_ORIGIN,
    allowedHosts: ALLOWED_MEDIA_HOSTS,
  });
  if (!approved) return null;

  // Attempt reverse lookup by pathname suffix against core wiki/media tables
  let pathname = "";
  try {
    pathname = new URL(approved).pathname.replace(/^\/+/, "");
  } catch {
    pathname = "";
  }
  const needle = pathname.length > 4 ? `%${pathname}` : null;

  if (needle) {
    const [charMatch] = await db
      .select({ id: botCharacters.id, slug: botCharacters.slug })
      .from(botCharacters)
      .where(and(eq(botCharacters.visible, true), ilike(botCharacters.image, needle)))
      .limit(1);
    if (charMatch) return resolveCharacter(charMatch.slug || String(charMatch.id));

    const [epMatch] = await db
      .select({ id: botEpisodes.id })
      .from(botEpisodes)
      .where(and(eq(botEpisodes.visible, true), ilike(botEpisodes.image, needle)))
      .limit(1);
    if (epMatch) return resolveEpisode(String(epMatch.id));

    const [mangaMatch] = await db
      .select({ id: botMangaVolumes.id })
      .from(botMangaVolumes)
      .where(and(eq(botMangaVolumes.visible, true), ilike(botMangaVolumes.cover, needle)))
      .limit(1);
    if (mangaMatch) return resolveManga(String(mangaMatch.id));

    const [dbMatch] = await db
      .select({ id: botDatabooks.id })
      .from(botDatabooks)
      .where(and(eq(botDatabooks.visible, true), ilike(botDatabooks.cover, needle)))
      .limit(1);
    if (dbMatch) return resolveDatabook(String(dbMatch.id));

    const [movieMatch] = await db
      .select({ slug: botMovies.slug })
      .from(botMovies)
      .where(and(eq(botMovies.visible, true), ilike(botMovies.poster, needle)))
      .limit(1);
    if (movieMatch) {
      const movie = await dbUniverse.movie(movieMatch.slug);
      if (movie) {
        const querySuffix = `type=movie&slug=${encodeURIComponent(movie.slug)}`;
        const webUrl = `${SITE_URL}/movies/${encodeURIComponent(movie.slug)}`;
        const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
        const ctx: AssetProvenanceContext = {
          entityType: "movie",
          entityId: movie.slug,
          title: movie.title,
          series: movie.series,
          webUrl,
          apiUrl,
        };
        return buildBundle(
          {
            type: "movie",
            id: String(movie.id),
            slug: movie.slug,
            title: movie.title,
            titleJa: movie.title_ja ?? null,
            subtitle: `${movie.series} Movie`,
            description: movie.synopsis ?? null,
            series: movie.series,
            saga: null,
            canon: "movie",
            tags: [movie.series, "movie"],
            facts: [{ label: "Series", value: movie.series }],
            webUrl,
            apiUrl,
          },
          [
            {
              id: `movie-cover-${movie.id}`,
              kind: "image",
              role: "poster",
              label: `${movie.title} — poster`,
              url: approved,
              mimeType: guessMime(approved, "image/webp"),
              source: "movies",
              context: ctx,
              cropUrl: makeCropUrl(approved),
            },
            ...defaultToriyamaSvgs(ctx, 4),
          ],
          querySuffix,
        );
      }
    }

    // Check items / dragons too
    const [itemMatch] = await db
      .select({ slug: botItems.slug })
      .from(botItems)
      .where(and(eq(botItems.visible, true), ilike(botItems.image, needle)))
      .limit(1);
    if (itemMatch) {
      const item = await dbUniverse.itemBySlug(itemMatch.slug);
      if (item) {
        const querySuffix = `type=item&slug=${encodeURIComponent(item.slug)}`;
        const webUrl = `${SITE_URL}/wiki/items/${encodeURIComponent(item.slug)}`;
        const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
        const ctx: AssetProvenanceContext = {
          entityType: "item",
          entityId: item.slug,
          title: item.name,
          webUrl,
          apiUrl,
        };
        return buildBundle(
          {
            type: "item",
            id: String(item.id),
            slug: item.slug,
            title: item.name,
            titleJa: item.name_ja ?? null,
            subtitle: item.category ?? null,
            description: item.description ?? null,
            series: "Dragon Ball",
            saga: null,
            canon: "manga-canon",
            tags: [item.category || "item"],
            facts: item.creator ? [{ label: "Creator", value: item.creator }] : [],
            webUrl,
            apiUrl,
          },
          [
            {
              id: `item-img-${item.id}`,
              kind: "image",
              role: "artwork",
              label: `${item.name} — artwork`,
              url: approved,
              mimeType: guessMime(approved, "image/webp"),
              source: "wiki",
              context: ctx,
              cropUrl: makeCropUrl(approved),
            },
            ...defaultToriyamaSvgs(ctx, 4),
          ],
          querySuffix,
        );
      }
    }

    const [dragonMatch] = await db
      .select({ slug: botDragons.slug })
      .from(botDragons)
      .where(and(eq(botDragons.visible, true), ilike(botDragons.image, needle)))
      .limit(1);
    if (dragonMatch) {
      const dragon = await dbUniverse.dragonBySlug(dragonMatch.slug);
      if (dragon) {
        const querySuffix = `type=dragon&slug=${encodeURIComponent(dragon.slug)}`;
        const webUrl = `${SITE_URL}/wiki/dragons/${encodeURIComponent(dragon.slug)}`;
        const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
        const ctx: AssetProvenanceContext = {
          entityType: "dragon",
          entityId: dragon.slug,
          title: dragon.name,
          webUrl,
          apiUrl,
        };
        return buildBundle(
          {
            type: "dragon",
            id: String(dragon.id),
            slug: dragon.slug,
            title: dragon.name,
            titleJa: dragon.name_ja ?? null,
            subtitle: dragon.planet_realm ?? null,
            description: dragon.rules ?? null,
            series: "Dragon Ball",
            saga: null,
            canon: "manga-canon",
            tags: ["dragon"],
            facts: dragon.creator ? [{ label: "Creator", value: dragon.creator }] : [],
            webUrl,
            apiUrl,
          },
          [
            {
              id: `dragon-img-${dragon.id}`,
              kind: "image",
              role: "artwork",
              label: `${dragon.name} — artwork`,
              url: approved,
              mimeType: guessMime(approved, "image/webp"),
              source: "wiki",
              context: ctx,
              cropUrl: makeCropUrl(approved),
            },
            ...defaultToriyamaSvgs(ctx, 4),
          ],
          querySuffix,
        );
      }
    }
  }

  // Fallback: unlinked approved CDN/site asset still gets full provenance + crop/compose URLs
  const querySuffix = `src=${encodeURIComponent(approved)}`;
  const filename = pathname.split("/").pop() || "asset";
  const ctx: AssetProvenanceContext = {
    entityType: "image",
    entityId: filename,
    title: filename,
    webUrl: approved,
    apiUrl: `${SITE_URL}/api/assets/context?${querySuffix}`,
  };
  return buildBundle(
    {
      type: "image",
      id: filename,
      slug: null,
      title: filename,
      titleJa: null,
      subtitle: new URL(approved).hostname,
      description: `Approved Shenron media asset at ${pathname}`,
      series: "Dragon Ball",
      saga: null,
      canon: null,
      tags: ["cdn"],
      facts: [
        { label: "Host", value: new URL(approved).hostname },
        { label: "MIME", value: guessMime(approved, "image/webp") },
      ],
      webUrl: approved,
      apiUrl: `${SITE_URL}/api/assets/context?${querySuffix}`,
    },
    [
      {
        id: "cdn-primary",
        kind: "image",
        role: "source",
        label: filename,
        url: approved,
        mimeType: guessMime(approved, "image/webp"),
        source: "cdn",
        context: ctx,
        cropUrl: makeCropUrl(approved),
        composeUrl: `${SITE_URL}/api/assets/compose?${querySuffix}&layout=card`,
      },
      ...defaultToriyamaSvgs(ctx, 4),
    ],
    querySuffix,
  );
}

export async function resolveAssetContextBundle(
  query: AssetContextQuery,
): Promise<AssetContextBundle | null> {
  const type = (query.type ?? "").toLowerCase().trim() as ContextEntityType | "";
  const ref = (query.slug || query.id || "").trim();

  if (query.src) {
    return resolveBySourceUrl(query.src);
  }

  if (query.chapter && query.page) {
    const chId = Number(query.chapter);
    const pgNum = Number(query.page);
    if (Number.isSafeInteger(chId) && chId > 0 && Number.isSafeInteger(pgNum) && pgNum > 0) {
      const planche = await plancheApi(chId, pgNum).catch(() => null);
      if (planche?.image) {
        const pageUrl = assetUrl(planche.image) || planche.image;
        const querySuffix = `chapter=${chId}&page=${pgNum}`;
        const ctx: AssetProvenanceContext = {
          entityType: "manga",
          entityId: `${chId}-${pgNum}`,
          title: `Manga Chapter #${chId} — Page ${pgNum}`,
          series: "Dragon Ball",
          canon: "manga-canon",
          webUrl: `${SITE_URL}/manga`,
          apiUrl: `${SITE_URL}/api/assets/context?${querySuffix}`,
        };
        return buildBundle(
          {
            type: "manga",
            id: `${chId}-${pgNum}`,
            slug: null,
            title: `Chapter #${chId} · Page ${pgNum}`,
            titleJa: null,
            subtitle: "Manga panel source",
            description: `Original manga page ${pgNum} from chapter #${chId}.`,
            series: "Dragon Ball",
            saga: null,
            canon: "manga-canon",
            tags: ["manga", "page"],
            facts: [
              { label: "Chapter", value: `#${chId}` },
              { label: "Page", value: String(pgNum) },
            ],
            webUrl: `${SITE_URL}/manga`,
            apiUrl: `${SITE_URL}/api/assets/context?${querySuffix}`,
          },
          [
            {
              id: `manga-ch-${chId}-p-${pgNum}`,
              kind: "image",
              role: "manga_page",
              label: `Chapter #${chId} p.${pgNum}`,
              url: pageUrl,
              mimeType: guessMime(pageUrl, "image/webp"),
              source: "manga",
              context: ctx,
              cropUrl: `${SITE_URL}/api/assets/crop?chapter=${chId}&page=${pgNum}&x=0&y=0&w=1&h=1`,
            },
            ...defaultToriyamaSvgs(ctx, 4),
          ],
          querySuffix,
        );
      }
    }
  }

  if (type === "character" && ref) return resolveCharacter(ref);
  if (type === "episode" && ref) return resolveEpisode(ref);
  if (type === "manga" && ref) return resolveManga(ref, query.page);
  if (type === "databook" && ref) return resolveDatabook(ref);
  if (type === "soundtrack" && ref) return resolveSoundtrack(ref);

  if (type === "saga" && ref) {
    const saga = await dbUniverse.saga(ref);
    if (!saga) return null;
    const querySuffix = `type=saga&slug=${encodeURIComponent(saga.slug)}`;
    const webUrl = `${SITE_URL}/sagas/${encodeURIComponent(saga.slug)}`;
    const apiUrl = `${SITE_URL}/api/assets/context?${querySuffix}`;
    const ctx: AssetProvenanceContext = {
      entityType: "saga",
      entityId: saga.slug,
      title: saga.name,
      series: saga.series,
      webUrl,
      apiUrl,
    };
    const assets: LinkedAsset[] = [];
    const img = assetUrl(saga.image);
    if (img) {
      assets.push({
        id: `saga-img-${saga.id}`,
        kind: "image",
        role: "banner",
        label: `${saga.name} — banner`,
        url: img,
        mimeType: guessMime(img, "image/webp"),
        source: "wiki",
        context: ctx,
        cropUrl: makeCropUrl(img),
      });
    }
    assets.push(...defaultToriyamaSvgs(ctx, 4));
    assets.push(...(await seriesAudioAssets(saga.series, ctx)));
    return buildBundle(
      {
        type: "saga",
        id: String(saga.id),
        slug: saga.slug,
        title: saga.name,
        titleJa: saga.name_ja ?? null,
        subtitle: saga.series,
        description: saga.description ?? null,
        series: saga.series,
        saga: saga.name,
        canon: "manga-canon",
        tags: [saga.series, "saga"],
        facts: [{ label: "Series", value: saga.series }],
        webUrl,
        apiUrl,
      },
      assets,
      querySuffix,
    );
  }

  if (query.q && query.q.trim().length > 0) {
    const search = await dbUniverse.search(query.q.trim());
    if (search?.characters?.[0]?.id) return resolveCharacter(String(search.characters[0].id));
    if (search?.episodes?.[0]?.id) return resolveEpisode(String(search.episodes[0].id));
    if (search?.sagas?.[0]?.slug) {
      return resolveAssetContextBundle({ type: "saga", slug: search.sagas[0].slug });
    }
  }

  return null;
}

const RASTER_IMAGE_MIME = /^image\/(?:png|jpe?g|webp|avif|gif)$/i;
const MAX_EMBED_IMAGE_BYTES = 4 * 1024 * 1024;

export async function fetchImageAsDataUri(rawUrl: string): Promise<string | null> {
  const approved = resolveApprovedMediaUrl(rawUrl, {
    siteOrigin: SITE_URL,
    cdnOrigin: CDN_ORIGIN,
    allowedHosts: ALLOWED_MEDIA_HOSTS,
  });
  if (!approved) return null;
  try {
    const res = await fetch(approved, {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok || (res.status >= 300 && res.status < 400)) return null;
    const ct = res.headers.get("content-type")?.split(";")[0]?.trim() || "image/webp";
    if (!RASTER_IMAGE_MIME.test(ct)) return null;
    const announced = Number(res.headers.get("content-length"));
    if (Number.isFinite(announced) && announced > MAX_EMBED_IMAGE_BYTES) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_EMBED_IMAGE_BYTES) return null;
    return `data:${ct};base64,${Buffer.from(buf).toString("base64")}`;
  } catch {
    return null;
  }
}
