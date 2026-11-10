import type { SellerTrustStats } from "@/types";

export function completedOrdersSummary(stats: SellerTrustStats): string {
  return `${stats.completedCount} completed order${
    stats.completedCount === 1 ? "" : "s"
  } in the last 12 months`;
}

export function allTimeCompletedSummary(stats: SellerTrustStats): string {
  return `All time: ${stats.allTimeCompletedCount} completed order${
    stats.allTimeCompletedCount === 1 ? "" : "s"
  } since joining`;
}

export function memberSinceLabel(dateOnly: string | null): string {
  if (!dateOnly) {
    return "Member since not available";
  }

  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(dateOnly);

  if (!match) {
    return "Member since not available";
  }

  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, 1, 12),
  );
  const monthYear = new Intl.DateTimeFormat("en-NG", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

  return `Member since ${monthYear}`;
}

export function smallSampleSummary(
  completedCount: number,
): string | null {
  if (completedCount >= 3) {
    return null;
  }

  if (completedCount === 0) {
    return "New seller, no completed orders yet";
  }

  return `New seller, ${completedCount} completed order${
    completedCount === 1 ? "" : "s"
  } so far`;
}

export function onTimeSummary(stats: SellerTrustStats): string {
  if (stats.completedCount === 0) {
    return "No completed orders yet, so there is no on-time rate.";
  }

  if (stats.completedCount < 3) {
    return `On-time delivery: ${stats.onTimeCount} of ${
      stats.completedCount
    } completed order${
      stats.completedCount === 1 ? "" : "s"
    } so far — too few to show a rate.`;
  }

  const percent = Math.round(
    (stats.onTimeCount / stats.completedCount) * 100,
  );

  return `On time for ${stats.onTimeCount} of ${stats.completedCount} completed orders in the last 12 months (${percent}%)`;
}

export function disputeSummary(stats: SellerTrustStats): string {
  const total =
    stats.resolvedBuyerUpheld +
    stats.resolvedSellerUpheld +
    stats.resolvedSplit;

  return `${total} dispute${total === 1 ? "" : "s"} resolved in the last 12 months: ${
    stats.resolvedBuyerUpheld
  } for the buyer, ${stats.resolvedSellerUpheld} for the seller, ${
    stats.resolvedSplit
  } split. (${stats.completedCount} completed order${
    stats.completedCount === 1 ? "" : "s"
  } in the same period)`;
}

export function largestOrderBand(kobo: number | null): string | null {
  if (kobo === null) {
    return null;
  }

  if (kobo < 5_000_000) {
    return "Under ₦50k";
  }

  if (kobo < 10_000_000) {
    return "₦50k–₦99,999";
  }

  if (kobo < 25_000_000) {
    return "₦100k–₦249,999";
  }

  if (kobo < 50_000_000) {
    return "₦250k–₦499,999";
  }

  if (kobo < 100_000_000) {
    return "₦500k–₦999,999";
  }

  return "₦1m+";
}
