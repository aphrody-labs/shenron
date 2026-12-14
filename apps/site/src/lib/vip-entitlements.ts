import "server-only";
import { and, desc, eq, gt, gte, inArray, isNull, or } from "drizzle-orm";
import {
  baAccount,
  baSubscription,
  siteDonations,
  sitePaypalSubscriptions,
} from "@/db/schema";
import { db } from "@/lib/db";
import {
  MONTHLY_SUPPORT_GOAL_CENTS,
  computeGenkiProgressPercent,
  monthlyRecurringCentsForPlan,
  resolveVipTier,
  type PublicDonationEntry,
  type VipCommunitySnapshot,
  type VipEntitlement,
  type VipProvider,
  type VipTierLevel,
} from "@/lib/billing-catalog";

export {
  computeGenkiProgressPercent,
  monthlyRecurringCentsForPlan,
  resolveVipTier,
  type PublicDonationEntry,
  type VipCommunitySnapshot,
  type VipEntitlement,
  type VipProvider,
  type VipTierLevel,
};

export interface PublicSupporter {
  name: string;
  tier: string | null;
  lastSupportedAt: string;
}

const ANONYMOUS_DONOR_SENTINEL = "Guerrier Z Anonyme";

const INACTIVE_ENTITLEMENT: VipEntitlement = {
  active: false,
  plan: null,
  tier: null,
  provider: null,
  startedAt: null,
  renewsAt: null,
  cancelAtPeriodEnd: false,
};

/**
 * Resolves the active VIP entitlement for a Better Auth user id across Stripe and PayPal.
 * Queries run sequentially to stay safe on single-connection Hyperdrive pools.
 */
export async function getVipStatusForSessionUser(
  sessionUserId: string,
  now = new Date(),
): Promise<VipEntitlement> {
  if (!sessionUserId || sessionUserId === "token-admin") return INACTIVE_ENTITLEMENT;

  const [stripe] = await db
    .select({
      plan: baSubscription.plan,
      periodStart: baSubscription.periodStart,
      periodEnd: baSubscription.periodEnd,
      cancelAtPeriodEnd: baSubscription.cancelAtPeriodEnd,
      createdAt: baSubscription.createdAt,
    })
    .from(baSubscription)
    .where(
      and(
        eq(baSubscription.referenceId, sessionUserId),
        inArray(baSubscription.status, ["active", "trialing"]),
        or(isNull(baSubscription.periodEnd), gt(baSubscription.periodEnd, now)),
      ),
    )
    .orderBy(desc(baSubscription.updatedAt))
    .limit(1);

  if (stripe) {
    return {
      active: true,
      plan: stripe.plan,
      tier: resolveVipTier(stripe.plan),
      provider: "stripe",
      startedAt: (stripe.periodStart ?? stripe.createdAt).toISOString(),
      renewsAt: stripe.periodEnd ? stripe.periodEnd.toISOString() : null,
      cancelAtPeriodEnd: Boolean(stripe.cancelAtPeriodEnd),
    };
  }

  const [paypal] = await db
    .select({
      plan: sitePaypalSubscriptions.plan,
      startedAt: sitePaypalSubscriptions.startedAt,
      nextBillingAt: sitePaypalSubscriptions.nextBillingAt,
      cancelledAt: sitePaypalSubscriptions.cancelledAt,
      createdAt: sitePaypalSubscriptions.createdAt,
    })
    .from(sitePaypalSubscriptions)
    .where(
      and(
        eq(sitePaypalSubscriptions.userId, sessionUserId),
        eq(sitePaypalSubscriptions.status, "ACTIVE"),
        or(
          isNull(sitePaypalSubscriptions.nextBillingAt),
          gt(sitePaypalSubscriptions.nextBillingAt, now),
        ),
      ),
    )
    .orderBy(desc(sitePaypalSubscriptions.updatedAt))
    .limit(1);

  if (paypal) {
    return {
      active: true,
      plan: paypal.plan,
      tier: resolveVipTier(paypal.plan),
      provider: "paypal",
      startedAt: (paypal.startedAt ?? paypal.createdAt).toISOString(),
      renewsAt: paypal.nextBillingAt ? paypal.nextBillingAt.toISOString() : null,
      cancelAtPeriodEnd: Boolean(paypal.cancelledAt),
    };
  }

  return INACTIVE_ENTITLEMENT;
}

