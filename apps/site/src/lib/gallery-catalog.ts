// SPDX-License-Identifier: Apache-2.0
/**
 * Public TV Gallery catalog with smart/fuzzy search, full sorting, multi-modality media
 * (images, episode videos/GIFs, Toriyama SVGs, manga/databook covers, and public community
 * uploads from R2) and context-linked download/compose URLs.
 */
import "server-only";
import { desc, eq } from "drizzle-orm";
import { listToriyamaIcons } from "@aphrody/shenron-ui/toriyama-svg/icons";
import { db } from "@/lib/db";
import {
  botCharacters,
  botDatabooks,
  botEpisodes,
  botMangaVolumes,
  botMovies,
} from "@/db/bot-schema";
import { assetUrl } from "@/lib/assets";
import { CDN_ORIGIN, SITE_URL } from "@/lib/config";
import {
  scoreGalleryItem,
  type GalleryItem,
  type GalleryMediaKind,
  type GallerySearchResponse,
  type GallerySort,
} from "@/lib/gallery-fuzzy";

export type { GalleryItem, GalleryMediaKind, GallerySearchResponse, GallerySort };

export interface GalleryQueryOptions {
  q?: string | null;
  kind?: string | null;
  series?: string | null;
  entity?: string | null;
  sort?: string | null;
  limit?: number;
  offset?: number;
}

interface R2ListedObject {
  key: string;
  size: number;
  uploaded?: Date | string;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
}

interface R2BucketLike {
  list(options?: {
    prefix?: string;
    limit?: number;
    include?: Array<"httpMetadata" | "customMetadata">;
  }): Promise<{ objects: R2ListedObject[] }>;
}

async function getCdnBucket(): Promise<R2BucketLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: { CDN?: R2BucketLike } };
    return cf.env?.CDN ?? null;
  } catch {
    return null;
  }
}

