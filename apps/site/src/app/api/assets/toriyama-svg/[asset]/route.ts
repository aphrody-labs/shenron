// SPDX-License-Identifier: Apache-2.0
import {
  PUBLIC_ASSET_CORS,
  renderToriyamaSvgAsset,
} from "@aphrody/shenron-ui/toriyama-svg/render";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ asset: string }> };

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

export async function GET(request: Request, { params }: Context) {
  const { asset } = await params;
  const rendered = renderToriyamaSvgAsset(asset, new URL(request.url).searchParams);
  if (!rendered) {
    return Response.json(
      { error: "toriyama_svg_not_found", asset },
      { status: 404, headers: PUBLIC_ASSET_CORS },
    );
  }
  return new Response(request.method === "HEAD" ? null : rendered.svg, {
    status: 200,
    headers: {
      ...PUBLIC_ASSET_CORS,
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      ETag: `"toriyama-${rendered.id}"`,
    },
  });
}

export const HEAD = GET;
