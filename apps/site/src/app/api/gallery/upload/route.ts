// SPDX-License-Identifier: Apache-2.0
/**
 * POST /api/gallery/upload — Public community image upload for the TV Gallery.
 * Validates magic bytes (`sniffAdminImage`), verifies actual image dimensions (`verifyAdminImage`),
 * enforces strict size cap, sanitizes metadata, and stores directly in R2 `CDN` under
 * `assets/gallery/public/<uuid>.<ext>` with `customMetadata` so the asset is immediately
 * searchable, downloadable, and context-linked in `/tv/gallery`.
 */
import { PUBLIC_ASSET_CORS } from "@aphrody/shenron-ui/toriyama-svg/render";
import { MAX_ADMIN_IMAGE_BYTES, sniffAdminImage } from "@/lib/admin-image-upload";
import { verifyAdminImage } from "@/lib/admin-image-verify";
import { CDN_ORIGIN, SITE_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

const ALLOWED_SERIES = new Set(["DB", "DBZ", "DBGT", "DBKAI", "DBS", "DB_DAIMA"]);

interface R2BucketLike {
  put(
    key: string,
    value: Uint8Array,
    options?: {
      httpMetadata?: { contentType?: string; cacheControl?: string };
      customMetadata?: Record<string, string>;
    },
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

function cleanText(raw: FormDataEntryValue | null, maxLen: number): string {
  return String(raw ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: { ...PUBLIC_ASSET_CORS, "Access-Control-Allow-Methods": "POST, OPTIONS" },
  });
}

export async function POST(request: Request): Promise<Response> {
  const announcedBytes = Number(request.headers.get("content-length"));
  if (Number.isFinite(announcedBytes) && announcedBytes > MAX_ADMIN_IMAGE_BYTES + 65_536) {
    return Response.json({ error: "image_too_large" }, { status: 413, headers: PUBLIC_ASSET_CORS });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json(
      { error: "multipart_required" },
      { status: 400, headers: PUBLIC_ASSET_CORS },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "file_required" }, { status: 400, headers: PUBLIC_ASSET_CORS });
  }
  if (file.size > MAX_ADMIN_IMAGE_BYTES) {
    return Response.json({ error: "image_too_large" }, { status: 413, headers: PUBLIC_ASSET_CORS });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_ADMIN_IMAGE_BYTES) {
    return Response.json({ error: "image_too_large" }, { status: 413, headers: PUBLIC_ASSET_CORS });
  }
  const kind = sniffAdminImage(bytes);
  if (!kind) {
    return Response.json(
      { error: "unsupported_image_format" },
      { status: 415, headers: PUBLIC_ASSET_CORS },
    );
  }

  let dimensions: { width: number; height: number };
  try {
    dimensions = await verifyAdminImage(bytes);
  } catch {
    return Response.json({ error: "corrupt_image" }, { status: 415, headers: PUBLIC_ASSET_CORS });
  }

  const title =
    cleanText(form.get("title"), 80) || cleanText(file.name.replace(/\.[^.]+$/, ""), 80) || "Image";
  const rawSeries = cleanText(form.get("series"), 16).toUpperCase();
  const series = ALLOWED_SERIES.has(rawSeries) ? rawSeries : "DBZ";
  const author = cleanText(form.get("author"), 40) || "Communauté DBFR";
  const tags = cleanText(form.get("tags"), 120);

  const bucket = await getCdnBucket();
  if (!bucket) {
    return Response.json(
      { error: "storage_unavailable" },
      { status: 503, headers: PUBLIC_ASSET_CORS },
    );
  }

  const uuid = crypto.randomUUID();
  const key = `assets/gallery/public/${uuid}.${kind.ext}`;
  try {
    await bucket.put(key, bytes, {
      httpMetadata: {
        contentType: kind.type,
        cacheControl: "public, max-age=31536000, immutable",
      },
      customMetadata: {
        title,
        series,
        author,
        tags,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch {
    return Response.json({ error: "upload_failed" }, { status: 502, headers: PUBLIC_ASSET_CORS });
  }

  const url = `${CDN_ORIGIN}/${key}`;
  return Response.json(
    {
      ok: true,
      id: `community-${uuid}.${kind.ext}`,
      key,
      url,
      title,
      series,
      author,
      ...dimensions,
      bytes: file.size,
      mime: kind.type,
      contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(url)}`,
      composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}&layout=card&embed=1`,
    },
    { status: 201, headers: PUBLIC_ASSET_CORS },
  );
}
