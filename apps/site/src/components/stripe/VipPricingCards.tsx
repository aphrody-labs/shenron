"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Coche, Etoile } from "@aphrody/shenron-ui/icones";
import { DragonBallSphere } from "@aphrody/shenron-ui/toriyama";
import { STRIPE_PLANS } from "@/lib/billing-catalog";
import {
  PROVIDER_LABEL_KEY,
  readPaymentFailure,
  signInHref,
  type PaymentFailure,
} from "@/components/stripe/payment-errors";

type PlanKey = keyof typeof STRIPE_PLANS;
type Provider = "stripe" | "paypal";

const PLANS: {
  key: PlanKey;
  title: "monthly" | "annual";
  rank: "monthlyRank" | "annualRank";
  per: "perMonth" | "perYear";
  benefits: readonly string[];
}[] = [
  {
    key: "vip_monthly",
    title: "monthly",
    rank: "monthlyRank",
    per: "perMonth",
    benefits: ["benefitAds", "benefitBadge", "benefitSupport"],
  },
  {
    key: "vip_annual",
    title: "annual",
    rank: "annualRank",
    per: "perYear",
    benefits: ["benefitAds", "benefitBadgeAnnual", "benefitSavings", "benefitSupport"],
  },
];

/**
 * The two VIP plans. Every listed benefit matches live code behavior:
 * ad exemption (`/api/ads/eligibility`), profile/leaderboard/tierlist badges (`VipBadge`),
 * annual two-month savings, and direct infrastructure funding.
 */
