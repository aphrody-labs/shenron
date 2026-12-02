// SPDX-License-Identifier: Apache-2.0
/** GET /api/releases/latest: public manifest of the latest release (`@/lib/releases`). */
import { SITE_URL } from "@/lib/config";
import { assetUrl, latestRelease } from "@/lib/releases";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const manifest = await latestRelease();
  if (!manifest) return Response.json({ error: "No release published." }, { status: 404 });
  const origin = SITE_URL;
  return Response.json(
    {
      ...manifest,
      assets: manifest.assets.map((a) => {
        const href = assetUrl(a.name);
        return Object.assign({}, a, { url: href.startsWith("http") ? href : origin + href });
      }),
    },
    { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" } },
  );
}
