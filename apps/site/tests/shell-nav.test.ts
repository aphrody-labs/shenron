/**
 * Public navigation excludes administration and internal tools. The account island
 * separately exposes administration to authenticated administrators (DOM role tests).
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SHELL_HIDDEN_HREFS, isAdminHref, publicShellJourneys } from "@/lib/shell-nav";
import { sitemapDestinations } from "@/lib/site-map";
import { MOBILE_MORE_DESTINATIONS } from "@/lib/site-menu";
import { ALL_ENTRIES } from "@aphrody/shenron-config/wiki-launch";

const source = (relative: string) => readFileSync(path.join(import.meta.dir, relative), "utf8");

/** Every registry entry opened to the public: the widest navigation a visitor can get. */
const allOpen = {
  openKeys: ALL_ENTRIES.map((entry) => entry.key),
  access: Object.fromEntries(
    ALL_ENTRIES.map((entry) => [entry.key, { mode: "public" as const, roleIds: [] }]),
  ),
};

describe("public shell navigation", () => {
  for (const [name, cfg] of [
    ["default launch config", null],
    ["every entry open", allOpen],
  ] as const) {
    test(`no admin entry nor internal tool (${name})`, () => {
      const hrefs = publicShellJourneys(cfg).flatMap((journey) =>
        journey.items.map((item) => item.href),
      );
      expect(hrefs.length).toBeGreaterThan(5);
      expect(hrefs.filter(isAdminHref)).toEqual([]);
      expect(hrefs.filter((href) => SHELL_HIDDEN_HREFS.has(href))).toEqual([]);
      expect(hrefs).toContain("/wiki/characters");
      expect(hrefs).toContain("/card-warriors");
      const jeuxJourney = publicShellJourneys(cfg).find((j) => j.key === "jeux");
      expect(jeuxJourney?.items.map((item) => item.href)).toContain("/card-warriors");
    });
  }

  test("static shell navigation adds no admin entry", () => {
    for (const file of [
      "../src/components/SiteShell.tsx",
      "../src/components/SiteShellClient.tsx",
    ]) {
      const code = source(file);
      expect(code).not.toMatch(/href=\{?["']\/admin|["']\/admin\//);
    }
    expect(source("../src/components/SiteShell.tsx")).not.toMatch(/isAdmin/);
  });

  test("the administration keeps its own navigation", () => {
    const layout = source("../src/app/admin/layout.tsx");
    expect(layout).toContain("AdminSidebar");
    expect(source("../src/components/admin/AdminSidebar.tsx")).toContain("ShellContextNav");
  });

  test("gallery and assets stay staff-gated in sidebar and excluded from public sitemap", () => {
    const sitemapHrefs = sitemapDestinations().map((dest) => dest.href);
    expect(sitemapHrefs).not.toContain("https://dbmedia.fun/gallery");
    expect(sitemapHrefs).not.toContain("https://tv.dragonballfr.com/gallery");
    expect(sitemapHrefs).not.toContain("/assets");

    const shellItems = publicShellJourneys(null).flatMap((journey) => journey.items);
    const galleryItem = shellItems.find((i) => i.href === "https://dbmedia.fun/gallery");
    const assetsItem = shellItems.find((i) => i.href === "/assets");
    expect(galleryItem?.staff).toBe(true);
    expect(assetsItem?.staff).toBe(true);

    const mobileHrefs = MOBILE_MORE_DESTINATIONS.map((dest) => dest.href);
    expect(mobileHrefs).not.toContain("https://dbmedia.fun/gallery");
    expect(mobileHrefs).not.toContain("https://tv.dragonballfr.com/gallery");
    expect(mobileHrefs).not.toContain("/assets");
  });
});
