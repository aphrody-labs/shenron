"use client";

import { useState } from "react";
import { Horloge } from "@aphrody/shenron-ui/icones";
import type { ResolvedTimelineItem } from "@aphrody/shenron-config/chronology";
import type { TimelineEvent } from "@/lib/db-universe";
import { ChronologyTimeline } from "@/components/wiki/ChronologyTimeline";
import { AgeTimeline } from "@/components/wiki/AgeTimeline";
import { onTablistKeyDown } from "@/lib/tablist-keys";

export function ChronologieTabs({
  mediaItems,
  ageEvents,
}: {
  mediaItems: ResolvedTimelineItem[];
  ageEvents: TimelineEvent[];
}) {
  const [activeTab, setActiveTab] = useState<"media" | "ages">("media");

  return (
    <div className="space-y-6">
      {/* Switcher de mode de chronologie */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div
          role="tablist"
          tabIndex={0}
          aria-label="Mode d’affichage de la chronologie"
          onKeyDown={onTablistKeyDown}
          className="flex rounded-xl bg-white/5 p-1 border border-white/10 max-w-fit"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "media"}
            tabIndex={activeTab === "media" ? 0 : -1}
            onClick={() => setActiveTab("media")}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
              activeTab === "media" ? "bg-dbz-orange text-black" : "text-white/75 hover:text-white"
            }`}
          >
            Ordre des Œuvres ({mediaItems.length} médias)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ages"}
            tabIndex={activeTab === "ages" ? 0 : -1}
            onClick={() => setActiveTab("ages")}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
              activeTab === "ages" ? "bg-dbz-orange text-black" : "text-white/75 hover:text-white"
            }`}
          >
            <Horloge aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            Chronologie des Âges ({ageEvents.length} repères Daizenshuu)
          </button>
        </div>

        <div className="text-xs text-white/70">
          {activeTab === "media"
            ? "Ordre de visionnage et de lecture recommandé."
            : "Calendrier diégétique officiel en Âges (エイジ)."}
        </div>
      </div>

      {activeTab === "media" ? (
        <ChronologyTimeline items={mediaItems} />
      ) : (
        <AgeTimeline events={ageEvents} />
      )}
    </div>
  );
}
