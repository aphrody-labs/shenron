"use client";
// SPDX-License-Identifier: Apache-2.0
import { useTranslations } from "next-intl";
import Link from "next/link";

export function MangaUnavailableNotice({ pageCount }: { pageCount: number }) {
  const t = useTranslations("mangaUi");
  if (pageCount > 0) return null;
  return (
    <aside
      data-reader-unavailable
      className="space-y-2 rounded-xl border border-white/20 bg-card p-4"
    >
      <h2 className="font-display font-semibold">{t("reader.unavailableTitle")}</h2>
      <p className="text-sm text-[var(--muted-foreground)]">{t("reader.unavailableNotice")}</p>
      <Link
        href="/wiki/contribute"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
      >
        {t("reader.suggestSource")}
      </Link>
    </aside>
  );
}
