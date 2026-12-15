// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DomainBar } from "@/components/kit";
import { listPublicFaqPosts } from "@/lib/faq";
import { getSessionUser } from "@/lib/session";
import { hasEditorialDatabase } from "@/lib/prerender";
import { FaqHubClient } from "./FaqHubClient";
import "./faq.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FAQ publique & Dossiers Dragon Ball",
  description:
    "Questions fréquentes, analyses sourcées sur le manga, l'anime et les databooks officiels. Posez votre question ou parcourez nos dossiers Dragon Ball FR.",
};

export default async function FaqIndexPage() {
  const [data, viewer] = await Promise.all([
    hasEditorialDatabase()
      ? listPublicFaqPosts({ limit: 48 }).catch(() => ({ items: [], total: 0, tags: [] }))
      : Promise.resolve({ items: [], total: 0, tags: [] }),
    getSessionUser().catch(() => null),
  ]);

  return (
    <PageShell rhythm="tight" className="faq-cosmic-shell font-sans">
      <DomainBar
        domain="news"
        className="mb-6"
        actions={[
          { href: "/pws", label: "Classement PWS" },
          { href: "/admin/faq", label: "Gérer la FAQ" },
          { href: "/admin/faq/new", label: "Nouveau post FAQ" },
        ]}
      />

      <Breadcrumbs
        className="mb-6"
        items={[
          { label: "Communauté", href: "/news" },
          { label: "FAQ publique" },
        ]}
      />

      <FaqHubClient
        initialItems={data.items}
        initialTotal={data.total}
        initialTags={data.tags}
        defaultUsername={viewer?.user?.username ?? null}
      />
    </PageShell>
  );
}
