// SPDX-License-Identifier: Apache-2.0
/**
 * Cloudflare-Workers-safe no-redirect `fetch` helper.
 *
 * Cloudflare Workers rejects `redirect: "error"` with `TypeError: Invalid redirect mode`.
 * Using `redirect: "manual"` and failing closed on 3xx preserves the exact SSRF/redirect
 * guarantee identically across Workers, Bun, and Node.
 */
export async function noRedirectFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const response = await fetcher(input, { ...init, redirect: "manual" });
  if (response.status >= 300 && response.status < 400) {
    void response.body?.cancel().catch(() => undefined);
    throw new Error(`Unexpected redirect (${response.status})`);
  }
  return response;
}
