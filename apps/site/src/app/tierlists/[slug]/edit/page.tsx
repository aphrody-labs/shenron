import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { TierlistEditor } from "@/components/tierlist/TierlistEditor";
import { getTierlistBySlugForEditor, getTierlistPool } from "@/lib/tierlists";
import { requireUser } from "@/lib/session";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Modifier ma tierlist",
  robots: { index: false },
};

export default async function EditTierlistPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const me = await requireUser(`/tierlists/${slug}/edit`);
  if (!me.user) notFound();

  const tl = await getTierlistBySlugForEditor(slug, me.user.id, me.user.roleAdmin === true);
  if (!tl) notFound();

  const placedIds = new Set(tl.tiers.flatMap((tier) => tier.items.map((item) => item.id)));
  const fullPool = tl.templateKey ? await getTierlistPool(tl.templateKey) : [];
  const remainingPool = fullPool.filter((item) => !placedIds.has(item.id));
  const t = await getTranslations("tierlists");

  return (
    <PageShell width="narrow">
      <PageHeader eyebrow={t("eyebrow")} title={t("editTitle")} subtitle={tl.title} size="md" />
      <TierlistEditor
        templateKey={tl.templateKey}
        tierlistId={tl.id}
        defaultTitle={tl.title}
        defaultDescription={tl.description ?? ""}
        pool={remainingPool}
        initialTiers={tl.tiers}
      />
      <p className="mt-6 text-center text-[13px] text-white/50">
        <Link href={`/tierlists/${tl.slug}`} className="hover:text-white/85">
          {t("backToTierlist")}
        </Link>
      </p>
    </PageShell>
  );
}
