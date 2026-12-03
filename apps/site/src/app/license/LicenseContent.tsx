"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { DISCORD_INVITE } from "@/lib/config";

/** Takedown and answer delays are commitments: they live here, not in the catalogue. */
const TAKEDOWN_HOURS = 48;
const ADMIN_ANSWER_HOURS = 24;

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;
const em = (chunks: ReactNode) => <em>{chunks}</em>;
const privacy = (chunks: ReactNode) => <Link href="/privacy">{chunks}</Link>;
const ovh = (chunks: ReactNode) => <a href="https://www.ovhcloud.com/">{chunks}</a>;
const discordDocs = (chunks: ReactNode) => (
  <a href="https://discord.com/developers/docs">{chunks}</a>
);
const adminChannel = (chunks: ReactNode) => <code className="text-dbz-orange">{chunks}</code>;
const external = (href: string) => (chunks: ReactNode) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {chunks}
  </a>
);

/**
 * Body of the licence page. A client component so the cached page still renders
 * in the reader's language, inline links included. `revisionDate` is the instant
 * of the server render (epoch ms), serialized with the cached HTML, so the hydrated
 * text matches it; it is formatted here, in the reader's language.
 */
export function LicenseContent({ revisionDate }: { revisionDate: number }) {
  const t = useTranslations("license");
  const format = useFormatter();
  return (
    <>
      <div className="prose prose-invert prose-headings:font-display prose-headings:font-bold prose-headings:text-white prose-h2:text-[24px] prose-h2:mt-12 prose-h2:mb-4 prose-h2:border-b prose-h2:border-white/10 prose-h2:pb-2 prose-h3:text-[18px] prose-h3:mt-8 prose-p:text-white/75 prose-p:leading-relaxed prose-p:text-[15px] prose-a:text-dbz-orange prose-a:no-underline hover:prose-a:underline prose-strong:text-white prose-li:text-white/75 prose-li:text-[15px] max-w-none">
        <h2>{t("s1")}</h2>
        <p>{t.rich("s1Text", { strong, privacy })}</p>
        <p>{t.rich("s1Affiliation", { strong })}</p>

        <h2>{t("s2")}</h2>
        <p>{t.rich("s2Text", { strong })}</p>
        <ul>
          <li>{t("s2Original")}</li>
          <li>{t("s2Manga")}</li>
          <li>{t("s2Anime")}</li>
          <li>{t("s2Games")}</li>
        </ul>
        <p>{t.rich("s2FairUse", { strong })}</p>

        <h2>{t("s3")}</h2>
        <p>
          {t.rich("s3Text", {
            cc: external("https://creativecommons.org/licenses/by-sa/4.0/deed.fr"),
          })}
        </p>

        <h2>{t("s4")}</h2>
        <h3>{t("s4Wikis")}</h3>
        <p>{t.rich("s4WikisText", { em })}</p>
        <p>
          {t.rich("s4WikisLegacy", {
            cc: external("https://creativecommons.org/licenses/by-sa/3.0/"),
          })}
        </p>
        <h3>{t("s4Api")}</h3>
        <p>{t.rich("s4ApiText", { api: external("https://dragonball-api.com/") })}</p>

        <h2>{t("s5")}</h2>
        <p>{t.rich("s5Text", { ovh, discord: discordDocs, privacy })}</p>

        <h2 id="takedown">{t("s6")}</h2>
        <p>{t.rich("s6Text", { strong, hours: TAKEDOWN_HOURS })}</p>
        <p>{t("s6Instructions")}</p>
        <ul>
          <li>{t.rich("s6Discord", { invite: external(DISCORD_INVITE) })}</li>
          <li>{t("s6Email")}</li>
        </ul>

        <h2>{t("s7")}</h2>
        <p>{t("s7Text", { date: format.dateTime(revisionDate, "long") })}</p>
      </div>

      <div className="mt-16 p-8 rounded-2xl bg-white/[0.04] border border-white/[0.06] flex flex-wrap items-center justify-between gap-4">
        <p className="text-[14px] text-white/70 max-w-md">
          {t.rich("askAdmin", { hours: ADMIN_ANSWER_HOURS, code: adminChannel })}
        </p>
        <Link
          href="/credits"
          className="inline-flex items-center h-10 px-5 rounded-full border border-white/20 hover:border-dbz-orange hover:text-dbz-orange text-white font-display font-semibold text-[13px] tracking-[0.10em] uppercase transition-colors"
        >
          {t("seeCredits")}
        </Link>
      </div>
    </>
  );
}
