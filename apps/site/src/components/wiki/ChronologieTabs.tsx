"use client";

import { useState } from "react";
import type { ResolvedTimelineItem } from "@aphrody/shenron-config/chronology";
import type { TimelineAtlas, TimelineEvent } from "@aphrody/shenron-api/contract";
import { ChronologyTimeline } from "@/components/wiki/ChronologyTimeline";
import { AgeTimeline } from "@/components/wiki/AgeTimeline";
import { useT } from "@/components/T";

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

  return (
    <div className="space-y-6">
      {/* Switcher de mode de chronologie */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex rounded-xl bg-white/5 p-1 border border-white/10 max-w-fit">
          <button
            type="button"
            onClick={() => setActiveTab("ages")}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "ages"
                ? "bg-orange-600 text-white shadow-md shadow-orange-950/40"
                : "text-white/60 hover:text-white"
            }`}
          >
            ⏳ {t("wikiTimeline.tabInteractive")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("media")}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "media"
                ? "bg-orange-600 text-white shadow-md shadow-orange-950/40"
                : "text-white/60 hover:text-white"
            }`}
          >
            📺 {t("wikiTimeline.tabMedia", { count: mediaItems.length })}
          </button>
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
