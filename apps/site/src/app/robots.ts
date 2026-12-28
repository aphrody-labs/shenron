import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { AI_CRAWLERS, PUBLIC_API_PREFIXES } from "@/lib/ai-access";

const PRIVATE_DISALLOW = [
  "/admin/",
  "/api/",
  "/profile/",
  "/workshop/",
  "/account/",
  "/dashboard",
  "/settings",
  "/oauth/",
  "/signin",
  "/signup",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // Keep private, auth, and write-API paths out of crawler indexes.
        // Public wiki pages stay crawlable; noindex pages declare meta robots directly.
        allow: "/",
        disallow: PRIVATE_DISALLOW,
      },
      // AI crawlers and agents are welcome on all public content, read APIs from /llms.txt,
      // and the MCP discovery endpoints. Longest-match allow rules reopen PUBLIC_API_PREFIXES under /api/.
      {
        userAgent: [...AI_CRAWLERS],
        allow: ["/", ...PUBLIC_API_PREFIXES, "/mcp", "/.well-known/"],
        disallow: PRIVATE_DISALLOW,
      },
      // Google ad crawlers inspect landing pages for contextual targeting and policy checks.
      {
        userAgent: ["Mediapartners-Google", "AdsBot-Google", "AdsBot-Google-Mobile"],
        allow: "/",
        disallow: [
          "/admin/",
          "/api/",
          "/profile/",
          "/account/",
          "/dashboard",
          "/settings",
          "/workshop/",
          "/oauth/",
          "/signin",
          "/signup",
        ],
      },
    ],
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/news-sitemap.xml`,
      `${SITE_URL}/sources/sitemap.xml`,
    ],
  };
}
