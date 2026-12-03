"use client";

/**
 * The action row of `EntityParticipation`: like, correction link and thread
 * hint. A client island because its labels follow the reader's language while
 * the host entry page stays in the CDN cache (no locale read on the server).
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LikeButton } from "@/components/social/LikeButton";

export function EntityParticipationBar({
  target,
  initialLikes,
  path,
  name,
  contributeHref,
  total,
}: {
  target: string;
  initialLikes?: number;
  path: string;
  /** Entity name, for the like button's accessible label. */
  name?: string;
  contributeHref: string | null;
  /** Message count when the first page was prefetched, `null` otherwise. */
  total: number | null;
}) {
  const t = useTranslations("social.participation");
  const tKit = useTranslations("kit.contribute");
  return (
    <div className="flex flex-wrap items-center gap-4">
      <LikeButton
        target={target}
        initialLikes={initialLikes}
        callbackURL={path}
        label={name ? t("likeNamed", { name }) : t("likeEntry")}
      />
      {contributeHref && (
        <Link
          href={contributeHref}
          className="toriyama-btn-secondary !text-[0.75rem]"
          title={t("contributeTitle")}
        >
          {tKit("cta")}
        </Link>
      )}
      <p className="text-[0.8125rem] text-white/45">
        {/* Without prefetch, the count is the thread's own, shown in its
            header: announcing another one here could contradict it. */}
        {total !== null
          ? total > 0
            ? t("messageCount", { count: total })
            : t("openThread")
          : t("threadBelow")}
      </p>
    </div>
  );
}
