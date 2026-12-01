/**
 * Corps partagé de la page Actualités — rendu par `/news` (page 1) ET par
 * `/news/page/[n]` (pages suivantes).
 *
 * Trois décisions structurent ce fichier :
 *
 *  1. **Une seule page d'actualité.** Les parutions de la rédaction tiennent la
 *     tête de page — ce sont elles qui se lisent — et les dernières discussions
 *     suivent, avec le chemin vers le fil complet (`/news/feed`). Le flux des
 *     révisions du wiki, un temps présenté ici, a été retiré du public le
 *     2026-09-12 : il racontait la fabrication du site.
 *
 *  2. **Pourquoi deux routes plutôt qu'un `?page=`** : lire `searchParams` rend
 *     une page dynamique sous Next 16 (`cache-control: private, no-store`), même
 *     avec `export const revalidate`. L'index des actualités — la page la plus
 *     crawlée après la home — était donc recalculé à chaque visite et jamais mis
 *     en cache CDN. Segmenter la pagination en routes statiques rend les deux
 *     prérendables.
 *
 *  3. **Mobile d'abord, la largeur ensuite.** Sur téléphone, une seule colonne :
 *     la une, puis les cartes, puis le fil en lignes pleine largeur. Sur un grand
 *     écran (`xl`), le fil passe en colonne latérale à côté des articles au lieu
 *     d'attendre sous la pagination : la largeur sert à lire les deux à la fois.
 *     Un seul titre de page (`h1`) : la bannière éditable de `/admin/banners`
 *     reste une image d'en-tête dans la colonne, plus un second bandeau-titre.
 */
import Image from "next/image";
import Link from "next/link";
import { cache } from "react";
import { desc } from "drizzle-orm";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { SectionHeading } from "@aphrody/shenron-ui/layout/SectionHeading";
import { dateCourte, dateLongue } from "@/lib/dates";
import { db } from "@/lib/db";
import { posts as postsTable } from "@/db/schema";
import { publicPostFilter } from "@/lib/posts";
import { countCommentsBatch, reactionCounts } from "@/lib/social";
import { listFeed, feedHref } from "@/lib/feed";
import { getAllOfficialNewsItems } from "@/lib/news-catalog";
import { fetchLiveExternalNews } from "@/lib/live-news";
import { classifyTextCategories, type NewsSearchItem } from "@/lib/news-types";
import { NewsSearchExplorer } from "@/components/news/NewsSearchExplorer";
import { VieEmpty } from "@/components/site/VieEmpty";
import { VieStage } from "@aphrody/shenron-ui/vie/VieStage";
import { AdUnit } from "@/components/ads/AdUnit";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FeedStream } from "@/components/feed/FeedStream";
import {
  CardGrid,
  Chip,
  ChipRow,
  DomainBar,
  LinkPager,
  MangaCard,
  SocialCounts,
} from "@/components/kit";
import { T } from "@/components/T";

const POSTS_PER_PAGE = 12;
/** Événements du fil montrés à côté de l'index (aperçu, pas la liste complète). */
const FEED_PREVIEW = 8;

/** URL canonique d'une page du journal (page 1 = la racine, jamais `/page/1`). */
export const journalHref = (p: number) => (p <= 1 ? "/news" : `/news/page/${p}`);

/**
 * Nombre d'articles en ligne. Mémoïsé par `cache()` : la page `/news` (qui
 * calcule le `rel="next"`) et `JournalIndex` (qui affiche le total) le
 * demandaient chacune de leur côté, soit deux `COUNT` identiques par rendu.
 */
const comptePublies = cache(async (): Promise<number> => db.$count(postsTable, publicPostFilter()));

/** Nombre total de pages publiées — sert aussi à `generateStaticParams`. */
export async function journalPageCount(): Promise<number> {
  const total = await comptePublies();
  return Math.max(1, Math.ceil(total / POSTS_PER_PAGE));
}

