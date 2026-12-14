/** Public offer descriptions and PayPal.Me helpers. Provider credentials stay server-side. */
export const PAYPAL_ME_HANDLE = "DragonBallFr";
export const PAYPAL_ME_URL = `https://www.paypal.com/paypalme/${PAYPAL_ME_HANDLE}`;

/** Monthly community hosting & archive target in EUR cents (150 EUR). */
export const MONTHLY_SUPPORT_GOAL_CENTS = 15_000;

export type VipTierLevel = "monthly" | "annual";
export type VipProvider = "stripe" | "paypal";

export interface VipEntitlement {
  active: boolean;
  plan: string | null;
  tier: VipTierLevel | null;
  provider: VipProvider | null;
  startedAt: string | null;
  renewsAt: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface PublicDonationEntry {
  id: string;
  donorName: string;
  amount: number;
  message: string | null;
  tier: string | null;
  createdAt: string;
}

export interface VipCommunitySnapshot {
  activeVipCount: number;
  monthlyDonationsCount: number;
  monthlyRaisedCents: number;
  monthlyGoalCents: number;
  progressPercent: number;
  recentDonations: PublicDonationEntry[];
}

/**
 * Builds a direct PayPal.Me link, optionally pre-filled with a EUR amount in cents.
 * Falls back to the base profile URL when the amount is omitted or out of bounds.
 */
export function buildPaypalMeUrl(amountCents?: number): string {
  if (
    typeof amountCents !== "number" ||
    !Number.isSafeInteger(amountCents) ||
    amountCents < 100 ||
    amountCents > 500_000
  ) {
    return PAYPAL_ME_URL;
  }
  const euros = amountCents / 100;
  const formatted = Number.isInteger(euros) ? String(euros) : euros.toFixed(2);
  return `${PAYPAL_ME_URL}/${formatted}EUR`;
}

/** Maps a stored plan identifier to its visual VIP tier. */
export function resolveVipTier(plan: string | null | undefined): VipTierLevel {
  return plan === "vip_annual" ? "annual" : "monthly";
}

/** Converts an active subscription plan into its monthly recurring EUR-cents equivalent. */
export function monthlyRecurringCentsForPlan(plan: string | null | undefined): number {
  if (plan === "vip_annual") return Math.round(STRIPE_PLANS.vip_annual.amount / 12);
  return STRIPE_PLANS.vip_monthly.amount;
}

/** Computes a bounded 0-100 progress percentage for the monthly Genki Dama bar. */
export function computeGenkiProgressPercent(raisedCents: number, goalCents: number): number {
  if (goalCents <= 0 || raisedCents <= 0) return 0;
  return Math.min(100, Math.round((raisedCents / goalCents) * 100));
}

export const STRIPE_PLANS = {
  vip_monthly: {
    id: "vip_monthly",
    name: "DBFR VIP Club — Mensuel",
    amount: 499,
    currency: "eur",
    interval: "month",
    features: [
      "Zéro publicité sur les emplacements compatibles",
      "Badge Club VIP affiché sur ton profil, le classement et tes tier lists",
      "Soutien direct à l'hébergement, aux archives et à la gratuité du site",
    ],
  },
  vip_annual: {
    id: "vip_annual",
    name: "DBFR VIP Club — Annuel",
    amount: 4990,
    currency: "eur",
    interval: "year",
    discount: "2 mois offerts",
    features: [
      "Tous les avantages de la formule mensuelle",
      "2 mois offerts (-17 %) par rapport à la formule mensuelle",
      "Insigne Dragon Sacré doré sur ton profil, le classement et tes tier lists",
    ],
  },
} as const;

export const DONATION_TIERS = [
  {
    id: "senzu",
    name: "Haricot Senzu",
    amount: 200,
    description: "Un coup de boost pour les serveurs DBFR.",
    icon: "senzu",
  },
  {
    id: "dragon_ball",
    name: "Dragon Ball 4 Étoiles",
    amount: 500,
    description: "Soutien direct pour l'indexation et les archives.",
    icon: "dragon_ball",
  },
  {
    id: "kamehameha",
    name: "Super Kamehameha",
    amount: 1500,
    description: "Financement du stockage et des outils OCR.",
    icon: "kamehameha",
  },
  {
    id: "genki_dama",
    name: "Genki Dama Suprême",
    amount: 5000,
    description: "Soutien majeur pour pérenniser l'encyclopédie Dragon Ball.",
    icon: "genki_dama",
  },
] as const;
