// SPDX-License-Identifier: Apache-2.0
import {
  PUBLIC_ASSET_CORS,
  listToriyamaSvgCatalog,
} from "@aphrody/shenron-ui/toriyama-svg/render";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

export function GET() {
  return Response.json(listToriyamaSvgCatalog(), {
    headers: {
      ...PUBLIC_ASSET_CORS,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
