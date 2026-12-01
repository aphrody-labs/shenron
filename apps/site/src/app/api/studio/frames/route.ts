// SPDX-License-Identifier: Apache-2.0
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawEpisode = (searchParams.get("episode") ?? "1").trim();
  const seconds = Math.max(0, Number(searchParams.get("seconds") ?? "0") || 0);
  const baseUrl = (env.SHENRON_API_URL?.trim() || "https://api.dragonballfr.com").replace(
    /\/+$/,
    "",
  );

  try {
    const enrichRes = await fetch(
      `${baseUrl}/api/v1/tv/enrichment/${encodeURIComponent(rawEpisode)}`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" },
    );
    if (enrichRes.ok) {
      const payload = (await enrichRes.json()) as {
        episodeId?: number;
        image?: string | null;
        frames?: Array<{ url: string; timecodeSec?: number | null }>;
      };
      const frames = payload.frames ?? [];
      const best =
        frames.length > 0
          ? frames.reduce((closest, candidate) => {
              const cDiff = Math.abs((candidate.timecodeSec ?? 0) - seconds);
              const bDiff = Math.abs((closest.timecodeSec ?? 0) - seconds);
              return cDiff < bDiff ? candidate : closest;
            })
          : null;
      const targetUrl = best?.url ?? payload.image;
      if (targetUrl && /^https?:\/\//i.test(targetUrl)) {
        return Response.redirect(targetUrl, 307);
      }
    }
  } catch {
    // Fall through to SVG episode card
  }

  return Response.redirect(
    new URL(
      `/api/v1/media/card?kind=episode&id=${encodeURIComponent(rawEpisode)}&format=svg`,
      request.url,
    ),
    307,
  );
}
