// SPDX-License-Identifier: Apache-2.0
import { ASSET_BASE } from "@/lib/config";
import { hasSafeProxySegments } from "@/lib/stream-proxy";

export const dynamic = "force-dynamic";

const ALLOWED_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export async function GET(_req: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (!path || path.length === 0 || !hasSafeProxySegments(path)) {
    return new Response("Not Found", { status: 404 });
  }
  const ext = path[path.length - 1]?.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTS.has(ext)) {
    return new Response("Not Found", { status: 404 });
  }
  const cdnBase = ASSET_BASE.replace(/\/+$/, "");
  return Response.redirect(`${cdnBase}/assets/wiki/${path.join("/")}`, 307);
}
