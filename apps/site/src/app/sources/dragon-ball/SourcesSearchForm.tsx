"use client";

import { useTranslations } from "next-intl";
import { CATALOG_SOURCE_KINDS } from "@/lib/catalog-source-query";

/**
 * Search form of /sources/dragon-ball. A client component because its label,
 * placeholder and options are attributes or `<option>` text, which `<T>` cannot
 * fill inside a cached server page.
 */
export function SourcesSearchForm({ q, kind }: { q: string; kind: string }) {
  const t = useTranslations("communaute.sources");
  const tShell = useTranslations("shell");
  return (
    <form
      method="GET"
      className="mt-5 grid gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-[1fr_12rem] lg:grid-cols-[1fr_12rem_auto]"
    >
      <label className="sr-only" htmlFor="sources-query">
        {t("searchLabel")}
      </label>
      <input
        id="sources-query"
        type="search"
        name="q"
        defaultValue={q}
        placeholder={t("searchPlaceholder")}
        className="min-h-11 w-full rounded-lg border border-white/15 bg-black/20 px-3 text-base text-white outline-none placeholder:text-white/35 focus:border-dbz-orange sm:text-sm"
      />
      <select
        name="kind"
        defaultValue={kind}
        aria-label={t("kindLabel")}
        className="min-h-11 rounded-lg border border-white/15 bg-black/20 px-3 text-base text-white outline-none focus:border-dbz-orange sm:text-sm"
      >
        <option value="">{t("allKinds")}</option>
        {CATALOG_SOURCE_KINDS.map((value) => (
          <option key={value} value={value}>
            {t(`kinds.${value}`)}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className="min-h-11 rounded-lg bg-dbz-orange px-5 text-sm font-bold text-black transition hover:bg-dbz-yellow sm:col-span-2 lg:col-span-1"
      >
        {tShell("search")}
      </button>
    </form>
  );
}