export function VipPricingCards() {
  const locale = useLocale();
  const t = useTranslations("billing.vip");
  const tBilling = useTranslations("billing");
  const id = useId();
  const [provider, setProvider] = useState<Provider>("stripe");
  const [pending, setPending] = useState<{ plan: PlanKey; provider: Provider } | null>(null);
  const [failure, setFailure] = useState<PaymentFailure | null>(null);
  const [unavailable, setUnavailable] = useState<Record<Provider, boolean>>({
    stripe: false,
    paypal: false,
  });

  const formatPrice = (amount: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(amount / 100);

  const subscribe = async (plan: PlanKey, selectedProvider: Provider) => {
    setPending({ plan, provider: selectedProvider });
    setFailure(null);
    try {
      const response = await fetch(`/api/${selectedProvider}/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (!response.ok) {
        const next = await readPaymentFailure(response);
        if (next.providerUnavailable) {
          const updated = { ...unavailable, [selectedProvider]: true };
          setUnavailable(updated);
          const other: Provider = selectedProvider === "stripe" ? "paypal" : "stripe";
          if (!updated[other]) setProvider(other);
        }
        setFailure(next);
        return;
      }
      const data = (await response.json().catch(() => null)) as { url?: unknown } | null;
      if (typeof data?.url === "string") {
        window.location.assign(data.url);
        return;
      }
      setFailure({ key: "errors.default", providerUnavailable: false, signInRequired: false });
    } catch {
      setFailure({ key: "errors.default", providerUnavailable: false, signInRequired: false });
    } finally {
      setPending(null);
    }
  };

  const activeUnavailable = unavailable[provider];

  return (
    <div>
      <fieldset className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <legend className="sr-only">{t("paymentMethodLabel")}</legend>
        <p aria-hidden className="text-sm font-medium text-white/80">
          {t("paymentMethodLabel")}
        </p>
        <div className="inline-flex rounded-xl border border-dbz-border bg-dbz-bg p-1">
          {(["stripe", "paypal"] as const).map((option) => {
            const checked = provider === option;
            const disabled = unavailable[option];
            return (
              <label
                key={option}
                className={`inline-flex min-h-10 cursor-pointer items-center rounded-lg px-4 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-dbz-orange ${
                  disabled ? "cursor-not-allowed opacity-45" : ""
                } ${
                  checked
                    ? "bg-dbz-orange text-encre"
                    : "text-white/80 hover:bg-white/5 hover:text-white"
                }`}
              >
                <input
                  type="radio"
                  name={`${id}-provider`}
                  value={option}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => {
                    setProvider(option);
                    setFailure(null);
                  }}
                  className="sr-only"
                />
                <span>{tBilling(PROVIDER_LABEL_KEY[option])}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {failure && (
        <div
          role="alert"
          className={`mb-6 rounded-xl border p-4 text-sm leading-relaxed text-white ${
            failure.signInRequired
              ? "border-dbz-yellow/60 bg-dbz-yellow/10"
              : "border-dbz-red bg-dbz-red/15"
          }`}
        >
          <p>{tBilling(failure.key)}</p>
          {failure.signInRequired && (
            <Link href={signInHref()} className="toriyama-btn mt-3 normal-case tracking-normal">
              {tBilling("errors.signIn")}
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {PLANS.map((plan) => {
          const offer = STRIPE_PLANS[plan.key];
          const annual = plan.key === "vip_annual";
          const titleId = `${id}-${plan.key}`;
          const isBusy = pending?.plan === plan.key;
          const ctaLabel = isBusy ? t("redirecting") : t(provider);

          return (
            <article
              key={plan.key}
              aria-labelledby={titleId}
              className={`toriyama-panel flex min-w-0 flex-col p-6 sm:p-8 ${
                annual
                  ? "toriyama-burst border-dbz-yellow/75 bg-dbz-card"
                  : "border-dbz-border bg-dbz-card"
              }`}
            >
              <div className="relative z-[1] flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-scouter text-[11px] font-bold uppercase tracking-[0.18em] ${
                          annual ? "text-dbz-yellow" : "text-dbz-orange"
                        }`}
                      >
                        {t(plan.rank)}
                      </span>
                      {annual && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-dbz-yellow px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-encre">
                          <Etoile size={12} aria-hidden />
                          {t("annualBadge")}
                        </span>
                      )}
                    </div>
                    <h2 id={titleId} className="mt-2 font-display text-2xl font-bold text-white">
                      {t(plan.title)}
                    </h2>
                  </div>
                  <span aria-hidden className="shrink-0">
                    <DragonBallSphere
                      stars={annual ? 7 : 4}
                      size={annual ? 54 : 46}
                      glow={annual}
                      decorative
                    />
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <p className="font-saiyan text-5xl leading-none text-dbz-yellow tabular-nums">
                    {formatPrice(offer.amount)}
                  </p>
                  <span className="font-sans text-base text-white/75">{t(plan.per)}</span>
                </div>

                {annual ? (
                  <p className="mt-2 text-sm font-medium text-dbz-yellow/90">
                    {t("equivalentMonthly", { amount: formatPrice(Math.round(offer.amount / 12)) })}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-white/65">{t("cancelAnytimeShort")}</p>
                )}

                <p className="mt-4 text-[0.9375rem] leading-relaxed text-white/80">
                  {t(annual ? "annualDescription" : "monthlyDescription")}
                </p>

                <ul className="mt-6 grid gap-3 border-t border-white/10 pt-5 text-[0.9375rem] leading-relaxed text-white">
                  {plan.benefits.map((benefit) => (
                    <li key={benefit} className="flex gap-3">
                      <Coche
                        size={18}
                        className={`mt-0.5 shrink-0 ${annual ? "text-dbz-yellow" : "text-dbz-orange"}`}
                        aria-hidden
                      />
                      <span>{t(benefit)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto grid gap-2.5 pt-7">
                  <button
                    type="button"
                    disabled={pending !== null || activeUnavailable}
                    aria-busy={isBusy}
                    aria-describedby={activeUnavailable ? `${titleId}-provider-off` : titleId}
                    onClick={() => void subscribe(plan.key, provider)}
                    className={`min-h-12 w-full normal-case tracking-normal text-[0.9375rem] ${
                      annual ? "toriyama-btn" : "toriyama-btn-secondary"
                    }`}
                  >
                    {ctaLabel}
                  </button>
                  {activeUnavailable && (
                    <p
                      id={`${titleId}-provider-off`}
                      className="text-[0.8125rem] text-white/75"
                    >
                      {tBilling("errors.providerDisabled", {
                        provider: tBilling(PROVIDER_LABEL_KEY[provider]),
                      })}
                    </p>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
