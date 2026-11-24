// SPDX-License-Identifier: Apache-2.0
/**
 * Next.js App Router request adapter (lives exclusively inside `apps/site`, keeping
 * `@aphrody/shenron-auth` 100% framework-agnostic over standard Web `Request`/`Headers`).
 */
import { authorize, type AuthDecision, type Strategy } from "@aphrody/shenron-auth/guards";

/** Request headers of the current Next request scope (copied, mutable). */
export async function requestHeaders(): Promise<Headers> {
  const { headers } = await import("next/headers");
  return new Headers(await headers());
}

/**
 * Synthetic `Request` for the current scope, for server components and server
 * actions that have no `Request` object. The URL is `url` when given, else
 * built from the forwarded host, else `http://localhost/`.
 */
export async function currentRequest(url?: string): Promise<Request> {
  const headers = await requestHeaders();
  if (url) return new Request(url, { headers });
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  const proto = headers.get("x-forwarded-proto") ?? "https";
  return new Request(host ? `${proto}://${host}/` : "http://localhost/", { headers });
}

export async function authorizeNext(
  strategies: readonly Strategy[],
  url?: string,
): Promise<AuthDecision> {
  return authorize(await currentRequest(url), strategies);
}