export async function JournalIndex({
  page,
  banner,
}: {
  page: number;
  /** Bannière éditable (`pageHero("news")`), affichée en page 1 seulement. */
  banner?: string | null;
}) {
  const offset = (page - 1) * POSTS_PER_PAGE;
  const visible = publicPostFilter();

  const [rows, totalCount, allTags, discussionsFeed, liveExternalItems] = await Promise.all([
    // Colonnes explicites : la sélection par défaut rapatriait le corps entier
    // des 12 articles (`body`, `contentJson`, `contentHtml`) pour n'afficher
    // qu'un titre, un chapô et une vignette. Idem pour l'auteur, dont seuls le
    // pseudo et l'avatar sont écrits.
    Promise.resolve()
      .then(() =>
        db.query.posts.findMany({
          where: visible,
          orderBy: [desc(postsTable.publishedAt), desc(postsTable.id)],
          limit: POSTS_PER_PAGE,
          offset,
          columns: {
            id: true,
            slug: true,
            title: true,
            excerpt: true,
            cover: true,
            coverAlt: true,
            publishedAt: true,
            readingMinutes: true,
            tags: true,
            featured: true,
          },
          with: { author: { columns: { username: true, avatar: true } } },
        }),
      )
      .catch(() => []),
    comptePublies().catch(() => 0),
    // Thèmes réellement utilisés par les articles en ligne (pas de liste figée
    // qui pointerait vers des pages vides).
    Promise.resolve()
      .then(() => db.select({ tags: postsTable.tags }).from(postsTable).where(visible).limit(300))
      .catch(() => []),
    // En page 1, on ne charge que les discussions pour l'onglet dédié du hub
    // unifié — les articles ne sont jamais dupliqués.
    page === 1
      ? listFeed({ filter: "discussions", page: 1, perPage: FEED_PREVIEW }).catch(() => null)
      : Promise.resolve(null),
    page === 1 ? fetchLiveExternalNews().catch(() => []) : Promise.resolve([]),
  ]);

  const officialItems = page === 1 ? getAllOfficialNewsItems() : [];
  const editorialSearchItems: NewsSearchItem[] =
    page === 1
      ? rows.map((row) => {
          const cats = classifyTextCategories(
            `${row.title} ${row.excerpt} ${(row.tags ?? []).join(" ")}`,
          );
          return {
            slug: row.slug,
            title: row.title,
            excerpt: row.excerpt,
            image: row.cover,
            dateLabel: row.publishedAt ? dateCourte(row.publishedAt) : null,
            publishedIso: (row.publishedAt ?? new Date(0)).toISOString().slice(0, 10),
            year: row.publishedAt ? row.publishedAt.getUTCFullYear() : null,
            source: "editorial",
            sourceLabel: "Rédaction DBFR",
            language: "fr",
            categories: cats,
            primaryCategory: cats[0],
            tags: row.tags ?? [],
            readingMinutes: row.readingMinutes,
          };
        })
      : [];
  const seenSlugs = new Set<string>();
  const initialSearchItems = [
    ...editorialSearchItems,
    ...liveExternalItems,
    ...officialItems,
  ].filter((item) => {
    if (seenSlugs.has(item.slug)) return false;
    seenSlugs.add(item.slug);
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / POSTS_PER_PAGE));

  // Compteurs sociaux du lot affiché — deux requêtes pour douze cartes.
  const ids = rows.map((r) => r.id);
  const [likes, comments] = await Promise.all([
    reactionCounts("post", ids).catch(() => new Map<string, number>()),
    countCommentsBatch("post", ids).catch(() => new Map<string, number>()),
  ]);

  // La une n'apparaît que sur la première page : en page 2, elle serait un
  // doublon décoratif d'un article déjà vu.
  const [lead, ...rest] =
    page === 1 ? pickLead(rows) : [null as (typeof rows)[number] | null, ...rows];

  const tagCounts = new Map<string, number>();
  for (const r of allTags) {
    for (const t of r.tags ?? []) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  }
  const topTags = [...tagCounts.entries()].toSorted((a, b) => b[1] - a[1]).slice(0, 10);

  const discussions = discussionsFeed?.entries ?? [];

  const discussionsSlot = (
    <section aria-labelledby="fil-discussions" className="min-w-0">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="fil-discussions" className="text-lg font-bold text-white sm:text-xl">
            Dernières discussions de la communauté
          </h2>
          <p className="text-sm text-white/65">
            Commentaires récents sur les actualités et les fiches du wiki.
          </p>
        </div>
        <Link href={feedHref("discussions")} className="toriyama-btn-secondary text-[0.75rem]!">
          Toutes les discussions
        </Link>
      </div>
      <div className="mt-6">
        {discussions.length > 0 ? (
          <FeedStream entries={discussions} compact />
        ) : (
          <p className="rounded-xl border border-white/10 bg-black/30 p-6 text-sm text-white/65">
            Aucune discussion récente pour le moment. Ouvrez un article pour lancer l&apos;échange.
          </p>
        )}
      </div>
    </section>
  );

  return (
    <PageShell rhythm="tight">
      <Breadcrumbs
        className="mb-6"
        items={[
          { label: "Actualités", href: "/news" },
          ...(page > 1 ? [{ label: `Page ${page}` }] : []),
        ]}
      />

      {/* Pont staff → back-office : un rédacteur qui relit l'index ouvre l'écran
			    de gestion sans repasser par la sidebar d'administration. */}
      <DomainBar
        domain="news"
        className="mb-6"
        actions={[{ href: "/admin/posts/new", label: "Écrire un article" }]}
      />

      {/* Bannière de rubrique : une image d'en-tête DANS la colonne, décorative
			    (le titre de page reste le `h1` ci-dessous, un seul par page). */}
      {page === 1 && banner && (
        <div
          aria-hidden
          className="relative mb-8 aspect-[3/1] overflow-hidden rounded-lg border border-white/12 bg-dbz-card sm:aspect-[4/1] lg:aspect-[5/1]"
        >
          <Image
            src={banner}
            alt=""
            fill
            priority
            sizes="(max-width: 1180px) 100vw, 1180px"
            className="object-cover"
          />
        </div>
      )}

      <VieStage art="kinto">
        <SectionHeading
          level={1}
          title={<T k="communaute.news.title" />}
          standfirst={<T k="communaute.news.standfirst" />}
          actions={
            <>
              <Link href={feedHref("discussions")} className="toriyama-btn text-[0.75rem]!">
                Discussions
              </Link>
              <a href="/news/rss.xml" className="toriyama-btn-secondary text-[0.75rem]!">
                <T k="communaute.news.rss" />
              </a>
            </>
          }
        />
      </VieStage>

      <p className="mt-4 text-sm tabular-nums text-white/55">
        {totalCount} article{totalCount > 1 ? "s" : ""} de la rédaction
        {liveExternalItems.length > 0 &&
          ` · ${liveExternalItems.length} flux temps réel (FR/EN/JA)`}
        {officialItems.length > 0 && ` · ${officialItems.length} actualités officielles`}
      </p>

      {page === 1 && initialSearchItems.length > 0 && (
        <NewsSearchExplorer
          initialItems={initialSearchItems}
          discussionsCount={discussions.length}
          discussionsSlot={discussionsSlot}
        />
      )}

      {topTags.length > 0 && (
        <ChipRow className="mt-6">
          {topTags.map(([tag, count]) => (
            <Chip
              key={tag}
              href={`/news/theme/${encodeURIComponent(tag.toLowerCase())}`}
              className="min-h-11!"
            >
              {tag} <span className="opacity-50">{count}</span>
            </Chip>
          ))}
        </ChipRow>
      )}

      <div className="mt-10">
        {/* Page 1 renders the unified multi-source hub above — never duplicate articles below it. */}
        {rows.length === 0 && initialSearchItems.length === 0 ? (
          <VieEmpty kind="news" />
        ) : page === 1 || rows.length === 0 ? null : (
          <section aria-labelledby="articles-recents" className="min-w-0">
            <h2 id="articles-recents" className="sr-only">
              Articles récents
            </h2>
            {lead && (
              <LeadArticle
                post={lead}
                likes={likes.get(lead.id) ?? 0}
                comments={comments.get(lead.id) ?? 0}
              />
            )}

            {rest.length > 0 && (
              <CardGrid columns={3} className={lead ? "mt-8 sm:mt-10" : ""}>
                {rest.map((post) => (
                  <MangaCard
                    key={post.id}
                    href={`/news/${post.slug}`}
                    title={post.title}
                    badge="Article"
                    excerpt={post.excerpt}
                    image={post.cover}
                    imageAlt={post.coverAlt}
                    ratio="wide"
                    sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 380px"
                    meta={
                      <>
                        {post.publishedAt && (
                          <time dateTime={post.publishedAt.toISOString()}>
                            {dateCourte(post.publishedAt)}
                          </time>
                        )}
                        <span>{post.readingMinutes} min</span>
                      </>
                    }
                    footer={
                      <SocialCounters
                        likes={likes.get(post.id) ?? 0}
                        comments={comments.get(post.id) ?? 0}
                      />
                    }
                  />
                ))}
              </CardGrid>
            )}

            {/* Bannière display en bas de liste — au-dessus de la pagination,
						    donc jamais confondue avec un article de la grille. */}
            <AdUnit placement="display" className="mt-14" />

            <LinkPager className="mt-12" page={page} pages={totalPages} href={journalHref} />
          </section>
        )}
      </div>
    </PageShell>
  );
}

