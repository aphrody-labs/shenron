import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import type { Metadata } from "next";
import type { WebPage, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T } from "@/components/T";
import { PrivacyContent } from "./PrivacyContent";

/**
 * Politique de confidentialité — page **exigée** par les règles du programme
 * Google AdSense : un site qui diffuse des annonces doit publier une politique
 * indiquant l'usage de cookies tiers par Google et ses partenaires, et les
 * moyens de s'y opposer. Sans cette page, la demande de validation du site est
 * refusée (motif « contenu de faible valeur / règles non respectées »).
 *
 * Page statique, sans cookie ni header → cache CDN préservé.
 */
const PRIVACY_TITLE = "Politique de confidentialité — Dragon Ball FR";
const PRIVACY_DESCRIPTION =
  "Cookies, mesure d'audience, publicité Google AdSense, données de compte Discord : ce que DBFR collecte, pourquoi, et comment refuser ou effacer.";

export const metadata: Metadata = {
  title: PRIVACY_TITLE,
  description: PRIVACY_DESCRIPTION,
  keywords: mergeKeywords(
    ["politique de confidentialité", "RGPD DBFR", "cookies Dragon Ball FR"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: PRIVACY_TITLE,
    description: PRIVACY_DESCRIPTION,
    canonical: "/privacy",
    type: "website",
  }),
};

export default function ConfidentialitePage() {
  const webPageLd: WithContext<WebPage> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: PRIVACY_TITLE,
    description: PRIVACY_DESCRIPTION,
    url: `${SITE_URL}/privacy`,
    inLanguage: "fr",
  };
  return (
    <PageShell width="narrow" rhythm="loose">
      <JsonLd data={webPageLd} />
      <PageHeader
        eyebrow={<T k="legal.eyebrow" />}
        title={<T k="privacy.title" />}
        subtitle={<T k="privacy.subtitle" />}
      />

      <PrivacyContent />
    </PageShell>
  );
}
