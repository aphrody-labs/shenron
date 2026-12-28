import { DomainBar, PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Flame, Sparkles, Trophy } from "lucide-react";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { TierlistView } from "@/components/tierlist/TierlistView";
import { SITE_URL } from "@/lib/config";
import {
  getCommunityConsensus,
  listTierlistsGallery,
  type TierlistGallerySort,
} from "@/lib/tierlists";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T } from "@/components/T";

export const dynamic = "force-dynamic";

const TIERLISTS_TITLE = "Tierlists Dragon Ball";
const TIERLISTS_DESCRIPTION =
  "Classe l'univers Dragon Ball : tierlists de personnages, transformations, techniques, sagas et films créées et partagées par la communauté.";

export const metadata: Metadata = {
  title: TIERLISTS_TITLE,
  description: TIERLISTS_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "tierlist Dragon Ball",
      "tierlists Dragon Ball",
      "classement personnages Dragon Ball",
      "tierlist Super Saiyan",
    ],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: TIERLISTS_TITLE,
    description: "Classe les personnages de Dragon Ball. Tierlists créées par la communauté.",
    canonical: "/tierlists",
    type: "website",
  }),
};

const TEMPLATE_FILTERS = [
  { key: "all", labelKey: "tierlists.gallery.filterAll" },
  { key: "official", labelKey: "tierlists.officialBadge" },
  { key: "personnages", labelKey: "tierlists.templates.characters.title" },
  { key: "personnages-variantes", labelKey: "tierlists.templates.variants.title" },
  { key: "transformations", labelKey: "tierlists.templates.transformations.title" },
  { key: "techniques", labelKey: "tierlists.templates.techniques.title" },
  { key: "sagas", labelKey: "tierlists.templates.sagas.title" },
  { key: "films", labelKey: "tierlists.templates.movies.title" },
] as const;

const SORT_OPTIONS: Array<{ key: TierlistGallerySort; labelKey: string }> = [
  { key: "featured", labelKey: "tierlists.gallery.sortFeatured" },
  { key: "likes", labelKey: "tierlists.gallery.sortLikes" },
  { key: "recent", labelKey: "tierlists.gallery.sortRecent" },
];

