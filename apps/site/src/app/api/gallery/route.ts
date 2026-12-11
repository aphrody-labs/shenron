// SPDX-License-Identifier: Apache-2.0
/**
 * GET /api/gallery — Public TV & Encyclopaedia Gallery API with smart/fuzzy search,
 * dynamic facets, full sorting, pagination, multi-modality filters (image, video, svg,
 * community), and full coverage of all Dragon Ball entities plus unlinked/orphan assets.
 */
import { PUBLIC_ASSET_CORS } from "@aphrody/shenron-ui/toriyama-svg/render";
import { queryPublicGallery } from "@/lib/gallery-catalog";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limitRaw = Number(searchParams.get("limit") ?? 60);
  const offsetRaw = Number(searchParams.get("offset") ?? 0);
  const pageParam = searchParams.get("page");
  const pageRaw = pageParam !== null ? Number(pageParam) : null;

  const result = await queryPublicGallery({
    q: searchParams.get("q"),
    kind: searchParams.get("kind"),
    series: searchParams.get("series"),
    entity: searchParams.get("entity"),
    linked: searchParams.get("linked"),
    bucket: searchParams.get("bucket"),
    sort: searchParams.get("sort"),
    page: pageRaw !== null && Number.isFinite(pageRaw) ? pageRaw : null,
    limit: Number.isFinite(limitRaw) ? limitRaw : 60,
    offset: Number.isFinite(offsetRaw) ? offsetRaw : 0,
  });

  return new Response(request.method === "HEAD" ? null : JSON.stringify(result), {
    status: 200,
    headers: {
      ...PUBLIC_ASSET_CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
    },
  });
}

export const HEAD = GET;
