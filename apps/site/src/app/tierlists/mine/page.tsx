import { PageShell } from "@/components/kit";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { MyTierlistManager } from "@/components/tierlist/MyTierlistManager";
import { listTierlistsByAuthor } from "@/lib/tierlists";
import { requireUser } from "@/lib/session";
import { UserNav } from "@/components/user/UserNav";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mes tierlists",
  robots: { index: false },
};

export default async function MesTierlistsPage() {
  const me = await requireUser("/tierlists/mine");
  const lists = me.user ? await listTierlistsByAuthor(me.user.id, 50).catch(() => []) : [];
  const t = await getTranslations("tierlists");

  return (
    <PageShell width="narrow" className="pb-28">
      <UserNav />
      <PageHeader eyebrow={t("eyebrow")} title={t("mine")} subtitle={t("mineSubtitle")} />
      <div className="mb-8 flex justify-center gap-4">
        <Link
          href="/tierlists/new"
          className="rounded-lg bg-dbz-orange px-5 py-2.5 text-sm font-bold text-black transition-opacity hover:opacity-90"
        >
          {t("create")}
        </Link>
        <Link
          href="/tierlists"
          className="rounded-lg border border-white/15 px-5 py-2.5 text-sm font-bold text-white/80 transition-colors hover:border-white/40"
        >
          {t("all")}
        </Link>
      </div>
      <MyTierlistManager
        initial={lists.map((list) => ({
          id: list.id,
          slug: list.slug,
          title: list.title,
          tiers: list.tiers,
        }))}
      />
    </PageShell>
  );
}
