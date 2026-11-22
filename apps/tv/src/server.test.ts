// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createTvServer } from "./server";

let server: ReturnType<typeof createTvServer>;
let baseUrl: string;

beforeAll(() => {
  server = createTvServer(0);
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("shenron-tv-bun", () => {
  test("GET /api/health returns 200 ok", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; service: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("shenron-tv-bun");
  });

  test("GET /chronologie and /jeux render French HTML without legacy buzzwords", async () => {
    for (const route of ["/chronologie", "/jeux"]) {
      const res = await fetch(`${baseUrl}${route}`);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toContain("TV.DRAGONBALLFR");
      expect(text).not.toContain("SOVEREIGN");
    }
  });

  test("GET /unknown returns 404", async () => {
    const res = await fetch(`${baseUrl}/does-not-exist`);
    expect(res.status).toBe(404);
  });
});
