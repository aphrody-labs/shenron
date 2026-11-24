// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { InterviewIndexEntry, InterviewRecord } from "../src/lib/interview-types";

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

describe("InterviewsAtlas & Fiches /wiki/interviews/[slug]", () => {
  test("InterviewsAtlas expose la recherche, les filtres par rôle, décennie, VO JA et YouTube", () => {
    expect(atlasContent).toContain("roleFilter");
    expect(atlasContent).toContain("decadeFilter");
    expect(atlasContent).toContain("onlyJa");
    expect(atlasContent).toContain("onlyVideo");
    expect(atlasContent).toContain("/wiki/interviews/${item.slug}");
  });

  test("InterviewDetailView gère le lecteur YouTube et les onglets trilingues JA/EN/FR/Comparatif", () => {
    expect(detailContent).toContain("youtube-nocookie.com/embed/");
    expect(detailContent).toContain('aria-selected={activeTab === "fr"}');
    expect(detailContent).toContain('aria-selected={activeTab === "ja"}');
    expect(detailContent).toContain('aria-selected={activeTab === "en"}');
    expect(detailContent).toContain('aria-selected={activeTab === "compare"}');
  });

  test("La page fiche affiche les sources originales et utilise WikiDetailPage", () => {
    expect(slugPageContent).toContain("WikiDetailPage");
    expect(slugPageContent).toContain("Sources originales");
    expect(slugPageContent).toContain("generateStaticParams");
  });

  test("Le catalogue généré contient toutes les fiches dont oricon-52419 en JA/EN/FR", () => {
    const index = JSON.parse(
      readFileSync(join(import.meta.dir, "../src/data/interviews/index.json"), "utf8"),
    ) as InterviewIndexEntry[];
    expect(index.length).toBeGreaterThanOrEqual(440);
    const oricon = JSON.parse(
      readFileSync(
        join(import.meta.dir, "../src/data/interviews/fiches/oricon-52419.json"),
        "utf8",
      ),
    ) as InterviewRecord;
    expect(oricon.hasJa).toBe(true);
    expect(oricon.hasEn).toBe(true);
    expect(oricon.hasFr).toBe(true);
    expect(oricon.sources.some((s) => s.url === "https://www.oricon.co.jp/special/52419/")).toBe(
      true,
    );
  });
});
