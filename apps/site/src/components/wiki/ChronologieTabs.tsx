// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ResolvedTimelineItem } from "@aphrody/shenron-config/chronology";
import type { TimelineAtlas, TimelineEvent } from "@aphrody/shenron-api/contract";
import { RecursiveTimelineCanvas } from "@/components/wiki/RecursiveTimelineCanvas";

const EMPTY_SAGAS: TimelineAtlas["sagas"] = [];
const EMPTY_ARCS: TimelineAtlas["arcs"] = [];

/**
 * Chronologie unifiée : fusionne la Frise Canvas Multivers interactive récursive,
 * le catalogue illustré (épisodes, films, manga), les repères Chōzenshū 4 & Daizenshuu 7
 * et les Sagas & Arcs dans une seule vue synchronisée (zéro duplication d'onglets).
 */
export function ChronologieTabs({
  mediaItems,
  ageEvents,
  sagas = EMPTY_SAGAS,
  arcs = EMPTY_ARCS,
}: {
  mediaItems: ResolvedTimelineItem[];
  ageEvents: TimelineEvent[];
  sagas?: TimelineAtlas["sagas"];
  arcs?: TimelineAtlas["arcs"];
}) {
  return (
    <RecursiveTimelineCanvas
      mediaItems={mediaItems}
      ageEvents={ageEvents}
      sagas={sagas}
      arcs={arcs}
    />
  );
}
