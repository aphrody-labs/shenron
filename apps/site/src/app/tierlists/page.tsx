import { DomainBar, PageShell } from "@/components/kit";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { TierlistView } from "@/components/tierlist/TierlistView";
import { getLikeCountsFor, listTierlists } from "@/lib/tierlists";
import { ogMeta } from "@/lib/og";
import { T } from "@/components/T";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "Tierlists",
  description:
    "Classe l'univers Dragon Ball : tierlists de personnages créées et partagées par la communauté.",
  ...ogMeta({
    title: "Tierlists Dragon Ball",
    description: "Classe les personnages de Dragon Ball. Tierlists créées par la communauté.",
    canonical: "/tierlists",
  }),
};

export default async function TierlistsPage() {
  const lists = await listTierlists(60).catch(() => []);
  const likeCounts = await getLikeCountsFor(lists.map((l) => l.id)).catch(
    () => ({}) as Record<string, number>,
  );

  return (
    <PageShell width="narrow">
      {/* Pont staff → curation des tier lists, invisible pour les visiteurs. */}
      <DomainBar domain="tierlists" className="mb-6" />

      <PageHeader
        eyebrow={<T k="tierlists.community" />}
        title={<T k="tierlists.title" />}
        subtitle={<T k="tierlists.indexSubtitle" />}
      />

      <div className="mb-10 flex flex-wrap justify-center gap-3">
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
                        <T k="tierlists.cardCount" values={{ count: totalItems }} />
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