/**
 * Batch-resolves active VIP tiers for a list of Discord snowflake IDs (for profiles,
 * leaderboard rows, and tier lists). Returns an empty map on database failure so public
 * pages never fail to render.
 */
export async function getVipTiersByDiscordIds(
  discordIds: readonly string[],
  now = new Date(),
): Promise<Map<string, VipTierLevel>> {
  const uniqueIds = [...new Set(discordIds.filter((id) => /^\d{5,25}$/.test(id)))];
  const result = new Map<string, VipTierLevel>();
  if (uniqueIds.length === 0) return result;

  try {
    const accounts = await db
      .select({
        discordId: baAccount.accountId,
        userId: baAccount.userId,
      })
      .from(baAccount)
      .where(and(eq(baAccount.providerId, "discord"), inArray(baAccount.accountId, uniqueIds)));

    if (accounts.length === 0) return result;

    const userIds = [...new Set(accounts.map((row) => row.userId))];
    const userToDiscord = new Map<string, string[]>();
    for (const row of accounts) {
      const list = userToDiscord.get(row.userId) ?? [];
      list.push(row.discordId);
      userToDiscord.set(row.userId, list);
    }

    const mark = (userId: string | null, plan: string) => {
      if (!userId) return;
      const tier = resolveVipTier(plan);
      const ids = userToDiscord.get(userId);
      if (!ids) return;
      for (const discordId of ids) {
        if (result.get(discordId) !== "annual") {
          result.set(discordId, tier);
        }
      }
    };

    const stripeRows = await db
      .select({
        userId: baSubscription.referenceId,
        plan: baSubscription.plan,
      })
      .from(baSubscription)
      .where(
        and(
          inArray(baSubscription.referenceId, userIds),
          inArray(baSubscription.status, ["active", "trialing"]),
          or(isNull(baSubscription.periodEnd), gt(baSubscription.periodEnd, now)),
        ),
      );
    for (const row of stripeRows) mark(row.userId, row.plan);

    const paypalRows = await db
      .select({
        userId: sitePaypalSubscriptions.userId,
        plan: sitePaypalSubscriptions.plan,
      })
      .from(sitePaypalSubscriptions)
      .where(
        and(
          inArray(sitePaypalSubscriptions.userId, userIds),
          eq(sitePaypalSubscriptions.status, "ACTIVE"),
          or(
            isNull(sitePaypalSubscriptions.nextBillingAt),
            gt(sitePaypalSubscriptions.nextBillingAt, now),
          ),
        ),
      );
    for (const row of paypalRows) mark(row.userId, row.plan);
  } catch {
    return new Map();
  }

  return result;
}

/** Single-member convenience wrapper around `getVipTiersByDiscordIds`. */
export async function getVipTierByDiscordId(discordId: string): Promise<VipTierLevel | null> {
  const map = await getVipTiersByDiscordIds([discordId]);
  return map.get(discordId) ?? null;
}

/**
 * Aggregated public support snapshot for `/vip`: active VIP count, monthly Genki Dama
 * progress (recurring subscriptions + current-month donations), and recent public donations.
 */
