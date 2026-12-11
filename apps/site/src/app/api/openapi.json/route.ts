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
  "/api/health": {
    get: {
      summary: "Site liveness probe",
      tags: ["meta"],
      responses: { "200": { description: "Service health payload" } },
    },
  },
  "/api/health/ready": {
    get: {
      summary: "Site readiness probe (API, PostgreSQL, RAG)",
      tags: ["meta"],
      responses: {
        "200": { description: "All dependencies ready" },
        "503": { description: "One or more dependencies degraded" },
      },
    },
  },
  "/api/movies": {
    get: {
      summary: "List Dragon Ball movies, TV specials and OVAs",
      tags: ["movies"],
      responses: { "200": { description: "Movie catalogue" } },
    },
  },
  "/api/movies/{id}": {
    get: {
      summary: "Get one Dragon Ball movie by id or slug",
      tags: ["movies"],
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      responses: {
        "200": { description: "Movie detail" },
        "404": { description: "Movie not found" },
      },
    },
  },
  "/api/manga": {
    get: {
      summary: "List Dragon Ball manga volumes and chapters",
      tags: ["manga"],
      responses: { "200": { description: "Manga catalogue" } },
    },
  },
  "/api/manga/search": {
    get: {
      summary: "Search Dragon Ball manga chapters and pages",
      tags: ["manga"],
      parameters: [{ name: "q", in: "query", required: true, schema: { type: "string" } }],
      responses: { "200": { description: "Matching manga entries" } },
    },
  },
  "/api/databooks": {
    get: {
      summary: "List official Dragon Ball databooks",
      tags: ["databooks"],
      responses: { "200": { description: "Databook catalogue" } },
    },
  },
  "/api/canon": {
    get: {
      summary: "Check Dragon Ball canon status against the Shenron doctrine",
      tags: ["canon"],
      parameters: [{ name: "q", in: "query", schema: { type: "string" } }],
      responses: { "200": { description: "Canon verdict and references" } },
    },
  },
  "/api/search": {
    get: {
      summary: "Unified site-wide search across wiki, episodes, movies, manga and databooks",
      tags: ["search"],
      parameters: [{ name: "q", in: "query", required: true, schema: { type: "string" } }],
      responses: { "200": { description: "Unified search results" } },
    },
  },
  "/api/timeline": {
    get: {
      summary: "Chronological Dragon Ball timeline events",
      tags: ["timeline"],
      responses: { "200": { description: "Timeline entries" } },
    },
  },
  "/api/crunchyroll/series": {
    get: {
      summary: "Official Crunchyroll series watch-offer coverage",
      tags: ["crunchyroll"],
      responses: { "200": { description: "Series coverage list" } },
    },
  },
  "/api/crunchyroll/resolve": {
    get: {
      summary:
        "Resolve an official Crunchyroll watch link by episode, series+number, or crunchyroll id",
      tags: ["crunchyroll"],
      parameters: [
        { name: "episode", in: "query", schema: { type: "integer" } },
        { name: "series", in: "query", schema: { type: "string" } },
        { name: "number", in: "query", schema: { type: "integer" } },
        { name: "crunchyroll", in: "query", schema: { type: "string" } },
      ],
      responses: {
        "200": { description: "Resolved Crunchyroll offer" },
        "400": { description: "Missing or invalid query parameters" },
        "404": { description: "No Crunchyroll offer found" },
      },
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
    servers: [
      { url: "https://dragonballfr.com", description: "Public site & edge API" },
      { url: "https://api.dragonballfr.com", description: "Native Rust API & MCP" },
    ],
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
