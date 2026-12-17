"use client";
import { onTablistKeyDown } from "@/lib/tablist-keys";

import { useState } from "react";
import { HelpCircle, Quote, Radar } from "lucide-react";
import { useT } from "@/components/T";
import type { DailyQuizEntry } from "@/data/home-daily-quiz";
import { HomeDailyQuiz } from "./HomeDailyQuiz";
import { HomeDailyQuote } from "./HomeDailyQuote";
import { HomeSpotlightHub } from "./HomeSpotlightHub";
import type { FeaturedTechnique } from "./types";
import { focusRing } from "./ui";

type DailyTab = "quiz" | "quote" | "spotlight";

const EMPTY_TECHNIQUES: FeaturedTechnique[] = [];

const TABS: ReadonlyArray<{ id: DailyTab; labelKey: string; Icon: typeof HelpCircle }> = [
  { id: "quiz", labelKey: "accueil.dailyHub.tabs.quiz", Icon: HelpCircle },
  { id: "quote", labelKey: "accueil.dailyHub.tabs.quote", Icon: Quote },
  { id: "spotlight", labelKey: "accueil.dailyHub.tabs.spotlight", Icon: Radar },
];

/**
 * Hub Quotidien DBFR : regroupe le Défi du jour, la Citation des archives
 * et la Technique / Dragon Radar dans un seul bloc à onglets sous le Hero.
 */
export function HomeDailyHub({
  dailyQuoteIndex = 0,
  dailyQuizQuestions,
  dailyQuizBankSize,
  featuredTechniques = EMPTY_TECHNIQUES,
}: {
  dailyQuoteIndex?: number;
  dailyQuizQuestions?: DailyQuizEntry[];
  dailyQuizBankSize?: number;
  featuredTechniques?: FeaturedTechnique[];
}) {
  const t = useT();
  const [tab, setTab] = useState<DailyTab>("quiz");

  return (
    <section
      id="quotidien"
      aria-labelledby="home-daily-hub-title"
      className="mx-auto w-full max-w-[var(--shell-max,80rem)]"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[0.6875rem] font-extrabold uppercase tracking-[0.2em] text-amber-300">
            {t("accueil.dailyHub.eyebrow")}
          </p>
          <h2
            id="home-daily-hub-title"
            className="font-display text-lg font-extrabold text-white sm:text-xl"
          >
            {t("accueil.dailyHub.title")}
          </h2>
        </div>

        <div
          role="tablist"
          onKeyDown={onTablistKeyDown}
          aria-label={t("accueil.dailyHub.tablistLabel")}
          className="mobile-scroll-x inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-white/12 bg-dbz-card/85 p-1 backdrop-blur-md"
        >
          {TABS.map(({ id, labelKey, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`daily-tab-${id}`}
                aria-selected={active}
                aria-controls={`daily-panel-${id}`}
                onClick={() => setTab(id)}
                className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-extrabold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] motion-reduce:transition-none ${
                  active
                    ? "bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold text-black shadow-[0_4px_14px_-4px_rgba(254,134,72,0.55)]"
                    : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                } ${focusRing}`}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{t(labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div id={`daily-panel-${tab}`} role="tabpanel" aria-labelledby={`daily-tab-${tab}`}>
        {tab === "quiz" && (
          <HomeDailyQuiz initialQuestions={dailyQuizQuestions} totalBankSize={dailyQuizBankSize} />
        )}
        {tab === "quote" && <HomeDailyQuote initialIndex={dailyQuoteIndex} />}
        {tab === "spotlight" && (
          <HomeSpotlightHub
            techniques={featuredTechniques}
            initialTechniqueIndex={dailyQuoteIndex}
          />
        )}
      </div>
    </section>
  );
}
