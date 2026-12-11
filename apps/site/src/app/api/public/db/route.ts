// SPDX-License-Identifier: Apache-2.0
/**
 * GET /api/public/db — Public read-only Dragon Ball database catalog.
 * Exposes live visible counts and public REST/Catalog/CDN/MCP links for every
 * table tracked by `dbUniverse.counts()`.
 */
import { getPublicDbCatalog } from "@/lib/public-db-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PUBLIC_DB_CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "Access-Control-Max-Age": "86400",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_DB_CORS });
}

export async function GET(request: Request) {
  const payload = await getPublicDbCatalog();
  const status = payload.available ? 200 : 503;

  return new Response(request.method === "HEAD" ? null : JSON.stringify(payload), {
    status,
    headers: {
      ...PUBLIC_DB_CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": payload.available
        ? "public, max-age=120, stale-while-revalidate=600"
        : "no-store",
    },
  });
}

export const HEAD = GET;
