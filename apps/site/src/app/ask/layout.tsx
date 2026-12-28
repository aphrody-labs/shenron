import type { Metadata } from "next";
import type { WebApplication, WithContext } from "schema-dts";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";

const ASK_TITLE = "Assistant Dragon Ball";
const ASK_DESCRIPTION =
  "Pose ta question sur l'univers Dragon Ball : l'assistant répond à partir du wiki et du manga, et cite ses sources. Personnages, sagas, techniques, films.";

/**
 * Layout de `/ask` — sa seule raison d'être est de porter les métadonnées :
 * `page.tsx` est un composant client (`"use client"`), et un composant client ne
 * peut pas exporter `metadata`. La page n'avait donc AUCUN titre ni description
 * propres et héritait de ceux du site.
 */
export const metadata: Metadata = {
  title: ASK_TITLE,
  description: ASK_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "assistant Dragon Ball",
      "IA Dragon Ball",
      "Shenron IA",
      "poser une question Dragon Ball",
      "lore Dragon Ball",
    ],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: "Assistant Dragon Ball — DBFR",
    description: "Une question sur Dragon Ball ? L'assistant répond en citant le wiki et le manga.",
    type: "website",
    canonical: "/ask",
  }),
};

export default function AskLayout({ children }: { children: React.ReactNode }) {
  const appLd: WithContext<WebApplication> = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: ASK_TITLE,
    description: ASK_DESCRIPTION,
    url: `${SITE_URL}/ask`,
    applicationCategory: "ReferenceApplication",
    operatingSystem: "Web Browser",
    inLanguage: "fr",
  };
  return (
    <>
      <JsonLd data={appLd} />
      {children}
    </>
  );
}
