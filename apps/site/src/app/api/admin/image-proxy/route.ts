// SPDX-License-Identifier: Apache-2.0
import { SITE_URL } from "@/lib/config";
import { isCurrentUserAdmin } from "@/lib/session";
import { MAX_ADMIN_IMAGE_BYTES, sniffAdminImage } from "@/lib/admin-image-upload";

export const dynamic = "force-dynamic";

const ALLOWED_HOSTS = new Set([
  "dragonballfr.com",
  "www.dragonballfr.com",
  "cdn.dragonballfr.com",
  "dbmedia.fun",
  "www.dbmedia.fun",
  "cdn.dbmedia.fun",
  "media.dbmedia.fun",
  "bot.dragonballfr.com",
  "api.dragonballfr.com",
]);

/**
 * Same-origin admin-only image proxy for `ImageCropDialog`.
 * Allows cropping existing CDN/asset images without browser CORS or tainted-canvas errors.
 */
export async function GET(req: Request) {
  try {
    if (!(await isCurrentUserAdmin())) {
      return Response.json({ error: "forbidden" }, { status: 403 });
    }
  } catch {
    return Response.json({ error: "auth_unavailable" }, { status: 503 });
  }

  const raw = new URL(req.url).searchParams.get("url")?.trim() ?? "";
  if (!raw) {
    return Response.json({ error: "url_required" }, { status: 400 });
  }

  let target: URL;
  try {
    target = raw.startsWith("/") ? new URL(raw, SITE_URL) : new URL(raw);
  } catch {
    return Response.json({ error: "invalid_url" }, { status: 400 });
  }

  if (
    target.protocol !== "https:" ||
    target.username ||
    target.password ||
    !ALLOWED_HOSTS.has(target.hostname.toLowerCase())
  ) {
    return Response.json({ error: "forbidden_host" }, { status: 403 });
  }

  try {
    const res = await fetch(target.href, {
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      return Response.json({ error: "upstream_error" }, { status: res.status });
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > MAX_ADMIN_IMAGE_BYTES) {
      return Response.json({ error: "invalid_size" }, { status: 413 });
    }
    const kind = sniffAdminImage(buf);
    if (!kind) {
      return Response.json({ error: "invalid_image" }, { status: 415 });
    }
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": kind.type,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return Response.json({ error: "proxy_failed" }, { status: 502 });
  }
}
