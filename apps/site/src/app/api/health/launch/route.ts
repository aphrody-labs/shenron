// SPDX-License-Identifier: Apache-2.0
/**
 * Readiness of the wiki launch configuration.
 *
 * The proxy gates every registered wiki section on this configuration, and when it cannot be read
 * the fallback is "admin only": anonymous visitors are sent to `/coming-soon` and the site looks
 * empty while every health check stays green. On a VPS the backend was a loopback address and a
 * failure was near-impossible; from a Cloudflare Worker it is a real cross-origin call, so its
 * outcome has to be observable without reading the HTML of a gated page.
 *
 * Exposes no secret: whether a backend origin is configured, its host, and counts.
 */
import { resolveHostUrl } from "@aphrody/shenron-config/public-urls";
import { getLaunchConfig } from "@/lib/wiki-launch-config";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const host = resolveHostUrl(process.env);
  const config = await getLaunchConfig().catch(() => null);
  const access = config?.access ?? {};
  const publicSections = Object.values(access).filter((rule) => rule.mode === "public").length;
  const ok = Boolean(host) && publicSections > 0;

  return Response.json(
    {
      status: ok ? "ok" : "degraded",
      service: "site",
      probe: "wiki-launch",
      hostConfigured: Boolean(host),
      host: host ? new URL(host).host : null,
      accessKeys: Object.keys(access).length,
      publicSections,
      failureSemantics:
        "Degraded means the launch configuration could not be read from the backend: the proxy then gates every wiki section to admins and anonymous visitors are redirected to /coming-soon.",
    },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
