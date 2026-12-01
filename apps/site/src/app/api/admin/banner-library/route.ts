/**
 * GET /api/admin/banner-library — galerie d'images utilisables comme bannières
 * (admin only). Agrège :
 *   - assets wiki uploadés (`apps/site/public/wiki/banners`)
 *   - assets officiels Toei / DB Official (`apps/bot/public/db/{toei,dbofficial}`)
 *
 * Chaque entrée expose un `value` stockable tel quel dans PageBanners
 * (URL absolue bot pour /db/*, chemin `./assets/wiki/...` pour les uploads).
 */
import { isAdminOrToken } from "@/lib/admin-guard";
import { API_URL, CDN_ORIGIN } from "@/lib/config";

export const dynamic = "force-dynamic";

const IMG_RE = /\.(png|jpe?g|webp|gif)$/i;

type Entry = {
  /** Valeur à stocker en config (URL ou chemin DB). */
  value: string;
  /** URL d'aperçu. */
  url: string;
  /** Libellé court. */
  name: string;
  /** Groupe : official | wiki. */
  group: "official" | "wiki";
};

export async function GET(req: Request) {
  if (!(await isAdminOrToken(req))) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const cdnOrigin = (CDN_ORIGIN || "https://cdn.dragonballfr.com").replace(/\/+$/, "");
  const items: Entry[] = [];
  try {
    const res = await fetch(`${cdnOrigin}/catalog/assets/index.json`, {
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(5_000),
    });
    if (res.ok) {
      const data = (await res.json()) as { entries?: Record<string, unknown> } | string[];
      const paths = Array.isArray(data)
        ? data
        : Object.keys((data as { entries?: Record<string, unknown> })?.entries ?? data ?? {});
      for (const p of paths) {
        if (!IMG_RE.test(p)) continue;
        if (p.startsWith("/assets/wiki/banners/")) {
          const name = p.slice("/assets/wiki/banners/".length);
          items.push({
            value: `.${p}`,
            url: `${cdnOrigin}${p}`,
            name,
            group: "wiki",
          });
        } else if (p.startsWith("/db/toei/") || p.startsWith("/db/dbofficial/")) {
          const name = p.slice("/db/".length);
          items.push({
            value: `${API_URL}${p}`,
            url: `${cdnOrigin}${p}`,
            name,
            group: "official",
          });
        }
      }
    }
  } catch {
    // Catalog temporarily unreachable; return empty list cleanly on Workers.
  }

  items.sort((a, b) => a.name.localeCompare(b.name));
  return Response.json({ count: items.length, items });
}
