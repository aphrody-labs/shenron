// SPDX-License-Identifier: Apache-2.0
/**
 * GET /api/catalog/db — Public read-only Dragon Ball database catalog (all 25 visible
 * tables, live counts, and canonical public REST/CDN/MCP/Gallery endpoints).
 */
import { PUBLIC_ASSET_CORS } from "@aphrody/shenron-ui/toriyama-svg/render";
import { getPublicDbCatalog } from "@/lib/public-db-catalog";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

export async function GET(request: Request) {
  const payload = await getPublicDbCatalog();
  const status = payload.available ? 200 : 503;
  return new Response(request.method === "HEAD" ? null : JSON.stringify(payload), {
    status,
    headers: {
      ...PUBLIC_ASSET_CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": payload.available
        ? "public, max-age=120, stale-while-revalidate=600"
        : "no-store",
    },
  });
}

export const HEAD = GET;
