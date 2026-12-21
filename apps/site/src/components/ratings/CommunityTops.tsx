"use client";

/**
 * Podium Top 3 communautaires — onglets par série / type.
 * Encourage les notes : place libre + lien vers les grilles d'épisodes/films/jeux.
 *
 * La marche (ordre `PODIUM_ORDER`, médailles, badge de rang) vient de `Podium` :
 * le Panthéon des guerriers de `/rankings` pose exactement la même.
 */
import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Etoile, Trophee } from "@aphrody/shenron-ui/icones";
import { T } from "@/components/T";
import { WikiImg } from "@/components/wiki/WikiImg";
import {
  COMMUNITY_TOP_LIMIT,
  type CommunityTopBoard,
  type CommunityTopEntry,
  type CommunityTopsPayload,
} from "@/lib/community-tops";
import { onTablistKeyDown } from "@/lib/tablist-keys";
import { Podium, PodiumCard, PodiumEmpty, type PodiumRank } from "./Podium";

/** Ordre de la marche (2e, 1er, 3e), partagé avec le Panthéon de `/rankings`. */
export { PODIUM_ORDER } from "./Podium";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere";

/** Title and subtitle of an entry, composed in the reader's language. */
function useEntryText(): (entry: CommunityTopEntry) => { title: string; subtitle: string } {
  const t = useTranslations("communaute.classements.entry");
  const subtitleText = (sub: CommunityTopEntry["subtitle"]): string => {
    switch (sub.kind) {
      case "episode":
        return sub.number != null
          ? t("episodeNumbered", { series: sub.series, number: sub.number })
          : sub.series || t("episode");
      case "movie":
        return sub.series ?? t("movie");
      case "game":
        return sub.platforms ?? t("game");
      case "arc":
        if (sub.order == null) return sub.nameJa ?? t("arc");
        return sub.nameJa
          ? t("arcOrderJa", { order: sub.order, nameJa: sub.nameJa })
          : t("arcOrder", { order: sub.order });
    }
  };
  return (entry) => {
    const sub = entry.subtitle;
    const number = sub.kind === "episode" && sub.number != null ? sub.number : entry.id;
    return { title: entry.title || t("episodeTitle", { number }), subtitle: subtitleText(sub) };
  };
}

function TopEntryCard({
  board,
  rank,
  compact,
}: {
  board: CommunityTopBoard;
  rank: PodiumRank;
  compact: boolean;
}) {
  const entryText = useEntryText();
  const entry = board.entries.find((e) => e.rank === rank);
  // On the home (`compact`), an open spot is not drawn: no empty podium step on the page.
  if (!entry) return compact ? null : <PodiumEmpty rank={rank} href={board.def.browseHref} />;
  const text = entryText(entry);

  const scorePct = Math.max(0, Math.min(100, Math.round((entry.average / 10) * 100)));

  return (
    <PodiumCard rank={rank} href={entry.href}>
      <div className="relative aspect-[2/3] overflow-hidden bg-dbz-bg">
        {entry.image ? (
          <WikiImg
            src={entry.image}
            alt=""
            sizes="(min-width: 1024px) 240px, (min-width: 640px) 32vw, 48vw"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            loading="lazy"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-dbz-orange/15 via-dbz-card to-dbz-bg text-amber-300/30">
            <Trophee className="h-12 w-12" aria-hidden />
          </div>
        )}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/40 to-transparent"
        />
        {/* La moyenne est écrite, pas suggérée : elle est la raison du rang. */}
        <span className="absolute right-2 top-2 z-20 inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-black/80 px-2.5 py-0.5 text-[0.75rem] font-extrabold tabular-nums text-amber-200 backdrop-blur-md">
          <Etoile className="h-3.5 w-3.5 fill-current text-amber-400" aria-hidden />
          {entry.average.toFixed(1)}/10
        </span>
      </div>
      <div className="space-y-1.5 bg-gradient-to-b from-dbz-card to-dbz-bg/95 p-3">
        <p
          className={`line-clamp-2 font-display font-extrabold leading-tight text-white transition-colors group-hover:text-dbz-gold ${
            rank === 1 ? "text-sm sm:text-base" : "text-xs sm:text-sm"
          }`}
        >
          {text.title}
        </p>
        <p className="line-clamp-1 text-[0.6875rem] text-white/60">{text.subtitle}</p>
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div
            className="h-full rounded-full bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold"
            style={{ width: `${scorePct}%` }}
          />
        </div>
        <p className="pt-0.5 text-[0.6875rem] font-medium tabular-nums text-white/65">
          <T
            k={
              entry.count > 1
                ? "communaute.classements.votesMany"
                : "communaute.classements.votesOne"
            }
            values={{ count: entry.count }}
          />
        </p>
      </div>
    </PodiumCard>
  );
}

