/**
 * Proxy user-authenticated /api/bot-user/* → shenron bot REST API.
 *
 * Diffère du proxy admin (`/api/bot-admin/*`) :
 *  - Ne nécessite PAS `roleAdmin === true`, juste une session Better Auth valide
 *  - Ajoute headers HMAC `X-Acting-User`/`X-Acting-Ts`/`X-Acting-Sig` que le
 *    bot vérifie via `API_USER_SECRET` partagé entre les deux applis
 *  - Permet à un user normal d'agir sur le bot pour jouer (/games/*),
 *    récupérer son profil (/me/*), etc.
 */
import { getSessionUser } from "@/lib/session";
import { env } from "@/lib/env";
import { API_URL as API } from "@/lib/config";
import { signActingUser } from "@aphrody/shenron-auth/acting-user";
import { hasSafeProxySegments, proxyRequestBody, streamUpstreamResponse } from "@/lib/stream-proxy";

const USER_SECRET = env.SHENRON_USER_SECRET ?? "";

export const dynamic = "force-dynamic";

async function proxy(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const me = await getSessionUser();
  if (!me?.discordId) {
    return Response.json({ error: "Login requis" }, { status: 401 });
  }
  if (!USER_SECRET) {
    return Response.json({ error: "SHENRON_USER_SECRET non configuré côté site" }, { status: 500 });
  }

  const { path } = await ctx.params;
  if (!hasSafeProxySegments(path)) {
    return Response.json({ error: "invalid path" }, { status: 400 });
  }
  const url = `${API}/api/${path.join("/")}${new URL(req.url).search}`;
  const body = proxyRequestBody(req);

  // En-têtes `x-acting-user` / `x-acting-ts` / `x-acting-sig` (ordre et octets
  // inchangés), signés par le module partagé `@aphrody/shenron-auth/acting-user`.
  const acting = signActingUser({ secret: USER_SECRET, discordId: me.discordId });
  let res: Response;
  try {
    res = await fetch(url, {
      method: req.method,
      body,
      ...(body ? { duplex: "half" as const } : {}),
      headers: {
        "content-type": req.headers.get("content-type") ?? "application/json",
        accept: req.headers.get("accept") ?? "application/json",
        ...acting,
      },
      cache: "no-store",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(15_000)]),
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    return Response.json(
      { error: timedOut ? "bot_upstream_timeout" : "bot_upstream_unreachable" },
      { status: timedOut ? 504 : 502, headers: { "cache-control": "no-store" } },
    );
  }

  return await streamUpstreamResponse(req, res);
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
