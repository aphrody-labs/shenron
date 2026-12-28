import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";
import type { WebPage, WithContext } from "schema-dts";
import Link from "next/link";
import { Etincelle, Groupe, Oeil, Tendance } from "@aphrody/shenron-ui/icones";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { SITE_URL } from "@/lib/config";
import { getShenronStats } from "@/lib/shenron";
import { getPublicActivitySafe, prettyPath } from "@/lib/analytics";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T, TNumber } from "@/components/T";
import { PublicCorpusStats } from "@/components/wiki/PublicCorpusStats";
import { PublicOpenDataPanel } from "@/components/wiki/PublicOpenDataPanel";
import { getPublicCorpusStats } from "@/lib/public-corpus-stats";
import { getPublicDbCatalog } from "@/lib/public-db-catalog";

// `getShenronStats` (bot, live) → 30 s. La section audience (getPublicActivity)
// n'expose que des agrégats NON-SENSIBLES → CDN/ISR-safe (aucun cookie/header,
// aucune donnée par visiteur, aucun referrer).
export const revalidate = 30;

const STATS_TITLE = "Statistiques Dragon Ball France";
const STATS_DESCRIPTION =
  "Dragon Ball France en chiffres : la communauté du bot (guerriers, XP, Zénis) et l'activité du site (visiteurs, pages vues, pages populaires). Anonymisé, en direct.";

export const metadata: Metadata = {
  title: STATS_TITLE,
  description: STATS_DESCRIPTION,
  keywords: mergeKeywords(
    ["statistiques Dragon Ball France", "chiffres DBFR", "audience Dragon Ball FR"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: "Statistiques — Dragon Ball France",
    description:
      "La communauté DBFR en chiffres : bot Discord et audience du site. Données anonymisées, en direct.",
    type: "website",
    canonical: "/stats",
  }),
};

export default async function StatsPage() {
  const [stats, activity, corpusCounts, publicDb] = await Promise.all([
    getShenronStats(),
    getPublicActivitySafe(),
    getPublicCorpusStats(),
    getPublicDbCatalog(),
  ]);
  const maxViews = Math.max(1, ...activity.popularPages.map((p) => p.views));

  const webPageLd: WithContext<WebPage> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: STATS_TITLE,
    description: STATS_DESCRIPTION,
    url: `${SITE_URL}/stats`,
    inLanguage: "fr",
  };

  return (
    <PageShell width="narrow">
      <JsonLd data={webPageLd} />
      <PageHeader
        eyebrow={<T k="statsPage.eyebrow" />}
        title={<T k="statsPage.title" />}
        subtitle={<T k="statsPage.subtitle" />}
      />

      {/* --- Communauté du bot Discord --- */}
      <h2 className="font-saiyan text-2xl text-dbz-orange uppercase mb-5">
        <T k="statsPage.discordCommunity" />
      </h2>
      {!stats || stats.users === 0 ? (
        <div className="dbz-panel p-8 text-center">
          <p className="text-2xl font-saiyan text-red-500 uppercase">
            <T k="statsPage.botUnreachable" />
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <StatCard
            label={<T k="home.community.warriors" />}
            value={stats.users}
            color="text-dbz-orange"
          />
          <StatCard
            label={<T k="home.community.totalXp" />}
            value={stats.totalXp}
            color="text-dbz-yellow"
          />
          <StatCard
            label={<T k="statsPage.zeniCirculating" />}
            value={stats.totalZeni}
            suffix="Ƶ"
            color="text-dbz-yellow"
          />
          <StatCard
            label={<T k="home.community.achievements" />}
            value={stats.achievementsUnlocked}
            color="text-dbz-blue-light"
          />
          <StatCard
            label={<T k="statsPage.shopItems" />}
            value={stats.shopItems}
            color="text-dbz-orange"
          />
          <StatCard
            label={<T k="statsPage.inventoryItems" />}
            value={stats.inventoryItems}
            color="text-dbz-blue-light"
          />
        </div>
      )}

      <h2 className="font-saiyan text-2xl text-dbz-orange uppercase mt-14 mb-2">
        <T k="corpusStats.title" />
      </h2>
      <PublicCorpusStats counts={corpusCounts} />

      <div className="mt-12">
        <PublicOpenDataPanel catalog={publicDb} showTables />
      </div>

      {/* --- Activité du site (audience web, anonymisée) --- */}
      <h2 className="font-saiyan text-2xl text-dbz-orange uppercase mt-14 mb-2">
        <T k="statsPage.siteActivity" />
      </h2>
      <p className="text-sm text-white/50 mb-5">
        <T k="statsPage.siteActivityLead" />
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AudienceTile
          icon={<Groupe className="h-5 w-5" />}
          value={activity.visitorsThisMonth}
          label={<T k="statsPage.visitorsThisMonth" />}
        />
        <AudienceTile
          icon={<Oeil className="h-5 w-5" />}
          value={activity.pageviewsThisMonth}
          label={<T k="statsPage.pageviewsThisMonth" />}
        />
        <AudienceTile
          icon={<Tendance className="h-5 w-5" />}
          value={activity.visitorsAllTime}
          label={<T k="statsPage.visitorsAllTime" />}
        />
      </div>

      {/* --- Pages les plus explorées --- */}
      {activity.popularPages.length > 0 && (
        <section className="mt-10">
          <h3 className="font-saiyan text-xl text-dbz-yellow uppercase mb-4 flex items-center gap-2">
            <Etincelle className="h-5 w-5 text-dbz-orange" />
            <T k="statsPage.popularPages" />
          </h3>
          <ol className="space-y-2">
            {activity.popularPages.map((p, i) => (
              <li key={p.path}>
                <Link
                  href={p.path}
                  className="group flex items-center gap-4 dbz-panel px-4 py-3 hover:border-dbz-orange/60 transition-colors"
                >
                  <span className="font-saiyan text-xl text-dbz-yellow/70 w-6 shrink-0 text-center">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block text-white group-hover:text-dbz-orange transition-colors truncate">
                      {prettyPath(p.path)}
                    </span>
                    <span className="mt-1.5 block h-1 max-w-[280px] overflow-hidden rounded-full bg-dbz-bg">
                      <span
                        className="block h-full bg-gradient-to-r from-dbz-orange to-dbz-yellow"
                        style={{ width: `${Math.round((p.views / maxViews) * 100)}%` }}
                      />
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-sm text-white/50">
                    <T k="statsPage.views" values={{ views: <TNumber value={p.views} /> }} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="mt-12 text-center text-xs text-gray-500 uppercase tracking-widest">
        <T k="statsPage.footer" />
      </footer>
    </PageShell>
  );
}

function StatCard({
  label,
  value,
  suffix,
  color,
}: {
  label: React.ReactNode;
  value: number;
  suffix?: string;
  color: string;
}) {
  return (
    <div className="dbz-panel p-6 text-center">
      <div className={`text-5xl font-saiyan ${color} mb-2`}>
        <TNumber value={value} />
        {suffix && <span className="text-2xl text-dbz-blue-light ml-1">{suffix}</span>}
      </div>
      <div className="text-xs font-bold uppercase tracking-widest text-dbz-blue-light">{label}</div>
    </div>
  );
}

function AudienceTile({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  label: React.ReactNode;
}) {
  return (
    <div className="dbz-panel px-5 py-6 text-center">
      <div className="mb-3 flex justify-center text-dbz-orange">{icon}</div>
      <p className="font-saiyan text-3xl text-white leading-none">
        <TNumber value={value} />
      </p>
      <p className="mt-2 text-xs uppercase tracking-wider text-white/50">{label}</p>
    </div>
  );
}
