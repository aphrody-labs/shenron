import { hasEditorialDatabase } from "@/lib/prerender";
import type { Metadata } from "next";
import type { ItemList, WithContext } from "schema-dts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy } from "lucide-react";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { JsonLd } from "@/components/JsonLd";
import { TierlistView } from "@/components/tierlist/TierlistView";
import { TierlistLike } from "@/components/tierlist/TierlistLike";
import { TierlistByline } from "@/components/tierlist/TierlistByline";
import { TierlistExportButton } from "@/components/tierlist/TierlistExportButton";
import { TierlistOwnerEditButton } from "@/components/tierlist/TierlistOwnerEditButton";
import { CommentThread } from "@/components/social/CommentThread";
import { T } from "@/components/T";
import { SITE_URL } from "@/lib/config";
import { getTierlistBySlug, listTierlists } from "@/lib/tierlists";
import { getVipTierByDiscordId } from "@/lib/vip-entitlements";
import { VipBadge } from "@/components/stripe/VipBadge";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  if (!hasEditorialDatabase()) return [];
  try {
    const lists = await listTierlists(100);
    return lists.map((t) => ({ slug: t.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tl = await getTierlistBySlug(slug);
  if (!tl) return { title: "Tierlist introuvable" };
  const desc =
    tl.description || `Tierlist Dragon Ball par ${tl.author?.username ?? "la communauté"}.`;
  return {
    title: tl.title,
    description: desc,
    keywords: mergeKeywords(
      [tl.title, "tierlist Dragon Ball", "classement Dragon Ball"],
      DRAGON_BALL_CORE_KEYWORDS,
    ),
    ...ogMeta({ title: tl.title, description: desc, canonical: `/tierlists/${slug}` }),
  };
}

export default async function TierlistPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tl = await getTierlistBySlug(slug);
  if (!tl) notFound();

  const totalItems = tl.tiers.reduce((n, t) => n + t.items.length, 0);
  const authorDiscordId = tl.author?.discordId;
  const authorVipTier = authorDiscordId ? await getVipTierByDiscordId(authorDiscordId) : null;

  const itemListElements = tl.tiers.flatMap((tier) =>
    tier.items.map((item) => ({
      name: `${tier.label} — ${item.label}`,
    })),
  );
  const itemListLd: WithContext<ItemList> = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: tl.title,
    description:
      tl.description || `Tierlist Dragon Ball par ${tl.author?.username ?? "la communauté"}.`,
    url: `${SITE_URL}/tierlists/${tl.slug}`,
    numberOfItems: totalItems,
    itemListElement: itemListElements.slice(0, 50).map((entry, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: entry.name,
    })),
  };

  return (
    <PageShell width="narrow">
      <JsonLd data={itemListLd} />
      <PageHeader
        eyebrow={<T k="tierlists.eyebrow" />}
        title={tl.title}
        subtitle={<TierlistByline author={tl.author?.username ?? null} count={totalItems} />}
      />

      <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
        {tl.official && (
          <span className="rounded-full border border-dbz-yellow/40 bg-dbz-yellow/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-dbz-yellow">
            <T k="tierlists.officialList" />
          </span>
        )}
        {tl.featured && (
          <span className="rounded-full border border-dbz-orange/40 bg-dbz-orange/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
            <T k="tierlists.featured" />
          </span>
        )}
        {authorVipTier && <VipBadge tier={authorVipTier} compact />}
        {authorDiscordId && tl.author?.username && (
          <Link
            href={`/profile/${authorDiscordId}`}
            className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-white/75 transition-colors hover:border-dbz-orange/60 hover:text-dbz-amber"
          >
            <T k="tierlists.viewAuthorProfile" values={{ author: tl.author.username }} />
          </Link>
        )}
      </div>

      {tl.description && <p className="mb-6 text-center text-white/65">{tl.description}</p>}

      <div className="dbz-panel p-4">
        <TierlistView tiers={tl.tiers} />
      </div>

      {/* Barre d'actions : Like, Export PNG / Copier le lien, Faire ma version, Modifier */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <TierlistLike tierlistId={tl.id} />
        <TierlistExportButton
          title={tl.title}
          author={tl.author?.username ?? null}
          tiers={tl.tiers}
        />
        <Link
          href={`/tierlists/new?from=${encodeURIComponent(tl.slug)}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-dbz-orange/45 bg-dbz-orange/15 px-4 py-2 text-sm font-bold text-dbz-orange transition-colors hover:bg-dbz-orange/25"
        >
          <Copy size={15} aria-hidden />
          <T k="tierlists.makeMyVersion" />
        </Link>
        <TierlistOwnerEditButton slug={tl.slug} authorUsername={tl.author?.username ?? null} />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <Link
          href="/tierlists"
          className="text-sm text-white/60 transition-colors hover:text-white"
        >
          <T k="tierlists.backToAll" />
        </Link>
        <Link
          href="/tierlists/new"
          className="rounded-xl bg-gradient-to-r from-dbz-orange to-dbz-amber px-5 py-2.5 text-sm font-bold text-black transition-all hover:brightness-110"
        >
          <T k="tierlists.createOwn" />
        </Link>
      </div>

      {/* Fil de discussion & débats sur les placements */}
      <section className="mt-12">
        <CommentThread target={`tierlist:${tl.id}`} callbackURL={`/tierlists/${tl.slug}`} />
      </section>
    </PageShell>
  );
}
