// SPDX-License-Identifier: Apache-2.0
/**
 * GET /api/assets/context — Resolves any Dragon Ball entity (character, episode, manga,
 * databook, saga, soundtrack, free-text `q`, or reverse image `src` URL) into its full
 * structured data + all linked image, video, SVG, and audio assets with provenance & render links.
 */
import { PUBLIC_ASSET_CORS } from "@aphrody/shenron-ui/toriyama-svg/render";
import { resolveAssetContextBundle } from "@/lib/asset-context-resolver";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_ASSET_CORS });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const id = searchParams.get("id");
  const slug = searchParams.get("slug");
  const q = searchParams.get("q");
  const src = searchParams.get("src");
  const chapter = searchParams.get("chapter");
  const page = searchParams.get("page");

  if (!type && !id && !slug && !q && !src && !(chapter && page)) {
    return Response.json(
      {
        error: "missing_query",
        usage:
          "Pass ?type=character&slug=son-goku | ?type=episode&id=1 | ?type=manga&id=1 | ?type=databook&id=1 | ?type=soundtrack&slug=... | ?q=goku | ?src=https://cdn.dragonballfr.com/...",
      },
      { status: 400, headers: PUBLIC_ASSET_CORS },
    );
  }

  const bundle = await resolveAssetContextBundle({ type, id, slug, q, src, chapter, page });
  if (!bundle) {
    return Response.json(
      { error: "asset_context_not_found" },
      { status: 404, headers: PUBLIC_ASSET_CORS },
    );
  }

  return new Response(request.method === "HEAD" ? null : JSON.stringify(bundle), {
    status: 200,
    headers: {
      ...PUBLIC_ASSET_CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
    },
  });
}

export const HEAD = GET;
