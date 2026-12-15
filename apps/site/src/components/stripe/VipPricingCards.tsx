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
  artwork: string;
  benefits: readonly string[];
}[] = [
  {
    key: "vip_monthly",
    title: "monthly",
    rank: "monthlyRank",
    per: "perMonth",
    artwork: "/dbz/transformations/goku-ssj.webp",
    benefits: ["benefitAds", "benefitBadge", "benefitSupport"],
  },
  {
    key: "vip_annual",
    title: "annual",
    rank: "annualRank",
    per: "perYear",
    artwork: "/dbz/transformations/goku-ssjb.webp",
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
      <fieldset className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <legend className="sr-only">{t("paymentMethodLabel")}</legend>
        <p aria-hidden className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">
          {t("paymentMethodLabel")}
        </p>
        <div className="inline-flex rounded-xl border border-white/15 bg-black/35 p-1">
          {(["stripe", "paypal"] as const).map((option) => {
            const checked = provider === option;
            const disabled = unavailable[option];
            return (
              <label
                key={option}
                className={`inline-flex min-h-9 cursor-pointer items-center rounded-lg px-3.5 text-xs font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-dbz-orange ${
                  disabled ? "cursor-not-allowed opacity-45" : ""
                } ${
                  checked
                    ? "bg-gradient-to-r from-dbz-orange to-dbz-yellow text-encre shadow-sm"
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
          className={`mb-5 rounded-xl border p-4 text-sm leading-relaxed text-white ${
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

      <div className="grid gap-5 md:grid-cols-2">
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
              className={`relative flex min-w-0 flex-col overflow-hidden rounded-2xl border p-5 sm:p-6 ${
                annual
                  ? "vip-card-annual border-dbz-yellow/75"
                  : "vip-card-monthly border-dbz-orange/45"
              }`}
            >
              {/* Floating Dragon Ball character render on the right side */}
              <img
                src={plan.artwork}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="vip-card-char pointer-events-none absolute -bottom-3 -right-2 hidden h-48 w-auto select-none object-contain opacity-90 sm:block"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 hidden w-44 bg-gradient-to-l from-transparent via-black/15 to-transparent sm:block"
              />

              <div className="relative z-[1] flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-3 sm:pr-24">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-scouter text-[11px] font-bold uppercase tracking-[0.18em] ${
                          annual ? "text-dbz-yellow" : "text-dbz-orange"
                        }`}
                      >
                        <DragonBallSphere
                          stars={annual ? 7 : 4}
                          size={18}
                          glow={annual}
                          decorative
                        />
                        {t(plan.rank)}
                      </span>
                      {annual && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-dbz-yellow to-dbz-orange px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-encre shadow-sm">
                          <Etoile size={11} aria-hidden />
                          {t("annualBadge")}
                        </span>
                      )}
                    </div>
                    <h2 id={titleId} className="mt-1.5 font-display text-2xl font-bold text-white">
                      {t(plan.title)}
                    </h2>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:pr-24">
                  <p
                    className={`font-saiyan text-5xl leading-none tabular-nums ${
                      annual ? "text-dbz-yellow" : "text-dbz-orange"
                    }`}
                  >
                    {formatPrice(offer.amount)}
                  </p>
                  <span className="font-sans text-sm text-white/75">{t(plan.per)}</span>
                </div>

                <p
                  className={`mt-1.5 text-xs font-semibold sm:pr-24 ${
                    annual ? "text-emerald-300" : "text-white/65"
                  }`}
                >
                  {annual
                    ? t("equivalentMonthly", { amount: formatPrice(Math.round(offer.amount / 12)) })
                    : t("cancelAnytimeShort")}
                </p>

                <ul className="mt-4 grid gap-2 border-t border-white/10 pt-4 text-sm leading-snug text-white/95 sm:pr-28">
                  {plan.benefits.map((benefit) => (
                    <li key={benefit} className="flex gap-2.5">
                      <Coche
                        size={16}
                        className={`mt-0.5 shrink-0 ${annual ? "text-dbz-yellow" : "text-dbz-orange"}`}
                        aria-hidden
                      />
                      <span>{t(benefit)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto grid gap-2 pt-5 sm:pr-28">
                  <button
                    type="button"
                    disabled={pending !== null || activeUnavailable}
                    aria-busy={isBusy}
                    aria-describedby={activeUnavailable ? `${titleId}-provider-off` : titleId}
                    onClick={() => void subscribe(plan.key, provider)}
                    className={`min-h-11 w-full normal-case tracking-normal text-sm font-bold ${
                      annual ? "toriyama-btn" : "toriyama-btn-secondary border-dbz-orange/60 hover:border-dbz-yellow"
                    }`}
                  >
                    {ctaLabel}
                  </button>
                  {activeUnavailable && (
                    <p
                      id={`${titleId}-provider-off`}
                      className="text-xs text-white/75"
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
