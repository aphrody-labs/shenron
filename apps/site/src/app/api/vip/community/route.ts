import { getVipCommunitySnapshot } from "@/lib/vip-entitlements";

export const dynamic = "force-dynamic";

/** Public support metrics and recent donations wall for `/vip`. */
export async function GET() {
  try {
    const snapshot = await getVipCommunitySnapshot();
    return Response.json(snapshot, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=60" },
    });
  } catch {
    return Response.json(
      { error: "donations_unavailable" },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
