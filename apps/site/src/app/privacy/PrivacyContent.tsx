"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { DISCORD_INVITE } from "@/lib/config";

/** Retention periods and the minimum age are commitments: they live here, not in the catalogue. */
const LOG_RETENTION_DAYS = 30;
const TELEMETRY_RETENTION_MONTHS = 13;
const RIGHTS_RESPONSE_DAYS = 30;
const DISCORD_MINIMUM_AGE = 13;

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;
const code = (chunks: ReactNode) => <code>{chunks}</code>;
const em = (chunks: ReactNode) => <em>{chunks}</em>;
const ovh = (chunks: ReactNode) => <a href="https://www.ovhcloud.com/">{chunks}</a>;
const license = (chunks: ReactNode) => <Link href="/license">{chunks}</Link>;
const credits = (chunks: ReactNode) => <Link href="/credits">{chunks}</Link>;
const external = (href: string) => (chunks: ReactNode) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {chunks}
  </a>
);

/**
 * Body of the privacy policy. A client component so the cached page (no cookie,
 * no header) still renders in the reader's language, inline links included.
 */
export function PrivacyContent() {
  const t = useTranslations("privacy");
  return (
    <div className="prose prose-invert prose-headings:font-display prose-headings:font-bold prose-headings:text-white prose-h2:text-[24px] prose-h2:mt-12 prose-h2:mb-4 prose-h2:border-b prose-h2:border-white/10 prose-h2:pb-2 prose-h3:text-[18px] prose-h3:mt-8 prose-p:text-white/75 prose-p:leading-relaxed prose-p:text-[15px] prose-a:text-dbz-orange prose-a:no-underline hover:prose-a:underline prose-strong:text-white prose-li:text-white/75 prose-li:text-[15px] max-w-none">
      <h2>{t("s1")}</h2>
      <p>{t.rich("s1Text", { strong, ovh })}</p>
      <p>{t.rich("s1Contact", { code, discord: external(DISCORD_INVITE) })}</p>

      <h2>{t("s2")}</h2>
      <p>{t.rich("s2Text", { strong })}</p>
      <ul>
        <li>{t.rich("s2Logs", { strong, days: LOG_RETENTION_DAYS })}</li>
        <li>{t.rich("s2Preferences", { strong })}</li>
      </ul>

      <h2>{t("s3")}</h2>
      <p>{t.rich("s3Text", { strong })}</p>
      <ul>
        <li>{t.rich("s3Telemetry", { strong, months: TELEMETRY_RETENTION_MONTHS })}</li>
        <li>
          {t.rich("s3Google", {
            strong,
            consentMode: external("https://support.google.com/analytics/answer/9976101"),
          })}
        </li>
      </ul>

      <h2>{t("s4")}</h2>
      <p>{t.rich("s4Text", { strong })}</p>
      <ul>
        <li>{t.rich("s4Cookies", { strong })}</li>
        <li>{t.rich("s4Partners", { strong })}</li>
        <li>{t.rich("s4Consent", { strong })}</li>
        <li>{t.rich("s4Refusal", { strong })}</li>
      </ul>
      <p>{t("s4Further")}</p>
      <ul>
        <li>{t.rich("s4AdCenter", { link: external("https://myadcenter.google.com/") })}</li>
        <li>
          {t.rich("s4PartnerSites", {
            link: external("https://policies.google.com/technologies/partner-sites"),
          })}
        </li>
        <li>
          {t.rich("s4OptOut", {
            aboutads: external("https://www.aboutads.info/choices/"),
            youronline: external("https://www.youronlinechoices.com/fr/"),
          })}
        </li>
      </ul>

      <h2>{t("s5")}</h2>
      <p>{t("s5Text")}</p>
      <p>{t.rich("s5Retention", { strong, code })}</p>

      <h2>{t("s6")}</h2>
      <ul>
        <li>{t.rich("s6Necessary", { strong })}</li>
        <li>{t.rich("s6Audience", { strong })}</li>
        <li>{t.rich("s6Ads", { strong })}</li>
      </ul>
      <p>{t.rich("s6Browser", { em })}</p>

      <h2>{t("s7")}</h2>
      <p>
        {t.rich("s7Text", {
          code,
          days: RIGHTS_RESPONSE_DAYS,
          cnil: external("https://www.cnil.fr/fr/plaintes"),
        })}
      </p>

      <h2>{t("s8")}</h2>
      <p>{t("s8Text", { age: DISCORD_MINIMUM_AGE })}</p>

      <h2>{t("s9")}</h2>
      <p>{t.rich("s9Text", { license, credits })}</p>
    </div>
  );
}
