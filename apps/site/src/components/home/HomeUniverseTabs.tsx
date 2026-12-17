"use client";
import { onTablistKeyDown } from "@/lib/tablist-keys";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useT } from "@/components/T";
import { focusRing } from "./ui";

export interface UniverseTabItem {
  id: "personnages" | "sagas" | "bestof";
  label: string;
  subtitle?: string;
  moreHref: string;
  moreLabel: ReactNode;
  content: ReactNode;
}

/**
 * Bloc « Explorer l'univers » condensé : rassemble Personnages, Sagas et Best-Of
 * derrière des onglets instantanés pour éviter d'empiler 3 longues grilles.
 */
export function HomeUniverseTabs({
  tabs,
  topBar,
}: {
  tabs: readonly UniverseTabItem[];
  topBar?: ReactNode;
}) {
  const t = useT();
  const [activeId, setActiveId] = useState<UniverseTabItem["id"]>(tabs[0]?.id ?? "personnages");

  if (tabs.length === 0) return topBar ? <>{topBar}</> : null;

  const current = tabs.find((item) => item.id === activeId) ?? tabs[0]!;

  return (
    <section
      id={current.id}
      aria-labelledby="home-universe-tabs-title"
      className="mx-auto w-full max-w-[var(--shell-max,80rem)] scroll-mt-24"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-extrabold uppercase tracking-[0.2em] text-dbz-gold">
            {t("accueil.universeTabs.eyebrow")}
          </p>
          <h2
            id="home-universe-tabs-title"
            className="font-display text-xl font-extrabold text-white sm:text-2xl"
          >
            {tabs.length > 1 ? t("accueil.universeTabs.title") : current.label}
          </h2>
          {current.subtitle && <p className="mt-0.5 text-sm text-white/65">{current.subtitle}</p>}
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-2.5">
          {tabs.length > 1 && (
            <div
              role="tablist"
              onKeyDown={onTablistKeyDown}
              aria-label={t("accueil.universeTabs.tablistLabel")}
              className="mobile-scroll-x inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-white/12 bg-dbz-card/85 p-1 backdrop-blur-md"
            >
              {tabs.map((item) => {
                const active = item.id === current.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    id={`universe-tab-${item.id}`}
                    aria-selected={active}
                    aria-controls={`universe-panel-${item.id}`}
                    onClick={() => setActiveId(item.id)}
                    className={`min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-xl px-3.5 text-xs font-extrabold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] motion-reduce:transition-none ${
                      active
                        ? "bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold text-black shadow-[0_4px_14px_-4px_rgba(254,134,72,0.5)]"
                        : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                    } ${focusRing}`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          <Link
            href={current.moreHref}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 text-xs font-bold text-amber-200 transition-colors hover:border-dbz-gold/60 hover:bg-white/[0.08] hover:text-white ${focusRing}`}
          >
            <span>{current.moreLabel}</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {topBar && <div className="mb-4">{topBar}</div>}

      <div
        id={`universe-panel-${current.id}`}
        role={tabs.length > 1 ? "tabpanel" : undefined}
        aria-labelledby={tabs.length > 1 ? `universe-tab-${current.id}` : undefined}
      >
        {current.content}
      </div>
    </section>
  );
}
