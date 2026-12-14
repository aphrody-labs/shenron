// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";

const ALLOWED_HOSTS = new Set(["fr.dblegends.net", "dblegends.net", "dokkanbattle.net"]);
const ALLOWED_EXT_RE = /\.(?:webp|png|jpg|jpeg)$/i;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("url");
  if (!raw || raw.length > 320) {
    return NextResponse.json({ error: "invalid_url" }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return NextResponse.json({ error: "invalid_url" }, { status: 400 });
  }

  if (
    target.protocol !== "https:" ||
    !ALLOWED_HOSTS.has(target.hostname) ||
    !ALLOWED_EXT_RE.test(target.pathname)
  ) {
    return NextResponse.json({ error: "forbidden_host" }, { status: 403 });
  }

  try {
    const upstream = await fetch(target.toString(), {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
      },
    });
    if (!upstream.ok) {
      return new NextResponse(null, { status: 502 });
    }
    const contentType = upstream.headers.get("content-type") || "image/webp";
    const buf = await upstream.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=604800, immutable",
        "access-control-allow-origin": "*",
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
