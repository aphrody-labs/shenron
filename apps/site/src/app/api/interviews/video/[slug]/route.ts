// SPDX-License-Identifier: Apache-2.0
import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";
import { DEFAULT_PUBLIC_ORIGINS } from "@aphrody/shenron-config/public-urls";

const MEDIA_DIR =
  process.env.SHENRON_INTERVIEWS_MEDIA_DIR || "/var/lib/shenron/data/interviews-media";

const VIDEO_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

const CDN_INTERVIEWS_BASE = `${DEFAULT_PUBLIC_ORIGINS.cdn}/assets/interviews-media`;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: VIDEO_CORS_HEADERS });
}

function resolveSafeMp4(slug: string): string | null {
  if (!/^[a-z0-9_-]{2,120}$/i.test(slug)) return null;
  const full = path.join(MEDIA_DIR, `${slug}.mp4`);
  try {
    if (!fs.existsSync(full)) return null;
    return full;
  } catch {
    return null;
  }
}

export async function HEAD(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9_-]{2,120}$/i.test(slug)) return new Response(null, { status: 404 });
  const filePath = resolveSafeMp4(slug);
  if (!filePath) {
    return new Response(null, {
      status: 307,
      headers: { Location: `${CDN_INTERVIEWS_BASE}/${slug}.mp4`, ...VIDEO_CORS_HEADERS },
    });
  }
  const stat = fs.statSync(filePath);
  return new Response(null, {
    status: 200,
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(stat.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=604800",
      ...VIDEO_CORS_HEADERS,
    },
  });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9_-]{2,120}$/i.test(slug)) return new Response("Video not found", { status: 404 });
  const filePath = resolveSafeMp4(slug);
  if (!filePath) {
    return new Response(null, {
      status: 307,
      headers: { Location: `${CDN_INTERVIEWS_BASE}/${slug}.mp4`, ...VIDEO_CORS_HEADERS },
    });
  }

  const stat = fs.statSync(filePath);
  const size = stat.size;
  const range = req.headers.get("range");

  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (!match) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` },
      });
    }
    const start = Number(match[1]);
    const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    if (start >= size || end < start) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` },
      });
    }
    const chunkSize = end - start + 1;
    const stream = fs.createReadStream(filePath, { start, end });
    return new Response(stream as unknown as BodyInit, {
      status: 206,
      headers: {
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Content-Type": "video/mp4",
        "Cache-Control": "public, max-age=604800",
        ...VIDEO_CORS_HEADERS,
      },
    });
  }

  const stream = fs.createReadStream(filePath);
  return new Response(stream as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=604800",
      ...VIDEO_CORS_HEADERS,
    },
  });
}
