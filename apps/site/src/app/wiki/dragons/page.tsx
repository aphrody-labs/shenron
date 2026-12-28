import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { dbUniverse } from "@/lib/db-universe";
import { WishesLedger } from "@/components/wiki/WishesLedger";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { T } from "@/components/T";
import { DragonBallsLawNote } from "./_law-note";

export const revalidate = 3600;

const DRAGONS_TITLE = "Dragons Sacrés & Registre des Vœux Dragon Ball";
const DRAGONS_DESCRIPTION =
  "Shenron, Polunga, Super Shenron, Toronbo et Ultimate Shenron. Règles divines, formules d'invocation et historique complet de chaque vœu canonique exaucé.";

export const metadata: Metadata = {
  title: DRAGONS_TITLE,
  description: DRAGONS_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "Shenron",
      "Polunga",
      "Super Shenron",
      "Toronbo",
      "Dragons Sacrés Dragon Ball",
      "vœux Dragon Ball",
      "Super Dragon Balls",
    ],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: "Dragons Sacrés & Registre des Vœux — DBFR",
    description:
      "L'annuaire des dragons divins et tous les vœux exaucés dans Dragon Ball : culotte d'Oolong, résurrections, téléportations et Super Dragon Balls.",
    canonical: "/wiki/dragons",
    type: "website",
  }),
};

export default async function DragonsPage() {
  const [dragons, wishes, launch] = await Promise.all([
    dbUniverse.dragons(),
    dbUniverse.wishes(),
    getLaunchConfig().catch(() => null),
  ]);
  const access = launch ? { openKeys: launch.openKeys, access: launch.access } : null;
  const artwork = dragons?.find((dragon) => dragon.image);

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: DRAGONS_TITLE,
    description: DRAGONS_DESCRIPTION,
    url: `${SITE_URL}/wiki/dragons`,
    inLanguage: "fr",
  };

  return (
    <WikiIndexPage
      eyebrow={<T k="wikiExplorer.home" />}
      title={<T k="wiki.dragonsHub.title" />}
      lead={<T k="wiki.dragonsHub.lead" values={{ count: wishes?.length ?? 0 }} />}
      image={artwork?.image ?? undefined}
      imageAlt={artwork?.name}
      crumbs={[{ label: "Dragons & Vœux", display: <T k="wiki.dragonsHub.crumb" /> }]}
      category="dragons"
      contributeKey="kit.contribute.what.dragon"
    >
      <JsonLd data={collectionLd} />
      <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-xs leading-relaxed text-amber-200/80">
        <DragonBallsLawNote />
      </div>

      <WishesLedger dragons={dragons ?? []} wishes={wishes ?? []} access={access} />
    </WikiIndexPage>
  );
}
