import {
  allTimeCompletedSummary,
  completedOrdersSummary,
  disputeSummary,
  largestOrderBand,
  memberSinceLabel,
  onTimeSummary,
  smallSampleSummary,
} from "@/lib/sellerTrustText";
import { computeSellerTrustStats } from "@/server/sellerTrustStats";
import type { RepositoryClient } from "@/server/repository/types";
import type { DemoVerificationCheck } from "@/types";
import type {
  PublicSellerProfile,
  PublicVerificationCheck,
} from "@/types/sellers";

const PUBLIC_EXPLANATIONS = {
  calculations:
    "Completed means the buyer confirmed delivery. On-time compares the first seller delivery mark with the agreed deadline using Lagos dates. The 12-month window is inclusive. Reviewer releases and splits do not count as completed or on time.",
  verification:
    "All verification checks are simulated demo checks. They are not proof that a real identity or business check happened.",
  limits:
    "These figures describe past demo orders. They do not prove that future orders will be delivered on time, and they are not escrow, insurance or a guarantee of fund protection.",
} as const;

function publicCheck(check: DemoVerificationCheck): PublicVerificationCheck {
  return {
    name: check.name,
    status: check.status,
    checkedAt: check.checkedAt,
    explanation: check.explanation,
  };
}

export async function buildSellerPublicProfile(
  store: RepositoryClient,
  businessId: string,
  now: string,
): Promise<PublicSellerProfile | null> {
  const business = await store.getBusiness(businessId);

  if (!business) {
    return null;
  }

  const seller =
    (await store.getUsers()).find(
      (user) =>
        user.role === "seller" &&
        user.businessId === business.id &&
        user.realm === business.realm,
    ) ?? null;
  const verification = await store.getVerificationByBusinessId(business.id);
  const stats = computeSellerTrustStats({
    events: seller ? await store.getSellerTrustEventsBySellerId(seller.id) : [],
    sellerId: seller?.id ?? "",
    now,
  });

  return {
    businessId: business.id,
    realm: business.realm,
    businessName: business.name,
    category: business.category,
    location: business.location,
    memberSince: seller ? seller.createdAt.slice(0, 10) : null,
    memberSinceLabel: memberSinceLabel(
      seller ? seller.createdAt.slice(0, 10) : null,
    ),
    verification: {
      simulated: true,
      checks: verification
        ? verification.checks.map(publicCheck)
        : [],
    },
    statistics: {
      sampleSize: stats.completedCount,
      period: {
        startDate: stats.windowStartDate,
        endDate: stats.windowEndDate,
      },
      completedCount: stats.completedCount,
      onTimeCount: stats.onTimeCount,
      lateCount: stats.lateCount,
      resolvedBuyerUpheld: stats.resolvedBuyerUpheld,
      resolvedSellerUpheld: stats.resolvedSellerUpheld,
      resolvedSplit: stats.resolvedSplit,
      largestOrderBand: largestOrderBand(stats.largestCompletedOrderKobo),
      allTimeCompleted: {
        count: stats.allTimeCompletedCount,
        label: allTimeCompletedSummary(stats),
      },
      smallSample: stats.smallSample,
      smallSampleMessage: smallSampleSummary(stats.completedCount),
      summaries: {
        onTime: onTimeSummary(stats),
        completedOrders: completedOrdersSummary(stats),
        disputes: disputeSummary(stats),
      },
    },
    explanations: {
      calculations: PUBLIC_EXPLANATIONS.calculations,
      verification: PUBLIC_EXPLANATIONS.verification,
      limits: PUBLIC_EXPLANATIONS.limits,
    },
  };
}

export async function buildSellerDirectory(
  store: RepositoryClient,
  now: string,
): Promise<PublicSellerProfile[]> {
  const sellers: PublicSellerProfile[] = [];

  for (const business of await store.getBusinesses()) {
    const profile = await buildSellerPublicProfile(store, business.id, now);

    if (profile) {
      sellers.push(profile);
    }
  }

  return sellers;
}
