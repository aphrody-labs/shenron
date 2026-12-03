"use client";

import Link from "next/link";
import { BookOpen, Compass, FilePenLine, GitPullRequestArrow, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import styles from "./wiki-contribution-journey.module.css";

const icons = [Compass, BookOpen, FilePenLine, GitPullRequestArrow];

export function ContributionJourneyText({
  name,
  table,
}: {
  name?: "workshopsUnavailable" | "contributorsUnavailable";
  table?: string;
}) {
  const t = useTranslations("wikiContributionJourney");
  if (table) return t.has(`workshops.${table}`) ? t(`workshops.${table}`) : table;
  return name ? t(name) : null;
}

export function WikiContributionJourney() {
  const t = useTranslations("wikiContributionJourney");
  const steps = t.raw("steps") as { title: string; body: string }[];
  return (
    <section className={styles.journey} aria-labelledby="contribution-journey-title">
      <div className={styles.intro}>
        <span className={styles.eyebrow}>{t("label")}</span>
        <h2 id="contribution-journey-title">{t("title")}</h2>
        <p>{t("description")}</p>
        <div className={styles.actions}>
          <Link href="/wiki/search">
            {t("explore")}
            <ArrowUpRight aria-hidden="true" size={18} />
          </Link>
          <a href="#my-contributions">{t("track")}</a>
          <Link href="/wiki/canon">{t("sources")}</Link>
        </div>
      </div>
      <ol className={styles.steps}>
        {steps.map((step, index) => {
          const Icon = icons[index]!;
          return (
            <li key={step.title}>
              <div className={styles.stepHeading}>
                <Icon aria-hidden="true" size={22} />
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              </div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
