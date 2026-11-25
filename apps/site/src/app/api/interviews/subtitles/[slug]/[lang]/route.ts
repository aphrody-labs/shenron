// SPDX-License-Identifier: Apache-2.0
import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";

const MEDIA_DIR =
  process.env.SHENRON_INTERVIEWS_MEDIA_DIR || "/var/lib/shenron/data/interviews-media";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string; lang: string }> },
) {
  const { slug, lang } = await params;
  if (!/^[a-z0-9_-]{2,120}$/i.test(slug) || (lang !== "ja" && lang !== "fr")) {
    return new Response("Not found", { status: 404 });
  }
  const vttPath = path.join(MEDIA_DIR, `${slug}.${lang}.vtt`);
  if (!fs.existsSync(vttPath)) {
    return new Response("Subtitles not found", { status: 404 });
  }
  const content = fs.readFileSync(vttPath, "utf8");
  return new Response(content, {
    status: 200,
    headers: {
      "Content-Type": "text/vtt; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
