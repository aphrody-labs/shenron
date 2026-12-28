import { and, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import {
  siteAdCampaigns,
  siteAdCampaignPlacements,
  siteAdCreatives,
  siteAdPlacements,
  siteAdvertisers,
} from "@/db/schema";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { allowsPublicAds } from "@/lib/public-ads";
import { getVipStatusForSessionUser } from "@/lib/vip-entitlements";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie, Authorization",
};

const PRIVATE_CACHE_HEADERS = {
  "Cache-Control": "private, max-age=30",
  Vary: "Cookie, Authorization",
};

const PUBLIC_ANON_CACHE_HEADERS = {
  "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=120",
  Vary: "Cookie, Authorization",
};

function emptyResponse() {
  return Response.json({ ads: [] }, { headers: NO_STORE_HEADERS });
}

function hasSessionAuthHeader(request: Request): boolean {
  if (request.headers.has("authorization")) return true;
  const cookie = request.headers.get("cookie") ?? "";
  return cookie.includes("better-auth");
}

export async function GET(request: Request) {
  const placement = new URL(request.url).searchParams.get("placement")?.trim() ?? "";
  const pathname = new URL(request.url).searchParams.get("path") ?? "";
  const locale = new URL(request.url).searchParams.get("locale") ?? "fr";
  if (
    !/^[a-z0-9][a-z0-9_-]{1,63}$/.test(placement) ||
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    !["fr", "en", "ja"].includes(locale) ||
    !allowsPublicAds(pathname)
  ) {
    return emptyResponse();
  }

  try {
    // Run DB queries sequentially to remain safe on single-connection Hyperdrive pg.Client pools.
    const me = await getSessionUser();
    const [slot] = await db
      .select()
      .from(siteAdPlacements)
      .where(and(eq(siteAdPlacements.slotKey, placement), eq(siteAdPlacements.active, true)))
      .limit(1);

    if (
      !allowsPublicAds(pathname) ||
      !slot ||
      !slot.formats.length ||
      slot.blockedPathPrefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix.replace(/\/$/, "")}/`),
      ) ||
      !slot.allowedPathPrefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix.replace(/\/$/, "")}/`),
      )
    ) {
      return emptyResponse();
    }

    // Never serve direct campaign inventory to active VIP members; reuse the
    // canonical Stripe/PayPal entitlement helper (including null periodEnd check).
    if (me && slot.exemptVip) {
      const entitlement = await getVipStatusForSessionUser(me.sessionUserId);
      if (entitlement.active) return emptyResponse();
    }

    const now = new Date();
    const ads = await db
      .select({
        campaignId: siteAdCampaigns.id,
        creativeId: siteAdCreatives.id,
        format: siteAdCreatives.format,
        locale: siteAdCreatives.locale,
        headline: siteAdCreatives.headline,
        body: siteAdCreatives.body,
        imageUrl: siteAdCreatives.imageUrl,
      })
      .from(siteAdCampaigns)
      .innerJoin(
        siteAdCampaignPlacements,
        and(
          eq(siteAdCampaignPlacements.campaignId, siteAdCampaigns.id),
          eq(siteAdCampaignPlacements.placementId, slot.id),
        ),
      )
      .innerJoin(siteAdvertisers, eq(siteAdvertisers.id, siteAdCampaigns.advertiserId))
      .innerJoin(siteAdCreatives, eq(siteAdCreatives.campaignId, siteAdCampaigns.id))
      .where(
        and(
          eq(siteAdCampaigns.status, "active"),
          eq(siteAdvertisers.status, "approved"),
          eq(siteAdCreatives.status, "approved"),
          eq(siteAdCreatives.locale, locale),
          inArray(siteAdCreatives.format, slot.formats),
          or(isNull(siteAdCampaigns.startsAt), lte(siteAdCampaigns.startsAt, now)),
          or(isNull(siteAdCampaigns.endsAt), gte(siteAdCampaigns.endsAt, now)),
        ),
      )
      .orderBy(sql`random()`)
      .limit(20);

    const responseHeaders =
      !me && !hasSessionAuthHeader(request) ? PUBLIC_ANON_CACHE_HEADERS : PRIVATE_CACHE_HEADERS;

    return Response.json(
      {
        ads: ads.map((ad) => ({
          campaignId: ad.campaignId,
          creativeId: ad.creativeId,
          format: ad.format,
          locale: ad.locale,
          headline: ad.headline,
          body: ad.body,
          imageUrl: ad.imageUrl,
        })),
      },
      { headers: responseHeaders },
    );
  } catch {
    return emptyResponse();
  }
}
