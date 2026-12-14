"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Base,
  Bibliotheque,
  BouclierCoche,
  ChevronBas,
  Coche,
  Crayon,
  Eclair,
  Etoile,
  Groupe,
  LienExterne,
  Trophee,
} from "@aphrody/shenron-ui/icones";
import {
  DragonBallSphere,
  KiAura,
  SenzuBean,
  ShenronSilhouette,
} from "@aphrody/shenron-ui/toriyama";
import {
  DONATION_TIERS,
  PAYPAL_ME_URL,
  buildPaypalMeUrl,
  type VipCommunitySnapshot,
  type VipEntitlement,
} from "@/lib/billing-catalog";
import { DISCORD_INVITE } from "@/lib/config";
import { DonationModal, type DonationTierId } from "@/components/stripe/DonationModal";
import { VipBadge } from "@/components/stripe/VipBadge";
import { VipPricingCards } from "@/components/stripe/VipPricingCards";

type ViewerState =
  | { state: "loading" }
  | {
      state: "ready";
      authenticated: boolean;
      vip: VipEntitlement;
      username: string | null;
      discordId: string | null;
    }
  | { state: "error" };

type CommunityState =
  | { state: "loading" }
  | { state: "ready"; data: VipCommunitySnapshot }
  | { state: "error" };

const ANONYMOUS_SENTINEL = "Guerrier Z Anonyme";

const TIER_ICONS: Record<(typeof DONATION_TIERS)[number]["id"], () => React.ReactNode> = {
  senzu: () => <SenzuBean size={36} decorative />,
  dragon_ball: () => <DragonBallSphere stars={4} size={36} decorative />,
  kamehameha: () => <KiAura size={40} color="blue" decorative />,
  genki_dama: () => <ShenronSilhouette size={40} decorative />,
};

const FAQ_KEYS = [
  "cancel",
  "alwaysFree",
  "payments",
  "paypalMe",
  "badges",
] as const;

const PILLARS = [
  { key: "hosting", icon: Base },
  { key: "archives", icon: Bibliotheque },
  { key: "community", icon: Groupe },
  { key: "ethics", icon: BouclierCoche },
] as const;

const NON_FINANCIAL = [
  { key: "wiki", href: "/wiki/contribute", external: false, icon: Crayon },
  { key: "tierlists", href: "/tierlists/new", external: false, icon: Trophee },
  { key: "discord", href: DISCORD_INVITE, external: true, icon: Groupe },
  { key: "credits", href: "/credits", external: false, icon: Etoile },
] as const;

