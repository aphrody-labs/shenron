import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { TierlistEditor } from "@/components/tierlist/TierlistEditor";
import {
  TIERLIST_TEMPLATES,
  emptyTiers,
  getTierlistPool,
  getTierlistTemplate,
} from "@/lib/tierlists";
import { requireUser } from "@/lib/session";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Créer une tierlist",
  robots: { index: false },
};

export default async function CreerTierlistPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  await requireUser("/tierlists/new");
  const sp = await searchParams;
  const tpl = sp.template ? getTierlistTemplate(sp.template) : undefined;
  const t = await getTranslations("tierlists");

  // Étape 1 — choix du template (pool d'images).
  if (!tpl) {
    return (
      <PageShell width="prose">
        <PageHeader eyebrow={t("eyebrow")} title={t("create")} subtitle={t("pickTheme")} />
        <div className="grid gap-4 sm:grid-cols-2">
          {TIERLIST_TEMPLATES.map((template) => (
            <Link
              key={template.key}
              href={`/tierlists/new?template=${template.key}`}
              className="dbz-panel block p-5 transition-colors hover:border-dbz-orange/60"
            >
              <h2 className="text-lg font-bold text-white">
                {t(`templates.${template.messageKey}.title`)}
              </h2>
              <p className="mt-1 text-[13px] text-white/55">
                {t(`templates.${template.messageKey}.description`)}
              </p>
            </Link>
          ))}
        </div>
        <p className="mt-8 text-center text-[13px] text-white/50">{t("cardsSource")}</p>
      </PageShell>
    );
  }

  // Étape 2 — éditeur sur le pool du template.
  const pool = await getTierlistPool(tpl.key);
  // Le template « libre » part d'une page blanche : on autorise un pool vide.
  const allowEmpty = tpl.source === "none";

  return (
    <PageShell width="narrow">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("yourRanking")}
        subtitle={t(`templates.${tpl.messageKey}.title`)}
        size="md"
      />
      {pool.length === 0 && !allowEmpty ? (
        <div className="dbz-panel p-8 text-center text-white/60">{t("poolUnavailable")}</div>
      ) : (
        <TierlistEditor
          templateKey={tpl.key}
          defaultTitle={t(`templates.${tpl.messageKey}.title`)}
          defaultDescription=""
          pool={pool}
          initialTiers={emptyTiers()}
        />
      )}
      <p className="mt-6 text-center text-[13px] text-white/50">
        <Link href="/tierlists/new" className="hover:text-white/70">
          {t("changeTheme")}
        </Link>
      </p>
    </PageShell>
  );
}
