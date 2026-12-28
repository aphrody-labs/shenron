import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { getShenronShopCatalog } from "@/lib/shenron";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { ShopGrid } from "./ShopGrid";
import { T } from "@/components/T";
import "./shop.css";

export const revalidate = 60;

const SHOP_TITLE = "Boutique Capsule Corp — Dragon Ball";
const SHOP_DESCRIPTION =
  "Boutique quotidienne Dragon Ball FR : titres, citations, badges, couleurs, bannières et scènes d'épisodes en rotation aléatoire chaque jour.";

export const metadata: Metadata = {
  title: SHOP_TITLE,
  description: SHOP_DESCRIPTION,
  keywords: mergeKeywords(
    ["boutique Capsule Corp", "boutique Dragon Ball", "Zénis DBFR", "badges Dragon Ball"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: "Boutique Capsule Corp — DBFR",
    description:
      "Rotation quotidienne d'articles exclusifs : titres, citations canoniques, badges, couleurs et bannières à débloquer avec tes Zénis.",
    canonical: "/shop",
    type: "website",
  }),
};

export default async function ShopPage() {
  const { items, economy } = await getShenronShopCatalog();
  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: SHOP_TITLE,
    description: SHOP_DESCRIPTION,
    url: `${SITE_URL}/shop`,
    inLanguage: "fr",
  };

  return (
    <PageShell width="wide" rhythm="tight">
      <JsonLd data={collectionLd} />
      {items.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-dbz-card p-12 text-center">
          <h1 className="font-saiyan text-4xl text-white">
            <T k="shop.title" />
          </h1>
          <p className="mt-3 font-saiyan text-2xl uppercase text-dbz-orange">
            <T k="shop.closed" />
          </p>
        </div>
      ) : (
        <ShopGrid items={items} economy={economy} />
      )}
    </PageShell>
  );
}
