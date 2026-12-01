/**
 * Proxy générique /api/bot-admin/* → shenron bot REST API (Bearer).
 * Sécurise le SHENRON_ADMIN_TOKEN côté server (jamais leak au browser).
 * Refuse l'accès sans session admin (Better Auth + DB User.roleAdmin).
 * Stream les Server-Sent Events sans bufferiser (Content-Type: text/event-stream).
 */
import { isCurrentUserAdmin } from "@/lib/session";
import { env } from "@/lib/env";
import { botApiBaseUrl } from "@/lib/config";
import { hasSafeProxySegments, proxyRequestBody, streamUpstreamResponse } from "@/lib/stream-proxy";

const TOKEN = env.SHENRON_ADMIN_TOKEN ?? "";

export const dynamic = "force-dynamic";

async function proxy(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  if (!(await isCurrentUserAdmin())) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  const { path } = await ctx.params;
  if (!hasSafeProxySegments(path)) {
    return Response.json({ error: "invalid path" }, { status: 400 });
  }
  const url = `${botApiBaseUrl()}/api/${path.join("/")}${new URL(req.url).search}`;
  const body = proxyRequestBody(req);
  const accept = req.headers.get("accept") ?? "application/json";
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), 15_000);
  try {
    const res = await fetch(url, {
      method: req.method,
      body,
      ...(body ? { duplex: "half" as const } : {}),
      headers: {
        authorization: `Bearer ${TOKEN}`,
        "content-type": req.headers.get("content-type") ?? "application/json",
        accept,
      },
      cache: "no-store",
      signal: AbortSignal.any([req.signal, deadline.signal]),
    });
    return await streamUpstreamResponse(req, res);
  } catch {
    return Response.json(
      { error: "Bot API unavailable" },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  } finally {
    // Reading finite bodies stays bounded; SSE continues after this return.
    clearTimeout(timer);
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
