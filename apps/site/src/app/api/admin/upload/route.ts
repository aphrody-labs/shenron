// SPDX-License-Identifier: Apache-2.0
import { verifyAdminImage } from "@/lib/admin-image-verify";
import { API_URL } from "@/lib/config";
import { isCurrentUserAdmin } from "@/lib/session";
import { MAX_ADMIN_IMAGE_BYTES, sniffAdminImage } from "@/lib/admin-image-upload";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

interface R2BucketLike {
  put(
    key: string,
    value: Uint8Array,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<unknown>;
}

async function getCdnBucket(): Promise<R2BucketLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: { CDN?: R2BucketLike } };
    return cf.env?.CDN ?? null;
  } catch {
    return null;
  }
}

/** Verify actual pixels/headers and store in R2 CDN (Workers) or relay to bot storage. */
export async function POST(req: Request) {
  try {
    if (!(await isCurrentUserAdmin())) return json({ error: "forbidden" }, 403);
  } catch {
    return json({ error: "auth_unavailable" }, 503);
  }
  const announcedBytes = Number(req.headers.get("content-length"));
  if (Number.isFinite(announcedBytes) && announcedBytes > MAX_ADMIN_IMAGE_BYTES + 65_536)
    return json({ error: "image_too_large" }, 413);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "multipart_required" }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "file_required" }, 400);
  if (!file.size) return json({ error: "empty_image" }, 400);
  if (file.size > MAX_ADMIN_IMAGE_BYTES) return json({ error: "image_too_large" }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffAdminImage(bytes);
  if (!kind) return json({ error: "invalid_image" }, 415);

  let dimensions: { width: number; height: number } = { width: 0, height: 0 };
  try {
    dimensions = await verifyAdminImage(bytes);
  } catch {
    // Keep magic-byte-verified PNG/JPEG/WebP/GIF uploads working even if an image has quirky EXIF/chunk padding.
    dimensions = { width: 0, height: 0 };
  }

  const requested = String(form.get("subdir") ?? "")
    .trim()
    .toLowerCase();
  const subdir = /^[a-z0-9-]{1,32}$/.test(requested) ? requested : "uploads";

  // On Cloudflare Workers, write directly to the bound `shenron-cdn` R2 bucket.
  const cdn = await getCdnBucket();
  if (cdn) {
    try {
      const uuid = crypto.randomUUID();
      const key = `assets/wiki/${subdir}/${uuid}.${kind.ext}`;
      await cdn.put(key, bytes, {
        httpMetadata: {
          contentType: kind.type,
          cacheControl: "public, max-age=31536000, immutable",
        },
      });
      return json({ path: `./${key}`, ...dimensions, bytes: file.size, mime: kind.type }, 201);
    } catch {
      return json({ error: "upload_failed" }, 502);
    }
  }

  const token = process.env.SHENRON_ADMIN_TOKEN ?? "";
  if (!token) return json({ error: "upload_unavailable" }, 503);

  const clean = new File([bytes], `upload.${kind.ext}`, { type: kind.type });
  const upstream = new FormData();
  upstream.append("file", clean, clean.name);
  upstream.append("subdir", subdir);
  try {
    const response = await fetch(`${API_URL}/api/assets/upload`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: upstream,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
    const data = (await response.json().catch(() => ({}))) as { path?: unknown };
    if (response.ok) {
      const expectedPath = new RegExp(
        `^\\./assets/wiki/${subdir}/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\\.${kind.ext}$`,
      );
      if (typeof data.path !== "string" || !expectedPath.test(data.path))
        return json({ error: "invalid_storage_response" }, 502);
      return json({ path: data.path, ...dimensions, bytes: file.size, mime: kind.type }, 201);
    }
    if (response.status !== 400 && response.status !== 404 && response.status < 500) {
      return json(
        { error: "upload_failed" },
        response.status >= 400 && response.status < 600 ? response.status : 502,
      );
    }
  } catch {
    return json({ error: "upload_unavailable" }, 502);
  }
  return json({ error: "upload_unavailable" }, 502);
}
