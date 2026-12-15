// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DomainBar } from "@/components/kit";
import { PowerConsensusSection } from "@/components/faq/PowerConsensusSection";
import { listPublicFaqPosts } from "@/lib/faq";
import {
  POWER_CONSENSUS_ENTRIES,
  POWER_CONSENSUS_TIERS,
  resolvePowerConsensusEntries,
  type ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";
import { getSessionUser } from "@/lib/session";
import { hasEditorialDatabase } from "@/lib/prerender";
import { FaqHubClient } from "./FaqHubClient";
import "./faq.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Consensus Puissance PWS & FAQ publique Dragon Ball",
  description:
    "Classement de puissance général sourcé servant de consensus officiel Dragon Ball FR pour le futur module PWS, accompagné de la FAQ publique et des dossiers d'analyse.",
};

function fallbackConsensusEntries(): ResolvedPowerConsensusEntry[] {
  return POWER_CONSENSUS_ENTRIES.map((entry) => ({
    ...entry,
    imageUrl: entry.tempGameArtUrl,
    fallbackImageUrl: entry.tempGameArtUrl,
    imageOrigin: entry.tempGameArtLabel === "DB Legends" ? "legends" : "dokkan",
    wikiTitle: null,
  }));
}

export default async function FaqIndexPage() {
  const [data, viewer, consensusEntries] = await Promise.all([
    hasEditorialDatabase()
      ? listPublicFaqPosts({ limit: 48 }).catch(() => ({ items: [], total: 0, tags: [] }))
      : Promise.resolve({ items: [], total: 0, tags: [] }),
    getSessionUser().catch(() => null),
    resolvePowerConsensusEntries().catch(() => fallbackConsensusEntries()),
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
          entries={consensusEntries}
          tiers={POWER_CONSENSUS_TIERS}
        />

        <div className="relative flex items-center gap-4">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/15 to-amber-400/35" />
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/80">
            Questions &amp; Dossiers FAQ
          </span>
          <div className="h-px flex-1 bg-gradient-to-l from-transparent via-white/15 to-amber-400/35" />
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
