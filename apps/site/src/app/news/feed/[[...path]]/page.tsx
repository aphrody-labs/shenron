/**
 * /news/feed — le fil d'actualité unifié, une URL par onglet et par page.
 *
 * Deux natures d'événements publics : les parutions de la rédaction et les
 * discussions. Les révisions du wiki et les contributions relues ont été
 * retirées du fil public le 2026-09-12 — elles racontaient la fabrication du
 * site plutôt que Dragon Ball.
 *
 * **Pourquoi un catch-all plutôt qu'un `?filter=`** : lire `searchParams` rend la
 * page dynamique sous Next 16 (`private, no-store`), même avec `revalidate`. Le
 * fil — une des pages les plus rafraîchies du site — serait recalculé à chaque
 * visite et jamais mis en cache CDN. Ici chaque combinaison onglet/page est une
 * route prérendable :
 *
 *     /news/feed                     → tout (`all`), page 1
 *     /news/feed/page/2              → tout (`all`), page 2
 *     /news/feed/discussions         → onglet discussions, page 1
 *     /news/feed/discussions/page/3  → onglet discussions, page 3
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FeedStream } from "@/components/feed/FeedStream";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { SectionHeading } from "@aphrody/shenron-ui/layout/SectionHeading";
import { EmptyState, LinkPager, StatTiles } from "@/components/kit";
import { DISCORD_INVITE } from "@/lib/config";
import { feedCounters, feedHref, isFeedFilter, listFeed, type FeedFilter } from "@/lib/feed";

export const revalidate = 60;
export const dynamicParams = true;

/** Segments reconnus : `[]`, `[filter]`, `["page", n]`, `[filter, "page", n]`. */
function parseSegments(
  segments: string[] | undefined,
): { filter: FeedFilter; page: number } | null {
  const parts = segments ?? [];
  if (parts.length === 0) return { filter: "discussions", page: 1 };

  let filter: FeedFilter = "discussions";
  let rest = parts;
  if (isFeedFilter(parts[0])) {
    // `/news/feed/all` serait un doublon de `/news/feed` : forme canonique unique.
    if (parts[0] === "all") return null;
    filter = parts[0];
    rest = parts.slice(1);
  }

  if (rest.length === 0) return { filter, page: 1 };
  if (rest.length !== 2 || rest[0] !== "page") return null;
  // `/page/01` ou `/page/1` créeraient des doublons : entier canonique ≥ 2 seul.
  if (!/^[1-9][0-9]*$/.test(rest[1]!)) return null;
  const page = Number(rest[1]);
  if (page < 2) return null;
  return { filter, page };
}

/** Onglet prérendu : la page 1 du fil des discussions communautaires. */
export function generateStaticParams(): Array<{ path: string[] }> {
  return [{ path: ["discussions"] }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}): Promise<Metadata> {
  const parsed = parseSegments((await params).path);
  if (!parsed) return {};
  const { page } = parsed;
  const suffix = page > 1 ? ` — page ${page}` : "";
  return {
    title: `Discussions de la communauté Dragon Ball${suffix}`,
    description:
      "Le fil des discussions et commentaires de la communauté Dragon Ball sur les actualités et le wiki.",
    alternates: { canonical: feedHref("discussions", page) },
    // Les pages 2+ existent pour la découverte, pas pour ranker : `follow` seul
    // suffit à faire crawler les liens qu'elles contiennent.
    robots: page > 1 ? { index: false, follow: true } : undefined,
  };
}

export default async function FeedPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const parsed = parseSegments((await params).path);
  if (!parsed) notFound();
  const { filter, page } = parsed;

  // Les articles vivent sur `/news` (hub unifié temps réel) — zéro duplication.
  if (filter === "articles") {
    permanentRedirect(page > 1 ? `/news/page/${page}` : "/news");
  }

  const [data, counters] = await Promise.all([
    listFeed({ filter: "discussions", page }),
    feedCounters().catch(() => null),
  ]);

  if (page > 1 && data.entries.length === 0) notFound();

  return (
    <PageShell rhythm="tight">
      <Breadcrumbs
        className="mb-8"
        items={[
          { label: "Actualités", href: "/news" },
          { label: "Discussions", href: "/news/feed/discussions" },
          ...(page > 1 ? [{ label: `Page ${page}` }] : []),
        ]}
      />

      <SectionHeading
        level={1}
        title="Discussions de la communauté"
        standfirst="Les derniers commentaires et échanges des membres sur les actualités et le wiki Dragon Ball."
        actions={
          <>
            <Link href="/news" className="toriyama-btn !text-[0.75rem]">
              Actualités (Temps réel)
            </Link>
            <a
              href="/news/rss.xml"
              className="toriyama-btn-secondary !text-[0.75rem]"
              title="Flux RSS des articles"
            >
              Flux RSS
            </a>
          </>
        }
      />

      {counters && (
        <StatTiles
          className="mt-8"
          items={[
            { label: "Discussions", value: counters.discussions, href: feedHref("discussions") },
            { label: "Actualités", value: counters.articles, href: "/news" },
          ]}
        />
      )}

      <div className="mt-8">
        {data.entries.length === 0 ? (
          <EmptyState
            title="Aucune discussion pour l'instant"
            description="Les commentaires publiés sur les actualités et le wiki apparaîtront ici."
            actions={[
              { href: "/news", label: "Voir les actualités" },
              { href: "/wiki", label: "Explorer le wiki" },
              { href: DISCORD_INVITE, label: "Rejoindre le Discord", external: true },
            ]}
          />
        ) : (
          <FeedStream entries={data.entries} />
        )}
      </div>

      <LinkPager
        className="mt-12"
        page={page}
        pages={data.hasMore ? Math.max(data.pages, page + 1) : data.pages}
        href={(p) => feedHref("discussions", p)}
      />
    </PageShell>
  );
}
