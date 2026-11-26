// SPDX-License-Identifier: Apache-2.0
import "server-only";
import officialNewsData from "@/data/news/official-news.json";
import type { InterviewRecord } from "./interview-types";
import type { NewsCategory, NewsSearchItem } from "./news-types";

export interface OfficialNewsRecord extends InterviewRecord {
  categories: NewsCategory[];
  primaryCategory: NewsCategory;
  publishedIso: string;
  cleanSummaryFr: string;
}

const allOfficialRecords = officialNewsData as OfficialNewsRecord[];
const bySlug = new Map<string, OfficialNewsRecord>(allOfficialRecords.map((r) => [r.slug, r]));

export function getAllOfficialNewsRecords(): OfficialNewsRecord[] {
  return allOfficialRecords;
}

export function getOfficialNewsBySlug(slug: string): OfficialNewsRecord | null {
  return bySlug.get(slug) ?? null;
}

export function toNewsSearchItem(record: OfficialNewsRecord): NewsSearchItem {
  return {
    slug: record.slug,
    title: record.titleFr || record.titleEn,
    excerpt: record.cleanSummaryFr || record.summaryFr || record.titleFr,
    image: record.image ?? null,
    dateLabel: record.date ?? null,
    publishedIso: record.publishedIso,
    year: record.year ?? null,
    source: "official",
    sourceLabel: record.publication || "Dragon Ball Official Site",
    categories: record.categories,
    primaryCategory: record.primaryCategory,
    tags: record.topics ?? [],
    hasVideo: Boolean(record.youtubeUrl || record.localVideoUrl),
  };
}

export function getAllOfficialNewsItems(): NewsSearchItem[] {
  return allOfficialRecords.map(toNewsSearchItem);
}
