import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import type { Metadata } from "next";
import type { WebPage, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T } from "@/components/T";
import { nowDate } from "@/lib/clock";
import { LicenseContent } from "./LicenseContent";

const LICENSE_TITLE = "Licence & usage — Dragon Ball FR";
const LICENSE_DESCRIPTION =
  "Politique d'usage des contenus DBFR, mentions fair-use, sources éditoriales, contact pour demande de retrait.";

export const metadata: Metadata = {
  title: LICENSE_TITLE,
  description: LICENSE_DESCRIPTION,
  keywords: mergeKeywords(
    ["licence DBFR", "fair use Dragon Ball", "mentions légales Dragon Ball FR"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: LICENSE_TITLE,
    description: LICENSE_DESCRIPTION,
    canonical: "/license",
    type: "website",
  }),
};

export default function LicencePage() {
  const webPageLd: WithContext<WebPage> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: LICENSE_TITLE,
    description: LICENSE_DESCRIPTION,
    url: `${SITE_URL}/license`,
    inLanguage: "fr",
  };
  return (
    <PageShell width="narrow" rhythm="loose">
      <JsonLd data={webPageLd} />
      <PageHeader
        eyebrow={<T k="legal.eyebrow" />}
        title={<T k="license.title" />}
        subtitle={<T k="license.subtitle" />}
      />

      <LicenseContent revisionDate={nowDate().getTime()} />
    </PageShell>
  );
}
