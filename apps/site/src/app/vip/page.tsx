import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { T } from "@/components/T";
import { VipPricingCards } from "@/components/stripe/VipPricingCards";
import { DonationsClientView } from "@/components/stripe/DonationsClientView";
import { getReferenceTranslations } from "@/lib/i18n/reference";

/** Metadata stays in the reference language, like the cached HTML (see `components/T.tsx`). */
export function generateMetadata(): Metadata {
  const t = getReferenceTranslations("billing.vip");
  return {
    title: `${t("title")} & Dons — Genki Dama`,
    description: t("metaDescription"),
    alternates: { canonical: "/vip" },
  };
}

const LINK =
  "inline-flex min-h-11 items-center text-sm text-white/80 underline underline-offset-4 hover:text-dbz-yellow";

export default function VipPage() {
  return (
    <PageShell width="narrow">
      <PageHeader
        title="Club VIP, Abonnements & Dons"
        subtitle="Soutiens dragonballfr.com : rejoins le Club VIP (mensuel/annuel sans publicité) ou participe à la Genki Dama par un don ponctuel."
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <a
          href="#club-vip"
          className="inline-flex min-h-10 items-center rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 transition-colors"
        >
          Club VIP &amp; Abonnements
        </a>
        <a
          href="#donations"
          className="inline-flex min-h-10 items-center rounded-xl border border-sky-400/45 bg-sky-500/15 px-4 text-xs font-extrabold text-sky-200 hover:bg-sky-500/25 transition-colors"
        >
          Dons &amp; Genki Dama
        </a>
        <Link
          href="/account/billing"
          className="ml-auto inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white/80 hover:text-dbz-yellow"
        >
          <T k="billing.accountBillingLink" />
        </Link>
      </div>

      {/* Section 1: Club VIP & Abonnements */}
      <section id="club-vip" className="scroll-mt-24">
        <VipPricingCards />
        <p className="mt-6 text-[0.9375rem] leading-relaxed text-white/80">
          <T k="billing.vip.note" />
        </p>
      </section>

      <hr className="my-12 border-white/12" />

      {/* Section 2: Dons & Genki Dama */}
      <section id="donations" className="scroll-mt-24 space-y-6">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
            <T k="billing.donations.title" />
          </h2>
          <p className="text-sm text-white/75">
            <T k="billing.donations.description" />
          </p>
        </div>
        <DonationsClientView />
      </section>

      <nav aria-labelledby="vip-more" className="mt-8 flex flex-wrap gap-x-6">
        <span id="vip-more" className="sr-only">
          <T k="billing.accountTitle" />
        </span>
        <Link href="/account/billing" className={LINK}>
          <T k="billing.accountBillingLink" />
        </Link>
      </nav>
    </PageShell>
  );
}
