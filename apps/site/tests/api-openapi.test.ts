// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { GET } from "../src/app/api/openapi.json/route";

describe("GET /api/openapi.json", () => {
  test("returns OpenAPI JSON with episode, timeline, and meta endpoints and CORS header", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const spec = (await res.json()) as { openapi?: string; paths?: Record<string, unknown> };
    expect(spec.openapi).toMatch(/^3\./);
    expect(spec.paths?.["/api/episodes"]).toBeDefined();
    expect(spec.paths?.["/api/episodes/{id}"]).toBeDefined();
    expect(spec.paths?.["/api/episodes/{id}/timeline"]).toBeDefined();
    expect(spec.paths?.["/api/openapi.json"]).toBeDefined();
  });
});
