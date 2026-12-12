// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import type { ReactNode } from "react";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { T } from "@/components/T";
import { WikiImg } from "@/components/wiki/WikiImg";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import type { ChronologicalHistoryEntry } from "@/lib/character-history-chronology";

/**
 * Rend un titre de section chronologique en convertissant les liens Markdown
 * inline `[Texte](/wiki/...)` en vrais liens cliquables (et en retirant `**`).
 */
function renderHistoryHeading(raw: string): ReactNode {
  const cleaned = raw.replace(/\*\*([^*]+)\*\*/g, "$1").trim();
  const linkRe = /\[([^\]]+)\]\((\/[^\s)]+)\)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = linkRe.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      parts.push(cleaned.slice(lastIndex, match.index));
    }
    const label = match[1]!;
    const href = match[2]!;
    parts.push(
      <Link
        key={`hl-${keyIdx++}`}
        href={href}
        className="text-dbz-amber underline decoration-dbz-amber/40 underline-offset-4 transition-colors hover:text-dbz-orange hover:decoration-dbz-orange"
      >
        {label}
      </Link>,
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < cleaned.length) {
    parts.push(cleaned.slice(lastIndex));
  }
  return parts.length > 0 ? parts : cleaned;
}

export function CharacterHistoryTimeline({
  entries,
  access = null,
  winnerLabel = "Vainqueur",
  winnerUnknownLabel = "Indéterminé",
  detailsLabel = "Voir le combat →",
  battlesHeading = "Affrontements de cette période",
}: {
  entries: readonly ChronologicalHistoryEntry[];
  access?: AccessSnapshot | null;
  winnerLabel?: string;
  winnerUnknownLabel?: string;
  detailsLabel?: string;
  battlesHeading?: string;
}) {
  if (entries.length === 0) return null;

  return (
    <div className="relative space-y-8 pl-6 sm:pl-9">
      {/* Rail chronologique énergétique */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-4 left-2.5 top-3 w-0.5 bg-gradient-to-b from-dbz-orange via-amber-400/50 to-dbz-red/60 sm:left-3.5"
      />

      {entries.map((entry, idx) => (
        <section key={entry.id} className="relative">
          {/* Nœud de saga sur le rail */}
          <span
            aria-hidden="true"
            className="absolute -left-[22px] top-5 flex size-5 items-center justify-center rounded-full border-2 border-dbz-orange bg-dbz-bg shadow-[0_0_12px_rgba(255,128,0,0.45)] sm:-left-[30px] sm:size-6"
          >
            <span className="size-2 rounded-full bg-dbz-orange" />
          </span>

          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.045] via-dbz-card/85 to-black/65 p-5 shadow-xl transition-colors hover:border-dbz-orange/35 sm:p-6 space-y-5">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-scouter text-[11px] font-bold tracking-widest text-white/45">
                  #{String(idx + 1).padStart(2, "0")}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${entry.era.badgeColor}`}
                >
                  {entry.era.label}
                </span>
              </div>
              {entry.battles.length > 0 && (
                <span className="rounded-full border border-dbz-red/35 bg-dbz-red/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-red">
                  {entry.battles.length}{" "}
                  <T
                    k={
                      entry.battles.length > 1
                        ? "wikiAdminUi.battlePlural"
                        : "wikiAdminUi.battleSingular"
                    }
                  />
                </span>
              )}
            </header>

            {entry.heading && (
              <h3 className="font-saiyan text-xl uppercase tracking-wide text-white sm:text-2xl">
                {renderHistoryHeading(entry.heading)}
              </h3>
            )}

            {entry.body && (
              <div className="prose prose-invert max-w-none text-sm leading-relaxed text-white/85 sm:text-[15px]">
                <WikiMarkdown body={entry.body} />
              </div>
            )}

            {entry.battles.length > 0 && (
              <div className="space-y-3 border-t border-white/10 pt-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-dbz-red/90">
                  {battlesHeading}
                </p>
                <div className="grid grid-cols-1 gap-3.5">
                  {entry.battles.map((b, bIdx) => (
                    <ClientGatedWrap
                      key={`${b.slug}-${b.id ?? bIdx}`}
                      access={access}
                      href="/wiki/events"
                      className={`dbz-panel group relative overflow-hidden border-dbz-red/25 transition-all hover:border-dbz-red/60 ${b.image ? "min-h-36" : "p-4"}`}
                    >
                      {b.image && (
                        <div className="pointer-events-none absolute inset-y-0 left-0 w-[42%] sm:w-[36%]">
                          <WikiImg
                            src={b.image}
                            alt={b.imageAlt || b.title}
                            className="h-full w-full object-cover object-top opacity-70 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-dbz-bg/55 to-dbz-bg" />
                        </div>
                      )}
                      <div
                        className={`relative z-10 flex h-full flex-col justify-between ${b.image ? "min-h-36 py-3.5 pl-[36%] pr-4 sm:pl-[32%] sm:pr-5" : ""}`}
                      >
                        <div>
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-dbz-red">
                            <span>{b.series}</span>
                            {b.location && <span className="text-white/45">{b.location}</span>}
                          </div>
                          <h4 className="font-saiyan text-base text-white transition-colors group-hover:text-dbz-red sm:text-lg">
                            {b.title}
                          </h4>
                          {b.climaxSummary && (
                            <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-white/75">
                              {b.climaxSummary}
                            </p>
                          )}
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px]">
                          <span className="text-white/55">
                            {winnerLabel}{" "}
                            <strong className="text-white">
                              {b.winnerName || winnerUnknownLabel}
                            </strong>
                          </span>
                          <span className="font-bold text-dbz-red transition-transform group-hover:translate-x-0.5">
                            {detailsLabel}
                          </span>
                        </div>
                      </div>
                    </ClientGatedWrap>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
