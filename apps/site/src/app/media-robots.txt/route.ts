// SPDX-License-Identifier: Apache-2.0
import { AI_CRAWLERS, PUBLIC_API_PREFIXES } from "@/lib/ai-access";
import { MEDIA_ORIGIN } from "@/lib/tv";

const MEDIA_DISALLOW = [
  "/admin/",
  "/api/",
  "/gallery",
  "/manga/review",
  "/embed/",
  "/profile/",
  "/dashboard",
  "/signin",
] as const;

export function GET(): Response {
  const lines: string[] = [
    "User-agent: *",
    "Allow: /",
    ...MEDIA_DISALLOW.map((path) => `Disallow: ${path}`),
    "",
    ...AI_CRAWLERS.map((crawler) => `User-agent: ${crawler}`),
    "Allow: /",
    ...PUBLIC_API_PREFIXES.map((prefix) => `Allow: ${prefix}`),
    ...MEDIA_DISALLOW.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${MEDIA_ORIGIN}/sitemap.xml`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
