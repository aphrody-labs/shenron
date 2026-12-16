"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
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
import { DragonBallSphere, KiAura, SenzuBean } from "@aphrody/shenron-ui/toriyama";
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

type TierId = (typeof DONATION_TIERS)[number]["id"];

const TIER_STYLES: Record<
  TierId,
  {
    border: string;
    bg: string;
    price: string;
    icon: () => React.ReactNode;
  }
> = {
  senzu: {
    border: "border-emerald-400/35 hover:border-emerald-300/75",
    bg: "bg-gradient-to-br from-emerald-500/12 via-black/35 to-black/50",
    price: "text-emerald-300",
    icon: () => <SenzuBean size={30} decorative />,
  },
  dragon_ball: {
    border: "border-dbz-orange/40 hover:border-dbz-yellow/80",
    bg: "bg-gradient-to-br from-dbz-orange/15 via-black/35 to-black/50",
    price: "text-dbz-yellow",
    icon: () => <DragonBallSphere stars={4} size={30} decorative />,
  },
  kamehameha: {
    border: "border-sky-400/40 hover:border-sky-300/80",
    bg: "bg-gradient-to-br from-sky-500/15 via-black/35 to-black/50",
    price: "text-sky-300",
    icon: () => <KiAura size={34} color="blue" decorative />,
  },
  genki_dama: {
    border: "border-cyan-300/50 hover:border-white/80",
    bg: "bg-gradient-to-br from-cyan-400/18 via-blue-900/35 to-black/50",
    price: "text-cyan-200",
    icon: () => <DragonBallSphere stars={7} size={30} glow decorative />,
  },
};

const HERO_SPARKS: readonly {
  left: string;
  bottom: string;
  size: number;
  dur: string;
  delay: string;
  dx: string;
}[] = [
  { left: "14%", bottom: "16%", size: 5, dur: "3.8s", delay: "0s", dx: "8px" },
  { left: "42%", bottom: "10%", size: 4, dur: "4.4s", delay: "1.1s", dx: "-10px" },
  { left: "66%", bottom: "18%", size: 6, dur: "3.5s", delay: "0.5s", dx: "12px" },
  { left: "82%", bottom: "12%", size: 5, dur: "4.1s", delay: "1.8s", dx: "-8px" },
  { left: "92%", bottom: "26%", size: 4, dur: "3.9s", delay: "0.9s", dx: "-14px" },
];

const GENKI_SPARKS: readonly {
  left: string;
  bottom: string;
  size: number;
  dur: string;
  delay: string;
  dx: string;
}[] = [
  { left: "16%", bottom: "18%", size: 5, dur: "2.8s", delay: "0s", dx: "26px" },
  { left: "26%", bottom: "8%", size: 4, dur: "3.2s", delay: "0.6s", dx: "18px" },
  { left: "48%", bottom: "10%", size: 6, dur: "2.9s", delay: "1.2s", dx: "0px" },
  { left: "72%", bottom: "12%", size: 4, dur: "3.1s", delay: "0.3s", dx: "-18px" },
  { left: "84%", bottom: "22%", size: 5, dur: "2.7s", delay: "1.5s", dx: "-26px" },
  { left: "34%", bottom: "32%", size: 4, dur: "2.6s", delay: "1.9s", dx: "14px" },
];

const FAQ_KEYS = ["cancel", "alwaysFree", "payments", "paypalMe", "badges"] as const;

