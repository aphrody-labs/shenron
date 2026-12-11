// SPDX-License-Identifier: Apache-2.0
/**
 * GET /api/gallery — Public TV & Encyclopaedia Gallery API with smart/fuzzy search,
 * full sorting, multi-modality filters (image, video, svg, community), and context-linked
 * download/compose URLs.
 */
import { PUBLIC_ASSET_CORS } from "@aphrody/shenron-ui/toriyama-svg/render";
import { queryPublicGallery } from "@/lib/gallery-catalog";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limitRaw = Number(searchParams.get("limit") ?? 48);
  const offsetRaw = Number(searchParams.get("offset") ?? 0);

  const result = await queryPublicGallery({
    q: searchParams.get("q"),
    kind: searchParams.get("kind"),
    series: searchParams.get("series"),
    entity: searchParams.get("entity"),
    sort: searchParams.get("sort"),
    limit: Number.isFinite(limitRaw) ? limitRaw : 48,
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
