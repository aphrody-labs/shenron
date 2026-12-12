import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { TierlistEditor } from "@/components/tierlist/TierlistEditor";
import {
  TIERLIST_TEMPLATES,
  emptyTiers,
  getTierlistBySlug,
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

/** Templates affichés dans le sélecteur (on masque l'alias historique `personnages-all`). */
const PICKER_TEMPLATES = TIERLIST_TEMPLATES.filter((t) => t.key !== "personnages-all");

export default async function CreerTierlistPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string; from?: string }>;
}) {
  await requireUser("/tierlists/new");
  const sp = await searchParams;
  const t = await getTranslations("tierlists");

  // Mode « Faire ma version » (fork d'une tierlist existante via `?from=<slug>`).
  if (sp.from) {
    const source = await getTierlistBySlug(sp.from);
    if (source) {
      const sourceItems = source.tiers.flatMap((tier) => tier.items);
      const seen = new Set(sourceItems.map((i) => i.id));
      const basePool = source.templateKey ? await getTierlistPool(source.templateKey) : [];
      const mergedPool = [...sourceItems, ...basePool.filter((item) => !seen.has(item.id))];
      const freshTiers = source.tiers.map((tier) => ({ ...tier, items: [] }));

      return (
        <PageShell width="narrow">
          <PageHeader
            eyebrow={t("eyebrow")}
            title={t("forkTitle")}
            subtitle={t("forkSubtitle", { title: source.title })}
            size="md"
          />
          <TierlistEditor
            templateKey={source.templateKey}
            defaultTitle={t("forkDefaultTitle", { title: source.title })}
            defaultDescription={source.description ?? ""}
            pool={mergedPool}
            initialTiers={freshTiers.length > 0 ? freshTiers : emptyTiers()}
          />
          <p className="mt-6 text-center text-[13px] text-white/50">
            <Link href="/tierlists/new" className="hover:text-white/80">
              {t("changeTheme")}
            </Link>
          </p>
        </PageShell>
      );
    }
  }

  const tpl = sp.template ? getTierlistTemplate(sp.template) : undefined;

  // Étape 1 — choix du template (pool d'images).
  if (!tpl) {
    return (
      <PageShell width="narrow">
        <PageHeader eyebrow={t("eyebrow")} title={t("create")} subtitle={t("pickTheme")} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PICKER_TEMPLATES.map((template, idx) => (
            <Link
              key={template.key}
              href={`/tierlists/new?template=${template.key}`}
              className="dbz-panel group relative overflow-hidden p-5 transition-all hover:border-dbz-orange/65 hover:shadow-[0_12px_32px_rgba(243,132,24,.15)]"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="rounded-full border border-dbz-amber/30 bg-dbz-amber/10 px-2.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-wider text-dbz-amber">
                  {idx === 0 ? "★" : `#${idx + 1}`}
                </span>
              </div>
              <h2 className="text-lg font-bold text-white transition-colors group-hover:text-dbz-amber">
                {t(`templates.${template.messageKey}.title`)}
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-white/60">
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
        <Link href="/tierlists/new" className="hover:text-white/80">
          {t("changeTheme")}
        </Link>
      </p>
    </PageShell>
  );
}
