// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DomainBar } from "@/components/kit";
import { PowerConsensusSection } from "@/components/faq/PowerConsensusSection";
import {
  POWER_CONSENSUS_ENTRIES,
  POWER_CONSENSUS_SAGAS,
  resolvePowerConsensusPayload,
  type PowerConsensusPagePayload,
} from "@/lib/power-consensus";
import { isCurrentUserAdmin } from "@/lib/session";
import "../faq/faq.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Classement de Puissance PWS par Saga — Dragon Ball FR",
  description:
    "Classement de puissance général sourcé regroupant tous les personnages et leurs versions par Saga, paliers T0–T6, chaînes de scaling et comparateur 1v1.",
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

  return (
    <PageShell rhythm="tight" className="faq-cosmic-shell font-sans">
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
        items={[
          { label: "Communauté", href: "/news" },
          { label: "Classement PWS" },
        ]}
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