/** Remonte l'article « à la une » en tête, à défaut le plus récent. */
function pickLead<T extends { featured: boolean }>(rows: T[]): [T | null, ...T[]] {
  if (rows.length === 0) return [null];
  const idx = rows.findIndex((r) => r.featured);
  const i = idx === -1 ? 0 : idx;
  return [rows[i], ...rows.slice(0, i), ...rows.slice(i + 1)];
}

type PostRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover: string | null;
  coverAlt: string | null;
  publishedAt: Date | null;
  readingMinutes: number;
  tags: string[];
  author: { username: string; avatar: string | null } | null;
};

/** Compteurs de la carte — `SocialCounts` du kit, avec le même texte vide. */
function SocialCounters({ likes, comments }: { likes: number; comments: number }) {
  return (
    <SocialCounts likes={likes} comments={comments} emptyLabel="Premier commentaire à écrire" />
  );
}

/** La une : carte large, vignette prioritaire (c'est l'image LCP de la page). */
function LeadArticle({
  post,
  likes,
  comments,
}: {
  post: PostRow;
  likes: number;
  comments: number;
}) {
  return (
    <MangaCard
      href={`/news/${post.slug}`}
      title={post.title}
      badge="À la une"
      excerpt={post.excerpt}
      image={post.cover}
      imageAlt={post.coverAlt}
      ratio="wide"
      priority
      sizes="(max-width: 1024px) 100vw, 1100px"
      className="lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-stretch [&>a]:lg:h-full [&>a_div]:lg:h-full [&>a_div]:lg:min-h-64 [&>a_div]:lg:aspect-auto"
      meta={
        <>
          {post.author?.username && <span>{post.author.username}</span>}
          {post.publishedAt && (
            <time dateTime={post.publishedAt.toISOString()}>{dateLongue(post.publishedAt)}</time>
          )}
          <span>{post.readingMinutes} min</span>
        </>
      }
      footer={<SocialCounters likes={likes} comments={comments} />}
    />
  );
}
