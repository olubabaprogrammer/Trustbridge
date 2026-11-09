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

export function onTimeSummary(stats: SellerTrustStats): string {
  const base = `On time for ${stats.onTimeCount} of ${stats.completedCount} completed order${
    stats.completedCount === 1 ? "" : "s"
  } in the last 12 months`;

  if (stats.completedCount < 3) {
    return base;
  }

  const percent = Math.round(
    (stats.onTimeCount / stats.completedCount) * 100,
  );

  return `${base} (${percent}%)`;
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
