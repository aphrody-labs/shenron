// SPDX-License-Identifier: Apache-2.0
import publicSpec from "../../../../../../packages/api/openapi/public.json";

export const dynamic = "force-static";

const EXTRA_PATHS: Record<string, unknown> = {
  "/api/episodes": {
    get: {
      summary: "List visible Dragon Ball episodes",
      tags: ["episodes"],
      parameters: [
        { name: "series", in: "query", schema: { type: "string" } },
        { name: "limit", in: "query", schema: { type: "integer" } },
      ],
      responses: { "200": { description: "Paginated episode list" } },
    },
  },
  "/api/episodes/{id}": {
    get: {
      summary: "Get one episode with playback sources, frames, subtitles, and official metadata",
      tags: ["episodes"],
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      responses: {
        "200": { description: "Episode payload" },
        "404": { description: "Episode not found" },
      },
    },
  },
  "/api/episodes/{id}/timeline": {
    get: {
      summary: "Get on-demand frame timeline metadata or WebP frame/GIF for an episode",
      tags: ["episodes"],
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "integer" } },
        { name: "kind", in: "query", schema: { type: "string", enum: ["frame", "gif"] } },
        { name: "index", in: "query", schema: { type: "integer" } },
      ],
      responses: { "200": { description: "Timeline metadata or media asset" } },
    },
  },
  "/api/openapi.json": {
    get: {
      summary: "OpenAPI 3.1 specification for Shenron public API",
      tags: ["meta"],
      responses: { "200": { description: "OpenAPI JSON schema" } },
    },
  },
};

export function GET() {
  const paths = (publicSpec as { paths?: Record<string, unknown> }).paths;
  const merged = {
    ...publicSpec,
    paths: {
      ...paths,
      ...EXTRA_PATHS,
    },
  };
  return Response.json(merged, {
    headers: {
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
