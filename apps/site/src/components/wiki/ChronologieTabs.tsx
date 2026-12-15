// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { Clock, Swords, Tv } from "lucide-react";
import type { ResolvedTimelineItem } from "@aphrody/shenron-config/chronology";
import type { TimelineAtlas, TimelineEvent } from "@aphrody/shenron-api/contract";
import { ChronologyTimeline } from "@/components/wiki/ChronologyTimeline";
import { AgeTimeline } from "@/components/wiki/AgeTimeline";
import { useT } from "@/components/T";
import { SITE_URL } from "@/lib/config";
import { useMe } from "@/lib/use-me";

const EMPTY_SAGAS: TimelineAtlas["sagas"] = [];
const EMPTY_ARCS: TimelineAtlas["arcs"] = [];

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
  const [activeTab, setActiveTab] = useState<"ages" | "media">("ages");
  const t = useT();
  const me = useMe();

  return (
    <div className="space-y-6">
      {/* Switcher de mode de chronologie */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex shrink-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-xl bg-white/5 p-1 border border-white/10 max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setActiveTab("ages")}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "ages"
                ? "bg-orange-600 text-white shadow-md shadow-orange-950/40"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {t("wikiTimeline.tabInteractive")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("media")}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "media"
                ? "bg-orange-600 text-white shadow-md shadow-orange-950/40"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Tv className="h-3.5 w-3.5" aria-hidden="true" />
            {t("wikiTimeline.tabMedia", { count: mediaItems.length })}
          </button>
          {me?.isAdmin && (
            <a
              href={`${SITE_URL}/wiki/sagas`}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition-all text-white/75 hover:bg-white/10 hover:text-white"
            >
              <Swords className="h-3.5 w-3.5" aria-hidden="true" />
              {t("wikiTimeline.tabSagas")}
            </a>
          )}
        </div>

        <div className="text-xs text-white/50">
          {activeTab === "ages"
            ? t("wikiTimeline.tabInteractiveSub")
            : t("wikiTimeline.tabMediaSub")}
        </div>
      </div>

      {activeTab === "ages" ? (
        <AgeTimeline events={ageEvents} mediaItems={mediaItems} sagas={sagas} arcs={arcs} />
      ) : (
        <ChronologyTimeline items={mediaItems} />
      )}
    </div>
  );
}
