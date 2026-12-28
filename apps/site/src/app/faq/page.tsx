// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { FAQPage, WithContext } from "schema-dts";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { AdUnit } from "@/components/ads/AdUnit";
import { DomainBar } from "@/components/kit";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { listPublicFaqPosts } from "@/lib/faq";
import { getSessionUser } from "@/lib/session";
import { hasEditorialDatabase } from "@/lib/prerender";
import { FaqHubClient } from "./FaqHubClient";
import "./faq.css";

export const dynamic = "force-dynamic";

const FAQ_TITLE = "FAQ publique & Dossiers Dragon Ball";
const FAQ_DESCRIPTION =
  "Questions fréquentes, analyses sourcées sur le manga, l'anime et les databooks officiels. Posez votre question ou parcourez nos dossiers Dragon Ball FR.";

export const metadata: Metadata = {
  title: FAQ_TITLE,
  description: FAQ_DESCRIPTION,
  keywords: mergeKeywords(
    ["FAQ Dragon Ball", "questions Dragon Ball", "dossiers Dragon Ball", "canon Dragon Ball"],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: FAQ_TITLE,
    description: FAQ_DESCRIPTION,
    canonical: "/faq",
    type: "website",
  }),
};

export default async function FaqIndexPage() {
  const [data, viewer] = await Promise.all([
    hasEditorialDatabase()
      ? listPublicFaqPosts({ limit: 48 }).catch(() => ({ items: [], total: 0, tags: [] }))
      : Promise.resolve({ items: [], total: 0, tags: [] }),
    getSessionUser().catch(() => null),
  ]);

  const faqSchema: WithContext<FAQPage> = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    name: FAQ_TITLE,
    description: FAQ_DESCRIPTION,
    url: `${SITE_URL}/faq`,
    inLanguage: "fr",
    mainEntity: data.items.slice(0, 20).map((item) => ({
      "@type": "Question",
      name: item.question?.title ?? item.title,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.excerpt || item.title,
        url: `${SITE_URL}/faq/${item.slug}`,
      },
    })),
  };

  return (
    <PageShell rhythm="tight" className="faq-cosmic-shell font-sans">
      <JsonLd data={faqSchema} />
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
        items={[{ label: "Communauté", href: "/news" }, { label: "FAQ publique" }]}
      />

      <FaqHubClient
        initialItems={data.items}
        initialTotal={data.total}
        initialTags={data.tags}
        defaultUsername={viewer?.user?.username ?? null}
      />

      <AdUnit placement="display" className="mt-12" />
    </PageShell>
  );
}
