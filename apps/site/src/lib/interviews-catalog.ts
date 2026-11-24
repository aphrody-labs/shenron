// SPDX-License-Identifier: Apache-2.0
import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { InterviewIndexEntry, InterviewRecord } from "./interview-types";

const DATA_DIR = fs.existsSync(path.join(process.cwd(), "src/data/interviews"))
  ? path.join(process.cwd(), "src/data/interviews")
  : path.join(process.cwd(), "apps/site/src/data/interviews");
const INDEX_PATH = path.join(DATA_DIR, "index.json");
const BY_SLUG_DIR = path.join(DATA_DIR, "fiches");

let cachedIndex: InterviewIndexEntry[] | null = null;

export function getAllInterviews(): InterviewIndexEntry[] {
  if (cachedIndex) return cachedIndex;
  if (!fs.existsSync(INDEX_PATH)) return [];
  const raw = fs.readFileSync(INDEX_PATH, "utf8");
  cachedIndex = JSON.parse(raw) as InterviewIndexEntry[];
  return cachedIndex;
}

export function getInterviewBySlug(slug: string): InterviewRecord | null {
  if (!/^[a-z0-9-]+$/i.test(slug)) return null;
  const filePath = path.join(BY_SLUG_DIR, `${slug}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as InterviewRecord;
}
