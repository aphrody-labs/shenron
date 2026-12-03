"use client";

/**
 * Translated leaves of the news pages (`/news`, `/news/[slug]`, `/news/feed`,
 * `/news/theme/[tag]`, `/faq/[slug]`).
 *
 * Those pages are cached server components: they cannot read the reader's
 * locale. Text nodes go through `<T>`, but a string prop (a card badge, an
 * `aria-label`, a `title`, a plural count) needs `useTranslations`, so each of
 * these elements lives here, in a client leaf that the server renders in
 * French and that switches language at hydration.
 */
import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { DomainBar } from "@/components/kit/DomainBar";
import { MangaCard, SocialCounts } from "@/components/kit/MangaCard";
import { LikeButton } from "@/components/social/LikeButton";
import type { DomainKey } from "@/lib/domains";

/** Staff bridge to the back office, with its translated action label. */
export function NewsDomainBar({
  domain,
  href,
  action,
  className,
}: {
  domain: DomainKey;
  href: string;
  action: "writeArticle" | "editArticle" | "editFaq";
  className?: string;
}) {
  const t = useTranslations();
  const label =
    action === "writeArticle"
      ? t("communaute.news.writeArticle")
      : action === "editArticle"
        ? t("communaute.news.editArticle")
        : t("faq.editPost");
  return <DomainBar domain={domain} className={className} actions={[{ href, label }]} />;
}

/** News card whose badge is a translated label ("Article", "À la une"). */
export function NewsCard({
  badge,
  ...props
}: Omit<ComponentProps<typeof MangaCard>, "badge"> & { badge: "article" | "featured" }) {
  const t = useTranslations("communaute.news");
  return (
    <MangaCard {...props} badge={badge === "article" ? t("badgeArticle") : t("badgeFeatured")} />
  );
}

/** Card counters, with the translated empty-state label. */
export function NewsSocialCounts({ likes, comments }: { likes: number; comments: number }) {
  const t = useTranslations("communaute.news");
  return <SocialCounts likes={likes} comments={comments} emptyLabel={t("firstComment")} />;
}

/** Tally line of the news index: editorial articles, live feeds, official news. */
export function EditorialTally({
  total,
  live,
  official,
}: {
  total: number;
  live: number;
  official: number;
}) {
  const t = useTranslations("communaute.news");
  return (
    <>
      {t("editorialCount", { count: total })}
      {live > 0 && ` · ${t("liveFeeds", { count: live })}`}
      {official > 0 && ` · ${t("officialNews", { count: official })}`}
    </>
  );
}

/** "12 articles" — the count of a theme page. */
export function ArticleCount({ count }: { count: number }) {
  const t = useTranslations("communaute.news");
  return <>{t("articleCount", { count })}</>;
}

/** Like button and discussion tally under an article. */
export function ArticleLikeBar({
  target,
  initialLikes,
  callbackURL,
  total,
}: {
  target: string;
  initialLikes: number;
  callbackURL: string;
  total: number;
}) {
  const t = useTranslations("communaute.news");
  return (
    <>
      <LikeButton
        target={target}
        initialLikes={initialLikes}
        callbackURL={callbackURL}
        label={t("likeArticle")}
      />
      <span className="text-[0.875rem] tabular-nums text-[color:var(--ed-ink-muted)]">
        {total > 0 ? t("discussionCount", { count: total }) : t("discussionEmpty")}
      </span>
    </>
  );
}

/** RSS link of the discussions feed, with its translated tooltip. */
export function FeedRssLink() {
  const t = useTranslations("communaute.news");
  return (
    <a
      href="/news/rss.xml"
      className="toriyama-btn-secondary !text-[0.75rem]"
      title={t("rssTitle")}
    >
      {t("rss")}
    </a>
  );
}