const PILLARS = [
  { key: "hosting", icon: Base, accent: "border-sky-400/35 bg-sky-500/12 text-sky-300" },
  {
    key: "archives",
    icon: Bibliotheque,
    accent: "border-dbz-orange/40 bg-dbz-orange/12 text-dbz-yellow",
  },
  {
    key: "community",
    icon: Groupe,
    accent: "border-fuchsia-400/35 bg-fuchsia-500/12 text-fuchsia-300",
  },
  {
    key: "ethics",
    icon: BouclierCoche,
    accent: "border-emerald-400/35 bg-emerald-500/12 text-emerald-300",
  },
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
    void loadViewer();
    void loadInitialCommunity();
    void handlePaypalReturn();
    return () => {
      cancelled = true;
    };
  }, [tBilling]);

  const openDonation = (tier: DonationTierId) => setDialog({ open: true, tier });
  const previewName =
    viewer.state === "ready" && viewer.username ? viewer.username : t("previewSampleName");

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* 1. Compact Cinematic Hero — Shenron Dokkan PNG + Monthly Genki Dama Gauge */}
      <section
        aria-labelledby="vip-hero-title"
        className="vip-hero-stage toriyama-halftone relative overflow-hidden rounded-3xl border border-emerald-400/35 p-5 sm:p-8"
      >
        <div
          aria-hidden
          className="toriyama-speedlines pointer-events-none absolute inset-0 opacity-35"
        />
        {HERO_SPARKS.map((spark, index) => (
          <span
            // oxlint-disable-next-line react/no-array-index-key -- fixed decorative spark coordinates
            key={index}
            aria-hidden
            className="vip-spark vip-spark-gold"
            style={
              {
                left: spark.left,
                bottom: spark.bottom,
                width: `${spark.size}px`,
                height: `${spark.size}px`,
                "--spark-dur": spark.dur,
                "--spark-delay": spark.delay,
                "--spark-dx": spark.dx,
              } as CSSProperties
            }
          />
        ))}

        <div className="relative z-[1] grid items-center gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-scouter text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">
              <Etoile size={12} aria-hidden />
              {t("heroEyebrow")}
            </span>

            <h1
              id="vip-hero-title"
              className="mt-3 bg-gradient-to-r from-white via-dbz-yellow to-dbz-orange bg-clip-text font-saiyan text-4xl leading-[0.95] text-transparent sm:text-5xl lg:text-[3.5rem]"
            >
              {t("heroTitle")}
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              {t("heroSubtitle")}
            </p>

            <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              <li className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-3 py-1 text-emerald-200">
                <Coche size={13} aria-hidden />
                <span>{t("trustFree")}</span>
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/12 px-3 py-1 text-sky-200">
                <Coche size={13} aria-hidden />
                <span>{t("trustCancel")}</span>
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full border border-dbz-yellow/40 bg-dbz-yellow/12 px-3 py-1 text-dbz-yellow">
                <Coche size={13} aria-hidden />
                <span>{t("trustSecure")}</span>
              </li>
            </ul>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href="#club-vip"
                className="toriyama-btn min-h-11 normal-case tracking-normal text-sm"
              >
                {t("heroPrimaryCta")}
              </a>
              <a
                href="#donations"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sky-400/55 bg-sky-500/15 px-4 text-sm font-bold text-sky-200 transition-colors hover:border-sky-300 hover:bg-sky-500/25"
              >
                <Eclair size={15} aria-hidden />
                <span>{t("heroDonationCta")}</span>
              </a>
              <a
                href={PAYPAL_ME_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-dbz-yellow/50 bg-dbz-yellow/12 px-3.5 text-sm font-bold text-dbz-yellow transition-colors hover:border-dbz-yellow hover:bg-dbz-yellow/22"
              >
                <span>{t("paypalMeQuickCta")}</span>
                <LienExterne size={14} aria-hidden />
              </a>
            </div>
          </div>

          {/* Shenron Dokkan PNG visual stage */}
          <div className="relative mx-auto flex max-w-[360px] items-center justify-center lg:max-w-none">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-4 rounded-full bg-emerald-400/15 blur-3xl"
            />
            <img
              src="/wiki-scene/shenron-dokkan.png"
              alt=""
              aria-hidden="true"
              className="vip-shenron-float relative z-[1] max-h-56 w-auto select-none object-contain sm:max-h-64 lg:max-h-72"
            />
          </div>
        </div>

        {/* Live compact Genki Dama monthly gauge */}
        {community.state === "ready" && (
          <div className="relative z-[1] mt-6 rounded-2xl border border-white/15 bg-black/45 p-4 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-scouter text-[11px] font-bold uppercase tracking-[0.2em] text-dbz-yellow">
                  {t("genkiGaugeEyebrow")}
                </span>
                <span className="text-xs text-white/70">
                  {t("genkiGaugePercent", { percent: community.data.progressPercent })}
                </span>
              </div>
              <p className="flex items-baseline gap-1.5 font-display text-base font-bold tabular-nums text-white">
                <span className="text-dbz-yellow">
                  {formatEuros(community.data.monthlyRaisedCents)}
                </span>
                <span className="text-xs font-normal text-white/65">
                  {t("genkiGaugeOf", { goal: formatEuros(community.data.monthlyGoalCents) })}
                </span>
              </p>
            </div>
            <div className="relative mt-2.5 h-3 w-full overflow-hidden rounded-full border border-white/15 bg-white/10">
              <progress
                aria-label={t("genkiGaugeEyebrow")}
                value={community.data.progressPercent}
                max={100}
                className="sr-only"
              />
              <div
                aria-hidden
                className="vip-gauge-fill h-full rounded-full transition-[width] duration-500"
                style={{ width: `${Math.max(community.data.progressPercent, 4)}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
              <span>{t("genkiGaugeLead")}</span>
              <span className="flex flex-wrap gap-x-4 gap-y-1 font-medium tabular-nums text-white/85">
                <span>{t("genkiGaugeVips", { count: community.data.activeVipCount })}</span>
                <span>
                  {t("genkiGaugeDonations", { count: community.data.monthlyDonationsCount })}
                </span>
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
          className="rounded-2xl border border-dbz-yellow/70 bg-gradient-to-r from-dbz-yellow/15 via-dbz-orange/10 to-emerald-500/15 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <VipBadge tier={viewer.vip.tier ?? "monthly"} />
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {tBilling("statusActive")}
                </span>
              </div>
              <h2 id="vip-active-title" className="font-display text-xl font-bold text-white">
                {t("activeMemberTitle", { name: previewName })}
              </h2>
              <p className="text-sm text-white/85">
                {viewer.vip.renewsAt
                  ? t(viewer.vip.cancelAtPeriodEnd ? "activeMemberEnds" : "activeMemberRenews", {
                      date: formatDate(viewer.vip.renewsAt) ?? "",
                    })
                  : t("activeMemberBody")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/account/billing"
                className="toriyama-btn-secondary min-h-10 normal-case tracking-normal text-sm"
              >
                {tBilling("accountBillingLink")}
              </Link>
              {viewer.discordId && (
                <Link
                  href={`/profile/${viewer.discordId}`}
                  className="toriyama-btn min-h-10 normal-case tracking-normal text-sm"
                >
                  {t("activeMemberProfileCta")}
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 2. VIP Plans + Condensed Live Badge Preview Strip */}
      <section id="club-vip" aria-labelledby="vip-plans-heading" className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-orange">
              {t("plansEyebrow")}
            </p>
            <h2
              id="vip-plans-heading"
              className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl"
            >
              {t("plansTitle")}
            </h2>
          </div>
          <Link
            href="/account/billing"
            className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white/85 transition-colors hover:border-dbz-yellow hover:text-dbz-yellow"
          >
            {tBilling("accountBillingLink")}
          </Link>
        </div>

        <VipPricingCards />

        {/* Condensed Live Badge & Perks Strip */}
        <div className="grid gap-4 rounded-2xl border border-white/12 bg-gradient-to-r from-dbz-card via-black/40 to-dbz-card p-4 sm:p-5 lg:grid-cols-[1fr_1.35fr] lg:items-center">
          <div className="flex items-center gap-3.5">
            <span
              aria-hidden
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-dbz-yellow/75 bg-black/50"
            >
              <DragonBallSphere stars={7} size={28} glow decorative />
            </span>
            <div className="min-w-0">
              <p className="font-scouter text-[10px] font-bold uppercase tracking-[0.18em] text-dbz-yellow">
                {t("previewEyebrow")}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-saiyan text-2xl leading-none text-white">{previewName}</span>
                <VipBadge tier="monthly" compact />
                <VipBadge tier="annual" compact />
              </div>
              <p className="mt-1 text-xs text-white/65">{t("previewProfileNote")}</p>
            </div>
          </div>

          <ul className="grid gap-2 text-xs text-white/85 sm:grid-cols-3">
            {(["previewItemAds", "previewItemRanking", "previewItemCredits"] as const).map(
              (itemKey) => (
                <li
                  key={itemKey}
                  className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/35 p-3 leading-snug"
                >
                  <BouclierCoche
                    size={15}
                    className="mt-0.5 shrink-0 text-dbz-yellow"
                    aria-hidden
                  />
                  <span>{t(itemKey)}</span>
                </li>
              ),
            )}
          </ul>
        </div>
      </section>

      {/* 3. Genki Dama Stage — Floating Goku Raising Arms + Preset Tiers + Direct PayPal.Me + Wall */}
      <section
        id="donations"
        aria-labelledby="vip-donations-heading"
        className="vip-genki-stage scroll-mt-24 relative overflow-hidden rounded-3xl border border-sky-400/40 p-5 sm:p-7"
      >
        <div
          aria-hidden
          className="toriyama-speedlines pointer-events-none absolute inset-0 opacity-25"
        />

        <div className="relative z-[1] grid gap-6 lg:grid-cols-[270px_1fr] lg:items-center">
          {/* Left column: Goku floating below the glowing animated Genki Dama orb */}
          <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-sky-300/25 bg-black/30 px-4 pb-5 pt-6 text-center">
            {GENKI_SPARKS.map((spark, index) => (
              <span
                // oxlint-disable-next-line react/no-array-index-key -- fixed decorative spark coordinates
                key={index}
                aria-hidden
                className="vip-spark vip-spark-cyan"
                style={
                  {
                    left: spark.left,
                    bottom: spark.bottom,
                    width: `${spark.size}px`,
                    height: `${spark.size}px`,
                    "--spark-dur": spark.dur,
                    "--spark-delay": spark.delay,
                    "--spark-dx": spark.dx,
                  } as CSSProperties
                }
              />
            ))}

            {/* Animated Spirit Bomb Sphere */}
            <div aria-hidden className="relative mb-1 flex h-28 w-28 items-center justify-center">
              <span className="vip-genki-ring absolute inset-0 rounded-full" />
              <span className="vip-genki-ring-reverse absolute inset-2 rounded-full" />
              <span className="vip-genki-orb h-20 w-20 rounded-full" />
            </div>

            {/* Goku raising both arms & floating */}
            <img
              src="/vip/goku-genkidama.png"
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="vip-goku-float -mt-3 h-52 w-auto select-none object-contain sm:h-56"
            />

            <a
              href={PAYPAL_ME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="toriyama-btn mt-4 min-h-11 w-full normal-case tracking-normal text-xs font-extrabold sm:text-sm"
            >
              <span>{t("paypalMeButton")}</span>
              <LienExterne size={15} aria-hidden />
            </a>
            <button
              type="button"
              onClick={() => openDonation("custom")}
              className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-sky-300/35 bg-sky-500/10 px-3 text-xs font-semibold text-sky-200 transition-colors hover:border-sky-200 hover:bg-sky-500/20"
            >
              {t("oneTimeCustomCta")}
            </button>
          </div>

          {/* Right column: Header + 4 Colorful Donation Tiers + Compact Wall */}
          <div className="min-w-0 space-y-5">
            <div>
              <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-sky-300">
                {t("oneTimeEyebrow")}
              </p>
              <h2
                id="vip-donations-heading"
                className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl"
              >
                {t("oneTimeTitle")}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-sky-100/80">{t("oneTimeLead")}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {DONATION_TIERS.map((tier) => {
                const style = TIER_STYLES[tier.id];
                return (
                  <article
                    key={tier.id}
                    className={`vip-tier-card flex flex-col justify-between rounded-2xl border p-4 ${style.border} ${style.bg}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span aria-hidden className="shrink-0">
                          {style.icon()}
                        </span>
                        <div>
                          <h3 className="font-display text-base font-bold text-white">
                            {td(`tiers.${tier.id}`)}
                          </h3>
                          <p className="mt-0.5 text-xs leading-snug text-white/75">
                            {t(`tierDescriptions.${tier.id}`)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-saiyan text-3xl leading-none tabular-nums ${style.price}`}
                      >
                        {formatEuros(tier.amount)}
                      </span>
                    </div>

                    <div className="mt-3.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openDonation(tier.id)}
                        className="toriyama-btn-secondary min-h-10 flex-1 normal-case tracking-normal text-xs font-bold"
                      >
                        {td("give", { amount: formatEuros(tier.amount) })}
                      </button>
                      <a
                        href={buildPaypalMeUrl(tier.amount)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-dbz-yellow/40 bg-dbz-yellow/10 px-3 text-xs font-bold text-dbz-yellow transition-colors hover:border-dbz-yellow hover:bg-dbz-yellow/20"
                      >
                        <span>{t("paypalMeTierLink", { amount: formatEuros(tier.amount) })}</span>
                        <LienExterne size={12} aria-hidden />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Compact Supporters Wall inside the Genki Dama section */}
            <div
              className="rounded-2xl border border-white/12 bg-black/35 p-4"
              aria-live="polite"
              aria-busy={community.state === "loading"}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-sky-200">
                  {td("wallTitle")}
                </h3>
                <Link
                  href="/credits"
                  className="text-xs font-semibold text-dbz-yellow underline underline-offset-4 hover:text-white"
                >
                  {t("viewCreditsHall")}
                </Link>
              </div>

              {community.state === "loading" && (
                <p className="text-xs text-white/70">{td("loading")}</p>
              )}
              {community.state === "error" && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
                  <p>{tBilling("errors.donations_unavailable")}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCommunity({ state: "loading" });
                      void loadCommunity();
                    }}
                    className="toriyama-btn-secondary min-h-9 normal-case tracking-normal text-xs"
                  >
                    {tBilling("errors.retry")}
                  </button>
                </div>
              )}
              {community.state === "ready" && community.data.recentDonations.length === 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
                  <p>{td("wallEmpty")}</p>
                  <button
                    type="button"
                    onClick={() => openDonation("dragon_ball")}
                    className="font-bold text-dbz-yellow underline underline-offset-4 hover:text-white"
                  >
                    {td("title")}
                  </button>
                </div>
              )}
              {community.state === "ready" && community.data.recentDonations.length > 0 && (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {community.data.recentDonations.slice(0, 6).map((donation) => (
                    <li
                      key={donation.id}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {donation.donorName === ANONYMOUS_SENTINEL
                            ? td("anonymous")
                            : donation.donorName}
                        </p>
                        {donation.message && (
                          <p className="truncate text-xs text-white/70">{donation.message}</p>
                        )}
                      </div>
                      <span className="shrink-0 font-saiyan text-xl leading-none tabular-nums text-dbz-yellow">
                        {formatEuros(donation.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Condensed Bento — Capsule Corp Transparency + Non-financial Help + FAQ */}
      <section
        aria-labelledby="vip-transparency-heading"
        className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]"
      >
        <div className="space-y-4 rounded-2xl border border-white/12 bg-dbz-card p-5 sm:p-6">
          <div>
            <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-cyan">
              {t("transparencyEyebrow")}
            </p>
            <h2
              id="vip-transparency-heading"
              className="mt-1 font-display text-2xl font-bold text-white"
            >
              {t("transparencyTitle")}
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {PILLARS.map(({ key, icon: Icon, accent }) => (
              <article key={key} className="rounded-xl border border-white/10 bg-black/30 p-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${accent}`}
                  >
                    <Icon size={16} aria-hidden />
                  </span>
                  <h3 className="font-display text-sm font-bold text-white">
                    {t(`pillars.${key}.title`)}
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-white/75">
                  {t(`pillars.${key}.body`)}
                </p>
              </article>
            ))}
          </div>

          <div className="border-t border-white/10 pt-4">
            <p className="font-scouter text-[11px] font-bold uppercase tracking-[0.18em] text-dbz-orange">
              {t("freeHelpTitle")}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {NON_FINANCIAL.map(({ key, href, external, icon: Icon }) => {
                const pillClass =
                  "inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 text-xs font-semibold text-white/90 transition-colors hover:border-dbz-orange hover:bg-dbz-orange/10 hover:text-dbz-yellow";
                const inner = (
                  <>
                    <Icon size={14} className="text-dbz-orange" aria-hidden />
                    <span>{t(`freeHelp.${key}.cta`)}</span>
                    {external && <LienExterne size={12} aria-hidden />}
                  </>
                );
                return external ? (
                  <a
                    key={key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={pillClass}
                  >
                    {inner}
                  </a>
                ) : (
                  <Link key={key} href={href} className={pillClass}>
                    {inner}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Compact FAQ Accordion */}
        <div className="rounded-2xl border border-white/12 bg-dbz-card p-5 sm:p-6">
          <p className="font-scouter text-xs font-bold uppercase tracking-[0.2em] text-dbz-yellow">
            {t("faqEyebrow")}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">{t("faqTitle")}</h2>

          <div className="mt-4 grid gap-2">
            {FAQ_KEYS.map((key) => (
              <details
                key={key}
                className="group rounded-xl border border-white/10 bg-black/30 open:border-dbz-orange/60"
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-display text-sm font-bold text-white [&::-webkit-details-marker]:hidden">
                  <span>{t(`faq.${key}.q`)}</span>
                  <ChevronBas
                    size={16}
                    className="shrink-0 text-white/65 transition-transform group-open:rotate-180 group-open:text-dbz-orange"
                    aria-hidden
                  />
                </summary>
                <p className="border-t border-white/10 px-4 py-3 text-xs leading-relaxed text-white/80">
                  {t(`faq.${key}.a`)}
                </p>
              </details>
            ))}
          </div>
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