export function VipExperience() {
  const locale = useLocale();
  const t = useTranslations("billing.vip");
  const td = useTranslations("billing.donations");
  const tBilling = useTranslations("billing");

  const [viewer, setViewer] = useState<ViewerState>({ state: "loading" });
  const [community, setCommunity] = useState<CommunityState>({ state: "loading" });
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; tier: DonationTierId }>({
    open: false,
    tier: "dragon_ball",
  });

  const formatEuros = (cents: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
    }).format(cents / 100);

  const formatDate = (iso: string | null) => {
    if (!iso) return null;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
  };

  const loadCommunity = useCallback(async () => {
    try {
      const response = await fetch("/api/vip/community");
      if (!response.ok) throw new Error("community");
      const data = (await response.json()) as VipCommunitySnapshot;
      setCommunity({ state: "ready", data });
    } catch {
      setCommunity({ state: "error" });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadViewer() {
      try {
        const response = await fetch("/api/vip/status", { credentials: "same-origin" });
        if (!response.ok) throw new Error("status");
        const data = (await response.json()) as {
          authenticated: boolean;
          vip: VipEntitlement;
          username: string | null;
          discordId: string | null;
        };
        if (!cancelled) {
          setViewer({
            state: "ready",
            authenticated: data.authenticated,
            vip: data.vip,
            username: data.username,
            discordId: data.discordId,
          });
        }
      } catch {
        if (!cancelled) setViewer({ state: "error" });
      }
    }
    async function loadInitialCommunity() {
      try {
        const response = await fetch("/api/vip/community");
        if (!response.ok) throw new Error("community");
        const data = (await response.json()) as VipCommunitySnapshot;
        if (!cancelled) setCommunity({ state: "ready", data });
      } catch {
        if (!cancelled) setCommunity({ state: "error" });
      }
    }
    void loadViewer();
    void loadInitialCommunity();
    async function handlePaypalReturn() {
      const query = new URLSearchParams(window.location.search);
      const token = query.get("token");
      if (query.get("provider") === "paypal" && token && query.get("result") === "approved") {
        try {
          const response = await fetch("/api/paypal/donate/capture", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: token }),
          });
          if (!response.ok) throw new Error("capture");
          if (!cancelled) setPaymentNotice(tBilling("paypalCompleted"));
        } catch {
          if (!cancelled) setPaymentNotice(tBilling("paypalCapturePending"));
        }
        window.history.replaceState({}, "", "/vip#donations");
      } else if (query.get("provider") === "paypal" && query.get("result") === "cancelled") {
        if (!cancelled) setPaymentNotice(tBilling("paypalCancelled"));
        window.history.replaceState({}, "", "/vip#donations");
      }
    }
    void handlePaypalReturn();
    return () => {
      cancelled = true;
    };
  }, [tBilling]);

  const openDonation = (tier: DonationTierId) => setDialog({ open: true, tier });
  const previewName =
    viewer.state === "ready" && viewer.username ? viewer.username : t("previewSampleName");

  return (
    <div className="space-y-14 sm:space-y-16">
      {/* 1. Hero — Invocation de Shenron & Genki Dama collective */}
      <section
        aria-labelledby="vip-hero-title"
        className="toriyama-panel toriyama-halftone relative overflow-hidden border-dbz-orange/50 p-6 sm:p-10 lg:p-12"
      >
        <div
          aria-hidden
          className="toriyama-speedlines pointer-events-none absolute inset-0 opacity-45"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 hidden opacity-25 lg:block"
        >
          <KiAura size={320} color="gold" decorative />
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-2 right-8 hidden opacity-90 lg:block"
        >
          <ShenronSilhouette size={220} decorative />
        </div>

        <div className="relative z-[1] max-w-2xl">
          <p className="font-scouter text-xs font-bold uppercase tracking-[0.22em] text-dbz-orange">
            {t("heroEyebrow")}
          </p>
          <h1
            id="vip-hero-title"
            className="mt-3 font-saiyan text-4xl leading-[0.98] text-white sm:text-5xl lg:text-6xl"
          >
            {t("heroTitle")}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            {t("heroSubtitle")}
          </p>

          <ul className="mt-6 flex flex-wrap gap-3 text-sm text-white/90">
            {(["trustFree", "trustCancel", "trustSecure"] as const).map((key) => (
              <li
                key={key}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-dbz-bg/80 px-3.5 py-1.5"
              >
                <Coche size={15} className="shrink-0 text-dbz-yellow" aria-hidden />
                <span>{t(key)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#club-vip"
              className="toriyama-btn min-h-12 normal-case tracking-normal text-[0.9375rem]"
            >
              {t("heroPrimaryCta")}
            </a>
            <a
              href="#donations"
              className="toriyama-btn-secondary min-h-12 normal-case tracking-normal text-[0.9375rem]"
            >
              {t("heroDonationCta")}
            </a>
            <a
              href={PAYPAL_ME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-dbz-yellow/45 bg-dbz-yellow/10 px-4 text-sm font-semibold text-dbz-yellow transition-colors hover:border-dbz-yellow hover:bg-dbz-yellow/20"
            >
              <span>{t("paypalMeQuickCta")}</span>
              <LienExterne size={15} aria-hidden />
            </a>
          </div>
        </div>

        {/* Live monthly Genki Dama energy gauge */}
        {community.state === "ready" && (
          <div className="relative z-[1] mt-8 rounded-2xl border border-white/15 bg-dbz-bg/85 p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-scouter text-[11px] font-bold uppercase tracking-[0.2em] text-dbz-yellow">
                  {t("genkiGaugeEyebrow")}
                </p>
                <p className="mt-1 text-sm text-white/80">{t("genkiGaugeLead")}</p>
              </div>
              <p className="font-display text-lg font-bold tabular-nums text-white">
                <span className="text-dbz-yellow">
                  {formatEuros(community.data.monthlyRaisedCents)}
                </span>{" "}
                <span className="text-sm font-normal text-white/65">
                  {t("genkiGaugeOf", { goal: formatEuros(community.data.monthlyGoalCents) })}
                </span>
              </p>
            </div>
            <div className="relative mt-3 h-3.5 w-full overflow-hidden rounded-full border border-white/15 bg-white/10">
              <progress
                aria-label={t("genkiGaugeEyebrow")}
                value={community.data.progressPercent}
                max={100}
                className="sr-only"
              />
              <div
                aria-hidden
                className="h-full rounded-full bg-gradient-to-r from-dbz-orange via-dbz-yellow to-dbz-cyan transition-[width] duration-500"
                style={{ width: `${Math.max(community.data.progressPercent, 3)}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
              <span>{t("genkiGaugePercent", { percent: community.data.progressPercent })}</span>
              <span className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                <span>{t("genkiGaugeVips", { count: community.data.activeVipCount })}</span>
                <span>{t("genkiGaugeDonations", { count: community.data.monthlyDonationsCount })}</span>
              </span>
            </div>
          </div>
        )}
      </section>

      {paymentNotice && (
        <output className="block rounded-xl border border-dbz-yellow/60 bg-dbz-yellow/10 p-4 text-sm leading-relaxed text-white">
          {paymentNotice}
        </output>
      )}

      {/* Active subscriber welcome card */}
      {viewer.state === "ready" && viewer.vip.active && (
        <section
          aria-labelledby="vip-active-title"
          className="rounded-2xl border border-dbz-yellow/70 bg-dbz-yellow/10 p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <VipBadge tier={viewer.vip.tier ?? "monthly"} />
                <span className="text-xs font-semibold uppercase tracking-wider text-dbz-yellow">
                  {tBilling("statusActive")}
                </span>
              </div>
              <h2 id="vip-active-title" className="font-display text-2xl font-bold text-white">
                {t("activeMemberTitle", { name: previewName })}
              </h2>
              <p className="text-sm leading-relaxed text-white/85">
                {viewer.vip.renewsAt
                  ? t(
                      viewer.vip.cancelAtPeriodEnd
                        ? "activeMemberEnds"
                        : "activeMemberRenews",
                      { date: formatDate(viewer.vip.renewsAt) ?? "" },
                    )
                  : t("activeMemberBody")}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/account/billing"
                className="toriyama-btn-secondary min-h-11 normal-case tracking-normal"
              >
                {tBilling("accountBillingLink")}
              </Link>
              {viewer.discordId && (
                <Link
                  href={`/profile/${viewer.discordId}`}
                  className="toriyama-btn min-h-11 normal-case tracking-normal"
                >
                  {t("activeMemberProfileCta")}
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 2. VIP Plans */}
      <section id="club-vip" aria-labelledby="vip-plans-heading" className="scroll-mt-24">
        <div className="mb-6 max-w-2xl">
          <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-orange">
            {t("plansEyebrow")}
          </p>
          <h2 id="vip-plans-heading" className="mt-2 font-display text-3xl font-bold text-white">
            {t("plansTitle")}
          </h2>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-white/75">
            {t("plansLead")}
          </p>
        </div>

        <VipPricingCards />

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-white/75">
          <p>{t("note")}</p>
          <Link
            href="/account/billing"
            className="inline-flex min-h-11 items-center font-semibold text-white/85 underline underline-offset-4 hover:text-dbz-yellow"
          >
            {tBilling("accountBillingLink")}
          </Link>
        </div>
      </section>

      {/* 3. Live Visual Preview of VIP Perks */}
      <section aria-labelledby="vip-preview-heading">
        <div className="mb-6 max-w-2xl">
          <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-yellow">
            {t("previewEyebrow")}
          </p>
          <h2 id="vip-preview-heading" className="mt-2 font-display text-3xl font-bold text-white">
            {t("previewTitle")}
          </h2>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-white/75">
            {t("previewLead")}
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="toriyama-panel p-6">
            <p className="font-scouter text-[11px] font-bold uppercase tracking-[0.18em] text-dbz-orange">
              {t("previewProfileLabel")}
            </p>
            <div className="mt-4 rounded-xl border border-white/10 bg-dbz-bg p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-dbz-yellow/75 bg-dbz-card"
                  >
                    <DragonBallSphere stars={7} size={30} decorative />
                  </span>
                  <div>
                    <p className="font-saiyan text-2xl leading-none text-white">{previewName}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <VipBadge tier="monthly" />
                      <VipBadge tier="annual" />
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-4 border-t border-white/10 pt-3 text-xs leading-relaxed text-white/70">
                {t("previewProfileNote")}
              </p>
            </div>
          </div>

          <div className="toriyama-panel p-6">
            <p className="font-scouter text-[11px] font-bold uppercase tracking-[0.18em] text-dbz-cyan">
              {t("previewComfortLabel")}
            </p>
            <ul className="mt-4 grid gap-3 text-sm text-white/90">
              {(["previewItemAds", "previewItemRanking", "previewItemCredits"] as const).map(
                (itemKey) => (
                  <li
                    key={itemKey}
                    className="flex items-start gap-3 rounded-xl border border-white/10 bg-dbz-bg p-3.5"
                  >
                    <BouclierCoche
                      size={18}
                      className="mt-0.5 shrink-0 text-dbz-yellow"
                      aria-hidden
                    />
                    <span className="leading-relaxed">{t(itemKey)}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </section>

      {/* 4. Capsule Corp Transparency — Where every euro goes */}
      <section aria-labelledby="vip-transparency-heading">
        <div className="mb-6 max-w-2xl">
          <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-cyan">
            {t("transparencyEyebrow")}
          </p>
          <h2
            id="vip-transparency-heading"
            className="mt-2 font-display text-3xl font-bold text-white"
          >
            {t("transparencyTitle")}
          </h2>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-white/75">
            {t("transparencyLead")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ key, icon: Icon }) => (
            <article key={key} className="toriyama-panel p-5">
              <div className="grid h-10 w-10 place-items-center rounded-xl border border-dbz-orange/40 bg-dbz-orange/10 text-dbz-orange">
                <Icon size={20} aria-hidden />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-white">
                {t(`pillars.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                {t(`pillars.${key}.body`)}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* 5. One-time Donations + PayPal.Me Direct + Supporters Wall */}
      <section id="donations" aria-labelledby="vip-donations-heading" className="scroll-mt-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-orange">
              {t("oneTimeEyebrow")}
            </p>
            <h2
              id="vip-donations-heading"
              className="mt-2 font-display text-3xl font-bold text-white"
            >
              {t("oneTimeTitle")}
            </h2>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-white/75">
              {t("oneTimeLead")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openDonation("custom")}
            className="toriyama-btn-secondary min-h-11 normal-case tracking-normal"
          >
            {t("oneTimeCustomCta")}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DONATION_TIERS.map((tier) => (
            <article
              key={tier.id}
              className="toriyama-panel flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span aria-hidden>{TIER_ICONS[tier.id]()}</span>
                  <span className="font-saiyan text-3xl leading-none text-dbz-yellow tabular-nums">
                    {formatEuros(tier.amount)}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-white">
                  {td(`tiers.${tier.id}`)}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/75">
                  {t(`tierDescriptions.${tier.id}`)}
                </p>
              </div>
              <div className="mt-5 grid gap-2">
                <button
                  type="button"
                  onClick={() => openDonation(tier.id)}
                  className="toriyama-btn-secondary min-h-11 w-full normal-case tracking-normal text-sm"
                >
                  {td("give", { amount: formatEuros(tier.amount) })}
                </button>
                <a
                  href={buildPaypalMeUrl(tier.amount)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 px-3 text-xs font-semibold text-white/75 transition-colors hover:border-dbz-yellow/60 hover:text-dbz-yellow"
                >
                  <span>{t("paypalMeTierLink", { amount: formatEuros(tier.amount) })}</span>
                  <LienExterne size={13} aria-hidden />
                </a>
              </div>
            </article>
          ))}
        </div>

        {/* Direct PayPal.Me spotlight card */}
        <div className="mt-6 rounded-2xl border border-dbz-yellow/45 bg-dbz-card p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-dbz-yellow">
                <Eclair size={18} aria-hidden />
                <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em]">
                  {t("paypalMeEyebrow")}
                </p>
              </div>
              <h3 className="mt-2 font-display text-xl font-bold text-white">
                {t("paypalMeTitle")}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-white/80">
                {t("paypalMeDescription")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={PAYPAL_ME_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="toriyama-btn min-h-12 normal-case tracking-normal text-sm"
              >
                <span>{t("paypalMeButton")}</span>
                <LienExterne size={16} aria-hidden />
              </a>
            </div>
          </div>
        </div>

        {/* Live Supporters Wall */}
        <div className="mt-8" aria-live="polite" aria-busy={community.state === "loading"}>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-bold text-white">{td("wallTitle")}</h3>
              <p className="mt-0.5 text-sm text-white/75">{td("wallLead")}</p>
            </div>
            <Link
              href="/credits"
              className="text-sm font-semibold text-dbz-orange underline underline-offset-4 hover:text-dbz-yellow"
            >
              {t("viewCreditsHall")}
            </Link>
          </div>

          {community.state === "loading" && (
            <p className="text-sm text-white/75">{td("loading")}</p>
          )}
          {community.state === "error" && (
            <div className="rounded-xl border border-dbz-border p-4 text-sm text-white/80">
              <p>{tBilling("errors.donations_unavailable")}</p>
              <button
                type="button"
                onClick={() => {
                  setCommunity({ state: "loading" });
                  void loadCommunity();
                }}
                className="toriyama-btn-secondary mt-3 normal-case tracking-normal"
              >
                {tBilling("errors.retry")}
              </button>
            </div>
          )}
          {community.state === "ready" && community.data.recentDonations.length === 0 && (
            <div className="rounded-xl border border-dashed border-dbz-border p-5 text-sm text-white/80">
              <p>{td("wallEmpty")}</p>
              <button
                type="button"
                onClick={() => openDonation("dragon_ball")}
                className="mt-3 inline-flex min-h-11 items-center font-semibold text-dbz-orange underline underline-offset-4 hover:text-dbz-yellow"
              >
                {td("title")}
              </button>
            </div>
          )}
          {community.state === "ready" && community.data.recentDonations.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2">
              {community.data.recentDonations.slice(0, 10).map((donation) => (
                <li
                  key={donation.id}
                  className="flex min-w-0 items-start justify-between gap-4 rounded-xl border border-dbz-border bg-dbz-card px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-white [overflow-wrap:anywhere]">
                      {donation.donorName === ANONYMOUS_SENTINEL
                        ? td("anonymous")
                        : donation.donorName}
                    </p>
                    {donation.message && (
                      <p className="mt-1 text-sm text-white/75 [overflow-wrap:anywhere]">
                        {donation.message}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-saiyan text-2xl leading-none tabular-nums text-dbz-yellow">
                    {formatEuros(donation.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 6. Other ways to contribute (non-financial) */}
      <section aria-labelledby="vip-contribute-heading">
        <div className="mb-6 max-w-2xl">
          <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-orange">
            {t("freeHelpEyebrow")}
          </p>
          <h2
            id="vip-contribute-heading"
            className="mt-2 font-display text-3xl font-bold text-white"
          >
            {t("freeHelpTitle")}
          </h2>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-white/75">
            {t("freeHelpLead")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {NON_FINANCIAL.map(({ key, href, external, icon: Icon }) => {
            const cardClass =
              "toriyama-panel group flex flex-col justify-between p-5 transition-colors hover:border-dbz-orange";
            const content = (
              <>
                <div>
                  <div className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/5 text-dbz-yellow group-hover:border-dbz-orange/50 group-hover:text-dbz-orange">
                    <Icon size={20} aria-hidden />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-white">
                    {t(`freeHelp.${key}.title`)}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/75">
                    {t(`freeHelp.${key}.body`)}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-dbz-orange group-hover:text-dbz-yellow">
                  <span>{t(`freeHelp.${key}.cta`)}</span>
                  {external && <LienExterne size={14} aria-hidden />}
                </span>
              </>
            );

            return external ? (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={cardClass}
              >
                {content}
              </a>
            ) : (
              <Link key={key} href={href} className={cardClass}>
                {content}
              </Link>
            );
          })}
        </div>
      </section>

      {/* 7. FAQ */}
      <section aria-labelledby="vip-faq-heading">
        <div className="mb-6 max-w-2xl">
          <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-yellow">
            {t("faqEyebrow")}
          </p>
          <h2 id="vip-faq-heading" className="mt-2 font-display text-3xl font-bold text-white">
            {t("faqTitle")}
          </h2>
        </div>

        <div className="grid gap-3">
          {FAQ_KEYS.map((key) => (
            <details
              key={key}
              className="group rounded-xl border border-dbz-border bg-dbz-card open:border-dbz-orange/60"
            >
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-display text-base font-bold text-white [&::-webkit-details-marker]:hidden">
                <span>{t(`faq.${key}.q`)}</span>
                <ChevronBas
                  size={18}
                  className="shrink-0 text-white/65 transition-transform group-open:rotate-180 group-open:text-dbz-orange"
                  aria-hidden
                />
              </summary>
              <p className="border-t border-white/10 px-5 py-4 text-sm leading-relaxed text-white/80">
                {t(`faq.${key}.a`)}
              </p>
            </details>
          ))}
        </div>
      </section>

      <DonationModal
        isOpen={dialog.open}
        initialTier={dialog.tier}
        onClose={() => setDialog((current) => ({ ...current, open: false }))}
      />
    </div>
  );
}
