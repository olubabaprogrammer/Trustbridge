import {
  allTimeCompletedSummary,
  completedOrdersSummary,
  disputeSummary,
  largestOrderBand,
  onTimeSummary,
} from "@/lib/sellerTrustText";
import { computeSellerTrustStats } from "@/server/sellerTrustStats";
import type { DemoStore } from "@/server/store";
import type {
  BusinessCategory,
  DemoVerificationCheck,
  DemoVerificationCheckName,
  DemoVerificationStatus,
} from "@/types";

export type PublicVerificationCheck = {
  name: DemoVerificationCheckName;
  status: DemoVerificationStatus;
  checkedAt: string | null;
  explanation: string;
};

export type PublicSellerStatistics = {
  sampleSize: number;
  period: {
    startDate: string;
    endDate: string;
  };
  completedCount: number;
  onTimeCount: number;
  lateCount: number;
  resolvedBuyerUpheld: number;
  resolvedSellerUpheld: number;
  resolvedSplit: number;
  largestOrderBand: string | null;
  allTimeCompleted: {
    count: number;
    label: string;
  };
  smallSample: boolean;
  summaries: {
    onTime: string;
    completedOrders: string;
    disputes: string;
  };
};

export type PublicSellerProfile = {
  businessId: string;
  businessName: string;
  category: BusinessCategory;
  location: string;
  memberSince: string | null;
  verification: {
    simulated: true;
    checks: PublicVerificationCheck[];
  };
  statistics: PublicSellerStatistics;
  explanations: {
    calculations: string;
    verification: string;
    limits: string;
  };
};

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

export function buildSellerPublicProfile(
  store: DemoStore,
  businessId: string,
  now: string,
): PublicSellerProfile | null {
  const business = store.getBusiness(businessId);

  if (!business) {
    return null;
  }

  const seller =
    store
      .getUsers()
      .find(
        (user) =>
          user.role === "seller" && user.businessId === business.id,
      ) ?? null;
  const verification = store.getVerificationByBusinessId(business.id);
  const stats = computeSellerTrustStats({
    events: seller
      ? store.getSellerTrustEventsBySellerId(seller.id)
      : [],
    sellerId: seller?.id ?? "",
    now,
  });

  return {
    businessId: business.id,
    businessName: business.name,
    category: business.category,
    location: business.location,
    memberSince: seller ? seller.createdAt.slice(0, 10) : null,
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

export function buildSellerDirectory(
  store: DemoStore,
  now: string,
): PublicSellerProfile[] {
  const sellers: PublicSellerProfile[] = [];

  for (const business of store.getBusinesses()) {
    const profile = buildSellerPublicProfile(store, business.id, now);

    if (profile) {
      sellers.push(profile);
    }
  }

  return sellers;
}
