import { getSessionUser } from "@/lib/session";
import { getVipStatusForSessionUser } from "@/lib/vip-entitlements";

export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie, Authorization",
};

export async function GET() {
  try {
    const me = await getSessionUser();
    if (!me) return Response.json({ adsAllowed: true }, { headers: PRIVATE_HEADERS });

    const entitlement = await getVipStatusForSessionUser(me.sessionUserId);
    return Response.json({ adsAllowed: !entitlement.active }, { headers: PRIVATE_HEADERS });
  } catch {
    // Fail closed if entitlement data is unavailable: never show ads to a possible paid member.
    return Response.json({ adsAllowed: false }, { headers: PRIVATE_HEADERS });
  }
}
