import { getSessionUser } from "@/lib/session";
import { getVipStatusForSessionUser } from "@/lib/vip-entitlements";

export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie, Authorization",
};

/**
 * Private viewer entitlement endpoint used by `/vip` so the page HTML stays cacheable
 * while signed-in members still see their live VIP membership status.
 */
export async function GET() {
  try {
    const me = await getSessionUser();
    if (!me || me.sessionUserId === "token-admin") {
      return Response.json(
        {
          authenticated: false,
          vip: {
            active: false,
            plan: null,
            tier: null,
            provider: null,
            startedAt: null,
            renewsAt: null,
            cancelAtPeriodEnd: false,
          },
          username: null,
          discordId: null,
        },
        { headers: PRIVATE_HEADERS },
      );
    }

    const vip = await getVipStatusForSessionUser(me.sessionUserId);
    return Response.json(
      {
        authenticated: true,
        vip,
        username: me.user?.username ?? null,
        discordId: me.discordId ?? null,
      },
      { headers: PRIVATE_HEADERS },
    );
  } catch {
    return Response.json(
      { error: "vip_status_unavailable" },
      { status: 503, headers: PRIVATE_HEADERS },
    );
  }
}
