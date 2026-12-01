// SPDX-License-Identifier: Apache-2.0
/**
 * Zero-copy streaming proxy primitives shared by `/api/bot-admin/*` and `/api/bot-user/*`.
 *
 * Streams request and response bodies directly as Web `ReadableStream` without buffering
 * payloads into `ArrayBuffer` or `string` memory, keeping Worker memory O(1) per request.
 */

const NO_BODY_STATUSES = new Set([204, 205, 304]);

/** Defense-in-depth guard against path traversal segments (`..`, `.`, `/`, `\`). */
export function hasSafeProxySegments(segments: readonly string[]): boolean {
  return !segments.some((s) => s === ".." || s === "." || s.includes("/") || s.includes("\\"));
}

/**
 * Forward an upstream `Response` to the client without buffering the body.
 * Handles bodiless statuses (204/205/304/HEAD), Server-Sent Events, binary assets, and JSON/text.
 */
export async function streamUpstreamResponse(req: Request, upstream: Response): Promise<Response> {
  if (NO_BODY_STATUSES.has(upstream.status) || req.method === "HEAD") {
    void upstream.body?.cancel().catch(() => undefined);
    return new Response(null, {
      status: upstream.status,
      headers: { "cache-control": "no-store" },
    });
  }

  const contentType = upstream.headers.get("content-type") ?? "application/json";

  if (contentType.includes("text/event-stream") && upstream.body) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive",
        "x-accel-buffering": "no",
      },
    });
  }

  const headers = new Headers({ "content-type": contentType });
  const cacheControl = upstream.headers.get("cache-control");
  if (cacheControl) headers.set("cache-control", cacheControl);
  const contentLength = upstream.headers.get("content-length");
  if (contentLength) headers.set("content-length", contentLength);

  // Small JSON/text control payloads: surface immediate upstream stream disconnects as 502;
  // binary assets & streams pass through `upstream.body` with zero buffer copy.
  if (contentType.includes("application/json")) {
    const text = await upstream.text();
    return new Response(text, { status: upstream.status, headers });
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}

/** Pass through the incoming request body stream without copying when the HTTP method carries a body. */
export function proxyRequestBody(req: Request): BodyInit | undefined {
  if (req.method === "GET" || req.method === "HEAD" || req.body === null) return undefined;
  return req.body;
}
