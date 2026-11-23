// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createBotApiClient } from "@aphrody/shenron-api/bot-client";

import { createBackendRouteTable, verifyBearerToken } from "../src/api/backend-routes";
import {
  generateCsrfToken,
  normalizeAuraColor,
  seriesAuraColor,
  verifyCsrfToken,
} from "../src/api/bun-http";
import { createBackendDataStore } from "../src/api/data-store";
import { createS3CdnClient } from "../src/api/s3-cdn";
import { serveFront } from "../src/front";

const BOT_TOKEN = "shenron-bot-test-token-9b7a";
const CSRF_SECRET = "shenron-csrf-test-secret-42";
const UUIDV7_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("consolidated backend API routes (Bun.serve native routes) + BotApiClient", () => {
  let dir: string;
  let baseUrl: string;
  let server: ReturnType<typeof serveFront>;
  const store = createBackendDataStore({});

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "shenron-backend-routes-"));
    mkdirSync(join(dir, "public"), { recursive: true });
    server = serveFront({
      hostname: "127.0.0.1",
      port: 0,
      layout: { publicDir: join(dir, "public") },
      local: async () => null,
      routes: createBackendRouteTable({
        store,
        env: {
          SHENRON_BOT_API_TOKEN: BOT_TOKEN,
          SHENRON_CSRF_SECRET: CSRF_SECRET,
        },
      }),
      host: null,
      ssr: async (request) => {
        const cookie = request.headers.get("cookie") ?? "";
        const theme = /(?:^|;\s*)shenron_theme=([a-z]+)/.exec(cookie)?.[1] ?? "dark";
        return new Response(
          `<!doctype html><html lang="fr" data-shenron-theme="${theme}"><body><button aria-checked="true" data-theme-mode="${theme}">${theme}</button></body></html>`,
          { headers: { "content-type": "text/html; charset=utf-8" } },
        );
      },
    });
    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(async () => {
    void server.stop(true);
    await store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  test("verifyBearerToken performs constant-time verification via Bun.CryptoHasher", () => {
    expect(verifyBearerToken(`Bearer ${BOT_TOKEN}`, BOT_TOKEN)).toBe(true);
    expect(verifyBearerToken("Bearer wrong", BOT_TOKEN)).toBe(false);
    expect(verifyBearerToken(null, BOT_TOKEN)).toBe(false);
    expect(verifyBearerToken(`Basic ${BOT_TOKEN}`, BOT_TOKEN)).toBe(false);
  });

  test("GET /api/v1/health reports service, DB status, and X-Request-Id UUIDv7 with zero secrets", async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("x-request-id")).toMatch(UUIDV7_RE);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.ok).toBe(true);
    expect(body.service).toBe("shenron-server");
    expect(body.runtime).toBe("bun");
    expect(JSON.stringify(body)).not.toContain(BOT_TOKEN);
  });

  test("GET /api/openapi.json serves OpenAPI 3.1 with CORS *, SWR cache, and native zstd/gzip compression", async () => {
    const zstdRes = await fetch(`${baseUrl}/api/openapi.json`, {
      headers: { "Accept-Encoding": "zstd" },
      decompress: false,
    });
    expect(zstdRes.status).toBe(200);
    expect(zstdRes.headers.get("access-control-allow-origin")).toBe("*");
    expect(zstdRes.headers.get("cache-control")).toContain("stale-while-revalidate");
    expect(zstdRes.headers.get("content-encoding")).toBe("zstd");
    expect(zstdRes.headers.get("vary")).toContain("Accept-Encoding");
    expect(zstdRes.headers.get("x-request-id")).toMatch(UUIDV7_RE);
    const rawZstd = new Uint8Array(await zstdRes.arrayBuffer());
    const decoded = new TextDecoder().decode(Bun.zstdDecompressSync(rawZstd));
    const spec = JSON.parse(decoded) as { openapi: string; paths: Record<string, unknown> };
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths).toHaveProperty("/api/v1/health");
    expect(spec.paths).toHaveProperty("/api/v1/csrf");
    expect(spec.paths).toHaveProperty("/api/v1/theme");
    expect(spec.paths).toHaveProperty("/api/v1/frames/live");
    expect(spec.paths).toHaveProperty("/api/v1/episodes/{slugOrId}");
    expect(spec.paths).toHaveProperty("/api/internal/bot/rpc");

    const gzipRes = await fetch(`${baseUrl}/api/openapi.json`, {
      headers: { "Accept-Encoding": "gzip" },
      decompress: false,
    });
    expect(gzipRes.status).toBe(200);
    expect(gzipRes.headers.get("content-encoding")).toBe("gzip");
    const rawGzip = new Uint8Array(await gzipRes.arrayBuffer());
    expect(JSON.parse(new TextDecoder().decode(Bun.gunzipSync(rawGzip))).openapi).toBe("3.1.0");
  });

  test("GET /api/v1/csrf generates tokens verifiable via native Bun.CSRF", async () => {
    const res = await fetch(`${baseUrl}/api/v1/csrf`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-request-id")).toMatch(UUIDV7_RE);
    const body = (await res.json()) as { token: string; headerName: string };
    expect(body.headerName).toBe("x-csrf-token");
    expect(verifyCsrfToken(body.token, { SHENRON_CSRF_SECRET: CSRF_SECRET })).toBe(true);
    expect(verifyCsrfToken("tampered-token", { SHENRON_CSRF_SECRET: CSRF_SECRET })).toBe(false);
    const localToken = generateCsrfToken({ SHENRON_CSRF_SECRET: CSRF_SECRET });
    expect(verifyCsrfToken(localToken, { SHENRON_CSRF_SECRET: CSRF_SECRET })).toBe(true);
  });

  test("POST /api/v1/theme persists shenron_theme via Bun.CookieMap and SSR renders byte-1 theme", async () => {
    const postRes = await fetch(`${baseUrl}/api/v1/theme`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: "beerus" }),
    });
    expect(postRes.status).toBe(200);
    expect(await postRes.json()).toEqual({ ok: true, theme: "beerus" });
    const setCookie = postRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("shenron_theme=beerus");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Max-Age=31536000");

    const getRes = await fetch(`${baseUrl}/api/v1/theme`, {
      headers: { Cookie: "shenron_theme=goku" },
    });
    expect(await getRes.json()).toEqual({ theme: "goku" });

    const invalid = await fetch(`${baseUrl}/api/v1/theme`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: "invalid-mode" }),
    });
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get("content-type")).toBe("application/problem+json; charset=utf-8");

    // Zero-FOUC SSR check: Cookie: shenron_theme=beerus renders data-shenron-theme="beerus" on byte 1
    const ssrRes = await fetch(`${baseUrl}/`, {
      headers: { Cookie: "shenron_theme=beerus" },
    });
    expect(ssrRes.status).toBe(200);
    expect(ssrRes.headers.get("x-request-id")).toMatch(UUIDV7_RE);
    const html = await ssrRes.text();
    expect(html).toContain('<html lang="fr" data-shenron-theme="beerus">');
    expect(html).toContain('aria-checked="true" data-theme-mode="beerus"');
  });

  test("GET /api/v1/frames/live returns verified cdn.dragonballfr.com frames with Bun.color normalized aura", async () => {
    const allRes = await fetch(`${baseUrl}/api/v1/frames/live?limit=12`);
    expect(allRes.status).toBe(200);
    const all = (await allRes.json()) as {
      frames: {
        url: string;
        series: string;
        aspectRatio: string;
        era: string;
        aura: { hex: string; rgba: { r: number; g: number; b: number; a: number }; rgb: string };
      }[];
      total: number;
    };
    expect(all.total).toBeGreaterThan(0);
    for (const frame of all.frames) {
      expect(frame.url).toStartWith("https://cdn.dragonballfr.com/");
      expect(frame.aura.hex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(frame.aura.rgba.a).toBe(1);
      expect(frame.aura.rgb).toBe(`${frame.aura.rgba.r}, ${frame.aura.rgba.g}, ${frame.aura.rgba.b}`);
    }

    const filteredRes = await fetch(`${baseUrl}/api/v1/frames/live?series=DBS_BEERUS&limit=6`);
    const filtered = (await filteredRes.json()) as {
      frames: { series: string; aura: { hex: string } }[];
      series: string;
    };
    expect(filtered.series).toBe("DBS_BEERUS");
    expect(filtered.frames.length).toBeGreaterThan(0);
    expect(filtered.frames.every((f) => f.series === "DBS_BEERUS")).toBe(true);
    expect(filtered.frames[0]?.aura.hex).toBe("#c84bff");

    // Direct Bun.color normalization checks
    expect(normalizeAuraColor("#FF7A1A").hex).toBe("#ff7a1a");
    expect(seriesAuraColor("DBS_BEERUS").rgba).toEqual({ r: 200, g: 75, b: 255, a: 1 });
  });

  test("Bun.S3Client helper presigns locally via SigV4 when configured and returns null otherwise", () => {
    expect(createS3CdnClient({})).toBeNull();
    const s3 = createS3CdnClient({
      SHENRON_S3_ACCESS_KEY_ID: "test-key",
      SHENRON_S3_SECRET_ACCESS_KEY: "test-secret",
      SHENRON_S3_BUCKET: "shenron-cdn",
      SHENRON_S3_ENDPOINT: "https://s3.garage.local",
      SHENRON_S3_REGION: "garage",
    });
    expect(s3).not.toBeNull();
    const signed = s3!.presign("/assets/ext/db_episodes_frames/dbz/001/frame_001.webp", {
      expiresIn: 120,
    });
    expect(signed).toContain("X-Amz-Algorithm=AWS4-HMAC-SHA256");
    expect(signed).toContain("X-Amz-Expires=120");
    expect(signed).toContain("assets/ext/db_episodes_frames/dbz/001/frame_001.webp");
  });

  test("GET /api/v1/episodes and /api/v1/episodes/:slugOrId support numeric ID and <id>-<slug>", async () => {
    const listRes = await fetch(`${baseUrl}/api/v1/episodes?series=DBZ`);
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as { items: { series: string; canonicalSlug: string }[] };
    expect(list.items.length).toBeGreaterThan(0);
    expect(list.items.every((e) => e.series === "DBZ")).toBe(true);

    const byId = await fetch(`${baseUrl}/api/v1/episodes/1`);
    expect(byId.status).toBe(200);
    const epById = (await byId.json()) as {
      id: number;
      canonicalSlug: string;
      sources: unknown[];
      timelineFrames: string[];
    };
    expect(epById.id).toBe(1);
    expect(epById.sources.length).toBeGreaterThan(0);
    expect(epById.timelineFrames.length).toBeGreaterThan(0);

    const bySlug = await fetch(`${baseUrl}/api/v1/episodes/${epById.canonicalSlug}`);
    expect(bySlug.status).toBe(200);
    expect(((await bySlug.json()) as { id: number }).id).toBe(1);

    const missing = await fetch(`${baseUrl}/api/v1/episodes/999999-missing`);
    expect(missing.status).toBe(404);
    expect(missing.headers.get("content-type")).toBe("application/problem+json; charset=utf-8");
    const problem = (await missing.json()) as { status: number; code: string };
    expect(problem.status).toBe(404);
    expect(problem.code).toBe("episode_not_found");
  });

  test("GET /api/v1/{movies,sagas,games,characters,timeline,search} respond cleanly", async () => {
    for (const path of [
      "/api/v1/movies",
      "/api/v1/sagas",
      "/api/v1/games",
      "/api/v1/characters",
      "/api/v1/timeline",
    ]) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status).toBe(200);
      const data = (await res.json()) as { items: unknown[]; total: number };
      expect(data.items.length).toBeGreaterThan(0);
      expect(data.total).toBeGreaterThanOrEqual(data.items.length);
    }

    const searchOk = await fetch(`${baseUrl}/api/v1/search?q=Beerus`);
    expect(searchOk.status).toBe(200);
    const results = (await searchOk.json()) as { total: number; items: { title: string }[] };
    expect(results.total).toBeGreaterThan(0);

    const searchBad = await fetch(`${baseUrl}/api/v1/search`);
    expect(searchBad.status).toBe(400);
    expect(searchBad.headers.get("content-type")).toBe("application/problem+json; charset=utf-8");
  });

  test("/api/internal/bot/* enforces Bearer auth and works end-to-end with createBotApiClient", async () => {
    const unauth = await fetch(`${baseUrl}/api/internal/bot/health`);
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("content-type")).toBe("application/problem+json; charset=utf-8");

    const client = createBotApiClient({ baseUrl, token: BOT_TOKEN });

    const health = await client.health();
    expect(health.ok).toBe(true);
    if (health.ok) expect(health.data.ok).toBe(true);

    const stats = await client.stats();
    expect(stats.ok).toBe(true);
    if (stats.ok) expect(stats.data.counts.episodes).toBeGreaterThan(0);

    const eps = await client.episodes({ series: "DBS_BEERUS" });
    expect(eps.ok).toBe(true);
    if (eps.ok) expect(eps.data.items.length).toBeGreaterThan(0);

    const updated = await client.updateSettings("934894610545770506", {
      locale: "fr",
      announceChannel: "123456",
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.data.settings.locale).toBe("fr");
      expect(updated.data.settings.announceChannel).toBe("123456");
    }

    const loaded = await client.getSettings("934894610545770506");
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(loaded.data.settings.locale).toBe("fr");

    const search = await client.search({ q: "Goku" });
    expect(search.ok).toBe(true);
    if (search.ok) expect(search.data.total).toBeGreaterThan(0);

    const rpc = await client.rpc<{ pong: boolean }>("ping");
    expect(rpc.ok).toBe(true);
    if (rpc.ok) expect(rpc.data.result.pong).toBe(true);

    const badRpc = await client.rpc("nonexistent.action");
    expect(badRpc.ok).toBe(false);
    if (!badRpc.ok) {
      expect(badRpc.status).toBe(400);
      expect(badRpc.problem?.code).toBe("rpc_failed");
    }

    // Live RPC round-trips for core Discord subsystems (XP, economy, warns, tickets, invites, templates)
    const ensured = await client.callRpc("economy.ensureUser", { userId: "discord-u1" });
    expect(ensured.ok).toBe(true);
    const addedXp = await client.callRpc("xp.add", {
      userId: "discord-u1",
      amount: 1200,
      source: "message",
      incrementMessages: true,
    });
    expect(addedXp.ok).toBe(true);
    if (addedXp.ok) {
      expect(addedXp.data.result.xp).toBe(1200);
      expect(addedXp.data.result.granted).toBe(1200);
    }

    const credited = await client.callRpc("economy.creditZeni", {
      userId: "discord-u1",
      amount: 500,
      source: "daily",
    });
    expect(credited.ok).toBe(true);
    if (credited.ok) expect(credited.data.result.balanceAfter).toBe(500);

    const warn = await client.callRpc("moderation.addWarn", {
      userId: "discord-u1",
      moderatorId: "mod-1",
      reason: "test",
    });
    expect(warn.ok).toBe(true);
    const warnCount = await client.callRpc("moderation.countWarns", { userId: "discord-u1" });
    expect(warnCount.ok).toBe(true);
    if (warnCount.ok) expect(warnCount.data.result).toBe(1);

    const ticket = await client.callRpc("tickets.create", {
      channelId: "ch-1",
      userId: "discord-u1",
      kind: "report",
      subject: "bug",
    });
    expect(ticket.ok).toBe(true);
    const openTickets = await client.callRpc("tickets.listOpen", {});
    expect(openTickets.ok).toBe(true);
    if (openTickets.ok) expect(openTickets.data.result.length).toBe(1);

    await client.callRpc("invites.record", {
      userId: "discord-u2",
      inviterId: "discord-u1",
      code: "ZWARRIOR",
    });
    const invStats = await client.callRpc("invites.stats", { inviterId: "discord-u1" });
    expect(invStats.ok).toBe(true);
    if (invStats.ok) expect(invStats.data.result.total).toBe(1);
  });

  test("GET /api/v1/manga/volumes, /chapters, /pages and /api/v1/databooks serve page-by-page CDN payloads", async () => {
    const volsRes = await fetch(`${baseUrl}/api/v1/manga/volumes?limit=10`);
    expect(volsRes.status).toBe(200);
    expect(volsRes.headers.get("access-control-allow-origin")).toBe("*");
    expect(volsRes.headers.get("cache-control")).toContain("stale-while-revalidate");
    const vols = (await volsRes.json()) as { items: Array<{ id: number }>; total: number };
    expect(vols.items.length).toBeGreaterThan(0);

    const chRes = await fetch(`${baseUrl}/api/v1/manga/chapters?volumeId=82`);
    expect(chRes.status).toBe(200);
    const ch = (await chRes.json()) as { items: Array<{ id: number; pageCount: number }>; total: number };
    expect(ch.items.length).toBeGreaterThan(0);
    expect(ch.items[0]?.pageCount).toBeGreaterThan(0);

    const pgRes = await fetch(`${baseUrl}/api/v1/manga/pages?volumeId=82`);
    expect(pgRes.status).toBe(200);
    const pg = (await pgRes.json()) as { totalPages: number; pages: Array<{ pageNumber: number; url: string }> };
    expect(pg.totalPages).toBeGreaterThan(0);
    expect(pg.pages[0]?.url).toContain("https://cdn.dragonballfr.com/");

    const dbkRes = await fetch(`${baseUrl}/api/v1/databooks?includePages=true`);
    expect(dbkRes.status).toBe(200);
    const dbk = (await dbkRes.json()) as { items: Array<{ id: number; pageCount: number; pages?: unknown[] }>; total: number };
    expect(dbk.items.length).toBeGreaterThan(0);
    expect(dbk.items[0]?.pages?.length).toBeGreaterThan(0);

    const specRes = await fetch(`${baseUrl}/api/openapi.json`);
    const spec = (await specRes.json()) as { paths: Record<string, unknown> };
    expect(spec.paths).toHaveProperty("/api/v1/manga/chapters");
    expect(spec.paths).toHaveProperty("/api/v1/manga/pages");
    expect(spec.paths).toHaveProperty("/api/v1/databooks");
  });
});
