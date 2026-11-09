import { getDateOnlyInTimeZone } from "@/lib/dateOnly";
import type {
  SellerTrustEvent,
  SellerTrustStats,
} from "@/types";

const TRUST_TIME_ZONE = "Africa/Lagos";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function subtractCalendarMonths(
  dateOnly: string,
  months: number,
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);

  if (!match) {
    throw new Error(`Expected a YYYY-MM-DD date, received "${dateOnly}".`);
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const targetIndex = year * 12 + monthIndex - months;
  const targetYear = Math.floor(targetIndex / 12);
  const targetMonth = targetIndex - targetYear * 12;
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();

  return `${targetYear}-${pad(targetMonth + 1)}-${pad(
    Math.min(day, lastDay),
  )}`;
}

export function getSellerTrustWindow(now: string): {
  startDate: string;
  endDate: string;
} {
  const endDate = getDateOnlyInTimeZone(now, TRUST_TIME_ZONE);

  return { startDate: subtractCalendarMonths(endDate, 12), endDate };
}

export function isSellerTrustEventInWindow(
  event: SellerTrustEvent,
  now: string,
): boolean {
  const { startDate, endDate } = getSellerTrustWindow(now);
  const eventDate = getDateOnlyInTimeZone(
    event.occurredAt,
    TRUST_TIME_ZONE,
  );

  return eventDate >= startDate && eventDate <= endDate;
}

export function computeSellerTrustStats({
  events,
  sellerId,
  now,
}: {
  events: SellerTrustEvent[];
  sellerId: string;
  now: string;
}): SellerTrustStats {
  const { startDate: windowStartDate, endDate: windowEndDate } =
    getSellerTrustWindow(now);
  const sellerEvents = events.filter((event) => event.sellerId === sellerId);

  let completedCount = 0;
  let onTimeCount = 0;
  let lateCount = 0;
  let resolvedBuyerUpheld = 0;
  let resolvedSellerUpheld = 0;
  let resolvedSplit = 0;
  let largestCompletedOrderKobo: number | null = null;
  let allTimeCompletedCount = 0;

  for (const event of sellerEvents) {
    if (event.kind === "completed") {
      allTimeCompletedCount += 1;
    }

    if (!isSellerTrustEventInWindow(event, now)) {
      continue;
    }

    if (event.kind === "completed") {
      completedCount += 1;

      if (event.timing === "on_time") {
        onTimeCount += 1;
      } else {
        lateCount += 1;
      }

      largestCompletedOrderKobo =
        largestCompletedOrderKobo === null
          ? event.orderValueKobo
          : Math.max(largestCompletedOrderKobo, event.orderValueKobo);
    } else if (
      event.kind === "dispute" &&
      event.outcome !== "withdrawn"
    ) {
      if (event.outcome === "buyer_upheld") {
        resolvedBuyerUpheld += 1;
      } else if (event.outcome === "seller_upheld") {
        resolvedSellerUpheld += 1;
      } else if (event.outcome === "split") {
        resolvedSplit += 1;
      }
    }
  }

  return {
    sellerId,
    windowStartDate,
    windowEndDate,
    completedCount,
    onTimeCount,
    lateCount,
    resolvedBuyerUpheld,
    resolvedSellerUpheld,
    resolvedSplit,
    largestCompletedOrderKobo,
    allTimeCompletedCount,
    smallSample: completedCount < 3,
  };
}