export async function getVipCommunitySnapshot(now = new Date()): Promise<VipCommunitySnapshot> {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const stripeRows = await db
    .select({
      userId: baSubscription.referenceId,
      plan: baSubscription.plan,
    })
    .from(baSubscription)
    .where(
      and(
        inArray(baSubscription.status, ["active", "trialing"]),
        or(isNull(baSubscription.periodEnd), gt(baSubscription.periodEnd, now)),
      ),
    );

  const paypalRows = await db
    .select({
      userId: sitePaypalSubscriptions.userId,
      plan: sitePaypalSubscriptions.plan,
    })
    .from(sitePaypalSubscriptions)
    .where(
      and(
        eq(sitePaypalSubscriptions.status, "ACTIVE"),
        or(
          isNull(sitePaypalSubscriptions.nextBillingAt),
          gt(sitePaypalSubscriptions.nextBillingAt, now),
        ),
      ),
    );

  // Deduplicate by user id when present so a single subscriber is counted once.
  const activePlans = new Map<string, string>();
  let unlinkedCount = 0;
  let recurringCents = 0;
  for (const row of stripeRows) {
    if (!activePlans.has(row.userId)) {
      activePlans.set(row.userId, row.plan);
      recurringCents += monthlyRecurringCentsForPlan(row.plan);
    }
  }
  for (const row of paypalRows) {
    if (row.userId) {
      if (!activePlans.has(row.userId)) {
        activePlans.set(row.userId, row.plan);
        recurringCents += monthlyRecurringCentsForPlan(row.plan);
      }
    } else {
      unlinkedCount += 1;
      recurringCents += monthlyRecurringCentsForPlan(row.plan);
    }
  }

  const monthDonations = await db
    .select({
      amount: siteDonations.amount,
      refundedAmount: siteDonations.refundedAmount,
    })
    .from(siteDonations)
    .where(and(eq(siteDonations.status, "succeeded"), gte(siteDonations.createdAt, monthStart)));

  let monthDonationCents = 0;
  for (const donation of monthDonations) {
    monthDonationCents += Math.max(0, donation.amount - (donation.refundedAmount ?? 0));
  }

  const recentRows = await db
    .select({
      id: siteDonations.id,
      donorName: siteDonations.donorName,
      isAnonymous: siteDonations.isAnonymous,
      amount: siteDonations.amount,
      message: siteDonations.message,
      tier: siteDonations.tier,
      createdAt: siteDonations.createdAt,
    })
    .from(siteDonations)
    .where(eq(siteDonations.status, "succeeded"))
    .orderBy(desc(siteDonations.createdAt))
    .limit(20);

  const monthlyRaisedCents = recurringCents + monthDonationCents;

  return {
    activeVipCount: activePlans.size + unlinkedCount,
    monthlyDonationsCount: monthDonations.length,
    monthlyRaisedCents,
    monthlyGoalCents: MONTHLY_SUPPORT_GOAL_CENTS,
    progressPercent: computeGenkiProgressPercent(monthlyRaisedCents, MONTHLY_SUPPORT_GOAL_CENTS),
    recentDonations: recentRows.map((row) => ({
      id: row.id,
      donorName: row.isAnonymous ? ANONYMOUS_DONOR_SENTINEL : row.donorName,
      amount: row.amount,
      message: row.message,
      tier: row.tier,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/**
 * Recent named supporters for `/credits` (excludes anonymous donations and deduplicates by name).
 */
export async function getPublicSupportersForCredits(limit = 24): Promise<PublicSupporter[]> {
  try {
    const rows = await db
      .select({
        donorName: siteDonations.donorName,
        tier: siteDonations.tier,
        createdAt: siteDonations.createdAt,
      })
      .from(siteDonations)
      .where(and(eq(siteDonations.status, "succeeded"), eq(siteDonations.isAnonymous, false)))
      .orderBy(desc(siteDonations.createdAt))
      .limit(limit * 3);

    const seen = new Set<string>();
    const supporters: PublicSupporter[] = [];
    for (const row of rows) {
      const name = row.donorName.trim();
      if (!name || name === ANONYMOUS_DONOR_SENTINEL) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      supporters.push({
        name,
        tier: row.tier,
        lastSupportedAt: row.createdAt.toISOString(),
      });
      if (supporters.length >= limit) break;
    }
    return supporters;
  } catch {
    return [];
  }
}
