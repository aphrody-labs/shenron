// SPDX-License-Identifier: Apache-2.0

export type InterviewRole = "auteur" | "seiyu" | "animateur" | "editeur" | "musique" | "autre";

export type InterviewDecade = "1980s" | "1990s" | "2000s" | "2010s" | "2020s" | "unknown";

export interface InterviewParticipant {
  name: string;
  role: InterviewRole;
}

export type InterviewSourceCategory = "databook" | "magazine" | "web" | "video" | "manga" | "other";

export interface InterviewSource {
  label: string;
  url?: string;
  kind: "original_jp" | "english_translation" | "databook" | "video" | "archive";
}

export interface InterviewIndexEntry {
  slug: string;
  titleFr: string;
  titleEn: string;
  titleJa: string | null;
  publication: string;
  publicationType: string;
  sourceCategory?: InterviewSourceCategory;
  date: string | null;
  year: number | null;
  month?: number | null;
  decade: InterviewDecade;
  participants: InterviewParticipant[];
  primaryRole: InterviewRole;
  topics: string[];
  summaryFr: string;
  summaryEn: string;
  youtubeUrl: string | null;
  localVideoUrl?: string | null;
  image: string | null;
  hasJa: boolean;
  hasEn: boolean;
  hasFr: boolean;
  sources: InterviewSource[];
}

export interface InterviewRecord extends InterviewIndexEntry {
  textJa: string | null;
  textEn: string | null;
  textFr: string | null;
}
