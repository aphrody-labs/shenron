import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DomainBar } from "@/components/kit";
import { listPublicFaqPosts } from "@/lib/faq";
import { getSessionUser } from "@/lib/session";
import { hasEditorialDatabase } from "@/lib/prerender";
import { FaqHubClient } from "./FaqHubClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FAQ publique & Réponses sur Dragon Ball",
  description:
    "Posez vos questions sur Dragon Ball et parcourez nos réponses publiques, dossiers sourcés et analyses de l'œuvre.",
};

export default async function FaqIndexPage() {
  const [data, viewer] = await Promise.all([
    hasEditorialDatabase()
      ? listPublicFaqPosts({ limit: 48 }).catch(() => ({ items: [], total: 0, tags: [] }))
      : Promise.resolve({ items: [], total: 0, tags: [] }),
    getSessionUser().catch(() => null),
  ]);

  return (
    <PageShell rhythm="tight" className="font-sans">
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
        items={[{ label: "Communauté", href: "/news" }, { label: "FAQ publique" }]}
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
