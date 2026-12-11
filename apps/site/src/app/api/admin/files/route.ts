// SPDX-License-Identifier: Apache-2.0
/**
 * Admin R2 File Server & Media Manager API (`/api/admin/files`).
 * - GET: lists objects directly from the bound Cloudflare R2 `CDN` bucket (falling back to
 *   the CDN catalog projection when running locally without an R2 binding), enriched with
 *   `/api/assets/context`, `/api/assets/crop`, and `/api/assets/compose` links.
 * - DELETE: safely deletes an uploaded R2 object under `assets/wiki/` or `assets/gallery/`.
 */
import { CDN_ORIGIN, SITE_URL } from "@/lib/config";
import { readAdminMediaLibrary } from "@/lib/admin-media-library";
import { isCurrentUserAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

interface R2ListedObject {
  key: string;
  size: number;
  etag?: string;
  uploaded?: Date | string;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
}

interface R2BucketLike {
  list(options?: {
    prefix?: string;
    delimiter?: string;
    cursor?: string;
    limit?: number;
  }): Promise<{
    objects: R2ListedObject[];
    delimitedPrefixes?: string[];
    truncated?: boolean;
    cursor?: string;
  }>;
  delete(key: string): Promise<void>;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function getCdnBucket(): Promise<R2BucketLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: { CDN?: R2BucketLike } };
    return cf.env?.CDN ?? null;
  } catch {
    return null;
  }
}

function guessMimeFromKey(key: string, fallback?: string): string {
  if (fallback) return fallback;
  const lower = key.toLowerCase();
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".avif")) return "image/avif";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".m3u8")) return "application/vnd.apple.mpegurl";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".ogg") || lower.endsWith(".opus")) return "audio/ogg";
  if (lower.endsWith(".json")) return "application/json";
  return "application/octet-stream";
}

function classifyKind(mime: string): "image" | "video" | "audio" | "svg" | "other" {
  if (mime === "image/svg+xml") return "svg";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/") || mime === "application/vnd.apple.mpegurl") return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "other";
}

export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await isCurrentUserAdmin())) return json({ error: "forbidden" }, 403);
  } catch {
    return json({ error: "auth_unavailable" }, 503);
  }

  const { searchParams } = new URL(request.url);
  const rawPrefix = (searchParams.get("prefix") ?? "assets/").replace(/^\/+/, "");
  const prefix = /^[a-z0-9/_-]{0,160}$/i.test(rawPrefix) ? rawPrefix : "assets/";
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const kindFilter = (searchParams.get("kind") ?? "all").toLowerCase();
  const cursor = searchParams.get("cursor") ?? undefined;
  const limit = Math.min(200, Math.max(10, Number(searchParams.get("limit") ?? 100) || 100));

  const bucket = await getCdnBucket();
  if (bucket) {
    try {
      const listed = await bucket.list({ prefix, delimiter: "/", cursor, limit });
      let files = listed.objects.map((obj) => {
        const mime = guessMimeFromKey(obj.key, obj.httpMetadata?.contentType);
        const kind = classifyKind(mime);
        const url = `${CDN_ORIGIN}/${obj.key.split("/").map(encodeURIComponent).join("/")}`;
        const name = obj.key.split("/").at(-1) ?? obj.key;
        const deletable =
          obj.key.startsWith("assets/wiki/") || obj.key.startsWith("assets/gallery/");
        return {
          key: obj.key,
          path: `/${obj.key}`,
          name,
          url,
          mime,
          kind,
          bytes: obj.size,
          etag: obj.etag ?? null,
          uploadedAt: obj.uploaded ? new Date(obj.uploaded).toISOString() : null,
          customMetadata: obj.customMetadata ?? null,
          deletable,
          contextUrl: `${SITE_URL}/api/assets/context?src=${encodeURIComponent(url)}`,
          composeUrl: `${SITE_URL}/api/assets/compose?src=${encodeURIComponent(url)}&layout=card&embed=1`,
          cropUrl:
            kind === "image"
              ? `${SITE_URL}/api/assets/crop?src=${encodeURIComponent(url)}&x=0&y=0&w=1&h=1`
              : undefined,
        };
      });

      if (kindFilter !== "all") {
        files = files.filter((f) => f.kind === kindFilter);
      }
      if (q) {
        files = files.filter(
          (f) =>
            f.name.toLowerCase().includes(q) ||
            f.key.toLowerCase().includes(q) ||
            f.mime.toLowerCase().includes(q),
        );
      }

      const folders = (listed.delimitedPrefixes ?? []).map((p) => ({
        prefix: p,
        path: `/${p}`,
        name: p.replace(/\/+$/, "").split("/").at(-1) ?? p,
      }));

      return json({
        backend: "r2-live",
        prefix,
        folders,
        files,
        truncated: Boolean(listed.truncated),
        cursor: listed.cursor ?? null,
      });
    } catch (err) {
      console.error("[admin/files] R2 list failed:", err);
    }
  }

  // Fallback to integrity-checked CDN catalog projection
  try {
    const dir = `/${prefix.replace(/^\/+/, "").replace(/\/?$/, "/")}`;
    const sp = new URLSearchParams({
      path: dir,
      kind: kindFilter,
      q,
      sort: searchParams.get("sort") ?? "name",
    });
    const catalog = await readAdminMediaLibrary(sp);
    return json({
      backend: "cdn-catalog",
      prefix,
      folders: catalog.folders.map((f) => ({
        prefix: f.path.replace(/^\/+/, ""),
        path: f.path,
        name: f.name,
      })),
      files: catalog.files.map((f) => ({
        key: f.path.replace(/^\/+/, ""),
        path: f.path,
        name: f.name,
        url: f.url,
        mime: f.mime,
        kind: f.kind,
        bytes: f.bytes,
        etag: f.sha256,
        uploadedAt: null,
        customMetadata: null,
        deletable: false,
        contextUrl: f.contextUrl,
        composeUrl: f.composeUrl,
        cropUrl: f.cropUrl,
      })),
      truncated: catalog.page < catalog.totalPages,
      cursor: null,
    });
  } catch {
    return json({ error: "file_server_unavailable" }, 503);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    if (!(await isCurrentUserAdmin())) return json({ error: "forbidden" }, 403);
  } catch {
    return json({ error: "auth_unavailable" }, 503);
  }

  const key = (new URL(request.url).searchParams.get("key") ?? "").replace(/^\/+/, "");
  if (
    !key ||
    key.includes("..") ||
    (!key.startsWith("assets/wiki/") && !key.startsWith("assets/gallery/"))
  ) {
    return json({ error: "delete_forbidden_for_prefix" }, 400);
  }

  const bucket = await getCdnBucket();
  if (!bucket) return json({ error: "r2_binding_unavailable" }, 503);

  try {
    await bucket.delete(key);
    return json({ ok: true, deleted: key });
  } catch {
    return json({ error: "delete_failed" }, 502);
  }
}