export default async function TierlistsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; template?: string; q?: string; view?: string }>;
}) {
  const sp = await searchParams;
  const tTier = await getTranslations("tierlists");
  const sort: TierlistGallerySort =
    sp.sort === "likes" || sp.sort === "recent" ? sp.sort : "featured";
  const template = sp.template?.trim() || "all";
  const q = sp.q?.trim() || "";
  const consensusTemplate =
    template !== "all" && template !== "official" ? template : "personnages";

  const [{ lists, likeCounts }, consensus] = await Promise.all([
    listTierlistsGallery({ sort, template, q, limit: 60 }).catch(() => ({
      lists: [],
      likeCounts: {} as Record<string, number>,
    })),
    getCommunityConsensus(consensusTemplate).catch(() => ({
      tiers: [],
      totalLists: 0,
      totalVotes: 0,
      topFavorites: [],
    })),
  ]);

  function buildHref(overrides: { sort?: string; template?: string; q?: string }) {
    const params = new URLSearchParams();
    const nextSort = overrides.sort ?? sort;
    const nextTemplate = overrides.template ?? template;
    const nextQ = overrides.q !== undefined ? overrides.q : q;
    if (nextSort && nextSort !== "featured") params.set("sort", nextSort);
    if (nextTemplate && nextTemplate !== "all") params.set("template", nextTemplate);
    if (nextQ) params.set("q", nextQ);
    const qs = params.toString();
    return qs ? `/tierlists?${qs}` : "/tierlists";
  }

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: TIERLISTS_TITLE,
    description: TIERLISTS_DESCRIPTION,
    url: `${SITE_URL}/tierlists`,
    inLanguage: "fr",
  };

  return (
    <PageShell width="narrow">
      <JsonLd data={collectionLd} />
      {/* Pont staff → curation des tier lists, invisible pour les visiteurs. */}
      <DomainBar domain="tierlists" className="mb-6" />

      <PageHeader
        eyebrow={<T k="tierlists.community" />}
        title={<T k="tierlists.title" />}
        subtitle={<T k="tierlists.indexSubtitle" />}
      />

      <div className="mb-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/tierlists/new"
          className="rounded-xl bg-gradient-to-r from-dbz-orange to-dbz-amber px-6 py-3 text-sm font-bold uppercase tracking-wide text-black shadow-[0_8px_28px_rgba(243,132,24,.3)] transition-all hover:brightness-110"
        >
          <T k="tierlists.createMine" />
        </Link>
        <Link
          href="/tierlists/mine"
          className="rounded-xl border border-white/15 bg-white/[0.03] px-6 py-3 text-sm font-bold uppercase tracking-wide text-white/85 transition-colors hover:border-dbz-amber/50 hover:text-white"
        >
          <T k="tierlists.mine" />
        </Link>
      </div>

      {/* Bannière Défi communautaire */}
      <section className="mb-8 overflow-hidden rounded-2xl border border-dbz-orange/35 bg-[linear-gradient(135deg,rgba(243,132,24,.16),rgba(246,177,45,.05)_45%,rgba(12,12,16,.9))] p-5 shadow-[0_14px_40px_rgba(0,0,0,.35)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 font-scouter text-[11px] font-bold uppercase tracking-[0.2em] text-dbz-amber">
              <Flame size={14} aria-hidden />
              <T k="tierlists.challenge.eyebrow" />
            </p>
            <h2 className="mt-1 font-saiyan text-2xl text-white sm:text-3xl">
              <T k="tierlists.challenge.title" />
            </h2>
            <p className="mt-1 text-sm text-white/70">
              <T k="tierlists.challenge.description" />
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              href="/tierlists/new?template=personnages"
              className="rounded-xl bg-dbz-orange px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-black transition-all hover:brightness-110"
            >
              <T k="tierlists.challenge.ctaCharacters" />
            </Link>
            <Link
              href="/tierlists/new?template=transformations"
              className="rounded-xl border border-dbz-amber/40 bg-black/35 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-dbz-amber transition-colors hover:bg-dbz-amber/15"
            >
              <T k="tierlists.challenge.ctaTransformations" />
            </Link>
          </div>
        </div>
      </section>

      {/* Consensus communautaire DBFR (agrégation en direct des tierlists publiées) */}
      {consensus.totalLists > 0 && consensus.totalVotes > 0 && (
        <section className="mb-10 rounded-2xl border border-white/12 bg-[#141218]/90 p-5 shadow-[0_14px_40px_rgba(0,0,0,.35)]">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 font-scouter text-[11px] font-bold uppercase tracking-[0.18em] text-dbz-amber">
                <Trophy size={14} aria-hidden />
                <T k="tierlists.consensus.eyebrow" />
              </p>
              <h2 className="mt-1 font-saiyan text-2xl text-white sm:text-3xl">
                <T k="tierlists.consensus.title" />
              </h2>
              <p className="mt-1 text-xs text-white/55">
                {tTier("consensus.subtitle", {
                  lists: consensus.totalLists,
                  votes: consensus.totalVotes,
                })}
              </p>
            </div>
            {consensus.topFavorites.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {consensus.topFavorites.slice(0, 3).map((fav, idx) => (
                  <span
                    key={fav.id}
                    className="inline-flex items-center gap-1 rounded-full border border-dbz-amber/30 bg-dbz-amber/10 px-2.5 py-1 text-[11px] font-semibold text-dbz-amber"
                  >
                    <Sparkles size={11} aria-hidden />
                    {tTier("consensusRank", {
                      rank: idx + 1,
                      label: fav.label,
                      sPercent: fav.sPercent,
                    })}
                  </span>
                ))}
              </div>
            )}
          </div>
          <TierlistView tiers={consensus.tiers} compact />
        </section>
      )}

      {/* Barre de filtres & tri de la galerie */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/35 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SORT_OPTIONS.map((opt) => (
              <Link
                key={opt.key}
                href={buildHref({ sort: opt.key })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                  sort === opt.key
                    ? "border-dbz-amber bg-dbz-amber/15 text-dbz-amber"
                    : "border-white/12 text-white/65 hover:border-white/35 hover:text-white"
                }`}
              >
                <T k={opt.labelKey} />
              </Link>
            ))}
          </div>
          <form action="/tierlists" method="get" className="flex items-center gap-2">
            {sort !== "featured" && <input type="hidden" name="sort" value={sort} />}
            {template !== "all" && <input type="hidden" name="template" value={template} />}
            <input
              aria-label={tTier("searchPlaceholder")}
              name="q"
              defaultValue={q}
              placeholder={tTier("searchPlaceholder")}
              className="w-48 rounded-lg border border-white/15 bg-black/55 px-3 py-1.5 text-xs text-white outline-none focus:border-dbz-amber sm:w-56"
            />
            <button
              type="submit"
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/80 hover:border-dbz-amber/50 hover:text-dbz-amber"
            >
              {tTier("searchGo")}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {TEMPLATE_FILTERS.map((f) => (
            <Link
              key={f.key}
              href={buildHref({ template: f.key })}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                template === f.key
                  ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                  : "border-white/12 text-white/60 hover:border-white/35 hover:text-white"
              }`}
            >
              <T k={f.labelKey} />
            </Link>
          ))}
        </div>
      </div>

      {lists.length === 0 ? (
        <div className="dbz-panel p-8 text-center">
          <p className="font-saiyan text-2xl uppercase text-dbz-orange">
            <T k="tierlists.emptyTitle" />
          </p>
          <p className="mt-2 text-white/60">
            <T k="tierlists.emptyText" />
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {lists.map((tl) => {
            const totalItems = tl.tiers.reduce((n, t) => n + t.items.length, 0);
            const authorDiscordId = tl.author?.discordId;
            return (
              <article
                key={tl.id}
                className="dbz-panel group flex flex-col p-4 transition-all hover:border-dbz-orange/60 hover:shadow-[0_12px_36px_rgba(243,132,24,.12)]"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      {tl.official && (
                        <span className="rounded-full border border-dbz-yellow/40 bg-dbz-yellow/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-yellow">
                          <T k="tierlists.officialBadge" />
                        </span>
                      )}
                      {tl.featured && (
                        <span className="rounded-full border border-dbz-orange/40 bg-dbz-orange/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-orange">
                          <T k="tierlists.featuredBadge" />
                        </span>
                      )}
                      <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/60">
                        {tTier("cardCount", { count: totalItems })}
                      </span>
                    </div>
                    <h2 className="truncate text-lg font-bold text-white">
                      <Link
                        href={`/tierlists/${tl.slug}`}
                        className="transition-colors hover:text-dbz-amber"
                      >
                        {tl.title}
                      </Link>
                    </h2>
                    <p className="mt-0.5 text-[12px] text-white/55">
                      {tl.author?.username != null ? (
                        authorDiscordId ? (
                          <Link
                            href={`/profile/${authorDiscordId}`}
                            className="transition-colors hover:text-dbz-orange hover:underline"
                          >
                            <T k="tierlists.byAuthor" values={{ author: tl.author.username }} />
                          </Link>
                        ) : (
                          <T k="tierlists.byAuthor" values={{ author: tl.author.username }} />
                        )
                      ) : (
                        <T k="tierlists.byAnonymous" />
                      )}
                    </p>
                  </div>
                  {(likeCounts[tl.id] ?? 0) > 0 && (
                    <span className="shrink-0 rounded-full border border-rose-500/25 bg-rose-500/15 px-2.5 py-0.5 text-[12px] font-bold text-rose-300">
                      ♥ {likeCounts[tl.id]}
                    </span>
                  )}
                </div>
                <Link href={`/tierlists/${tl.slug}`} className="block flex-1">
                  <TierlistView tiers={tl.tiers} compact />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
