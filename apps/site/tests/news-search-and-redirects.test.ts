// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { InterviewRecord } from "../src/lib/interview-types";
import { classifyTextCategories, NEWS_CATEGORIES } from "../src/lib/news-types";
import type { OfficialNewsRecord } from "../src/lib/news-catalog";

const DATA_DIR = join(import.meta.dir, "../src/data");
const interviewsAll = JSON.parse(
  readFileSync(join(DATA_DIR, "interviews/all.json"), "utf8"),
) as InterviewRecord[];
const officialNews = JSON.parse(
  readFileSync(join(DATA_DIR, "news/official-news.json"), "utf8"),
) as OfficialNewsRecord[];
const migratedSlugs = JSON.parse(
  readFileSync(join(DATA_DIR, "news/migrated-interview-slugs.json"), "utf8"),
) as string[];

const proxySrc = readFileSync(join(import.meta.dir, "../src/proxy.ts"), "utf8");
const interviewSlugPageSrc = readFileSync(
  join(import.meta.dir, "../src/app/wiki/interviews/[slug]/page.tsx"),
  "utf8",
);
const newsSlugPageSrc = readFileSync(
  join(import.meta.dir, "../src/app/news/[slug]/page.tsx"),
  "utf8",
);
const newsSearchRouteSrc = readFileSync(
  join(import.meta.dir, "../src/app/api/news/search/route.ts"),
  "utf8",
);

describe("Tri Interviews → News, redirections 308 et recherche d'actualités", () => {
  test("interviews/all.json ne contient plus aucun bulletin WDBN ni actualité migrée", () => {
    const migratedSet = new Set(migratedSlugs);
    expect(migratedSlugs.length).toBeGreaterThanOrEqual(290);
    for (const item of interviewsAll) {
      expect(item.slug.startsWith("wdbn-")).toBe(false);
      expect(migratedSet.has(item.slug)).toBe(false);
    }
    // Le véritable entretien de Toyotarō dans WDBN (site-post-69445) reste dans les interviews
    expect(
      interviewsAll.some(
        (x) => x.slug === "site-post-69445-weekly-dragon-ball-news-toyotaro-interview",
      ),
    ).toBe(true);
  });

  test("official-news.json contient toutes les actualités triées avec catégories et dates ISO", () => {
    expect(officialNews.length).toBe(migratedSlugs.length);
    const validCats = new Set<string>(NEWS_CATEGORIES);
    for (const item of officialNews) {
      expect(item.categories.length).toBeGreaterThan(0);
      for (const c of item.categories) {
        expect(validCats.has(c)).toBe(true);
      }
      expect(validCats.has(item.primaryCategory)).toBe(true);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(item.publishedIso)).toBe(true);
      expect(item.cleanSummaryFr.length).toBeGreaterThan(0);
    }
  });

  test("proxy.ts et /wiki/interviews/[slug] redirigent en 308 vers /news/[slug]", () => {
    expect(proxySrc).toContain("MIGRATED_INTERVIEW_SLUGS");
    expect(proxySrc).toContain('pathname.startsWith("/wiki/interviews/")');
    expect(proxySrc).toContain("permanentTo(request, `/news/${interviewSlug}`)");
    expect(interviewSlugPageSrc).toContain("MIGRATED_INTERVIEW_SLUGS");
    expect(interviewSlugPageSrc).toContain("permanentRedirect(`/news/${slug}`)");
  });

  test("/news/[slug] et /api/news/search servent les actualités officielles", () => {
    expect(newsSlugPageSrc).toContain("getOfficialNewsBySlug");
    expect(newsSlugPageSrc).toContain("OfficialNewsDetail");
    expect(newsSearchRouteSrc).toContain("getAllOfficialNewsRecords");
    expect(newsSearchRouteSrc).toContain("categoryCounts");
  });

  test("classifyTextCategories classe correctement jeux, figurines, manga, anime, cartes et événements", () => {
    expect(
      classifyTextCategories("Nouveau DLC pour Dragon Ball: Sparking! ZERO sur PS5"),
    ).toContain("games");
    expect(
      classifyTextCategories("Figurine S.H.Figuarts Son Goku et loterie Ichiban Kuji"),
    ).toContain("figures");
    expect(
      classifyTextCategories("Sortie du tome 24 du manga Dragon Ball Super dans V-Jump"),
    ).toContain("manga");
    expect(
      classifyTextCategories("Nouvel épisode de l'anime Dragon Ball DAIMA en streaming"),
    ).toContain("anime");
    expect(
      classifyTextCategories("Booster Fusion World et cartes Dragon Ball Super Divers"),
    ).toContain("cards");
    expect(
      classifyTextCategories("Programme du DRAGON BALL Games Battle Hour à Los Angeles"),
    ).toContain("events");
  });
});
