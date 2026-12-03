"use client";

/**
 * Client leaf of `CommunityRankBadge`: the board name and the detail (also the
 * `title`) are read in the reader's language while the page stays cached.
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { COMMUNITY_TOP_LIMIT, type CommunityRankInfo } from "@/lib/community-tops";
import { RANK_META } from "./Podium";

export function CommunityRankBadgeView({
  info,
  className,
}: {
  info: CommunityRankInfo;
  className: string;
}) {
  const t = useTranslations("communaute.classements");
  const meta = RANK_META[info.rank];
  const detail = t("rankBadgeDetail", {
    board: t(`boards.${info.boardId}.title`, { limit: COMMUNITY_TOP_LIMIT }),
    average: info.average.toFixed(1),
    count: info.count,
  });

  return (
    <Link
      href={info.href}
      title={detail}
      className={`cible-44 inline-flex items-center gap-1.5 rounded-full border-2 bg-black/40 px-2.5 py-1 text-[0.75rem] font-bold text-white transition-colors hover:border-dbz-orange focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere ${meta.border} ${className}`}
    >
      <span
        aria-hidden
        className={`flex h-5 w-5 items-center justify-center rounded-full font-jp text-[0.6875rem] ${meta.badge}`}
      >
        {meta.kanji}
      </span>
      <span>
        #{info.rank} {t(`boards.${info.boardId}.label`)}
      </span>
      <span className="sr-only"> — {detail}</span>
    </Link>
  );
}
