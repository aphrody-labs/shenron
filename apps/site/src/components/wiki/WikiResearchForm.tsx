"use client";
import { useTranslations } from "next-intl";
import styles from "./wiki-research.module.css";

export function WikiResearchForm({ query }: { query: string }) {
  const t = useTranslations("wikiResearch");
  return (
    <search className={styles.search}>
      <form action="/wiki/search" method="get">
        <label htmlFor="wiki-research-query">{t("query")}</label>
        <div className={styles.inputRow}>
          <input
            id="wiki-research-query"
            name="q"
            type="search"
            minLength={2}
            maxLength={200}
            defaultValue={query}
            placeholder={t("placeholder")}
            required
          />
          <button type="submit">{t("submit")}</button>
        </div>
      </form>
    </search>
  );
}
