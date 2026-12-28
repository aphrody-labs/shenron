import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";
import type { WebApplication, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { CanvasPageHeader, CanvasPublicExamples } from "@/components/site/CanvasPublicExamples";
import { UnifiedCanvasShowcase } from "@/components/site/UnifiedCanvasShowcase";

const CANVAS_TITLE = "Cartes & visuels Dragon Ball générés";
const CANVAS_DESCRIPTION =
  "Les visuels générés à la volée par le bot Dragon Ball France : cartes de profil, bannières et rendus canvas, avec leurs paramètres.";

export const metadata: Metadata = {
  title: CANVAS_TITLE,
  description: CANVAS_DESCRIPTION,
  keywords: mergeKeywords(
    ["cartes profil Dragon Ball", "visuels Dragon Ball", "canvas Discord Dragon Ball"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: "Cartes & visuels Dragon Ball — DBFR",
    description: "Les rendus canvas du bot Dragon Ball France et leurs paramètres.",
    type: "website",
    canonical: "/canvas",
  }),
};

export default function CanvasShowcase() {
  const appLd: WithContext<WebApplication> = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: CANVAS_TITLE,
    description: CANVAS_DESCRIPTION,
    url: `${SITE_URL}/canvas`,
    applicationCategory: "DesignApplication",
    operatingSystem: "Web Browser",
    inLanguage: "fr",
  };
  return (
    <PageShell width="default">
      <JsonLd data={appLd} />
      <CanvasPageHeader />
      <UnifiedCanvasShowcase />

      <CanvasPublicExamples />
    </PageShell>
  );
}
