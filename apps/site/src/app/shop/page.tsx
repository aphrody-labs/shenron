import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { getShenronShopCatalog } from "@/lib/shenron";
import { ogMeta } from "@/lib/og";
import { ShopGrid } from "./ShopGrid";
import { T } from "@/components/T";
import "./shop.css";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Boutique Capsule Corp",
  description:
    "Boutique quotidienne Dragon Ball FR : titres, citations, badges, couleurs, bannières et scènes d'épisodes en rotation aléatoire chaque jour.",
  ...ogMeta({
    title: "Boutique Capsule Corp — DBFR",
    description:
      "Rotation quotidienne d'articles exclusifs : titres, citations canoniques, badges, couleurs et bannières à débloquer avec tes Zénis.",
    canonical: "/shop",
  }),
};

export default async function ShopPage() {
  const { items, economy } = await getShenronShopCatalog();

  return (
    <PageShell width="wide" rhythm="tight">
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
