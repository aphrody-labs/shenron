/**
 * /api/search — recherche cross-entity du wiki pour la palette ⌘K (client).
 *
 * Server-only : appelle `dbUniverse.search()` (Drizzle/PostgreSQL, schéma `bot`) côté
 * serveur → le module `db-universe` (postgres-js) ne fuit jamais dans le bundle
 * client. La palette `CommandMenu` fetch cet endpoint en debounce.
 *
 * Même moteur que la page `/wiki/search` (ILIKE + proximité trigramme pg_trgm
 * + ranking exact > préfixe > similarité) → résultats tolérants aux fautes.
 */
import { clientIp } from "@/app/api/_client-ip";
import { dbUniverse, type SearchResults } from "@/lib/db-universe";
import { createMemoryRateLimiter } from "@/lib/memory-rate-limit";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { isPathPublic } from "@aphrody/shenron-config/wiki-launch";
import { searchExternalSources, type ExternalSourceRecord } from "@/lib/external-source-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PUBLIC_CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Accept, Content-Type",
};

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: PUBLIC_CORS });
}

// Public route, no cache per query: each call costs pg_trgm over every entity
// category. The command palette debounces, so 60 per minute per IP is generous.
const searchRateLimit = createMemoryRateLimiter({
  namespace: "search-ip",
  windowMs: 60_000,
  limit: 60,
});

type GlobalSearchResults = SearchResults & { sources: ExternalSourceRecord[] };

const empty = (q: string): GlobalSearchResults => ({
  q,
  characters: [],
  planets: [],
  sagas: [],
  movies: [],
  games: [],
  episodes: [],
  techniques: [],
  races: [],
  transformations: [],
  arcs: [],
  mangaVolumes: [],
  mangaChapters: [],
  battles: [],
  locations: [],
  tournaments: [],
  voiceActors: [],
  soundtracks: [],
  powerLevels: [],
  items: [],
  dragons: [],
  databooks: [],
  novels: [],
  contributors: [],
  sources: [],
});

/**
 * Une catégorie de résultats n'est proposée que si sa route détail est
 * réellement publique. Le filtrage vit ICI, côté serveur, et non dans la
 * palette : celle-ci portait une liste en dur héritée de la bêta (4 catégories
 * sur 12), qui restait fausse dès qu'une rubrique était ouverte ou refermée
 * depuis /admin/launch. Une URL témoin par catégorie suffit — `isPathPublic`
 * résout par préfixe, exactement comme le proxy.
 */
const TEMOINS: Record<Exclude<keyof SearchResults, "q">, string> = {
  characters: "/wiki/characters/1",
  planets: "/wiki/locations",
  sagas: "/wiki/sagas/x",
  movies: "/wiki/movies/x",
  games: "/wiki/games/x",
  episodes: "/wiki/episodes/1",
  techniques: "/wiki/techniques/x",
  races: "/wiki/races/x",
  transformations: "/wiki/characters/1",
  arcs: "/wiki/arcs/x",
  mangaVolumes: "/wiki/manga/volume/1",
  mangaChapters: "/wiki/manga/1",
  battles: "/wiki/events",
  locations: "/wiki/locations",
  tournaments: "/wiki/events",
  voiceActors: "/wiki/staff",
  soundtracks: "/wiki/music",
  powerLevels: "/wiki/power-levels",
  items: "/wiki/items",
  dragons: "/wiki/dragons",
  databooks: "/wiki/databooks",
  novels: "/wiki/manga",
  contributors: "/wiki/staff",
};

function filtrerSurAcces(r: SearchResults, cfg: Parameters<typeof isPathPublic>[1]): SearchResults {
  const out = empty(r.q);
  for (const [cle, temoin] of Object.entries(TEMOINS) as Array<
    [Exclude<keyof SearchResults, "q">, string]
  >) {
    if (isPathPublic(temoin, cfg)) {
      // @ts-expect-error — clé homogène des deux côtés, TS ne relie pas la paire.
      out[cle] = r[cle];
    }
  }
  return out;
}

export async function GET(req: Request) {
  // Cap la longueur de `q` : une requête très longue multiplie inutilement le
  // coût pg_trgm (ILIKE + similarité trigramme) ; ~100 chars couvrent tout.
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return Response.json(empty(q), { headers: PUBLIC_CORS });
  // Read-only route: only a real Redis verdict limits. The shared limiter fails
  // closed when Redis is down (`backend: "unavailable"`); here that would turn a
  // Redis slowdown into a search outage, so the request is served instead.
  const decision = await searchRateLimit.consume(clientIp(req));
  if (decision.limited && decision.backend === "redis")
    return Response.json(
      { error: "rate_limited" },
      {
        status: 429,
        headers: {
          ...PUBLIC_CORS,
          "retry-after": String(decision.retryAfter),
          "cache-control": "no-store",
        },
      },
    );
  const [results, cfg, external] = await Promise.all([
    dbUniverse.search(q).catch(() => null),
    getLaunchConfig(),
    searchExternalSources({ q, limit: 8 }),
  ]);
  // A failed database search is not an empty successful search. Never cache it.
  if (results === null)
    return Response.json(
      { error: "Search unavailable" },
      { status: 503, headers: { ...PUBLIC_CORS, "cache-control": "no-store", "retry-after": "5" } },
    );
  const wiki = filtrerSurAcces(results, cfg);
  return Response.json(
    { ...wiki, sources: external.records },
    {
      headers: {
        ...PUBLIC_CORS,
        "cache-control": "public, max-age=30, stale-while-revalidate=120",
      },
    },
  );
}
