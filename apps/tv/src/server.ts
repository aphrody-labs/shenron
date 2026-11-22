// SPDX-License-Identifier: Apache-2.0
import { getEpisode, listEpisodes, listMovies, listSeries } from "./db";
import {
  renderChronologiePage,
  renderGamesPage,
  renderMoviesPage,
  renderWatchPage,
} from "./ui";

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=30, stale-while-revalidate=120",
      ...SECURITY_HEADERS,
    },
  });
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...SECURITY_HEADERS,
    },
  });
}

export function createTvServer(port = Number(process.env.PORT ?? 8794)) {
  return Bun.serve({
    port,
    hostname: process.env.HOST ?? "0.0.0.0",
    async fetch(req) {
      const url = new URL(req.url);
      const path = url.pathname;

      if (path === "/api/health") {
        return json({ ok: true, service: "shenron-tv-bun", runtime: `bun ${Bun.version}` });
      }
      if (path === "/api/series") {
        return json({ series: await listSeries() });
      }
      if (path === "/api/episodes") {
        const series = url.searchParams.get("series") ?? "DBS_BEERUS";
        const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") ?? 60) || 60));
        return json({ series, episodes: await listEpisodes(series, limit) });
      }
      const apiEpMatch = /^\/api\/episodes\/(\d+)$/.exec(path);
      if (apiEpMatch) {
        const ep = await getEpisode(Number(apiEpMatch[1]));
        return ep ? json(ep) : json({ error: "not_found" }, 404);
      }
      if (path === "/api/movies") {
        return json({ movies: await listMovies() });
      }

      if (path === "/movies") {
        return html(renderMoviesPage(await listMovies()));
      }
      if (path === "/chronologie") {
        return html(renderChronologiePage());
      }
      if (path === "/jeux") {
        return html(renderGamesPage());
      }

      const watchMatch = /^\/watch\/(\d+)$/.exec(path);
      if (path === "/" || path === "/tv" || path === "/watch" || watchMatch) {
        const epParam = watchMatch?.[1] ?? url.searchParams.get("ep");
        const seriesParam = url.searchParams.get("series") ?? "DBS_BEERUS";
        const seriesList = await listSeries();

        let episode = epParam ? await getEpisode(Number(epParam)) : null;
        const playlist = await listEpisodes(episode?.series ?? seriesParam, 60);
        if (!episode) {
          episode = playlist[0] ?? (await getEpisode(875));
        }
        if (!episode) {
          return html("<h1>Aucun épisode disponible</h1>", 404);
        }
        return html(renderWatchPage(episode, playlist.length ? playlist : [episode], seriesList));
      }

      return html("<h1>Page introuvable</h1>", 404);
    },
  });
}

if (import.meta.main) {
  const server = createTvServer();
  console.log(`shenron-tv-bun listening on http://${server.hostname}:${server.port}`);
}
