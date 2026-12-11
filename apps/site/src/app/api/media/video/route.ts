// SPDX-License-Identifier: Apache-2.0
import { streamEpisodeVideo } from "@/lib/episode-video-proxy";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  return streamEpisodeVideo(request, new URL(request.url).searchParams.get("source"));
}
export const HEAD = GET;

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "Range, If-Range",
      "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
    },
  });
}