function TopRunnerUpRow({ entry }: { entry: CommunityTopBoard["entries"][number] }) {
  const text = useEntryText()(entry);
  return (
    <li>
      <Link
        href={entry.href}
        className={`group flex items-center gap-3 rounded-lg border border-white/10 bg-dbz-card/60 px-3 py-2 transition-colors hover:border-dbz-orange/60 hover:bg-dbz-card ${FOCUS}`}
      >
        <span className="inline-flex h-7 w-8 shrink-0 items-center justify-center rounded-md bg-white/8 text-xs font-bold tabular-nums text-white/80">
          #{entry.rank}
        </span>
        <div className="relative h-12 w-9 shrink-0 overflow-hidden rounded bg-dbz-bg">
          {entry.image ? (
            <WikiImg
              src={entry.image}
              alt=""
              sizes="40px"
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-white/20">
              <Trophee className="h-4 w-4" aria-hidden />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white group-hover:text-dbz-orange">
            {text.title}
          </p>
          <p className="truncate text-[0.75rem] text-white/55">{text.subtitle}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5 text-right tabular-nums">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-white">
            <Etoile className="h-3.5 w-3.5 fill-current text-dbz-orange" aria-hidden />
            {entry.average.toFixed(1)}/10
          </span>
          <span className="text-[0.6875rem] font-medium text-white/65">
            <T
              k={
                entry.count > 1
                  ? "communaute.classements.votesMany"
                  : "communaute.classements.votesOne"
              }
              values={{ count: entry.count }}
            />
          </span>
        </div>
      </Link>
    </li>
  );
}

function BoardPodium({ board, compact }: { board: CommunityTopBoard; compact: boolean }) {
  const tb = useTranslations("communaute.classements.boards");
  const top3 = board.entries.filter((e) => e.rank <= 3);
  const rest = board.entries.filter((e) => e.rank > 3);
  const free = Math.max(0, 3 - top3.length);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/12 pb-4">
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-3 text-[clamp(1.125rem,1rem+0.6vw,1.45rem)] font-[850] leading-tight tracking-[-0.02em] text-white">
            <span
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-dbz-orange via-amber-400 to-dbz-gold font-jp text-sm font-black text-black shadow-[0_0_18px_rgba(254,134,72,0.4)]"
            >
              {board.def.kanji}
            </span>
            <span className="bg-gradient-to-r from-white via-white to-amber-200 bg-clip-text text-transparent">
              {tb(`${board.def.id}.title`, { limit: COMMUNITY_TOP_LIMIT })}
            </span>
          </h3>
          <p className="mt-1.5 max-w-xl text-sm text-white/70">{tb(`${board.def.id}.teaser`)}</p>
        </div>
        {board.ratedCount > 0 ? (
          <ul className="flex flex-wrap gap-2 text-xs font-semibold tabular-nums">
            <li className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-white/80">
              <T
                k={
                  board.ratedCount > 1
                    ? "communaute.classements.ratedMany"
                    : "communaute.classements.ratedOne"
                }
                values={{ count: board.ratedCount }}
              />
            </li>
            <li className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-amber-200">
              <T
                k={
                  board.totalVotes > 1
                    ? "communaute.classements.votesMany"
                    : "communaute.classements.votesOne"
                }
                values={{ count: board.totalVotes }}
              />
            </li>
          </ul>
        ) : (
          <p className="text-[0.8125rem] text-white/60">
            <T k="communaute.classements.noVotes" />
          </p>
        )}
      </div>

      {compact && top3.length < 3 ? (
        // Fewer than three ranked entries on the home: a podium would leave its empty steps
        // as blank columns around one card, so the cards sit left-aligned in a plain row.
        <ol className="flex flex-wrap items-start gap-3 sm:gap-5">
          {top3.map((entry) => (
            <li key={entry.rank} className="w-[10.5rem] min-w-0 sm:w-[12.5rem]">
              <TopEntryCard board={board} rank={entry.rank as PodiumRank} compact={compact} />
            </li>
          ))}
        </ol>
      ) : (
        <Podium render={(rank) => <TopEntryCard board={board} rank={rank} compact={compact} />} />
      )}

      {rest.length > 0 && (
        <ol start={4} className="grid gap-2 sm:grid-cols-2">
          {rest.map((entry) => (
            <TopRunnerUpRow key={`${entry.rank}-${entry.id}`} entry={entry} />
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          href={board.def.browseHref}
          className={`inline-flex min-h-11 items-center rounded-full bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold px-5 text-sm font-extrabold text-black shadow-[0_6px_20px_-6px_rgba(254,134,72,0.55)] transition-[transform,filter] duration-150 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${FOCUS}`}
        >
          <T k="communaute.classements.rateCta" />
        </Link>
        {!compact && free > 0 && free < 3 && (
          <p className="text-[0.8125rem] text-white/60">
            <T
              k={
                free > 1
                  ? "communaute.classements.freeLeftMany"
                  : "communaute.classements.freeLeftOne"
              }
              values={{ count: free }}
            />
          </p>
        )}
      </div>
    </div>
  );
}

export function CommunityTops({
  data,
  compact = false,
  showHeader = true,
}: {
  data: CommunityTopsPayload;
  /** Mode home (moins de padding). */
  compact?: boolean;
  showHeader?: boolean;
}) {
  const t = useTranslations("communaute.classements");
  const boards = data.boards;
  const baseId = useId();
  const firstWithVotes = boards.findIndex((b) => b.entries.length > 0);
  const [active, setActive] = useState(
    firstWithVotes >= 0 ? boards[firstWithVotes]!.def.id : (boards[0]?.def.id ?? "global"),
  );

  const board = useMemo(
    () => boards.find((b) => b.def.id === active) ?? boards[0],
    [boards, active],
  );

  if (!board) return null;

  return (
    <div className={compact ? "space-y-4" : "space-y-6"} data-no-advance>
      {showHeader && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[clamp(1.5rem,1.2rem+1.2vw,2rem)] font-[850] leading-tight tracking-[-0.02em] text-white">
              {t("topsHeading")}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-white/65">
              {t("topsIntro")}
              {data.globalVotes > 0 && <> {t("topsTotalVotes", { count: data.globalVotes })}</>}
            </p>
          </div>
          <Link
            href="/rankings"
            className={`inline-flex min-h-11 items-center text-sm font-semibold text-dbz-orange underline-offset-4 hover:underline ${FOCUS}`}
          >
            {t("allRankings")}
          </Link>
        </div>
      )}

      {/* Mobile : une rangée qui défile dans son cadre (onglets sur plusieurs
			    lignes repoussaient le podium sous la ligne de flottaison). */}
      <div
        tabIndex={0}
        className="-mx-[var(--shell-pad,1.5rem)] flex gap-2 overflow-x-auto px-[var(--shell-pad,1.5rem)] pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label={t("pickTop")}
        onKeyDown={onTablistKeyDown}
      >
        {boards.map((b) => {
          const selected = b.def.id === board.def.id;
          return (
            <button
              key={b.def.id}
              type="button"
              role="tab"
              id={`${baseId}-tab-${b.def.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panneau`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(b.def.id)}
              className={`cursor-pointer inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-bold transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.97] motion-reduce:transition-none ${FOCUS} ${
                selected
                  ? "border-amber-300/80 bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold text-black shadow-[0_0_20px_rgba(254,134,72,0.38)]"
                  : "border-white/15 bg-white/[0.04] text-white/75 hover:border-dbz-gold/60 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              <span
                aria-hidden
                className={`font-jp text-xs ${selected ? "font-black text-black/80" : "text-amber-300/80"}`}
              >
                {b.def.kanji}
              </span>
              <span>{t(`boards.${b.def.id}.label`)}</span>
              {b.entries.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[0.6875rem] font-extrabold tabular-nums ${
                    selected ? "bg-black/15 text-black" : "bg-amber-400/15 text-amber-200"
                  }`}
                >
                  ★ {b.entries[0]?.average.toFixed(1)}/10
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${baseId}-panneau`}
        aria-labelledby={`${baseId}-tab-${board.def.id}`}
        className="relative overflow-hidden rounded-2xl border border-amber-300/20 bg-gradient-to-b from-amber-500/[0.08] via-dbz-card/90 to-dbz-bg/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-6"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_65%_75%_at_50%_0%,rgba(251,191,36,0.16),transparent_72%)]"
        />
        <div className="relative z-10">
          <BoardPodium board={board} compact={compact} />
        </div>
      </div>
    </div>
  );
}

/** Variante page complète : tous les boards empilés (sans onglets). */
export function CommunityTopsFull({ data }: { data: CommunityTopsPayload }) {
  return (
    <div className="space-y-6">
      {data.boards.map((board) => (
        <section
          key={board.def.id}
          id={board.def.id}
          className="scroll-mt-24 rounded-lg border border-white/12 p-4 sm:p-6"
        >
          <BoardPodium board={board} compact={false} />
        </section>
      ))}
    </div>
  );
}
