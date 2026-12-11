// SPDX-License-Identifier: Apache-2.0
import {
  PUBLIC_ASSET_CORS,
  parseCropBox,
  renderCroppedPanelSvg,
  resolveApprovedMediaUrl,
} from "@aphrody/shenron-ui/toriyama-svg/render";
import { ASSET_ORIGIN, CDN_ORIGIN, SITE_URL } from "@/lib/config";
import { plancheApi } from "@/lib/manga-api";

export const dynamic = "force-dynamic";

const ALLOWED_HOSTS = new Set(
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

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = url.searchParams;
  const box = parseCropBox(params);
  if (!box) {
    return Response.json(
      { error: "invalid_crop_box" },
      { status: 400, headers: PUBLIC_ASSET_CORS },
    );
  }

  const resolveOpts = { siteOrigin: SITE_URL, cdnOrigin: CDN_ORIGIN, allowedHosts: ALLOWED_HOSTS };
  let sourceUrl: string | null = null;
  let sourceMeta: Record<string, unknown> = {};

  const chapterRaw = params.get("chapter");
  const pageRaw = params.get("page");
  if (chapterRaw && pageRaw) {
    const chapterId = Number(chapterRaw);
    const pageNum = Number(pageRaw);
    if (
      !Number.isSafeInteger(chapterId) ||
      chapterId <= 0 ||
      !Number.isSafeInteger(pageNum) ||
      pageNum <= 0
    ) {
      return Response.json(
        { error: "invalid_manga_reference" },
        { status: 400, headers: PUBLIC_ASSET_CORS },
      );
    }
    const planche = await plancheApi(chapterId, pageNum);
    if (!planche?.image) {
      return Response.json(
        { error: "manga_page_not_found", chapter: chapterId, page: pageNum },
        { status: 404, headers: PUBLIC_ASSET_CORS },
      );
    }
    sourceUrl = resolveApprovedMediaUrl(planche.image, resolveOpts) ?? planche.image;
    sourceMeta = { kind: "manga", chapter: chapterId, page: pageNum };
  } else {
    sourceUrl = resolveApprovedMediaUrl(params.get("src"), resolveOpts);
    if (!sourceUrl) {
      return Response.json(
        { error: "invalid_or_missing_source" },
        { status: 400, headers: PUBLIC_ASSET_CORS },
      );
    }
    sourceMeta = { kind: "cdn" };
  }

  if ((params.get("format") ?? "svg").toLowerCase() === "json") {
    const svgUrl = new URL(url.toString());
    svgUrl.searchParams.set("format", "svg");
    return Response.json(
      { sourceUrl, source: sourceMeta, crop: box, svgUrl: svgUrl.toString() },
      {
        headers: {
          ...PUBLIC_ASSET_CORS,
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        },
      },
    );
  }

  const svg = renderCroppedPanelSvg(sourceUrl, box);
  return new Response(request.method === "HEAD" ? null : svg, {
    status: 200,
    headers: {
      ...PUBLIC_ASSET_CORS,
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}

export const HEAD = GET;
