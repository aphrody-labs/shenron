// SPDX-License-Identifier: Apache-2.0
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

interface R2ObjectBodyLike {
  body: ReadableStream<Uint8Array> | null;
  httpMetadata?: { contentType?: string };
}

interface R2BucketReadLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
}

async function getFromR2(key: string): Promise<R2ObjectBodyLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: { CDN?: R2BucketReadLike } };
    return (await cf.env?.CDN?.get(key)) ?? null;
  } catch {
    return null;
  }
}

function resolveUploadRoot(): string {
  const explicit = process.env.SHENRON_WIKI_UPLOADS_DIR?.trim();
  if (explicit) return explicit;
  const home = process.env.SHENRON_HOME?.trim() || "/var/lib/shenron";
  if (process.platform === "linux") return join(home, "data", "wiki-uploads");
  return resolve(process.cwd(), "data", "wiki-uploads");
}

export async function GET(_req: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (
    !path ||
    path.length === 0 ||
    path.some(
      (seg) => !seg || seg === "." || seg === ".." || seg.includes("\\") || seg.includes("\0"),
    )
  ) {
    return new Response("Not Found", { status: 404 });
  }
  const ext = path[path.length - 1]?.split(".").pop()?.toLowerCase() ?? "";
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    return new Response("Not Found", { status: 404 });
  }

  const r2Obj = await getFromR2(`assets/wiki/${path.join("/")}`);
  if (r2Obj?.body) {
    return new Response(r2Obj.body, {
      status: 200,
      headers: {
        "Content-Type": r2Obj.httpMetadata?.contentType || contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  const root = resolve(resolveUploadRoot());
  const target = resolve(root, ...path);
  if (!target.startsWith(root)) {
    return new Response("Not Found", { status: 404 });
  }
  try {
    const data = await readFile(target);
    return new Response(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
