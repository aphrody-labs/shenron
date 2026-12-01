// SPDX-License-Identifier: Apache-2.0
import { revalidatePath } from "next/cache";
import { isAdminOrToken } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

const TV_PATHS = [
  "/tv",
  "/tv/movies",
  "/tv/timeline",
  "/wiki/chronologie",
  "/wiki/sagas",
  "/wiki/manga",
  "/wiki/databooks",
  "/",
] as const;

/**
 * POST /api/admin/tv-sync — Revalidates Shenron TV (episodes, movies, timeline),
 * Wiki catalogues (sagas, manga, databooks), and home spotlight.
 * 100% Cloudflare Workers native (zero local filesystem or loopback assumptions).
 */
export async function POST(request: Request): Promise<Response> {
  if (!(await isAdminOrToken(request))) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  revalidatePath("/tv", "layout");
  revalidatePath("/tv/movies");
  revalidatePath("/tv/timeline");
  revalidatePath("/wiki/chronologie");
  revalidatePath("/wiki/sagas");
  revalidatePath("/wiki/manga");
  revalidatePath("/wiki/databooks");
  revalidatePath("/");

  return Response.json(
    {
      ok: true,
      syncedAt: new Date().toISOString(),
      revalidated: TV_PATHS,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
