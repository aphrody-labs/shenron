// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { resolveSubdomainRedirect } from "../src/subdomain-redirect";

function check(host: string, path: string, xForwardedHost?: string): Response | null {
  const url = new URL(`https://${host}${path}`);
  const headers = new Headers({ host });
  if (xForwardedHost) headers.set("x-forwarded-host", xForwardedHost);
  return resolveSubdomainRedirect(new Request(url.href, { headers }), url);
}

describe("subdomain 308 consolidation", () => {
  test("passes through canonical apex, dev, localhost, cdn, and bot hosts", () => {
    for (const host of [
      "dragonballfr.com",
      "dev.dragonballfr.com",
      "pr-42.dev.dragonballfr.com",
      "localhost:3000",
      "127.0.0.1:3000",
      "[::1]:3000",
      "cdn.dragonballfr.com",
      "origin-cdn.dragonballfr.com",
      "bot.dragonballfr.com",
    ]) {
      expect(check(host, "/")).toBeNull();
      expect(check(host, "/tv")).toBeNull();
      expect(check(host, "/wiki/characters")).toBeNull();
    }
  });

  test("redirects www.dragonballfr.com preserving path and query", () => {
    const res = check("www.dragonballfr.com", "/wiki/episodes?series=DBS");
    expect(res?.status).toBe(308);
    expect(res?.headers.get("location")).toBe("https://dragonballfr.com/wiki/episodes?series=DBS");
  });

  test("redirects tv.dragonballfr.com paths cleanly", () => {
    expect(check("tv.dragonballfr.com", "/")?.headers.get("location")).toBe(
      "https://dragonballfr.com/tv",
    );
    expect(check("tv.dragonballfr.com", "/fr/watch/dragon-ball-super-beerus-ep-1?v=vf")?.headers.get("location")).toBe(
      "https://dragonballfr.com/tv/watch/dragon-ball-super-beerus-ep-1?v=vf",
    );
    expect(check("tv.dragonballfr.com", "/series/dragon-ball-super-beerus")?.headers.get("location")).toBe(
      "https://dragonballfr.com/tv/series/dragon-ball-super-beerus",
    );
    expect(check("tv.dragonballfr.com", "/episode/875")?.headers.get("location")).toBe(
      "https://dragonballfr.com/tv/watch/875",
    );
    expect(check("tv.dragonballfr.com", "/films")?.headers.get("location")).toBe(
      "https://dragonballfr.com/tv?tab=movies",
    );
  });

  test("redirects wiki.dragonballfr.com paths including French legacy aliases and series slugs", () => {
    expect(check("wiki.dragonballfr.com", "/")?.headers.get("location")).toBe(
      "https://dragonballfr.com/wiki",
    );
    expect(check("wiki.dragonballfr.com", "/personnages")?.headers.get("location")).toBe(
      "https://dragonballfr.com/wiki/characters",
    );
    expect(check("wiki.dragonballfr.com", "/chronologie")?.headers.get("location")).toBe(
      "https://dragonballfr.com/wiki/timeline",
    );
    expect(
      check("wiki.dragonballfr.com", "/series/dragon-ball-super-beerus")?.headers.get("location"),
    ).toBe("https://dragonballfr.com/wiki/episodes/series/DBS_BEERUS");
    expect(check("wiki.dragonballfr.com", "/episodes")?.headers.get("location")).toBe(
      "https://dragonballfr.com/wiki/episodes",
    );
    expect(check("wiki.dragonballfr.com", "/fr/sources")?.headers.get("location")).toBe(
      "https://dragonballfr.com/sources",
    );
  });

  test("redirects manga, studio, koharu, games, admin, and mcp hosts", () => {
    expect(check("manga.dragonballfr.com", "/")?.headers.get("location")).toBe(
      "https://dragonballfr.com/wiki/manga",
    );
    expect(check("manga.dragonballfr.com", "/DB/1")?.headers.get("location")).toBe(
      "https://dragonballfr.com/wiki/manga/DB/1",
    );
    expect(check("studio.dragonballfr.com", "/")?.headers.get("location")).toBe(
      "https://dragonballfr.com/studio",
    );
    expect(check("koharu.dragonballfr.com", "/projects")?.headers.get("location")).toBe(
      "https://dragonballfr.com/studio/projects",
    );
    expect(check("games.dragonballfr.com", "/")?.headers.get("location")).toBe(
      "https://dragonballfr.com/games",
    );
    expect(check("games.dragonballfr.com", "/2048")?.headers.get("location")).toBe(
      "https://dragonballfr.com/games/2048",
    );
    expect(check("admin.dragonballfr.com", "/")?.headers.get("location")).toBe(
      "https://dragonballfr.com/admin",
    );
    expect(check("admin.dragonballfr.com", "/services")?.headers.get("location")).toBe(
      "https://dragonballfr.com/admin/services",
    );
    expect(check("mcp.dragonballfr.com", "/")).toMatchObject({ status: 308 });
    expect(check("mcp.dragonballfr.com", "/mcp")).toBeNull();
  });

  test("passes through API/MCP endpoints on api.dragonballfr.com and redirects HTML root", () => {
    expect(check("api.dragonballfr.com", "/api/v1/health")).toBeNull();
    expect(check("api.dragonballfr.com", "/v1/chat/completions")).toBeNull();
    expect(check("api.dragonballfr.com", "/mcp")).toBeNull();
    expect(check("api.dragonballfr.com", "/.well-known/oauth-protected-resource")).toBeNull();
    expect(check("api.dragonballfr.com", "/openapi.json")).toBeNull();

    const root = check("api.dragonballfr.com", "/");
    expect(root?.status).toBe(308);
    expect(root?.headers.get("location")).toBe("https://dragonballfr.com/");
  });

  test("prefers x-forwarded-host over internal proxy Host header", () => {
    const res = check("127.0.0.1:3000", "/personnages", "wiki.dragonballfr.com");
    expect(res?.status).toBe(308);
    expect(res?.headers.get("location")).toBe("https://dragonballfr.com/wiki/characters");
  });
});
