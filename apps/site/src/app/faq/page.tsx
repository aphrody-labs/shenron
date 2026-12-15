// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DomainBar } from "@/components/kit";
import { PowerConsensusSection } from "@/components/faq/PowerConsensusSection";
import { listPublicFaqPosts } from "@/lib/faq";
import {
  POWER_CONSENSUS_ENTRIES,
  POWER_CONSENSUS_SAGAS,
  resolvePowerConsensusPayload,
  type PowerConsensusPagePayload,
} from "@/lib/power-consensus";
import { getSessionUser, isCurrentUserAdmin } from "@/lib/session";
import { hasEditorialDatabase } from "@/lib/prerender";
import { FaqHubClient } from "./FaqHubClient";
import "./faq.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Consensus Puissance par Saga & FAQ publique Dragon Ball",
  description:
    "Classement de puissance général sourcé regroupant tous les personnages et leurs versions par Saga et en liste unifiée, servant de socle PWS officiel Dragon Ball FR.",
};

function fallbackConsensusPayload(): PowerConsensusPagePayload {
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

export default async function FaqIndexPage() {
  const [data, viewer, isAdmin, consensus] = await Promise.all([
    hasEditorialDatabase()
      ? listPublicFaqPosts({ limit: 48 }).catch(() => ({ items: [], total: 0, tags: [] }))
      : Promise.resolve({ items: [], total: 0, tags: [] }),
    getSessionUser().catch(() => null),
    isCurrentUserAdmin().catch(() => false),
    resolvePowerConsensusPayload().catch(() => fallbackConsensusPayload()),
  ]);

  return (
    <PageShell rhythm="tight" className="faq-cosmic-shell font-sans">
      <DomainBar
        domain="news"
        className="mb-6"
        actions={[
          { href: "/admin/faq", label: "Gérer la FAQ" },
          { href: "/admin/faq/new", label: "Nouveau post FAQ" },
        ]}
      />

      <Breadcrumbs
        className="mb-6"
        items={[
          { label: "Communauté", href: "/news" },
          { label: "Consensus Puissance & FAQ" },
        ]}
      />

      <div className="space-y-14">
        <PowerConsensusSection
          initialEntries={consensus.entries}
          initialSagas={consensus.sagas}
          initialSavedConfig={consensus.savedConfig}
          isAdmin={isAdmin}
        />

        <div className="relative flex items-center gap-4">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-fuchsia-400/40 to-amber-400/50" />
          <span className="rounded-full border border-amber-400/35 bg-gradient-to-r from-amber-400/15 via-fuchsia-400/15 to-cyan-400/15 px-4 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-200">
            Questions &amp; Dossiers FAQ
          </span>
          <div className="h-px flex-1 bg-gradient-to-l from-transparent via-cyan-400/40 to-amber-400/50" />
        </div>

        <FaqHubClient
          initialItems={data.items}
          initialTotal={data.total}
          initialTags={data.tags}
          defaultUsername={viewer?.user?.username ?? null}
        />
      </div>
    </PageShell>
  );
}
