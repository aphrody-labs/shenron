"use client";

/**
 * Note under the saga's episode list: the measured bounds, in the reader's
 * language. A client leaf so the cached saga page stays static.
 */
import { useTranslations } from "next-intl";

export function SagaEpisodesNote({
  series,
  first,
  last,
}: {
  series: string;
  first: number | null;
  last: number | null;
}) {
  const t = useTranslations("wiki.sagaDetail");
  const tm = useTranslations("mediaPlayback");
  return (
    <>
      {t("episodesNote", {
        series,
        from: first === null ? tm("numberUnverified") : `#${first}`,
        to: last === null ? tm("numberUnverified") : String(last),
      })}
    </>
  );
}