function staticToriyamaSvgItems(): GalleryItem[] {
  const specs = [
    {
      id: "dragon-ball-4",
      title: "Dragon Ball 4 étoiles (Suu Shinchuu)",
      path: "dragon-ball?stars=4&size=512",
      tags: ["dragon-ball", "4-stars", "toriyama", "svg"],
    },
    {
      id: "dragon-ball-1",
      title: "Dragon Ball 1 étoile (Ii Shinchuu)",
      path: "dragon-ball?stars=1&size=512",
      tags: ["dragon-ball", "1-star", "toriyama", "svg"],
    },
    {
      id: "dragon-ball-7",
      title: "Dragon Ball 7 étoiles (Chii Shinchuu)",
      path: "dragon-ball?stars=7&size=512",
      tags: ["dragon-ball", "7-stars", "toriyama", "svg"],
    },
    {
      id: "kinto-un",
      title: "Kinto-Un (Nuage Magique)",
      path: "kinto-un?size=512",
      tags: ["kinto-un", "nuage", "goku", "toriyama", "svg"],
    },
    {
      id: "senzu",
      title: "Haricot Senzu",
      path: "senzu?size=512",
      tags: ["senzu", "karin", "toriyama", "svg"],
    },
    {
      id: "potara",
      title: "Boucles Potara",
      path: "potara?size=512",
      tags: ["potara", "fusion", "vegeto", "toriyama", "svg"],
    },
    {
      id: "wordmark",
      title: "Logo Dragon Ball (Wordmark)",
      path: "wordmark",
      tags: ["logo", "wordmark", "toriyama", "svg"],
    },
  ];
  const heroItems: GalleryItem[] = specs.map((s) => {
    const url = `${SITE_URL}/api/assets/toriyama-svg/${s.path}`;
    return {
      id: `svg-${s.id}`,
      title: s.title,
      titleJa: "鳥山明 SVG",
      kind: "svg",
      entityType: "svg",
      entityId: s.id,
      series: "DB",
      mimeType: "image/svg+xml",
      thumbnailUrl: url,
      url,
      downloadUrl: url,
      contextUrl: `${SITE_URL}/api/assets/toriyama-svg`,
      composeUrl: `${SITE_URL}/api/assets/compose?svg=${encodeURIComponent(s.id.replace(/-\d$/, ""))}&title=${encodeURIComponent(s.title)}&layout=card`,
      tags: s.tags,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
  });

  const iconItems: GalleryItem[] = listToriyamaIcons().map((icon) => {
    const url = `${SITE_URL}/api/assets/toriyama-svg/${encodeURIComponent(icon.id)}?size=256&variant=ink`;
    return {
      id: `svg-icon-${icon.id}`,
      title: `${icon.label} (Vol. ${icon.volume}, Ch. ${icon.chapter})`,
      titleJa: icon.labelJa,
      kind: "svg",
      entityType: "svg",
      entityId: icon.id,
      series: icon.volume >= 17 ? "DBZ" : "DB",
      mimeType: "image/svg+xml",
      thumbnailUrl: url,
      url,
      downloadUrl: `${SITE_URL}/api/assets/toriyama-svg/${encodeURIComponent(icon.id)}?size=512&variant=duotone`,
      contextUrl: `${SITE_URL}/api/assets/toriyama-svg`,
      composeUrl: `${SITE_URL}/api/assets/compose?svg=${encodeURIComponent(icon.id)}&title=${encodeURIComponent(icon.label)}&subtitle=${encodeURIComponent(`Tome ${icon.volume} · Chapitre ${icon.chapter}`)}&layout=card`,
      tags: [
        ...icon.tags,
        icon.category,
        `vol-${icon.volume}`,
        `ch-${icon.chapter}`,
        "icon",
        "toriyama",
        "svg",
      ],
      createdAt: "2026-01-02T00:00:00.000Z",
    };
  });

  return [...heroItems, ...iconItems];
}

async function fetchCommunityUploads(): Promise<GalleryItem[]> {
  const bucket = await getCdnBucket();
  if (!bucket) return [];
  try {
    const listed = await bucket.list({
      prefix: "assets/gallery/public/",
      limit: 60,
      include: ["httpMetadata", "customMetadata"],
    });
    return listed.objects.map((obj) => {
      const meta = obj.customMetadata ?? {};
      const url = `${CDN_ORIGIN}/${obj.key.split("/").map(encodeURIComponent).join("/")}`;
      const name = obj.key.split("/").at(-1) ?? obj.key;
      const title = meta.title || name;
      const series = meta.series || "DB";
      const tags = meta.tags
        ? meta.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : ["community", "upload"];
      return {
        id: `community-${name}`,
        title,
        kind: "community",
        entityType: "community",
        entityId: name,
        series,
        mimeType: obj.httpMetadata?.contentType || "image/webp",
        thumbnailUrl: url,
        url,
        downloadUrl: url,
        contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(url)}`,
        composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}&layout=card&embed=1`,
        tags: [...tags, "community"],
        author: meta.author || "Communauté DBFR",
        createdAt: obj.uploaded ? new Date(obj.uploaded).toISOString() : new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function queryPublicGallery(
  opts: GalleryQueryOptions,
): Promise<GallerySearchResponse> {
  const [chars, episodes, movies, mangas, databooks, community] = await Promise.all([
    db
      .select({
        id: botCharacters.id,
        slug: botCharacters.slug,
        name: botCharacters.name,
        nameJa: botCharacters.nameJa,
        race: botCharacters.race,
        image: botCharacters.image,
      })
      .from(botCharacters)
      .where(eq(botCharacters.visible, true))
      .orderBy(desc(botCharacters.id))
      .limit(48)
      .catch(() => []),
    db
      .select({
        id: botEpisodes.id,
        series: botEpisodes.series,
        numberInSeries: botEpisodes.numberInSeries,
        title: botEpisodes.title,
        titleJa: botEpisodes.titleJa,
        image: botEpisodes.image,
      })
      .from(botEpisodes)
      .where(eq(botEpisodes.visible, true))
      .orderBy(desc(botEpisodes.id))
      .limit(48)
      .catch(() => []),
    db
      .select({
        id: botMovies.id,
        slug: botMovies.slug,
        title: botMovies.title,
        titleJa: botMovies.titleJa,
        series: botMovies.series,
        poster: botMovies.poster,
      })
      .from(botMovies)
      .where(eq(botMovies.visible, true))
      .orderBy(desc(botMovies.id))
      .limit(28)
      .catch(() => []),
    db
      .select({
        id: botMangaVolumes.id,
        series: botMangaVolumes.series,
        volumeNumber: botMangaVolumes.volumeNumber,
        title: botMangaVolumes.title,
        titleJa: botMangaVolumes.titleJa,
        cover: botMangaVolumes.cover,
      })
      .from(botMangaVolumes)
      .where(eq(botMangaVolumes.visible, true))
      .orderBy(desc(botMangaVolumes.id))
      .limit(36)
      .catch(() => []),
    db
      .select({
        id: botDatabooks.id,
        title: botDatabooks.title,
        titleJa: botDatabooks.titleJa,
        kind: botDatabooks.kind,
        cover: botDatabooks.cover,
      })
      .from(botDatabooks)
      .where(eq(botDatabooks.visible, true))
      .orderBy(desc(botDatabooks.id))
      .limit(24)
      .catch(() => []),
    fetchCommunityUploads(),
  ]);

  const allItems: GalleryItem[] = [...community, ...staticToriyamaSvgItems()];

  for (const c of chars) {
    const img = assetUrl(c.image);
    if (!img) continue;
    const slug = c.slug || String(c.id);
    allItems.push({
      id: `char-${c.id}`,
      title: c.name,
      titleJa: c.nameJa,
      kind: "image",
      entityType: "character",
      entityId: slug,
      series: "DBZ",
      mimeType: "image/webp",
      thumbnailUrl: img,
      url: img,
      downloadUrl: img,
      contextUrl: `${SITE_URL}/api/assets/context?type=character&slug=${encodeURIComponent(slug)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?type=character&slug=${encodeURIComponent(slug)}&layout=sheet&embed=1`,
      tags: ["personnage", "character", c.race ?? ""].filter(Boolean),
      createdAt: `2025-01-01T00:00:${String(c.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const ep of episodes) {
    const thumb = assetUrl(ep.image);
    const epNum = ep.numberInSeries ?? ep.id;
    const label = `${ep.series} #${epNum} — ${ep.title || `Épisode ${epNum}`}`;
    allItems.push({
      id: `ep-vid-${ep.id}`,
      title: label,
      titleJa: ep.titleJa,
      kind: "video",
      entityType: "episode",
      entityId: String(ep.id),
      series: ep.series,
      mimeType: "video/mp4",
      thumbnailUrl: thumb || `${SITE_URL}/api/assets/episode-clip?episode=${ep.id}&kind=frame`,
      url: `${SITE_URL}/api/assets/episode-clip?episode=${ep.id}&kind=video`,
      downloadUrl: `${SITE_URL}/api/assets/episode-clip?episode=${ep.id}&kind=gif&duration=3&fps=10`,
      contextUrl: `${SITE_URL}/api/assets/context?type=episode&id=${ep.id}`,
      composeUrl: `${SITE_URL}/api/assets/compose?type=episode&id=${ep.id}&layout=card&embed=1`,
      tags: ["episode", "video", "gif", ep.series],
      createdAt: `2025-06-01T00:00:${String(ep.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const m of movies) {
    const poster = assetUrl(m.poster);
    if (!poster) continue;
    allItems.push({
      id: `movie-${m.id}`,
      title: m.title,
      titleJa: m.titleJa,
      kind: "image",
      entityType: "movie",
      entityId: m.slug,
      series: m.series || "DBZ",
      mimeType: "image/webp",
      thumbnailUrl: poster,
      url: poster,
      downloadUrl: poster,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(poster)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(poster)}&title=${encodeURIComponent(m.title)}&layout=poster&embed=1`,
      tags: ["film", "movie", "poster", m.series ?? ""].filter(Boolean),
      createdAt: `2025-04-01T00:00:${String(m.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const v of mangas) {
    const cover = assetUrl(v.cover);
    if (!cover) continue;
    const title = v.title || `${v.series} Tome ${v.volumeNumber ?? v.id}`;
    allItems.push({
      id: `manga-${v.id}`,
      title,
      titleJa: v.titleJa,
      kind: "image",
      entityType: "manga",
      entityId: String(v.id),
      series: v.series,
      mimeType: "image/webp",
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?type=manga&id=${v.id}`,
      composeUrl: `${SITE_URL}/api/assets/compose?type=manga&id=${v.id}&layout=poster&embed=1`,
      tags: ["manga", "tome", "volume", v.series],
      createdAt: `2025-03-01T00:00:${String(v.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  for (const d of databooks) {
    const cover = assetUrl(d.cover);
    if (!cover) continue;
    allItems.push({
      id: `databook-${d.id}`,
      title: d.title,
      titleJa: d.titleJa,
      kind: "image",
      entityType: "databook",
      entityId: String(d.id),
      series: "DB",
      mimeType: "image/webp",
      thumbnailUrl: cover,
      url: cover,
      downloadUrl: cover,
      contextUrl: `${SITE_URL}/api/assets/context?type=databook&id=${d.id}`,
      composeUrl: `${SITE_URL}/api/assets/compose?type=databook&id=${d.id}&layout=poster&embed=1`,
      tags: ["databook", d.kind || "guide"],
      createdAt: `2025-02-01T00:00:${String(d.id % 60).padStart(2, "0")}.000Z`,
    });
  }

  const counts: Record<GalleryMediaKind | "all", number> = {
    all: allItems.length,
    image: allItems.filter((i) => i.kind === "image").length,
    video: allItems.filter((i) => i.kind === "video").length,
    svg: allItems.filter((i) => i.kind === "svg").length,
    community: allItems.filter((i) => i.kind === "community").length,
  };

  const q = (opts.q ?? "").trim();
  const kind = (opts.kind ?? "all").toLowerCase();
  const series = (opts.series ?? "all").toUpperCase();
  const entity = (opts.entity ?? "all").toLowerCase();
  const rawSort = (opts.sort ?? (q ? "relevance" : "newest")).toLowerCase();
  const sort: GallerySort =
    rawSort === "relevance" ||
    rawSort === "newest" ||
    rawSort === "oldest" ||
    rawSort === "title_asc" ||
    rawSort === "title_desc"
      ? rawSort
      : "relevance";

  let filtered = allItems.map((item) => ({
    ...item,
    score: q ? scoreGalleryItem(item, q) : 1,
  }));

  if (q) {
    filtered = filtered.filter((item) => (item.score ?? 0) > 0);
  }
  if (kind !== "all") {
    filtered = filtered.filter((item) => item.kind === kind);
  }
  if (series !== "ALL") {
    filtered = filtered.filter((item) => item.series.toUpperCase().includes(series));
  }
  if (entity !== "all") {
    filtered = filtered.filter((item) => item.entityType === entity);
  }

  if (sort === "relevance") {
    filtered.sort(
      (a, b) => (b.score ?? 0) - (a.score ?? 0) || b.createdAt.localeCompare(a.createdAt),
    );
  } else if (sort === "newest") {
    filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } else if (sort === "oldest") {
    filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } else if (sort === "title_asc") {
    filtered.sort((a, b) => a.title.localeCompare(b.title));
  } else if (sort === "title_desc") {
    filtered.sort((a, b) => b.title.localeCompare(a.title));
  }

  const limit = Math.min(120, Math.max(1, opts.limit ?? 48));
  const offset = Math.max(0, opts.offset ?? 0);

  return {
    total: filtered.length,
    limit,
    offset,
    query: q,
    sort,
    counts,
    items: filtered.slice(offset, offset + limit),
  };
}
