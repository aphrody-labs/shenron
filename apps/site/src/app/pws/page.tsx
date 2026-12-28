// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { DomainBar } from "@/components/kit";
import { PowerConsensusSection } from "@/components/faq/PowerConsensusSection";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import {
  POWER_CONSENSUS_ENTRIES,
  POWER_CONSENSUS_SAGAS,
  resolvePowerConsensusPayload,
  type PowerConsensusPagePayload,
} from "@/lib/power-consensus";
import { isCurrentUserAdmin } from "@/lib/session";
import "../faq/faq.css";

export const dynamic = "force-dynamic";

const PWS_TITLE = "Classement de Puissance Dragon Ball (PWS) par Saga";
const PWS_DESCRIPTION =
  "Classement de puissance général sourcé regroupant tous les personnages Dragon Ball et leurs versions par Saga, paliers T0–T6, chaînes de scaling et comparateur 1v1.";

export const metadata: Metadata = {
  title: PWS_TITLE,
  description: PWS_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "puissance Dragon Ball",
      "power scaling Dragon Ball",
      "PWS Dragon Ball",
      "classement puissance Dragon Ball",
      "force de combat Dragon Ball",
    ],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: PWS_TITLE,
    description: PWS_DESCRIPTION,
    canonical: "/pws",
    type: "website",
  }),
};

function fallbackPwsPayload(): PowerConsensusPagePayload {
  return {
    entries: POWER_CONSENSUS_ENTRIES.map((entry) => ({
      ...entry,
      imageUrl: entry.tempGameArtUrl || null,
      fallbackImageUrl: null,
      imageOrigin: entry.tempGameArtUrl
        ? entry.tempGameArtLabel === "DB Legends"
          ? "legends"
          : "dokkan"
        : "none",
      wikiTitle: null,
    })),
    sagas: [...POWER_CONSENSUS_SAGAS],
    savedConfig: null,
  };
}

export default async function PwsRankingPage() {
  const [isAdmin, payload] = await Promise.all([
    isCurrentUserAdmin().catch(() => false),
    resolvePowerConsensusPayload().catch(() => fallbackPwsPayload()),
  ]);

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: PWS_TITLE,
    description: PWS_DESCRIPTION,
    url: `${SITE_URL}/pws`,
    inLanguage: "fr",
  };

  return (
    <PageShell rhythm="tight" className="faq-cosmic-shell font-sans">
      <JsonLd data={collectionLd} />
      <DomainBar
        domain="news"
        className="mb-6"
        actions={[
          { href: "/faq", label: "FAQ publique" },
          { href: "/tierlists", label: "Tierlists" },
        ]}
      />

      <Breadcrumbs
        className="mb-6"
        items={[{ label: "Communauté", href: "/news" }, { label: "Classement PWS" }]}
      />

      <PowerConsensusSection
        initialEntries={payload.entries}
        initialSagas={payload.sagas}
        initialSavedConfig={payload.savedConfig}
        isAdmin={isAdmin}
      />
    </PageShell>
  );
}
