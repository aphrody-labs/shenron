// SPDX-License-Identifier: Apache-2.0
import "server-only";
import allData from "@/data/interviews/all.json";
import type { InterviewIndexEntry, InterviewRecord } from "./interview-types";

const allRecords = allData as InterviewRecord[];
const bySlug = new Map<string, InterviewRecord>(allRecords.map((r) => [r.slug, r]));
const indexEntries: InterviewIndexEntry[] = allRecords.map(
  ({ textJa: _ja, textEn: _en, textFr: _fr, ...entry }) => entry,
);

export function getAllInterviews(): InterviewIndexEntry[] {
  return indexEntries;
}

export function getAllInterviewRecords(): InterviewRecord[] {
  return allRecords;
}

export function getInterviewBySlug(slug: string): InterviewRecord | null {
  return bySlug.get(slug) ?? null;
}
