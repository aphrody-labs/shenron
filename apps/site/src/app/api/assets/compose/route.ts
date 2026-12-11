// SPDX-License-Identifier: Apache-2.0
/**
 * GET / POST /api/assets/compose — Combines linked image, video, SVG, and audio assets
 * with their Dragon Ball entity data/context to render a standalone visual card, poster,
 * or multi-asset reference sheet (`image/svg+xml`, or `format=json` manifest).
 *
 * Pass `embed=1` to inline the primary image as a base64 data URI so the downloaded SVG
 * renders 100% standalone offline with zero external network dependencies.
 */
import {
  renderContextCardSvg,
  type AssetContextBundle,
  type LinkedAsset,
} from "@aphrody/shenron-ui/toriyama-svg/compose";
import {
  PUBLIC_ASSET_CORS,
  resolveApprovedMediaUrl,
} from "@aphrody/shenron-ui/toriyama-svg/render";
import { fetchImageAsDataUri, resolveAssetContextBundle } from "@/lib/asset-context-resolver";
import { ASSET_ORIGIN, CDN_ORIGIN, SITE_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

const MAX_COMPOSE_JSON_BYTES = 32_768;
const SVG_SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'",
  "X-Content-Type-Options": "nosniff",
};
const ALLOWED_COMPOSE_HOSTS = new Set(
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

function sanitizeMediaInput(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  return (
    resolveApprovedMediaUrl(raw, {
      siteOrigin: SITE_URL,
      cdnOrigin: CDN_ORIGIN,
      allowedHosts: ALLOWED_COMPOSE_HOSTS,
    }) ?? undefined
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

interface ComposeBody {
  type?: string;
  id?: string;
  slug?: string;
  q?: string;
  src?: string;
  chapter?: string | number;
  page?: string | number;
  title?: string;
  subtitle?: string;
  description?: string;
  image?: string;
  video?: string;
  audio?: string;
  svg?: string;
  stars?: number;
  theme?: "nuit" | "jour";
  layout?: "card" | "poster" | "sheet";
  embed?: boolean | string;
  format?: "svg" | "json";
}

function buildCustomBundle(input: ComposeBody): AssetContextBundle {
  const title = input.title?.trim() || "Dragon Ball Asset";
  const ctx = {
    entityType: "image" as const,
    entityId: "custom",
    title,
    subtitle: input.subtitle ?? null,
    webUrl: SITE_URL,
    apiUrl: `${SITE_URL}/api/assets/compose`,
  };
  const all: LinkedAsset[] = [];
  if (input.image) {
    all.push({
      id: "custom-image",
      kind: "image",
      role: "primary",
      label: title,
      url: input.image,
      mimeType: "image/webp",
      source: "custom",
      context: ctx,
    });
  }
  if (input.video) {
    all.push({
      id: "custom-video",
      kind: "video",
      role: "stream",
      label: "Linked video",
      url: input.video,
      mimeType: "video/mp4",
      source: "custom",
      context: ctx,
    });
  }
  if (input.audio) {
    all.push({
      id: "custom-audio",
      kind: "audio",
      role: "track",
      label: "Linked audio",
      url: input.audio,
      mimeType: "audio/mpeg",
      source: "custom",
      context: ctx,
    });
  }
  const svgAsset = input.svg || "dragon-ball";
  all.push({
    id: `custom-svg-${svgAsset}`,
    kind: "svg",
    role: "emblem",
    label: `Toriyama SVG (${svgAsset})`,
    url: `${SITE_URL}/api/assets/toriyama-svg/${encodeURIComponent(svgAsset)}`,
    mimeType: "image/svg+xml",
    source: "toriyama-svg",
    context: ctx,
  });

  const byKind = {
    image: all.filter((a) => a.kind === "image"),
    video: all.filter((a) => a.kind === "video"),
    svg: all.filter((a) => a.kind === "svg"),
    audio: all.filter((a) => a.kind === "audio"),
  };

  return {
    entity: {
      type: "image",
      id: "custom",
      slug: null,
      title,
      titleJa: null,
      subtitle: input.subtitle ?? null,
      description: input.description ?? null,
      series: "Dragon Ball",
      saga: null,
      canon: null,
      tags: [],
      facts: [],
      webUrl: SITE_URL,
      apiUrl: `${SITE_URL}/api/assets/compose`,
    },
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
    render: {
      cardSvg: `${SITE_URL}/api/assets/compose?layout=card`,
      posterSvg: `${SITE_URL}/api/assets/compose?layout=poster`,
      sheetSvg: `${SITE_URL}/api/assets/compose?layout=sheet`,
      embedCardSvg: `${SITE_URL}/api/assets/compose?layout=card&embed=1`,
    },
  };
}

async function handleCompose(request: Request, rawInput: ComposeBody): Promise<Response> {
  const input: ComposeBody = {
    ...rawInput,
    title: rawInput.title?.trim().slice(0, 120) || undefined,
    subtitle: rawInput.subtitle?.trim().slice(0, 160) || undefined,
    description: rawInput.description?.trim().slice(0, 600) || undefined,
    image: sanitizeMediaInput(rawInput.image),
    video: sanitizeMediaInput(rawInput.video),
    audio: sanitizeMediaInput(rawInput.audio),
  };
  let bundle = await resolveAssetContextBundle({
    type: input.type ?? null,
    id: input.id ?? null,
    slug: input.slug ?? null,
    q: input.q ?? null,
    src: input.src ?? null,
    chapter: input.chapter !== undefined ? String(input.chapter) : null,
    page: input.page !== undefined ? String(input.page) : null,
  });

  if (!bundle && (input.title || input.image || input.video || input.audio || input.svg)) {
    bundle = buildCustomBundle(input);
  }

  if (!bundle) {
    return Response.json(
      {
        error: "compose_source_not_found",
        usage:
          "Pass ?type=character&slug=son-goku&layout=card&theme=nuit&embed=1 OR POST JSON with { type, slug, image, video, svg, audio, title, layout, theme, embed }",
      },
      { status: 404, headers: PUBLIC_ASSET_CORS },
    );
  }

  // Merge optional extra assets supplied by caller onto resolved bundle
  if (input.title) bundle.entity.title = input.title;
  if (input.subtitle) bundle.entity.subtitle = input.subtitle;
  if (input.description) bundle.entity.description = input.description;

  const extraAssets: LinkedAsset[] = [];
  const baseCtx = {
    entityType: bundle.entity.type,
    entityId: bundle.entity.id,
    title: bundle.entity.title,
    webUrl: bundle.entity.webUrl,
    apiUrl: bundle.entity.apiUrl,
  };
  if (input.image && !bundle.assets.byKind.image.some((a) => a.url === input.image)) {
    extraAssets.push({
      id: "caller-image",
      kind: "image",
      role: "override",
      label: "Caller image",
      url: input.image,
      mimeType: "image/webp",
      source: "caller",
      context: baseCtx,
    });
  }
  if (input.video && !bundle.assets.byKind.video.some((a) => a.url === input.video)) {
    extraAssets.push({
      id: "caller-video",
      kind: "video",
      role: "linked",
      label: "Caller video",
      url: input.video,
      mimeType: "video/mp4",
      source: "caller",
      context: baseCtx,
    });
  }
  if (input.audio && !bundle.assets.byKind.audio.some((a) => a.url === input.audio)) {
    extraAssets.push({
      id: "caller-audio",
      kind: "audio",
      role: "linked",
      label: "Caller audio",
      url: input.audio,
      mimeType: "audio/mpeg",
      source: "caller",
      context: baseCtx,
    });
  }
  for (const extra of extraAssets) {
    if (extra.kind === "image") {
      bundle.assets.byKind.image.unshift(extra);
    } else {
      bundle.assets.byKind[extra.kind].push(extra);
    }
    bundle.assets.all.push(extra);
  }
  bundle.assets.counts = {
    image: bundle.assets.byKind.image.length,
    video: bundle.assets.byKind.video.length,
    svg: bundle.assets.byKind.svg.length,
    audio: bundle.assets.byKind.audio.length,
    total: bundle.assets.all.length,
  };

  if (input.format === "json") {
    return Response.json(bundle, {
      status: 200,
      headers: {
        ...PUBLIC_ASSET_CORS,
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      },
    });
  }

  const shouldEmbed = input.embed === true || input.embed === "1" || input.embed === "true";
  const primaryImageUrl = bundle.assets.byKind.image[0]?.url;
  const embeddedImageDataUri =
    shouldEmbed && primaryImageUrl ? await fetchImageAsDataUri(primaryImageUrl) : null;

  const svg = renderContextCardSvg(bundle, {
    theme: input.theme === "jour" ? "jour" : "nuit",
    layout: input.layout === "poster" || input.layout === "sheet" ? input.layout : "card",
    badgeAsset: input.svg || "dragon-ball",
    badgeStars: input.stars,
    embeddedImageDataUri,
  });

  return new Response(request.method === "HEAD" ? null : svg, {
    status: 200,
    headers: {
      ...PUBLIC_ASSET_CORS,
      ...SVG_SECURITY_HEADERS,
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600, stale-while-revalidate=3600",
    },
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const starsRaw = searchParams.get("stars");
  const stars = starsRaw ? Number.parseInt(starsRaw, 10) : undefined;
  return handleCompose(request, {
    type: searchParams.get("type") ?? undefined,
    id: searchParams.get("id") ?? undefined,
    slug: searchParams.get("slug") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    src: searchParams.get("src") ?? undefined,
    chapter: searchParams.get("chapter") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    title: searchParams.get("title") ?? undefined,
    subtitle: searchParams.get("subtitle") ?? undefined,
    description: searchParams.get("description") ?? undefined,
    image: searchParams.get("image") ?? undefined,
    video: searchParams.get("video") ?? undefined,
    audio: searchParams.get("audio") ?? undefined,
    svg: searchParams.get("svg") ?? undefined,
    stars: Number.isFinite(stars) ? stars : undefined,
    theme: searchParams.get("theme") === "jour" ? "jour" : "nuit",
    layout:
      searchParams.get("layout") === "poster" || searchParams.get("layout") === "sheet"
        ? (searchParams.get("layout") as "poster" | "sheet")
        : "card",
    embed: searchParams.get("embed") ?? undefined,
    format: searchParams.get("format") === "json" ? "json" : "svg",
  });
}

export async function POST(request: Request) {
  const len = Number(request.headers.get("content-length"));
  if (Number.isFinite(len) && len > MAX_COMPOSE_JSON_BYTES) {
    return Response.json(
      { error: "payload_too_large" },
      { status: 413, headers: PUBLIC_ASSET_CORS },
    );
  }
  let body: ComposeBody;
  try {
    const raw = await request.text();
    if (raw.length > MAX_COMPOSE_JSON_BYTES) {
      return Response.json(
        { error: "payload_too_large" },
        { status: 413, headers: PUBLIC_ASSET_CORS },
      );
    }
    body = JSON.parse(raw) as ComposeBody;
  } catch {
    return Response.json(
      { error: "invalid_json_body" },
      { status: 400, headers: PUBLIC_ASSET_CORS },
    );
  }
  return handleCompose(request, body);
}

export const HEAD = GET;
