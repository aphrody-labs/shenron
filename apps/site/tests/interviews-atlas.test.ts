// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { InterviewRecord } from "../src/lib/interview-types";

const atlasContent = readFileSync(
  join(import.meta.dir, "../src/components/wiki/InterviewsAtlas.tsx"),
  "utf8",
);
const detailContent = readFileSync(
  join(import.meta.dir, "../src/components/wiki/InterviewDetailView.tsx"),
  "utf8",
);
const slugPageContent = readFileSync(
  join(import.meta.dir, "../src/app/wiki/interviews/[slug]/page.tsx"),
  "utf8",
);
const searchRouteContent = readFileSync(
  join(import.meta.dir, "../src/app/api/interviews/search/route.ts"),
  "utf8",
);

describe("InterviewsAtlas & Fiches /wiki/interviews/[slug]", () => {
  test("InterviewsAtlas expose la double recherche (titre + contenu), filtres précis (année, mois, staff, type) et décennie", () => {
    expect(atlasContent).toContain("titleQuery");
    expect(atlasContent).toContain("contentQuery");
    expect(atlasContent).toContain("yearFilter");
    expect(atlasContent).toContain("monthFilter");
    expect(atlasContent).toContain("staffFilter");
    expect(atlasContent).toContain("sourceCatFilter");
    expect(atlasContent).toContain("roleFilter");
    expect(atlasContent).toContain("decadeFilter");
    expect(atlasContent).toContain("onlyJa");
    expect(atlasContent).toContain("onlyVideo");
    expect(atlasContent).toContain("/wiki/interviews/${item.slug}");
    expect(atlasContent).toContain("/api/interviews/search");
    expect(searchRouteContent).toContain("getAllInterviewRecords");
  });

  test("InterviewDetailView gère le lecteur YouTube et les onglets trilingues JA/EN/FR/Comparatif", () => {
    expect(detailContent).toContain("youtube-nocookie.com/embed/");
    expect(detailContent).toContain('aria-selected={activeTab === "fr"}');
    expect(detailContent).toContain('aria-selected={activeTab === "ja"}');
    expect(detailContent).toContain('aria-selected={activeTab === "en"}');
    expect(detailContent).toContain('aria-selected={activeTab === "compare"}');
    expect(detailContent).toContain("<figure");
  });

  test("La page fiche affiche les sources originales et utilise WikiDetailPage", () => {
    expect(slugPageContent).toContain("WikiDetailPage");
    expect(slugPageContent).toContain("wiki.interviewDetail.originalSources");
    expect(slugPageContent).toContain("generateStaticParams");
  });

  test("Le catalogue généré contient toutes les fiches dont oricon-52419 en JA/EN/FR, sans liens sociaux ni titres JP", () => {
    const all = JSON.parse(
      readFileSync(join(import.meta.dir, "../src/data/interviews/all.json"), "utf8"),
    ) as InterviewRecord[];
    expect(all.length).toBeGreaterThanOrEqual(450);

    const jpRe = /[\u3040-\u30ff\u4e00-\u9faf]/;
    const badSrcRe =
      /patreon\.com|tiktok\.com|twitter\.com|x\.com\/|facebook\.com|instagram\.com|ko-fi\.com|discord\.gg/i;

    for (const item of all) {
      expect(jpRe.test(item.titleFr)).toBe(false);
      expect(item.hasFr).toBe(true);
      if (item.textEn && item.textFr) {
        expect(item.textFr.slice(0, 120)).not.toBe(item.textEn.slice(0, 120));
      }
      for (const s of item.sources) {
        expect(badSrcRe.test(s.url ?? "")).toBe(false);
      }
    }

    const shinBudokai = all.find((x) => x.slug === "shin-budokai-designer-diary");
    expect(shinBudokai).toBeDefined();
    expect(Boolean(shinBudokai?.image)).toBe(true);

    const sdbh = all.find((x) => x.slug === "sdbh-prison-planet-nozawa-yamaguchi");
    expect(sdbh).toBeDefined();
    expect(sdbh?.hasJa).toBe(true);
    expect(sdbh?.hasFr).toBe(true);

    const oricon = all.find((x) => x.slug === "oricon-52419");
    expect(oricon).toBeDefined();
    expect(oricon?.hasJa).toBe(true);
    expect(oricon?.hasEn).toBe(true);
    expect(oricon?.hasFr).toBe(true);
    expect(oricon?.sources.some((s) => s.url === "https://www.oricon.co.jp/special/52419/")).toBe(
      true,
    );
  });
});
