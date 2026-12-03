"use client";

import { useTranslations } from "next-intl";

/** "by <author> · N ranked cards" under a tier list title, in the reader's language. */
export function TierlistByline({ author, count }: { author: string | null; count: number }) {
  const t = useTranslations("tierlists");
  return (
    <>
      {t.rich("byline", {
        author: author ?? t("anonymousAuthor"),
        count,
        strong: (chunks) => <strong className="text-white/80">{chunks}</strong>,
      })}
    </>
  );
}
