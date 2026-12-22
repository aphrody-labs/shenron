// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";

const UPSTREAM_BASE = "https://dragonball-card-warriors.github.io/images";
const ALLOWED_PATH_RE =
  /^(?:cards\/\d{3,5}(?:_thumb)?\.(?:webp|png)|symbols\/(?:blue|green|purple|yellow)\.png|sleeves\/\d{4}\.png)$/;

export async function GET(
  _req: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path } = await context.params;
  const joined = (path ?? []).join("/");
  if (!ALLOWED_PATH_RE.test(joined)) {
    return NextResponse.json({ error: "invalid_asset_path" }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${UPSTREAM_BASE}/${joined}`, {
      headers: {
        "user-agent": "ShenronCardWarriorsProxy/1.0",
      },
    });
    if (!upstream.ok) {
      return new NextResponse(null, { status: 404 });
    }
    const contentType =
      upstream.headers.get("content-type") ||
      (joined.endsWith(".webp") ? "image/webp" : "image/png");
    const buf = await upstream.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=2592000, immutable",
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
