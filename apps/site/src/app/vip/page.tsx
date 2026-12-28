import type { Metadata } from "next";
import type { WebPage, WithContext } from "schema-dts";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { JsonLd } from "@/components/JsonLd";
import { VipExperience } from "@/components/stripe/VipExperience";
import { SITE_URL } from "@/lib/config";
import { getReferenceTranslations } from "@/lib/i18n/reference";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import "./vip.css";

/** Metadata stays in the reference language, like the cached HTML (see `components/T.tsx`). */
export function generateMetadata(): Metadata {
  const t = getReferenceTranslations("billing.vip");
  const title = `${t("title")} & Dons Dragon Ball — Genki Dama`;
  const description = t("metaDescription");
  return {
    title,
    description,
    keywords: mergeKeywords(
      ["VIP Dragon Ball France", "soutenir DBFR", "dons Genki Dama"],
      DRAGON_BALL_CORE_KEYWORDS,
    ),
    ...ogMeta({
      title,
      description,
      canonical: "/vip",
      type: "website",
    }),
  };
}

export default function VipPage() {
  const t = getReferenceTranslations("billing.vip");
  const webPageLd: WithContext<WebPage> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${t("title")} & Dons Dragon Ball — Genki Dama`,
    description: t("metaDescription"),
    url: `${SITE_URL}/vip`,
    inLanguage: "fr",
  };
  return (
    <PageShell width="default" rhythm="tight">
      <JsonLd data={webPageLd} />
      <VipExperience />
    </PageShell>
  );
}
